const express = require('express');
const { body, param, query } = require('express-validator');
const router = express.Router();
const { protect, optionalAuth } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const upload = require('../middleware/uploadMiddleware');
const { validate } = require('../middleware/validate');
const {
  createIssue,
  getIssues,
  getIssueById,
  getMyIssues,
  updateIssueStatus,
  getNearbyIssues,
  checkDuplicates,
  addComment,
  deleteIssue,
} = require('../controllers/issueController');
const { upvoteIssue, removeUpvote } = require('../controllers/voteController');
const Issue = require('../models/Issue');

const CATEGORIES = [
  'Roads and Potholes',
  'Garbage and Waste',
  'Streetlights',
  'Water Supply',
  'Drainage',
  'Public Infrastructure',
  'Trees and Environment',
  'Other',
];

const STATUSES = ['pending', 'under_review', 'assigned', 'in_progress', 'resolved', 'rejected', 'verified'];

// Public stats for landing/dashboard
router.get('/stats/public', async (req, res, next) => {
  try {
    const [total, resolved, pending, inProgress] = await Promise.all([
      Issue.countDocuments(),
      Issue.countDocuments({ status: { $in: ['resolved', 'verified'] } }),
      Issue.countDocuments({ status: { $in: ['pending', 'under_review'] } }),
      Issue.countDocuments({ status: { $in: ['assigned', 'in_progress'] } }),
    ]);

    const resolvedIssues = await Issue.find({ resolvedAt: { $ne: null } }).select('createdAt resolvedAt').lean();
    let avgResolutionHours = 0;
    if (resolvedIssues.length > 0) {
      const totalMs = resolvedIssues.reduce((sum, i) => sum + (new Date(i.resolvedAt) - new Date(i.createdAt)), 0);
      avgResolutionHours = Math.round((totalMs / resolvedIssues.length / (1000 * 60 * 60)) * 10) / 10;
    }

    const byCategory = await Issue.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }, { $sort: { count: -1 } }]);
    const byDistrict = await Issue.aggregate([
      { $match: { district: { $nin: ['', null] } } },
      { $group: { _id: '$district', count: { $sum: 1 }, resolved: { $sum: { $cond: [{ $in: ['$status', ['resolved', 'verified']] }, 1, 0] } } } },
      { $sort: { count: -1 } },
      { $limit: 8 },
    ]);

    const recentResolved = await Issue.find({ status: { $in: ['resolved', 'verified'] } })
      .select('complaintId title category locality district resolvedAt images resolutionImages')
      .sort({ resolvedAt: -1 })
      .limit(6)
      .lean();

    res.json({
      success: true,
      stats: { total, resolved, pending, inProgress, avgResolutionHours },
      byCategory,
      byDistrict,
      recentResolved,
    });
  } catch (e) {
    next(e);
  }
});

// Public/optional auth
router.get('/', getIssues);
router.get('/my-reports', protect, getMyIssues);
router.get(
  '/nearby',
  [
    query('lat').isFloat({ min: -90, max: 90 }).withMessage('Valid lat is required.'),
    query('lng').isFloat({ min: -180, max: 180 }).withMessage('Valid lng is required.'),
    query('radius').optional().isFloat({ min: 0.1, max: 100 }).withMessage('Radius must be between 0.1 and 100 km.'),
  ],
  validate,
  getNearbyIssues
);

router.post(
  '/check-duplicates',
  optionalAuth,
  [
    body('lat').isFloat({ min: -90, max: 90 }).withMessage('Valid lat is required.'),
    body('lng').isFloat({ min: -180, max: 180 }).withMessage('Valid lng is required.'),
    body('category').isIn(CATEGORIES).withMessage('Valid category is required.'),
  ],
  validate,
  checkDuplicates
);

router.get('/:id', optionalAuth, [param('id').isMongoId().withMessage('Invalid complaint ID.')], validate, getIssueById);

// Citizen / Admin create issue
router.post(
  '/',
  protect,
  authorize('citizen', 'admin'),
  upload.array('images', 5),
  [
    body('title').trim().isLength({ min: 5, max: 140 }).withMessage('Title must be between 5 and 140 characters.'),
    body('description').trim().isLength({ min: 10, max: 2000 }).withMessage('Description must be between 10 and 2000 characters.'),
    body('category').isIn(CATEGORIES).withMessage('Valid category is required.'),
    body('severity').optional().isIn(['low', 'medium', 'high', 'critical']).withMessage('Invalid severity.'),
    body('latitude').isFloat({ min: -90, max: 90 }).withMessage('Valid latitude is required.'),
    body('longitude').isFloat({ min: -180, max: 180 }).withMessage('Valid longitude is required.'),
    body('affectedPeople').optional().isInt({ min: 1 }).withMessage('Affected people must be at least 1.'),
  ],
  validate,
  createIssue
);

router.post(
  '/:id/upvote',
  protect,
  [param('id').isMongoId().withMessage('Invalid complaint ID.')],
  validate,
  upvoteIssue
);

router.delete(
  '/:id/upvote',
  protect,
  [param('id').isMongoId().withMessage('Invalid complaint ID.')],
  validate,
  removeUpvote
);

router.post(
  '/:id/comments',
  protect,
  [
    param('id').isMongoId().withMessage('Invalid complaint ID.'),
    body('comment').trim().isLength({ min: 1, max: 1000 }).withMessage('Comment must be 1 to 1000 characters.'),
  ],
  validate,
  addComment
);

// Status updates (admin/authority/citizen-verify handled in controller)
router.patch(
  '/:id/status',
  protect,
  upload.array('resolutionImages', 5),
  [
    param('id').isMongoId().withMessage('Invalid complaint ID.'),
    body('status').optional().isIn(STATUSES).withMessage('Invalid status value.'),
    body('comment').optional().isString().isLength({ max: 1000 }).withMessage('Comment cannot exceed 1000 characters.'),
    body('resolutionNote').optional().isString().isLength({ max: 1000 }).withMessage('Resolution note cannot exceed 1000 characters.'),
  ],
  validate,
  updateIssueStatus
);

router.delete(
  '/:id',
  protect,
  [param('id').isMongoId().withMessage('Invalid complaint ID.')],
  validate,
  deleteIssue
);

module.exports = router;

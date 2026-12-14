const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { getDashboard, getAllIssues, assignIssue, getAnalytics, getNotifications } = require('../controllers/adminController');

router.use(protect, authorize('admin'));

router.get('/dashboard', getDashboard);
router.get('/issues', getAllIssues);
router.patch('/issues/:id/assign', assignIssue);
router.get('/analytics', getAnalytics);
router.get('/notifications', getNotifications);

module.exports = router;

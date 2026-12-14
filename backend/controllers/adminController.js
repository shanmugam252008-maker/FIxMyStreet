const Issue = require('../models/Issue');
const User = require('../models/User');
const Authority = require('../models/Authority');
const Notification = require('../models/Notification');
const IssueHistory = require('../models/IssueHistory');
const ApiError = require('../utils/ApiError');

exports.getDashboard = async (req, res, next) => {
  try {
    const now = new Date();
    const overdueThreshold = new Date(now.getTime() - 72 * 60 * 60 * 1000);

    const [total, pending, inProgress, resolved, critical, overdue, totalUsers] = await Promise.all([
      Issue.countDocuments(),
      Issue.countDocuments({ status: { $in: ['pending', 'under_review'] } }),
      Issue.countDocuments({ status: { $in: ['assigned', 'in_progress'] } }),
      Issue.countDocuments({ status: { $in: ['resolved', 'verified'] } }),
      Issue.countDocuments({ priority: 'Critical', status: { $nin: ['resolved', 'verified', 'rejected'] } }),
      Issue.countDocuments({ status: { $in: ['pending', 'under_review', 'assigned'] }, createdAt: { $lte: overdueThreshold } }),
      User.countDocuments({ role: 'citizen' }),
    ]);

    // Average resolution time (in hours) for resolved issues
    const resolvedIssues = await Issue.find({ resolvedAt: { $ne: null } }).select('createdAt resolvedAt').lean();
    let avgResolutionHours = 0;
    if (resolvedIssues.length > 0) {
      const totalMs = resolvedIssues.reduce((sum, i) => sum + (new Date(i.resolvedAt) - new Date(i.createdAt)), 0);
      avgResolutionHours = Math.round((totalMs / resolvedIssues.length / (1000 * 60 * 60)) * 10) / 10;
    }

    const recentIssues = await Issue.find()
      .populate('reportedBy', 'name')
      .populate('assignedAuthority', 'name department')
      .sort({ createdAt: -1 })
      .limit(8)
      .lean();

    res.json({
      success: true,
      stats: { total, pending, inProgress, resolved, critical, overdue, totalUsers, avgResolutionHours },
      recentIssues,
    });
  } catch (error) {
    next(error);
  }
};

exports.getAllIssues = async (req, res, next) => {
  try {
    const { page = 1, limit = 20, status, category, priority, district, search, sort = 'newest' } = req.query;
    const query = {};
    if (status) query.status = status;
    if (category) query.category = category;
    if (priority) query.priority = priority;
    if (district) query.district = new RegExp(String(district).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    if (search) {
      const s = String(search).trim();
      const r = new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ title: r }, { complaintId: r }, { locality: r }, { district: r }];
    }

    let sortOption = { createdAt: -1 };
    if (sort === 'oldest') sortOption = { createdAt: 1 };
    if (sort === 'priority') sortOption = { priorityScore: -1, createdAt: -1 };
    if (sort === 'most_upvoted') sortOption = { upvoteCount: -1 };

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));
    const [issues, total] = await Promise.all([
      Issue.find(query)
        .populate('reportedBy', 'name email phone')
        .populate('assignedAuthority', 'name designation department')
        .sort(sortOption)
        .skip((pageNum - 1) * limitNum)
        .limit(limitNum)
        .lean(),
      Issue.countDocuments(query),
    ]);

    res.json({
      success: true,
      issues,
      pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
    });
  } catch (error) {
    next(error);
  }
};

exports.assignIssue = async (req, res, next) => {
  try {
    const { authorityId, department, comment } = req.body;
    const issue = await Issue.findById(req.params.id);
    if (!issue) return next(new ApiError(404, 'Complaint not found.'));

    const previousStatus = issue.status;
    let authority = null;
    if (authorityId) {
      authority = await Authority.findById(authorityId);
      if (!authority) return next(new ApiError(404, 'Authority not found.'));
      issue.assignedAuthority = authority._id;
      issue.assignedDepartment = authority.department;
    } else if (department) {
      issue.assignedDepartment = department;
    }

    issue.status = 'assigned';
    await issue.save();

    await IssueHistory.create({
      issueId: issue._id,
      updatedBy: req.user._id,
      previousStatus,
      newStatus: 'assigned',
      comment: comment || `Assigned to ${authority ? `${authority.name} (${authority.department})` : issue.assignedDepartment || 'department'}.`,
    });

    const io = req.app.get('io');
    if (io) {
      io.to(`user:${issue.reportedBy}`)
        .to('role:admin')
        .to('role:authority')
        .emit('status-updated', {
          issueId: issue._id,
          complaintId: issue.complaintId,
          title: issue.title,
          status: issue.status,
          previousStatus,
        });
    }

    res.json({ success: true, message: 'Complaint assigned successfully.', issue });
  } catch (error) {
    next(error);
  }
};

exports.getAnalytics = async (req, res, next) => {
  try {
    const [byCategory, byStatus, byPriority, byDistrict] = await Promise.all([
      Issue.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }, { $sort: { count: -1 } }]),
      Issue.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Issue.aggregate([{ $group: { _id: '$priority', count: { $sum: 1 } } }]),
      Issue.aggregate([
        { $match: { district: { $nin: ['', null] } } },
        { $group: { _id: '$district', count: { $sum: 1 }, resolved: { $sum: { $cond: [{ $in: ['$status', ['resolved', 'verified']] }, 1, 0] } } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),
    ]);

    // Monthly trend (last 6 months)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
    sixMonthsAgo.setDate(1);
    sixMonthsAgo.setHours(0, 0, 0, 0);
    const monthly = await Issue.aggregate([
      { $match: { createdAt: { $gte: sixMonthsAgo } } },
      {
        $group: {
          _id: { year: { $year: '$createdAt' }, month: { $month: '$createdAt' } },
          total: { $sum: 1 },
          resolved: { $sum: { $cond: [{ $in: ['$status', ['resolved', 'verified']] }, 1, 0] } },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]);

    // Department performance
    const deptPerformance = await Issue.aggregate([
      { $match: { assignedDepartment: { $nin: ['', null] } } },
      {
        $group: {
          _id: '$assignedDepartment',
          total: { $sum: 1 },
          resolved: { $sum: { $cond: [{ $in: ['$status', ['resolved', 'verified']] }, 1, 0] } },
          pending: { $sum: { $cond: [{ $in: ['$status', ['pending', 'under_review', 'assigned', 'in_progress']] }, 1, 0] } },
        },
      },
      { $sort: { total: -1 } },
    ]);

    const total = await Issue.countDocuments();
    const resolvedCount = await Issue.countDocuments({ status: { $in: ['resolved', 'verified'] } });
    const pendingCount = await Issue.countDocuments({ status: { $in: ['pending', 'under_review'] } });
    const inProgressCount = await Issue.countDocuments({ status: { $in: ['assigned', 'in_progress'] } });

    res.json({
      success: true,
      analytics: {
        summary: { total, resolved: resolvedCount, pending: pendingCount, inProgress: inProgressCount },
        byCategory,
        byStatus,
        byPriority,
        byDistrict,
        monthly,
        deptPerformance,
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.getNotifications = async (req, res, next) => {
  try {
    const notifications = await Notification.find().sort({ createdAt: -1 }).limit(100).lean();
    res.json({ success: true, notifications });
  } catch (error) {
    next(error);
  }
};

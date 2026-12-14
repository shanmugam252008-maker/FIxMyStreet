const Authority = require('../models/Authority');
const Issue = require('../models/Issue');
const ApiError = require('../utils/ApiError');

exports.listAuthorities = async (req, res, next) => {
  try {
    const { district, category, authorityType, active } = req.query;
    const query = {};
    if (district) query.district = new RegExp(String(district).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    if (authorityType) query.authorityType = authorityType;
    if (active !== undefined) query.active = active === 'true';
    if (category) query.categories = category;
    const authorities = await Authority.find(query).sort({ district: 1, department: 1 }).lean();
    res.json({ success: true, authorities });
  } catch (error) {
    next(error);
  }
};

exports.getAuthority = async (req, res, next) => {
  try {
    const authority = await Authority.findById(req.params.id).lean();
    if (!authority) return next(new ApiError(404, 'Authority not found.'));
    res.json({ success: true, authority });
  } catch (error) {
    next(error);
  }
};

exports.createAuthority = async (req, res, next) => {
  try {
    const { name, designation, department, authorityType } = req.body;
    if (!name || !designation || !department || !authorityType) {
      return next(new ApiError(400, 'Name, designation, department, and authorityType are required.'));
    }
    const authority = await Authority.create(req.body);
    res.status(201).json({ success: true, authority });
  } catch (error) {
    next(error);
  }
};

exports.updateAuthority = async (req, res, next) => {
  try {
    const authority = await Authority.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!authority) return next(new ApiError(404, 'Authority not found.'));
    res.json({ success: true, authority });
  } catch (error) {
    next(error);
  }
};

// Authority dashboard: complaints assigned to this authority's department/authority
exports.getAuthorityDashboard = async (req, res, next) => {
  try {
    const authorityId = req.user.authorityId;
    const query = {};
    if (authorityId) {
      query.assignedAuthority = authorityId;
    } else if (req.query.department) {
      query.assignedDepartment = new RegExp(String(req.query.department).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    } else if (req.user.role !== 'admin') {
      return res.json({
        success: true,
        stats: { total: 0, pending: 0, inProgress: 0, resolved: 0, overdue: 0 },
        issues: [],
        byStatus: [],
        note: 'No authority profile linked to this account. Ask an admin to link your account to an authority record.',
      });
    }

    const overdueThreshold = new Date(Date.now() - 72 * 60 * 60 * 1000);
    const [issues, total, pending, inProgress, resolved, overdue, byStatus] = await Promise.all([
      Issue.find(query).populate('reportedBy', 'name').sort({ createdAt: -1 }).limit(100).lean(),
      Issue.countDocuments(query),
      Issue.countDocuments({ ...query, status: { $in: ['pending', 'under_review', 'assigned'] } }),
      Issue.countDocuments({ ...query, status: 'in_progress' }),
      Issue.countDocuments({ ...query, status: { $in: ['resolved', 'verified'] } }),
      Issue.countDocuments({ ...query, status: { $in: ['pending', 'under_review', 'assigned'] }, createdAt: { $lte: overdueThreshold } }),
      Issue.aggregate([{ $match: query }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
    ]);

    res.json({
      success: true,
      stats: { total, pending, inProgress, resolved, overdue },
      issues,
      byStatus,
    });
  } catch (error) {
    next(error);
  }
};

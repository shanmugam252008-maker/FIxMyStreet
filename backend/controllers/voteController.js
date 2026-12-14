const Issue = require('../models/Issue');
const Vote = require('../models/Vote');
const ApiError = require('../utils/ApiError');
const { computePriority } = require('../services/priorityService');

exports.upvoteIssue = async (req, res, next) => {
  try {
    const issue = await Issue.findById(req.params.id);
    if (!issue) return next(new ApiError(404, 'Complaint not found.'));

    const existing = await Vote.findOne({ userId: req.user._id, issueId: issue._id });
    if (existing) {
      return next(new ApiError(409, 'You have already upvoted this complaint.'));
    }

    await Vote.create({ userId: req.user._id, issueId: issue._id });
    issue.upvoteCount = await Vote.countDocuments({ issueId: issue._id });

    // Recompute priority
    const pr = computePriority({
      severity: issue.severity,
      upvoteCount: issue.upvoteCount,
      affectedPeople: issue.affectedPeople,
      createdAt: issue.createdAt,
      category: issue.category,
    });
    issue.priorityScore = pr.score;
    issue.priority = pr.priority;
    issue.priorityReason = pr.reason;
    await issue.save();

    res.json({ success: true, message: 'Upvoted successfully.', upvoteCount: issue.upvoteCount, priority: issue.priority, priorityScore: issue.priorityScore });
  } catch (error) {
    if (error.code === 11000) {
      return next(new ApiError(409, 'You have already upvoted this complaint.'));
    }
    next(error);
  }
};

exports.removeUpvote = async (req, res, next) => {
  try {
    const issue = await Issue.findById(req.params.id);
    if (!issue) return next(new ApiError(404, 'Complaint not found.'));

    const vote = await Vote.findOneAndDelete({ userId: req.user._id, issueId: issue._id });
    if (!vote) {
      return next(new ApiError(404, 'You have not upvoted this complaint.'));
    }

    issue.upvoteCount = await Vote.countDocuments({ issueId: issue._id });
    const pr = computePriority({
      severity: issue.severity,
      upvoteCount: issue.upvoteCount,
      affectedPeople: issue.affectedPeople,
      createdAt: issue.createdAt,
      category: issue.category,
    });
    issue.priorityScore = pr.score;
    issue.priority = pr.priority;
    issue.priorityReason = pr.reason;
    await issue.save();

    res.json({ success: true, message: 'Upvote removed.', upvoteCount: issue.upvoteCount, priority: issue.priority, priorityScore: issue.priorityScore });
  } catch (error) {
    next(error);
  }
};

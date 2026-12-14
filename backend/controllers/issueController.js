const Issue = require('../models/Issue');
const IssueHistory = require('../models/IssueHistory');
const Vote = require('../models/Vote');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const generateComplaintId = require('../utils/generateComplaintId');
const { reverseGeocode } = require('../services/locationService');
const { identifyAuthority } = require('../services/authorityService');
const { findPotentialDuplicates } = require('../services/duplicateDetectionService');
const { computePriority } = require('../services/priorityService');
const { logAndSend, buildAuthorityMessage, buildCitizenConfirmation, buildStatusUpdateMessage } = require('../services/whatsappService');
const { cloudinary, configureCloudinary } = require('../config/cloudinary');
const fs = require('fs');
const path = require('path');

let cloudinaryReady = null;
function ensureCloudinary() {
  if (cloudinaryReady === null) cloudinaryReady = configureCloudinary();
  return cloudinaryReady;
}

async function uploadImages(files = []) {
  if (!files.length) return [];
  const ready = ensureCloudinary();

  if (ready) {
    const uploads = await Promise.all(
      files.map(
        (file) =>
          new Promise((resolve, reject) => {
            const stream = cloudinary.uploader.upload_stream(
              { folder: 'fixmystreet/issues', resource_type: 'image' },
              (error, result) => {
                if (error) return reject(error);
                resolve({ url: result.secure_url, publicId: result.public_id });
              }
            );
            stream.end(file.buffer);
          })
      )
    );
    return uploads;
  }

  // Local fallback (development)
  const uploadDir = path.join(__dirname, '..', 'uploads');
  if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
  return files.map((file) => {
    const ext = path.extname(file.originalname) || '.jpg';
    const name = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    const filePath = path.join(uploadDir, name);
    fs.writeFileSync(filePath, file.buffer);
    return { url: `/uploads/${name}`, publicId: `local-${name}` };
  });
}

function buildMapsLink(lat, lng) {
  return `https://www.google.com/maps?q=${lat},${lng}`;
}

exports.createIssue = async (req, res, next) => {
  try {
    const { title, description, category, severity, latitude, longitude, address, affectedPeople } = req.body;

    if (!title || !description || !category) {
      return next(new ApiError(400, 'Title, description, and category are required.'));
    }
    const lat = Number(latitude);
    const lng = Number(longitude);
    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      return next(new ApiError(400, 'Valid latitude and longitude are required.'));
    }
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return next(new ApiError(400, 'Coordinates are out of range.'));
    }

    const allowedCategories = Issue.schema.path('category').enumValues;
    if (!allowedCategories.includes(category)) {
      return next(new ApiError(400, 'Invalid category.'));
    }

    // Reverse geocode
    const geo = await reverseGeocode(lat, lng);
    const finalAddress = address || geo.formattedAddress;

    // Duplicate detection
    const duplicates = await findPotentialDuplicates({
      lat,
      lng,
      category,
      title,
      description,
      radiusMeters: 300,
      limit: 5,
    });

    // Priority scoring
    const priorityResult = computePriority({
      severity: severity || 'medium',
      upvoteCount: 0,
      affectedPeople: Number(affectedPeople) || 1,
      createdAt: new Date(),
      category,
    });

    // Authority identification
    const authorityResult = await identifyAuthority({
      lat,
      lng,
      district: geo.district,
      state: geo.state,
      category,
      locality: geo.locality,
      municipality: geo.municipality,
    });

    // Upload images
    const images = await uploadImages(req.files || []);

    const complaintId = await generateComplaintId(Issue);

    const issue = await Issue.create({
      complaintId,
      title: title.trim(),
      description: description.trim(),
      category,
      severity: severity || 'medium',
      images,
      location: { type: 'Point', coordinates: [lng, lat] },
      address: finalAddress,
      locality: geo.locality,
      ward: geo.ward,
      municipality: geo.municipality,
      district: geo.district,
      state: geo.state,
      pincode: geo.pincode,
      assemblyConstituency: authorityResult.constituency?.name || '',
      status: 'pending',
      priority: priorityResult.priority,
      priorityScore: priorityResult.score,
      priorityReason: priorityResult.reason,
      reportedBy: req.user._id,
      assignedDepartment: authorityResult.assignedDepartment || '',
      assignedAuthority: authorityResult.assignedAuthority?._id || null,
      affectedPeople: Number(affectedPeople) || 1,
    });

    // History record
    await IssueHistory.create({
      issueId: issue._id,
      updatedBy: req.user._id,
      previousStatus: '',
      newStatus: 'pending',
      comment: 'Complaint submitted by citizen.',
    });

    // Notifications (best-effort; do not fail the request)
    const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
    const trackingLink = `${clientUrl}/complaints/${issue._id}`;
    const mapsLink = buildMapsLink(lat, lng);
    const imageLink = images[0]?.url || '';

    // Notify authority
    if (authorityResult.assignedAuthority?.whatsappNumber) {
      try {
        await logAndSend({
          complaintId: issue.complaintId,
          issueId: issue._id,
          recipient: authorityResult.assignedAuthority.whatsappNumber,
          recipientType: 'authority',
          messageType: 'complaint_created_authority',
          body: buildAuthorityMessage({
            complaintId: issue.complaintId,
            title: issue.title,
            category: issue.category,
            locality: issue.locality || issue.address,
            district: issue.district,
            priority: issue.priority,
            description: issue.description,
            mapsLink,
            imageLink,
            trackingLink,
          }),
          payload: { issueId: issue._id },
        });
      } catch (e) {
        console.error('Authority notification failed:', e.message);
      }
    }

    // Notify citizen
    if (req.user.whatsappConsent && req.user.phone) {
      try {
        await logAndSend({
          complaintId: issue.complaintId,
          issueId: issue._id,
          recipient: req.user.phone,
          recipientType: 'citizen',
          messageType: 'complaint_created_citizen',
          body: buildCitizenConfirmation({
            complaintId: issue.complaintId,
            title: issue.title,
            locality: issue.locality || issue.address,
            status: issue.status,
            department: issue.assignedDepartment,
            trackingLink,
          }),
          payload: { issueId: issue._id },
        });
      } catch (e) {
        console.error('Citizen notification failed:', e.message);
      }
    }

    // Socket.IO live notification to admin & authority rooms
    const io = req.app.get('io');
    if (io) {
      io.to('role:admin').to('role:authority').emit('issue-created', {
        issueId: issue._id,
        complaintId: issue.complaintId,
        title: issue.title,
        category: issue.category,
        priority: issue.priority,
        status: issue.status,
      });
    }

    res.status(201).json({
      success: true,
      message: 'Complaint submitted successfully.',
      issue,
      duplicates,
      authority: {
        assignedDepartment: issue.assignedDepartment,
        assignedAuthority: authorityResult.assignedAuthority
          ? {
              id: authorityResult.assignedAuthority._id,
              name: authorityResult.assignedAuthority.name,
              designation: authorityResult.assignedAuthority.designation,
              department: authorityResult.assignedAuthority.department,
            }
          : null,
        constituency: authorityResult.constituency,
        mla: authorityResult.mla,
        confidence: authorityResult.confidence,
        requiresManualAssignment: authorityResult.requiresManualAssignment,
        note: authorityResult.note,
      },
      location: geo,
      priority: priorityResult,
    });
  } catch (error) {
    next(error);
  }
};

exports.getIssues = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 12,
      status,
      category,
      priority,
      district,
      search,
      sort = 'newest',
      lat,
      lng,
      radius,
    } = req.query;

    const query = {};

    if (status) query.status = status;
    if (category) query.category = category;
    if (priority) query.priority = priority;
    if (district) query.district = new RegExp(String(district).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');

    if (search) {
      const s = String(search).trim();
      query.$or = [
        { title: new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
        { description: new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
        { complaintId: new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
        { locality: new RegExp(s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') },
      ];
    }

    // Geo filter (optional) using $geoWithin so countDocuments and sort work accurately together
    if (lat !== undefined && lng !== undefined && radius !== undefined && lat !== '' && lng !== '' && radius !== '') {
      const latNum = Number(lat);
      const lngNum = Number(lng);
      const radKm = Number(radius);
      if (!Number.isNaN(latNum) && !Number.isNaN(lngNum) && !Number.isNaN(radKm) && radKm > 0) {
        query.location = {
          $geoWithin: {
            $centerSphere: [[lngNum, latNum], radKm / 6378.1],
          },
        };
      }
    }

    let sortOption = { createdAt: -1 };
    if (sort === 'oldest') sortOption = { createdAt: 1 };
    if (sort === 'most_upvoted') sortOption = { upvoteCount: -1, createdAt: -1 };
    if (sort === 'priority') sortOption = { priorityScore: -1, createdAt: -1 };

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 12));
    const skip = (pageNum - 1) * limitNum;

    const [issues, total] = await Promise.all([
      Issue.find(query)
        .populate('reportedBy', 'name')
        .populate('assignedAuthority', 'name designation department')
        .sort(sortOption)
        .skip(skip)
        .limit(limitNum)
        .lean(),
      Issue.countDocuments(query),
    ]);

    res.json({
      success: true,
      issues,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    next(error);
  }
};

exports.getIssueById = async (req, res, next) => {
  try {
    const issue = await Issue.findById(req.params.id)
      .populate('reportedBy', 'name role')
      .populate('assignedAuthority', 'name designation department authorityType constituency district contactNumber whatsappNumber verified')
      .lean();
    if (!issue) return next(new ApiError(404, 'Complaint not found.'));

    const history = await IssueHistory.find({ issueId: issue._id })
      .populate('updatedBy', 'name role')
      .sort({ createdAt: 1 })
      .lean();

    // Check if current user has upvoted
    let hasUpvoted = false;
    if (req.user) {
      const vote = await Vote.findOne({ issueId: issue._id, userId: req.user._id }).lean();
      hasUpvoted = Boolean(vote);
    }

    res.json({ success: true, issue, history, hasUpvoted });
  } catch (error) {
    next(error);
  }
};

exports.getMyIssues = async (req, res, next) => {
  try {
    const issues = await Issue.find({ reportedBy: req.user._id })
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, issues });
  } catch (error) {
    next(error);
  }
};

exports.updateIssueStatus = async (req, res, next) => {
  try {
    const { status, comment, assignedDepartment, assignedAuthority } = req.body;
    const issue = await Issue.findById(req.params.id);
    if (!issue) return next(new ApiError(404, 'Complaint not found.'));

    const allowedStatuses = ['pending', 'under_review', 'assigned', 'in_progress', 'resolved', 'rejected', 'verified'];
    if (status && !allowedStatuses.includes(status)) {
      return next(new ApiError(400, 'Invalid status value.'));
    }

    // Role-based rules
    const role = req.user.role;
    if (role === 'citizen') {
      // Citizens can only verify a resolved complaint they reported
      if (status !== 'verified' || String(issue.reportedBy) !== String(req.user._id)) {
        return next(new ApiError(403, 'Citizens can only verify their own resolved complaints.'));
      }
      if (issue.status !== 'resolved') {
        return next(new ApiError(400, 'Only resolved complaints can be verified.'));
      }
    }

    const previousStatus = issue.status;
    if (status) issue.status = status;
    if (assignedDepartment !== undefined) issue.assignedDepartment = assignedDepartment;
    if (assignedAuthority !== undefined) issue.assignedAuthority = assignedAuthority || null;

    if (status === 'in_progress' && !issue.acknowledgedAt) {
      issue.acknowledgedAt = new Date();
    }
    if (status === 'resolved') {
      issue.resolvedAt = new Date();
    } else if (status && !['resolved', 'verified'].includes(status)) {
      issue.resolvedAt = null;
    }

    // Handle resolution image uploads
    if (req.files && req.files.length > 0) {
      const newImages = await uploadImages(req.files);
      issue.resolutionImages = [...(issue.resolutionImages || []), ...newImages];
    }
    if (req.body.resolutionNote) {
      issue.resolutionNote = req.body.resolutionNote;
    }

    // Recompute priority (age may have changed / status context)
    const priorityResult = computePriority({
      severity: issue.severity,
      upvoteCount: issue.upvoteCount,
      affectedPeople: issue.affectedPeople,
      createdAt: issue.createdAt,
      category: issue.category,
    });
    issue.priorityScore = priorityResult.score;
    issue.priority = priorityResult.priority;
    issue.priorityReason = priorityResult.reason;

    await issue.save();

    await IssueHistory.create({
      issueId: issue._id,
      updatedBy: req.user._id,
      previousStatus,
      newStatus: issue.status,
      comment: comment || `Status updated to ${issue.status}.`,
      evidenceImages: status === 'resolved' ? (issue.resolutionImages || []).slice(-5) : [],
    });

    // Notify citizen on status change
    try {
      const reporter = await User.findById(issue.reportedBy).lean();
      if (reporter && reporter.whatsappConsent && reporter.phone && previousStatus !== issue.status) {
        const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
        await logAndSend({
          complaintId: issue.complaintId,
          issueId: issue._id,
          recipient: reporter.phone,
          recipientType: 'citizen',
          messageType: 'status_update',
          body: buildStatusUpdateMessage({
            complaintId: issue.complaintId,
            title: issue.title,
            status: issue.status,
            comment,
            trackingLink: `${clientUrl}/complaints/${issue._id}`,
          }),
        });
      }
    } catch (e) {
      console.error('Status notification failed:', e.message);
    }

    // Socket.IO live update to reporter, admin, and authority rooms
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
          updatedById: String(req.user._id),
        });
    }

    res.json({ success: true, message: 'Complaint updated.', issue });
  } catch (error) {
    next(error);
  }
};

exports.getNearbyIssues = async (req, res, next) => {
  try {
    const { lat, lng, radius = 2 } = req.query;
    const latitude = Number(lat);
    const longitude = Number(lng);
    if (Number.isNaN(latitude) || Number.isNaN(longitude)) {
      return next(new ApiError(400, 'Valid lat and lng are required.'));
    }
    const issues = await Issue.find({
      location: {
        $near: {
          $geometry: { type: 'Point', coordinates: [longitude, latitude] },
          $maxDistance: Number(radius) * 1000,
        },
      },
    })
      .select('complaintId title category status priority location address createdAt upvoteCount images')
      .limit(20)
      .lean();
    res.json({ success: true, issues });
  } catch (error) {
    next(error);
  }
};

exports.checkDuplicates = async (req, res, next) => {
  try {
    const { lat, lng, category, title, description } = req.body;
    if (!lat || !lng || !category) {
      return next(new ApiError(400, 'lat, lng, and category are required.'));
    }
    const duplicates = await findPotentialDuplicates({ lat, lng, category, title: title || '', description: description || '' });
    res.json({ success: true, duplicates });
  } catch (error) {
    next(error);
  }
};

exports.addComment = async (req, res, next) => {
  try {
    const { comment } = req.body;
    if (!comment || !String(comment).trim()) {
      return next(new ApiError(400, 'Comment text is required.'));
    }
    const issue = await Issue.findById(req.params.id);
    if (!issue) return next(new ApiError(404, 'Complaint not found.'));

    const entry = await IssueHistory.create({
      issueId: issue._id,
      updatedBy: req.user._id,
      entryType: 'comment',
      previousStatus: issue.status,
      newStatus: issue.status,
      comment: String(comment).trim(),
    });

    const populated = await IssueHistory.findById(entry._id).populate('updatedBy', 'name role').lean();

    const io = req.app.get('io');
    if (io) {
      io.to(`user:${issue.reportedBy}`)
        .to('role:admin')
        .to('role:authority')
        .emit('comment-added', {
          issueId: issue._id,
          complaintId: issue.complaintId,
          comment: populated,
        });
    }

    res.status(201).json({ success: true, message: 'Comment added.', entry: populated });
  } catch (error) {
    next(error);
  }
};

exports.deleteIssue = async (req, res, next) => {
  try {
    const issue = await Issue.findById(req.params.id);
    if (!issue) return next(new ApiError(404, 'Complaint not found.'));

    const isOwner = String(issue.reportedBy) === String(req.user._id);
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) {
      return next(new ApiError(403, 'You do not have permission to delete this complaint.'));
    }
    if (!isAdmin && issue.status !== 'pending') {
      return next(new ApiError(400, 'Only pending complaints can be deleted by the reporter.'));
    }

    await Vote.deleteMany({ issueId: issue._id });
    await IssueHistory.deleteMany({ issueId: issue._id });
    await issue.deleteOne();

    res.json({ success: true, message: 'Complaint deleted.' });
  } catch (error) {
    next(error);
  }
};

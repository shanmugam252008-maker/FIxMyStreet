const Issue = require('../models/Issue');
const Escalation = require('../models/Escalation');
const Authority = require('../models/Authority');
const Notification = require('../models/Notification');
const { logAndSend } = require('./whatsappService');

const RULES = {
  reminderHours: 24,
  seniorReviewHours: 48,
  overdueHours: 72,
};

function emitEscalation(io, issue, level) {
  if (!io) return;
  io.to(`user:${issue.reportedBy}`)
    .to('role:admin')
    .to('role:authority')
    .emit('escalated', {
      issueId: issue._id,
      complaintId: issue.complaintId,
      title: issue.title,
      escalationLevel: level,
    });
}

async function processEscalations(io = null) {
  const now = Date.now();
  const issues = await Issue.find({
    status: { $in: ['pending', 'under_review', 'assigned'] },
  }).lean();

  let reminders = 0;
  let escalations = 0;
  let overdue = 0;

  for (const issue of issues) {
    const ageHours = (now - new Date(issue.createdAt).getTime()) / (1000 * 60 * 60);
    const complaintId = issue.complaintId;
    const issueId = issue._id;

    // Level 1: reminder after 24h, no acknowledgement
    if (ageHours >= RULES.reminderHours && !issue.acknowledgedAt && (issue.escalationLevel || 0) < 1) {
      const exists = await Escalation.findOne({ issueId, escalationLevel: 1 });
      if (!exists) {
        await Escalation.create({
          complaintId,
          issueId,
          previousAuthority: issue.assignedAuthority || null,
          nextAuthority: issue.assignedAuthority || null,
          escalationLevel: 1,
          reason: 'No acknowledgement within 24 hours. Reminder sent to assigned authority.',
          notificationStatus: 'pending',
        });
        await Issue.findByIdAndUpdate(issueId, { escalationLevel: 1, isEscalated: true, lastEscalatedAt: new Date() });

        if (issue.assignedAuthority) {
          const auth = await Authority.findById(issue.assignedAuthority).lean();
          if (auth?.whatsappNumber) {
            const r = await logAndSend({
              complaintId,
              issueId,
              recipient: auth.whatsappNumber,
              recipientType: 'authority',
              messageType: 'reminder',
              body: `FixMyStreet Reminder\n\nComplaint ${complaintId} (${issue.title}) has been pending for over 24 hours without acknowledgement.\nLocation: ${issue.locality || issue.address}\nPriority: ${issue.priority}\n\nPlease review and acknowledge.`,
            });
            await Escalation.findOneAndUpdate(
              { issueId, escalationLevel: 1 },
              { notificationStatus: r.result?.ok ? 'sent' : 'failed' }
            );
          }
        }
        emitEscalation(io, issue, 1);
        reminders++;
      }
    }

    // Level 2: 48h flag for senior review
    if (ageHours >= RULES.seniorReviewHours && !issue.acknowledgedAt && (issue.escalationLevel || 0) < 2) {
      const exists = await Escalation.findOne({ issueId, escalationLevel: 2 });
      if (!exists) {
        await Escalation.create({
          complaintId,
          issueId,
          previousAuthority: issue.assignedAuthority || null,
          nextAuthority: null,
          escalationLevel: 2,
          reason: 'No acknowledgement within 48 hours. Flagged for senior-level review by administrator.',
          notificationStatus: 'skipped',
        });
        await Issue.findByIdAndUpdate(issueId, { escalationLevel: 2, isEscalated: true, lastEscalatedAt: new Date() });
        await Notification.create({
          complaintId,
          issueId,
          recipient: 'admin',
          recipientType: 'admin',
          channel: 'dev',
          messageType: 'escalation',
          payload: { escalationLevel: 2, title: issue.title },
          status: 'sent',
          sentAt: new Date(),
        }).catch(() => {});
        emitEscalation(io, issue, 2);
        escalations++;
      }
    }

    // Level 3: 72h overdue
    if (ageHours >= RULES.overdueHours && (issue.escalationLevel || 0) < 3) {
      const exists = await Escalation.findOne({ issueId, escalationLevel: 3 });
      if (!exists) {
        await Escalation.create({
          complaintId,
          issueId,
          previousAuthority: issue.assignedAuthority || null,
          nextAuthority: null,
          escalationLevel: 3,
          reason: 'No action within 72 hours. Marked as overdue and admin notified.',
          notificationStatus: 'skipped',
        });
        await Issue.findByIdAndUpdate(issueId, { escalationLevel: 3, isEscalated: true, lastEscalatedAt: new Date() });
        await Notification.create({
          complaintId,
          issueId,
          recipient: 'admin',
          recipientType: 'admin',
          channel: 'dev',
          messageType: 'escalation',
          payload: { escalationLevel: 3, title: issue.title },
          status: 'sent',
          sentAt: new Date(),
        }).catch(() => {});
        emitEscalation(io, issue, 3);
        overdue++;
      }
    }
  }

  return { scanned: issues.length, reminders, escalations, overdue, rules: RULES, ranAt: new Date().toISOString() };
}

module.exports = { processEscalations, RULES };

const express = require('express');
const crypto = require('crypto');
const Notification = require('../models/Notification');
const Issue = require('../models/Issue');
const IssueHistory = require('../models/IssueHistory');
const User = require('../models/User');
const generateComplaintId = require('../utils/generateComplaintId');
const { computePriority } = require('../services/priorityService');

const router = express.Router();

const escapeXml = (str = '') =>
  String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

// Meta/WhatsApp webhook verification (GET)
router.get('/whatsapp', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  if (mode === 'subscribe' && token && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

/**
 * POST /api/webhooks/whatsapp
 * Supports:
 * - Meta WhatsApp Cloud API status callbacks (JSON)
 * - Twilio-style inbound WhatsApp messages (urlencoded: From, Body, MessageSid)
 *   - "STATUS <COMPLAINT_ID>" -> replies with current complaint status
 *   - "REPORT <title> | <description>" -> creates a complaint if sender phone matches a registered user
 */
router.post('/whatsapp', express.json(), express.urlencoded({ extended: false }), async (req, res) => {
  try {
    const isTwilioBody = Boolean(req.body && (req.body.From || req.body.Body || req.body.MessageSid));
    const twilioToken = process.env.TWILIO_AUTH_TOKEN;
    const twilioSig = req.headers['x-twilio-signature'];

    if (twilioToken && isTwilioBody) {
      if (!twilioSig) {
        return res.status(403).json({ success: false, message: 'Missing Twilio signature' });
      }
      const url = `${req.protocol}://${req.get('host')}${req.originalUrl}`;
      const params = req.body || {};
      const data = Object.keys(params)
        .sort()
        .reduce((acc, key) => acc + key + params[key], url);
      const expected = crypto.createHmac('sha1', twilioToken).update(Buffer.from(data, 'utf-8')).digest('base64');
      const sigBuf = Buffer.from(String(twilioSig));
      const expBuf = Buffer.from(expected);
      if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        return res.status(403).json({ success: false, message: 'Invalid Twilio signature' });
      }
    }

    if (isTwilioBody) {
      const fromRaw = String(req.body.From || '').replace('whatsapp:', '').trim();
      const body = String(req.body.Body || '').trim();
      const messageSid = String(req.body.MessageSid || '');

      // Command 1: "STATUS <COMPLAINT_ID>"
      const statusMatch = body.match(/^status\s+([A-Z0-9-]+)$/i);
      if (statusMatch) {
        const complaintId = statusMatch[1].toUpperCase();
        const issue = await Issue.findOne({ complaintId }).select('complaintId status title').lean();
        const reply = issue
          ? `FixMyStreet: ${issue.complaintId} (${issue.title}) is currently "${issue.status}".`
          : `FixMyStreet: No complaint found for ID ${complaintId}.`;
        res.type('text/xml');
        return res.send(`<?xml version="1.0" encoding="UTF-8"?><Response><Message>${escapeXml(reply)}</Message></Response>`);
      }

      // Command 2: "REPORT <title> | <description>"
      const reportMatch = body.match(/^report\s+(.+?)\s*\|\s*(.+)$/i);
      if (reportMatch) {
        const title = reportMatch[1].trim();
        const description = reportMatch[2].trim();
        const digits = fromRaw.replace(/\D/g, '');
        const last10 = digits.slice(-10);
        const reporter = await User.findOne({
          phone: { $in: [fromRaw, digits, last10, `+${digits}`].filter(Boolean) },
        }).lean();

        if (!reporter) {
          const reply = 'FixMyStreet: Please register your phone number on the FixMyStreet web portal first to submit reports via WhatsApp.';
          res.type('text/xml');
          return res.send(`<?xml version="1.0" encoding="UTF-8"?><Response><Message>${escapeXml(reply)}</Message></Response>`);
        }

        if (title.length < 5 || description.length < 10) {
          const reply = 'FixMyStreet: Please provide a title (5+ chars) and description (10+ chars): REPORT <title> | <description>';
          res.type('text/xml');
          return res.send(`<?xml version="1.0" encoding="UTF-8"?><Response><Message>${escapeXml(reply)}</Message></Response>`);
        }

        const complaintId = await generateComplaintId(Issue);
        const pr = computePriority({ severity: 'medium', upvoteCount: 0, affectedPeople: 1, createdAt: new Date(), category: 'Other' });
        const issue = await Issue.create({
          complaintId,
          title: title.slice(0, 140),
          description: description.slice(0, 2000),
          category: 'Other',
          severity: 'medium',
          location: { type: 'Point', coordinates: [77.7567, 8.7139] },
          address: 'Reported via WhatsApp',
          status: 'pending',
          priority: pr.priority,
          priorityScore: pr.score,
          priorityReason: pr.reason,
          reportedBy: reporter._id,
        });
        await IssueHistory.create({
          issueId: issue._id,
          updatedBy: reporter._id,
          previousStatus: '',
          newStatus: 'pending',
          comment: 'Complaint submitted via WhatsApp.',
        });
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
        const reply = `FixMyStreet: Complaint ${issue.complaintId} created! Reply "STATUS ${issue.complaintId}" anytime to track it.`;
        res.type('text/xml');
        return res.send(`<?xml version="1.0" encoding="UTF-8"?><Response><Message>${escapeXml(reply)}</Message></Response>`);
      }

      // Log other inbound messages
      await Notification.create({
        complaintId: '',
        issueId: null,
        recipient: fromRaw || 'unknown',
        recipientType: 'citizen',
        channel: 'whatsapp',
        messageType: 'status_update',
        payload: { inbound: true, body, messageSid },
        providerMessageId: messageSid,
        status: 'delivered',
        sentAt: new Date(),
      }).catch(() => {});

      res.type('text/xml');
      return res.send(
        '<?xml version="1.0" encoding="UTF-8"?><Response><Message>Thanks for messaging FixMyStreet. Reply "STATUS &lt;COMPLAINT_ID&gt;" to check status or "REPORT &lt;title&gt; | &lt;description&gt;" to submit a report.</Message></Response>'
      );
    }

    // Meta Cloud API status callbacks (JSON)
    const entries = req.body?.entry || [];
    for (const entry of entries) {
      const changes = entry.changes || [];
      for (const change of changes) {
        const statuses = change.value?.statuses || [];
        for (const s of statuses) {
          if (s.id && s.status) {
            await Notification.findOneAndUpdate(
              { providerMessageId: s.id },
              { status: s.status, error: s.errors?.[0]?.message || '' }
            );
          }
        }
      }
    }

    return res.sendStatus(200);
  } catch (err) {
    console.error('Webhook error:', err.message);
    if (req.body?.From || req.body?.MessageSid) {
      res.type('text/xml');
      return res.send('<?xml version="1.0" encoding="UTF-8"?><Response></Response>');
    }
    return res.sendStatus(200);
  }
});

module.exports = router;

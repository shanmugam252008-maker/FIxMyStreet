const express = require('express');
const router = express.Router();
const Notification = require('../models/Notification');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { logAndSend } = require('../services/whatsappService');

// GET /api/notifications
router.get('/', protect, authorize('admin'), async (req, res, next) => {
  try {
    const notifications = await Notification.find().sort({ createdAt: -1 }).limit(200).lean();
    res.json({ success: true, notifications });
  } catch (e) { next(e); }
});

// POST /api/notifications/send (admin manual send / testing)
router.post('/send', protect, authorize('admin'), async (req, res, next) => {
  try {
    const { to, message, complaintId, recipientType, messageType } = req.body;
    if (!to || !message) return res.status(400).json({ success: false, message: 'to and message are required' });
    const result = await logAndSend({
      complaintId: complaintId || '',
      issueId: null,
      recipient: to,
      recipientType: recipientType || 'authority',
      messageType: messageType || 'status_update',
      body: message,
    });
    res.json({ success: true, ...result });
  } catch (e) { next(e); }
});

// WhatsApp webhook verification (GET) and event receiver (POST)
// Mounted at /api/notifications/webhook and also /api/webhooks/whatsapp
const verifyHandler = (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  if (mode === 'subscribe' && token && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
};

const eventHandler = async (req, res) => {
  res.sendStatus(200);
  try {
    const entries = req.body?.entry || [];
    for (const entry of entries) {
      const changes = entry.changes || [];
      for (const change of changes) {
        const statuses = change.value?.statuses || [];
        for (const s of statuses) {
          if (s.id && s.status) {
            await Notification.findOneAndUpdate(
              { providerMessageId: s.id },
              { status: s.status }
            );
          }
        }
      }
    }
  } catch (err) {
    console.error('WhatsApp webhook processing error:', err.message);
  }
};

router.get('/webhook', verifyHandler);
router.post('/webhook', eventHandler);
router.get('/whatsapp', verifyHandler);
router.post('/whatsapp', eventHandler);

module.exports = router;

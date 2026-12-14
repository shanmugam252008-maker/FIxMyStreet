const express = require('express');
const router = express.Router();
const Escalation = require('../models/Escalation');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { processEscalations } = require('../services/escalationService');

router.get('/', protect, authorize('admin'), async (req, res, next) => {
  try {
    const escalations = await Escalation.find()
      .populate('previousAuthority', 'name designation department')
      .populate('nextAuthority', 'name designation department')
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();
    res.json({ success: true, escalations });
  } catch (e) {
    next(e);
  }
});

router.post('/process', protect, authorize('admin'), async (req, res, next) => {
  try {
    const result = await processEscalations(req.app.get('io'));
    res.json({ success: true, ...result });
  } catch (e) {
    next(e);
  }
});

module.exports = router;

const mongoose = require('mongoose');

const escalationSchema = new mongoose.Schema(
  {
    complaintId: { type: String, required: true },
    issueId: { type: mongoose.Schema.Types.ObjectId, ref: 'Issue', required: true },
    previousAuthority: { type: mongoose.Schema.Types.ObjectId, ref: 'Authority', default: null },
    nextAuthority: { type: mongoose.Schema.Types.ObjectId, ref: 'Authority', default: null },
    escalationLevel: { type: Number, required: true },
    reason: { type: String, required: true },
    notificationStatus: { type: String, enum: ['pending', 'sent', 'failed', 'skipped'], default: 'pending' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Escalation', escalationSchema);

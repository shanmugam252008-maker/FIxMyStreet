const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    complaintId: { type: String, default: '' },
    issueId: { type: mongoose.Schema.Types.ObjectId, ref: 'Issue', default: null },
    recipient: { type: String, required: true }, // phone number or identifier
    recipientType: { type: String, enum: ['citizen', 'authority', 'admin'], required: true },
    channel: { type: String, enum: ['whatsapp', 'sms', 'email', 'dev'], default: 'whatsapp' },
    messageType: {
      type: String,
      enum: [
        'complaint_created_authority',
        'complaint_created_citizen',
        'status_update',
        'escalation',
        'resolution',
        'reminder',
      ],
      required: true,
    },
    payload: { type: mongoose.Schema.Types.Mixed, default: {} },
    providerMessageId: { type: String, default: '' },
    status: {
      type: String,
      enum: ['pending', 'sent', 'delivered', 'read', 'failed', 'skipped'],
      default: 'pending',
    },
    error: { type: String, default: '' },
    sentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

notificationSchema.index({ complaintId: 1, messageType: 1, recipient: 1 });

module.exports = mongoose.model('Notification', notificationSchema);

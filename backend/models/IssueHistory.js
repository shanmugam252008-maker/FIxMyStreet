const mongoose = require('mongoose');

const issueHistorySchema = new mongoose.Schema(
  {
    issueId: { type: mongoose.Schema.Types.ObjectId, ref: 'Issue', required: true, index: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    entryType: { type: String, enum: ['status_change', 'comment'], default: 'status_change' },
    previousStatus: { type: String, default: '' },
    newStatus: { type: String, required: true },
    comment: { type: String, default: '' },
    evidenceImages: [{ url: String, publicId: String }],
  },
  { timestamps: true }
);

module.exports = mongoose.model('IssueHistory', issueHistorySchema);

const mongoose = require('mongoose');

const voteSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    issueId: { type: mongoose.Schema.Types.ObjectId, ref: 'Issue', required: true },
  },
  { timestamps: true }
);

voteSchema.index({ userId: 1, issueId: 1 }, { unique: true });

module.exports = mongoose.model('Vote', voteSchema);

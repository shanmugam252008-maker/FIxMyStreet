const mongoose = require('mongoose');

const pointSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: {
      // [lng, lat]
      type: [Number],
      required: true,
      validate: {
        validator: function (v) {
          return (
            Array.isArray(v) &&
            v.length === 2 &&
            v[0] >= -180 &&
            v[0] <= 180 &&
            v[1] >= -90 &&
            v[1] <= 90
          );
        },
        message: 'Coordinates must be [lng, lat] within valid ranges',
      },
    },
  },
  { _id: false }
);

const issueSchema = new mongoose.Schema(
  {
    complaintId: { type: String, unique: true, index: true },
    title: { type: String, required: true, trim: true, minlength: 5, maxlength: 140 },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 2000 },
    category: {
      type: String,
      required: true,
      enum: [
        'Roads and Potholes',
        'Garbage and Waste',
        'Streetlights',
        'Water Supply',
        'Drainage',
        'Public Infrastructure',
        'Trees and Environment',
        'Other',
      ],
    },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
    },
    images: [
      {
        url: String,
        publicId: String,
      },
    ],
    location: {
      type: pointSchema,
      required: true,
    },
    address: { type: String, default: '' },
    locality: { type: String, default: '' },
    ward: { type: String, default: '' },
    municipality: { type: String, default: '' },
    district: { type: String, default: '' },
    state: { type: String, default: '' },
    pincode: { type: String, default: '' },
    assemblyConstituency: { type: String, default: '' },
    status: {
      type: String,
      enum: ['pending', 'under_review', 'assigned', 'in_progress', 'resolved', 'rejected', 'verified'],
      default: 'pending',
    },
    priority: {
      type: String,
      enum: ['Low', 'Medium', 'High', 'Critical'],
      default: 'Medium',
    },
    priorityScore: { type: Number, default: 0, min: 0, max: 100 },
    priorityReason: { type: String, default: '' },
    reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    assignedDepartment: { type: String, default: '' },
    assignedAuthority: { type: mongoose.Schema.Types.ObjectId, ref: 'Authority', default: null },
    upvoteCount: { type: Number, default: 0 },
    affectedPeople: { type: Number, default: 1, min: 1 },
    resolutionImages: [{ url: String, publicId: String }],
    resolutionNote: { type: String, default: '' },
    resolvedAt: { type: Date, default: null },
    acknowledgedAt: { type: Date, default: null },
    isEscalated: { type: Boolean, default: false },
    escalationLevel: { type: Number, default: 0 },
    lastEscalatedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

issueSchema.index({ location: '2dsphere' });
issueSchema.index({ status: 1, createdAt: -1 });
issueSchema.index({ category: 1 });
issueSchema.index({ district: 1 });

module.exports = mongoose.model('Issue', issueSchema);

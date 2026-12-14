const mongoose = require('mongoose');

const constituencySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    district: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true, default: 'Tamil Nadu' },
    // GeoJSON Polygon or MultiPolygon boundary for point-in-polygon matching
    boundary: {
      type: {
        type: String,
        enum: ['Polygon', 'MultiPolygon'],
        required: true,
      },
      coordinates: { type: Array, required: true },
    },
    representativeName: { type: String, default: '' },
    representativeContact: { type: String, default: '' },
    representativeParty: { type: String, default: '' },
    verified: { type: Boolean, default: false },
  },
  { timestamps: true }
);

constituencySchema.index({ boundary: '2dsphere' });
constituencySchema.index({ name: 1, district: 1 });

module.exports = mongoose.model('Constituency', constituencySchema);

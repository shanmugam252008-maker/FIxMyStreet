const mongoose = require('mongoose');

const authoritySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    designation: { type: String, required: true, trim: true },
    department: { type: String, required: true, trim: true },
    authorityType: {
      type: String,
      enum: [
        'mla',
        'municipal_commissioner',
        'corporation_commissioner',
        'ward_officer',
        'panchayat_officer',
        'highways_officer',
        'water_supply_officer',
        'electricity_officer',
        'sanitation_officer',
        'other',
      ],
      required: true,
    },
    constituency: { type: String, default: '' },
    ward: { type: String, default: '' },
    district: { type: String, default: '' },
    state: { type: String, default: 'Tamil Nadu' },
    contactNumber: { type: String, default: '' },
    whatsappNumber: { type: String, default: '' },
    email: { type: String, default: '' },
    // Service area center (optional) for proximity matching
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: { type: [Number], default: undefined },
    },
    jurisdictionRadiusKm: { type: Number, default: 25 },
    categories: [{ type: String }], // categories this authority handles
    verified: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

authoritySchema.index({ district: 1, department: 1 });
authoritySchema.index({ constituency: 1 });

module.exports = mongoose.model('Authority', authoritySchema);

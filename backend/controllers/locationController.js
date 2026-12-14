const { reverseGeocode } = require('../services/locationService');
const { identifyAuthority } = require('../services/authorityService');
const Issue = require('../models/Issue');
const ApiError = require('../utils/ApiError');

exports.reverseGeocodeHandler = async (req, res, next) => {
  try {
    const { lat, lng } = req.query;
    if (!lat || !lng) return next(new ApiError(400, 'lat and lng are required.'));
    const result = await reverseGeocode(lat, lng);
    res.json({ success: true, location: result });
  } catch (error) {
    next(error);
  }
};

exports.nearbyIssuesHandler = async (req, res, next) => {
  try {
    const { lat, lng, radius = 2 } = req.query;
    const latitude = Number(lat);
    const longitude = Number(lng);
    if (Number.isNaN(latitude) || Number.isNaN(longitude)) {
      return next(new ApiError(400, 'Valid lat and lng are required.'));
    }
    const issues = await Issue.find({
      location: {
        $near: {
          $geometry: { type: 'Point', coordinates: [longitude, latitude] },
          $maxDistance: Number(radius) * 1000,
        },
      },
    })
      .select('complaintId title category status priority location address createdAt upvoteCount images')
      .limit(20)
      .lean();
    res.json({ success: true, issues });
  } catch (error) {
    next(error);
  }
};

exports.identifyAuthorityHandler = async (req, res, next) => {
  try {
    const { lat, lng, district, state, category, locality, municipality } = req.body;
    if (lat === undefined || lng === undefined) {
      return next(new ApiError(400, 'lat and lng are required.'));
    }
    const result = await identifyAuthority({ lat, lng, district, state, category, locality, municipality });
    res.json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
};

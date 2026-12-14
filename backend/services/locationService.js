const ApiError = require('../utils/ApiError');

const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org';

async function reverseGeocode(lat, lng) {
  const latitude = Number(lat);
  const longitude = Number(lng);
  if (Number.isNaN(latitude) || Number.isNaN(longitude)) {
    throw new ApiError(400, 'Valid latitude and longitude are required.');
  }
  if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
    throw new ApiError(400, 'Coordinates are out of range.');
  }

  const url = `${NOMINATIM_BASE}/reverse?format=jsonv2&lat=${encodeURIComponent(latitude)}&lon=${encodeURIComponent(longitude)}&addressdetails=1&zoom=18`;

  let data;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'FixMyStreet/1.0 (civic-issue-reporting; contact: admin@fixmystreet.local)',
        'Accept-Language': 'en',
      },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) {
      throw new Error(`Nominatim responded with ${res.status}`);
    }
    data = await res.json();
  } catch (err) {
    // Graceful fallback: return coordinates-only location
    console.error('Reverse geocode failed:', err.message);
    return {
      lat: latitude,
      lng: longitude,
      formattedAddress: `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`,
      address: {},
      locality: '',
      ward: '',
      municipality: '',
      district: '',
      state: '',
      pincode: '',
      source: 'fallback',
    };
  }

  const a = data.address || {};
  const locality =
    a.suburb || a.neighbourhood || a.hamlet || a.village || a.town || a.city_district || '';
  const municipality = a.city || a.town || a.municipality || a.county || '';
  const district = a.state_district || a.county || a.district || '';
  const state = a.state || '';
  const ward = a.quarter || a.city_block || a.ward || '';
  const pincode = a.postcode || '';

  return {
    lat: latitude,
    lng: longitude,
    formattedAddress: data.display_name || `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`,
    address: a,
    locality,
    ward,
    municipality,
    district,
    state,
    pincode,
    source: 'nominatim',
  };
}

module.exports = { reverseGeocode };

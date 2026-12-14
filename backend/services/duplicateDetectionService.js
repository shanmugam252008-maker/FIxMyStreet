const Issue = require('../models/Issue');

function tokenize(text = '') {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2)
  );
}

function jaccardSimilarity(a, b) {
  const A = tokenize(a);
  const B = tokenize(b);
  if (A.size === 0 && B.size === 0) return 0;
  let intersection = 0;
  for (const t of A) if (B.has(t)) intersection++;
  const union = new Set([...A, ...B]).size;
  return union === 0 ? 0 : intersection / union;
}

function haversineMeters(lat1, lon1, lat2, lon2) {
  const toRad = (v) => (v * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

async function findPotentialDuplicates({ lat, lng, category, title, description, radiusMeters = 300, limit = 5 }) {
  const latitude = Number(lat);
  const longitude = Number(lng);
  if (Number.isNaN(latitude) || Number.isNaN(longitude)) return [];

  // Geospatial query for nearby issues of same category (open ones first)
  const nearby = await Issue.find({
    category,
    status: { $nin: ['rejected'] },
    location: {
      $near: {
        $geometry: { type: 'Point', coordinates: [longitude, latitude] },
        $maxDistance: radiusMeters,
      },
    },
  })
    .select('complaintId title description category status upvoteCount images location address createdAt')
    .limit(20)
    .lean();

  const scored = nearby.map((issue) => {
    const [iLng, iLat] = issue.location.coordinates;
    const distanceMeters = Math.round(haversineMeters(latitude, longitude, iLat, iLng));
    const textSim = jaccardSimilarity(`${title} ${description}`, `${issue.title} ${issue.description}`);
    // Combined relevance: closer and more similar = higher
    const distanceScore = Math.max(0, 1 - distanceMeters / radiusMeters);
    const combined = distanceScore * 0.6 + textSim * 0.4;
    return {
      ...issue,
      distanceMeters,
      textSimilarity: Math.round(textSim * 100),
      relevanceScore: Math.round(combined * 100),
    };
  });

  // Keep those that are reasonably close; text similarity boosts ranking but proximity is primary
  scored.sort((a, b) => b.relevanceScore - a.relevanceScore);
  return scored.slice(0, limit);
}

module.exports = { findPotentialDuplicates };

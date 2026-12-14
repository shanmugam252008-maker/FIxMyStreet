const Authority = require('../models/Authority');
const Constituency = require('../models/Constituency');

const CATEGORY_DEPARTMENT_MAP = {
  'Roads and Potholes': { department: 'Roads / Highways', authorityTypes: ['highways_officer', 'municipal_commissioner', 'corporation_commissioner', 'ward_officer'] },
  'Garbage and Waste': { department: 'Sanitation', authorityTypes: ['sanitation_officer', 'municipal_commissioner', 'corporation_commissioner', 'ward_officer'] },
  'Streetlights': { department: 'Electrical', authorityTypes: ['electricity_officer', 'municipal_commissioner', 'corporation_commissioner', 'ward_officer'] },
  'Water Supply': { department: 'Water Supply', authorityTypes: ['water_supply_officer', 'municipal_commissioner', 'corporation_commissioner'] },
  'Drainage': { department: 'Drainage / Sewerage', authorityTypes: ['municipal_commissioner', 'corporation_commissioner', 'ward_officer'] },
  'Public Infrastructure': { department: 'Public Works', authorityTypes: ['municipal_commissioner', 'corporation_commissioner', 'ward_officer'] },
  'Trees and Environment': { department: 'Environment / Parks', authorityTypes: ['municipal_commissioner', 'corporation_commissioner', 'ward_officer'] },
  'Other': { department: 'General Administration', authorityTypes: ['municipal_commissioner', 'corporation_commissioner', 'ward_officer'] },
};

async function findConstituency(lat, lng) {
  // Point-in-polygon against stored constituency boundaries.
  try {
    const match = await Constituency.findOne({
      boundary: {
        $geoIntersects: {
          $geometry: { type: 'Point', coordinates: [Number(lng), Number(lat)] },
        },
      },
      verified: true,
    }).lean();
    if (match) {
      return {
        name: match.name,
        district: match.district,
        state: match.state,
        representativeName: match.representativeName || '',
        representativeContact: match.representativeContact || '',
        verified: true,
        source: 'boundary_match',
      };
    }
  } catch (err) {
    console.error('Constituency lookup failed:', err.message);
  }
  return null;
}

async function identifyAuthority({ lat, lng, district, state, category, locality, municipality }) {
  const mapping = CATEGORY_DEPARTMENT_MAP[category] || CATEGORY_DEPARTMENT_MAP['Other'];
  const constituency = await findConstituency(lat, lng);

  // Build candidate query: prefer same district and matching authority type/category
  const districtRegex = district ? new RegExp(district.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : null;
  const stateRegex = state ? new RegExp(state.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : null;

  const baseQuery = { active: true };
  if (districtRegex) baseQuery.district = districtRegex;
  if (stateRegex) baseQuery.state = stateRegex;

  let candidates = await Authority.find({
    ...baseQuery,
    $or: [
      { authorityType: { $in: mapping.authorityTypes } },
      { categories: category },
      { department: new RegExp(mapping.department.split('/')[0].trim(), 'i') },
    ],
  }).lean();

  // Fallback: any active authority in district
  if (candidates.length === 0 && districtRegex) {
    candidates = await Authority.find(baseQuery).lean();
  }

  // Rank candidates: prefer non-MLA administrative officers for routing, verified, same locality/ward
  const scored = candidates.map((a) => {
    let score = 0;
    if (a.verified) score += 10;
    if (mapping.authorityTypes.includes(a.authorityType)) score += 20;
    if ((a.categories || []).includes(category)) score += 15;
    if (a.authorityType !== 'mla') score += 5; // route to admin officer, not elected rep
    if (locality && a.ward && locality.toLowerCase().includes(a.ward.toLowerCase())) score += 10;
    if (municipality && a.name && a.name.toLowerCase().includes(municipality.toLowerCase())) score += 5;
    return { authority: a, score };
  });
  scored.sort((a, b) => b.score - a.score);

  const best = scored.length > 0 ? scored[0].authority : null;

  // Also find MLA (elected representative) separately for info, if present
  let mla = null;
  if (constituency) {
    mla = await Authority.findOne({
      active: true,
      authorityType: 'mla',
      constituency: new RegExp(constituency.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'),
    }).lean();
  }
  if (!mla && districtRegex) {
    mla = await Authority.findOne({ active: true, authorityType: 'mla', district: districtRegex }).lean();
  }

  return {
    assignedAuthority: best,
    assignedDepartment: best ? best.department : mapping.department,
    constituency,
    mla: mla ? { name: mla.name, constituency: mla.constituency, contactNumber: mla.contactNumber, verified: mla.verified } : (constituency && constituency.representativeName ? { name: constituency.representativeName, constituency: constituency.name, contactNumber: constituency.representativeContact, verified: constituency.verified } : null),
    confidence: best ? (best.verified ? 'high' : 'medium') : 'low',
    requiresManualAssignment: !best,
    note: !best
      ? 'No verified authority found for this area/category. The complaint will be marked for manual assignment by an administrator.'
      : `Routed to ${best.designation} (${best.department}).`,
  };
}

module.exports = { identifyAuthority, findConstituency, CATEGORY_DEPARTMENT_MAP };

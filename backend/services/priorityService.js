/**
 * Transparent rule-based priority scoring.
 * Returns { score, priority, reason }.
 *
 * Score components (max 100 total):
 *  - Severity:           0-35
 *  - Community support:  0-20 (upvotes)
 *  - Affected people:    0-15
 *  - Pending duration:   0-15
 *  - Category urgency:   0-15
 */

const SEVERITY_SCORES = { low: 5, medium: 15, high: 25, critical: 35 };

const CATEGORY_URGENCY = {
  'Roads and Potholes': 12,
  'Garbage and Waste': 8,
  'Streetlights': 10,
  'Water Supply': 14,
  'Drainage': 13,
  'Public Infrastructure': 10,
  'Trees and Environment': 9,
  'Other': 6,
};

const THRESHOLDS = {
  critical: 80,
  high: 60,
  medium: 30,
};

function computePriority({ severity = 'medium', upvoteCount = 0, affectedPeople = 1, createdAt = new Date(), category = 'Other' }) {
  const severityScore = SEVERITY_SCORES[severity] ?? 15;

  // Community support: 2 points per upvote, capped at 20
  const communitySupportScore = Math.min(upvoteCount * 2, 20);

  // Affected people: 1 point per 5 people, capped at 15
  const affectedPeopleScore = Math.min(Math.floor((Number(affectedPeople) || 1) / 5), 15);

  // Pending duration: 1 point per 12 hours pending, capped at 15 (7.5 days)
  const hoursPending = Math.max(0, (Date.now() - new Date(createdAt).getTime()) / (1000 * 60 * 60));
  const pendingDurationScore = Math.min(Math.floor(hoursPending / 12), 15);

  const categoryUrgencyScore = CATEGORY_URGENCY[category] ?? 6;

  const raw = severityScore + communitySupportScore + affectedPeopleScore + pendingDurationScore + categoryUrgencyScore;
  const score = Math.max(0, Math.min(100, Math.round(raw)));

  let priority = 'Low';
  if (score >= THRESHOLDS.critical) priority = 'Critical';
  else if (score >= THRESHOLDS.high) priority = 'High';
  else if (score >= THRESHOLDS.medium) priority = 'Medium';

  const reason = `Severity (${severity}: +${severityScore}), community support (${upvoteCount} upvotes: +${communitySupportScore}), affected people (${affectedPeople}: +${affectedPeopleScore}), pending duration (${Math.floor(hoursPending)}h: +${pendingDurationScore}), category urgency (${category}: +${categoryUrgencyScore}). Total: ${score}/100.`;

  return { score, priority, reason, breakdown: { severityScore, communitySupportScore, affectedPeopleScore, pendingDurationScore, categoryUrgencyScore } };
}

module.exports = { computePriority, THRESHOLDS };

const { computePriority } = require('../services/priorityService');

describe('priorityService.computePriority', () => {
  test('returns higher score for critical severity than low', () => {
    const low = computePriority({ severity: 'low', upvoteCount: 0, affectedPeople: 1, createdAt: new Date(), category: 'Other' });
    const critical = computePriority({ severity: 'critical', upvoteCount: 0, affectedPeople: 1, createdAt: new Date(), category: 'Other' });
    expect(critical.score).toBeGreaterThan(low.score);
    expect(critical.priority).toBeDefined();
  });

  test('caps score to 100', () => {
    const oldDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const result = computePriority({ severity: 'critical', upvoteCount: 100, affectedPeople: 1000, createdAt: oldDate, category: 'Water Supply' });
    expect(result.score).toBeLessThanOrEqual(100);
    expect(result.score).toBeGreaterThanOrEqual(0);
  });

  test('includes reason string', () => {
    const result = computePriority({ severity: 'medium', upvoteCount: 2, affectedPeople: 10, createdAt: new Date(), category: 'Drainage' });
    expect(typeof result.reason).toBe('string');
    expect(result.reason.length).toBeGreaterThan(10);
  });
});

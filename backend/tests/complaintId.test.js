const generateComplaintId = require('../utils/generateComplaintId');

function mockModel(latestId) {
  return {
    findOne: () => ({
      sort: () => ({
        select: () => ({
          lean: async () => (latestId ? { complaintId: latestId } : null),
        }),
      }),
    }),
  };
}

describe('generateComplaintId', () => {
  test('generates first ID when none exists', async () => {
    const id = await generateComplaintId(mockModel(null));
    const year = new Date().getFullYear();
    expect(id).toBe(`FMS-${year}-0001`);
  });

  test('increments from latest ID', async () => {
    const year = new Date().getFullYear();
    const id = await generateComplaintId(mockModel(`FMS-${year}-0042`));
    expect(id).toBe(`FMS-${year}-0043`);
  });
});

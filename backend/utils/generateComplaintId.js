const generateComplaintId = async (IssueModel) => {
  const year = new Date().getFullYear();
  const prefix = `FMS-${year}-`;
  // Sort by complaintId descending so backdated/seeded records never cause duplicate IDs
  const latest = await IssueModel.findOne({ complaintId: { $regex: `^${prefix}` } })
    .sort({ complaintId: -1 })
    .select('complaintId')
    .lean();

  let next = 1;
  if (latest && latest.complaintId) {
    const parts = latest.complaintId.split('-');
    const num = parseInt(parts[parts.length - 1], 10);
    if (!Number.isNaN(num)) next = num + 1;
  }
  return `${prefix}${String(next).padStart(4, '0')}`;
};

module.exports = generateComplaintId;

const cron = require('node-cron');
const { processEscalations } = require('../services/escalationService');

function startEscalationJob(io = null) {
  // Run every 30 minutes
  const task = cron.schedule('*/30 * * * *', async () => {
    try {
      const result = await processEscalations(io);
      if (result.reminders || result.escalations || result.overdue) {
        console.log('[Escalation Job]', result);
      }
    } catch (err) {
      console.error('[Escalation Job] Error:', err.message);
    }
  });
  console.log('Escalation job scheduled (every 30 minutes).');
  return task;
}

module.exports = { startEscalationJob };

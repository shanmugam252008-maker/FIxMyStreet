const Notification = require('../models/Notification');

const isConfigured = () => {
  return Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);
};

const isDevMode = () => {
  return process.env.WHATSAPP_DEV_MODE === 'true' || !isConfigured();
};

function formatPhone(phone) {
  if (!phone) return '';
  let p = String(phone).replace(/[^0-9]/g, '');
  // Assume India if 10 digits
  if (p.length === 10) p = '91' + p;
  return p;
}

async function sendWhatsAppMessage({ to, body }) {
  const phone = formatPhone(to);
  if (!phone) {
    return { ok: false, status: 'skipped', error: 'No recipient phone number' };
  }

  if (isDevMode()) {
    // Development fallback: log the message, do not claim real delivery.
    console.log('\n[WHATSAPP DEV MODE] --------------------------------');
    console.log(`To: ${phone}`);
    console.log(body);
    console.log('---------------------------------------------------\n');
    return { ok: true, status: 'sent', providerMessageId: `dev-${Date.now()}`, channel: 'dev', devMode: true };
  }

  const url = `https://graph.facebook.com/v20.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: phone,
        type: 'text',
        text: { body },
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      const errMsg = data?.error?.message || `WhatsApp API error ${res.status}`;
      return { ok: false, status: 'failed', error: errMsg, raw: data };
    }
    const providerMessageId = data?.messages?.[0]?.id || '';
    return { ok: true, status: 'sent', providerMessageId, channel: 'whatsapp' };
  } catch (err) {
    return { ok: false, status: 'failed', error: err.message };
  }
}

async function logAndSend({ complaintId, issueId, recipient, recipientType, messageType, body, payload = {} }) {
  // Prevent duplicate: same complaint+recipient+type within 2 minutes
  const recent = await Notification.findOne({
    complaintId,
    recipient: formatPhone(recipient),
    messageType,
    createdAt: { $gt: new Date(Date.now() - 2 * 60 * 1000) },
    status: { $in: ['sent', 'delivered', 'pending'] },
  }).lean();
  if (recent) {
    return { skipped: true, reason: 'Duplicate notification suppressed', notification: recent };
  }

  const notification = await Notification.create({
    complaintId,
    issueId,
    recipient: formatPhone(recipient),
    recipientType,
    channel: isDevMode() ? 'dev' : 'whatsapp',
    messageType,
    payload,
    status: 'pending',
  });

  const result = await sendWhatsAppMessage({ to: recipient, body });

  notification.status = result.status;
  notification.providerMessageId = result.providerMessageId || '';
  notification.error = result.error || '';
  notification.sentAt = result.ok ? new Date() : null;
  if (result.channel) notification.channel = result.channel;
  await notification.save();

  return { skipped: false, notification: notification.toObject(), result };
}

function buildAuthorityMessage({ complaintId, title, category, locality, district, priority, description, mapsLink, imageLink, trackingLink }) {
  return [
    'NEW CIVIC COMPLAINT',
    'Platform: FixMyStreet',
    '',
    `Complaint ID: ${complaintId}`,
    `Issue: ${title}`,
    `Category: ${category}`,
    `Location: ${locality || 'Not specified'}`,
    `District: ${district || 'Not specified'}`,
    `Priority: ${priority}`,
    '',
    'Description:',
    description,
    '',
    `Google Maps Location: ${mapsLink || 'N/A'}`,
    `Complaint Evidence: ${imageLink || 'N/A'}`,
    `View Complaint: ${trackingLink || 'N/A'}`,
    '',
    'Please review and take necessary action.',
  ].join('\n');
}

function buildCitizenConfirmation({ complaintId, title, locality, status, department, trackingLink }) {
  return [
    'Your complaint has been registered successfully!',
    '',
    `Complaint ID: ${complaintId}`,
    `Issue: ${title}`,
    `Location: ${locality || 'Not specified'}`,
    `Current Status: ${status}`,
    `Assigned Department: ${department || 'Pending assignment'}`,
    '',
    `Track your complaint: ${trackingLink || 'N/A'}`,
    '',
    'Thank you for helping improve your community!',
  ].join('\n');
}

function buildStatusUpdateMessage({ complaintId, title, status, comment, trackingLink }) {
  return [
    'FixMyStreet Complaint Update',
    '',
    `Complaint ID: ${complaintId}`,
    `Issue: ${title}`,
    `New Status: ${status}`,
    comment ? `\nUpdate: ${comment}` : '',
    '',
    `Track: ${trackingLink || 'N/A'}`,
  ].join('\n');
}

module.exports = {
  logAndSend,
  buildAuthorityMessage,
  buildCitizenConfirmation,
  buildStatusUpdateMessage,
  isDevMode,
  isConfigured,
};

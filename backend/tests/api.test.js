const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_for_jest';
process.env.WHATSAPP_DEV_MODE = 'true';

const { app, io } = require('../server');
const User = require('../models/User');
const Issue = require('../models/Issue');
const Escalation = require('../models/Escalation');
const { processEscalations } = require('../services/escalationService');

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

afterAll(async () => {
  await new Promise((resolve) => io.close(() => resolve()));
  await mongoose.connection.close(false);
  if (mongoServer) await mongoServer.stop();
});

beforeEach(async () => {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
});

describe('FixMyStreet API Integration Tests', () => {
  test('GET /api/health returns 200', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  test('register, login, getMe, and auth error handling', async () => {
    // Register with dotted gmail & formatted phone
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Jane Doe',
      email: 'jane.doe@gmail.com',
      phone: '+91 98765-43210',
      password: 'Password123',
      confirmPassword: 'Password123',
    });
    expect(reg.status).toBe(201);
    expect(reg.body.success).toBe(true);
    expect(reg.body.token).toBeDefined();
    expect(reg.body.user.email).toBe('jane.doe@gmail.com');
    expect(reg.body.user.password).toBeUndefined();

    // Login with same dotted email
    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'jane.doe@gmail.com',
      password: 'Password123',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.token).toBeDefined();
    expect(loginRes.body.user.password).toBeUndefined();

    // Wrong password -> 401
    const badLogin = await request(app).post('/api/auth/login').send({
      email: 'jane.doe@gmail.com',
      password: 'WrongPassword',
    });
    expect(badLogin.status).toBe(401);
    expect(badLogin.body).toMatchObject({ success: false });

    // /me with valid token -> 200
    const meOk = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.token}`);
    expect(meOk.status).toBe(200);
    expect(meOk.body.user.email).toBe('jane.doe@gmail.com');

    // /me with invalid token -> 401
    const meBad = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.token');
    expect(meBad.status).toBe(401);
    expect(meBad.body.success).toBe(false);
  });

  test('forgot-password and reset-password flow', async () => {
    const user = await User.create({
      name: 'Reset User',
      email: 'reset@example.com',
      phone: '9876543211',
      password: 'OldPassword123',
      role: 'citizen',
    });

    const forgotRes = await request(app).post('/api/auth/forgot-password').send({ email: 'reset@example.com' });
    expect(forgotRes.status).toBe(200);
    expect(forgotRes.body.success).toBe(true);

    // Issue raw token directly to verify reset endpoint
    const fresh = await User.findById(user._id);
    const rawToken = fresh.createPasswordResetToken();
    await fresh.save({ validateBeforeSave: false });

    const resetRes = await request(app)
      .post(`/api/auth/reset-password/${rawToken}`)
      .send({ password: 'NewPassword123', confirmPassword: 'NewPassword123' });
    expect(resetRes.status).toBe(200);
    expect(resetRes.body.token).toBeDefined();

    // Login with new password succeeds
    const loginNew = await request(app).post('/api/auth/login').send({
      email: 'reset@example.com',
      password: 'NewPassword123',
    });
    expect(loginNew.status).toBe(200);
  });

  test('issue creation, validation, comments, status updates, and role protection', async () => {
    const citizenReg = await request(app).post('/api/auth/register').send({
      name: 'Citizen One',
      email: 'citizen1@example.com',
      phone: '9876500001',
      password: 'Password123',
    });
    const citizenToken = citizenReg.body.token;

    await User.create({
      name: 'Officer One',
      email: 'officer1@example.com',
      phone: '9876500002',
      password: 'Password123',
      role: 'authority',
    });
    const authLogin = await request(app).post('/api/auth/login').send({
      email: 'officer1@example.com',
      password: 'Password123',
    });
    const authorityToken = authLogin.body.token;

    await User.create({
      name: 'Admin One',
      email: 'admin1@example.com',
      phone: '9876500003',
      password: 'Password123',
      role: 'admin',
    });
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin1@example.com',
      password: 'Password123',
    });
    const adminToken = adminLogin.body.token;

    // Role protection on admin dashboard
    const unauthAdmin = await request(app).get('/api/admin/dashboard');
    expect(unauthAdmin.status).toBe(401);

    const citizenAdmin = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${citizenToken}`);
    expect(citizenAdmin.status).toBe(403);
    expect(citizenAdmin.body.success).toBe(false);

    const okAdmin = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(okAdmin.status).toBe(200);

    // Authority cannot create issue via citizen/admin endpoint -> 403
    const authCreate = await request(app)
      .post('/api/issues')
      .set('Authorization', `Bearer ${authorityToken}`)
      .send({
        title: 'Test issue title',
        description: 'Detailed description of the problem.',
        category: 'Roads and Potholes',
        latitude: 8.7139,
        longitude: 77.7567,
      });
    expect(authCreate.status).toBe(403);

    // Validation failure on short title -> 400
    const badIssue = await request(app)
      .post('/api/issues')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({
        title: 'Hi',
        description: 'Too short',
        category: 'InvalidCat',
        latitude: 8.7139,
        longitude: 77.7567,
      });
    expect(badIssue.status).toBe(400);
    expect(badIssue.body.success).toBe(false);

    // Valid issue creation -> 201
    const created = await request(app)
      .post('/api/issues')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({
        title: 'Deep pothole on Main Street',
        description: 'Water-filled pothole causing traffic slowdown near the school.',
        category: 'Roads and Potholes',
        severity: 'high',
        latitude: 8.7139,
        longitude: 77.7567,
        address: 'Main Street, Tirunelveli',
      });
    expect(created.status).toBe(201);
    expect(created.body.issue.complaintId).toMatch(/^FMS-\d{4}-\d{4}$/);
    const issueId = created.body.issue._id;
    const complaintId = created.body.issue.complaintId;

    // Citizen adds comment
    const commentRes = await request(app)
      .post(`/api/issues/${issueId}/comments`)
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({ comment: 'Please prioritize before evening rush hour.' });
    expect(commentRes.status).toBe(201);
    expect(commentRes.body.entry.entryType).toBe('comment');

    // Citizen cannot mark issue as resolved -> 403
    const citizenResolve = await request(app)
      .patch(`/api/issues/${issueId}/status`)
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({ status: 'resolved' });
    expect(citizenResolve.status).toBe(403);

    // Authority resolves issue -> 200
    const authResolve = await request(app)
      .patch(`/api/issues/${issueId}/status`)
      .set('Authorization', `Bearer ${authorityToken}`)
      .send({ status: 'resolved', comment: 'Patched with bitumen.' });
    expect(authResolve.status).toBe(200);
    expect(authResolve.body.issue.status).toBe('resolved');

    // Citizen verifies own resolved issue -> 200
    const citizenVerify = await request(app)
      .patch(`/api/issues/${issueId}/status`)
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({ status: 'verified', comment: 'Confirmed fixed!' });
    expect(citizenVerify.status).toBe(200);
    expect(citizenVerify.body.issue.status).toBe('verified');

    // Twilio webhook status check
    const webhookRes = await request(app)
      .post('/api/webhooks/whatsapp')
      .type('form')
      .send({ From: 'whatsapp:+919876500001', Body: `STATUS ${complaintId}`, MessageSid: 'SM123' });
    expect(webhookRes.status).toBe(200);
    expect(webhookRes.text).toContain(complaintId);
    expect(webhookRes.text).toContain('verified');
  });

  test('escalation job escalates overdue issues idempotently', async () => {
    const citizen = await User.create({
      name: 'Esc Citizen',
      email: 'esc@example.com',
      phone: '9876500099',
      password: 'Password123',
    });

    const oldDate = new Date(Date.now() - 80 * 60 * 60 * 1000);
    const issue = await Issue.create({
      complaintId: 'FMS-2026-9999',
      title: 'Overdue broken drain cover',
      description: 'Broken drain cover unattended for over 3 days.',
      category: 'Drainage',
      location: { type: 'Point', coordinates: [77.7567, 8.7139] },
      status: 'pending',
      reportedBy: citizen._id,
      createdAt: oldDate,
      updatedAt: oldDate,
    });

    const first = await processEscalations();
    expect(first.reminders).toBe(1);
    expect(first.escalations).toBe(1);
    expect(first.overdue).toBe(1);

    const updated = await Issue.findById(issue._id);
    expect(updated.escalationLevel).toBe(3);
    expect(updated.isEscalated).toBe(true);

    // Second run must be idempotent
    const second = await processEscalations();
    expect(second.reminders).toBe(0);
    expect(second.escalations).toBe(0);
    expect(second.overdue).toBe(0);
    expect(await Escalation.countDocuments({ issueId: issue._id })).toBe(3);
  });
});

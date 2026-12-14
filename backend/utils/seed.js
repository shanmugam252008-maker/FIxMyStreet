/**
 * Seed script for FixMyStreet.
 * Usage: npm run seed
 * Creates: 1 admin, 1 authority, 1 citizen, sample authorities, and sample issues.
 */
const dotenv = require('dotenv');
dotenv.config();

const connectDB = require('../config/database');
const { disconnectDB } = require('../config/database');
const User = require('../models/User');
const Authority = require('../models/Authority');
const Issue = require('../models/Issue');
const IssueHistory = require('../models/IssueHistory');
const generateComplaintId = require('./generateComplaintId');
const { computePriority } = require('../services/priorityService');

async function upsertUser({ name, email, phone, password, role, whatsappConsent = false }, quiet = false) {
  let user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  if (user) {
    if (!quiet) console.log(`Exists: ${role} ${email}`);
    return user;
  }
  user = await User.create({ name, email, phone, password, role, whatsappConsent });
  if (!quiet) console.log(`Created: ${role} ${email}`);
  return user;
}

async function seedDatabase({ quiet = false } = {}) {
  await upsertUser(
    {
      name: 'Admin User',
      email: 'admin@fixmystreet.local',
      phone: '9000000001',
      password: 'Admin@12345',
      role: 'admin',
    },
    quiet
  );

  const authorityUser = await upsertUser(
    {
      name: 'Ward Officer',
      email: 'authority@fixmystreet.local',
      phone: '9000000002',
      password: 'Authority@12345',
      role: 'authority',
    },
    quiet
  );

  const citizen = await upsertUser(
    {
      name: 'Demo Citizen',
      email: 'citizen@fixmystreet.local',
      phone: '9000000003',
      password: 'Citizen@12345',
      role: 'citizen',
      whatsappConsent: true,
    },
    quiet
  );

  const authorities = [
    {
      name: 'Tirunelveli Corporation Commissioner',
      designation: 'Corporation Commissioner',
      department: 'Municipal Corporation',
      authorityType: 'corporation_commissioner',
      district: 'Tirunelveli',
      state: 'Tamil Nadu',
      contactNumber: '0000000000',
      categories: ['Garbage and Waste', 'Drainage', 'Public Infrastructure', 'Streetlights'],
      verified: true,
      active: true,
    },
    {
      name: 'Tirunelveli Highways Officer',
      designation: 'Assistant Divisional Engineer',
      department: 'Roads / Highways',
      authorityType: 'highways_officer',
      district: 'Tirunelveli',
      state: 'Tamil Nadu',
      contactNumber: '0000000000',
      categories: ['Roads and Potholes'],
      verified: true,
      active: true,
    },
    {
      name: 'Tirunelveli Water Supply Officer',
      designation: 'Executive Engineer',
      department: 'Water Supply',
      authorityType: 'water_supply_officer',
      district: 'Tirunelveli',
      state: 'Tamil Nadu',
      contactNumber: '0000000000',
      categories: ['Water Supply', 'Drainage'],
      verified: true,
      active: true,
    },
  ];

  for (const a of authorities) {
    const exists = await Authority.findOne({ name: a.name, district: a.district });
    if (!exists) {
      await Authority.create(a);
      if (!quiet) console.log('Created authority:', a.name);
    }
  }

  const firstAuthority = await Authority.findOne({ district: 'Tirunelveli', authorityType: 'highways_officer' });
  if (firstAuthority && !authorityUser.authorityId) {
    authorityUser.authorityId = firstAuthority._id;
    await authorityUser.save();
    if (!quiet) console.log('Linked authority user to authority record.');
  }

  const now = Date.now();
  const sampleIssues = [
    {
      title: 'Large pothole near Palayamkottai bus stand',
      description: 'A deep pothole has formed near the bus stand entrance. It fills with water and is dangerous for two-wheelers.',
      category: 'Roads and Potholes',
      severity: 'high',
      lat: 8.7139,
      lng: 77.7567,
      address: 'Palayamkottai, Tirunelveli, Tamil Nadu',
      locality: 'Palayamkottai',
      district: 'Tirunelveli',
      state: 'Tamil Nadu',
      status: 'pending',
      assignedDepartment: 'Roads / Highways',
      createdAt: new Date(now - 80 * 60 * 60 * 1000),
    },
    {
      title: 'Garbage pile not cleared for 3 days',
      description: 'Garbage has accumulated near the market street corner, causing bad smell and attracting stray animals.',
      category: 'Garbage and Waste',
      severity: 'medium',
      lat: 8.728,
      lng: 77.708,
      address: 'Tirunelveli Junction, Tamil Nadu',
      locality: 'Tirunelveli Junction',
      district: 'Tirunelveli',
      state: 'Tamil Nadu',
      status: 'assigned',
      assignedDepartment: 'Sanitation',
      createdAt: new Date(now - 30 * 60 * 60 * 1000),
    },
    {
      title: 'Streetlights non-functional along South Bypass Road',
      description: 'Four consecutive streetlight poles have been dark for over a week, creating safety hazards for pedestrians.',
      category: 'Streetlights',
      severity: 'high',
      lat: 8.7055,
      lng: 77.7422,
      address: 'South Bypass Road, Tirunelveli, Tamil Nadu',
      locality: 'Vannarpettai',
      district: 'Tirunelveli',
      state: 'Tamil Nadu',
      status: 'in_progress',
      assignedDepartment: 'Electrical',
      acknowledgedAt: new Date(now - 10 * 60 * 60 * 1000),
      createdAt: new Date(now - 24 * 60 * 60 * 1000),
    },
    {
      title: 'Broken water supply valve fixed near Town Arch',
      description: 'Continuous potable water leakage from the main distribution valve was flooding the roadside.',
      category: 'Water Supply',
      severity: 'critical',
      lat: 8.7292,
      lng: 77.6901,
      address: 'Town Arch, Tirunelveli, Tamil Nadu',
      locality: 'Tirunelveli Town',
      district: 'Tirunelveli',
      state: 'Tamil Nadu',
      status: 'resolved',
      assignedDepartment: 'Water Supply',
      resolutionNote: 'Damaged valve replaced and pressure tested.',
      acknowledgedAt: new Date(now - 40 * 60 * 60 * 1000),
      resolvedAt: new Date(now - 12 * 60 * 60 * 1000),
      createdAt: new Date(now - 48 * 60 * 60 * 1000),
    },
  ];

  for (const s of sampleIssues) {
    const exists = await Issue.findOne({ title: s.title });
    if (exists) {
      if (!quiet) console.log('Issue exists:', s.title);
      continue;
    }
    const complaintId = await generateComplaintId(Issue);
    const pr = computePriority({
      severity: s.severity,
      upvoteCount: 0,
      affectedPeople: 10,
      createdAt: s.createdAt || new Date(),
      category: s.category,
    });
    const issue = await Issue.create({
      complaintId,
      title: s.title,
      description: s.description,
      category: s.category,
      severity: s.severity,
      images: [],
      location: { type: 'Point', coordinates: [s.lng, s.lat] },
      address: s.address,
      locality: s.locality,
      district: s.district,
      state: s.state,
      status: s.status,
      priority: pr.priority,
      priorityScore: pr.score,
      priorityReason: pr.reason,
      reportedBy: citizen._id,
      assignedDepartment: s.assignedDepartment || 'Roads / Highways',
      assignedAuthority: firstAuthority?._id || null,
      acknowledgedAt: s.acknowledgedAt || null,
      resolvedAt: s.resolvedAt || null,
      resolutionNote: s.resolutionNote || '',
      createdAt: s.createdAt || new Date(),
    });
    await IssueHistory.create({
      issueId: issue._id,
      updatedBy: citizen._id,
      previousStatus: '',
      newStatus: issue.status,
      comment: 'Seeded sample complaint.',
    });
    if (!quiet) console.log('Created issue:', issue.complaintId, issue.title);
  }

  if (!quiet) {
    console.log('\nSeed complete.');
    console.log('Demo credentials:');
    console.log('  Admin:     admin@fixmystreet.local / Admin@12345');
    console.log('  Authority: authority@fixmystreet.local / Authority@12345');
    console.log('  Citizen:   citizen@fixmystreet.local / Citizen@12345');
  }
}

async function run() {
  const { isMemoryFallback } = await connectDB();
  await seedDatabase({ quiet: false });
  if (isMemoryFallback) {
    console.warn('\nNote: Local mongod is not running, so this seed ran against an ephemeral in-memory database.');
    console.warn('When you run `npm run dev`, demo users and issues are auto-seeded into the dev in-memory database.');
  }
  await disconnectDB();
}

if (require.main === module) {
  run().catch((err) => {
    console.error('Seed failed:', err.message);
    process.exit(1);
  });
}

module.exports = { seedDatabase };

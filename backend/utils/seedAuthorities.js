/**
 * Seed script for demo authorities.
 * Usage: node utils/seedAuthorities.js
 * This inserts sample verified authorities for demonstration.
 * DO NOT use real personal contact numbers without verification.
 */
const dotenv = require('dotenv');
dotenv.config();
const mongoose = require('mongoose');
const connectDB = require('../config/database');
const Authority = require('../models/Authority');

const sampleAuthorities = [
  {
    name: 'Tirunelveli Corporation Commissioner',
    designation: 'Corporation Commissioner',
    department: 'Municipal Corporation',
    authorityType: 'corporation_commissioner',
    district: 'Tirunelveli',
    state: 'Tamil Nadu',
    contactNumber: '0000000000',
    whatsappNumber: '',
    email: 'commissioner.tirunelveli@example.gov.in',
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
    whatsappNumber: '',
    email: 'highways.tirunelveli@example.gov.in',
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
    whatsappNumber: '',
    email: 'watersupply.tirunelveli@example.gov.in',
    categories: ['Water Supply', 'Drainage'],
    verified: true,
    active: true,
  },
  {
    name: 'Tirunelveli Sanitation Officer',
    designation: 'Sanitary Officer',
    department: 'Sanitation',
    authorityType: 'sanitation_officer',
    district: 'Tirunelveli',
    state: 'Tamil Nadu',
    contactNumber: '0000000000',
    whatsappNumber: '',
    email: 'sanitation.tirunelveli@example.gov.in',
    categories: ['Garbage and Waste'],
    verified: true,
    active: true,
  },
  {
    name: 'Ward Officer - Palayamkottai',
    designation: 'Ward Officer',
    department: 'Ward Administration',
    authorityType: 'ward_officer',
    ward: 'Palayamkottai',
    district: 'Tirunelveli',
    state: 'Tamil Nadu',
    contactNumber: '0000000000',
    whatsappNumber: '',
    email: 'ward.palayamkottai@example.gov.in',
    categories: ['Public Infrastructure', 'Garbage and Waste', 'Streetlights', 'Trees and Environment'],
    verified: true,
    active: true,
  },
  {
    name: 'Chennai Corporation Commissioner',
    designation: 'Corporation Commissioner',
    department: 'Municipal Corporation',
    authorityType: 'corporation_commissioner',
    district: 'Chennai',
    state: 'Tamil Nadu',
    contactNumber: '0000000000',
    whatsappNumber: '',
    email: 'commissioner.chennai@example.gov.in',
    categories: ['Garbage and Waste', 'Drainage', 'Public Infrastructure', 'Streetlights', 'Roads and Potholes'],
    verified: true,
    active: true,
  }
];

async function seed() {
  await connectDB();
  for (const a of sampleAuthorities) {
    const exists = await Authority.findOne({ name: a.name, district: a.district });
    if (!exists) {
      await Authority.create(a);
      console.log('Created:', a.name);
    } else {
      console.log('Exists:', a.name);
    }
  }
  console.log('Seed complete.');
  await mongoose.disconnect();
}

seed().catch((e) => { console.error(e); process.exit(1); });

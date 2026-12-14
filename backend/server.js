const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const mongoSanitize = require('express-mongo-sanitize');
const rateLimit = require('express-rate-limit');
const dotenv = require('dotenv');
const http = require('http');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

dotenv.config();

const connectDB = require('./config/database');
const { disconnectDB } = require('./config/database');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');
const { startEscalationJob } = require('./jobs/escalationJob');
const { seedDatabase } = require('./utils/seed');

const authRoutes = require('./routes/authRoutes');
const issueRoutes = require('./routes/issueRoutes');
const adminRoutes = require('./routes/adminRoutes');
const authorityRoutes = require('./routes/authorityRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const locationRoutes = require('./routes/locationRoutes');
const escalationRoutes = require('./routes/escalationRoutes');
const webhookRoutes = require('./routes/webhookRoutes');

const app = express();
const server = http.createServer(app);

const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';

const io = new Server(server, {
  cors: { origin: CLIENT_URL, methods: ['GET', 'POST', 'PATCH'] },
});
app.set('io', io);

io.use((socket, next) => {
  try {
    const token =
      socket.handshake.auth?.token ||
      (socket.handshake.headers?.authorization || '').replace('Bearer ', '');
    if (!token) return next();
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    socket.user = { id: decoded.id, role: decoded.role };
    return next();
  } catch {
    return next(new Error('Unauthorized socket connection'));
  }
});

io.on('connection', (socket) => {
  if (socket.user?.id) {
    socket.join(`user:${socket.user.id}`);
    socket.join(`role:${socket.user.role}`);
  }
  if (process.env.NODE_ENV !== 'test') {
    console.log('Socket connected:', socket.id);
  }
  socket.on('disconnect', () => {
    if (process.env.NODE_ENV !== 'test') {
      console.log('Socket disconnected:', socket.id);
    }
  });
});

// Security & parsing
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: CLIENT_URL, credentials: true }));

// Webhooks (mounted before general rate limit; Twilio/Meta signature verification happens in route)
app.use('/api/webhooks', webhookRoutes);

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(mongoSanitize());
if (process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// Rate limiting (general)
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later.' },
});
app.use('/api', limiter);

// Ensure uploads directory exists (local image fallback)
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
app.use('/uploads', express.static(uploadsDir));

// Health check
app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'FixMyStreet API is running.', time: new Date().toISOString() });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/issues', issueRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/authorities', authorityRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/location', locationRoutes);
app.use('/api/escalations', escalationRoutes);

// Errors
app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
let escalationTask = null;

const startServer = async () => {
  if (!process.env.JWT_SECRET) {
    console.error('\n[FixMyStreet] JWT_SECRET is missing in backend/.env.');
    console.error('Set JWT_SECRET to a long random string and restart.\n');
    process.exit(1);
  }

  const { isMemoryFallback } = await connectDB();
  if (isMemoryFallback) {
    await seedDatabase({ quiet: true });
    console.log('[FixMyStreet] Embedded dev database seeded with demo accounts:');
    console.log('  Admin:     admin@fixmystreet.local / Admin@12345');
    console.log('  Authority: authority@fixmystreet.local / Authority@12345');
    console.log('  Citizen:   citizen@fixmystreet.local / Citizen@12345');
  }

  await new Promise((resolve) => {
    server.listen(PORT, () => {
      console.log(`FixMyStreet server running on port ${PORT}`);
      console.log(`API health: http://localhost:${PORT}/api/health`);
      resolve();
    });
  });

  escalationTask = startEscalationJob(io);
};

const shutdown = async (signal) => {
  try {
    console.log(`\n${signal} received. Shutting down gracefully...`);
    if (escalationTask) escalationTask.stop();
    await new Promise((resolve) => server.close(() => resolve()));
    await disconnectDB();
    process.exit(0);
  } catch (err) {
    console.error('Error during shutdown:', err.message);
    process.exit(1);
  }
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Rejection:', reason);
});
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
  process.exit(1);
});

if (require.main === module) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err.message);
    console.error('Check backend/.env (MONGO_URI, JWT_SECRET) and ensure MongoDB is reachable.');
    process.exit(1);
  });
}

module.exports = { app, server, io, startServer };

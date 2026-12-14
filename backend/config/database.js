const mongoose = require('mongoose');

let memoryServer = null;

const isPlaceholderMongoUri = (uri) => {
  if (!uri) return true;
  const trimmed = String(uri).trim();
  if (!trimmed) return true;
  if (trimmed.includes('<') || trimmed.includes('>')) return true;
  if (trimmed.includes('your_mongodb_connection_string')) return true;
  return false;
};

const isLocalMongoUri = (uri) => {
  const trimmed = String(uri || '').trim().toLowerCase();
  return trimmed.startsWith('mongodb://127.0.0.1') || trimmed.startsWith('mongodb://localhost');
};

const connectDB = async () => {
  const uri = process.env.MONGO_URI;

  if (isPlaceholderMongoUri(uri)) {
    console.error('\n[FixMyStreet] MongoDB is not configured.');
    console.error('Set MONGO_URI in backend/.env to a real MongoDB connection string.\n');
    console.error('Local MongoDB (recommended for development):');
    console.error('  MONGO_URI=mongodb://127.0.0.1:27017/fixmystreet\n');
    console.error('MongoDB Atlas example:');
    console.error('  MONGO_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/fixmystreet?retryWrites=true&w=majority\n');
    console.error('Then restart the backend (npm run dev).');
    process.exit(1);
  }

  try {
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: isLocalMongoUri(uri) ? 3000 : 8000,
    });
    console.log(`MongoDB connected: ${conn.connection.host}`);
    return { conn, isMemoryFallback: false };
  } catch (err) {
    const canFallback =
      process.env.NODE_ENV !== 'production' &&
      process.env.NODE_ENV !== 'test' &&
      process.env.ALLOW_MEMORY_DB_FALLBACK !== 'false' &&
      isLocalMongoUri(uri);

    if (canFallback) {
      try {
        const { MongoMemoryServer } = require('mongodb-memory-server');
        memoryServer = await MongoMemoryServer.create();
        const memUri = memoryServer.getUri();
        const conn = await mongoose.connect(memUri);
        console.warn('\n[FixMyStreet] Local MongoDB is not running at 127.0.0.1:27017.');
        console.warn('[FixMyStreet] Started embedded in-memory MongoDB for development (data resets on restart).');
        console.warn('[FixMyStreet] Start local mongod or set an Atlas MONGO_URI in backend/.env for persistent storage.\n');
        return { conn, isMemoryFallback: true };
      } catch (memErr) {
        console.error('In-memory MongoDB fallback failed:', memErr.message);
      }
    }

    console.error('\n[FixMyStreet] MongoDB connection failed.');
    console.error(`Reason: ${err.message}`);
    console.error('\nHow to fix:');
    console.error('- Start local MongoDB and use: MONGO_URI=mongodb://127.0.0.1:27017/fixmystreet');
    console.error('- Or use MongoDB Atlas and paste your connection string into backend/.env');
    console.error('- Then restart the server.\n');
    process.exit(1);
  }
};

const disconnectDB = async () => {
  await mongoose.connection.close(false);
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
};

module.exports = connectDB;
module.exports.disconnectDB = disconnectDB;
module.exports.isPlaceholderMongoUri = isPlaceholderMongoUri;

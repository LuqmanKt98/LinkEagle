const mongoose = require('mongoose');

/**
 * Connect to the local MongoDB instance defined by MONGO_URI.
 * Fails fast (exits the process) if the database is unreachable so the
 * problem is obvious instead of surfacing later as request errors.
 */
async function connectDB() {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/linkeagle';

  mongoose.set('strictQuery', true);

  try {
    const conn = await mongoose.connect(uri, {
      // Fail after 5s instead of buffering forever when Mongo is down.
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`[db] MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
    return conn;
  } catch (err) {
    console.error('[db] MongoDB connection error:', err.message);
    console.error('[db] Is a local MongoDB running? See README.md for setup.');
    process.exit(1);
  }
}

module.exports = connectDB;

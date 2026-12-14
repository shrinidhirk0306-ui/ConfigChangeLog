const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);

const mongoose = require('mongoose');

/**
 * Helper to mask sensitive credentials in connection strings for safe logging
 */
const maskUri = (uri) => {
  if (!uri) return 'undefined';
  return uri.replace(/\/\/.*@/, '//***:***@');
};

let connectionPromise = null;

/**
 * Connect to MongoDB Database (Atlas Cloud or Local)
 * Caches active/pending connection for serverless reuse and gracefully handles errors.
 */
const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  const uri = process.env.MONGODB_URI;

  if (!uri || uri === 'PASTE_YOUR_MONGODB_ATLAS_CONNECTION_STRING_HERE') {
    console.warn('\n⚠️  MONGODB_URI is not configured in backend/.env.');
    console.warn('   Please replace PASTE_YOUR_MONGODB_ATLAS_CONNECTION_STRING_HERE with your actual Atlas connection string.\n');
    return null;
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  connectionPromise = mongoose
    .connect(uri, {
      serverSelectionTimeoutMS: 10000, // 10s timeout for cloud Atlas connections
    })
    .then((conn) => {
      const isAtlas = uri.includes('mongodb.net') || uri.startsWith('mongodb+srv');
      const dbType = isAtlas ? 'MongoDB Atlas (Cloud)' : 'MongoDB (Local)';
      console.log(`\n ${dbType} Connected: ${conn.connection.host}`);
      console.log(`   Database Name: ${conn.connection.name}`);
      console.log(`   Target Endpoint: ${maskUri(uri)}\n`);
      return conn;
    })
    .catch((error) => {
      connectionPromise = null;
      console.error(`\n❌ MongoDB Connection Error: ${error.message}`);
      console.warn(`   Target: ${maskUri(uri)}`);
      console.warn('   Troubleshooting:');
      console.warn('   1. Verify your database username and password in the connection string.');
      console.warn('   2. Verify that Network Access in Atlas allows connections from your current IP (or 0.0.0.0/0).');
      console.warn('   3. Verify cluster status in the MongoDB Atlas dashboard.\n');
      return null;
    });

  return connectionPromise;
};

module.exports = connectDB;

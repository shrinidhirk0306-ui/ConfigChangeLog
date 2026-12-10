require('dotenv').config({ path: require('path').resolve(__dirname, '.env') });
const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);

const mongoose = require('mongoose');

const maskUri = (uri) => {
  if (!uri) return 'undefined';
  return uri.replace(/\/\/.*@/, '//***:***@');
};

async function testConnection() {
  const uri = process.env.MONGODB_URI;

  if (!uri || uri === 'PASTE_YOUR_MONGODB_ATLAS_CONNECTION_STRING_HERE') {
    console.error('FAIL: MONGODB_URI is still empty or unset in backend/.env');
    process.exit(1);
  }

  console.log(`Connecting to MongoDB Atlas target: ${maskUri(uri)} ...`);

  try {
    const conn = await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
    });

    console.log(`SUCCESS: Connected to MongoDB Atlas host: ${conn.connection.host}`);
    console.log(`Database name: ${conn.connection.name}`);
    console.log(`Ready state: ${conn.connection.readyState} (1 = connected)`);
    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error(`FAIL: Could not connect to MongoDB Atlas: ${error.message}`);
    process.exit(1);
  }
}

testConnection();

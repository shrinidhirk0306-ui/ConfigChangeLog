require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);

const mongoose = require('mongoose');
const { User, Setting, ChangeRequest } = require('../models');

const seedUsers = [
  {
    name: 'Admin User',
    email: 'admin@configchange.com',
    password: 'password123',
    role: 'admin',
  },
  {
    name: 'Editor User',
    email: 'editor@configchange.com',
    password: 'password123',
    role: 'editor',
  },
  {
    name: 'Viewer User',
    email: 'viewer@configchange.com',
    password: 'password123',
    role: 'viewer',
  },
];

const seedSettings = [
  {
    settingName: 'Session Inactivity Timeout',
    settingKey: 'SESSION_TIMEOUT_MINS',
    description: 'Time in minutes before an idle user session expires automatically.',
    currentValue: 15,
    dataType: 'number',
    category: 'Security',
  },
  {
    settingName: 'Dark Mode Default',
    settingKey: 'UI_DARK_MODE_DEFAULT',
    description: 'Enables dark mode theme by default for newly onboarded team members.',
    currentValue: true,
    dataType: 'boolean',
    category: 'UI',
  },
  {
    settingName: 'Max Concurrent Uploads',
    settingKey: 'MAX_CONCURRENT_UPLOADS',
    description: 'Maximum number of concurrent file uploads permitted per user.',
    currentValue: 4,
    dataType: 'number',
    category: 'Performance',
  },
  {
    settingName: 'Notification Webhook URL',
    settingKey: 'NOTIFICATION_WEBHOOK_URL',
    description: 'HTTP endpoint destination for security alert dispatch.',
    currentValue: 'https://alerts.company.internal/webhook/configs',
    dataType: 'string',
    category: 'Integrations',
  },
  {
    settingName: 'Feature Flags Configuration',
    settingKey: 'FEATURE_FLAGS',
    description: 'Active beta feature toggles across microservices.',
    currentValue: { newAuditTable: true, fastQueryEngine: false, v2Sidebar: true },
    dataType: 'JSON',
    category: 'Features',
  },
];

const maskUri = (uri) => {
  if (!uri) return 'undefined';
  return uri.replace(/\/\/.*@/, '//***:***@');
};

async function seedDatabase() {
  const uri = process.env.MONGODB_URI;

  if (!uri || uri === 'PASTE_YOUR_MONGODB_ATLAS_CONNECTION_STRING_HERE') {
    console.error('Error: Please provide a valid MONGODB_URI in backend/.env before running seed.');
    process.exit(1);
  }

  console.log(`Connecting to MongoDB at: ${maskUri(uri)}`);

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
    console.log('Connected to MongoDB (non-destructive, idempotent seed mode).');

    // 1. Seed Users (check by normalized email; never overwrite existing users)
    console.log('\nChecking/Seeding demo users...');
    const userMap = {};
    let usersCreated = 0;
    let usersSkipped = 0;

    for (const u of seedUsers) {
      const normalizedEmail = u.email.toLowerCase().trim();
      let existingUser = await User.findOne({ email: normalizedEmail });

      if (existingUser) {
        usersSkipped++;
        console.log(`  [SKIP] Existing user preserved: ${existingUser.email} (role: ${existingUser.role})`);
        userMap[existingUser.role] = existingUser;
      } else {
        const createdUser = await User.create(u);
        // Verify bcrypt hash was applied via User pre-save hook without logging secrets
        const isBcryptHashed = /^\$2[aby]\$\d{2}\$/.test(createdUser.password || '');
        if (!isBcryptHashed) {
          throw new Error(`Security check failed: Password for ${createdUser.email} was not bcrypt-hashed.`);
        }
        usersCreated++;
        console.log(`  [CREATE] ${createdUser.role.toUpperCase()}: ${createdUser.email} (bcrypt hash verified)`);
        userMap[createdUser.role] = createdUser;
      }
    }

    const admin = userMap.admin || (await User.findOne({ role: 'admin' }));
    const editor = userMap.editor || (await User.findOne({ role: 'editor' }));

    if (!admin || !editor) {
      throw new Error('Cannot seed settings or sample change requests without admin and editor accounts.');
    }

    // 2. Seed Settings (check by uppercase settingKey; never overwrite existing settings)
    console.log('\nChecking/Seeding initial settings register...');
    const settingMap = {};
    let settingsCreated = 0;
    let settingsSkipped = 0;

    for (const s of seedSettings) {
      const normalizedKey = s.settingKey.toUpperCase().trim();
      let existingSetting = await Setting.findOne({ settingKey: normalizedKey });

      if (existingSetting) {
        settingsSkipped++;
        console.log(`  [SKIP] Existing setting preserved: ${existingSetting.settingKey}`);
        settingMap[normalizedKey] = existingSetting;
      } else {
        const createdSetting = await Setting.create({
          ...s,
          createdBy: admin._id,
          updatedBy: admin._id,
        });
        settingsCreated++;
        console.log(`  [CREATE] Registered setting: ${createdSetting.settingKey}`);
        settingMap[normalizedKey] = createdSetting;
      }
    }

    // 3. Seed 3 Sample ChangeRequests (insert only if matching setting + reason does not already exist)
    console.log('\nChecking/Seeding demo change requests & audit records...');
    const sampleChangeRequests = [
      {
        setting: settingMap['SESSION_TIMEOUT_MINS']._id,
        oldValue: 15,
        proposedValue: 30,
        reason: 'Extend session duration to prevent mid-task disconnects during long queries.',
        requestedBy: editor._id,
        status: 'pending',
      },
      {
        setting: settingMap['MAX_CONCURRENT_UPLOADS']._id,
        oldValue: 2,
        proposedValue: 4,
        reason: 'Upgraded network bandwidth permits higher upload throughput.',
        requestedBy: editor._id,
        reviewedBy: admin._id,
        status: 'approved',
        reviewComment: 'Approved by Infrastructure Lead.',
        reviewedAt: new Date(),
      },
      {
        setting: settingMap['UI_DARK_MODE_DEFAULT']._id,
        oldValue: true,
        proposedValue: false,
        reason: 'Test light mode default for all accounts.',
        requestedBy: editor._id,
        reviewedBy: admin._id,
        status: 'rejected',
        reviewComment: 'Rejected: Dark mode is mandated by design policy.',
        reviewedAt: new Date(),
      },
    ];

    let changesCreated = 0;
    let changesSkipped = 0;

    for (const reqData of sampleChangeRequests) {
      const existingChange = await ChangeRequest.findOne({
        setting: reqData.setting,
        reason: reqData.reason,
      });

      if (existingChange) {
        changesSkipped++;
        console.log(`  [SKIP] Existing change request preserved (${existingChange.status})`);
      } else {
        await ChangeRequest.create(reqData);
        changesCreated++;
        console.log(`  [CREATE] Sample change request (${reqData.status})`);
      }
    }

    const [totalUsers, totalSettings, totalChanges] = await Promise.all([
      User.countDocuments(),
      Setting.countDocuments(),
      ChangeRequest.countDocuments(),
    ]);

    console.log('\n--- Seed Summary ---');
    console.log(`Users           : ${usersCreated} created, ${usersSkipped} skipped (Total in DB: ${totalUsers})`);
    console.log(`Settings        : ${settingsCreated} created, ${settingsSkipped} skipped (Total in DB: ${totalSettings})`);
    console.log(`ChangeRequests  : ${changesCreated} created, ${changesSkipped} skipped (Total in DB: ${totalChanges})`);
    console.log('\nIdempotent seeding completed successfully!');

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('Seeding failed:', error.message);
    try {
      await mongoose.disconnect();
    } catch (_) {}
    process.exit(1);
  }
}

if (require.main === module) {
  seedDatabase();
}

module.exports = seedDatabase;

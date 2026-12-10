process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'configchange_auth_test_secret_key_2026';

const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('./server');
const { User, Setting, ChangeRequest } = require('./models');
const generateToken = require('./utils/generateToken');

// Colors
const PASS = '\x1b[32mPASS\x1b[0m';
const FAIL = '\x1b[31mFAIL\x1b[0m';
const BOLD = '\x1b[1m';
const RESET = '\x1b[0m';

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;
const failures = [];

function assert(condition, testName, details = '') {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  [${PASS}] ${testName}`);
  } else {
    failedTests++;
    failures.push({ testName, details });
    console.error(`  [${FAIL}] ${testName} ${details ? '- ' + details : ''}`);
  }
}

let mongoServer;

async function setupTestDb() {
  console.log('Starting in-memory MongoDB for Authentication & Authorization Test Suite...');
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();

  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }

  await mongoose.connect(uri);
  console.log('Connected to test database.\n');
}

async function teardownTestDb() {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
}

async function runAuthTestSuite() {
  console.log(`${BOLD}================================================================${RESET}`);
  console.log(`${BOLD} ConfigChange Log - Authentication & RBAC Test Suite (Phase 4) ${RESET}`);
  console.log(`${BOLD}================================================================${RESET}\n`);

  await setupTestDb();

  // -----------------------------------------------------------
  // 1. USER REGISTRATION TESTS
  // -----------------------------------------------------------
  console.log(`${BOLD}1. USER REGISTRATION (POST /api/auth/register)${RESET}`);

  // 1.1 Successful Registration
  const regRes = await request(app)
    .post('/api/auth/register')
    .send({
      name: 'Alice Viewer',
      email: 'alice@company.com',
      password: 'password123',
    });

  assert(regRes.status === 201, 'POST /api/auth/register returns 201 Created on valid input');
  assert(regRes.body.success === true, 'Response body success is true');
  assert(!!regRes.body.token, 'Returns signed JWT token upon registration');
  assert(regRes.body.data.role === 'viewer', 'Public self-registration defaults to "viewer" role');
  assert(regRes.body.data.password === undefined, 'Password is NOT exposed in response payload');

  // Verify password hash in DB
  const savedUser = await User.findOne({ email: 'alice@company.com' });
  assert(savedUser.password !== 'password123', 'Password is fully hashed with bcrypt in MongoDB');
  assert(savedUser.password.startsWith('$2'), 'Password hash uses standard bcrypt format ($2a / $2b)');

  // 1.2 Duplicate Registration Attempt
  const dupRes = await request(app)
    .post('/api/auth/register')
    .send({
      name: 'Alice Impostor',
      email: 'alice@company.com', // Duplicate email
      password: 'newPassword456',
    });

  assert(dupRes.status === 409, 'Rejects duplicate email registration with 409 Conflict');
  assert(dupRes.body.message.includes('already exists'), 'Provides clear error message regarding existing account');

  // 1.3 Prevent Unauthorized Role Escalation (Cannot register as admin or editor)
  const escalateAdminRes = await request(app)
    .post('/api/auth/register')
    .send({
      name: 'Hacker Admin',
      email: 'hacker-admin@company.com',
      password: 'secretPassword789',
      role: 'admin', // Attempting to self-assign admin
    });

  assert(escalateAdminRes.status === 400, 'Rejects attempt to self-register as "admin" with 400 Bad Request');
  assert(escalateAdminRes.body.message.includes("cannot assign the 'admin' role"), 'Explains security restriction on admin assignment');

  const escalateEditorRes = await request(app)
    .post('/api/auth/register')
    .send({
      name: 'Sneaky Editor',
      email: 'sneaky-editor@company.com',
      password: 'secretPassword789',
      role: 'editor', // Attempting to self-assign editor
    });

  assert(escalateEditorRes.status === 400, 'Rejects attempt to self-register as "editor" with 400 Bad Request');
  assert(escalateEditorRes.body.message.includes("cannot assign the 'editor' role"), 'Explains security restriction on editor assignment');

  const arbitraryRoleRes = await request(app)
    .post('/api/auth/register')
    .send({
      name: 'Super User Attempt',
      email: 'super@company.com',
      password: 'secretPassword789',
      role: 'superadmin',
    });
  assert(arbitraryRoleRes.status === 400, 'Rejects arbitrary non-viewer role with 400 Bad Request');

  // 1.4 Explicit "viewer" role registration succeeds
  const explicitViewerRes = await request(app)
    .post('/api/auth/register')
    .send({
      name: 'Explicit Viewer',
      email: 'explicit-viewer@company.com',
      password: 'password123',
      role: 'viewer',
    });
  assert(explicitViewerRes.status === 201, 'Explicit "viewer" role registration succeeds with 201 Created');
  assert(explicitViewerRes.body.data.role === 'viewer', 'Assigned role is strictly "viewer"');

  // 1.5 Invalid registration input validation
  const invalidEmailRes = await request(app)
    .post('/api/auth/register')
    .send({
      name: 'Bob Invalid',
      email: 'not-an-email',
      password: 'password123',
    });
  assert(invalidEmailRes.status === 400, 'Rejects invalid email format with 400 Bad Request');

  const shortPassRes = await request(app)
    .post('/api/auth/register')
    .send({
      name: 'Bob Short',
      email: 'bob@company.com',
      password: '123', // shorter than 6 chars
    });
  assert(shortPassRes.status === 400, 'Rejects password shorter than 6 characters with 400 Bad Request');

  // -----------------------------------------------------------
  // 2. USER LOGIN TESTS
  // -----------------------------------------------------------
  console.log(`\n${BOLD}2. USER LOGIN (POST /api/auth/login)${RESET}`);

  // 2.1 Successful Login
  const loginRes = await request(app)
    .post('/api/auth/login')
    .send({
      email: 'alice@company.com',
      password: 'password123',
    });

  assert(loginRes.status === 200, 'POST /api/auth/login returns 200 OK with valid credentials');
  assert(!!loginRes.body.token, 'Returns valid JWT token upon login');
  assert(loginRes.body.data.email === 'alice@company.com', 'Returns user profile information');
  assert(loginRes.body.data.password === undefined, 'Never exposes password or hash upon login');

  // 2.2 Incorrect Password
  const wrongPassRes = await request(app)
    .post('/api/auth/login')
    .send({
      email: 'alice@company.com',
      password: 'wrongPassword!@#',
    });

  assert(wrongPassRes.status === 401, 'Rejects incorrect password with 401 Unauthorized');
  assert(wrongPassRes.body.message.includes('Invalid credentials'), 'Returns generic secure error message');

  // 2.3 Non-existent Email
  const nonExistentEmailRes = await request(app)
    .post('/api/auth/login')
    .send({
      email: 'ghost@company.com',
      password: 'password123',
    });

  assert(nonExistentEmailRes.status === 401, 'Rejects non-existent email with 401 Unauthorized');
  assert(nonExistentEmailRes.body.message.includes('Invalid credentials'), 'Returns consistent error message (prevents user enumeration)');

  // 2.4 Missing Credentials
  const emptyLoginRes = await request(app)
    .post('/api/auth/login')
    .send({});
  assert(emptyLoginRes.status === 400, 'Rejects empty login payload with 400 Bad Request');

  // -----------------------------------------------------------
  // 3. AUTHENTICATION MIDDLEWARE INTEGRITY
  // -----------------------------------------------------------
  console.log(`\n${BOLD}3. AUTHENTICATION MIDDLEWARE (protect)${RESET}`);

  // 3.1 Missing Token
  const missingTokenRes = await request(app)
    .get('/api/settings'); // Protected route

  assert(missingTokenRes.status === 401, 'Protected route rejects missing Authorization header with 401 Unauthorized');
  assert(missingTokenRes.body.message.includes('token is missing'), 'Explains missing token requirement');

  // 3.2 Invalid Token
  const invalidTokenRes = await request(app)
    .get('/api/settings')
    .set('Authorization', 'Bearer invalid.tampered.token');

  assert(invalidTokenRes.status === 401, 'Protected route rejects forged/tampered token with 401 Unauthorized');
  assert(invalidTokenRes.body.message.includes('verification failed'), 'Indicates signature verification failure');

  // 3.3 Expired Token
  const expiredToken = jwt.sign(
    { id: savedUser._id, role: savedUser.role },
    process.env.JWT_SECRET,
    { expiresIn: '0s' } // Expired immediately
  );

  const expiredTokenRes = await request(app)
    .get('/api/settings')
    .set('Authorization', `Bearer ${expiredToken}`);

  assert(expiredTokenRes.status === 401, 'Protected route rejects expired token with 401 Unauthorized');
  assert(expiredTokenRes.body.message.includes('expired'), 'Informs client that token has expired');

  // 3.4 Valid Token Profile Check (GET /api/auth/me)
  const aliceToken = loginRes.body.token;
  const meRes = await request(app)
    .get('/api/auth/me')
    .set('Authorization', `Bearer ${aliceToken}`);

  assert(meRes.status === 200, 'GET /api/auth/me returns 200 OK with valid bearer token');
  assert(meRes.body.data.email === 'alice@company.com', 'Returns profile of authenticated token owner');

  // -----------------------------------------------------------
  // 4. ROLE-BASED ACCESS CONTROL (RBAC) TESTS
  // -----------------------------------------------------------
  console.log(`\n${BOLD}4. ROLE-BASED ACCESS CONTROL (RBAC)${RESET}`);

  // Create explicit test accounts for Admin, Editor, and Viewer roles
  const adminUser = await User.create({
    name: 'Super Admin',
    email: 'admin@system.local',
    password: 'adminPassword123',
    role: 'admin',
  });
  const adminToken = generateToken(adminUser);

  const editorUser = await User.create({
    name: 'Bob Editor',
    email: 'editor@system.local',
    password: 'editorPassword123',
    role: 'editor',
  });
  const editorToken = generateToken(editorUser);

  const viewerUser = await User.create({
    name: 'Charlie Viewer',
    email: 'viewer@system.local',
    password: 'viewerPassword123',
    role: 'viewer',
  });
  const viewerToken = generateToken(viewerUser);

  // -----------------------------------------------------------
  // 4.1 SETTING CREATION PERMISSION
  // -----------------------------------------------------------
  // Viewer attempts to create setting -> Forbidden
  const viewerCreateSetting = await request(app)
    .post('/api/settings')
    .set('Authorization', `Bearer ${viewerToken}`)
    .send({
      settingName: 'Viewer Setting Attempt',
      settingKey: 'VIEWER_SETTING',
      currentValue: 'unauthorized',
      dataType: 'string',
    });
  assert(viewerCreateSetting.status === 403, 'Viewer CANNOT create settings (403 Forbidden)');

  // Editor attempts to create setting -> Forbidden (Admin ONLY)
  const editorCreateSetting = await request(app)
    .post('/api/settings')
    .set('Authorization', `Bearer ${editorToken}`)
    .send({
      settingName: 'Editor Setting Attempt',
      settingKey: 'EDITOR_SETTING',
      currentValue: 'unauthorized',
      dataType: 'string',
    });
  assert(editorCreateSetting.status === 403, 'Editor CANNOT create settings (Admin only, 403 Forbidden)');

  // Admin creates setting -> SUCCESS
  const adminCreateSetting = await request(app)
    .post('/api/settings')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      settingName: 'Max Concurrent Sessions',
      settingKey: 'MAX_CONCURRENT_SESSIONS',
      currentValue: 3,
      dataType: 'number',
      category: 'Security',
    });
  assert(adminCreateSetting.status === 201, 'Admin CAN create settings (201 Created)');
  const testSettingId = adminCreateSetting.body.data._id;

  // -----------------------------------------------------------
  // 4.2 SETTING VIEWING PERMISSIONS (Admin, Editor, Viewer can all view)
  // -----------------------------------------------------------
  const viewerGetSettings = await request(app)
    .get('/api/settings')
    .set('Authorization', `Bearer ${viewerToken}`);
  assert(viewerGetSettings.status === 200, 'Viewer CAN view settings register (200 OK)');

  const editorGetSettings = await request(app)
    .get('/api/settings')
    .set('Authorization', `Bearer ${editorToken}`);
  assert(editorGetSettings.status === 200, 'Editor CAN view settings register (200 OK)');

  const adminGetSettings = await request(app)
    .get('/api/settings')
    .set('Authorization', `Bearer ${adminToken}`);
  assert(adminGetSettings.status === 200, 'Admin CAN view settings register (200 OK)');

  // -----------------------------------------------------------
  // 4.3 PROPOSING CHANGES PERMISSIONS
  // -----------------------------------------------------------
  // Viewer attempts to propose change -> Forbidden
  const viewerProposeChange = await request(app)
    .post('/api/changes')
    .set('Authorization', `Bearer ${viewerToken}`)
    .send({
      setting: testSettingId,
      proposedValue: 5,
      reason: 'Viewer attempting to submit change request',
    });
  assert(viewerProposeChange.status === 403, 'Viewer CANNOT propose setting changes (403 Forbidden)');

  // Editor proposes change -> SUCCESS
  const editorProposeChange = await request(app)
    .post('/api/changes')
    .set('Authorization', `Bearer ${editorToken}`)
    .send({
      setting: testSettingId,
      proposedValue: 5,
      reason: 'Increase concurrent sessions for enterprise teams.',
    });
  assert(editorProposeChange.status === 201, 'Editor CAN propose setting changes (201 Created)');
  const changeRequestId = editorProposeChange.body.data._id;

  // -----------------------------------------------------------
  // 4.4 APPROVAL & REJECTION PERMISSIONS (Admin ONLY)
  // -----------------------------------------------------------
  // Viewer attempts to approve change -> Forbidden
  const viewerApproveChange = await request(app)
    .patch(`/api/changes/${changeRequestId}/approve`)
    .set('Authorization', `Bearer ${viewerToken}`)
    .send({ reviewComment: 'Viewer rogue approval attempt' });
  assert(viewerApproveChange.status === 403, 'Viewer CANNOT approve change requests (403 Forbidden)');

  // Editor attempts to approve change -> Forbidden
  const editorApproveChange = await request(app)
    .patch(`/api/changes/${changeRequestId}/approve`)
    .set('Authorization', `Bearer ${editorToken}`)
    .send({ reviewComment: 'Editor self-approval attempt' });
  assert(editorApproveChange.status === 403, 'Editor CANNOT approve change requests (Admin only, 403 Forbidden)');

  // Editor attempts to reject change -> Forbidden
  const editorRejectChange = await request(app)
    .patch(`/api/changes/${changeRequestId}/reject`)
    .set('Authorization', `Bearer ${editorToken}`)
    .send({ reviewComment: 'Editor rejection attempt' });
  assert(editorRejectChange.status === 403, 'Editor CANNOT reject change requests (Admin only, 403 Forbidden)');

  // Admin approves change -> SUCCESS
  const adminApproveChange = await request(app)
    .patch(`/api/changes/${changeRequestId}/approve`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ reviewComment: 'Approved by Security Admin' });
  assert(adminApproveChange.status === 200, 'Admin CAN approve change requests (200 OK)');
  assert(adminApproveChange.body.data.status === 'approved', 'Change request finalized as approved');

  // Verify Setting updated
  const updatedSetting = await Setting.findById(testSettingId);
  assert(updatedSetting.currentValue === 5, 'Setting value was updated to 5 by Admin approval');

  // -----------------------------------------------------------
  // 4.5 HISTORY & DASHBOARD ACCESS
  // -----------------------------------------------------------
  const viewerHistory = await request(app)
    .get('/api/history')
    .set('Authorization', `Bearer ${viewerToken}`);
  assert(viewerHistory.status === 200, 'Viewer CAN view change history (200 OK)');
  assert(viewerHistory.body.count >= 1, 'Viewer can see approved audit record');

  const viewerDashboard = await request(app)
    .get('/api/dashboard/stats')
    .set('Authorization', `Bearer ${viewerToken}`);
  assert(viewerDashboard.status === 200, 'Viewer CAN view dashboard statistics (200 OK)');

  await teardownTestDb();

  // Summary
  console.log(`\n${BOLD}================================================================${RESET}`);
  console.log(`${BOLD} AUTH & RBAC SUMMARY: ${passedTests}/${totalTests} Tests Passed (${failedTests} Failed)${RESET}`);
  console.log(`${BOLD}================================================================${RESET}\n`);

  if (failedTests > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runAuthTestSuite().catch(async (err) => {
  console.error('Fatal auth test failure:', err);
  if (mongoServer) await mongoServer.stop();
  process.exit(1);
});


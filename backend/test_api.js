process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'configchange_api_test_jwt_secret_2026';

const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('./server');
const { User, Setting, ChangeRequest } = require('./models');
const generateToken = require('./utils/generateToken');

// Color formatting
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
  console.log('Starting in-memory MongoDB engine for live API testing...');
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();

  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }

  await mongoose.connect(uri);
  console.log('Connected to in-memory test database.\n');
}

async function teardownTestDb() {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
}

async function runApiTestSuite() {
  console.log(`${BOLD}====================================================${RESET}`);
  console.log(`${BOLD} ConfigChange Log - REST API End-to-End Test Suite ${RESET}`);
  console.log(`${BOLD}====================================================${RESET}\n`);

  await setupTestDb();

  // Seed a test admin and editor user
  const adminUser = await User.create({
    name: 'Admin Reviewer',
    email: 'admin@configchange.org',
    password: 'password123',
    role: 'admin',
  });
  const adminToken = generateToken(adminUser);

  const editorUser = await User.create({
    name: 'Jane Editor',
    email: 'editor@configchange.org',
    password: 'password123',
    role: 'editor',
  });
  const editorToken = generateToken(editorUser);

  let createdSettingId = null;
  let secondSettingId = null;
  let changeRequestId1 = null;
  let changeRequestId2 = null;

  // -----------------------------------------------------------
  // 1. SETTINGS API TESTS
  // -----------------------------------------------------------
  console.log(`${BOLD}1. SETTINGS API (GET, POST, GET /:id)${RESET}`);

  // 1.1 POST /api/settings - Create valid setting (Admin)
  const createRes1 = await request(app)
    .post('/api/settings')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      settingName: 'Session Inactivity Timeout',
      settingKey: 'SESSION_TIMEOUT_MINS',
      description: 'Minutes before an idle session expires.',
      currentValue: 15,
      dataType: 'number',
      category: 'Security',
    });

  assert(createRes1.status === 201, 'POST /api/settings returns 201 Created');
  assert(createRes1.body.success === true, 'POST /api/settings body success is true');
  assert(createRes1.body.data.settingKey === 'SESSION_TIMEOUT_MINS', 'Stores uppercase settingKey');
  assert(createRes1.body.data.currentValue === 15, 'Stores correct currentValue');
  createdSettingId = createRes1.body.data._id;

  // 1.2 POST /api/settings - Create a second setting for filtering (Admin)
  const createRes2 = await request(app)
    .post('/api/settings')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      settingName: 'Dark Mode Default',
      settingKey: 'UI_DARK_MODE_DEFAULT',
      description: 'Toggle default theme for new users.',
      currentValue: true,
      dataType: 'boolean',
      category: 'UI',
    });
  assert(createRes2.status === 201, 'POST /api/settings creates second setting in "UI" category');
  secondSettingId = createRes2.body.data._id;

  // 1.3 POST /api/settings - Missing required fields
  const missingFieldRes = await request(app)
    .post('/api/settings')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      settingName: 'Incomplete Setting',
    });
  assert(missingFieldRes.status === 400, 'POST /api/settings returns 400 when required fields are missing');

  // 1.4 POST /api/settings - Duplicate settingKey
  const duplicateKeyRes = await request(app)
    .post('/api/settings')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      settingName: 'Duplicate Setting',
      settingKey: 'SESSION_TIMEOUT_MINS', // Already exists
      currentValue: 30,
      dataType: 'number',
    });
  assert(duplicateKeyRes.status === 409, 'POST /api/settings returns 409 Conflict on duplicate settingKey');

  // 1.5 GET /api/settings - Retrieve all settings
  const getAllRes = await request(app)
    .get('/api/settings')
    .set('Authorization', `Bearer ${editorToken}`);
  assert(getAllRes.status === 200, 'GET /api/settings returns 200 OK');
  assert(getAllRes.body.count === 2, 'GET /api/settings returns all registered settings (count: 2)');

  // 1.6 GET /api/settings?category=Security - Filter by category
  const filterCatRes = await request(app)
    .get('/api/settings?category=Security')
    .set('Authorization', `Bearer ${editorToken}`);
  assert(filterCatRes.status === 200, 'GET /api/settings?category=Security returns 200 OK');
  assert(filterCatRes.body.count === 1, 'Correctly filters settings by category (count: 1)');
  assert(filterCatRes.body.data[0].category === 'Security', 'Filtered item has Security category');

  // 1.7 GET /api/settings?search=Dark - Search by keyword
  const searchRes = await request(app)
    .get('/api/settings?search=Dark')
    .set('Authorization', `Bearer ${editorToken}`);
  assert(searchRes.status === 200, 'GET /api/settings?search=Dark returns 200 OK');
  assert(searchRes.body.count === 1, 'Search matches setting name (count: 1)');
  assert(searchRes.body.data[0].settingKey === 'UI_DARK_MODE_DEFAULT', 'Search matches correct setting key');

  // 1.8 GET /api/settings/:id - Retrieve single setting
  const getSingleRes = await request(app)
    .get(`/api/settings/${createdSettingId}`)
    .set('Authorization', `Bearer ${editorToken}`);
  assert(getSingleRes.status === 200, 'GET /api/settings/:id returns 200 OK');
  assert(getSingleRes.body.data._id === createdSettingId, 'Returns matching setting document');

  // 1.9 GET /api/settings/:id - Invalid ObjectId format
  const badIdRes = await request(app)
    .get('/api/settings/invalid-object-id-123')
    .set('Authorization', `Bearer ${editorToken}`);
  assert(badIdRes.status === 400, 'GET /api/settings/:id returns 400 Bad Request on invalid ObjectId format');

  // 1.10 GET /api/settings/:id - Non-existent valid ObjectId
  const nonExistentId = new mongoose.Types.ObjectId();
  const notFoundRes = await request(app)
    .get(`/api/settings/${nonExistentId}`)
    .set('Authorization', `Bearer ${editorToken}`);
  assert(notFoundRes.status === 404, 'GET /api/settings/:id returns 404 when setting does not exist');

  // -----------------------------------------------------------
  // 2. CHANGE REQUEST API TESTS
  // -----------------------------------------------------------
  console.log(`\n${BOLD}2. CHANGE REQUEST API (GET, POST, GET /:id)${RESET}`);

  // 2.1 POST /api/changes - Submit valid change request (Editor)
  const submitChangeRes1 = await request(app)
    .post('/api/changes')
    .set('Authorization', `Bearer ${editorToken}`)
    .send({
      setting: createdSettingId,
      proposedValue: 30,
      reason: 'Increase timeout from 15 to 30 mins for compliance review.',
    });

  assert(submitChangeRes1.status === 201, 'POST /api/changes returns 201 Created');
  assert(submitChangeRes1.body.data.status === 'pending', 'Change request initial status is "pending"');
  assert(submitChangeRes1.body.data.oldValue === 15, 'Snapshots current setting value as oldValue (15)');
  assert(submitChangeRes1.body.data.proposedValue === 30, 'Stores proposedValue (30)');
  changeRequestId1 = submitChangeRes1.body.data._id;

  // 2.2 POST /api/changes - Submit second change request for rejection testing (Editor)
  const submitChangeRes2 = await request(app)
    .post('/api/changes')
    .set('Authorization', `Bearer ${editorToken}`)
    .send({
      setting: secondSettingId,
      proposedValue: false,
      reason: 'Disable dark mode by default for accessibility trial.',
    });
  assert(submitChangeRes2.status === 201, 'POST /api/changes creates second change request');
  changeRequestId2 = submitChangeRes2.body.data._id;

  // 2.3 POST /api/changes - Rejects missing or short reason (< 5 characters)
  const shortReasonRes = await request(app)
    .post('/api/changes')
    .set('Authorization', `Bearer ${editorToken}`)
    .send({
      setting: createdSettingId,
      proposedValue: 45,
      reason: 'Fix', // shorter than 5 chars
    });
  assert(shortReasonRes.status === 400, 'POST /api/changes rejects reason shorter than 5 characters (400)');

  // 2.4 POST /api/changes - Rejects data type mismatch in proposedValue
  const mismatchValueRes = await request(app)
    .post('/api/changes')
    .set('Authorization', `Bearer ${editorToken}`)
    .send({
      setting: createdSettingId, // dataType is number
      proposedValue: 'not-a-number',
      reason: 'Attempting invalid data type assignment',
    });
  assert(mismatchValueRes.status === 400, 'POST /api/changes rejects proposedValue data type mismatch (400)');

  // 2.5 POST /api/changes - Target setting does not exist
  const nonExistentSettingReq = await request(app)
    .post('/api/changes')
    .set('Authorization', `Bearer ${editorToken}`)
    .send({
      setting: new mongoose.Types.ObjectId(),
      proposedValue: 10,
      reason: 'Valid justification on phantom setting',
    });
  assert(nonExistentSettingReq.status === 404, 'POST /api/changes returns 404 if target setting does not exist');

  // 2.6 GET /api/changes - Retrieve all change requests
  const getAllChangesRes = await request(app)
    .get('/api/changes')
    .set('Authorization', `Bearer ${editorToken}`);
  assert(getAllChangesRes.status === 200, 'GET /api/changes returns 200 OK');
  assert(getAllChangesRes.body.count === 2, 'GET /api/changes returns all requests (count: 2)');

  // 2.7 GET /api/changes?status=pending - Filter by status
  const filterPendingChanges = await request(app)
    .get('/api/changes?status=pending')
    .set('Authorization', `Bearer ${editorToken}`);
  assert(filterPendingChanges.status === 200, 'GET /api/changes?status=pending returns 200 OK');
  assert(filterPendingChanges.body.count === 2, 'Returns both pending requests');

  // 2.8 GET /api/changes/:id - Retrieve specific change request
  const getSingleChangeRes = await request(app)
    .get(`/api/changes/${changeRequestId1}`)
    .set('Authorization', `Bearer ${editorToken}`);
  assert(getSingleChangeRes.status === 200, 'GET /api/changes/:id returns 200 OK');
  assert(getSingleChangeRes.body.data._id === changeRequestId1, 'Returns matching change request document');

  // -----------------------------------------------------------
  // 3. APPROVAL & REJECTION WORKFLOW API TESTS
  // -----------------------------------------------------------
  console.log(`\n${BOLD}3. APPROVAL & REJECTION WORKFLOW API${RESET}`);

  // 3.1 PATCH /api/changes/:id/approve - Approve pending request (Admin)
  const approveRes = await request(app)
    .patch(`/api/changes/${changeRequestId1}/approve`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      reviewComment: 'Approved in weekly security sync.',
    });

  assert(approveRes.status === 200, 'PATCH /api/changes/:id/approve returns 200 OK');
  assert(approveRes.body.data.status === 'approved', 'Status updated to "approved"');
  assert(approveRes.body.data.reviewComment === 'Approved in weekly security sync.', 'Review comment stored');
  assert(approveRes.body.data.reviewedAt !== null, 'reviewedAt timestamp recorded');

  // Verify that the actual setting in the database was updated
  const updatedSettingCheck = await request(app)
    .get(`/api/settings/${createdSettingId}`)
    .set('Authorization', `Bearer ${editorToken}`);
  assert(
    updatedSettingCheck.body.data.currentValue === 30,
    'Setting currentValue was successfully updated from 15 to 30 upon approval'
  );
  assert(
    String(updatedSettingCheck.body.data.updatedBy._id) === String(adminUser._id),
    'Setting updatedBy was set to approving reviewer'
  );

  // 3.2 PATCH /api/changes/:id/approve - Prevent re-approving an already approved request
  const reApproveRes = await request(app)
    .patch(`/api/changes/${changeRequestId1}/approve`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      reviewComment: 'Attempting duplicate approval',
    });
  assert(reApproveRes.status === 400, 'Blocks re-approving an already finalized request (400)');

  // 3.3 PATCH /api/changes/:id/reject - Reject second pending request (Admin)
  const rejectRes = await request(app)
    .patch(`/api/changes/${changeRequestId2}/reject`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      reviewComment: 'Rejected: Dark mode default remains standard for now.',
    });

  assert(rejectRes.status === 200, 'PATCH /api/changes/:id/reject returns 200 OK');
  assert(rejectRes.body.data.status === 'rejected', 'Status updated to "rejected"');
  assert(
    rejectRes.body.data.reviewComment.includes('Dark mode default remains standard'),
    'Rejection reviewComment stored'
  );

  // Verify that the rejected setting in the database was NEVER modified
  const unModifiedSettingCheck = await request(app)
    .get(`/api/settings/${secondSettingId}`)
    .set('Authorization', `Bearer ${editorToken}`);
  assert(
    unModifiedSettingCheck.body.data.currentValue === true,
    'Setting currentValue remains TRUE (explicitly UNMODIFIED on rejection)'
  );

  // 3.4 PATCH /api/changes/:id/reject - Prevent re-rejecting an already rejected request
  const reRejectRes = await request(app)
    .patch(`/api/changes/${changeRequestId2}/reject`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      reviewComment: 'Attempting duplicate rejection',
    });
  assert(reRejectRes.status === 400, 'Blocks re-rejecting an already finalized request (400)');

  // -----------------------------------------------------------
  // 4. HISTORY API TESTS
  // -----------------------------------------------------------
  console.log(`\n${BOLD}4. HISTORY API (GET /api/history)${RESET}`);

  // 4.1 GET /api/history - Retrieve all finalized changes
  const historyRes = await request(app)
    .get('/api/history')
    .set('Authorization', `Bearer ${editorToken}`);
  assert(historyRes.status === 200, 'GET /api/history returns 200 OK');
  assert(historyRes.body.count === 2, 'History contains both finalized requests (1 approved, 1 rejected)');
  assert(
    historyRes.body.data.every((item) => ['approved', 'rejected'].includes(item.status)),
    'All history records have approved or rejected status (no pending)'
  );
  assert(
    historyRes.body.data[0].oldValue !== undefined && historyRes.body.data[0].proposedValue !== undefined,
    'History records include both oldValue and proposedValue comparison'
  );
  assert(
    historyRes.body.data[0].setting && historyRes.body.data[0].setting.settingName,
    'History records include populated setting name'
  );
  assert(
    historyRes.body.data[0].requestedBy && historyRes.body.data[0].reviewedBy,
    'History records include populated requester and reviewer details'
  );

  // 4.2 GET /api/history?status=approved - Filter by approved status
  const approvedHistoryRes = await request(app)
    .get('/api/history?status=approved')
    .set('Authorization', `Bearer ${editorToken}`);
  assert(approvedHistoryRes.status === 200, 'GET /api/history?status=approved returns 200 OK');
  assert(approvedHistoryRes.body.count === 1, 'Returns only approved history (count: 1)');
  assert(approvedHistoryRes.body.data[0].status === 'approved', 'Record status is "approved"');

  // 4.3 GET /api/history?status=rejected - Filter by rejected status
  const rejectedHistoryRes = await request(app)
    .get('/api/history?status=rejected')
    .set('Authorization', `Bearer ${editorToken}`);
  assert(rejectedHistoryRes.status === 200, 'GET /api/history?status=rejected returns 200 OK');
  assert(rejectedHistoryRes.body.count === 1, 'Returns only rejected history (count: 1)');
  assert(rejectedHistoryRes.body.data[0].status === 'rejected', 'Record status is "rejected"');

  // 4.4 GET /api/history?setting=:id - Filter by specific setting
  const settingHistoryRes = await request(app)
    .get(`/api/history?setting=${createdSettingId}`)
    .set('Authorization', `Bearer ${editorToken}`);
  assert(settingHistoryRes.status === 200, 'GET /api/history?setting=:id returns 200 OK');
  assert(settingHistoryRes.body.count === 1, 'Returns history specifically for the requested setting');

  // -----------------------------------------------------------
  // 5. DASHBOARD STATS API TESTS
  // -----------------------------------------------------------
  console.log(`\n${BOLD}5. DASHBOARD STATS API (GET /api/dashboard/stats)${RESET}`);

  const dashboardRes = await request(app)
    .get('/api/dashboard/stats')
    .set('Authorization', `Bearer ${editorToken}`);
  assert(dashboardRes.status === 200, 'GET /api/dashboard/stats returns 200 OK');
  assert(dashboardRes.body.data.totalSettings === 2, 'Reports accurate totalSettings: 2');
  assert(dashboardRes.body.data.requests.pending === 0, 'Reports accurate pending count: 0');
  assert(dashboardRes.body.data.requests.approved === 1, 'Reports accurate approved count: 1');
  assert(dashboardRes.body.data.requests.rejected === 1, 'Reports accurate rejected count: 1');
  assert(dashboardRes.body.data.requests.total === 2, 'Reports accurate total requests: 2');
  assert(Array.isArray(dashboardRes.body.data.recentChanges), 'Provides recentChanges list array');
  assert(dashboardRes.body.data.recentChanges.length === 2, 'recentChanges contains 2 items');

  // -----------------------------------------------------------
  // 6. HEALTH & 404 TESTS
  // -----------------------------------------------------------
  console.log(`\n${BOLD}6. INFRASTRUCTURE & ERROR HANDLING${RESET}`);

  const healthRes = await request(app).get('/api/health');
  assert(healthRes.status === 200, 'GET /api/health responds with 200 OK');
  assert(healthRes.body.status === 'ok', 'Health status is "ok"');

  const notFoundRouteRes = await request(app).get('/api/non-existent-route-endpoint');
  assert(notFoundRouteRes.status === 404, 'Accessing undefined route triggers 404 Not Found error');
  assert(notFoundRouteRes.body.success === false, 'Error response includes success: false');

  await teardownTestDb();

  // Summary
  console.log(`\n${BOLD}====================================================${RESET}`);
  console.log(`${BOLD} API TEST SUMMARY: ${passedTests}/${totalTests} Tests Passed (${failedTests} Failed)${RESET}`);
  console.log(`${BOLD}====================================================${RESET}\n`);

  if (failedTests > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runApiTestSuite().catch(async (err) => {
  console.error('Fatal API test suite failure:', err);
  if (mongoServer) await mongoServer.stop();
  process.exit(1);
});

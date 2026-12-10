/**
 * ConfigChange Log - Full Integration & User Flows Verification Suite
 * 
 * Verifies:
 * Task 2: Backend API Connection & Response Contracts
 * Task 3: Admin, Editor, and Viewer User Flows
 * Task 4: Error Handling & Security Boundary Enforcement
 * Task 5: Data Consistency & Audit Immutability
 */

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'configchange_integration_verification_jwt_secret_2026';

const mongoose = require('mongoose');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('./server');
const { User, Setting, ChangeRequest } = require('./models');

// ANSI Colors for readable console output
const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const YELLOW = '\x1b[33m';
const CYAN = '\x1b[36m';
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
    console.log(`  [${GREEN}PASS${RESET}] ${testName}`);
  } else {
    failedTests++;
    failures.push({ testName, details });
    console.error(`  [${RED}FAIL${RESET}] ${testName} ${details ? '- ' + details : ''}`);
  }
}

let mongoServer;
let isInMemoryMongo = false;

async function setupDatabase() {
  console.log(`${CYAN}Initializing MongoDB database environment...${RESET}`);
  try {
    // Attempt local real MongoDB first if configured and accessible
    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();
    isInMemoryMongo = true;
    console.log(`  Database engine: ${YELLOW}In-Memory MongoDB (mongodb-memory-server v11.3.0)${RESET}`);
    console.log(`  Connection URI: ${uri}\n`);

    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    await mongoose.connect(uri);
  } catch (err) {
    console.error('Failed to initialize database engine:', err);
    process.exit(1);
  }
}

async function teardownDatabase() {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
}

async function seedInitialUsers() {
  console.log(`${CYAN}Seeding initial RBAC user accounts...${RESET}`);
  const users = [
    {
      name: 'Integration Admin',
      email: 'admin@configchange.com',
      password: 'password123',
      role: 'admin',
    },
    {
      name: 'Integration Editor',
      email: 'editor@configchange.com',
      password: 'password123',
      role: 'editor',
    },
    {
      name: 'Integration Viewer',
      email: 'viewer@configchange.com',
      password: 'password123',
      role: 'viewer',
    },
  ];

  for (const u of users) {
    await User.create(u);
  }
  console.log(`  [${GREEN}OK${RESET}] Admin, Editor, and Viewer accounts created.\n`);
}

async function runIntegrationSuite() {
  console.log(`${BOLD}========================================================================${RESET}`);
  console.log(`${BOLD}  ConfigChange Log - Comprehensive End-to-End Integration Test Suite   ${RESET}`);
  console.log(`${BOLD}========================================================================\n`);

  await setupDatabase();
  await seedInitialUsers();

  // State shared across user flows
  let adminToken = '';
  let editorToken = '';
  let viewerToken = '';
  let adminUserId = '';
  let editorUserId = '';
  let viewerUserId = '';
  let createdSettingId = '';
  let approvedChangeId = '';
  let rejectedChangeId = '';

  // ==========================================
  // SECTION 1: AUTHENTICATION & LOGIN FLOWS
  // ==========================================
  console.log(`${BOLD}1. AUTHENTICATION & PERSONA LOGIN FLOWS${RESET}`);

  // Admin Login
  const adminLoginRes = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@configchange.com', password: 'password123' });

  assert(adminLoginRes.status === 200, 'Admin login responds with 200 OK');
  assert(Boolean(adminLoginRes.body.token), 'Admin login returns a valid JWT token');
  assert(adminLoginRes.body.data?.role === 'admin', 'Admin user profile contains role: "admin"');
  adminToken = adminLoginRes.body.token;
  adminUserId = adminLoginRes.body.data?._id;

  // Editor Login
  const editorLoginRes = await request(app)
    .post('/api/auth/login')
    .send({ email: 'editor@configchange.com', password: 'password123' });

  assert(editorLoginRes.status === 200, 'Editor login responds with 200 OK');
  assert(Boolean(editorLoginRes.body.token), 'Editor login returns a valid JWT token');
  assert(editorLoginRes.body.data?.role === 'editor', 'Editor user profile contains role: "editor"');
  editorToken = editorLoginRes.body.token;
  editorUserId = editorLoginRes.body.data?._id;

  // Viewer Login
  const viewerLoginRes = await request(app)
    .post('/api/auth/login')
    .send({ email: 'viewer@configchange.com', password: 'password123' });

  assert(viewerLoginRes.status === 200, 'Viewer login responds with 200 OK');
  assert(Boolean(viewerLoginRes.body.token), 'Viewer login returns a valid JWT token');
  assert(viewerLoginRes.body.data?.role === 'viewer', 'Viewer user profile contains role: "viewer"');
  viewerToken = viewerLoginRes.body.token;
  viewerUserId = viewerLoginRes.body.data?._id;

  console.log();

  // ==========================================
  // SECTION 2: ADMIN USER FLOWS
  // ==========================================
  console.log(`${BOLD}2. ADMIN USER FLOWS${RESET}`);

  // Flow: View Dashboard
  const adminDashRes = await request(app)
    .get('/api/dashboard/stats')
    .set('Authorization', `Bearer ${adminToken}`);

  assert(adminDashRes.status === 200, 'Admin can view dashboard statistics (200 OK)');
  assert(adminDashRes.body.success === true, 'Dashboard response has success: true');
  assert(typeof adminDashRes.body.data.totalSettings === 'number', 'Dashboard returns totalSettings count');
  assert(typeof adminDashRes.body.data.requests === 'object', 'Dashboard returns requests breakdown object');
  assert(Array.isArray(adminDashRes.body.data.recentChanges), 'Dashboard returns recentChanges array');

  // Flow: Create a Setting
  const createSettingRes = await request(app)
    .post('/api/settings')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      settingName: 'Maintenance Mode Flag',
      settingKey: 'SYSTEM_MAINTENANCE_MODE',
      description: 'Controls whether public traffic is redirected to the maintenance landing page.',
      category: 'System',
      dataType: 'boolean',
      currentValue: false,
    });

  assert(createSettingRes.status === 201, 'Admin can create a new setting (201 Created)');
  assert(createSettingRes.body.data?.settingKey === 'SYSTEM_MAINTENANCE_MODE', 'Setting key stored in uppercase format');
  assert(createSettingRes.body.data?.currentValue === false, 'Setting initial currentValue stored as false');
  createdSettingId = createSettingRes.body.data?._id;

  // Flow: Propose a Change (Admin Proposing Change)
  const adminProposeRes = await request(app)
    .post('/api/changes')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      settingId: createdSettingId,
      proposedValue: true,
      reason: 'Scheduled database indexing and cluster migration window',
    });

  assert(adminProposeRes.status === 201, 'Admin can propose a setting change (201 Created)');
  assert(adminProposeRes.body.data?.status === 'pending', 'Change request initial status is "pending"');
  assert(adminProposeRes.body.data?.oldValue === false, 'Change request accurately captures oldValue snapshot (false)');
  assert(adminProposeRes.body.data?.proposedValue === true, 'Change request captures proposedValue (true)');
  approvedChangeId = adminProposeRes.body.data?._id;

  // Flow: Approve a Pending Change
  const approveRes = await request(app)
    .patch(`/api/changes/${approvedChangeId}/approve`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      reviewComment: 'Approved for execution during off-peak maintenance window.',
    });

  assert(approveRes.status === 200, 'Admin can approve a pending change request (200 OK)');
  assert(approveRes.body.data?.status === 'approved', 'Change request status transitions to "approved"');
  assert(approveRes.body.data?.reviewedBy?._id?.toString() === adminUserId.toString(), 'Approval records reviewer reference');
  assert(approveRes.body.data?.reviewComment === 'Approved for execution during off-peak maintenance window.', 'Approval comment recorded');

  // Verify Setting value actually updated
  const settingAfterApproveRes = await request(app)
    .get(`/api/settings/${createdSettingId}`)
    .set('Authorization', `Bearer ${adminToken}`);

  assert(settingAfterApproveRes.body.data?.currentValue === true, 'DATA CONSISTENCY: Setting currentValue was updated to true');

  // Flow: Propose Another Change and Reject It
  const proposeRejectRes = await request(app)
    .post('/api/changes')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      settingId: createdSettingId,
      proposedValue: false,
      reason: 'Early termination of maintenance window requested',
    });

  assert(proposeRejectRes.status === 201, 'Second change proposal created (201 Created)');
  rejectedChangeId = proposeRejectRes.body.data?._id;

  const rejectRes = await request(app)
    .patch(`/api/changes/${rejectedChangeId}/reject`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      reviewComment: 'Rejected: Maintenance window must complete full verification cycle.',
    });

  assert(rejectRes.status === 200, 'Admin can reject a pending change request (200 OK)');
  assert(rejectRes.body.data?.status === 'rejected', 'Change request status transitions to "rejected"');
  assert(rejectRes.body.data?.reviewComment === 'Rejected: Maintenance window must complete full verification cycle.', 'Rejection comment recorded');

  // Verify Setting value was NOT modified by rejection
  const settingAfterRejectRes = await request(app)
    .get(`/api/settings/${createdSettingId}`)
    .set('Authorization', `Bearer ${adminToken}`);

  assert(settingAfterRejectRes.body.data?.currentValue === true, 'DATA CONSISTENCY: Rejected change left currentValue untouched (true)');

  // Flow: View Audit History
  const historyRes = await request(app)
    .get('/api/history')
    .set('Authorization', `Bearer ${adminToken}`);

  assert(historyRes.status === 200, 'Admin can view audit history (200 OK)');
  assert(Array.isArray(historyRes.body.data), 'Audit history returns array of finalized records');
  assert(historyRes.body.data.length === 2, 'Audit history contains exactly 2 finalized changes (1 approved, 1 rejected)');

  console.log();

  // ==========================================
  // SECTION 3: EDITOR USER FLOWS
  // ==========================================
  console.log(`${BOLD}3. EDITOR USER FLOWS${RESET}`);

  // Flow: Editor View Settings
  const editorSettingsRes = await request(app)
    .get('/api/settings')
    .set('Authorization', `Bearer ${editorToken}`);

  assert(editorSettingsRes.status === 200, 'Editor can view settings register (200 OK)');
  assert(editorSettingsRes.body.data.length >= 1, 'Editor can see registered settings list');

  // Flow: Editor Propose a Change
  const editorProposeRes = await request(app)
    .post('/api/changes')
    .set('Authorization', `Bearer ${editorToken}`)
    .send({
      settingId: createdSettingId,
      proposedValue: false,
      reason: 'Editor requesting post-maintenance restoration of regular traffic',
    });

  assert(editorProposeRes.status === 201, 'Editor can propose a configuration change (201 Created)');
  assert(editorProposeRes.body.data?.requestedBy?._id?.toString() === editorUserId.toString(), 'Proposal attributes requestedBy to Editor');
  const editorProposalId = editorProposeRes.body.data?._id;

  // Flow: Verify Editor CANNOT Approve Changes
  const editorApproveRes = await request(app)
    .patch(`/api/changes/${editorProposalId}/approve`)
    .set('Authorization', `Bearer ${editorToken}`)
    .send({ reviewComment: 'Editor attempting self-approval' });

  assert(editorApproveRes.status === 403, 'Editor approval attempt blocked with 403 Forbidden');

  // Flow: Verify Editor CANNOT Reject Changes
  const editorRejectRes = await request(app)
    .patch(`/api/changes/${editorProposalId}/reject`)
    .set('Authorization', `Bearer ${editorToken}`)
    .send({ reviewComment: 'Editor attempting rejection' });

  assert(editorRejectRes.status === 403, 'Editor rejection attempt blocked with 403 Forbidden');

  // Flow: Verify Editor CANNOT Create Settings
  const editorCreateSettingRes = await request(app)
    .post('/api/settings')
    .set('Authorization', `Bearer ${editorToken}`)
    .send({
      settingName: 'Editor Unauthorized Setting',
      settingKey: 'EDITOR_SETTING',
      currentValue: 'value',
      dataType: 'string',
    });

  assert(editorCreateSettingRes.status === 403, 'Editor cannot create settings (403 Forbidden)');

  console.log();

  // ==========================================
  // SECTION 4: VIEWER USER FLOWS
  // ==========================================
  console.log(`${BOLD}4. VIEWER USER FLOWS${RESET}`);

  // Flow: Viewer View Dashboard
  const viewerDashRes = await request(app)
    .get('/api/dashboard/stats')
    .set('Authorization', `Bearer ${viewerToken}`);

  assert(viewerDashRes.status === 200, 'Viewer can view dashboard statistics (200 OK)');

  // Flow: Viewer View Settings Register
  const viewerSettingsRes = await request(app)
    .get('/api/settings')
    .set('Authorization', `Bearer ${viewerToken}`);

  assert(viewerSettingsRes.status === 200, 'Viewer can view settings register (200 OK)');

  // Flow: Viewer View Audit History
  const viewerHistoryRes = await request(app)
    .get('/api/history')
    .set('Authorization', `Bearer ${viewerToken}`);

  assert(viewerHistoryRes.status === 200, 'Viewer can view audit history (200 OK)');

  // Flow: Verify Viewer CANNOT Create Settings
  const viewerCreateSettingRes = await request(app)
    .post('/api/settings')
    .set('Authorization', `Bearer ${viewerToken}`)
    .send({
      settingName: 'Viewer Setting',
      settingKey: 'VIEWER_SETTING',
      currentValue: 'forbidden',
      dataType: 'string',
    });

  assert(viewerCreateSettingRes.status === 403, 'Viewer cannot create settings (403 Forbidden)');

  // Flow: Verify Viewer CANNOT Propose Changes
  const viewerProposeRes = await request(app)
    .post('/api/changes')
    .set('Authorization', `Bearer ${viewerToken}`)
    .send({
      settingId: createdSettingId,
      proposedValue: false,
      reason: 'Viewer unauthorized proposal attempt',
    });

  assert(viewerProposeRes.status === 403, 'Viewer cannot propose changes (403 Forbidden)');

  // Flow: Verify Viewer CANNOT Approve Changes
  const viewerApproveRes = await request(app)
    .patch(`/api/changes/${editorProposalId}/approve`)
    .set('Authorization', `Bearer ${viewerToken}`)
    .send({ reviewComment: 'Viewer approval attempt' });

  assert(viewerApproveRes.status === 403, 'Viewer cannot approve changes (403 Forbidden)');

  console.log();

  // ==========================================
  // SECTION 5: ERROR HANDLING & EDGE CASES
  // ==========================================
  console.log(`${BOLD}5. ERROR HANDLING & SECURITY VERIFICATION${RESET}`);

  // 1. Incorrect Login Credentials
  const badLoginRes = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@configchange.com', password: 'wrongPassword!#9' });

  assert(badLoginRes.status === 401, 'Rejects incorrect password with 401 Unauthorized');
  assert(badLoginRes.body.success === false, 'Error response includes success: false');

  // 2. Non-existent User Login
  const nonexistentLoginRes = await request(app)
    .post('/api/auth/login')
    .send({ email: 'nobody@configchange.com', password: 'password123' });

  assert(nonexistentLoginRes.status === 401, 'Rejects non-existent email with 401 Unauthorized');

  // 3. Invalid Form Inputs (Missing fields in create setting)
  const invalidSettingRes = await request(app)
    .post('/api/settings')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ settingName: 'Missing required keys' });

  assert(invalidSettingRes.status === 400, 'Rejects setting creation missing required fields with 400 Bad Request');

  // 4. Invalid Form Inputs (Short proposal reason < 5 characters)
  const shortReasonRes = await request(app)
    .post('/api/changes')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({
      settingId: createdSettingId,
      proposedValue: false,
      reason: 'fix', // < 5 chars
    });

  assert(shortReasonRes.status === 400, 'Rejects change proposal with short reason (< 5 chars) with 400 Bad Request');

  // 5. Missing JWT Authorization
  const missingTokenRes = await request(app)
    .get('/api/settings');

  assert(missingTokenRes.status === 401, 'Protected endpoint rejects request without Authorization header with 401');

  // 6. Expired JWT Token
  const expiredToken = jwt.sign(
    { id: adminUserId, email: 'admin@configchange.com', role: 'admin' },
    process.env.JWT_SECRET,
    { expiresIn: '-1s' }
  );

  const expiredTokenRes = await request(app)
    .get('/api/settings')
    .set('Authorization', `Bearer ${expiredToken}`);

  assert(expiredTokenRes.status === 401, 'Protected endpoint rejects expired JWT token with 401 Unauthorized');

  // 7. Re-approving an already finalized change request
  const reApproveRes = await request(app)
    .patch(`/api/changes/${approvedChangeId}/approve`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ reviewComment: 'Attempting duplicate approval' });

  assert(reApproveRes.status === 400, 'Blocks re-approving an already approved change request (400 Bad Request)');

  // 8. Re-rejecting an already finalized change request
  const reRejectRes = await request(app)
    .patch(`/api/changes/${rejectedChangeId}/reject`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ reviewComment: 'Attempting duplicate rejection' });

  assert(reRejectRes.status === 400, 'Blocks re-rejecting an already rejected change request (400 Bad Request)');

  // 9. Non-existent MongoDB ObjectId
  const invalidIdRes = await request(app)
    .get('/api/settings/000000000000000000000000')
    .set('Authorization', `Bearer ${adminToken}`);

  assert(invalidIdRes.status === 404, 'Returns 404 Not Found for non-existent ObjectId');

  // 10. Malformed MongoDB ObjectId
  const malformedIdRes = await request(app)
    .get('/api/settings/invalid-non-hex-id')
    .set('Authorization', `Bearer ${adminToken}`);

  assert(malformedIdRes.status === 400, 'Returns 400 Bad Request for malformed ObjectId string');

  console.log();

  // ==========================================
  // SECTION 6: DATA CONSISTENCY & AUDIT PROOF
  // ==========================================
  console.log(`${BOLD}6. DATA CONSISTENCY & AUDIT TRAIL VERIFICATION${RESET}`);

  // Fetch final setting state directly from DB
  const dbSetting = await Setting.findById(createdSettingId).lean();
  assert(dbSetting.currentValue === true, 'Database confirms Setting.currentValue is true (matching approved value)');
  assert(dbSetting.updatedBy.toString() === adminUserId.toString(), 'Database confirms Setting.updatedBy references the approving admin');

  // Fetch approved change request from DB
  const dbApprovedChange = await ChangeRequest.findById(approvedChangeId)
    .populate('requestedBy', 'name email role')
    .populate('reviewedBy', 'name email role')
    .populate('setting', 'settingName settingKey')
    .lean();

  assert(dbApprovedChange.oldValue === false, 'Audit Record: oldValue matches historical snapshot (false)');
  assert(dbApprovedChange.proposedValue === true, 'Audit Record: proposedValue recorded accurately (true)');
  assert(dbApprovedChange.reason === 'Scheduled database indexing and cluster migration window', 'Audit Record: reason preserved');
  assert(Boolean(dbApprovedChange.requestedBy?.email), 'Audit Record: requester populated');
  assert(Boolean(dbApprovedChange.reviewedBy?.email), 'Audit Record: reviewer populated');
  assert(Boolean(dbApprovedChange.reviewedAt), 'Audit Record: reviewedAt timestamp stored');
  assert(dbApprovedChange.reviewComment === 'Approved for execution during off-peak maintenance window.', 'Audit Record: reviewComment stored');

  // Fetch rejected change request from DB
  const dbRejectedChange = await ChangeRequest.findById(rejectedChangeId)
    .populate('requestedBy', 'name email role')
    .populate('reviewedBy', 'name email role')
    .lean();

  assert(dbRejectedChange.oldValue === true, 'Audit Record: rejected proposal captured oldValue at proposal time (true)');
  assert(dbRejectedChange.proposedValue === false, 'Audit Record: proposedValue captured (false)');
  assert(dbRejectedChange.status === 'rejected', 'Audit Record: status finalized as rejected');
  assert(dbRejectedChange.reviewComment === 'Rejected: Maintenance window must complete full verification cycle.', 'Audit Record: rejection reason stored');

  console.log();

  // ==========================================
  // SUMMARY REPORT
  // ==========================================
  console.log(`${BOLD}========================================================================${RESET}`);
  console.log(`${BOLD}  INTEGRATION TEST SUMMARY: ${passedTests}/${totalTests} Tests Passed (${failedTests} Failed) ${RESET}`);
  console.log(`${BOLD}========================================================================${RESET}`);
  console.log(`Database Used: ${isInMemoryMongo ? 'In-Memory MongoDB (mongodb-memory-server)' : 'Real MongoDB Service'}`);

  await teardownDatabase();

  if (failedTests > 0) {
    console.error(`\nFailed tests:`);
    failures.forEach((f) => console.error(` - ${f.testName}: ${f.details}`));
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runIntegrationSuite().catch((err) => {
  console.error('Unhandled verification error:', err);
  process.exit(1);
});


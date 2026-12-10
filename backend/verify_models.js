const mongoose = require('mongoose');
const { User, Setting, ChangeRequest } = require('./models');

// Color helpers for clean CLI output
const PASS = '\x1b[32mPASS\x1b[0m';
const FAIL = '\x1b[31mFAIL\x1b[0m';
const BOLD = '\x1b[1m';
const RESET = '\x1b[0m';

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function assert(condition, testName, details = '') {
  totalTests++;
  if (condition) {
    passedTests++;
    console.log(`  [${PASS}] ${testName}`);
  } else {
    failedTests++;
    console.error(`  [${FAIL}] ${testName} ${details ? '- ' + details : ''}`);
  }
}

async function runVerificationSuite() {
  console.log(`\n${BOLD}====================================================${RESET}`);
  console.log(`${BOLD} ConfigChange Log - Model Verification Test Suite ${RESET}`);
  console.log(`${BOLD}====================================================${RESET}\n`);

  // -----------------------------------------------------------
  // TEST GROUP 1: User Model Validations
  // -----------------------------------------------------------
  console.log(`${BOLD}1. USER MODEL TESTS${RESET}`);

  // 1.1 Valid User passes
  const validUser = new User({
    name: 'Jane Doe',
    email: 'jane.doe@company.org',
    password: 'securePassword123',
    role: 'editor',
  });
  assert(validUser.validateSync() === undefined, 'Valid user instantiates without validation error');

  // 1.2 Missing required fields (name, email, password)
  const emptyUser = new User({});
  const emptyUserErr = emptyUser.validateSync();
  assert(!!emptyUserErr?.errors['name'], 'Rejects missing user name');
  assert(!!emptyUserErr?.errors['email'], 'Rejects missing user email');
  assert(!!emptyUserErr?.errors['password'], 'Rejects missing user password');

  // 1.3 Invalid email formats
  const invalidEmailUser1 = new User({
    name: 'Bad Email 1',
    email: 'plainaddress',
    password: 'password123',
  });
  const invalidEmailUser2 = new User({
    name: 'Bad Email 2',
    email: 'user@domain',
    password: 'password123',
  });
  assert(!!invalidEmailUser1.validateSync()?.errors['email'], 'Rejects invalid email without @ or domain (plainaddress)');
  assert(!!invalidEmailUser2.validateSync()?.errors['email'], 'Rejects invalid email missing TLD (user@domain)');

  // 1.4 Invalid role values
  const invalidRoleUser = new User({
    name: 'Super User',
    email: 'superuser@test.com',
    password: 'password123',
    role: 'superadmin', // Invalid role
  });
  assert(!!invalidRoleUser.validateSync()?.errors['role'], 'Rejects invalid role value ("superadmin")');

  // 1.5 Short password
  const shortPassUser = new User({
    name: 'Short Pass',
    email: 'short@test.com',
    password: '123',
  });
  assert(!!shortPassUser.validateSync()?.errors['password'], 'Rejects password shorter than 6 characters');

  // 1.6 Password stripping in toJSON()
  const userJson = validUser.toJSON();
  assert(userJson.password === undefined, 'toJSON() strips sensitive password field');

  // -----------------------------------------------------------
  // TEST GROUP 2: Setting Model Validations
  // -----------------------------------------------------------
  console.log(`\n${BOLD}2. SETTING MODEL TESTS${RESET}`);

  // 2.1 Valid Settings across all data types
  const stringSetting = new Setting({
    settingName: 'App Name',
    settingKey: 'APP_NAME',
    currentValue: 'ConfigChange Log',
    dataType: 'string',
  });
  assert(stringSetting.validateSync() === undefined, 'Valid string setting passes validation');

  const numberSetting = new Setting({
    settingName: 'Max Retries',
    settingKey: 'MAX_RETRIES',
    currentValue: 5,
    dataType: 'number',
  });
  assert(numberSetting.validateSync() === undefined, 'Valid number setting passes validation');

  const booleanSetting = new Setting({
    settingName: 'Maintenance Mode',
    settingKey: 'MAINTENANCE_MODE',
    currentValue: false, // tests falsy boolean handling
    dataType: 'boolean',
  });
  assert(booleanSetting.validateSync() === undefined, 'Valid boolean setting passes validation (including false)');

  const jsonSetting = new Setting({
    settingName: 'Feature Flags',
    settingKey: 'FEATURE_FLAGS',
    currentValue: { newNav: true, betaUsers: ['alice', 'bob'] },
    dataType: 'JSON',
  });
  assert(jsonSetting.validateSync() === undefined, 'Valid JSON setting passes validation (object & arrays)');

  // 2.2 Missing required fields (settingName, settingKey, currentValue, dataType)
  const emptySetting = new Setting({});
  const emptySettingErr = emptySetting.validateSync();
  assert(!!emptySettingErr?.errors['settingName'], 'Rejects missing settingName');
  assert(!!emptySettingErr?.errors['settingKey'], 'Rejects missing settingKey');
  assert(!!emptySettingErr?.errors['currentValue'], 'Rejects missing currentValue');

  // 2.3 Invalid settingKey characters
  const invalidKeySetting = new Setting({
    settingName: 'Invalid Key Setting',
    settingKey: 'app key with spaces!',
    currentValue: 'test',
    dataType: 'string',
  });
  assert(!!invalidKeySetting.validateSync()?.errors['settingKey'], 'Rejects settingKey with spaces or invalid special characters');

  // 2.4 Data Type Mismatch Checks
  const stringMismatch = new Setting({
    settingName: 'String Expected',
    settingKey: 'STR_KEY',
    currentValue: 12345, // Number supplied
    dataType: 'string',
  });
  assert(!!stringMismatch.validateSync()?.errors['currentValue'], 'Catches data type mismatch: number provided for string dataType');

  const numberMismatch = new Setting({
    settingName: 'Number Expected',
    settingKey: 'NUM_KEY',
    currentValue: 'not-a-number', // String supplied
    dataType: 'number',
  });
  assert(!!numberMismatch.validateSync()?.errors['currentValue'], 'Catches data type mismatch: string provided for number dataType');

  const booleanMismatch = new Setting({
    settingName: 'Boolean Expected',
    settingKey: 'BOOL_KEY',
    currentValue: 'true', // String "true" supplied
    dataType: 'boolean',
  });
  assert(!!booleanMismatch.validateSync()?.errors['currentValue'], 'Catches data type mismatch: string "true" provided for boolean dataType');

  const jsonMismatch = new Setting({
    settingName: 'JSON Expected',
    settingKey: 'JSON_KEY',
    currentValue: 'plain string instead of object',
    dataType: 'JSON',
  });
  assert(!!jsonMismatch.validateSync()?.errors['currentValue'], 'Catches data type mismatch: string provided for JSON dataType');

  // -----------------------------------------------------------
  // TEST GROUP 3: ChangeRequest Model Validations
  // -----------------------------------------------------------
  console.log(`\n${BOLD}3. CHANGEREQUEST MODEL TESTS${RESET}`);

  const mockSettingId = new mongoose.Types.ObjectId();
  const mockUserId1 = new mongoose.Types.ObjectId();
  const mockUserId2 = new mongoose.Types.ObjectId();

  // 3.1 Valid pending change request
  const validRequest = new ChangeRequest({
    setting: mockSettingId,
    oldValue: 'dark',
    proposedValue: 'light',
    reason: 'Upgrading UI theme to meet brand guidelines.',
    requestedBy: mockUserId1,
  });
  assert(validRequest.validateSync() === undefined, 'Valid ChangeRequest passes validation with default pending status');
  assert(validRequest.status === 'pending', 'Default status is initialized as "pending"');
  assert(validRequest.requestedAt instanceof Date, 'requestedAt timestamp initialized automatically');

  // 3.2 Missing required fields (setting, oldValue, proposedValue, reason, requestedBy)
  const emptyRequest = new ChangeRequest({});
  const emptyReqErr = emptyRequest.validateSync();
  assert(!!emptyReqErr?.errors['setting'], 'Rejects missing setting reference');
  assert(!!emptyReqErr?.errors['oldValue'], 'Rejects missing oldValue snapshot');
  assert(!!emptyReqErr?.errors['proposedValue'], 'Rejects missing proposedValue');
  assert(!!emptyReqErr?.errors['reason'], 'Rejects missing reason');
  assert(!!emptyReqErr?.errors['requestedBy'], 'Rejects missing requestedBy user');

  // 3.3 Reason validation (mandatory & min-length)
  const shortReasonRequest = new ChangeRequest({
    setting: mockSettingId,
    oldValue: 10,
    proposedValue: 20,
    reason: 'Fix', // shorter than 5 chars
    requestedBy: mockUserId1,
  });
  assert(!!shortReasonRequest.validateSync()?.errors['reason'], 'Rejects reason shorter than 5 characters ("Fix")');

  // 3.4 Invalid status value
  const invalidStatusRequest = new ChangeRequest({
    setting: mockSettingId,
    oldValue: 10,
    proposedValue: 20,
    reason: 'Valid justification provided',
    requestedBy: mockUserId1,
    status: 'unknown_status',
  });
  assert(!!invalidStatusRequest.validateSync()?.errors['status'], 'Rejects invalid status value ("unknown_status")');

  // -----------------------------------------------------------
  // TEST GROUP 4: Approval & Rejection Workflow Tests
  // -----------------------------------------------------------
  console.log(`\n${BOLD}4. APPROVAL & REJECTION WORKFLOW INTEGRITY${RESET}`);

  // 4.1 Verification that approved changes update settings
  const targetSetting = new Setting({
    _id: mockSettingId,
    settingName: 'Session Timeout Minutes',
    settingKey: 'SESSION_TIMEOUT_MINS',
    currentValue: 15,
    dataType: 'number',
    createdBy: mockUserId1,
  });

  const approvalReq = new ChangeRequest({
    setting: targetSetting,
    oldValue: 15,
    proposedValue: 30,
    reason: 'Extended session duration per client security committee approval.',
    requestedBy: mockUserId1,
  });

  // Execute approval
  await approvalReq.approveAndApply(mockUserId2, 'Approved by SecOps');

  assert(targetSetting.currentValue === 30, 'Approved change correctly updates setting currentValue to proposedValue (15 -> 30)');
  assert(String(targetSetting.updatedBy) === String(mockUserId2), 'Setting updatedBy is set to the approving reviewer');
  assert(approvalReq.status === 'approved', 'ChangeRequest status updated to "approved"');
  assert(String(approvalReq.reviewedBy) === String(mockUserId2), 'ChangeRequest reviewedBy set to reviewer');
  assert(approvalReq.reviewedAt instanceof Date, 'ChangeRequest reviewedAt timestamp recorded');
  assert(approvalReq.reviewComment === 'Approved by SecOps', 'ChangeRequest reviewComment stored');

  // 4.2 Verification that rejected changes DO NOT update settings
  const targetSettingForReject = new Setting({
    _id: new mongoose.Types.ObjectId(),
    settingName: 'Max Upload Size MB',
    settingKey: 'MAX_UPLOAD_SIZE_MB',
    currentValue: 50,
    dataType: 'number',
    createdBy: mockUserId1,
  });

  const rejectReq = new ChangeRequest({
    setting: targetSettingForReject,
    oldValue: 50,
    proposedValue: 500,
    reason: 'Need to upload large 500MB files.',
    requestedBy: mockUserId1,
  });

  // Execute rejection
  await rejectReq.rejectRequest(mockUserId2, 'Rejected: Server bandwidth limits exceed threshold.');

  assert(targetSettingForReject.currentValue === 50, 'Rejected request explicitly leaves setting currentValue UNMODIFIED (remains 50)');
  assert(rejectReq.status === 'rejected', 'ChangeRequest status updated to "rejected"');
  assert(String(rejectReq.reviewedBy) === String(mockUserId2), 'ChangeRequest reviewedBy set to reviewer');
  assert(rejectReq.reviewedAt instanceof Date, 'ChangeRequest reviewedAt timestamp recorded');
  assert(rejectReq.reviewComment === 'Rejected: Server bandwidth limits exceed threshold.', 'Rejection reviewComment stored');

  // 4.3 Cannot re-approve or re-reject a finalized request
  let doubleApprovalBlocked = false;
  try {
    await approvalReq.approveAndApply(mockUserId2, 'Attempting re-approval');
  } catch (err) {
    doubleApprovalBlocked = true;
  }
  assert(doubleApprovalBlocked, 'Re-approving an already approved request is blocked');

  let doubleRejectBlocked = false;
  try {
    await rejectReq.rejectRequest(mockUserId2, 'Attempting re-rejection');
  } catch (err) {
    doubleRejectBlocked = true;
  }
  assert(doubleRejectBlocked, 'Re-rejecting an already rejected request is blocked');

  // -----------------------------------------------------------
  // TEST GROUP 5: Historical Immutability Tests
  // -----------------------------------------------------------
  console.log(`\n${BOLD}5. AUDIT IMMUTABILITY TESTS${RESET}`);

  const checkPreSaveError = (docModifier) => {
    return new Promise((resolve) => {
      const doc = ChangeRequest.hydrate({
        _id: new mongoose.Types.ObjectId(),
        setting: mockSettingId,
        oldValue: 'val_old',
        proposedValue: 'val_new',
        reason: 'Original reason',
        requestedBy: mockUserId1,
        reviewedBy: mockUserId2,
        status: 'approved',
        __v: 0,
      });

      docModifier(doc);

      ChangeRequest.schema.s.hooks.execPre('save', doc, [() => {}], (err) => {
        resolve(err);
      });
    });
  };

  const oldValueErr = await checkPreSaveError((d) => { d.oldValue = 'tampered'; });
  assert(!!oldValueErr && oldValueErr.message.includes('oldValue cannot be modified'), 'Blocks altering oldValue on historical record');

  const proposedValueErr = await checkPreSaveError((d) => { d.proposedValue = 'tampered'; });
  assert(!!proposedValueErr && proposedValueErr.message.includes('proposedValue on an already approved'), 'Blocks altering proposedValue on finalized change request');

  const reasonErr = await checkPreSaveError((d) => { d.reason = 'tampered reason'; });
  assert(!!reasonErr && reasonErr.message.includes('reason on an already approved'), 'Blocks altering reason on finalized change request');

  const statusErr = await checkPreSaveError((d) => { d.status = 'pending'; });
  assert(!!statusErr && statusErr.message.includes('status of an already approved'), 'Blocks reverting status of an already approved change request');

  const settingRefErr = await checkPreSaveError((d) => { d.setting = new mongoose.Types.ObjectId(); });
  assert(!!settingRefErr && settingRefErr.message.includes('setting reference cannot be modified'), 'Blocks altering setting reference on finalized change request');

  // Summary
  console.log(`\n${BOLD}====================================================${RESET}`);
  console.log(`${BOLD} VERIFICATION SUMMARY: ${passedTests}/${totalTests} Tests Passed (${failedTests} Failed)${RESET}`);
  console.log(`${BOLD}====================================================${RESET}\n`);

  if (failedTests > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runVerificationSuite().catch((err) => {
  console.error('Unexpected test error:', err);
  process.exit(1);
});

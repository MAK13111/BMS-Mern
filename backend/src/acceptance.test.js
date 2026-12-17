import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { expectData, expectError, startAcceptanceApp, waitFor } from './acceptance.harness.js';

describe('End-to-end acceptance (FR-01..FR-30, Business Rules 1..12)', () => {
  let api;
  let cleanup;
  const state = {};

  const NOW = new Date();
  const TODAY = NOW.toISOString();
  const TODAY_DATE = TODAY.slice(0, 10);
  const PAST_DUE = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString();
  const FUTURE_DUE = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

  before(async () => {
    ({ api, cleanup } = await startAcceptanceApp());
  });

  after(async () => {
    if (cleanup) await cleanup();
  });

  async function login(username, password) {
    const res = await api.post('/api/auth/login', { username, password });
    return expectData(res, 200, `login ${username}`);
  }

  it('FR-01 / FR-02 / Rule 2: first Admin setup, sessions, and account lockout protection', async () => {
    let res = await api.get('/api/auth/setup-status');
    assert.equal(expectData(res, 200, 'setup-status empty').setupRequired, true);

    res = await api.post('/api/auth/setup', {
      username: 'owner',
      password: 'Owner@123',
      confirmPassword: 'Owner@123',
    });
    const setup = expectData(res, 201, 'initial admin setup');
    assert.ok(setup.token);
    assert.equal(setup.user.username, 'owner');
    assert.equal(setup.user.role, 'Admin');
    state.adminToken = setup.token;
    state.adminId = setup.user.id;

    res = await api.get('/api/auth/setup-status');
    assert.equal(expectData(res, 200, 'setup-status after setup').setupRequired, false);

    // FR-01: setup is only allowed while zero users exist.
    res = await api.post('/api/auth/setup', {
      username: 'owner2',
      password: 'Owner@123',
      confirmPassword: 'Owner@123',
    });
    assert.ok(res.status >= 400 && res.status < 500, `second setup must fail, got ${res.status}`);
    assert.equal(res.body.success, false);

    res = await api.post('/api/auth/login', { username: 'owner', password: 'wrong-pass' });
    expectError(res, { status: 401, code: 'INVALID_CREDENTIALS', label: 'wrong password' });

    const session = await login('owner', 'Owner@123');
    assert.equal(session.user.role, 'Admin');

    res = await api.get('/api/auth/me', { token: session.token });
    const me = expectData(res, 200, 'auth me');
    assert.equal(me.id, state.adminId);
    assert.equal(me.permissions.canViewProfitReport, true);

    res = await api.get('/api/auth/me');
    expectError(res, { status: 401, label: 'unauthenticated me' });

    res = await api.get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.database, 'connected');

    // Rule 2: signed-in / last active accounts are protected.
    res = await api.delete(`/api/users/${state.adminId}`, { token: session.token });
    expectError(res, { status: 409, code: 'ACCOUNT_LOCKOUT_GUARD', label: 'self delete' });
    res = await api.patch(`/api/users/${state.adminId}`, { isActive: false }, { token: session.token });
    expectError(res, { status: 409, code: 'ACCOUNT_LOCKOUT_GUARD', label: 'self deactivate' });
    res = await api.patch(`/api/users/${state.adminId}`, { role: 'User' }, { token: session.token });
    expectError(res, { status: 409, code: 'ACCOUNT_LOCKOUT_GUARD', label: 'self demote' });

    res = await api.post('/api/auth/logout', {}, { token: session.token });
    expectData(res, 200, 'logout');
  });

  it('FR-03 / FR-29: Admin user management, password reset, deactivation and permissions', async () => {
    let res = await api.post(
      '/api/users',
      { username: 'staff1', password: 'Staff@123', role: 'User' },
      { token: state.adminToken }
    );
    let staff = expectData(res, 201, 'create staff');
    state.staffId = staff.id;
    assert.equal(staff.role, 'User');

    res = await api.post(
      '/api/users',
      { username: 'STAFF1', password: 'Staff@123', role: 'User' },
      { token: state.adminToken }
    );
    expectError(res, { status: 409, code: 'DUPLICATE_USERNAME', label: 'duplicate username' });
    res = await api.post(
      '/api/users',
      { username: 'x', password: '123', role: 'User' },
      { token: state.adminToken }
    );
    expectError(res, { status: 400, code: 'VALIDATION_ERROR', label: 'invalid user payload' });

    const staffPermissions = {
      canEditSaleBills: true,
      canRecordBorrowPayments: true,
      canManageVouchers: false,
      canViewProfitReport: false,
      canViewBalanceSheet: false,
      canViewCostPrice: false,
      maxDiscountPct: 5,
      canExportReports: true,
    };
    res = await api.patch(
      `/api/users/${state.staffId}/permissions`,
      staffPermissions,
      { token: state.adminToken }
    );
    let data = expectData(res, 200, 'set staff permissions');
    assert.equal(data.permissions.maxDiscountPct, 5);
    assert.equal(data.permissions.canManageVouchers, false);
    assert.equal(data.permissions.canEditSaleBills, true);

    res = await api.patch(`/api/users/${state.adminId}/permissions`, { canViewCostPrice: false }, { token: state.adminToken });
    expectError(res, { status: 400, code: 'INVALID_PERMISSION_TARGET', label: 'admin permission target' });

    // Invalid tokens are rejected before any role check.
    res = await api.get('/api/users', { token: 'not-a-real-token' });
    expectError(res, { status: 401, label: 'invalid token rejected' });

    // Rule 1: Staff cannot list or create users.
    let session = await login('staff1', 'Staff@123');
    assert.equal(session.user.permissions.canViewProfitReport, false);
    res = await api.get('/api/users', { token: session.token });
    expectError(res, { status: 403, code: 'FORBIDDEN', label: 'staff list users' });
    res = await api.post(
      '/api/users',
      { username: 'hacker', password: 'Hack@123', role: 'Admin' },
      { token: session.token }
    );
    expectError(res, { status: 403, code: 'FORBIDDEN', label: 'staff create user' });

    // Lockout guard: cannot delete the last active user.
    res = await api.post(
      '/api/users',
      { username: 'admin2', password: 'Admin@123', role: 'Admin' },
      { token: state.adminToken }
    );
    const admin2 = expectData(res, 201, 'create admin2');
    res = await api.patch(`/api/users/${admin2.id}`, { isActive: false }, { token: state.adminToken });
    expectData(res, 200, 'deactivate admin2');
    res = await api.delete(`/api/users/${admin2.id}`, { token: state.adminToken });
    expectData(res, 200, 'delete admin2');

    // Deleting staff1 invalidates the live session immediately (auth resolves live user).
    res = await api.delete(`/api/users/${state.staffId}`, { token: state.adminToken });
    expectData(res, 200, 'delete staff');
    res = await api.get('/api/auth/me', { token: session.token });
    expectError(res, { status: 401, label: 'deleted user token' });

    // Re-create staff1 with a reset password and deactivation checks.
    res = await api.post(
      '/api/users',
      { username: 'staff1', password: 'Staff@123', role: 'User' },
      { token: state.adminToken }
    );
    staff = expectData(res, 201, 'recreate staff');
    state.staffId = staff.id;
    res = await api.patch(`/api/users/${state.staffId}/password`, { password: 'NewStaff@456' }, { token: state.adminToken });
    expectData(res, 200, 'reset password');
    res = await api.post('/api/auth/login', { username: 'staff1', password: 'Staff@123' });
    expectError(res, { status: 401, code: 'INVALID_CREDENTIALS', label: 'old password rejected' });

    res = await api.patch(`/api/users/${state.staffId}/permissions`, staffPermissions, { token: state.adminToken });
    expectData(res, 200, 'reapply permissions');

    res = await api.patch(`/api/users/${state.staffId}`, { isActive: false }, { token: state.adminToken });
    assert.equal(expectData(res, 200, 'deactivate staff').isActive, false);
    res = await api.post('/api/auth/login', { username: 'staff1', password: 'NewStaff@456' });
    expectError(res, { status: 403, code: 'ACCOUNT_DEACTIVATED', label: 'deactivated login' });
    res = await api.patch(`/api/users/${state.staffId}`, { isActive: true }, { token: state.adminToken });
    expectData(res, 200, 'reactivate staff');

    // Rule 2: cannot deactivate or delete the last active user (admin2 inactive, staff active).
    res = await api.patch(`/api/users/${state.staffId}`, { isActive: false }, { token: state.adminToken });
    expectData(res, 200, 'deactivate staff again');
    res = await api.patch(`/api/users/${state.adminId}`, { isActive: false }, { token: state.adminToken });
    expectError(res, { status: 409, code: 'ACCOUNT_LOCKOUT_GUARD', label: 'deactivate last active' });
    res = await api.patch(`/api/users/${state.staffId}`, { isActive: true }, { token: state.adminToken });
    expectData(res, 200, 'reactivate staff final');

    session = await login('staff1', 'NewStaff@456');
    state.staffToken = session.token;
    assert.equal(session.user.permissions.canEditSaleBills, true);
  });

  it('FR-17 / FR-25 / Rule 1: Parties and Departments with edit and delete safeguards', async () => {
    let res = await api.post(
      '/api/parties',
      { name: 'Sharma Textiles', phone: '9876500001', address: 'Johari Bazaar', gstNumber: '08AABCS1234F1Z1' },
      { token: state.adminToken }
    );
    let data = expectData(res, 201, 'create supplier');
    state.supplierId = data.id;
    assert.equal(data.name, 'Sharma Textiles');

    res = await api.post('/api/parties', { name: 'sharma textiles' }, { token: state.adminToken });
    expectError(res, { status: 409, code: 'DUPLICATE_PARTY', label: 'duplicate party' });

    res = await api.patch(
      `/api/parties/${state.supplierId}`,
      { phone: '9876500002', address: 'MI Road, Jaipur' },
      { token: state.adminToken }
    );
    data = expectData(res, 200, 'update party');
    assert.equal(data.phone, '9876500002');
    assert.equal(data.name, 'Sharma Textiles');

    res = await api.post('/api/parties/departments', { name: 'Men' }, { token: state.adminToken });
    state.deptMenId = expectData(res, 201, 'create dept Men').id;
    res = await api.post('/api/parties/departments', { name: 'Accessories' }, { token: state.adminToken });
    state.deptAccId = expectData(res, 201, 'create dept Accessories').id;
    res = await api.post('/api/parties/departments', { name: 'men' }, { token: state.adminToken });
    expectError(res, { status: 409, code: 'DUPLICATE_DEPARTMENT', label: 'duplicate dept' });
    res = await api.patch(`/api/parties/departments/${state.deptAccId}`, { name: 'Accessories & Caps' }, { token: state.adminToken });
    assert.equal(expectData(res, 200, 'rename dept').name, 'Accessories & Caps');

    res = await api.post('/api/parties', { name: 'Temp Supplier' }, { token: state.adminToken });
    const temp = expectData(res, 201, 'temp party');
    res = await api.delete(`/api/parties/${temp.id}`, { token: state.staffToken });
    expectError(res, { status: 403, code: 'FORBIDDEN', label: 'staff delete party' });
    res = await api.delete(`/api/parties/${temp.id}`, { token: state.adminToken });
    expectData(res, 200, 'admin delete unused party');
    res = await api.get('/api/parties', { token: state.staffToken });
    assert.ok(!expectData(res, 200, 'list parties').some((p) => p.id === temp.id));
  });

  it('FR-04 / FR-05 / FR-06 / Rule 4 / Rule 6 / Rule 8: Purchases, barcodes, supplier discount isolation and auto-cash', async () => {
    const basePurchase = (overrides) => ({
      partyId: state.supplierId,
      billDate: TODAY,
      invoiceNumber: 'INV-100',
      paymentType: 'Credited',
      upfrontPaidPaise: 0,
      dueDate: FUTURE_DUE,
      cgstPct: 0,
      sgstPct: 0,
      igstPct: 0,
      supplierDiscountPct: 10,
      ...overrides,
    });

    // Purchase A (Admin, credited, 10% supplier discount): cost drops, retail price stays (Rule 6).
    let res = await api.post(
      '/api/purchases',
      basePurchase({
        items: [
          { itemName: 'Shirt', departmentId: state.deptMenId, size: 'M', quantity: 4, buyRatePaise: 10000, intendedSellPricePaise: 20000 },
          { itemName: 'Jeans', departmentId: state.deptMenId, size: '32', quantity: 2, buyRatePaise: 30000, intendedSellPricePaise: 40000 },
        ],
      }),
      { token: state.adminToken }
    );
    let data = expectData(res, 201, 'create purchase A');
    state.purchaseA = data.bill;
    state.purchaseAId = data.bill.id;
    assert.equal(data.convertedToCash, false);
    assert.equal(data.bill.paymentType, 'Credited');
    assert.equal(data.bill.subtotalPaise, 100000);
    assert.equal(data.bill.discountAmountPaise, 10000);
    assert.equal(data.bill.netPayablePaise, 90000);
    assert.equal(data.bill.items[0].effectiveBuyRatePaise, 9000);
    assert.equal(data.bill.items[0].intendedSellPricePaise, 20000);
    assert.equal(data.barcodes.length, 6);
    assert.equal(data.barcodes[0].barcode, 'BC000001');
    assert.equal(data.barcodes[0].buyRatePaise, 9000);
    assert.equal(data.barcodes[0].sellPricePaise, 20000);
    state.barcodesA = data.barcodes;

    // Purchase B (Staff, credited but fully paid upfront -> auto-converts to Cash per Rule 4).
    res = await api.post(
      '/api/purchases',
      basePurchase({
        invoiceNumber: 'INV-101',
        paymentType: 'Credited',
        upfrontPaidPaise: 5000,
        supplierDiscountPct: 0,
        items: [{ itemName: 'Cap', departmentId: state.deptAccId, size: 'Free', quantity: 1, buyRatePaise: 5000, intendedSellPricePaise: 10000 }],
      }),
      { token: state.staffToken }
    );
    data = expectData(res, 201, 'create purchase B');
    state.purchaseBId = data.bill.id;
    assert.equal(data.convertedToCash, true);
    assert.equal(data.bill.paymentType, 'Cash');
    assert.equal(data.bill.netPayablePaise, 5000);
    assert.equal(data.bill.upfrontPaidPaise, 5000);
    assert.equal(data.bill.remainingPaise, 0);
    assert.equal(data.barcodes[0].barcode, 'BC000007');

    // Purchase C (Admin, Cash): eligible for deletion later (FR-07).
    res = await api.post(
      '/api/purchases',
      basePurchase({
        invoiceNumber: 'INV-102',
        paymentType: 'Cash',
        supplierDiscountPct: 0,
        items: [{ itemName: 'Belt', departmentId: state.deptAccId, size: 'Free', quantity: 1, buyRatePaise: 7000, intendedSellPricePaise: 12000 }],
      }),
      { token: state.adminToken }
    );
    data = expectData(res, 201, 'create purchase C');
    state.purchaseCId = data.bill.id;
    assert.equal(data.barcodes[0].barcode, 'BC000008');

    res = await api.post('/api/purchases', basePurchase({ items: [] }), { token: state.adminToken });
    expectError(res, { status: 400, code: 'VALIDATION_ERROR', label: 'empty purchase items' });
    res = await api.post(
      '/api/purchases',
      basePurchase({
        partyId: '000000000000000000000099',
        items: [{ itemName: 'X', departmentId: state.deptMenId, size: 'M', quantity: 1, buyRatePaise: 100, intendedSellPricePaise: 200 }],
      }),
      { token: state.adminToken }
    );
    expectError(res, { status: 404, code: 'PARTY_NOT_FOUND', label: 'missing supplier party' });

    // FR-05: barcode and label listings.
    res = await api.get(`/api/purchases/${state.purchaseAId}/barcodes`, { token: state.adminToken });
    data = expectData(res, 200, 'purchase A barcodes');
    assert.equal(data.barcodes.length, 6);
    state.unitByBarcode = Object.fromEntries(data.barcodes.map((b) => [b.barcode, b]));
    res = await api.get(`/api/inventory/labels?purchaseBillId=${state.purchaseAId}`, { token: state.adminToken });
    assert.equal(expectData(res, 200, 'purchase A labels').length, 6);

    // FR-06: list, filter and detail views.
    res = await api.get('/api/purchases?paymentType=Credited', { token: state.adminToken });
    data = expectData(res, 200, 'list credited purchases');
    assert.equal(data.pagination.total, 1);
    assert.equal(data.items[0].id, state.purchaseAId);
    res = await api.get('/api/purchases?paymentType=Cash', { token: state.adminToken });
    assert.equal(expectData(res, 200, 'list cash purchases').pagination.total, 2);
    res = await api.get(`/api/purchases/${state.purchaseAId}`, { token: state.staffToken });
    data = expectData(res, 200, 'get purchase A');
    assert.equal(data.billNumber, 'PB-0001');
    assert.equal(data.partySnapshot.name, 'Sharma Textiles');

    // Rule 8: availability lookups.
    res = await api.get('/api/inventory/barcodes/BC000001/available', { token: state.adminToken });
    data = expectData(res, 200, 'available barcode lookup');
    assert.equal(data.status, 'AVAILABLE');
    assert.equal(data.buyRatePaise, 9000);
    assert.equal(data.sellPricePaise, 20000);
    res = await api.get('/api/inventory/barcodes/BC000001/sold', { token: state.adminToken });
    expectError(res, { status: 409, code: 'BARCODE_NOT_SOLD', label: 'unsold unit sold lookup' });
    res = await api.get('/api/inventory/barcodes/BC999999/available', { token: state.adminToken });
    expectError(res, { status: 404, code: 'BARCODE_NOT_FOUND', label: 'unknown barcode' });

    // FR-17 / FR-25: referenced parties and departments cannot be deleted.
    res = await api.delete(`/api/parties/${state.supplierId}`, { token: state.adminToken });
    expectError(res, { status: 409, code: 'ENTITY_IN_USE', label: 'delete referenced party' });
    res = await api.delete(`/api/parties/departments/${state.deptMenId}`, { token: state.adminToken });
    expectError(res, { status: 409, code: 'ENTITY_IN_USE', label: 'delete referenced department' });
    res = await api.delete(`/api/parties/departments/${state.deptAccId}`, { token: state.staffToken });
    expectError(res, { status: 403, code: 'FORBIDDEN', label: 'staff delete department' });

    // Rule 9: barcode counter advanced atomically to 8 assigned units.
    res = await api.get('/api/settings/barcode-counter', { token: state.adminToken });
    data = expectData(res, 200, 'barcode counter after purchases');
    assert.equal(data.lastSeq, 8);
    assert.equal(data.nextSeq, 9);
    assert.equal(data.nextBarcode, 'BC000009');

    // FR-16: valuation reflects discounted cost and retail price.
    res = await api.get('/api/inventory/valuation', { token: state.adminToken });
    data = expectData(res, 200, 'valuation after purchases');
    assert.equal(data.totalQty, 8);
    assert.equal(data.totalCostValuePaise, 102000);
    assert.equal(data.totalRetailValuePaise, 182000);
  });

  it('FR-22 / Rule 11: Old Data import validation, rollback, safety snapshot and access control', async () => {
    let res = await api.get('/api/inventory/old-data', { token: state.adminToken });
    assert.deepEqual(expectData(res, 200, 'old data empty'), []);

    res = await api.post(
      '/api/backup/import-old-data',
      {
        rows: [
          { itemCode: 'OLD-001', itemName: 'Legacy Shirt', barcode: 'OLDBC001', remainingQty: 2, purchaseMrpPaise: 30000, saleMrpPaise: 70000 },
          { itemCode: 'OLD-002', itemName: '', barcode: 'OLDBC002', remainingQty: 1, purchaseMrpPaise: 50000, saleMrpPaise: 90000 },
        ],
      },
      { token: state.adminToken }
    );
    expectError(res, { status: 400, code: 'OLD_DATA_IMPORT_VALIDATION_FAILED', label: 'missing itemName' });
    res = await api.get('/api/inventory/old-data', { token: state.adminToken });
    assert.deepEqual(expectData(res, 200, 'old data unchanged after invalid'), []);

    res = await api.post(
      '/api/backup/import-old-data',
      {
        rows: [
          { itemCode: 'OLD-X', itemName: 'Dup A', barcode: 'DUPBC1', legacyUniqueId: 'LEG-DUP', remainingQty: 1, purchaseMrpPaise: 1000, saleMrpPaise: 2000 },
          { itemCode: 'OLD-X', itemName: 'Dup B', barcode: 'DUPBC1', legacyUniqueId: 'LEG-DUP', remainingQty: 1, purchaseMrpPaise: 1000, saleMrpPaise: 2000 },
        ],
      },
      { token: state.adminToken }
    );
    expectError(res, { status: 400, code: 'OLD_DATA_IMPORT_VALIDATION_FAILED', label: 'duplicate rows' });

    // Rule 11: barcode clash with new purchased stock is rejected before any replacement.
    res = await api.post(
      '/api/backup/import-old-data',
      { rows: [{ itemCode: 'OLD-CONFLICT', itemName: 'Clash', barcode: 'BC000001', remainingQty: 1, purchaseMrpPaise: 1000, saleMrpPaise: 2000 }] },
      { token: state.adminToken }
    );
    expectError(res, { status: 400, code: 'OLD_DATA_IMPORT_VALIDATION_FAILED', label: 'stock barcode conflict' });

    // Rule 1: Staff cannot overwrite Old Data.
    res = await api.post('/api/backup/import-old-data', { rows: [] }, { token: state.staffToken });
    expectError(res, { status: 403, code: 'FORBIDDEN', label: 'staff import old data' });

    const rows = [
      { itemCode: 'OLD-001', itemName: 'Legacy Shirt', barcode: 'OLDBC001', legacyUniqueId: 'LEG-1', size: 'M', remainingQty: 2, purchaseMrpPaise: 30000, saleMrpPaise: 70000 },
      { itemCode: 'OLD-002', itemName: 'Legacy Jacket', barcode: 'OLDBC002', legacyUniqueId: 'LEG-2', size: 'XL', remainingQty: 1, purchaseMrpPaise: 50000, saleMrpPaise: 90000 },
      { itemCode: 'OLD-003', itemName: 'Legacy Coat', barcode: 'OLDBC003', legacyUniqueId: 'LEG-3', size: 'L', remainingQty: 3, purchaseMrpPaise: 50000, saleMrpPaise: 80000 },
    ];
    res = await api.post('/api/backup/import-old-data', { rows }, { token: state.adminToken });
    let data = expectData(res, 201, 'import old data');
    assert.equal(data.importedCount, 3);
    assert.equal(data.safetySnapshot.backupType, 'PRE_OLD_DATA_SAFETY');
    assert.ok(data.safetySnapshot.fileName.startsWith('bms-safety'));
    state.oldSafetySnapshotId = data.safetySnapshot.id;

    res = await api.get('/api/inventory/old-data', { token: state.adminToken });
    data = expectData(res, 200, 'list old data admin');
    assert.equal(data.length, 3);
    state.old1 = data.find((d) => d.barcode === 'OLDBC001');
    state.old2 = data.find((d) => d.barcode === 'OLDBC002');
    state.old3 = data.find((d) => d.barcode === 'OLDBC003');
    assert.equal(state.old1.remainingQty, 2);
    assert.equal(state.old1.purchaseMrpPaise, 30000);
    assert.equal(state.old1.saleMrpPaise, 70000);
    assert.equal(state.old1.stockValuePaise, 60000);

    // FR-29: Staff without canViewCostPrice do not receive purchase cost fields.
    res = await api.get('/api/inventory/old-data', { token: state.staffToken });
    const staffOld = expectData(res, 200, 'list old data staff');
    assert.equal(staffOld.length, 3);
    assert.equal(staffOld[0].purchaseMrpPaise, undefined);
    assert.equal(staffOld[0].stockValuePaise, undefined);

    // Rule 11: failed re-validation leaves existing Old Data intact.
    res = await api.post(
      '/api/backup/import-old-data',
      { rows: [{ itemCode: '', itemName: '', barcode: '', remainingQty: -1 }] },
      { token: state.adminToken }
    );
    expectError(res, { status: 400, code: 'OLD_DATA_IMPORT_VALIDATION_FAILED', label: 'invalid re-import' });
    res = await api.get('/api/inventory/old-data', { token: state.adminToken });
    assert.equal(expectData(res, 200, 'old data intact').length, 3);

    res = await api.get('/api/backup', { token: state.adminToken });
    data = expectData(res, 200, 'backup list after old data import');
    assert.ok(data.some((b) => b.id === state.oldSafetySnapshotId && b.backupType === 'PRE_OLD_DATA_SAFETY'));
    assert.ok(data.some((b) => b.backupType === 'OLD_DATA_IMPORT'));
  });

  it('FR-16 / FR-24 / FR-25 / FR-29: Inventory catalog, thresholds, item editing and valuation', async () => {
    let res = await api.get('/api/inventory/items', { token: state.adminToken });
    const items = expectData(res, 200, 'items admin');
    const shirt = items.find((i) => i.name === 'Shirt' && i.size === 'M');
    const cap = items.find((i) => i.name === 'Cap' && i.size === 'Free');
    const belt = items.find((i) => i.name === 'Belt' && i.size === 'Free');
    assert.ok(shirt && cap && belt);
    assert.equal(shirt.remainingQty, 4);
    assert.equal(shirt.avgBuyRatePaise, 9000);
    assert.equal(shirt.intendedSellPricePaise, 20000);
    assert.equal(shirt.minStockThreshold, 0);
    assert.equal(shirt.departmentName, 'Men');
    state.shirtItemId = shirt.id;
    state.capItemId = cap.id;
    state.beltItemId = belt.id;

    // FR-29: cost visibility differs by permission.
    res = await api.get('/api/inventory/items', { token: state.staffToken });
    const staffShirt = expectData(res, 200, 'items staff').find((i) => i.id === shirt.id);
    assert.equal(staffShirt.avgBuyRatePaise, undefined);
    assert.equal(staffShirt.intendedSellPricePaise, 20000);

    // FR-25: Admin edits item details; available unit snapshots update.
    res = await api.patch(
      `/api/inventory/items/${state.capItemId}`,
      { name: 'Baseball Cap', size: 'Free', intendedSellPricePaise: 12000, minStockThreshold: 2 },
      { token: state.adminToken }
    );
    let updated = expectData(res, 200, 'edit item');
    assert.equal(updated.name, 'Baseball Cap');
    assert.equal(updated.intendedSellPricePaise, 12000);
    assert.equal(updated.minStockThreshold, 2);

    res = await api.get('/api/inventory/barcodes/BC000007/available', { token: state.adminToken });
    const capUnit = expectData(res, 200, 'cap unit after edit');
    assert.equal(capUnit.itemName, 'Baseball Cap');
    assert.equal(capUnit.sellPricePaise, 12000);
    state.capUnit = capUnit;

    res = await api.patch(`/api/inventory/items/${state.capItemId}`, { name: 'Belt' }, { token: state.adminToken });
    expectError(res, { status: 409, code: 'ITEM_ALREADY_EXISTS', label: 'duplicate item edit' });

    // Rule 1: Staff cannot edit items or thresholds.
    res = await api.patch(`/api/inventory/items/${state.capItemId}`, { intendedSellPricePaise: 100 }, { token: state.staffToken });
    expectError(res, { status: 403, code: 'FORBIDDEN', label: 'staff edit item' });
    res = await api.patch(`/api/inventory/items/${state.shirtItemId}/threshold`, { minStockThreshold: 5 }, { token: state.staffToken });
    expectError(res, { status: 403, code: 'FORBIDDEN', label: 'staff edit threshold' });

    // FR-24: threshold > 0 raises low-stock alerts; threshold 0 disables them.
    res = await api.patch(`/api/inventory/items/${state.shirtItemId}/threshold`, { minStockThreshold: 5 }, { token: state.adminToken });
    assert.equal(expectData(res, 200, 'shirt threshold 5').minStockThreshold, 5);
    res = await api.get('/api/inventory/valuation', { token: state.adminToken });
    let valuation = expectData(res, 200, 'valuation with thresholds');
    assert.ok(valuation.lowStock.some((l) => l.name === 'Shirt'));
    assert.ok(valuation.lowStock.some((l) => l.name === 'Baseball Cap'));

    res = await api.patch(`/api/inventory/items/${state.shirtItemId}/threshold`, { minStockThreshold: 0 }, { token: state.adminToken });
    assert.equal(expectData(res, 200, 'shirt threshold 0').minStockThreshold, 0);
    res = await api.patch(`/api/inventory/items/${state.capItemId}`, { minStockThreshold: 0 }, { token: state.adminToken });
    expectData(res, 200, 'cap threshold 0');
    valuation = expectData(
      await api.get('/api/inventory/valuation', { token: state.adminToken }),
      200,
      'valuation without alerts'
    );
    assert.equal(valuation.lowStock.length, 0);

    assert.equal(valuation.totalSkus, 7);
    assert.equal(valuation.totalQty, 14);
    assert.equal(valuation.totalCostValuePaise, 362000);
    assert.equal(valuation.totalRetailValuePaise, 654000);
    assert.ok(Array.isArray(valuation.byDepartment) && valuation.byDepartment.length > 0);

    // FR-29: Staff valuation omits cost fields and department cost values.
    res = await api.get('/api/inventory/valuation', { token: state.staffToken });
    const staffVal = expectData(res, 200, 'valuation staff');
    assert.equal(staffVal.totalCostValuePaise, undefined);
    assert.equal(staffVal.avgBuyRatePaise, undefined);
    assert.ok(staffVal.byDepartment.every((d) => d.costValuePaise === undefined));
  });

  it('FR-09 / FR-10 / FR-11 / Rule 4 / Rule 7 / Rule 8: POS sales, payment modes and discount guards', async () => {
    const units = state.unitByBarcode;
    const saleLine = (barcode, overrides = {}) => {
      const unit = units[barcode];
      return {
        stockSource: 'NEW',
        unitBarcodeId: unit.id,
        barcode: unit.barcode,
        itemName: unit.itemName,
        size: unit.size,
        costPricePaise: unit.buyRatePaise,
        mrpPaise: unit.sellPricePaise,
        quantity: 1,
        ...overrides,
      };
    };
    const baseSale = (overrides) => ({
      billDate: TODAY,
      customerName: '',
      customerPhone: '',
      paymentMode: 'Cash',
      ...overrides,
    });

    // Rule 7: discount safety cap, negative input, invalid split, and Staff discount limit.
    let res = await api.post('/api/sales', baseSale({ paymentMode: 'Split', cashPaidPaise: 5000, onlinePaidPaise: 5000, items: [saleLine('BC000002')] }), { token: state.adminToken });
    expectError(res, { status: 400, code: 'INVALID_PAYMENT', label: 'split mismatch' });
    res = await api.post('/api/sales', baseSale({ discountAmountPaise: 30000, items: [saleLine('BC000002')] }), { token: state.adminToken });
    expectError(res, { status: 400, code: 'DISCOUNT_SAFETY_CAP', label: 'discount exceeds subtotal' });
    res = await api.post('/api/sales', baseSale({ discountAmountPaise: -100, items: [saleLine('BC000002')] }), { token: state.adminToken });
    expectError(res, { status: 400, code: 'VALIDATION_ERROR', label: 'negative discount' });
    res = await api.post('/api/sales', baseSale({ items: [saleLine('BC000002', { overridePricePaise: -1 })] }), { token: state.adminToken });
    expectError(res, { status: 400, code: 'VALIDATION_ERROR', label: 'negative override' });
    res = await api.post('/api/sales', baseSale({ items: [saleLine('BC000002', { overridePricePaise: 15000 })] }), { token: state.staffToken });
    expectError(res, { status: 403, code: 'DISCOUNT_LIMIT_EXCEEDED', label: 'staff discount limit' });
    res = await api.get('/api/inventory/barcodes/BC000002/available', { token: state.adminToken });
    assert.equal(expectData(res, 200, 'unit untouched after rejected sales').status, 'AVAILABLE');

    // Sale 1: Cash.
    res = await api.post('/api/sales', baseSale({ items: [saleLine('BC000001')] }), { token: state.adminToken });
    let data = expectData(res, 201, 'sale 1 cash');
    state.sale1Id = data.bill.id;
    assert.equal(data.convertedToCash, false);
    assert.equal(data.bill.billNumber, 'SB-0001');
    assert.equal(data.bill.paymentMode, 'Cash');
    assert.equal(data.bill.paymentCategory, 'Cash');
    assert.equal(data.bill.netPayablePaise, 20000);
    assert.equal(data.bill.cashPaidPaise, 20000);
    assert.equal(data.bill.remainingPaise, 0);

    // Sale 2: Online.
    res = await api.post('/api/sales', baseSale({ paymentMode: 'Online', items: [saleLine('BC000005')] }), { token: state.adminToken });
    data = expectData(res, 201, 'sale 2 online');
    state.sale2Id = data.bill.id;
    assert.equal(data.bill.billNumber, 'SB-0002');
    assert.equal(data.bill.onlinePaidPaise, 40000);
    assert.equal(data.bill.paymentCategory, 'Cash');
    assert.equal(data.bill.netPayablePaise, 40000);

    // Sale 3: Split with per-item override + bill discount (FR-10 synchronized totals).
    res = await api.post(
      '/api/sales',
      baseSale({
        paymentMode: 'Split',
        cashPaidPaise: 7000,
        onlinePaidPaise: 10000,
        discountAmountPaise: 1000,
        items: [saleLine('BC000002', { overridePricePaise: 18000 })],
      }),
      { token: state.adminToken }
    );
    data = expectData(res, 201, 'sale 3 split');
    state.sale3Id = data.bill.id;
    assert.equal(data.bill.billNumber, 'SB-0003');
    assert.equal(data.bill.subtotalPaise, 18000);
    assert.equal(data.bill.discountAmountPaise, 1000);
    assert.equal(data.bill.netPayablePaise, 17000);
    assert.equal(data.bill.items[0].lineTotalPaise, 18000);
    assert.equal(data.bill.cashPaidPaise, 7000);
    assert.equal(data.bill.onlinePaidPaise, 10000);

    // Sale 4: Partial (credited) with new + Old Data stock, upfront payment and past due date.
    res = await api.post(
      '/api/sales',
      baseSale({
        customerName: 'Rakesh Nair',
        customerPhone: '9893077812',
        paymentMode: 'Partial',
        upfrontPaidPaise: 10000,
        dueDate: PAST_DUE,
        items: [
          saleLine('BC000006'),
          {
            stockSource: 'OLD_DATA',
            oldDataItemId: state.old3.id,
            barcode: 'OLDBC003',
            itemName: 'Legacy Coat',
            size: 'L',
            costPricePaise: 50000,
            mrpPaise: 80000,
            quantity: 2,
          },
        ],
      }),
      { token: state.staffToken }
    );
    data = expectData(res, 201, 'sale 4 partial');
    state.sale4Id = data.bill.id;
    assert.equal(data.convertedToCash, false);
    assert.equal(data.bill.billNumber, 'SB-0004');
    assert.equal(data.bill.paymentMode, 'Partial');
    assert.equal(data.bill.paymentCategory, 'Credited');
    assert.equal(data.bill.netPayablePaise, 200000);
    assert.equal(data.bill.upfrontPaidPaise, 10000);
    assert.equal(data.bill.remainingPaise, 190000);
    assert.ok(data.bill.customerId);
    assert.equal(data.bill.customerSnapshot.name, 'Rakesh Nair');
    state.customerId = data.bill.customerId;
    assert.equal(data.bill.items[0].costPricePaise, undefined); // staff canViewCostPrice=false

    // Sale 5: Partial fully paid upfront auto-converts to Cash (Rule 4).
    res = await api.post(
      '/api/sales',
      baseSale({ paymentMode: 'Partial', upfrontPaidPaise: 20000, items: [saleLine('BC000003')] }),
      { token: state.adminToken }
    );
    data = expectData(res, 201, 'sale 5 partial auto-cash');
    state.sale5Id = data.bill.id;
    assert.equal(data.convertedToCash, true);
    assert.equal(data.bill.billNumber, 'SB-0005');
    assert.equal(data.bill.paymentMode, 'Cash');
    assert.equal(data.bill.paymentCategory, 'Cash');
    assert.equal(data.bill.cashPaidPaise, 20000);
    assert.equal(data.bill.remainingPaise, 0);

    // Sale 6: Old Data cash sale.
    res = await api.post(
      '/api/sales',
      baseSale({
        customerName: 'Walk-in Customer',
        items: [
          {
            stockSource: 'OLD_DATA',
            oldDataItemId: state.old1.id,
            barcode: 'OLDBC001',
            itemName: 'Legacy Shirt',
            size: 'M',
            costPricePaise: 30000,
            mrpPaise: 70000,
            quantity: 1,
          },
        ],
      }),
      { token: state.adminToken }
    );
    data = expectData(res, 201, 'sale 6 old data');
    state.sale6Id = data.bill.id;
    assert.equal(data.bill.billNumber, 'SB-0006');
    assert.equal(data.bill.netPayablePaise, 70000);

    // FR-09: POS lookup across new stock, Old Data code/barcode, search, and sold-barcode guard.
    res = await api.get('/api/inventory/pos-lookup?q=OLD-001', { token: state.staffToken });
    data = expectData(res, 200, 'pos lookup old item code');
    assert.equal(data.mode, 'exact');
    assert.equal(data.matches[0].stockSource, 'OLD_DATA');
    assert.equal(data.matches[0].oldDataItemId, state.old1.id);
    assert.equal(data.matches[0].mrpPaise, 70000);
    assert.equal(data.matches[0].availableQty, 1);

    res = await api.get('/api/inventory/pos-lookup?q=OLDBC002', { token: state.staffToken });
    data = expectData(res, 200, 'pos lookup old barcode');
    assert.equal(data.mode, 'exact');
    assert.equal(data.matches[0].itemName, 'Legacy Jacket');

    res = await api.get('/api/inventory/pos-lookup?q=BC000007', { token: state.staffToken });
    data = expectData(res, 200, 'pos lookup new barcode');
    assert.equal(data.mode, 'exact');
    assert.equal(data.matches[0].stockSource, 'NEW');
    assert.equal(data.matches[0].mrpPaise, 12000);

    res = await api.get('/api/inventory/pos-lookup?q=Legacy', { token: state.staffToken });
    data = expectData(res, 200, 'pos search');
    assert.equal(data.mode, 'search');
    assert.ok(data.matches.length >= 1);

    res = await api.get('/api/inventory/pos-lookup?q=BC000001', { token: state.staffToken });
    expectError(res, { status: 409, code: 'BARCODE_NOT_AVAILABLE', label: 'sold barcode lookup' });

    // Old Data quantities and sales list / cost visibility.
    res = await api.get('/api/inventory/old-data', { token: state.adminToken });
    let old = expectData(res, 200, 'old data after sales');
    const old1Now = old.find((d) => d.id === state.old1.id);
    const old3Now = old.find((d) => d.id === state.old3.id);
    assert.equal(old1Now.remainingQty, 1);
    assert.equal(old1Now.soldQty, 1);
    assert.equal(old3Now.remainingQty, 1);
    assert.equal(old3Now.soldQty, 2);

    res = await api.get('/api/sales?limit=100', { token: state.staffToken });
    data = expectData(res, 200, 'list sales staff');
    assert.equal(data.pagination.total, 6);
    const staffSale4 = data.items.find((s) => s.id === state.sale4Id);
    assert.equal(staffSale4.items[0].costPricePaise, undefined);

    res = await api.get(`/api/sales/${state.sale4Id}`, { token: state.adminToken });
    data = expectData(res, 200, 'get sale 4 admin');
    assert.equal(data.items[0].costPricePaise, 27000);
    assert.equal(data.items[1].costPricePaise, 50000);
  });

  const MISSING_ID = '000000000000000000000099';

  async function fetchVouchers() {
    const res = await api.get('/api/accounting/vouchers', { token: state.adminToken });
    return expectData(res, 200, 'fetch vouchers');
  }

  async function auditItems(actionCategory) {
    const res = await api.get(
      `/api/audit?actionCategory=${encodeURIComponent(actionCategory)}&limit=100`,
      { token: state.adminToken }
    );
    return expectData(res, 200, `audit ${actionCategory}`).items;
  }

  it('FR-07 / Rule 1 / Rule 3 / Rule 12: Purchase bill deletion, soft delete and auto-reversal', async () => {
    // Wait until Purchase C auto voucher has settled (Cash purchases create no payable).
    await waitFor(async () => {
      const vouchers = await fetchVouchers();
      return vouchers.some(
        (v) => v.sourceFeature === 'purchases' && v.sourceBillId === state.purchaseCId
      );
    }, { label: 'purchase C voucher settled' });

    // Rule 3: Purchase A has sold units and cannot be deleted.
    let res = await api.delete(`/api/purchases/${state.purchaseAId}`, { token: state.adminToken });
    expectError(res, { status: 409, code: 'PURCHASE_DELETE_BLOCKED', label: 'delete purchase with sold units' });

    // Rule 1: Staff cannot delete purchase bills.
    res = await api.delete(`/api/purchases/${state.purchaseCId}`, { token: state.staffToken });
    expectError(res, { status: 403, code: 'FORBIDDEN', label: 'staff delete purchase' });

    // Admin deletes unsold Purchase C (soft delete).
    res = await api.delete(`/api/purchases/${state.purchaseCId}`, { token: state.adminToken });
    let data = expectData(res, 200, 'delete purchase C');
    assert.equal(data.id, state.purchaseCId);
    assert.equal(data.isDeleted, true);

    res = await api.get('/api/purchases?deleted=true', { token: state.adminToken });
    data = expectData(res, 200, 'deleted purchases list');
    assert.equal(data.pagination.total, 1);
    assert.equal(data.items[0].id, state.purchaseCId);
    res = await api.get('/api/purchases', { token: state.adminToken });
    data = expectData(res, 200, 'active purchases list');
    assert.equal(data.pagination.total, 2);
    assert.ok(!data.items.some((p) => p.id === state.purchaseCId));

    // Belt stock and its barcode are retired with the deleted bill.
    res = await api.get('/api/inventory/valuation', { token: state.adminToken });
    data = expectData(res, 200, 'valuation after purchase delete');
    assert.equal(data.totalQty, 5);
    assert.equal(data.totalCostValuePaise, 144000);
    res = await api.get('/api/inventory/barcodes/BC000008/available', { token: state.adminToken });
    expectError(res, { status: 409, code: 'BARCODE_NOT_AVAILABLE', label: 'deleted unit lookup' });

    res = await api.delete(`/api/purchases/${state.purchaseCId}`, { token: state.adminToken });
    expectError(res, { status: 404, code: 'PURCHASE_NOT_FOUND', label: 'delete missing purchase' });
    res = await api.delete(`/api/purchases/${MISSING_ID}`, { token: state.adminToken });
    expectError(res, { status: 404, code: 'PURCHASE_NOT_FOUND', label: 'delete unknown purchase' });

    // Auto purchase voucher is reversed and the payable disappears.
    await waitFor(async () => {
      const vouchers = await fetchVouchers();
      const payablesRes = await api.get('/api/borrow?type=PAYABLE', { token: state.adminToken });
      const payables = expectData(payablesRes, 200, 'payables after delete');
      return (
        !vouchers.some(
          (v) => v.sourceFeature === 'purchases' && v.sourceBillId === state.purchaseCId
        ) &&
        payables.items.length === 1 &&
        payables.items[0].billNumber === 'PB-0001' &&
        payables.summary.remainingPaise === 90000
      );
    }, { label: 'purchase delete auto reversal' });

    await waitFor(async () => {
      const items = await auditItems('PURCHASE_DELETE');
      return items.some((a) => a.targetId === state.purchaseCId);
    }, { label: 'purchase delete audit' });
  });

  it('FR-08 / Rule 12: Purchase return validates stock, restores nothing sold and reduces payable', async () => {
    let res = await api.post(
      '/api/returns/purchases',
      {
        partyId: state.supplierId,
        returnDate: TODAY,
        reason: 'Damaged shirt returned to supplier',
        barcodes: [state.barcodesA[3].barcode],
      },
      { token: state.adminToken }
    );
    let data = expectData(res, 201, 'create purchase return');
    state.purchaseReturnId = data.id;
    assert.equal(data.returnNumber, 'PR-0001');
    assert.equal(data.returnType, 'PURCHASE_RETURN');
    assert.equal(data.partyId, state.supplierId);
    assert.equal(data.partyName, 'Sharma Textiles');
    assert.equal(data.totalAmountPaise, 9000);
    assert.equal(data.items.length, 1);
    assert.equal(data.items[0].barcode, state.barcodesA[3].barcode);
    assert.equal(data.items[0].purchaseBillId, state.purchaseAId);
    assert.equal(data.items[0].unitAmountPaise, 9000);
    assert.equal(data.items[0].lineTotalPaise, 9000);

    // Cannot return the same barcode twice or something that was never available.
    res = await api.post(
      '/api/returns/purchases',
      { partyId: state.supplierId, returnDate: TODAY, reason: 'Duplicate attempt', barcodes: ['BC000007', 'BC000007'] },
      { token: state.adminToken }
    );
    expectError(res, { status: 400, code: 'DUPLICATE_BARCODE', label: 'duplicate purchase return barcode' });
    res = await api.post(
      '/api/returns/purchases',
      { partyId: state.supplierId, returnDate: TODAY, reason: 'Already returned', barcodes: [state.barcodesA[3].barcode] },
      { token: state.staffToken }
    );
    expectError(res, { status: 409, code: 'BARCODE_NOT_AVAILABLE', label: 'return returned unit again' });
    res = await api.post(
      '/api/returns/purchases',
      { partyId: state.supplierId, returnDate: TODAY, reason: 'Sold unit', barcodes: ['BC000001'] },
      { token: state.adminToken }
    );
    expectError(res, { status: 409, code: 'BARCODE_NOT_AVAILABLE', label: 'return sold unit to supplier' });
    res = await api.post(
      '/api/returns/purchases',
      { partyId: MISSING_ID, returnDate: TODAY, reason: 'Missing party', barcodes: [state.barcodesA[4].barcode] },
      { token: state.adminToken }
    );
    expectError(res, { status: 404, code: 'PARTY_NOT_FOUND', label: 'purchase return missing party' });

    res = await api.get('/api/returns/purchases', { token: state.staffToken });
    data = expectData(res, 200, 'list purchase returns');
    assert.equal(data.pagination.total, 1);
    assert.equal(data.items[0].returnNumber, 'PR-0001');

    res = await api.get('/api/inventory/barcodes/BC000004/available', { token: state.adminToken });
    expectError(res, { status: 409, code: 'BARCODE_NOT_AVAILABLE', label: 'supplier-returned barcode lookup' });

    res = await api.get('/api/inventory/valuation', { token: state.adminToken });
    data = expectData(res, 200, 'valuation after purchase return');
    assert.equal(data.totalQty, 4);
    assert.equal(data.totalCostValuePaise, 135000);

    await waitFor(async () => {
      const payablesRes = await api.get('/api/borrow?type=PAYABLE', { token: state.adminToken });
      const payables = expectData(payablesRes, 200, 'payables after purchase return');
      const vouchers = await fetchVouchers();
      const voucher = vouchers.find(
        (v) => v.sourceFeature === 'returns' && v.sourceBillId === state.purchaseReturnId
      );
      return (
        payables.items.length === 1 &&
        payables.items[0].totalAmountPaise === 81000 &&
        payables.items[0].remainingAmountPaise === 81000 &&
        voucher &&
        voucher.voucherNumber.startsWith('PR-') &&
        voucher.amountPaise === 9000 &&
        voucher.debitLedgerName === 'Sundry Creditors (Suppliers)' &&
        voucher.creditLedgerName === 'Purchase Stock A/c'
      );
    }, { label: 'purchase return side effects' });
  });

  it('FR-13 / Rule 12: Exchange (Replace) flow swaps sold stock and posts net difference', async () => {
    const newUnitId = state.capUnit.id;
    const exchangePayload = (overrides) => ({
      exchangeDate: TODAY,
      customerName: 'Rakesh Nair',
      customerPhone: '9893077812',
      returnedBarcodes: ['BC000001'],
      newItems: [
        {
          stockSource: 'NEW',
          unitBarcodeId: newUnitId,
          oldDataItemId: null,
          barcode: 'BC000007',
          itemName: 'Baseball Cap',
          size: 'Free',
          mrpPaise: 12000,
          quantity: 1,
        },
      ],
      discountPaise: 0,
      note: 'Exchanged shirt for cap',
    });

    // Validation guards: duplicate returned barcode and discount above replacement subtotal.
    let res = await api.post('/api/exchanges', { ...exchangePayload(), returnedBarcodes: ['BC000001', 'BC000001'] }, { token: state.staffToken });
    expectError(res, { status: 400, code: 'DUPLICATE_BARCODE', label: 'duplicate exchange barcode' });
    res = await api.post('/api/exchanges', { ...exchangePayload(), discountPaise: 20000 }, { token: state.staffToken });
    expectError(res, { status: 400, code: 'DISCOUNT_SAFETY_CAP', label: 'exchange discount cap' });
    res = await api.post('/api/exchanges', exchangePayload(), { token: state.staffToken });
    // The failed attempts above did not consume the sold unit.
    if (res.status !== 201) {
      throw new Error(`exchange create failed: ${res.status} — ${JSON.stringify(res.body)}`);
    }
    let data = expectData(res, 201, 'create exchange');
    state.exchangeId = data.id;
    assert.equal(data.exchangeNumber, 'EX-0001');
    assert.equal(data.customerId, state.customerId);
    assert.equal(data.customerSnapshot.name, 'Rakesh Nair');
    assert.equal(data.returnedItems.length, 1);
    assert.equal(data.returnedItems[0].barcode, 'BC000001');
    assert.equal(data.returnedItems[0].unitPricePaise, 20000);
    assert.equal(data.returnedTotalPaise, 20000);
    assert.equal(data.newItems.length, 1);
    assert.equal(data.newItems[0].barcode, 'BC000007');
    assert.equal(data.newSubtotalPaise, 12000);
    assert.equal(data.netDifferencePaise, -8000);
    assert.equal(data.note, 'Exchanged shirt for cap');

    // Returned unit is available again; replacement unit is sold on the exchange.
    res = await api.get('/api/inventory/barcodes/BC000001/available', { token: state.adminToken });
    data = expectData(res, 200, 'returned barcode available again');
    assert.equal(data.status, 'AVAILABLE');
    assert.equal(data.itemName, 'Shirt');
    res = await api.get('/api/inventory/barcodes/BC000007/available', { token: state.adminToken });
    expectError(res, { status: 409, code: 'BARCODE_NOT_AVAILABLE', label: 'replacement unit now sold' });

    // Repeating the exchange cannot reuse the same sold unit.
    res = await api.post(
      '/api/exchanges',
      {
        exchangeDate: TODAY,
        customerName: 'Rakesh Nair',
        customerPhone: '9893077812',
        returnedBarcodes: ['BC000001'],
        newItems: [{ stockSource: 'NEW', unitBarcodeId: newUnitId, barcode: 'BC000007', itemName: 'Baseball Cap', size: 'Free', mrpPaise: 12000, quantity: 1 }],
        discountPaise: 0,
      },
      { token: state.staffToken }
    );
    expectError(res, { status: 409, code: 'BARCODE_NOT_SOLD', label: 'exchange returned unit no longer sold' });

    res = await api.get('/api/exchanges', { token: state.staffToken });
    data = expectData(res, 200, 'list exchanges');
    assert.equal(data.pagination.total, 1);
    assert.equal(data.items[0].exchangeNumber, 'EX-0001');
    res = await api.get('/api/exchanges?search=Rakesh', { token: state.adminToken });
    assert.equal(expectData(res, 200, 'search exchanges').pagination.total, 1);

    await waitFor(async () => {
      const vouchers = await fetchVouchers();
      const voucher = vouchers.find(
        (v) => v.sourceFeature === 'exchanges' && v.sourceBillId === state.exchangeId
      );
      return (
        voucher &&
        voucher.voucherNumber.startsWith('EX-') &&
        voucher.amountPaise === 8000 &&
        voucher.debitLedgerName === 'Retail Sales A/c' &&
        voucher.creditLedgerName === 'Cash-in-Hand Counter'
      );
    }, { label: 'exchange auto voucher' });

    await waitFor(async () => {
      const items = await auditItems('EXCHANGE_CREATE');
      return items.some((a) => a.targetId === state.exchangeId);
    }, { label: 'exchange audit' });
  });

  it('FR-14 / Rule 10 / Rule 12: Sales returns by bill and barcode, credit balance and return limits', async () => {
    // Rule 10: cannot return more than sold.
    let res = await api.post(
      '/api/returns/sales',
      { returnDate: TODAY, reason: 'Too many', saleBillId: state.sale4Id, items: [{ itemIndex: 0, quantity: 2 }] },
      { token: state.adminToken }
    );
    expectError(res, { status: 409, code: 'RETURN_QTY_EXCEEDED', label: 'sales return qty exceed' });
    res = await api.post(
      '/api/returns/sales',
      { returnDate: TODAY, reason: 'Duplicate', barcodes: ['BC000002', 'BC000002'] },
      { token: state.staffToken }
    );
    expectError(res, { status: 400, code: 'DUPLICATE_BARCODE', label: 'duplicate sales return barcode' });
    res = await api.post(
      '/api/returns/sales',
      { returnDate: TODAY, reason: 'Missing bill', saleBillId: MISSING_ID, items: [{ itemIndex: 0, quantity: 1 }] },
      { token: state.adminToken }
    );
    expectError(res, { status: 404, code: 'SALE_NOT_FOUND', label: 'sales return missing bill' });

    // Credited bill return: reduces customer outstanding credit and receivable.
    res = await api.post(
      '/api/returns/sales',
      { returnDate: TODAY, reason: 'Jeans size issue', saleBillId: state.sale4Id, items: [{ itemIndex: 0, quantity: 1 }] },
      { token: state.adminToken }
    );
    let data = expectData(res, 201, 'create credited sales return');
    state.salesReturn1Id = data.id;
    assert.equal(data.returnNumber, 'SR-0001');
    assert.equal(data.returnType, 'SALES_RETURN');
    assert.equal(data.isCreditReturn, true);
    assert.equal(data.customerId, state.customerId);
    assert.equal(data.originalSaleBillId, state.sale4Id);
    assert.equal(data.totalAmountPaise, 40000);
    assert.equal(data.items.length, 1);
    assert.equal(data.items[0].barcode, 'BC000006');
    assert.equal(data.items[0].lineTotalPaise, 40000);

    res = await api.get('/api/inventory/barcodes/BC000006/available', { token: state.adminToken });
    data = expectData(res, 200, 'returned jeans available');
    assert.equal(data.itemName, 'Jeans');

    // Rule 10: already-returned quantity cannot be returned again.
    res = await api.post(
      '/api/returns/sales',
      { returnDate: TODAY, reason: 'Second return', saleBillId: state.sale4Id, items: [{ itemIndex: 0, quantity: 1 }] },
      { token: state.adminToken }
    );
    expectError(res, { status: 409, code: 'RETURN_QTY_EXCEEDED', label: 'return already returned qty' });

    // Cash bill return via barcode scan: refunds cash, no credit adjustment.
    res = await api.post(
      '/api/returns/sales',
      { returnDate: TODAY, reason: 'Changed mind', barcodes: ['BC000002'] },
      { token: state.staffToken }
    );
    data = expectData(res, 201, 'create cash sales return');
    state.salesReturn2Id = data.id;
    assert.equal(data.returnNumber, 'SR-0002');
    assert.equal(data.isCreditReturn, false);
    assert.equal(data.originalSaleBillId, state.sale3Id);
    assert.equal(data.totalAmountPaise, 18000);
    assert.equal(data.items[0].lineTotalPaise, 18000);

    res = await api.get('/api/returns/sales', { token: state.staffToken });
    data = expectData(res, 200, 'list sales returns');
    assert.equal(data.pagination.total, 2);
    assert.ok(data.items.some((r) => r.returnNumber === 'SR-0001'));
    assert.ok(data.items.some((r) => r.returnNumber === 'SR-0002'));

    // Original sale bills track returned quantities.
    res = await api.get(`/api/sales/${state.sale4Id}`, { token: state.adminToken });
    data = expectData(res, 200, 'sale 4 after return');
    assert.equal(data.items[0].returnedQty, 1);
    assert.equal(data.items[1].returnedQty, 0);
    res = await api.get(`/api/sales/${state.sale3Id}`, { token: state.adminToken });
    data = expectData(res, 200, 'sale 3 after return');
    assert.equal(data.items[0].returnedQty, 1);

    const creditBalance = await waitFor(async () => {
      const custRes = await api.get(`/api/customers?search=9893077812`, { token: state.adminToken });
      const customer = expectData(custRes, 200, 'customer after credited return').items[0];
      const borrowRes = await api.get('/api/borrow?type=RECEIVABLE', { token: state.adminToken });
      const account = expectData(borrowRes, 200, 'receivable after credited return').items[0];
      if (
        customer.outstandingCreditPaise === 150000 &&
        account.totalAmountPaise === 160000 &&
        account.paidAmountPaise === 10000 &&
        account.remainingAmountPaise === 150000
      ) {
        return customer.outstandingCreditPaise;
      }
      return null;
    }, { label: 'credited return balance sync' });
    assert.equal(creditBalance, 150000);

    await waitFor(async () => {
      const vouchers = await fetchVouchers();
      const sr1 = vouchers.find(
        (v) => v.sourceFeature === 'returns' && v.sourceBillId === state.salesReturn1Id
      );
      const sr2 = vouchers.find(
        (v) => v.sourceFeature === 'returns' && v.sourceBillId === state.salesReturn2Id
      );
      return (
        sr1 &&
        sr1.voucherNumber.startsWith('SR-') &&
        sr1.amountPaise === 40000 &&
        sr1.debitLedgerName === 'Retail Sales A/c' &&
        sr1.creditLedgerName === 'Sundry Debtors (Customers)' &&
        sr2 &&
        sr2.voucherNumber.startsWith('SR-') &&
        sr2.amountPaise === 18000 &&
        sr2.debitLedgerName === 'Retail Sales A/c' &&
        sr2.creditLedgerName === 'Cash-in-Hand Counter'
      );
    }, { label: 'sales return auto vouchers' });
  });

  it('FR-12 / FR-29 / Rule 12: Sale bill editing enforces permissions and re-syncs voucher, receivable and credit', async () => {
    // Staff discount limit still applies on edits.
    let res = await api.patch(
      `/api/sales/${state.sale2Id}`,
      { itemOverrides: [{ index: 0, overridePricePaise: 20000 }] },
      { token: state.staffToken }
    );
    expectError(res, { status: 403, code: 'DISCOUNT_LIMIT_EXCEEDED', label: 'staff edit discount limit' });

    // Staff with canEditSaleBills edits within the 5% limit.
    res = await api.patch(
      `/api/sales/${state.sale2Id}`,
      { itemOverrides: [{ index: 0, overridePricePaise: 39000 }] },
      { token: state.staffToken }
    );
    let data = expectData(res, 200, 'staff edits sale 2');
    assert.equal(data.netPayablePaise, 39000);
    assert.equal(data.items[0].lineTotalPaise, 39000);

    // Duplicate bill number rejected; discount applied by Admin updates totals.
    res = await api.patch(`/api/sales/${state.sale2Id}`, { billNumber: 'SB-0001' }, { token: state.adminToken });
    expectError(res, { status: 409, code: 'DUPLICATE_BILL_NUMBER', label: 'edit duplicate sale bill number' });
    res = await api.patch(`/api/sales/${state.sale2Id}`, { discountAmountPaise: 1000 }, { token: state.adminToken });
    data = expectData(res, 200, 'admin edits sale 2');
    assert.equal(data.subtotalPaise, 39000);
    assert.equal(data.discountAmountPaise, 1000);
    assert.equal(data.netPayablePaise, 38000);

    // Admin edits the credited sale bill; customer credit and receivable follow the delta.
    res = await api.patch(`/api/sales/${state.sale4Id}`, { discountAmountPaise: 5000 }, { token: state.adminToken });
    data = expectData(res, 200, 'admin edits sale 4');
    assert.equal(data.netPayablePaise, 195000);
    assert.equal(data.discountAmountPaise, 5000);
    assert.equal(data.remainingPaise, 185000);

    res = await api.get('/api/customers?search=9893077812', { token: state.adminToken });
    data = expectData(res, 200, 'customer after credited sale edit');
    assert.equal(data.items[0].outstandingCreditPaise, 145000);

    res = await api.patch(`/api/sales/${MISSING_ID}`, { discountAmountPaise: 0 }, { token: state.adminToken });
    expectError(res, { status: 404, code: 'SALE_NOT_FOUND', label: 'edit missing sale' });

    await waitFor(async () => {
      const vouchers = await fetchVouchers();
      const sale2Voucher = vouchers.find(
        (v) => v.sourceFeature === 'sales' && v.sourceBillId === state.sale2Id
      );
      const sale4Voucher = vouchers.find(
        (v) => v.sourceFeature === 'sales' && v.sourceBillId === state.sale4Id
      );
      const borrowRes = await api.get('/api/borrow?type=RECEIVABLE', { token: state.adminToken });
      const account = expectData(borrowRes, 200, 'receivable after sale edit').items[0];
      return (
        sale2Voucher &&
        sale2Voucher.amountPaise === 38000 &&
        sale2Voucher.debitLedgerName === 'Bank / UPI Account' &&
        sale4Voucher &&
        sale4Voucher.amountPaise === 195000 &&
        sale4Voucher.entries.some(
          (e) => e.ledgerNameSnapshot === 'Sundry Debtors (Customers)' && e.debitPaise === 185000
        ) &&
        sale4Voucher.entries.some(
          (e) => e.ledgerNameSnapshot === 'Cash-in-Hand Counter' && e.debitPaise === 10000
        ) &&
        sale4Voucher.entries.some(
          (e) => e.ledgerNameSnapshot === 'Retail Sales A/c' && e.creditPaise === 195000
        ) &&
        account.totalAmountPaise === 155000 &&
        account.paidAmountPaise === 10000 &&
        account.remainingAmountPaise === 145000
      );
    }, { label: 'sale edit voucher and receivable sync' });
  });

  it('FR-15 / FR-26 / Rule 12: Borrow receivables/payables, payments, statuses and customer history', async () => {
    // Payable list: credited Purchase A after purchase return.
    let res = await api.get('/api/borrow?type=PAYABLE', { token: state.adminToken });
    let data = expectData(res, 200, 'list payables');
    state.payableId = data.items[0].id;
    assert.equal(data.items.length, 1);
    assert.equal(data.items[0].billNumber, 'PB-0001');
    assert.equal(data.items[0].accountType, 'PAYABLE');
    assert.equal(data.items[0].totalAmountPaise, 81000);
    assert.equal(data.items[0].paidAmountPaise, 0);
    assert.equal(data.items[0].remainingAmountPaise, 81000);
    assert.equal(data.items[0].status, 'Pending');
    assert.equal(data.summary.totalPaise, 81000);
    assert.equal(data.summary.overdueCount, 0);

    // Receivable list: credited Sale 4 is past due -> Overdue.
    res = await api.get('/api/borrow?type=RECEIVABLE', { token: state.staffToken });
    data = expectData(res, 200, 'list receivables');
    state.receivableId = data.items[0].id;
    assert.equal(data.items.length, 1);
    assert.equal(data.items[0].billNumber, 'SB-0004');
    assert.equal(data.items[0].accountType, 'RECEIVABLE');
    assert.equal(data.items[0].totalAmountPaise, 155000);
    assert.equal(data.items[0].paidAmountPaise, 10000);
    assert.equal(data.items[0].remainingAmountPaise, 145000);
    assert.equal(data.items[0].status, 'Overdue');
    assert.equal(data.items[0].counterpartyName, 'Rakesh Nair');
    assert.equal(data.summary.overdueCount, 1);
    assert.equal(data.summary.remainingPaise, 145000);

    // Filters: status and search.
    res = await api.get('/api/borrow?type=RECEIVABLE&status=Overdue', { token: state.adminToken });
    assert.equal(expectData(res, 200, 'filter overdue').items.length, 1);
    res = await api.get('/api/borrow?type=RECEIVABLE&status=Paid', { token: state.adminToken });
    assert.equal(expectData(res, 200, 'filter paid').items.length, 0);
    res = await api.get('/api/borrow?type=PAYABLE&search=Sharma', { token: state.adminToken });
    assert.equal(expectData(res, 200, 'filter payable search').items.length, 1);
    res = await api.get('/api/borrow?type=PAYABLE&search=NoSuchSupplier', { token: state.adminToken });
    assert.equal(expectData(res, 200, 'filter payable no match').items.length, 0);

    // Payment validation guards.
    res = await api.post(`/api/borrow/${state.receivableId}/payments`, { amountPaise: 0 }, { token: state.staffToken });
    expectError(res, { status: 400, code: 'VALIDATION_ERROR', label: 'zero borrow payment' });
    res = await api.post(`/api/borrow/${state.receivableId}/payments`, { amountPaise: 999999, paymentMode: 'Cash' }, { token: state.staffToken });
    expectError(res, { status: 400, code: 'INVALID_BORROW_PAYMENT', label: 'over-remaining borrow payment' });
    res = await api.post(`/api/borrow/${MISSING_ID}/payments`, { amountPaise: 100, paymentMode: 'Cash' }, { token: state.staffToken });
    expectError(res, { status: 404, code: 'BORROW_ACCOUNT_NOT_FOUND', label: 'payment for missing account' });
    res = await api.get(`/api/borrow/${MISSING_ID}/payments`, { token: state.adminToken });
    expectError(res, { status: 404, code: 'BORROW_ACCOUNT_NOT_FOUND', label: 'payments for missing account' });

    // Staff with canRecordBorrowPayments records a customer receipt.
    res = await api.post(
      `/api/borrow/${state.receivableId}/payments`,
      { amountPaise: 50000, paymentMode: 'Cash', notes: 'Part payment by customer' },
      { token: state.staffToken }
    );
    data = expectData(res, 201, 'record receivable payment');
    state.receiptPaymentId = data.payment.id;
    assert.equal(data.payment.amountPaise, 50000);
    assert.equal(data.payment.paymentMode, 'Cash');
    assert.equal(data.account.paidAmountPaise, 60000);
    assert.equal(data.account.remainingAmountPaise, 95000);
    assert.equal(data.account.status, 'Overdue');

    // Customer outstanding credit drops in the same transaction.
    res = await api.get('/api/customers?search=9893077812', { token: state.adminToken });
    data = expectData(res, 200, 'customer after payment');
    assert.equal(data.items[0].outstandingCreditPaise, 95000);

    // Admin records a supplier payment by bank.
    res = await api.post(
      `/api/borrow/${state.payableId}/payments`,
      { amountPaise: 11000, paymentMode: 'Bank', referenceNumber: 'UTR12345' },
      { token: state.adminToken }
    );
    data = expectData(res, 201, 'record payable payment');
    state.paymentVoucherPaymentId = data.payment.id;
    assert.equal(data.payment.amountPaise, 11000);
    assert.equal(data.payment.paymentMode, 'Bank');
    assert.equal(data.payment.referenceNumber, 'UTR12345');
    assert.equal(data.account.paidAmountPaise, 11000);
    assert.equal(data.account.remainingAmountPaise, 70000);
    assert.equal(data.account.status, 'Partial');

    res = await api.get(`/api/borrow/${state.receivableId}/payments`, { token: state.adminToken });
    data = expectData(res, 200, 'list receivable payments');
    assert.equal(data.account.remainingAmountPaise, 95000);
    assert.equal(data.payments.length, 1);
    assert.equal(data.payments[0].amountPaise, 50000);
    res = await api.get(`/api/borrow/${state.payableId}/payments`, { token: state.adminToken });
    data = expectData(res, 200, 'list payable payments');
    assert.equal(data.payments.length, 1);
    assert.equal(data.payments[0].paymentMode, 'Bank');

    // FR-26: customer list/search/history/edit plus duplicate phone guard.
    res = await api.get('/api/customers?search=9893077812', { token: state.staffToken });
    data = expectData(res, 200, 'customer search');
    assert.equal(data.pagination.total, 1);
    assert.equal(data.items[0].id, state.customerId);
    assert.equal(data.items[0].name, 'Rakesh Nair');
    assert.equal(data.items[0].outstandingCreditPaise, 95000);

    res = await api.get(`/api/customers/${state.customerId}/history`, { token: state.staffToken });
    data = expectData(res, 200, 'customer history');
    assert.equal(data.customer.id, state.customerId);
    assert.equal(data.saleBills.length, 1);
    assert.equal(data.saleBills[0].id, state.sale4Id);
    assert.equal(data.returnBills.length, 1);
    assert.equal(data.returnBills[0].id, state.salesReturn1Id);
    assert.equal(data.exchangeBills.length, 1);
    assert.equal(data.exchangeBills[0].id, state.exchangeId);

    res = await api.post('/api/customers', { name: 'Duplicate Phone', phone: '9893077812' }, { token: state.adminToken });
    expectError(res, { status: 409, code: 'DUPLICATE_CUSTOMER_PHONE', label: 'duplicate customer phone create' });
    res = await api.post('/api/customers', { name: 'Anita Verma', phone: '9000000001' }, { token: state.staffToken });
    data = expectData(res, 201, 'create customer');
    state.customer2Id = data.id;
    assert.equal(data.name, 'Anita Verma');
    assert.equal(data.outstandingCreditPaise, 0);
    res = await api.post('/api/customers', { name: '', phone: '9000000005' }, { token: state.adminToken });
    expectError(res, { status: 400, code: 'VALIDATION_ERROR', label: 'customer name required' });

    res = await api.patch(`/api/customers/${state.customer2Id}`, { name: 'Anita V.', phone: '9000000002' }, { token: state.staffToken });
    data = expectData(res, 200, 'update customer');
    assert.equal(data.name, 'Anita V.');
    assert.equal(data.phone, '9000000002');
    res = await api.patch(`/api/customers/${state.customer2Id}`, { phone: '9893077812' }, { token: state.staffToken });
    expectError(res, { status: 409, code: 'DUPLICATE_CUSTOMER_PHONE', label: 'duplicate customer phone update' });
    res = await api.get(`/api/customers/${MISSING_ID}/history`, { token: state.adminToken });
    expectError(res, { status: 404, code: 'CUSTOMER_NOT_FOUND', label: 'missing customer history' });

    // Payment auto vouchers + audit.
    await waitFor(async () => {
      const vouchers = await fetchVouchers();
      const receipt = vouchers.find(
        (v) => v.sourceFeature === 'borrow' && v.sourceBillId === state.receiptPaymentId
      );
      const payment = vouchers.find(
        (v) => v.sourceFeature === 'borrow' && v.sourceBillId === state.paymentVoucherPaymentId
      );
      const audit = await auditItems('BORROW_PAYMENT');
      return (
        receipt &&
        receipt.voucherType === 'Receipt' &&
        receipt.voucherNumber.startsWith('RC-') &&
        receipt.amountPaise === 50000 &&
        receipt.debitLedgerName === 'Cash-in-Hand Counter' &&
        receipt.creditLedgerName === 'Sundry Debtors (Customers)' &&
        payment &&
        payment.voucherType === 'Payment' &&
        payment.voucherNumber.startsWith('PM-') &&
        payment.amountPaise === 11000 &&
        payment.debitLedgerName === 'Sundry Creditors (Suppliers)' &&
        payment.creditLedgerName === 'Bank / UPI Account' &&
        audit.filter((a) => a.actionCategory === 'BORROW_PAYMENT').length >= 2
      );
    }, { label: 'borrow payment vouchers and audit' });
  });

  it('FR-18 / FR-29: Dashboard metrics for Admin and Staff (profit hidden without permission)', async () => {
    let res = await api.get(
      `/api/dashboard?preset=custom&from=${TODAY_DATE}&to=${TODAY_DATE}`,
      { token: state.adminToken }
    );
    let data = expectData(res, 200, 'dashboard admin');
    assert.equal(data.periodLabel, 'custom');
    assert.equal(data.metrics.canSeeProfit, true);
    assert.equal(data.metrics.sales, 3600);
    assert.equal(data.metrics.purchases, 950);
    assert.equal(data.metrics.profit, 1850);
    assert.equal(data.metrics.receivables, 950);
    assert.equal(data.metrics.receivableCount, 1);
    assert.equal(data.metrics.payables, 700);
    assert.equal(data.metrics.payableCount, 1);
    assert.equal(data.metrics.stockQty, 6);
    assert.equal(data.metrics.stockValue, 1750);
    assert.equal(data.metrics.creditSales, 1950);

    assert.equal(data.trend.length, 1);
    assert.equal(data.trend[0].sales, 3600);
    assert.equal(data.trend[0].purchases, 950);
    assert.equal(data.monthlyProfit.length, 12);
    const monthlyProfitTotal =
      Math.round(data.monthlyProfit.reduce((sum, m) => sum + m.profit, 0) * 100) / 100;
    assert.equal(monthlyProfitTotal, 1850);
    assert.equal(data.paymentModes.length, 4);
    const paymentModesTotal =
      Math.round(data.paymentModes.reduce((sum, m) => sum + m.value, 0) * 100) / 100;
    assert.equal(paymentModesTotal, 3600);
    assert.equal(data.recentSales.length, 6);
    assert.equal(data.recentPurchases.length, 2);
    assert.ok(data.topProducts.length > 0);
    assert.ok(Array.isArray(data.stockByDepartment));
    assert.equal(data.lowStock.length, 0);
    assert.equal(data.todaySummary.sales, 3600);
    assert.equal(data.todaySummary.bills, 6);
    assert.equal(data.todaySummary.itemsSold, 8);
    assert.ok(Array.isArray(data.activities));

    // Staff without canViewProfitReport sees zero profit and no stock cost value.
    res = await api.get(
      `/api/dashboard?preset=custom&from=${TODAY_DATE}&to=${TODAY_DATE}`,
      { token: state.staffToken }
    );
    data = expectData(res, 200, 'dashboard staff');
    assert.equal(data.metrics.canSeeProfit, false);
    assert.equal(data.metrics.profit, 0);
    assert.equal(data.metrics.sales, 3600);
    assert.equal(data.metrics.receivables, 950);
    assert.equal(data.metrics.payables, 700);
    assert.equal(data.metrics.stockValue, 0);
    assert.equal(data.metrics.stockQty, 6);
    assert.ok(data.monthlyProfit.every((m) => m.profit === 0));

    res = await api.get('/api/dashboard');
    expectError(res, { status: 401, label: 'dashboard unauthenticated' });
  });

  it('FR-19 / FR-29: Reports, monthly analytics and Profit Report permission gating', async () => {
    let res = await api.get(
      `/api/reports/analytics?from=${TODAY_DATE}&to=${TODAY_DATE}`,
      { token: state.adminToken }
    );
    let data = expectData(res, 200, 'analytics admin');
    assert.equal(data.summary.totalSales, 3600);
    assert.equal(data.summary.totalPurchases, 950);
    assert.equal(data.summary.totalItemsSold, 8);
    assert.equal(data.summary.exchangesCount, 1);
    assert.equal(data.saleBills.length, 6);
    assert.equal(data.purchaseBills.length, 2);
    assert.equal(data.replaceBills.length, 1);
    assert.equal(data.soldItems.length, 7);
    assert.equal(data.deletedBills.length, 1);
    assert.equal(data.deletedBills[0].bill, 'PB-0003');

    // Staff do not see deleted bills in analytics.
    res = await api.get(
      `/api/reports/analytics?from=${TODAY_DATE}&to=${TODAY_DATE}`,
      { token: state.staffToken }
    );
    data = expectData(res, 200, 'analytics staff');
    assert.equal(data.summary.totalSales, 3600);
    assert.equal(data.deletedBills.length, 0);

    const year = new Date().getFullYear();
    res = await api.get(`/api/reports/monthly?year=${year}`, { token: state.staffToken });
    data = expectData(res, 200, 'monthly report');
    assert.equal(data.year, year);
    assert.equal(data.months.length, 12);
    const activeMonth = data.months.find((m) => m.sales > 0);
    assert.ok(activeMonth, 'expected an active month bucket');
    assert.equal(activeMonth.sales, 3600);
    assert.equal(activeMonth.purchases, 950);
    assert.equal(activeMonth.itemsSold, 8);
    assert.equal(activeMonth.profit, 1850);

    // Staff without canViewProfitReport are blocked from the Profit Report.
    res = await api.get(`/api/reports/profit?from=${TODAY_DATE}&to=${TODAY_DATE}`, { token: state.staffToken });
    expectError(res, { status: 403, code: 'FORBIDDEN', label: 'staff profit report' });

    res = await api.get(`/api/reports/profit?from=${TODAY_DATE}&to=${TODAY_DATE}`, { token: state.adminToken });
    data = expectData(res, 200, 'profit report admin');
    assert.equal(data.lines.length, 7);
    assert.equal(typeof data.summary.totalCost, 'number');
    assert.equal(typeof data.summary.totalSales, 'number');
    assert.equal(typeof data.summary.totalProfit, 'number');
    assert.equal(typeof data.summary.marginPct, 'number');

    res = await api.get('/api/reports/analytics');
    expectError(res, { status: 401, label: 'analytics unauthenticated' });
  });

  it('FR-20 / FR-23 / Rule 1 / Rule 12: Accounting ledgers, vouchers, statements and balance checks', async () => {
    // Wait for every auto voucher from the business flows above, all balanced.
    await waitFor(async () => {
      const vouchers = await fetchVouchers();
      const expectedKeys = [
        `sales:${state.sale1Id}`,
        `sales:${state.sale2Id}`,
        `sales:${state.sale3Id}`,
        `sales:${state.sale4Id}`,
        `sales:${state.sale5Id}`,
        `sales:${state.sale6Id}`,
        `purchases:${state.purchaseAId}`,
        `purchases:${state.purchaseBId}`,
        `returns:${state.purchaseReturnId}`,
        `returns:${state.salesReturn1Id}`,
        `returns:${state.salesReturn2Id}`,
        `exchanges:${state.exchangeId}`,
        `borrow:${state.receiptPaymentId}`,
        `borrow:${state.paymentVoucherPaymentId}`,
      ];
      const foundKeys = expectedKeys.filter((key) => {
        const [feature, billId] = key.split(':');
        return vouchers.filter((v) => v.sourceFeature === feature && v.sourceBillId === billId).length === 1;
      });
      const allBalanced = vouchers.every((v) => {
        const dr = v.entries.reduce((sum, e) => sum + (e.debitPaise || 0), 0);
        const cr = v.entries.reduce((sum, e) => sum + (e.creditPaise || 0), 0);
        return dr === cr && dr > 0;
      });
      if (foundKeys.length === expectedKeys.length && allBalanced && vouchers.length === 14) return true;
      throw new Error(JSON.stringify({
        total: vouchers.length,
        missing: expectedKeys.filter((k) => !foundKeys.includes(k)),
        unbalanced: vouchers
          .filter((v) => {
            const dr = v.entries.reduce((sum, e) => sum + (e.debitPaise || 0), 0);
            const cr = v.entries.reduce((sum, e) => sum + (e.creditPaise || 0), 0);
            return dr !== cr || dr <= 0;
          })
          .map((v) => v.voucherNumber),
        vouchers: vouchers.map((v) => `${v.voucherNumber}|${v.voucherType}|${v.sourceFeature}:${v.sourceBillId}|${v.amountPaise}|${v.entries.length}`),
      }));
    }, { label: 'all auto vouchers posted and balanced' });

    let res = await api.get('/api/accounting/ledgers', { token: state.adminToken });
    let ledgers = expectData(res, 200, 'list ledgers');
    const systemNames = [
      'Cash-in-Hand Counter',
      'Bank / UPI Account',
      'Retail Sales A/c',
      'Purchase Stock A/c',
      'Sundry Debtors (Customers)',
      'Sundry Creditors (Suppliers)',
      'Owner Capital A/c',
      'Shop Rent & Expenses',
    ];
    for (const name of systemNames) {
      const ledger = ledgers.find((l) => l.name === name);
      assert.ok(ledger, `system ledger missing: ${name}`);
      assert.equal(ledger.isSystem, true);
    }
    const cashLedger = ledgers.find((l) => l.name === 'Cash-in-Hand Counter');
    const debtorsLedger = ledgers.find((l) => l.name === 'Sundry Debtors (Customers)');

    // Ledger CRUD with contact details, duplicate guard and system protections.
    res = await api.post(
      '/api/accounting/ledgers',
      {
        name: 'Opening Balance Test Ledger',
        accountGroup: 'Capital Account',
        openingBalancePaise: 5000,
        openingBalanceType: 'Cr',
        contactNumber: '9876543210',
        address: 'Jaipur',
        gstNumber: 'GST-TEST-1',
      },
      { token: state.adminToken }
    );
    let data = expectData(res, 201, 'create opening ledger');
    state.ledger1Id = data.id;
    assert.equal(data.isSystem, false);
    assert.equal(data.currentBalancePaise, 5000);
    assert.equal(data.balanceSide, 'Cr');
    assert.equal(data.contactNumber, '9876543210');
    assert.equal(data.address, 'Jaipur');
    assert.equal(data.gstNumber, 'GST-TEST-1');

    res = await api.post(
      '/api/accounting/ledgers',
      { name: 'opening balance test ledger', accountGroup: 'Capital Account' },
      { token: state.adminToken }
    );
    expectError(res, { status: 409, code: 'LEDGER_ALREADY_EXISTS', label: 'duplicate ledger' });

    res = await api.patch(
      `/api/accounting/ledgers/${state.ledger1Id}`,
      {
        name: 'Opening Balance Test Ledger Updated',
        contactNumber: '9876500099',
        address: 'MI Road',
        gstNumber: 'GST-TEST-2',
      },
      { token: state.adminToken }
    );
    data = expectData(res, 200, 'update custom ledger');
    assert.equal(data.name, 'Opening Balance Test Ledger Updated');
    assert.equal(data.contactNumber, '9876500099');
    assert.equal(data.address, 'MI Road');
    assert.equal(data.gstNumber, 'GST-TEST-2');

    res = await api.patch(`/api/accounting/ledgers/${cashLedger.id}`, { name: 'Renamed Cash' }, { token: state.adminToken });
    expectError(res, { status: 400, code: 'LEDGER_SYSTEM_PROTECTED', label: 'rename system ledger' });
    res = await api.patch(`/api/accounting/ledgers/${cashLedger.id}`, { contactNumber: '12345' }, { token: state.adminToken });
    assert.equal(expectData(res, 200, 'system ledger contact update').contactNumber, '12345');

    res = await api.delete(`/api/accounting/ledgers/${cashLedger.id}`, { token: state.adminToken });
    expectError(res, { status: 400, code: 'LEDGER_SYSTEM_PROTECTED', label: 'delete system ledger' });
    res = await api.delete(`/api/accounting/ledgers/${state.ledger1Id}`, { token: state.staffToken });
    expectError(res, { status: 403, code: 'FORBIDDEN', label: 'staff delete ledger' });
    res = await api.delete(`/api/accounting/ledgers/${state.ledger1Id}`, { token: state.adminToken });
    assert.equal(expectData(res, 200, 'delete unused ledger').deleted, true);

    res = await api.get('/api/accounting/ledgers', { token: state.adminToken });
    ledgers = expectData(res, 200, 'ledgers after delete');
    assert.ok(!ledgers.some((l) => l.id === state.ledger1Id));

    // Posting ledger used by a manual voucher cannot be deleted (409 LEDGER_IN_USE).
    res = await api.post(
      '/api/accounting/ledgers',
      {
        name: 'Shop Repairs & Maintenance',
        accountGroup: 'Indirect Expenses',
        openingBalancePaise: 0,
        openingBalanceType: 'Dr',
      },
      { token: state.adminToken }
    );
    data = expectData(res, 201, 'create expense ledger');
    state.expenseLedgerId = data.id;
    res = await api.patch(`/api/accounting/ledgers/${state.expenseLedgerId}`, { name: 'Shop Repairs' }, { token: state.adminToken });
    assert.equal(expectData(res, 200, 'rename expense ledger').name, 'Shop Repairs');

    // Manual vouchers respect canManageVouchers and balance checks.
    res = await api.post(
      '/api/accounting/vouchers',
      { voucherType: 'Journal', debitLedgerId: state.expenseLedgerId, creditLedgerId: cashLedger.id, amountPaise: 1500, narration: 'Repair expense' },
      { token: state.staffToken }
    );
    expectError(res, { status: 403, code: 'FORBIDDEN', label: 'staff create manual voucher' });
    res = await api.post(
      '/api/accounting/vouchers',
      { voucherType: 'Journal', debitLedgerId: state.expenseLedgerId, creditLedgerId: state.expenseLedgerId, amountPaise: 100 },
      { token: state.adminToken }
    );
    expectError(res, { status: 400, code: 'UNBALANCED_VOUCHER', label: 'same ledger voucher' });
    res = await api.post(
      '/api/accounting/vouchers',
      { voucherType: 'Journal', debitLedgerId: state.expenseLedgerId, creditLedgerId: MISSING_ID, amountPaise: 100 },
      { token: state.adminToken }
    );
    expectError(res, { status: 404, code: 'LEDGER_NOT_FOUND', label: 'voucher with missing ledger' });

    res = await api.post(
      '/api/accounting/vouchers',
      { voucherType: 'Journal', debitLedgerId: state.expenseLedgerId, creditLedgerId: cashLedger.id, amountPaise: 1500, narration: 'Repair expense' },
      { token: state.adminToken }
    );
    data = expectData(res, 201, 'create manual voucher');
    state.manualVoucherId = data.id;
    assert.equal(data.isAutoGenerated, false);
    assert.equal(data.voucherType, 'Journal');
    assert.equal(data.amountPaise, 1500);
    assert.equal(data.entries.length, 2);

    res = await api.patch(
      `/api/accounting/vouchers/${state.manualVoucherId}`,
      {
        voucherType: 'Journal',
        debitLedgerId: state.expenseLedgerId,
        creditLedgerId: cashLedger.id,
        amountPaise: 2000,
        narration: 'Repair expense updated',
      },
      { token: state.adminToken }
    );
    data = expectData(res, 200, 'update manual voucher');
    assert.equal(data.amountPaise, 2000);
    assert.equal(data.narration, 'Repair expense updated');

    const autoVoucher = (await fetchVouchers()).find(
      (v) => v.sourceFeature === 'sales' && v.sourceBillId === state.sale1Id
    );
    assert.ok(autoVoucher && autoVoucher.isAutoGenerated);
    res = await api.patch(
      `/api/accounting/vouchers/${autoVoucher.id}`,
      { voucherType: 'Journal', debitLedgerId: state.expenseLedgerId, creditLedgerId: cashLedger.id, amountPaise: 100 },
      { token: state.adminToken }
    );
    expectError(res, { status: 400, code: 'AUTO_VOUCHER_NOT_EDITABLE', label: 'edit auto voucher' });
    res = await api.patch(
      `/api/accounting/vouchers/${MISSING_ID}`,
      { voucherType: 'Journal', debitLedgerId: state.expenseLedgerId, creditLedgerId: cashLedger.id, amountPaise: 100 },
      { token: state.adminToken }
    );
    expectError(res, { status: 404, code: 'VOUCHER_NOT_FOUND', label: 'update missing voucher' });

    res = await api.delete(`/api/accounting/ledgers/${state.expenseLedgerId}`, { token: state.adminToken });
    expectError(res, { status: 409, code: 'LEDGER_IN_USE', label: 'delete ledger with posted voucher' });

    res = await api.get('/api/accounting/vouchers?type=Journal', { token: state.staffToken });
    data = expectData(res, 200, 'list journal vouchers');
    assert.ok(data.some((v) => v.id === state.manualVoucherId));
    res = await api.get('/api/accounting/vouchers?type=Payment', { token: state.staffToken });
    data = expectData(res, 200, 'list payment vouchers');
    assert.ok(data.some((v) => v.sourceFeature === 'borrow' && v.sourceBillId === state.paymentVoucherPaymentId));
    assert.ok(!data.some((v) => v.id === state.manualVoucherId));

    // Day book, ledger statement, trial balance, P&L and balance sheet.
    res = await api.get(`/api/accounting/day-book?date=${TODAY_DATE}`, { token: state.adminToken });
    data = expectData(res, 200, 'day book');
    assert.ok(data.length >= 15);
    assert.ok(data.some((v) => v.id === state.manualVoucherId));

    res = await api.get(
      `/api/accounting/ledger-statement?ledgerId=${state.expenseLedgerId}&from=${TODAY_DATE}&to=${TODAY_DATE}`,
      { token: state.adminToken }
    );
    data = expectData(res, 200, 'expense ledger statement');
    assert.equal(data.ledger.name, 'Shop Repairs');
    assert.equal(data.rows[0].voucherNumber, 'OPENING');
    assert.equal(data.rows.length, 2);
    assert.equal(data.rows[1].debitPaise, 2000);
    assert.equal(data.rows[1].balancePaise, 2000);
    assert.equal(data.rows[1].side, 'Dr');

    res = await api.get(
      `/api/accounting/ledger-statement?ledgerId=${debtorsLedger.id}&from=${TODAY_DATE}&to=${TODAY_DATE}`,
      { token: state.adminToken }
    );
    data = expectData(res, 200, 'debtors ledger statement');
    const lastDebtorRow = data.rows[data.rows.length - 1];
    assert.equal(lastDebtorRow.balancePaise, 95000);
    assert.equal(lastDebtorRow.side, 'Dr');

    res = await api.get('/api/accounting/trial-balance', { token: state.staffToken });
    data = expectData(res, 200, 'trial balance');
    assert.equal(data.debitTotalPaise, 364000);
    assert.equal(data.creditTotalPaise, 364000);
    assert.equal(data.differencePaise, 0);

    res = await api.get('/api/accounting/profit-loss', { token: state.staffToken });
    expectError(res, { status: 403, code: 'FORBIDDEN', label: 'staff profit and loss' });
    res = await api.get('/api/accounting/balance-sheet', { token: state.staffToken });
    expectError(res, { status: 403, code: 'FORBIDDEN', label: 'staff balance sheet' });

    res = await api.get('/api/accounting/profit-loss', { token: state.adminToken });
    const pnl = expectData(res, 200, 'profit and loss');
    assert.equal(pnl.salesPaise, 294000);
    assert.equal(pnl.purchasesPaise, 86000);
    assert.equal(pnl.closingStockPaise, 175000);
    assert.equal(pnl.grossProfitPaise, 383000);
    assert.equal(pnl.indirectExpensesPaise, 2000);
    assert.equal(pnl.netProfitPaise, 381000);

    res = await api.get('/api/accounting/balance-sheet', { token: state.adminToken });
    const bs = expectData(res, 200, 'balance sheet');
    assert.equal(bs.assets.closingStockPaise, 175000);
    assert.equal(bs.assets.cashAndBankPaise, 181000);
    assert.equal(bs.assets.debtorsPaise, 95000);
    assert.equal(bs.assets.totalPaise, 451000);
    assert.equal(bs.liabilities.creditorsPaise, 70000);
    assert.equal(bs.liabilities.currentProfitPaise, pnl.netProfitPaise);
    assert.equal(bs.liabilities.totalPaise, 451000);
    assert.equal(bs.assets.totalPaise, bs.liabilities.totalPaise);

    // Rule 12: customer outstanding credit equals the receivable remaining balance.
    res = await api.get('/api/customers?search=9893077812', { token: state.adminToken });
    const custCredit = expectData(res, 200, 'customer credit cross-check').items[0].outstandingCreditPaise;
    res = await api.get('/api/borrow?type=RECEIVABLE', { token: state.adminToken });
    const receivables = expectData(res, 200, 'receivables cross-check');
    assert.equal(custCredit, 95000);
    assert.equal(receivables.summary.remainingPaise, custCredit);

    res = await api.get('/api/inventory/valuation', { token: state.adminToken });
    data = expectData(res, 200, 'valuation final');
    assert.equal(data.totalQty, 6);
    assert.equal(data.totalCostValuePaise, 175000);

    await waitFor(async () => {
      const created = await auditItems('VOUCHER_CREATE');
      const updated = await auditItems('VOUCHER_UPDATE');
      const ledgerLogs = await auditItems('LEDGER_CREATE');
      return (
        created.some((a) => a.targetId === state.manualVoucherId) &&
        updated.some((a) => a.targetId === state.manualVoucherId) &&
        ledgerLogs.length >= 2
      );
    }, { label: 'accounting audits' });
  });

  it('FR-11 / FR-21 / FR-30 / Rule 1 / Rule 9: Settings, printer config, barcode counter guard and role enforcement', async () => {
    // Rule 1: Staff cannot change settings, printer, counter or shop profile.
    let res = await api.put('/api/settings/shop', { shopName: 'Staff Store' }, { token: state.staffToken });
    expectError(res, { status: 403, code: 'FORBIDDEN', label: 'staff update shop' });
    res = await api.put(
      '/api/settings/printer',
      { connectionMethod: 'usb', paperWidthMm: 80, autoCut: true, autoPrintOnSaleSave: true },
      { token: state.staffToken }
    );
    expectError(res, { status: 403, code: 'FORBIDDEN', label: 'staff update printer' });
    res = await api.put('/api/settings/barcode-counter', { nextSeq: 50 }, { token: state.staffToken });
    expectError(res, { status: 403, code: 'FORBIDDEN', label: 'staff update counter' });
    res = await api.get('/api/settings/barcode-counter', { token: state.staffToken });
    expectError(res, { status: 403, code: 'FORBIDDEN', label: 'staff read counter' });

    res = await api.put('/api/settings/shop', { shopName: '' }, { token: state.adminToken });
    expectError(res, { status: 400, code: 'VALIDATION_ERROR', label: 'invalid shop update' });
    res = await api.put(
      '/api/settings/shop',
      {
        shopName: 'Sharma General Store',
        tagline: 'Since 1998',
        phone: '0141000000',
        address: 'Johari Bazaar, Jaipur',
        gstNumber: '08ABCDE1234F1Z5',
        receiptFooterNote: 'Thank you, visit again!',
      },
      { token: state.adminToken }
    );
    let data = expectData(res, 200, 'update shop');
    assert.equal(data.shopName, 'Sharma General Store');
    assert.equal(data.tagline, 'Since 1998');
    assert.equal(data.gstNumber, '08ABCDE1234F1Z5');
    assert.equal(data.receiptFooterNote, 'Thank you, visit again!');

    res = await api.put(
      '/api/settings/printer',
      { connectionMethod: 'network', paperWidthMm: 58, autoCut: false, autoPrintOnSaleSave: true },
      { token: state.adminToken }
    );
    data = expectData(res, 200, 'update printer');
    assert.equal(data.printer.connectionMethod, 'network');
    assert.equal(data.printer.paperWidthMm, 58);
    assert.equal(data.printer.autoCut, false);
    assert.equal(data.printer.autoPrintOnSaleSave, true);

    res = await api.put('/api/settings/printer', { connectionMethod: 'usb', paperWidthMm: 100 }, { token: state.adminToken });
    expectError(res, { status: 400, code: 'VALIDATION_ERROR', label: 'invalid printer width' });

    // Receipt settings are live for Staff as well.
    res = await api.get('/api/settings', { token: state.staffToken });
    data = expectData(res, 200, 'read settings staff');
    assert.equal(data.shopName, 'Sharma General Store');
    assert.equal(data.printer.connectionMethod, 'network');
    assert.equal(data.printer.paperWidthMm, 58);

    // Rule 9: counter moves forward freely, backward only with explicit overlap confirmation.
    res = await api.get('/api/settings/barcode-counter', { token: state.adminToken });
    data = expectData(res, 200, 'read counter');
    assert.equal(data.lastSeq, 8);
    assert.equal(data.nextSeq, 9);
    assert.equal(data.nextBarcode, 'BC000009');

    res = await api.put('/api/settings/barcode-counter', { nextSeq: 5 }, { token: state.adminToken });
    expectError(res, { status: 409, code: 'BARCODE_OVERLAP_CONFIRMATION_REQUIRED', label: 'overlap without confirmation' });

    res = await api.put('/api/settings/barcode-counter', { nextSeq: 5, confirmOverlap: true }, { token: state.adminToken });
    data = expectData(res, 200, 'overlap with confirmation');
    assert.equal(data.lastSeq, 4);
    assert.equal(data.nextSeq, 5);
    assert.equal(data.nextBarcode, 'BC000005');

    res = await api.put('/api/settings/barcode-counter', { nextSeq: 9 }, { token: state.adminToken });
    data = expectData(res, 200, 'restore counter');
    assert.equal(data.lastSeq, 8);
    assert.equal(data.nextSeq, 9);
    assert.equal(data.nextBarcode, 'BC000009');

    await waitFor(async () => {
      const settings = await auditItems('SETTINGS_UPDATE');
      const counter = await auditItems('BARCODE_COUNTER_UPDATE');
      return settings.length >= 2 && counter.length >= 2;
    }, { label: 'settings audits' });
  });

  it('FR-23 / FR-29 / Rule 1: Staff 403 sweep and dynamic permission enforcement', async () => {
    const denied = async (res, label) => expectError(res, { status: 403, code: 'FORBIDDEN', label });

    await denied(await api.delete(`/api/purchases/${state.purchaseAId}`, { token: state.staffToken }), 'staff delete purchase');
    await denied(await api.delete(`/api/parties/${state.supplierId}`, { token: state.staffToken }), 'staff delete party');
    await denied(await api.delete(`/api/parties/departments/${state.deptMenId}`, { token: state.staffToken }), 'staff delete department');
    await denied(await api.delete(`/api/accounting/ledgers/${state.expenseLedgerId}`, { token: state.staffToken }), 'staff delete ledger');
    await denied(await api.get('/api/users', { token: state.staffToken }), 'staff list users');
    await denied(await api.post('/api/users', { username: 'nope', password: 'Nope@123', role: 'User' }, { token: state.staffToken }), 'staff create user');
    await denied(await api.get('/api/audit', { token: state.staffToken }), 'staff audit');
    await denied(await api.get('/api/backup', { token: state.staffToken }), 'staff list backup');
    await denied(await api.post('/api/backup', {}, { token: state.staffToken }), 'staff create backup');
    await denied(await api.get(`/api/backup/${state.oldSafetySnapshotId}/download`, { token: state.staffToken }), 'staff download backup');
    await denied(await api.post(`/api/backup/${state.oldSafetySnapshotId}/restore`, {}, { token: state.staffToken }), 'staff restore backup');
    await denied(await api.post('/api/backup/import-old-data', { rows: [] }, { token: state.staffToken }), 'staff import old data');
    await denied(await api.put('/api/settings/shop', { shopName: 'Nope' }, { token: state.staffToken }), 'staff shop settings');
    await denied(await api.put('/api/settings/printer', { connectionMethod: 'usb', paperWidthMm: 80, autoCut: true, autoPrintOnSaleSave: true }, { token: state.staffToken }), 'staff printer settings');
    await denied(await api.put('/api/settings/barcode-counter', { nextSeq: 99 }, { token: state.staffToken }), 'staff barcode counter');
    await denied(await api.patch(`/api/inventory/items/${state.shirtItemId}`, { intendedSellPricePaise: 100 }, { token: state.staffToken }), 'staff edit item');
    await denied(await api.patch(`/api/inventory/items/${state.shirtItemId}/threshold`, { minStockThreshold: 9 }, { token: state.staffToken }), 'staff threshold');
    await denied(await api.post('/api/accounting/vouchers', { voucherType: 'Journal', debitLedgerId: state.expenseLedgerId, creditLedgerId: state.expenseLedgerId, amountPaise: 100 }, { token: state.staffToken }), 'staff manage voucher');
    await denied(await api.get('/api/reports/profit', { token: state.staffToken }), 'staff profit report');
    await denied(await api.get('/api/accounting/balance-sheet', { token: state.staffToken }), 'staff balance sheet');
    await denied(await api.get('/api/accounting/profit-loss', { token: state.staffToken }), 'staff profit and loss');

    // Dynamic permission withdrawal takes effect immediately on the next request.
    let res = await api.patch(
      `/api/users/${state.staffId}/permissions`,
      { canEditSaleBills: false, canRecordBorrowPayments: false },
      { token: state.adminToken }
    );
    let data = expectData(res, 200, 'revoke staff workflow permissions');
    assert.equal(data.permissions.canEditSaleBills, false);
    assert.equal(data.permissions.canRecordBorrowPayments, false);
    assert.equal(data.permissions.canManageVouchers, false);

    await denied(await api.patch(`/api/sales/${state.sale2Id}`, { discountAmountPaise: 0 }, { token: state.staffToken }), 'staff sale edit after revoke');
    await denied(await api.post(`/api/borrow/${state.receivableId}/payments`, { amountPaise: 100 }, { token: state.staffToken }), 'staff borrow payment after revoke');

    res = await api.patch(
      `/api/users/${state.staffId}/permissions`,
      { canEditSaleBills: true, canRecordBorrowPayments: true },
      { token: state.adminToken }
    );
    data = expectData(res, 200, 'restore staff workflow permissions');
    assert.equal(data.permissions.canEditSaleBills, true);
    assert.equal(data.permissions.canRecordBorrowPayments, true);
    assert.equal(data.permissions.canManageVouchers, false);
    assert.equal(data.permissions.canViewProfitReport, false);
    assert.equal(data.permissions.maxDiscountPct, 5);

    // Staff can still read the accounting books and sales they are permitted to use.
    res = await api.get('/api/sales?limit=1', { token: state.staffToken });
    expectData(res, 200, 'staff read sales');
    res = await api.get('/api/accounting/ledgers', { token: state.staffToken });
    expectData(res, 200, 'staff read ledgers');
    res = await api.get('/api/accounting/vouchers', { token: state.staffToken });
    expectData(res, 200, 'staff read vouchers');
  });

  it('FR-28 / Rule 1: Admin audit trail records critical actions with filters and pagination', async () => {
    const minimums = [
      ['AUTH_LOGIN', 1],
      ['AUTH_LOGOUT', 1],
      ['USER_INITIAL_SETUP', 1],
      ['USER_CREATE', 3],
      ['USER_DELETE', 2],
      ['USER_PASSWORD_RESET', 1],
      ['USER_PERMISSIONS_UPDATE', 2],
      ['PARTY_CREATE', 2],
      ['PARTY_UPDATE', 1],
      ['DEPARTMENT_CREATE', 2],
      ['DEPARTMENT_UPDATE', 1],
      ['PURCHASE_CREATE', 3],
      ['PURCHASE_DELETE', 1],
      ['PURCHASE_RETURN_CREATE', 1],
      ['SALE_CREATE', 6],
      ['SALE_EDIT', 3],
      ['EXCHANGE_CREATE', 1],
      ['SALES_RETURN_CREATE', 2],
      ['BORROW_PAYMENT', 2],
      ['CUSTOMER_CREATE', 1],
      ['CUSTOMER_UPDATE', 1],
      ['LEDGER_CREATE', 2],
      ['LEDGER_UPDATE', 2],
      ['LEDGER_DELETE', 1],
      ['VOUCHER_CREATE', 1],
      ['VOUCHER_UPDATE', 1],
      ['SETTINGS_UPDATE', 2],
      ['BARCODE_COUNTER_UPDATE', 2],
      ['OLD_DATA_IMPORT', 1],
      ['BACKUP_CREATE', 1],
    ];

    await waitFor(async () => {
      const counts = {};
      await Promise.all(
        minimums.map(async ([category]) => {
          const res = await api.get(
            `/api/audit?actionCategory=${category}&limit=100`,
            { token: state.adminToken }
          );
          const data = expectData(res, 200, `audit ${category}`);
          counts[category] = data.items.length;
        })
      );
      const failing = minimums
        .filter(([category, min]) => (counts[category] || 0) < min)
        .map(([category, min]) => `${category}:${counts[category] || 0}/${min}`);
      if (failing.length === 0) return true;
      throw new Error(JSON.stringify({ failing, counts }));
    }, { timeoutMs: 12000, label: 'all audit categories recorded' });

    let res = await api.get('/api/audit?actionCategory=SALE_EDIT&limit=100', { token: state.adminToken });
    let data = expectData(res, 200, 'audit sale edits');
    assert.ok(data.items.length >= 3);
    assert.ok(data.items.every((a) => a.actionCategory === 'SALE_EDIT'));
    assert.ok(data.items.some((a) => a.actorUsername === 'staff1'));
    assert.ok(data.items.some((a) => a.actorUsername === 'owner'));

    res = await api.get('/api/audit?actor=staff1&limit=100', { token: state.adminToken });
    data = expectData(res, 200, 'audit filter by actor');
    assert.ok(data.items.length > 0);
    assert.ok(data.items.every((a) => a.actorUsername === 'staff1'));
    assert.ok(data.items.some((a) => a.actionCategory === 'BORROW_PAYMENT'));
    assert.ok(data.items.some((a) => a.actionCategory === 'SALE_CREATE'));

    res = await api.get('/api/audit?search=SB-0001&limit=100', { token: state.adminToken });
    data = expectData(res, 200, 'audit search');
    assert.ok(data.items.some((a) => a.actionCategory === 'SALE_CREATE'));

    res = await api.get(
      `/api/audit?startDate=${TODAY_DATE}&endDate=${TODAY_DATE}&limit=5&page=1`,
      { token: state.adminToken }
    );
    data = expectData(res, 200, 'audit date filter and pagination');
    assert.ok(data.items.length > 0 && data.items.length <= 5);
    assert.equal(data.pagination.page, 1);
    assert.equal(data.pagination.limit, 5);
    assert.ok(data.pagination.total >= data.items.length);
    assert.ok(data.items.every((a) => typeof a.summary === 'string' && a.actionCategory));

    res = await api.get('/api/audit', { token: state.staffToken });
    expectError(res, { status: 403, code: 'FORBIDDEN', label: 'staff audit forbidden' });
  });

  it('FR-22 / Rule 1 / Rule 12: Backup download, transactional restore, safety snapshot and rollback', async () => {
    let res = await api.get('/api/backup', { token: state.staffToken });
    expectError(res, { status: 403, code: 'FORBIDDEN', label: 'staff backup list' });
    res = await api.post('/api/backup', {}, { token: state.staffToken });
    expectError(res, { status: 403, code: 'FORBIDDEN', label: 'staff backup create' });

    // Capture a full snapshot of the accepted state.
    res = await api.post('/api/backup', {}, { token: state.adminToken });
    const backup = expectData(res, 201, 'create full backup');
    state.finalBackupId = backup.id;
    assert.equal(backup.backupType, 'FULL_BACKUP');
    assert.ok(backup.fileName.startsWith('bms-backup-'));
    assert.ok(backup.collectionCount > 0);
    assert.ok(backup.recordCounts.users >= 2);

    res = await api.get(`/api/backup/${state.finalBackupId}/download`, { token: state.adminToken });
    let data = expectData(res, 200, 'download backup');
    assert.equal(data.fileName, backup.fileName);
    const parsedSnapshot = JSON.parse(data.content);
    assert.ok(Array.isArray(parsedSnapshot.collections.users));
    assert.ok(parsedSnapshot.collections.users.length >= 2);
    assert.ok(Array.isArray(parsedSnapshot.collections.salebills));

    res = await api.get(`/api/backup/${MISSING_ID}/download`, { token: state.adminToken });
    expectError(res, { status: 404, code: 'BACKUP_NOT_FOUND', label: 'download missing backup' });
    res = await api.post(`/api/backup/${MISSING_ID}/restore`, {}, { token: state.adminToken });
    expectError(res, { status: 404, code: 'BACKUP_NOT_FOUND', label: 'restore missing backup' });

    // Mutate state after the snapshot to verify a full rollback on restore.
    res = await api.put(
      '/api/settings/shop',
      {
        shopName: 'Mutated Store After Backup',
        tagline: 'Mutated',
        phone: '',
        address: '',
        gstNumber: '',
        receiptFooterNote: '',
      },
      { token: state.adminToken }
    );
    expectData(res, 200, 'mutate shop after backup');
    res = await api.post(
      '/api/customers',
      { name: 'Temp Restore Customer', phone: '9111111111' },
      { token: state.adminToken }
    );
    state.tempRestoreCustomerId = expectData(res, 201, 'create temp customer after backup').id;
    res = await api.get('/api/settings', { token: state.adminToken });
    assert.equal(expectData(res, 200, 'settings after mutation').shopName, 'Mutated Store After Backup');

    res = await api.post(`/api/backup/${state.finalBackupId}/restore`, {}, { token: state.adminToken });
    data = expectData(res, 200, 'restore backup');
    assert.equal(data.restoredFrom.id, state.finalBackupId);
    assert.equal(data.safetySnapshot.backupType, 'PRE_RESTORE_SAFETY');
    assert.ok(data.safetySnapshot.fileName.startsWith('bms-safety-'));
    state.preRestoreSafetyId = data.safetySnapshot.id;

    // State rolls back completely to the snapshot.
    res = await api.get('/api/settings', { token: state.adminToken });
    data = expectData(res, 200, 'settings after restore');
    assert.equal(data.shopName, 'Sharma General Store');
    assert.equal(data.printer.connectionMethod, 'network');
    assert.equal(data.printer.paperWidthMm, 58);
    res = await api.get('/api/customers?search=Temp Restore Customer', { token: state.adminToken });
    assert.equal(expectData(res, 200, 'customers after restore').pagination.total, 0);

    // Safety snapshot is listed and restore audit is present after restore.
    res = await api.get('/api/backup', { token: state.adminToken });
    data = expectData(res, 200, 'backup list after restore');
    assert.ok(data.some((b) => b.id === state.preRestoreSafetyId && b.backupType === 'PRE_RESTORE_SAFETY'));
    assert.ok(data.some((b) => b.id === state.finalBackupId));

    await waitFor(async () => {
      const items = await auditItems('BACKUP_RESTORE');
      return items.some((a) => a.summary.includes(backup.fileName));
    }, { label: 'backup restore audit' });

    // Restored data remains internally consistent (Rule 12).
    res = await api.get('/api/accounting/trial-balance', { token: state.adminToken });
    data = expectData(res, 200, 'trial balance after restore');
    assert.equal(data.differencePaise, 0);
    res = await api.get('/api/accounting/balance-sheet', { token: state.adminToken });
    data = expectData(res, 200, 'balance sheet after restore');
    assert.equal(data.assets.totalPaise, data.liabilities.totalPaise);
    res = await api.get('/api/customers?search=9893077812', { token: state.adminToken });
    data = expectData(res, 200, 'customer after restore');
    assert.equal(data.items[0].outstandingCreditPaise, 95000);
  });
});

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createAccountingService } from './accounting.service.js';

describe('accounting service', () => {
  it('enforces balanced double-entry vouchers and rejects same-ledger or zero entries (FR-20)', async () => {
    const ledgerDocs = [
      { _id: 'l1', name: 'Cash-in-Hand Counter', accountGroup: 'Cash-in-Hand', openingBalancePaise: 0, openingBalanceType: 'Dr', isSystem: true },
      { _id: 'l2', name: 'Shop Rent & Expenses', accountGroup: 'Indirect Expenses', openingBalancePaise: 0, openingBalanceType: 'Dr', isSystem: true },
    ];

    const LedgerMock = {
      find: async () => ledgerDocs,
      findOne: async ({ _id }) => ledgerDocs.find((l) => l._id === _id) || null,
      findOneAndUpdate: async () => ({}),
    };
    const VoucherMock = {
      countDocuments: async () => 0,
      create: async (doc) => ({ ...doc, _id: 'v1' }),
      find: async () => [],
    };

    const svc = createAccountingService(LedgerMock, VoucherMock);
    await assert.rejects(
      () => svc.createVoucher({ voucherType: 'Payment', debitLedgerId: 'l1', creditLedgerId: 'l1', amountPaise: 1000 }),
      (err) => err.code === 'UNBALANCED_VOUCHER'
    );

    const created = await svc.createVoucher({
      voucherType: 'Payment',
      debitLedgerId: 'l2',
      creditLedgerId: 'l1',
      amountPaise: 50000,
      narration: 'Rent payment',
    });
    assert.equal(created.amountPaise, 50000);
    assert.equal(created.debitLedgerName, 'Shop Rent & Expenses');
    assert.equal(created.creditLedgerName, 'Cash-in-Hand Counter');
  });

  it('supports ledger edit/delete and manual voucher edit while protecting system/posted records (FR-20, FR-23)', async () => {
    const ledgers = [
      {
        _id: 'l1',
        name: 'Cash-in-Hand Counter',
        nameNormalized: 'cash-in-hand counter',
        accountGroup: 'Cash-in-Hand',
        openingBalancePaise: 0,
        openingBalanceType: 'Dr',
        isSystem: true,
        isDeleted: false,
      },
      {
        _id: 'l2',
        name: 'Shop Rent & Expenses',
        nameNormalized: 'shop rent & expenses',
        accountGroup: 'Indirect Expenses',
        openingBalancePaise: 0,
        openingBalanceType: 'Dr',
        isSystem: true,
        isDeleted: false,
      },
      {
        _id: 'l3',
        name: 'Electricity Expense',
        nameNormalized: 'electricity expense',
        accountGroup: 'Indirect Expenses',
        openingBalancePaise: 1000,
        openingBalanceType: 'Dr',
        contactNumber: '',
        address: '',
        gstNumber: '',
        isSystem: false,
        isDeleted: false,
      },
    ];
    const vouchers = [];

    const LedgerMock = {
      find: (q = {}) => {
        const arr = ledgers.filter((l) => (q.isDeleted === false ? !l.isDeleted : true));
        const p = Promise.resolve(arr);
        p.sort = () => p;
        return p;
      },
      findOne: async (q = {}) => {
        if (q._id) return ledgers.find((l) => l._id === q._id && !l.isDeleted) || null;
        if (q.nameNormalized) {
          return (
            ledgers.find(
              (l) =>
                l.nameNormalized === q.nameNormalized &&
                (!q._id || !q._id.$ne || l._id !== q._id.$ne)
            ) || null
          );
        }
        return null;
      },
      findOneAndUpdate: async (q, upd) => {
        const target = q._id
          ? ledgers.find((l) => l._id === q._id)
          : ledgers.find((l) => l.nameNormalized === q.nameNormalized);
        if (upd.$setOnInsert) {
          if (target) return upd.new ? target : target;
          const sys = { _id: 'sys', isSystem: true, ...upd.$setOnInsert };
          ledgers.push(sys);
          return sys;
        }
        if (target && upd.$set) Object.assign(target, upd.$set);
        return target;
      },
      create: async (doc) => {
        const created = { _id: 'l4', isDeleted: false, ...doc };
        ledgers.push(created);
        return created;
      },
    };

    const matchesVoucher = (v, q = {}) => {
      if (q._id && v._id !== q._id) return false;
      if (q.isDeleted !== undefined && Boolean(v.isDeleted) !== q.isDeleted) return false;
      if (q.sourceFeature !== undefined && v.sourceFeature !== q.sourceFeature) return false;
      if (q.sourceBillId !== undefined && v.sourceBillId !== q.sourceBillId) return false;
      if (q['entries.ledgerId'] && !(v.entries || []).some((e) => e.ledgerId === q['entries.ledgerId'])) {
        return false;
      }
      return true;
    };

    const VoucherMock = {
      countDocuments: async (q) => vouchers.filter((v) => matchesVoucher(v, q)).length,
      find: async (q) => vouchers.filter((v) => matchesVoucher(v, q)),
      findOne: async (q) => vouchers.find((v) => matchesVoucher(v, q)) || null,
      create: async (doc) => {
        const created = { _id: `v${vouchers.length + 1}`, ...doc };
        vouchers.push(created);
        return created;
      },
      findOneAndUpdate: async (q, upd) => {
        const target = vouchers.find((v) => v._id === q._id);
        if (target && upd.$set) Object.assign(target, upd.$set);
        return target;
      },
    };

    const svc = createAccountingService(LedgerMock, VoucherMock);

    const createdLedger = await svc.createLedger({
      name: 'Courier Charges',
      accountGroup: 'Indirect Expenses',
      openingBalancePaise: 0,
      openingBalanceType: 'Dr',
      contactNumber: '9876543210',
      address: 'Indore',
      gstNumber: '23ABCDE1234F1Z5',
    });
    assert.equal(createdLedger.contactNumber, '9876543210');

    const updatedLedger = await svc.updateLedger('l3', {
      name: 'Electricity & Power',
      contactNumber: '9999999999',
      openingBalancePaise: 2500,
    });
    assert.equal(updatedLedger.name, 'Electricity & Power');
    assert.equal(updatedLedger.contactNumber, '9999999999');

    const voucher = await svc.createVoucher({
      voucherType: 'Payment',
      debitLedgerId: 'l3',
      creditLedgerId: 'l1',
      amountPaise: 150000,
      narration: 'Rent',
    });
    assert.equal(voucher.amountPaise, 150000);

    const editedVoucher = await svc.updateVoucher(voucher.id, {
      voucherType: 'Payment',
      debitLedgerId: 'l3',
      creditLedgerId: 'l1',
      amountPaise: 175000,
      narration: 'Rent revised',
    });
    assert.equal(editedVoucher.amountPaise, 175000);

    // Auto vouchers cannot be edited directly
    vouchers.push({
      _id: 'auto1',
      voucherNumber: 'SV-2026-0001',
      voucherType: 'Sales',
      voucherDate: new Date(),
      isAutoGenerated: true,
      sourceFeature: 'sales',
      sourceBillId: 'sale1',
      narration: 'Auto POS Sale #SB-0001',
      entries: [
        { ledgerId: 'l1', ledgerNameSnapshot: 'Cash-in-Hand Counter', debitPaise: 1000, creditPaise: 0 },
        { ledgerId: 'l2', ledgerNameSnapshot: 'Shop Rent & Expenses', debitPaise: 0, creditPaise: 1000 },
      ],
    });
    await assert.rejects(
      () =>
        svc.updateVoucher('auto1', {
          voucherType: 'Journal',
          debitLedgerId: 'l1',
          creditLedgerId: 'l2',
          amountPaise: 1000,
        }),
      (err) => err.code === 'AUTO_VOUCHER_NOT_EDITABLE'
    );

    // System ledger cannot be deleted or renamed
    await assert.rejects(() => svc.deleteLedger('l1'), (err) => err.code === 'LEDGER_SYSTEM_PROTECTED');
    await assert.rejects(
      () => svc.updateLedger('l1', { name: 'Renamed Cash' }),
      (err) => err.code === 'LEDGER_SYSTEM_PROTECTED'
    );

    // Ledger with vouchers cannot be deleted; fresh ledger can be deleted
    await assert.rejects(() => svc.deleteLedger('l3'), (err) => err.code === 'LEDGER_IN_USE');
    const deleted = await svc.deleteLedger(createdLedger.id);
    assert.equal(deleted.deleted, true);
  });

  it('auto-posts balanced vouchers for sales returns, purchase returns and exchanges (Rule 12)', async () => {
    const systemDefs = [
      ['Retail Sales A/c', 'retail sales a/c', 'Sales Accounts', 'Cr'],
      ['Cash-in-Hand Counter', 'cash-in-hand counter', 'Cash-in-Hand', 'Dr'],
      ['Purchase Stock A/c', 'purchase stock a/c', 'Purchase Accounts', 'Dr'],
      ['Sundry Creditors (Suppliers)', 'sundry creditors (suppliers)', 'Sundry Creditors', 'Cr'],
    ];
    const ledgers = systemDefs.map(([name, nameNormalized, accountGroup, side], i) => ({
      _id: `l${i + 1}`,
      name,
      nameNormalized,
      accountGroup,
      openingBalancePaise: 0,
      openingBalanceType: side,
      isSystem: true,
      isDeleted: false,
    }));
    const vouchers = [];

    const LedgerMock = {
      find: async () => ledgers,
      findOne: async (q = {}) => {
        if (q._id) return ledgers.find((l) => l._id === q._id) || null;
        return ledgers.find((l) => l.nameNormalized === q.nameNormalized) || null;
      },
      findOneAndUpdate: async () => ledgers[0],
      create: async (doc) => doc,
    };
    const VoucherMock = {
      countDocuments: async () => vouchers.length,
      find: async () => vouchers,
      findOne: async (q) =>
        vouchers.find(
          (v) => v.sourceFeature === q.sourceFeature && v.sourceBillId === q.sourceBillId
        ) || null,
      create: async (doc) => {
        const created = { _id: `av${vouchers.length + 1}`, ...doc };
        vouchers.push(created);
        return created;
      },
      findOneAndUpdate: async () => null,
    };

    const svc = createAccountingService(LedgerMock, VoucherMock);
    await svc.recordAutoSalesReturnVoucher({
      id: 'ret1',
      returnNumber: 'SR-0001',
      returnDate: new Date(),
      totalAmountPaise: 50000,
    });
    await svc.recordAutoPurchaseReturnVoucher({
      id: 'pr1',
      returnNumber: 'PR-0001',
      returnDate: new Date(),
      totalAmountPaise: 30000,
    });
    await svc.recordAutoExchangeVoucher({
      id: 'ex1',
      exchangeNumber: 'EX-0001',
      exchangeDate: new Date(),
      netDifferencePaise: 20000,
    });

    assert.equal(vouchers.length, 3);
    for (const v of vouchers) {
      const dr = v.entries.reduce((s, e) => s + e.debitPaise, 0);
      const cr = v.entries.reduce((s, e) => s + e.creditPaise, 0);
      assert.equal(dr, cr);
      assert.ok(dr > 0);
    }
    // Idempotent repeat does not duplicate
    await svc.recordAutoSalesReturnVoucher({
      id: 'ret1',
      returnNumber: 'SR-0001',
      returnDate: new Date(),
      totalAmountPaise: 50000,
    });
    assert.equal(vouchers.length, 3);
  });
});

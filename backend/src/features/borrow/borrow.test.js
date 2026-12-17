import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createBorrowService } from './borrow.service.js';

describe('borrow service', () => {
  it('records installment payment, reduces remaining amount, and rejects overpayment (FR-15)', async () => {
    const accountDoc = {
      _id: 'acc-1',
      accountType: 'RECEIVABLE',
      billId: 'sb-1',
      billNumber: 'SB-0010',
      billDate: new Date('2026-12-10'),
      dueDate: new Date('2026-12-25'),
      counterpartyId: 'cust-1',
      counterpartyName: 'Rakesh Nair',
      counterpartyPhone: '9893077812',
      totalAmountPaise: 50000,
      paidAmountPaise: 10000,
      remainingAmountPaise: 40000,
      status: 'Partial',
      isDeleted: false,
      save: async () => {},
    };

    const AccountModelMock = {
      findOne: async () => accountDoc,
      find: async () => [accountDoc],
    };
    const PaymentModelMock = {
      create: async ([doc]) => [{ ...doc, _id: 'pay-1', createdAt: new Date() }],
      find: async () => [],
    };
    const creditAdjustments = [];
    const customersMock = {
      adjustCreditBalance: async (customerId, deltaPaise, session) => {
        creditAdjustments.push({ customerId, deltaPaise, hasSession: Boolean(session) });
        return null;
      },
    };
    const service = createBorrowService(
      AccountModelMock,
      PaymentModelMock,
      (fn) => fn({ id: 'tx-1' }),
      customersMock
    );

    await assert.rejects(
      () => service.recordPayment('acc-1', { amountPaise: 50000, paymentMode: 'Cash' }, { id: 'u1', username: 'owner' }),
      (err) => err.code === 'INVALID_BORROW_PAYMENT'
    );

    const res = await service.recordPayment(
      'acc-1',
      { amountPaise: 40000, paymentMode: 'Cash' },
      { id: 'u1', username: 'owner' }
    );
    assert.equal(res.account.remainingAmountPaise, 0);
    assert.equal(res.account.status, 'Paid');
    // Receivable payment lowers the customer's outstanding credit balance (FR-15, FR-26).
    assert.deepEqual(creditAdjustments, [{ customerId: 'cust-1', deltaPaise: -40000, hasSession: true }]);
  });

  it('reduces supplier payable when a purchase return is recorded (FR-08, Rule 12)', async () => {
    const existing = {
      _id: 'acc-pay',
      accountType: 'PAYABLE',
      billId: 'pb-1',
      billNumber: 'PB-0001',
      billDate: new Date('2026-12-10'),
      dueDate: new Date('2026-12-25'),
      counterpartyName: 'Supplier',
      totalAmountPaise: 100000,
      paidAmountPaise: 0,
      remainingAmountPaise: 100000,
      isDeleted: false,
    };
    const AccountModelMock = {
      findOne: async () => existing,
      findOneAndUpdate: async (_query, update) => ({ ...existing, ...update.$set }),
    };
    const service = createBorrowService(
      AccountModelMock,
      { create: async () => [], find: async () => [] },
      (fn) => fn(null),
      { adjustCreditBalance: async () => null }
    );

    const result = await service.applyPurchaseReturn({
      totalAmountPaise: 20000,
      items: [
        { purchaseBillId: 'pb-1', lineTotalPaise: 12000 },
        { purchaseBillId: 'pb-1', lineTotalPaise: 8000 },
      ],
    });
    assert.equal(result.length, 1);
    assert.equal(result[0].totalAmountPaise, 80000);
    assert.equal(result[0].remainingAmountPaise, 80000);
    assert.equal(result[0].status, 'Pending');
  });
});

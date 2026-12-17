import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import jwt from 'jsonwebtoken';
import env from '../../config/env.js';
import { errorHandler } from '../../core/errorHandler.js';
import { createInventoryService } from '../inventory/inventory.service.js';
import { createSalesRouter } from './sales.routes.js';
import { createSalesService } from './sales.service.js';

function createInMemorySalesEnv() {
  let seq = 1;
  const nextId = () => String(seq++).padStart(24, '0');
  const counters = new Map();
  const items = [];
  const barcodes = [];
  const oldItems = [
    {
      _id: '000000000000000000000701',
      legacyUniqueId: 'L-1',
      itemCode: 'OLD-88',
      barcode: 'OLDBC1',
      itemName: 'Vintage Jacket',
      size: 'L',
      purchaseMrpPaise: 90000,
      saleMrpPaise: 150000,
      remainingQty: 5,
      soldQty: 0,
      returnCount: 0,
      async save() {
        return this;
      },
      toObject() {
        return { ...this };
      },
    },
    {
      _id: '000000000000000000000702',
      legacyUniqueId: 'L-2',
      itemCode: 'OLD-88',
      barcode: 'OLDBC2',
      itemName: 'Vintage Jacket',
      size: 'XL',
      purchaseMrpPaise: 95000,
      saleMrpPaise: 160000,
      remainingQty: 3,
      soldQty: 0,
      returnCount: 0,
      async save() {
        return this;
      },
      toObject() {
        return { ...this };
      },
    },
  ];
  const sales = [];

  const wrap = (arr, raw) => ({
    ...raw,
    toObject() {
      return { ...this };
    },
    async save() {
      const idx = arr.findIndex((r) => String(r._id) === String(this._id));
      if (idx >= 0) arr[idx] = { ...this };
      return this;
    },
  });

  const CounterModel = {
    async findOneAndUpdate({ _id }, { $inc }) {
      const prev = counters.get(_id) || { _id, seq: 0 };
      const next = { ...prev, seq: prev.seq + ($inc?.seq || 0) };
      counters.set(_id, next);
      return next;
    },
  };

  const ItemModel = {
    async findOne(q) {
      const f = items.find(
        (i) =>
          i.nameNormalized === q.nameNormalized &&
          i.size === q.size &&
          String(i.departmentId) === String(q.departmentId)
      );
      return f ? wrap(items, f) : null;
    },
    async create(docs) {
      const arr = Array.isArray(docs) ? docs : [docs];
      const created = arr.map((d) => {
        const doc = { _id: nextId(), ...d };
        items.push(doc);
        return wrap(items, doc);
      });
      return Array.isArray(docs) ? created : created[0];
    },
    async findByIdAndUpdate(id, { $inc }) {
      const f = items.find((i) => String(i._id) === String(id));
      if (f && $inc) {
        for (const [k, v] of Object.entries($inc)) f[k] = (f[k] || 0) + v;
      }
      return f ? wrap(items, f) : null;
    },
    async countDocuments() {
      return 0;
    },
  };

  const UnitBarcodeModel = {
    async insertMany(docs) {
      return docs.map((d) => {
        const doc = { _id: nextId(), ...d };
        barcodes.push(doc);
        return wrap(barcodes, doc);
      });
    },
    async findById(id) {
      const f = barcodes.find((b) => String(b._id) === String(id));
      return f ? wrap(barcodes, f) : null;
    },
    async findOne({ barcode }) {
      const f = barcodes.find((b) => b.barcode === barcode);
      return f ? wrap(barcodes, f) : null;
    },
    find() {
      return { limit: () => Promise.resolve([]) };
    },
    async updateMany(q, { $set }) {
      const ids = (q._id?.$in || []).map(String);
      for (const b of barcodes) {
        if (ids.includes(String(b._id))) Object.assign(b, $set);
      }
    },
    async countDocuments() {
      return 0;
    },
  };

  const OldDataModel = {
    async findById(id) {
      return oldItems.find((o) => String(o._id) === String(id)) || null;
    },
    async findOne({ barcode }) {
      return oldItems.find((o) => o.barcode === barcode) || null;
    },
    find(q = {}) {
      const filtered = oldItems.filter((o) => {
        if (q.itemCode instanceof RegExp && !q.itemCode.test(o.itemCode)) return false;
        if (q.itemName instanceof RegExp && !q.itemName.test(o.itemName)) return false;
        if (q.remainingQty?.$gt !== undefined && !(o.remainingQty > q.remainingQty.$gt)) return false;
        return true;
      });
      return { limit: () => Promise.resolve(filtered) };
    },
  };

  const SaleModel = {
    async create(docs) {
      const arr = Array.isArray(docs) ? docs : [docs];
      const created = arr.map((d) => {
        const doc = { _id: nextId(), isDeleted: false, ...d, createdAt: new Date() };
        sales.push(doc);
        return wrap(sales, doc);
      });
      return Array.isArray(docs) ? created : created[0];
    },
    async findOne(q = {}) {
      const f = sales.find((s) => {
        if (q.billNumber && s.billNumber !== q.billNumber) return false;
        if (q._id && String(s._id) !== String(q._id)) return false;
        if (q.isDeleted !== undefined && s.isDeleted !== q.isDeleted) return false;
        return true;
      });
      return f ? wrap(sales, f) : null;
    },
    find(q = {}) {
      const filtered = sales.filter((s) => q.isDeleted === undefined || s.isDeleted === q.isDeleted);
      const chain = {
        sort() {
          return chain;
        },
        skip(n) {
          chain._skip = n;
          return chain;
        },
        limit(n) {
          const st = chain._skip || 0;
          return Promise.resolve(filtered.slice(st, st + n).map((s) => wrap(sales, s)));
        },
      };
      return chain;
    },
    async countDocuments() {
      return sales.length;
    },
  };

  const customersSvc = {
    creditDelta: 0,
    async findOrCreateForTransaction({ name, phone }) {
      if (!name && !phone) return null;
      return { id: '000000000000000000000501', name: name || 'Walk-in', phone: phone || '' };
    },
    async adjustCreditBalance(_id, delta) {
      this.creditDelta += delta;
    },
  };

  return {
    invSvc: createInventoryService(ItemModel, UnitBarcodeModel, CounterModel, OldDataModel),
    SaleModel,
    customersSvc,
    barcodes,
    oldItems,
  };
}

function signStaffToken(permissions) {
  return jwt.sign(
    { sub: '000000000000000000000001', username: 'staff1', role: 'User', permissions },
    env.jwtSecret
  );
}

test('POS sales support mixed NEW+OLD_DATA stock, disambiguation, discount caps, auto-Cash, and Edit (FR-09..FR-12)', async () => {
  const envStore = createInMemorySalesEnv();
  const units = await envStore.invSvc.recordPurchaseIntake({
    purchaseBillId: '000000000000000000000099',
    lineItems: [
      {
        itemName: 'Linen Shirt',
        size: 'M',
        departmentId: '000000000000000000000010',
        departmentName: 'Shirts',
        quantity: 2,
        effectiveBuyRatePaise: 50000,
        intendedSellPricePaise: 100000,
      },
    ],
  });

  // Old Data itemCode disambiguation check
  const lookup = await envStore.invSvc.lookupPosItems('OLD-88');
  assert.equal(lookup.mode, 'disambiguate');
  assert.equal(lookup.matches.length, 2);

  const salesSvc = createSalesService(
    envStore.SaleModel,
    envStore.invSvc,
    envStore.customersSvc,
    (w) => w(null)
  );

  const app = express();
  app.use(express.json());
  app.use('/api/sales', createSalesRouter(salesSvc));
  app.use(errorHandler);

  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });

  try {
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;
    const staffToken = signStaffToken({
      canViewCostPrice: false,
      maxDiscountPct: 10,
      canEditSaleBills: true,
    });
    const restrictedToken = signStaffToken({
      canViewCostPrice: false,
      maxDiscountPct: 10,
      canEditSaleBills: false,
    });

    // Staff exceeding 10% discount limit is blocked (FR-29)
    const overDiscRes = await fetch(`${baseUrl}/api/sales`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${staffToken}` },
      body: JSON.stringify({
        billDate: '2026-12-15',
        paymentMode: 'Cash',
        discountAmountPaise: 50000, // 50%
        items: [
          {
            stockSource: 'NEW',
            unitBarcodeId: units[0].id,
            barcode: units[0].barcode,
            itemName: 'Linen Shirt',
            mrpPaise: 100000,
            quantity: 1,
          },
        ],
      }),
    });
    assert.equal(overDiscRes.status, 403);

    // Mixed NEW (100000) + OLD_DATA (150000) = 250000, Partial with full upfront => auto-Cash (Rule 4)
    const okRes = await fetch(`${baseUrl}/api/sales`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${staffToken}` },
      body: JSON.stringify({
        billDate: '2026-12-15',
        customerName: 'Rajesh',
        customerPhone: '9876543210',
        paymentMode: 'Partial',
        upfrontPaidPaise: 250000,
        items: [
          {
            stockSource: 'NEW',
            unitBarcodeId: units[0].id,
            barcode: units[0].barcode,
            itemName: 'Linen Shirt',
            costPricePaise: 50000,
            mrpPaise: 100000,
            quantity: 1,
          },
          {
            stockSource: 'OLD_DATA',
            oldDataItemId: envStore.oldItems[0]._id,
            barcode: 'OLDBC1',
            itemName: 'Vintage Jacket',
            costPricePaise: 90000,
            mrpPaise: 150000,
            quantity: 1,
          },
        ],
      }),
    });
    assert.equal(okRes.status, 201);
    const created = await okRes.json();
    assert.equal(created.data.convertedToCash, true);
    assert.equal(created.data.bill.paymentMode, 'Cash');
    // Cost price hidden when Staff lacks canViewCostPrice (FR-29)
    assert.equal(created.data.bill.items[0].costPricePaise, undefined);
    assert.equal(envStore.barcodes[0].status, 'SOLD');
    assert.equal(envStore.oldItems[0].remainingQty, 4);

    // Edit blocked for Staff without canEditSaleBills
    const noEditRes = await fetch(`${baseUrl}/api/sales/${created.data.bill.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${restrictedToken}` },
      body: JSON.stringify({ customerName: 'Blocked' }),
    });
    assert.equal(noEditRes.status, 403);

    // Edit allowed for Staff with canEditSaleBills
    const editRes = await fetch(`${baseUrl}/api/sales/${created.data.bill.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${staffToken}` },
      body: JSON.stringify({ discountAmountPaise: 10000 }),
    });
    assert.equal(editRes.status, 200);
    assert.equal((await editRes.json()).data.netPayablePaise, 240000);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

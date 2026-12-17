import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import jwt from 'jsonwebtoken';
import env from '../../config/env.js';
import { errorHandler } from '../../core/errorHandler.js';
import { createInventoryService } from '../inventory/inventory.service.js';
import { createReturnsRouter } from './returns.routes.js';
import { createReturnsService } from './returns.service.js';

function createInMemoryReturnsStore() {
  let seq = 1;
  const nextId = () => String(seq++).padStart(24, '0');
  const counters = new Map();
  const items = [];
  const barcodes = [];
  const returnBills = [];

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
    find(q) {
      const filtered = barcodes.filter((b) =>
        !q._id?.$in || q._id.$in.map(String).includes(String(b._id))
      );
      return Promise.resolve(filtered.map((b) => wrap(barcodes, b)));
    },
    async updateMany(q, { $set }) {
      for (const b of barcodes) {
        if (!q._id?.$in || q._id.$in.map(String).includes(String(b._id))) {
          Object.assign(b, $set);
        }
      }
    },
    async countDocuments() {
      return 0;
    },
  };

  const ReturnModel = {
    async create(docs) {
      const arr = Array.isArray(docs) ? docs : [docs];
      const created = arr.map((d) => {
        const doc = { _id: nextId(), ...d, createdAt: new Date() };
        returnBills.push(doc);
        return wrap(returnBills, doc);
      });
      return Array.isArray(docs) ? created : created[0];
    },
    find(q = {}) {
      const filtered = returnBills.filter((r) => !q.returnType || r.returnType === q.returnType);
      const chain = {
        sort() {
          return chain;
        },
        skip(n) {
          chain._skip = n;
          return chain;
        },
        limit(n) {
          const s = chain._skip || 0;
          return Promise.resolve(filtered.slice(s, s + n).map((r) => wrap(returnBills, r)));
        },
      };
      return chain;
    },
    async countDocuments(q = {}) {
      return returnBills.filter((r) => !q.returnType || r.returnType === q.returnType).length;
    },
  };

  return { ItemModel, UnitBarcodeModel, CounterModel, ReturnModel, items, barcodes };
}

test('purchase return deducts stock for unsold barcodes and lists return bills (FR-08)', async () => {
  const store = createInMemoryReturnsStore();
  const invSvc = createInventoryService(store.ItemModel, store.UnitBarcodeModel, store.CounterModel);
  const partiesSvc = {
    async getPartyById(id) {
      return { id, name: 'Apex Textiles' };
    },
  };
  const returnsSvc = createReturnsService(
    store.ReturnModel,
    invSvc,
    partiesSvc,
    null,
    (w) => w(null)
  );

  const generated = await invSvc.recordPurchaseIntake({
    purchaseBillId: '000000000000000000000099',
    lineItems: [
      {
        itemName: 'Denim Jeans',
        size: '32',
        departmentId: '000000000000000000000010',
        departmentName: 'Denim',
        quantity: 2,
        effectiveBuyRatePaise: 75000,
        intendedSellPricePaise: 149900,
      },
    ],
  });

  const app = express();
  app.use(express.json());
  app.use('/api/returns', createReturnsRouter(returnsSvc));
  app.use(errorHandler);

  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });

  try {
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;
    const token = jwt.sign(
      { sub: '000000000000000000000001', username: 'staff1', role: 'User' },
      env.jwtSecret
    );

    const res = await fetch(`${baseUrl}/api/returns/purchases`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        partyId: '000000000000000000000011',
        returnDate: '2026-12-15',
        reason: 'Fabric defect',
        barcodes: [generated[0].barcode],
      }),
    });
    assert.equal(res.status, 201);
    const created = await res.json();
    assert.equal(created.data.returnNumber, 'PR-0001');
    assert.equal(created.data.totalAmountPaise, 75000);
    assert.equal(store.items[0].remainingQty, 1);

    // Same barcode cannot be returned twice
    const dupRes = await fetch(`${baseUrl}/api/returns/purchases`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        partyId: '000000000000000000000011',
        returnDate: '2026-12-15',
        reason: 'Duplicate attempt',
        barcodes: [generated[0].barcode],
      }),
    });
    assert.equal(dupRes.status, 409);

    const listRes = await (
      await fetch(`${baseUrl}/api/returns/purchases`, {
        headers: { Authorization: `Bearer ${token}` },
      })
    ).json();
    assert.equal(listRes.data.items.length, 1);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('sales return via bill lookup and sold barcode restores stock and enforces return qty limit (FR-14)', async () => {
  const store = createInMemoryReturnsStore();
  const invSvc = createInventoryService(store.ItemModel, store.UnitBarcodeModel, store.CounterModel);
  const units = await invSvc.recordPurchaseIntake({
    purchaseBillId: '000000000000000000000099',
    lineItems: [
      {
        itemName: 'Polo Tee',
        size: 'L',
        departmentId: '000000000000000000000010',
        departmentName: 'Tees',
        quantity: 2,
        effectiveBuyRatePaise: 40000,
        intendedSellPricePaise: 89900,
      },
    ],
  });

  const saleBillId = '000000000000000000000555';
  await invSvc.markStockSold({
    items: [
      { stockSource: 'NEW', unitBarcodeId: units[0].id, barcode: units[0].barcode },
      { stockSource: 'NEW', unitBarcodeId: units[1].id, barcode: units[1].barcode },
    ],
    saleBillId,
  });
  assert.equal(store.items[0].remainingQty, 0);

  let returnedQty = 0;
  const mockSalesSvc = {
    async getSaleById(id) {
      return {
        id,
        customerId: null,
        items: [
          { unitBarcodeId: units[0].id, quantity: 1, returnedQty },
        ],
      };
    },
    async recordReturnedQuantities({ saleBillId: sbId, returnLines }) {
      const line = returnLines[0];
      if (returnedQty + line.quantity > 1) {
        const err = new Error('Cannot return more than 0 unit(s)');
        err.statusCode = 409;
        err.code = 'RETURN_QTY_EXCEEDED';
        err.isOperational = true;
        throw err;
      }
      returnedQty += line.quantity;
      return {
        bill: { id: sbId, customerId: null },
        restoredItems: [
          {
            stockSource: 'NEW',
            unitBarcodeId: units[0].id,
            barcode: units[0].barcode,
            itemName: 'Polo Tee',
            size: 'L',
            quantity: 1,
            unitAmountPaise: 89900,
            lineTotalPaise: 89900,
          },
        ],
      };
    },
  };

  const returnsSvc = createReturnsService(
    store.ReturnModel,
    invSvc,
    null,
    mockSalesSvc,
    (w) => w(null)
  );

  const app = express();
  app.use(express.json());
  app.use('/api/returns', createReturnsRouter(returnsSvc));
  app.use(errorHandler);

  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });

  try {
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;
    const token = jwt.sign(
      { sub: '000000000000000000000001', username: 'staff1', role: 'User' },
      env.jwtSecret
    );

    const okRes = await fetch(`${baseUrl}/api/returns/sales`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        returnDate: '2026-12-15',
        reason: 'Wrong size',
        saleBillId,
        items: [{ itemIndex: 0, quantity: 1 }],
      }),
    });
    assert.equal(okRes.status, 201);
    const created = await okRes.json();
    assert.equal(created.data.returnNumber, 'SR-0001');
    assert.equal(store.barcodes[0].status, 'AVAILABLE');
    assert.equal(store.items[0].remainingQty, 1);

    // Exceeding sold minus already returned is blocked (Rule 10)
    const overRes = await fetch(`${baseUrl}/api/returns/sales`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        returnDate: '2026-12-15',
        reason: 'Repeat return',
        saleBillId,
        items: [{ itemIndex: 0, quantity: 1 }],
      }),
    });
    assert.equal(overRes.status, 409);

    // Second sold barcode returned via barcode scan mode
    const bcRes = await fetch(`${baseUrl}/api/returns/sales`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        returnDate: '2026-12-15',
        reason: 'Customer changed mind',
        barcodes: [units[1].barcode],
      }),
    });
    assert.equal(bcRes.status, 201);
    assert.equal(store.barcodes[1].status, 'AVAILABLE');
    assert.equal(store.items[0].remainingQty, 2);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

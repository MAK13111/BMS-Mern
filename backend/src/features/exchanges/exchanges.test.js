import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import jwt from 'jsonwebtoken';
import env from '../../config/env.js';
import { errorHandler } from '../../core/errorHandler.js';
import { createInventoryService } from '../inventory/inventory.service.js';
import { createExchangesRouter } from './exchanges.routes.js';
import { createExchangesService } from './exchanges.service.js';

function createInMemoryExchangeStore() {
  let seq = 1;
  const nextId = () => String(seq++).padStart(24, '0');
  const counters = new Map();
  const items = [];
  const barcodes = [];
  const exchanges = [];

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

  const ExchangeModel = {
    async create(docs) {
      const arr = Array.isArray(docs) ? docs : [docs];
      const created = arr.map((d) => {
        const doc = { _id: nextId(), ...d, createdAt: new Date() };
        exchanges.push(doc);
        return wrap(exchanges, doc);
      });
      return Array.isArray(docs) ? created : created[0];
    },
    find() {
      const chain = {
        sort() {
          return chain;
        },
        skip() {
          return chain;
        },
        limit() {
          return Promise.resolve(exchanges.map((e) => wrap(exchanges, e)));
        },
      };
      return chain;
    },
    async countDocuments() {
      return exchanges.length;
    },
  };

  const customersSvc = {
    async findOrCreateForTransaction() {
      return null;
    },
  };

  return {
    invSvc: createInventoryService(ItemModel, UnitBarcodeModel, CounterModel),
    ExchangeModel,
    customersSvc,
    barcodes,
  };
}

test('exchange restores returned sold unit, marks new unit sold, and computes net difference (FR-13)', async () => {
  const store = createInMemoryExchangeStore();
  const units = await store.invSvc.recordPurchaseIntake({
    purchaseBillId: '000000000000000000000099',
    lineItems: [
      {
        itemName: 'Shirt',
        size: 'M',
        departmentId: '000000000000000000000010',
        departmentName: 'Shirts',
        quantity: 2,
        effectiveBuyRatePaise: 50000,
        intendedSellPricePaise: 100000,
      },
    ],
  });

  // Mark unit 0 as SOLD before exchange
  await store.invSvc.markStockSold({
    items: [{ stockSource: 'NEW', unitBarcodeId: units[0].id, barcode: units[0].barcode }],
    saleBillId: '000000000000000000000088',
  });

  const exchangesSvc = createExchangesService(
    store.ExchangeModel,
    store.invSvc,
    store.customersSvc,
    (w) => w(null)
  );

  const app = express();
  app.use(express.json());
  app.use('/api/exchanges', createExchangesRouter(exchangesSvc));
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

    const res = await fetch(`${baseUrl}/api/exchanges`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        exchangeDate: '2026-12-15',
        returnedBarcodes: [units[0].barcode],
        newItems: [
          {
            stockSource: 'NEW',
            unitBarcodeId: units[1].id,
            barcode: units[1].barcode,
            itemName: 'Shirt',
            size: 'L',
            mrpPaise: 120000,
            quantity: 1,
          },
        ],
        discountPaise: 5000,
        note: 'Size exchange',
      }),
    });

    assert.equal(res.status, 201);
    const body = await res.json();
    assert.equal(body.data.exchangeNumber, 'EX-0001');
    // 120000 - 5000 - 100000 = 15000 customer pays
    assert.equal(body.data.netDifferencePaise, 15000);
    assert.equal(store.barcodes[0].status, 'AVAILABLE');
    assert.equal(store.barcodes[1].status, 'SOLD');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

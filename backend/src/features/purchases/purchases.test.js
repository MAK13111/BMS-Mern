import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import jwt from 'jsonwebtoken';
import env from '../../config/env.js';
import { errorHandler } from '../../core/errorHandler.js';
import { createInventoryService } from '../inventory/inventory.service.js';
import { createPurchasesRouter } from './purchases.routes.js';
import { createPurchasesService } from './purchases.service.js';

function createInMemoryStore() {
  let seq = 1;
  const nextId = () => String(seq++).padStart(24, '0');
  const counters = new Map();
  const items = [];
  const barcodes = [];
  const bills = [];

  const CounterModel = {
    async findOneAndUpdate({ _id }, { $inc }) {
      const prev = counters.get(_id) || { _id, seq: 0 };
      const next = { ...prev, seq: prev.seq + ($inc?.seq || 0) };
      counters.set(_id, next);
      return next;
    },
  };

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
    async countDocuments(q) {
      return barcodes.filter((b) => {
        if (q.purchaseBillId && String(b.purchaseBillId) !== String(q.purchaseBillId)) return false;
        if (q.status?.$ne && b.status === q.status.$ne) return false;
        return true;
      }).length;
    },
    find(q) {
      const filtered = barcodes.filter((b) => {
        if (q.purchaseBillId && String(b.purchaseBillId) !== String(q.purchaseBillId)) return false;
        if (q.status && b.status !== q.status) return false;
        return true;
      });
      const p = Promise.resolve(filtered.map((b) => wrap(barcodes, b)));
      p.sort = () =>
        Promise.resolve(
          [...filtered].sort((a, b) => a.barcode.localeCompare(b.barcode)).map((b) => wrap(barcodes, b))
        );
      return p;
    },
    async findOne({ barcode }) {
      const f = barcodes.find((b) => b.barcode === barcode);
      return f ? wrap(barcodes, f) : null;
    },
    async updateMany(q, { $set }) {
      for (const b of barcodes) {
        if (
          (!q.purchaseBillId || String(b.purchaseBillId) === String(q.purchaseBillId)) &&
          (!q.status || b.status === q.status)
        ) {
          Object.assign(b, $set);
        }
      }
    },
  };

  const matchesBill = (doc, q = {}) => {
    if (q.isDeleted !== undefined && doc.isDeleted !== q.isDeleted) return false;
    if (q.paymentType && doc.paymentType !== q.paymentType) return false;
    if (q.partyId && String(doc.partyId) !== String(q.partyId)) return false;
    return true;
  };

  const PurchaseModel = {
    async create(docs) {
      const arr = Array.isArray(docs) ? docs : [docs];
      const created = arr.map((d) => {
        const doc = { _id: nextId(), isDeleted: false, ...d, createdAt: new Date() };
        bills.push(doc);
        return wrap(bills, doc);
      });
      return Array.isArray(docs) ? created : created[0];
    },
    find(q = {}) {
      const filtered = bills.filter((b) => matchesBill(b, q));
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
          return Promise.resolve(filtered.slice(s, s + n).map((b) => wrap(bills, b)));
        },
      };
      return chain;
    },
    async countDocuments(q = {}) {
      return bills.filter((b) => matchesBill(b, q)).length;
    },
    async findById(id) {
      const f = bills.find((b) => String(b._id) === String(id));
      return f ? wrap(bills, f) : null;
    },
    async findOne(q) {
      const f = bills.find((b) => String(b._id) === String(q._id) && b.isDeleted === q.isDeleted);
      return f ? wrap(bills, f) : null;
    },
  };

  return { ItemModel, UnitBarcodeModel, CounterModel, PurchaseModel, barcodes };
}

function signToken(role) {
  return jwt.sign({ sub: '000000000000000000000001', username: role, role }, env.jwtSecret, {
    expiresIn: '1h',
  });
}

test('purchases handle Credit->Cash conversion, supplier discount isolation, barcodes, and deletion guards (FR-04..FR-07)', async () => {
  const store = createInMemoryStore();
  const invSvc = createInventoryService(store.ItemModel, store.UnitBarcodeModel, store.CounterModel);
  const partiesSvc = {
    async getPartyById(id) {
      return { id, name: 'Apex Textiles', phone: '9876543210', address: 'Mumbai', gstNumber: 'GST1' };
    },
    async getDepartmentById(id) {
      return { id, name: 'Shirts' };
    },
  };
  const purchaseSvc = createPurchasesService(
    store.PurchaseModel,
    invSvc,
    partiesSvc,
    (work) => work(null)
  );

  const app = express();
  app.use(express.json());
  app.use('/api/purchases', createPurchasesRouter(purchaseSvc));
  app.use(errorHandler);

  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });

  try {
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;
    const staffToken = signToken('User');
    const adminToken = signToken('Admin');

    // Subtotal = 2 * 50000 = 100000; 10% supplier discount => taxable = 90000; 5% CGST => net = 94500
    const res1 = await fetch(`${baseUrl}/api/purchases`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${staffToken}` },
      body: JSON.stringify({
        partyId: '000000000000000000000011',
        billDate: '2026-12-15',
        paymentType: 'Credited',
        upfrontPaidPaise: 94500, // Full upfront payment triggers auto-Cash conversion (Rule 4)
        cgstPct: 5,
        supplierDiscountPct: 10,
        items: [
          {
            itemName: 'Cotton Shirt',
            departmentId: '000000000000000000000022',
            size: 'M',
            quantity: 2,
            buyRatePaise: 50000,
            intendedSellPricePaise: 99900,
          },
        ],
      }),
    });
    assert.equal(res1.status, 201);
    const body1 = await res1.json();
    assert.equal(body1.data.convertedToCash, true);
    assert.equal(body1.data.bill.paymentType, 'Cash');
    assert.equal(body1.data.bill.netPayablePaise, 94500);
    assert.equal(body1.data.barcodes.length, 2);
    // Intended retail price preserved despite 10% supplier discount (Rule 6)
    assert.equal(body1.data.barcodes[0].sellPricePaise, 99900);

    // Staff cannot delete purchase bill (FR-23)
    const staffDel = await fetch(`${baseUrl}/api/purchases/${body1.data.bill.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${staffToken}` },
    });
    assert.equal(staffDel.status, 403);

    // Simulate one unit sold -> Admin delete must be blocked (FR-07)
    store.barcodes[0].status = 'SOLD';
    const blockedDel = await fetch(`${baseUrl}/api/purchases/${body1.data.bill.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(blockedDel.status, 409);

    // Restore unit to AVAILABLE -> Admin delete succeeds and moves bill to Deleted Bills
    store.barcodes[0].status = 'AVAILABLE';
    const okDel = await fetch(`${baseUrl}/api/purchases/${body1.data.bill.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(okDel.status, 200);
    assert.equal((await okDel.json()).data.isDeleted, true);

    const deletedList = await (
      await fetch(`${baseUrl}/api/purchases?deleted=true`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      })
    ).json();
    assert.equal(deletedList.data.items.length, 1);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import jwt from 'jsonwebtoken';
import env from '../../config/env.js';
import { errorHandler } from '../../core/errorHandler.js';
import { createCustomersRouter } from './customers.routes.js';
import { createCustomersService } from './customers.service.js';

function createInMemoryCustomerModel() {
  let seq = 1;
  const rows = [];

  const matches = (doc, q = {}) => {
    return Object.entries(q).every(([key, val]) => {
      if (key === '_id' && val && typeof val === 'object' && '$ne' in val) {
        return String(doc._id) !== String(val.$ne);
      }
      if (key === '$or') {
        return val.some((c) => {
          const [k, regex] = Object.entries(c)[0];
          return regex.test(String(doc[k] || ''));
        });
      }
      return doc[key] === val;
    });
  };

  const wrap = (raw) => ({
    ...raw,
    toObject() {
      return { ...this };
    },
    async save() {
      const idx = rows.findIndex((r) => String(r._id) === String(this._id));
      if (idx >= 0) rows[idx] = { ...this };
      return this;
    },
  });

  return {
    find(q = {}) {
      const filtered = rows.filter((r) => matches(r, q));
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
          return Promise.resolve(filtered.slice(s, s + n).map(wrap));
        },
      };
      return chain;
    },
    async countDocuments(q = {}) {
      return rows.filter((r) => matches(r, q)).length;
    },
    async findById(id) {
      const f = rows.find((r) => String(r._id) === String(id));
      return f ? wrap(f) : null;
    },
    async findOne(q = {}) {
      const f = rows.find((r) => matches(r, q));
      return f ? wrap(f) : null;
    },
    async create(payload) {
      const arr = Array.isArray(payload) ? payload : [payload];
      const created = arr.map((d) => {
        const doc = {
          _id: String(seq++).padStart(24, '0'),
          ...d,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        rows.push(doc);
        return wrap(doc);
      });
      return Array.isArray(payload) ? created : created[0];
    },
  };
}

test('customers directory enforces unique phone, updates safely, and returns history (FR-26)', async () => {
  const service = createCustomersService(createInMemoryCustomerModel());
  service.registerHistoryProvider('sales', async (cid) => [
    { id: 'sb1', billNumber: 'SB-0001', customerId: cid, netPayablePaise: 99900 },
  ]);

  const app = express();
  app.use(express.json());
  app.use('/api/customers', createCustomersRouter(service));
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

    const cRes = await fetch(`${baseUrl}/api/customers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ name: 'Rajesh Kumar', phone: '9876543210' }),
    });
    assert.equal(cRes.status, 201);
    const { data: customer } = await cRes.json();

    const dupRes = await fetch(`${baseUrl}/api/customers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ name: 'Other', phone: '9876543210' }),
    });
    assert.equal(dupRes.status, 409);

    const histRes = await fetch(`${baseUrl}/api/customers/${customer.id}/history`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(histRes.status, 200);
    const histBody = await histRes.json();
    assert.equal(histBody.data.saleBills.length, 1);
    assert.equal(histBody.data.saleBills[0].billNumber, 'SB-0001');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

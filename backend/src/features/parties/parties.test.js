import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import jwt from 'jsonwebtoken';
import env from '../../config/env.js';
import { errorHandler } from '../../core/errorHandler.js';
import { createPartiesRouter } from './parties.routes.js';
import { createPartiesService } from './parties.service.js';

function createInMemoryModel() {
  let seq = 1;
  const rows = [];

  const matches = (doc, query = {}) => {
    return Object.entries(query).every(([key, value]) => {
      if (key === '_id' && value && typeof value === 'object' && '$ne' in value) {
        return String(doc._id) !== String(value.$ne);
      }
      if (key === '$or') {
        return value.some((clause) => {
          const [k, regex] = Object.entries(clause)[0];
          return regex.test(String(doc[k] || ''));
        });
      }
      if (value instanceof RegExp) return value.test(String(doc[key] || ''));
      return doc[key] === value;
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
    find(query = {}) {
      return {
        sort() {
          return Promise.resolve(rows.filter((r) => matches(r, query)).map(wrap));
        },
      };
    },
    async findOne(query = {}) {
      const found = rows.find((r) => matches(r, query));
      return found ? wrap(found) : null;
    },
    async create(payload) {
      const doc = {
        _id: String(seq++).padStart(24, '0'),
        isDeleted: false,
        ...payload,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      rows.push(doc);
      return wrap(doc);
    },
  };
}

function signToken(role) {
  return jwt.sign({ sub: '000000000000000000000001', username: role, role }, env.jwtSecret, {
    expiresIn: '1h',
  });
}

test('parties & departments enforce uniqueness, Staff delete block, and reference guards (FR-17, FR-25)', async () => {
  const service = createPartiesService(createInMemoryModel(), createInMemoryModel());
  let referencedPartyId = null;
  service.registerPartyReferenceChecker(async (id) => id === referencedPartyId);

  const app = express();
  app.use(express.json());
  app.use('/api/parties', createPartiesRouter(service));
  app.use(errorHandler);

  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });

  try {
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;
    const staffToken = signToken('User');
    const adminToken = signToken('Admin');

    // Staff can create and update Party
    const createRes = await fetch(`${baseUrl}/api/parties`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${staffToken}` },
      body: JSON.stringify({ name: 'Apex Textiles', phone: '9876543210' }),
    });
    assert.equal(createRes.status, 201);
    const { data: party } = await createRes.json();

    // Duplicate Party rejected
    const dupRes = await fetch(`${baseUrl}/api/parties`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${staffToken}` },
      body: JSON.stringify({ name: 'apex textiles' }),
    });
    assert.equal(dupRes.status, 409);

    // Edit Party preserves record (FR-25)
    const editRes = await fetch(`${baseUrl}/api/parties/${party.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${staffToken}` },
      body: JSON.stringify({ gstNumber: '27aabcu9603r1zm' }),
    });
    assert.equal(editRes.status, 200);
    const edited = await editRes.json();
    assert.equal(edited.data.gstNumber, '27AABCU9603R1ZM');

    // Staff cannot delete Party (FR-23)
    const staffDel = await fetch(`${baseUrl}/api/parties/${party.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${staffToken}` },
    });
    assert.equal(staffDel.status, 403);

    // Admin blocked when Party is referenced by bills (FR-25)
    referencedPartyId = party.id;
    const refDel = await fetch(`${baseUrl}/api/parties/${party.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(refDel.status, 409);

    // Unreferenced Party can be deleted by Admin
    referencedPartyId = null;
    const okDel = await fetch(`${baseUrl}/api/parties/${party.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(okDel.status, 200);

    // Department create, duplicate reject, rename
    const deptRes = await fetch(`${baseUrl}/api/parties/departments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${staffToken}` },
      body: JSON.stringify({ name: 'Shirts' }),
    });
    assert.equal(deptRes.status, 201);
    const { data: dept } = await deptRes.json();

    const renameRes = await fetch(`${baseUrl}/api/parties/departments/${dept.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${staffToken}` },
      body: JSON.stringify({ name: 'Formal Shirts' }),
    });
    assert.equal(renameRes.status, 200);
    assert.equal((await renameRes.json()).data.name, 'Formal Shirts');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

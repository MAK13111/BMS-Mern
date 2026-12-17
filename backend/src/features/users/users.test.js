import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import jwt from 'jsonwebtoken';
import env from '../../config/env.js';
import { errorHandler } from '../../core/errorHandler.js';
import { createUsersRouter } from './users.routes.js';
import { createUsersService } from './users.service.js';

function createInMemoryUserModel() {
  let seq = 1;
  const rows = [];

  const matches = (doc, query = {}) => {
    return Object.entries(query).every(([key, value]) => {
      if (key === '_id' && value && typeof value === 'object' && '$ne' in value) {
        return String(doc._id) !== String(value.$ne);
      }
      return doc[key] === value;
    });
  };

  const wrapDoc = (raw) => ({
    ...raw,
    toObject() {
      return { ...this };
    },
    async save() {
      const idx = rows.findIndex((r) => String(r._id) === String(this._id));
      if (idx >= 0) {
        rows[idx] = { ...this };
      }
      return this;
    },
  });

  return {
    async countDocuments(query = {}) {
      return rows.filter((r) => matches(r, query)).length;
    },
    async findById(id) {
      const found = rows.find((r) => String(r._id) === String(id));
      return found ? wrapDoc(found) : null;
    },
    findOne(query) {
      const exec = async () => {
        const found = rows.find((r) => matches(r, query));
        return found ? wrapDoc(found) : null;
      };
      const promise = exec();
      promise.select = () => promise;
      return promise;
    },
    find(query = {}) {
      return {
        sort() {
          return Promise.resolve(rows.filter((r) => matches(r, query)).map(wrapDoc));
        },
      };
    },
    async create(payload) {
      const id = String(seq++).padStart(24, '0');
      const doc = {
        _id: id,
        ...payload,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      rows.push(doc);
      return wrapDoc(doc);
    },
    async findByIdAndUpdate(id, update) {
      const found = rows.find((r) => String(r._id) === String(id));
      if (found && update.$set) Object.assign(found, update.$set);
      return found ? wrapDoc(found) : null;
    },
    async deleteOne({ _id }) {
      const idx = rows.findIndex((r) => String(r._id) === String(_id));
      if (idx >= 0) rows.splice(idx, 1);
      return { deletedCount: idx >= 0 ? 1 : 0 };
    },
  };
}

async function withUsersApp(fn) {
  const model = createInMemoryUserModel();
  const service = createUsersService(model);
  const app = express();
  app.use(express.json());
  app.use('/api/users', createUsersRouter(service));
  app.use(errorHandler);

  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  try {
    const { port } = server.address();
    await fn({ baseUrl: `http://127.0.0.1:${port}`, service });
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

function signTestToken(user) {
  return jwt.sign(
    { sub: user.id, username: user.username, role: user.role },
    env.jwtSecret || 'test-secret',
    { expiresIn: '1h' }
  );
}

test('users routes reject Staff (User) with 403 Forbidden (FR-23)', async () => {
  await withUsersApp(async ({ baseUrl, service }) => {
    const admin = await service.createInitialAdmin({ username: 'owner', password: 'password123' });
    const staff = await service.createUser(
      { username: 'cashier1', password: 'password123', role: 'User' },
      admin
    );
    const staffToken = signTestToken(staff);

    const res = await fetch(`${baseUrl}/api/users`, {
      headers: { Authorization: `Bearer ${staffToken}` },
    });
    assert.equal(res.status, 403);
    const body = await res.json();
    assert.equal(body.code, 'FORBIDDEN');
  });
});

test('Admin can create, reset password, update permissions, and enforce lockout rules (FR-03, FR-29)', async () => {
  await withUsersApp(async ({ baseUrl, service }) => {
    const admin = await service.createInitialAdmin({ username: 'owner', password: 'password123' });
    const adminToken = signTestToken(admin);

    // Duplicate username rejected
    const dupRes = await fetch(`${baseUrl}/api/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ username: 'OWNER', password: 'password123', role: 'User' }),
    });
    assert.equal(dupRes.status, 409);

    // Short password rejected by Zod validation
    const badPwdRes = await fetch(`${baseUrl}/api/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ username: 'staff1', password: '123', role: 'User' }),
    });
    assert.equal(badPwdRes.status, 400);

    // Create valid Staff user
    const createRes = await fetch(`${baseUrl}/api/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ username: 'staff1', password: 'password123', role: 'User' }),
    });
    assert.equal(createRes.status, 201);
    const { data: staff } = await createRes.json();
    assert.equal(staff.permissions.canViewCostPrice, false);
    assert.equal(staff.permissions.maxDiscountPct, 10);

    // Update granular Staff permissions
    const permRes = await fetch(`${baseUrl}/api/users/${staff.id}/permissions`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ canViewCostPrice: true, maxDiscountPct: 20 }),
    });
    assert.equal(permRes.status, 200);
    const permBody = await permRes.json();
    assert.equal(permBody.data.permissions.canViewCostPrice, true);
    assert.equal(permBody.data.permissions.maxDiscountPct, 20);

    // Block deleting currently signed-in Admin account
    const selfDelRes = await fetch(`${baseUrl}/api/users/${admin.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(selfDelRes.status, 409);

    // Deactivate and delete Staff user succeeds
    const deactRes = await fetch(`${baseUrl}/api/users/${staff.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ isActive: false }),
    });
    assert.equal(deactRes.status, 200);

    // Cannot deactivate last active user (admin) even via service
    await assert.rejects(
      () => service.updateUser(admin.id, { isActive: false }, { id: 'other', username: 'sys' }),
      (err) => err.code === 'ACCOUNT_LOCKOUT_GUARD'
    );

    const delStaffRes = await fetch(`${baseUrl}/api/users/${staff.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(delStaffRes.status, 200);

    // Cannot delete last remaining user
    await assert.rejects(
      () => service.deleteUser(admin.id, { id: 'other', username: 'sys' }),
      (err) => err.code === 'ACCOUNT_LOCKOUT_GUARD'
    );
  });
});

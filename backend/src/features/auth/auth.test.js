import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import { errorHandler } from '../../core/errorHandler.js';
import { registerActiveUserResolver } from '../../shared/middleware/auth.middleware.js';
import { createUsersService } from '../users/users.service.js';
import { createAuthRouter } from './auth.routes.js';
import { createAuthService } from './auth.service.js';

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
      if (idx >= 0) rows[idx] = { ...this };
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
      const doc = { _id: id, ...payload, createdAt: new Date(), updatedAt: new Date() };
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

async function withAuthApp(fn) {
  const usersSvc = createUsersService(createInMemoryUserModel());
  registerActiveUserResolver((id) => usersSvc.findById(id));
  const authSvc = createAuthService(usersSvc);

  const app = express();
  app.use(express.json());
  app.use('/api/auth', createAuthRouter(authSvc, { rateLimitMax: 100 }));
  app.use(errorHandler);

  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  try {
    const { port } = server.address();
    await fn({ baseUrl: `http://127.0.0.1:${port}`, usersSvc });
  } finally {
    registerActiveUserResolver(null);
    await new Promise((resolve) => server.close(resolve));
  }
}

test('initial Admin setup succeeds once and locks permanently (FR-01)', async () => {
  await withAuthApp(async ({ baseUrl }) => {
    const statusBefore = await (await fetch(`${baseUrl}/api/auth/setup-status`)).json();
    assert.equal(statusBefore.data.setupRequired, true);

    const mismatchRes = await fetch(`${baseUrl}/api/auth/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'admin',
        password: 'password123',
        confirmPassword: 'different',
      }),
    });
    assert.equal(mismatchRes.status, 400);

    const setupRes = await fetch(`${baseUrl}/api/auth/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'admin',
        password: 'password123',
        confirmPassword: 'password123',
      }),
    });
    assert.equal(setupRes.status, 201);
    const setupBody = await setupRes.json();
    assert.ok(setupBody.data.token);
    assert.equal(setupBody.data.user.role, 'Admin');
    assert.equal(setupBody.data.user.passwordHash, undefined);

    const statusAfter = await (await fetch(`${baseUrl}/api/auth/setup-status`)).json();
    assert.equal(statusAfter.data.setupRequired, false);

    const secondSetup = await fetch(`${baseUrl}/api/auth/setup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'admin2',
        password: 'password123',
        confirmPassword: 'password123',
      }),
    });
    assert.equal(secondSetup.status, 409);
  });
});

test('login enforces active status, valid password, and /me session check (FR-02)', async () => {
  await withAuthApp(async ({ baseUrl, usersSvc }) => {
    const admin = await usersSvc.createInitialAdmin({ username: 'owner', password: 'secret12' });
    const staff = await usersSvc.createUser(
      { username: 'staff1', password: 'secret12', role: 'User' },
      admin
    );

    // Wrong password rejected
    const badLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'staff1', password: 'wrong' }),
    });
    assert.equal(badLogin.status, 401);

    // Valid login succeeds
    const okLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'staff1', password: 'secret12' }),
    });
    assert.equal(okLogin.status, 200);
    const { data } = await okLogin.json();
    assert.ok(data.token);
    assert.equal(data.user.username, 'staff1');

    // /me works with valid token
    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${data.token}` },
    });
    assert.equal(meRes.status, 200);

    // Deactivating user blocks both existing token and fresh login
    await usersSvc.updateUser(staff.id, { isActive: false }, admin);

    const deactivatedMe = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${data.token}` },
    });
    assert.equal(deactivatedMe.status, 403);

    const deactivatedLogin = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'staff1', password: 'secret12' }),
    });
    assert.equal(deactivatedLogin.status, 403);
    const deactBody = await deactivatedLogin.json();
    assert.match(deactBody.message, /deactivated/i);
  });
});

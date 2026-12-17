import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import jwt from 'jsonwebtoken';
import env from '../../config/env.js';
import { errorHandler } from '../../core/errorHandler.js';
import eventBus from '../../core/eventBus.js';
import { createAuditRouter } from './audit.routes.js';
import { createAuditService } from './audit.service.js';

function createInMemoryAuditModel() {
  let seq = 1;
  const rows = [];

  const matches = (doc, query = {}) => {
    if (query.actionCategory && doc.actionCategory !== query.actionCategory) return false;
    if (query.actorUsernameSnapshot && !query.actorUsernameSnapshot.test(doc.actorUsernameSnapshot)) {
      return false;
    }
    if (query.$or) {
      const hit = query.$or.some((clause) => {
        const [k, regex] = Object.entries(clause)[0];
        return regex.test(String(doc[k] || ''));
      });
      if (!hit) return false;
    }
    return true;
  };

  return {
    async create(payload) {
      const doc = {
        _id: String(seq++).padStart(24, '0'),
        ...payload,
        createdAt: new Date(),
        toObject() {
          return { ...this };
        },
      };
      rows.push(doc);
      return doc;
    },
    async countDocuments(query = {}) {
      return rows.filter((r) => matches(r, query)).length;
    },
    find(query = {}) {
      const filtered = rows.filter((r) => matches(r, query));
      const chain = {
        sort() {
          filtered.sort((a, b) => b.createdAt - a.createdAt);
          return chain;
        },
        skip(n) {
          chain._skip = n;
          return chain;
        },
        limit(n) {
          const s = chain._skip || 0;
          return Promise.resolve(filtered.slice(s, s + n));
        },
      };
      return chain;
    },
  };
}

function signToken(role) {
  return jwt.sign({ sub: '000000000000000000000001', username: role, role }, env.jwtSecret, {
    expiresIn: '1h',
  });
}

test('audit route enforces Admin-only access and returns filtered entries (FR-28, FR-23)', async () => {
  const service = createAuditService(createInMemoryAuditModel());
  await service.recordAudit({
    actorUsernameSnapshot: 'owner',
    actionCategory: 'USER_CREATE',
    targetEntity: 'User',
    targetId: 'u2',
    summary: 'Created User account "cashier"',
  });
  await service.recordAudit({
    actorUsernameSnapshot: 'owner',
    actionCategory: 'AUTH_LOGIN',
    targetEntity: 'Auth',
    targetId: 'u1',
    summary: 'User "owner" signed in',
  });

  const app = express();
  app.use('/api/audit', createAuditRouter(service));
  app.use(errorHandler);

  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });

  try {
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;

    // Staff rejected with 403
    const staffRes = await fetch(`${baseUrl}/api/audit`, {
      headers: { Authorization: `Bearer ${signToken('User')}` },
    });
    assert.equal(staffRes.status, 403);

    // Admin retrieves filtered entries
    const adminRes = await fetch(`${baseUrl}/api/audit?actionCategory=USER_CREATE`, {
      headers: { Authorization: `Bearer ${signToken('Admin')}` },
    });
    assert.equal(adminRes.status, 200);
    const body = await adminRes.json();
    assert.equal(body.data.items.length, 1);
    assert.equal(body.data.items[0].actionCategory, 'USER_CREATE');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('audit event listener failure is caught and isolated by eventBus', async () => {
  const failingService = {
    async recordAudit() {
      throw new Error('simulated audit write failure');
    },
  };
  eventBus.onSafe('audit:record-test-fail', async (payload) => {
    await failingService.recordAudit(payload);
  });

  assert.doesNotThrow(() =>
    eventBus.emitSafe('audit:record-test-fail', {
      actionCategory: 'TEST',
      summary: 'Should not crash',
    })
  );
  await new Promise((resolve) => setTimeout(resolve, 10));
});

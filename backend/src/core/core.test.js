import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import createApp from '../app.js';
import AppError from './AppError.js';
import asyncHandler from './asyncHandler.js';
import eventBus from './eventBus.js';
import loadFeatures from './featureLoader.js';

async function withServer(app, fn) {
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  try {
    const { port } = server.address();
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test('GET /api/health returns 200 and expected shape', async () => {
  const app = await createApp();
  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.success, true);
    assert.equal(body.status, 'ok');
    assert.equal(typeof body.database, 'string');
    assert.ok(body.timestamp);
  });
});

test('unknown routes return consistent error JSON without stack trace', async () => {
  const app = await createApp();
  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/does-not-exist`);
    assert.equal(res.status, 404);
    const body = await res.json();
    assert.equal(body.success, false);
    assert.equal(body.code, 'ROUTE_NOT_FOUND');
    assert.equal(body.stack, undefined);
  });
});

test('featureLoader mounts 503 fallback when a feature fails to initialize', async () => {
  const app = express();
  await loadFeatures(app, [
    {
      name: 'broken',
      basePath: '/api/broken',
      loadRouter: async () => {
        throw new Error('simulated init failure');
      },
    },
  ]);

  await withServer(app, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/broken/anything`);
    assert.equal(res.status, 503);
    const body = await res.json();
    assert.equal(body.success, false);
    assert.equal(body.code, 'FEATURE_UNAVAILABLE');
  });
});

test('asyncHandler forwards rejected errors to next()', async () => {
  let caught;
  const wrapped = asyncHandler(async () => {
    throw new AppError('bad input', 400, 'VALIDATION_ERROR');
  });

  await wrapped({}, {}, (err) => {
    caught = err;
  });

  assert.ok(caught instanceof AppError);
  assert.equal(caught.statusCode, 400);
  assert.equal(caught.code, 'VALIDATION_ERROR');
});

test('eventBus.emitSafe isolates listener errors', async () => {
  let secondListenerRan = false;
  eventBus.onSafe('test:isolated', async () => {
    throw new Error('listener boom');
  });
  eventBus.onSafe('test:isolated', async () => {
    secondListenerRan = true;
  });

  assert.doesNotThrow(() => eventBus.emitSafe('test:isolated', { id: 1 }));
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(secondListenerRan, true);
});

import http from 'node:http';
import mongoose from 'mongoose';
import env from './config/env.js';
import createApp from './app.js';

/**
 * Derives a throwaway database URI from the configured MONGO_URI by swapping only the DB name.
 * The original database is never touched, and the URI is never logged.
 */
export function deriveThrowawayUri(baseUri) {
  if (!baseUri) {
    throw new Error('MONGO_URI is not configured; acceptance tests need a database connection');
  }
  const match = baseUri.match(/^(mongodb(?:\+srv)?:\/\/[^/]+\/)([^?]*)(\?.*)?$/);
  if (!match) {
    throw new Error('MONGO_URI format is not supported by the acceptance harness');
  }
  const [, prefix, , query = ''] = match;
  const dbName = `bms_acceptance_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  return { uri: `${prefix}${dbName}${query}`, dbName };
}

/**
 * Connects Mongoose to a throwaway database, builds the real Express app via createApp(),
 * and serves it on an ephemeral localhost port. cleanup() drops the throwaway DB.
 */
export async function startAcceptanceApp() {
  const { uri, dbName } = deriveThrowawayUri(env.mongoUri);
  try {
    await mongoose.connect(uri);
  } catch (err) {
    throw new Error(`Acceptance database connection failed (${err.name}: ${err.code || 'unknown'})`);
  }
  const app = await createApp();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  async function request(method, path, { token, body } = {}) {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = { raw: text };
    }
    return { status: res.status, body: json };
  }

  const api = {
    get: (path, opts) => request('GET', path, opts),
    post: (path, body, opts) => request('POST', path, { ...opts, body }),
    put: (path, body, opts) => request('PUT', path, { ...opts, body }),
    patch: (path, body, opts) => request('PATCH', path, { ...opts, body }),
    delete: (path, opts) => request('DELETE', path, opts),
  };

  async function cleanup() {
    await new Promise((resolve) => server.close(resolve));
    try {
      if (mongoose.connection.readyState === 1) {
        await mongoose.connection.dropDatabase();
      }
    } finally {
      await mongoose.disconnect();
    }
  }

  return { api, cleanup, dbName };
}

/**
 * Asserts the response status matches and returns the `data` payload with a helpful failure message.
 */
export function expectData(res, expectedStatus, label) {
  const matches = Array.isArray(expectedStatus)
    ? expectedStatus.includes(res.status)
    : res.status === expectedStatus;
  if (!matches) {
    throw new Error(
      `${label}: expected status ${expectedStatus}, got ${res.status} — ${JSON.stringify(res.body)}`
    );
  }
  if (!res.body || res.body.success !== true) {
    throw new Error(`${label}: expected success envelope — ${JSON.stringify(res.body)}`);
  }
  return res.body.data;
}

/**
 * Asserts a request failed with an error envelope (and optional status/code expectations).
 */
export function expectError(res, { status, code, label } = {}) {
  if (status !== undefined) {
    const matches = Array.isArray(status) ? status.includes(res.status) : res.status === status;
    if (!matches) {
      throw new Error(
        `${label || 'request'}: expected error status ${status}, got ${res.status} — ${JSON.stringify(res.body)}`
      );
    }
  }
  if (!res.body || res.body.success !== false || !res.body.code || !res.body.message) {
    throw new Error(`${label || 'request'}: expected error envelope — ${JSON.stringify(res.body)}`);
  }
  if (code !== undefined) {
    const codes = Array.isArray(code) ? code : [code];
    if (!codes.includes(res.body.code)) {
      throw new Error(
        `${label || 'request'}: expected error code ${codes.join('/')}, got ${res.body.code} — ${JSON.stringify(res.body)}`
      );
    }
  }
  return res.body;
}

/**
 * Polls an async predicate (for event-bus side effects such as audit logs, auto vouchers, borrow sync).
 */
export async function waitFor(fn, { timeoutMs = 8000, intervalMs = 100, label = 'condition' } = {}) {
  const deadline = Date.now() + timeoutMs;
  let lastError = null;
  while (Date.now() < deadline) {
    try {
      const result = await fn();
      if (result) return result;
    } catch (err) {
      lastError = err;
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  throw new Error(`Timed out waiting for ${label}${lastError ? `: ${lastError.message}` : ''}`);
}

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());
});

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('Phase 1 server health, DB, and central error handling', () => {
  it('GET /api/health returns 200 with connected database status', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database).toBe('connected');
    expect(typeof res.body.uptimeSeconds).toBe('number');
    expect(typeof res.body.timestamp).toBe('string');
  });

  it('returns standard 404 JSON error without stack trace for unknown API routes', async () => {
    const res = await request(app).get('/api/does-not-exist');

    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: 'Route GET /api/does-not-exist not found',
        details: null,
      },
    });
    expect(res.body.error.stack).toBeUndefined();
  });

  it('returns standard 400 JSON error for malformed JSON payloads', async () => {
    const res = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{invalid-json');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      error: {
        code: 'INVALID_JSON',
        message: 'Malformed JSON request body',
        details: null,
      },
    });
  });

  it('returns 500 without leaking unexpected error details or stack trace', () => {
    const mockRes = {
      statusCode: null,
      body: null,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(payload) {
        this.body = payload;
        return this;
      },
    };

    errorHandler(new Error('sensitive internal crash'), {}, mockRes, () => {});

    expect(mockRes.statusCode).toBe(500);
    expect(mockRes.body).toEqual({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error',
        details: null,
      },
    });
  });

  it('connectDB rejects when MONGODB_URI is empty', async () => {
    await expect(connectDB('')).rejects.toThrow('MONGODB_URI is required');
  });
});

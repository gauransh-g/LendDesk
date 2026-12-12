import express from 'express';
import jwt from 'jsonwebtoken';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { User } from '../src/models/User.js';
import { createAuthRateLimiter } from '../src/middleware/rateLimiters.js';

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());
});

beforeEach(async () => {
  await User.deleteMany({});
});

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('Phase 2 authentication API', () => {
  it('registers a user, hashes password, sets httpOnly cookie, and hides passwordHash', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Alice Lab',
      email: '  Alice@Example.com ',
      password: 'Password123!',
    });

    expect(res.status).toBe(201);
    expect(res.body.user).toEqual({
      id: expect.any(String),
      name: 'Alice Lab',
      email: 'alice@example.com',
    });
    expect(res.body.user.passwordHash).toBeUndefined();

    const setCookieHeader = res.headers['set-cookie']?.join(';') || '';
    expect(setCookieHeader).toContain('lenddesk_token=');
    expect(setCookieHeader).toContain('HttpOnly');
    expect(setCookieHeader).toContain('SameSite=Lax');

    const stored = await User.findOne({ email: 'alice@example.com' }).lean();
    expect(stored).toBeTruthy();
    expect(stored.passwordHash).not.toBe('Password123!');
  });

  it('returns 400 with field details for invalid register payload', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: 'short',
    });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual({
      name: expect.any(String),
      email: expect.any(String),
      password: expect.any(String),
    });
  });

  it('returns 409 when registering with an already used email', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Alice Lab',
      email: 'alice@example.com',
      password: 'Password123!',
    });

    const dupRes = await request(app).post('/api/auth/register').send({
      name: 'Alice Two',
      email: 'ALICE@example.com',
      password: 'Password123!',
    });

    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('EMAIL_TAKEN');
    expect(dupRes.body.error.details.email).toBeTruthy();
  });

  it('logs in, fetches /api/auth/me with cookie, and clears session on logout', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Bob Office',
      email: 'bob@example.com',
      password: 'Password123!',
    });

    const agent = request.agent(app);

    const unauthMe = await agent.get('/api/auth/me');
    expect(unauthMe.status).toBe(401);
    expect(unauthMe.body.error.code).toBe('UNAUTHORIZED');

    const loginRes = await agent.post('/api/auth/login').send({
      email: 'bob@example.com',
      password: 'Password123!',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.email).toBe('bob@example.com');

    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.user).toEqual({
      id: loginRes.body.user.id,
      name: 'Bob Office',
      email: 'bob@example.com',
    });

    const logoutRes = await agent.post('/api/auth/logout');
    expect(logoutRes.status).toBe(200);

    const meAfterLogout = await agent.get('/api/auth/me');
    expect(meAfterLogout.status).toBe(401);
  });

  it('returns 401 for wrong password or unknown email', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Carol Club',
      email: 'carol@example.com',
      password: 'Password123!',
    });

    const wrongPass = await request(app).post('/api/auth/login').send({
      email: 'carol@example.com',
      password: 'WrongPassword!',
    });
    expect(wrongPass.status).toBe(401);
    expect(wrongPass.body.error.code).toBe('INVALID_CREDENTIALS');

    const unknownEmail = await request(app).post('/api/auth/login').send({
      email: 'nobody@example.com',
      password: 'Password123!',
    });
    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('returns 401 when auth cookie token is invalid or has malformed subject', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Cookie', ['lenddesk_token=invalid.jwt.token']);

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');

    const badSubToken = jwt.sign({ sub: 'not-an-object-id' }, process.env.JWT_SECRET);
    const badSubRes = await request(app)
      .get('/api/auth/me')
      .set('Cookie', [`lenddesk_token=${badSubToken}`]);

    expect(badSubRes.status).toBe(401);
    expect(badSubRes.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rate limiter returns 429 in standard error shape after exceeding limit', async () => {
    const limitedApp = express();
    limitedApp.post('/limited', createAuthRateLimiter({ limit: 2 }), (_req, res) => {
      res.status(200).json({ ok: true });
    });

    await request(limitedApp).post('/limited').expect(200);
    await request(limitedApp).post('/limited').expect(200);
    const blocked = await request(limitedApp).post('/limited');

    expect(blocked.status).toBe(429);
    expect(blocked.body).toEqual({
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many authentication attempts. Please try again later.',
        details: null,
      },
    });
  });
});

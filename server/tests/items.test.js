import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { Item } from '../src/models/Item.js';
import { User } from '../src/models/User.js';

let mongoServer;

async function registerAgent(name, email) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send({
    name,
    email,
    password: 'Password123!',
  });
  return { agent, user: res.body.user };
}

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());
});

beforeEach(async () => {
  await Promise.all([Item.deleteMany({}), User.deleteMany({})]);
});

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('Phase 3 items API', () => {
  it('requires authentication for item routes', async () => {
    const res = await request(app).get('/api/items');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('creates, lists, searches safely with regex characters, filters, and paginates items', async () => {
    const { agent } = await registerAgent('Alice', 'alice@example.com');

    const created = await agent.post('/api/items').send({
      name: 'Oscilloscope (Pro) [v2]',
      category: 'Electronics',
      totalQty: 5,
    });
    expect(created.status).toBe(201);
    expect(created.body.item).toMatchObject({
      name: 'Oscilloscope (Pro) [v2]',
      category: 'Electronics',
      totalQty: 5,
      availableQty: 5,
      loanedQty: 0,
    });

    for (let i = 1; i <= 11; i += 1) {
      await agent.post('/api/items').send({
        name: `Tripod #${i}`,
        category: i % 2 === 0 ? 'Audio/Video' : 'Photography',
        totalQty: 2,
      });
    }

    const page1 = await agent.get('/api/items?page=1');
    expect(page1.status).toBe(200);
    expect(page1.body.items).toHaveLength(10);
    expect(page1.body.pagination).toEqual({
      page: 1,
      limit: 10,
      total: 12,
      totalPages: 2,
    });
    expect(page1.body.categories).toEqual(['Audio/Video', 'Electronics', 'Photography']);

    const page2 = await agent.get('/api/items?page=2');
    expect(page2.status).toBe(200);
    expect(page2.body.items).toHaveLength(2);

    const searchRes = await agent.get('/api/items').query({ search: '(Pro) [v2]' });
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.items).toHaveLength(1);
    expect(searchRes.body.items[0].name).toBe('Oscilloscope (Pro) [v2]');

    const categoryRes = await agent.get('/api/items').query({ category: 'Audio/Video' });
    expect(categoryRes.status).toBe(200);
    expect(categoryRes.body.items.every((item) => item.category === 'Audio/Video')).toBe(true);
    expect(categoryRes.body.pagination.total).toBe(5);
  });

  it('validates create and update payloads with field details', async () => {
    const { agent } = await registerAgent('Alice', 'alice@example.com');

    const badCreate = await agent.post('/api/items').send({
      name: '',
      category: '',
      totalQty: 0,
    });
    expect(badCreate.status).toBe(400);
    expect(badCreate.body.error.code).toBe('VALIDATION_ERROR');
    expect(badCreate.body.error.details).toEqual({
      name: expect.any(String),
      category: expect.any(String),
      totalQty: expect.any(String),
    });

    const created = await agent.post('/api/items').send({
      name: 'Mic Stand',
      category: 'Audio',
      totalQty: 4,
    });
    const badPatch = await agent.patch(`/api/items/${created.body.item.id}`).send({});
    expect(badPatch.status).toBe(400);
  });

  it('updates item metadata and adjusts totalQty atomically against loaned units', async () => {
    const { agent } = await registerAgent('Alice', 'alice@example.com');

    const created = await agent.post('/api/items').send({
      name: 'Camera Kit',
      category: 'Photography',
      totalQty: 5,
    });
    const itemId = created.body.item.id;

    // Simulate 3 units currently loaned out
    await Item.findByIdAndUpdate(itemId, { $set: { availableQty: 2 } });

    const tooLow = await agent.patch(`/api/items/${itemId}`).send({ totalQty: 2 });
    expect(tooLow.status).toBe(409);
    expect(tooLow.body.error.code).toBe('TOTAL_BELOW_LOANED');

    const increased = await agent.patch(`/api/items/${itemId}`).send({
      name: 'Camera Kit Pro',
      totalQty: 7,
    });
    expect(increased.status).toBe(200);
    expect(increased.body.item.name).toBe('Camera Kit Pro');
    expect(increased.body.item.totalQty).toBe(7);
    expect(increased.body.item.availableQty).toBe(4);
    expect(increased.body.item.loanedQty).toBe(3);

    const decreasedToLoaned = await agent.patch(`/api/items/${itemId}`).send({ totalQty: 3 });
    expect(decreasedToLoaned.status).toBe(200);
    expect(decreasedToLoaned.body.item.totalQty).toBe(3);
    expect(decreasedToLoaned.body.item.availableQty).toBe(0);
  });

  it('scopes queries to the logged-in owner and returns 404 for another user item', async () => {
    const { agent: aliceAgent } = await registerAgent('Alice', 'alice@example.com');
    const { agent: bobAgent } = await registerAgent('Bob', 'bob@example.com');

    const created = await aliceAgent.post('/api/items').send({
      name: 'Alice Projector',
      category: 'AV',
      totalQty: 2,
    });
    const itemId = created.body.item.id;

    const bobList = await bobAgent.get('/api/items');
    expect(bobList.status).toBe(200);
    expect(bobList.body.items).toHaveLength(0);

    const bobPatch = await bobAgent.patch(`/api/items/${itemId}`).send({ name: 'Hijacked' });
    expect(bobPatch.status).toBe(404);
    expect(bobPatch.body.error.code).toBe('ITEM_NOT_FOUND');

    const bobDelete = await bobAgent.delete(`/api/items/${itemId}`);
    expect(bobDelete.status).toBe(404);
    expect(bobDelete.body.error.code).toBe('ITEM_NOT_FOUND');

    const aliceDelete = await aliceAgent.delete(`/api/items/${itemId}`);
    expect(aliceDelete.status).toBe(200);
  });
});

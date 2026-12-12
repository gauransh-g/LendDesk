import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { Item } from '../src/models/Item.js';
import { Loan } from '../src/models/Loan.js';
import { User } from '../src/models/User.js';

let mongoServer;

function utcDateOffset(daysOffset) {
  return new Date(Date.now() + daysOffset * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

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
  await Promise.all([Loan.deleteMany({}), Item.deleteMany({}), User.deleteMany({})]);
});

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('Phase 5 dashboard stats API', () => {
  it('requires authentication for /api/stats', async () => {
    const res = await request(app).get('/api/stats');
    expect(res.status).toBe(401);
  });

  it('returns owner-scoped inventory, loaned unit, and overdue counts', async () => {
    const { agent: alice, user: aliceUser } = await registerAgent('Alice', 'alice@example.com');
    const { agent: bob } = await registerAgent('Bob', 'bob@example.com');

    const emptyStats = await alice.get('/api/stats');
    expect(emptyStats.status).toBe(200);
    expect(emptyStats.body).toMatchObject({
      totalItems: 0,
      totalUnits: 0,
      availableUnits: 0,
      unitsOnLoan: 0,
      activeLoansCount: 0,
      overdueLoansCount: 0,
      overdueLoans: [],
      recentActiveLoans: [],
    });

    const drill = await alice
      .post('/api/items')
      .send({ name: 'Power Drill', category: 'Tools', totalQty: 4 })
      .expect(201);
    const projector = await alice
      .post('/api/items')
      .send({ name: 'Projector', category: 'AV', totalQty: 2 })
      .expect(201);

    // Bob's inventory must not leak into Alice's stats
    await bob
      .post('/api/items')
      .send({ name: 'Bob Item', category: 'Tools', totalQty: 10 })
      .expect(201);

    // Alice lends 2 drills due in 3 days
    await alice
      .post('/api/loans')
      .send({
        itemId: drill.body.item.id,
        borrowerName: 'Sam',
        quantity: 2,
        dueDate: utcDateOffset(3),
      })
      .expect(201);

    // Alice also has 1 overdue projector loan
    await Item.findByIdAndUpdate(projector.body.item.id, { $inc: { availableQty: -1 } });
    await Loan.create({
      owner: aliceUser.id,
      item: projector.body.item.id,
      itemName: 'Projector',
      borrowerName: 'Maya',
      quantity: 1,
      dueDate: utcDateOffset(-2),
      returnedAt: null,
    });

    const aliceStats = await alice.get('/api/stats');
    expect(aliceStats.status).toBe(200);
    expect(aliceStats.body).toMatchObject({
      totalItems: 2,
      totalUnits: 6,
      availableUnits: 3,
      unitsOnLoan: 3,
      activeLoansCount: 2,
      overdueLoansCount: 1,
    });
    expect(aliceStats.body.overdueLoans).toHaveLength(1);
    expect(aliceStats.body.overdueLoans[0].borrowerName).toBe('Maya');
    expect(aliceStats.body.recentActiveLoans).toHaveLength(2);
  });
});

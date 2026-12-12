import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { Item } from '../src/models/Item.js';
import { Loan } from '../src/models/Loan.js';
import { User } from '../src/models/User.js';

let mongoServer;

function utcDateOffset(daysOffset) {
  const dt = new Date(Date.now() + daysOffset * 24 * 60 * 60 * 1000);
  return dt.toISOString().slice(0, 10);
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

async function createItemFor(agent, overrides = {}) {
  const res = await agent.post('/api/items').send({
    name: 'Digital Multimeter',
    category: 'Lab Gear',
    totalQty: 3,
    ...overrides,
  });
  return res.body.item;
}

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await connectDB(mongoServer.getUri());
});

beforeEach(async () => {
  vi.restoreAllMocks();
  await Promise.all([Loan.deleteMany({}), Item.deleteMany({}), User.deleteMany({})]);
});

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

describe('Phase 4 lending and return rules', () => {
  it('requires authentication on loan endpoints', async () => {
    const res = await request(app).get('/api/loans');
    expect(res.status).toBe(401);
  });

  it('rejects lending more than available quantity with 409', async () => {
    const { agent } = await registerAgent('Alice', 'alice@example.com');
    const item = await createItemFor(agent, { totalQty: 2 });

    const res = await agent.post('/api/loans').send({
      itemId: item.id,
      borrowerName: 'Sam',
      borrowerContact: 'sam@club.org',
      quantity: 3,
      dueDate: utcDateOffset(2),
    });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INSUFFICIENT_STOCK');

    const freshItem = await Item.findById(item.id).lean();
    expect(freshItem.availableQty).toBe(2);
  });

  it('allows only one of two simultaneous loans for the last unit', async () => {
    const { agent } = await registerAgent('Alice', 'alice@example.com');
    const item = await createItemFor(agent, { name: 'Thermal Camera', totalQty: 1 });

    const payload = (borrowerName) => ({
      itemId: item.id,
      borrowerName,
      quantity: 1,
      dueDate: utcDateOffset(3),
    });

    const [resA, resB] = await Promise.all([
      agent.post('/api/loans').send(payload('Borrower One')),
      agent.post('/api/loans').send(payload('Borrower Two')),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const freshItem = await Item.findById(item.id).lean();
    expect(freshItem.availableQty).toBe(0);

    const loanCount = await Loan.countDocuments({ item: item.id });
    expect(loanCount).toBe(1);
  });

  it('rejects returning a loan twice (both sequentially and concurrently) and restores stock once', async () => {
    const { agent } = await registerAgent('Alice', 'alice@example.com');
    const item = await createItemFor(agent, { totalQty: 2 });

    const loanRes = await agent.post('/api/loans').send({
      itemId: item.id,
      borrowerName: 'Priya',
      quantity: 2,
      dueDate: utcDateOffset(2),
    });
    expect(loanRes.status).toBe(201);
    const loanId = loanRes.body.loan.id;

    // Concurrent double-return race
    const [retA, retB] = await Promise.all([
      agent.patch(`/api/loans/${loanId}/return`),
      agent.patch(`/api/loans/${loanId}/return`),
    ]);

    expect([retA.status, retB.status].sort((a, b) => a - b)).toEqual([200, 409]);

    // Sequential third attempt also gets 409
    const retC = await agent.patch(`/api/loans/${loanId}/return`);
    expect(retC.status).toBe(409);
    expect(retC.body.error.code).toBe('ALREADY_RETURNED');

    const freshItem = await Item.findById(item.id).lean();
    expect(freshItem.availableQty).toBe(2);
  });

  it('prevents deleting an item on loan and keeps itemName on past loans after deletion', async () => {
    const { agent } = await registerAgent('Alice', 'alice@example.com');
    const item = await createItemFor(agent, { name: 'Soldering Station', totalQty: 1 });

    const loanRes = await agent.post('/api/loans').send({
      itemId: item.id,
      borrowerName: 'Dev',
      quantity: 1,
      dueDate: utcDateOffset(1),
    });
    expect(loanRes.status).toBe(201);

    const blockedDelete = await agent.delete(`/api/items/${item.id}`);
    expect(blockedDelete.status).toBe(409);
    expect(blockedDelete.body.error.code).toBe('ITEM_ON_LOAN');

    await agent.patch(`/api/loans/${loanRes.body.loan.id}/return`).expect(200);

    const okDelete = await agent.delete(`/api/items/${item.id}`);
    expect(okDelete.status).toBe(200);

    const loansRes = await agent.get('/api/loans?status=returned');
    expect(loansRes.status).toBe(200);
    expect(loansRes.body.loans).toHaveLength(1);
    expect(loansRes.body.loans[0].itemName).toBe('Soldering Station');
  });

  it('prevents reducing totalQty below the currently loaned quantity', async () => {
    const { agent } = await registerAgent('Alice', 'alice@example.com');
    const item = await createItemFor(agent, { totalQty: 5 });

    await agent
      .post('/api/loans')
      .send({
        itemId: item.id,
        borrowerName: 'Nikhil',
        quantity: 3,
        dueDate: utcDateOffset(4),
      })
      .expect(201);

    const blockedPatch = await agent.patch(`/api/items/${item.id}`).send({ totalQty: 2 });
    expect(blockedPatch.status).toBe(409);
    expect(blockedPatch.body.error.code).toBe('TOTAL_BELOW_LOANED');

    const exactPatch = await agent.patch(`/api/items/${item.id}`).send({ totalQty: 3 });
    expect(exactPatch.status).toBe(200);
    expect(exactPatch.body.item.availableQty).toBe(0);
    expect(exactPatch.body.item.totalQty).toBe(3);
  });

  it('validates dueDate format and filters active, overdue (UTC), and returned loans', async () => {
    const { agent, user } = await registerAgent('Alice', 'alice@example.com');
    const item = await createItemFor(agent, { totalQty: 5 });

    const pastDue = await agent.post('/api/loans').send({
      itemId: item.id,
      borrowerName: 'Late Person',
      quantity: 1,
      dueDate: utcDateOffset(-1),
    });
    expect(pastDue.status).toBe(400);
    expect(pastDue.body.error.details.dueDate).toBeTruthy();

    const invalidDate = await agent.post('/api/loans').send({
      itemId: item.id,
      borrowerName: 'Bad Date',
      quantity: 1,
      dueDate: '2026-02-30',
    });
    expect(invalidDate.status).toBe(400);

    // Active loan due today
    const activeLoan = await agent.post('/api/loans').send({
      itemId: item.id,
      borrowerName: 'Today Borrower',
      quantity: 1,
      dueDate: utcDateOffset(0),
    });
    expect(activeLoan.status).toBe(201);
    expect(activeLoan.body.loan.status).toBe('active');

    // Insert an overdue loan directly with yesterday's UTC date and decrement stock to match
    await Item.findByIdAndUpdate(item.id, { $inc: { availableQty: -1 } });
    await Loan.create({
      owner: user.id,
      item: item.id,
      itemName: item.name,
      borrowerName: 'Overdue Borrower',
      quantity: 1,
      dueDate: utcDateOffset(-2),
      returnedAt: null,
    });

    const overdueRes = await agent.get('/api/loans?status=overdue');
    expect(overdueRes.status).toBe(200);
    expect(overdueRes.body.loans).toHaveLength(1);
    expect(overdueRes.body.loans[0].borrowerName).toBe('Overdue Borrower');
    expect(overdueRes.body.loans[0].isOverdue).toBe(true);

    const activeRes = await agent.get('/api/loans?status=active');
    expect(activeRes.status).toBe(200);
    expect(activeRes.body.loans).toHaveLength(2);
  });

  it('scopes loan creation and return to the owner and returns 404 for another user', async () => {
    const { agent: alice } = await registerAgent('Alice', 'alice@example.com');
    const { agent: bob } = await registerAgent('Bob', 'bob@example.com');

    const aliceItem = await createItemFor(alice, { totalQty: 2 });
    const aliceLoan = await alice
      .post('/api/loans')
      .send({
        itemId: aliceItem.id,
        borrowerName: 'Maya',
        quantity: 1,
        dueDate: utcDateOffset(2),
      })
      .expect(201);

    const bobCreate = await bob.post('/api/loans').send({
      itemId: aliceItem.id,
      borrowerName: 'Intruder',
      quantity: 1,
      dueDate: utcDateOffset(2),
    });
    expect(bobCreate.status).toBe(404);

    const bobReturn = await bob.patch(`/api/loans/${aliceLoan.body.loan.id}/return`);
    expect(bobReturn.status).toBe(404);
    expect(bobReturn.body.error.code).toBe('LOAN_NOT_FOUND');

    const bobLoans = await bob.get('/api/loans');
    expect(bobLoans.status).toBe(200);
    expect(bobLoans.body.loans).toHaveLength(0);
  });

  it('restores stock if loan document creation fails after decrementing availableQty', async () => {
    const { agent } = await registerAgent('Alice', 'alice@example.com');
    const item = await createItemFor(agent, { totalQty: 3 });

    vi.spyOn(Loan, 'create').mockRejectedValueOnce(new Error('Simulated DB write error'));

    const res = await agent.post('/api/loans').send({
      itemId: item.id,
      borrowerName: 'Alex',
      quantity: 2,
      dueDate: utcDateOffset(2),
    });

    expect(res.status).toBe(500);
    const freshItem = await Item.findById(item.id).lean();
    expect(freshItem.availableQty).toBe(3);
  });
});

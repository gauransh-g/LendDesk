import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { Item } from '../src/models/Item.js';
import { Loan } from '../src/models/Loan.js';
import { User } from '../src/models/User.js';
import { seedDemoData } from '../src/services/seedService.js';
import { getTodayUtcString } from '../src/utils/dates.js';

let mongoServer;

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

describe('Demo seed script', () => {
  it('seeds demo user, sample items, and one overdue loan, and is safe to re-run', async () => {
    const firstRun = await seedDemoData();
    expect(firstRun).toEqual({
      email: 'demo@lenddesk.app',
      createdUser: true,
      createdItems: 5,
      createdLoans: 3,
    });

    const secondRun = await seedDemoData();
    expect(secondRun).toEqual({
      email: 'demo@lenddesk.app',
      createdUser: false,
      createdItems: 0,
      createdLoans: 0,
    });

    expect(await User.countDocuments({})).toBe(1);
    expect(await Item.countDocuments({})).toBe(5);
    expect(await Loan.countDocuments({})).toBe(3);

    const overdueCount = await Loan.countDocuments({
      returnedAt: null,
      dueDate: { $lt: getTodayUtcString() },
    });
    expect(overdueCount).toBe(1);

    const projector = await Item.findOne({ name: 'Epson Portable Projector' }).lean();
    expect(projector.totalQty).toBe(2);
    expect(projector.availableQty).toBe(1);
  });
});

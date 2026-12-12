import bcrypt from 'bcrypt';
import { Item } from '../models/Item.js';
import { Loan } from '../models/Loan.js';
import { User } from '../models/User.js';

export const DEMO_USER_DEFAULTS = {
  name: 'Demo Coordinator',
  email: 'demo@lenddesk.app',
  password: process.env.SEED_DEMO_PASSWORD || 'DemoPass123!',
};

const SAMPLE_ITEMS = [
  { name: 'Sony A7 IV Camera', category: 'Photography', totalQty: 3 },
  { name: 'Rode Wireless Pro Mic', category: 'Audio', totalQty: 4 },
  { name: 'Rigol Oscilloscope DS1054Z', category: 'Electronics', totalQty: 2 },
  { name: 'Epson Portable Projector', category: 'AV Gear', totalQty: 2 },
  { name: 'Fluke 87V Multimeter', category: 'Electronics', totalQty: 5 },
];

function utcDateOffset(daysOffset) {
  return new Date(Date.now() + daysOffset * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/**
 * Seeds a demo account, sample equipment items, and sample loans (including one overdue loan).
 * Safe to run multiple times without creating duplicates or corrupting stock counts.
 */
export async function seedDemoData(demoOverrides = {}) {
  const demoConfig = {
    ...DEMO_USER_DEFAULTS,
    ...demoOverrides,
  };

  let user = await User.findOne({ email: demoConfig.email.toLowerCase() });
  let createdUser = false;

  if (!user) {
    const passwordHash = await bcrypt.hash(demoConfig.password, 10);
    user = await User.create({
      name: demoConfig.name,
      email: demoConfig.email.toLowerCase(),
      passwordHash,
    });
    createdUser = true;
  }

  const itemMap = new Map();
  let createdItems = 0;

  for (const sample of SAMPLE_ITEMS) {
    let item = await Item.findOne({ owner: user._id, name: sample.name });
    if (!item) {
      item = await Item.create({
        owner: user._id,
        name: sample.name,
        category: sample.category,
        totalQty: sample.totalQty,
        availableQty: sample.totalQty,
      });
      createdItems += 1;
    }
    itemMap.set(sample.name, item);
  }

  const sampleLoans = [
    {
      itemName: 'Epson Portable Projector',
      borrowerName: 'Maya Chen',
      borrowerContact: 'maya.chen@campus.edu',
      quantity: 1,
      dueDate: utcDateOffset(-3),
      returnedAt: null,
    },
    {
      itemName: 'Sony A7 IV Camera',
      borrowerName: 'Liam Patel',
      borrowerContact: 'Room 204 Media Lab',
      quantity: 1,
      dueDate: utcDateOffset(5),
      returnedAt: null,
    },
    {
      itemName: 'Rode Wireless Pro Mic',
      borrowerName: 'Noah Kim',
      borrowerContact: 'ext. 412',
      quantity: 1,
      dueDate: utcDateOffset(-1),
      returnedAt: new Date(Date.now() - 12 * 60 * 60 * 1000),
    },
  ];

  let createdLoans = 0;

  for (const sampleLoan of sampleLoans) {
    const item = itemMap.get(sampleLoan.itemName);
    if (!item) continue;

    const existingLoan = await Loan.findOne({
      owner: user._id,
      item: item._id,
      borrowerName: sampleLoan.borrowerName,
    }).lean();

    if (existingLoan) {
      continue;
    }

    if (sampleLoan.returnedAt === null) {
      const updatedItem = await Item.findOneAndUpdate(
        { _id: item._id, owner: user._id, availableQty: { $gte: sampleLoan.quantity } },
        { $inc: { availableQty: -sampleLoan.quantity } },
        { returnDocument: 'after' }
      );
      if (!updatedItem) {
        continue;
      }
    }

    await Loan.create({
      owner: user._id,
      item: item._id,
      itemName: item.name,
      borrowerName: sampleLoan.borrowerName,
      borrowerContact: sampleLoan.borrowerContact,
      quantity: sampleLoan.quantity,
      dueDate: sampleLoan.dueDate,
      returnedAt: sampleLoan.returnedAt,
    });
    createdLoans += 1;
  }

  return {
    email: user.email,
    createdUser,
    createdItems,
    createdLoans,
  };
}

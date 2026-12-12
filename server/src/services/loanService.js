import { Item } from '../models/Item.js';
import { Loan } from '../models/Loan.js';
import { AppError } from '../utils/AppError.js';
import { getTodayUtcString } from '../utils/dates.js';
import { assertValidObjectId } from '../utils/objectId.js';

export function toLoanDto(loan, todayUtc = getTodayUtcString()) {
  const isReturned = loan.returnedAt !== null && loan.returnedAt !== undefined;
  const isOverdue = !isReturned && loan.dueDate < todayUtc;
  const status = isReturned ? 'returned' : isOverdue ? 'overdue' : 'active';

  return {
    id: loan._id.toString(),
    itemId: loan.item.toString(),
    itemName: loan.itemName,
    borrowerName: loan.borrowerName,
    borrowerContact: loan.borrowerContact || '',
    quantity: loan.quantity,
    dueDate: loan.dueDate,
    returnedAt: loan.returnedAt,
    isOverdue,
    status,
    createdAt: loan.createdAt,
    updatedAt: loan.updatedAt,
  };
}

export async function listLoans(ownerId, { status, page, limit }) {
  const todayUtc = getTodayUtcString();
  const filter = { owner: ownerId };

  if (status === 'active') {
    filter.returnedAt = null;
  } else if (status === 'overdue') {
    filter.returnedAt = null;
    filter.dueDate = { $lt: todayUtc };
  } else if (status === 'returned') {
    filter.returnedAt = { $ne: null };
  }

  const sort = status === 'overdue' ? { dueDate: 1, _id: -1 } : { createdAt: -1, _id: -1 };
  const skip = (page - 1) * limit;

  const [loans, total] = await Promise.all([
    Loan.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Loan.countDocuments(filter),
  ]);

  return {
    loans: loans.map((loan) => toLoanDto(loan, todayUtc)),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function createLoan(
  ownerId,
  { itemId, borrowerName, borrowerContact, quantity, dueDate }
) {
  assertValidObjectId(itemId, 'item ID');

  // Atomically decrement stock only if the owner owns the item and enough stock is available.
  const updatedItem = await Item.findOneAndUpdate(
    {
      _id: itemId,
      owner: ownerId,
      availableQty: { $gte: quantity },
    },
    {
      $inc: { availableQty: -quantity },
    },
    { returnDocument: 'after' }
  ).lean();

  if (!updatedItem) {
    const existingItem = await Item.findOne({ _id: itemId, owner: ownerId })
      .select('_id availableQty')
      .lean();

    if (!existingItem) {
      throw new AppError(404, 'ITEM_NOT_FOUND', 'Equipment item not found');
    }

    throw new AppError(
      409,
      'INSUFFICIENT_STOCK',
      `Only ${existingItem.availableQty} unit(s) available to lend`,
      {
        quantity: `Only ${existingItem.availableQty} unit(s) available`,
      }
    );
  }

  let loan;
  try {
    loan = await Loan.create({
      owner: ownerId,
      item: updatedItem._id,
      itemName: updatedItem.name,
      borrowerName,
      borrowerContact,
      quantity,
      dueDate,
      returnedAt: null,
    });
  } catch (err) {
    // Compensating restore if loan creation fails after stock decrement.
    await Item.updateOne(
      { _id: updatedItem._id, owner: ownerId },
      { $inc: { availableQty: quantity } }
    );
    throw err;
  }

  return toLoanDto(loan);
}

export async function returnLoan(ownerId, loanId) {
  assertValidObjectId(loanId, 'loan ID');

  // Atomically mark returnedAt only while it is still null so double-returns fail with 409.
  const returnedLoan = await Loan.findOneAndUpdate(
    {
      _id: loanId,
      owner: ownerId,
      returnedAt: null,
    },
    {
      $set: { returnedAt: new Date() },
    },
    { returnDocument: 'after' }
  ).lean();

  if (!returnedLoan) {
    const existingLoan = await Loan.findOne({ _id: loanId, owner: ownerId }).select('_id').lean();

    if (!existingLoan) {
      throw new AppError(404, 'LOAN_NOT_FOUND', 'Loan not found');
    }

    throw new AppError(409, 'ALREADY_RETURNED', 'This loan has already been returned');
  }

  await Item.updateOne(
    { _id: returnedLoan.item, owner: ownerId },
    { $inc: { availableQty: returnedLoan.quantity } }
  );

  return toLoanDto(returnedLoan);
}

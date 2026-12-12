import { Item } from '../models/Item.js';
import { Loan } from '../models/Loan.js';
import { AppError } from '../utils/AppError.js';
import { assertValidObjectId } from '../utils/objectId.js';
import { escapeRegex } from '../utils/regex.js';

export function toItemDto(item) {
  return {
    id: item._id.toString(),
    name: item.name,
    category: item.category,
    totalQty: item.totalQty,
    availableQty: item.availableQty,
    loanedQty: item.totalQty - item.availableQty,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

export async function listItems(ownerId, { search, category, page, limit }) {
  const filter = { owner: ownerId };

  if (category) {
    filter.category = category;
  }

  if (search) {
    const regex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: regex }, { category: regex }];
  }

  const skip = (page - 1) * limit;

  const [items, total, categories] = await Promise.all([
    Item.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
    Item.countDocuments(filter),
    Item.distinct('category', { owner: ownerId }),
  ]);

  categories.sort((a, b) => a.localeCompare(b));

  return {
    items: items.map(toItemDto),
    categories,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function createItem(ownerId, { name, category, totalQty }) {
  const item = await Item.create({
    owner: ownerId,
    name,
    category,
    totalQty,
    availableQty: totalQty,
  });

  return toItemDto(item);
}

export async function updateItem(ownerId, itemId, updates) {
  assertValidObjectId(itemId, 'item ID');

  if (updates.totalQty === undefined) {
    const updated = await Item.findOneAndUpdate(
      { _id: itemId, owner: ownerId },
      { $set: updates },
      { returnDocument: 'after', runValidators: true }
    ).lean();

    if (!updated) {
      throw new AppError(404, 'ITEM_NOT_FOUND', 'Item not found');
    }

    return toItemDto(updated);
  }

  const nextTotal = updates.totalQty;
  const setFields = {
    availableQty: {
      $add: ['$availableQty', { $subtract: [nextTotal, '$totalQty'] }],
    },
    totalQty: nextTotal,
    updatedAt: '$$NOW',
  };

  if (updates.name !== undefined) {
    setFields.name = updates.name;
  }
  if (updates.category !== undefined) {
    setFields.category = updates.category;
  }

  const updated = await Item.findOneAndUpdate(
    {
      _id: itemId,
      owner: ownerId,
      $expr: {
        $lte: [{ $subtract: ['$totalQty', '$availableQty'] }, nextTotal],
      },
    },
    [{ $set: setFields }],
    { returnDocument: 'after', updatePipeline: true }
  ).lean();

  if (updated) {
    return toItemDto(updated);
  }

  const existing = await Item.findOne({ _id: itemId, owner: ownerId })
    .select('_id totalQty availableQty')
    .lean();

  if (!existing) {
    throw new AppError(404, 'ITEM_NOT_FOUND', 'Item not found');
  }

  const loanedQty = existing.totalQty - existing.availableQty;
  throw new AppError(
    409,
    'TOTAL_BELOW_LOANED',
    `Total quantity cannot be below the ${loanedQty} unit(s) currently on loan`,
    {
      totalQty: `Must be at least ${loanedQty} (currently on loan)`,
    }
  );
}

export async function deleteItem(ownerId, itemId) {
  assertValidObjectId(itemId, 'item ID');

  const hasOpenLoan = await Loan.exists({
    owner: ownerId,
    item: itemId,
    returnedAt: null,
  });

  if (hasOpenLoan) {
    throw new AppError(409, 'ITEM_ON_LOAN', 'Cannot delete an item that has open loans');
  }

  const deleted = await Item.findOneAndDelete({
    _id: itemId,
    owner: ownerId,
    $expr: { $eq: ['$availableQty', '$totalQty'] },
  }).lean();

  if (deleted) {
    return;
  }

  const existing = await Item.findOne({ _id: itemId, owner: ownerId }).select('_id').lean();

  if (!existing) {
    throw new AppError(404, 'ITEM_NOT_FOUND', 'Item not found');
  }

  throw new AppError(409, 'ITEM_ON_LOAN', 'Cannot delete an item that has open loans');
}

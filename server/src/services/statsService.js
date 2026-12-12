import mongoose from 'mongoose';
import { Item } from '../models/Item.js';
import { Loan } from '../models/Loan.js';
import { getTodayUtcString } from '../utils/dates.js';
import { toLoanDto } from './loanService.js';

export async function getDashboardStats(ownerId) {
  const ownerObjectId = new mongoose.Types.ObjectId(ownerId);
  const todayUtc = getTodayUtcString();

  const [itemTotals, activeLoansCount, overdueLoansCount, overdueLoans, recentActiveLoans] =
    await Promise.all([
      Item.aggregate([
        { $match: { owner: ownerObjectId } },
        {
          $group: {
            _id: null,
            totalItems: { $sum: 1 },
            totalUnits: { $sum: '$totalQty' },
            availableUnits: { $sum: '$availableQty' },
          },
        },
      ]),
      Loan.countDocuments({ owner: ownerId, returnedAt: null }),
      Loan.countDocuments({
        owner: ownerId,
        returnedAt: null,
        dueDate: { $lt: todayUtc },
      }),
      Loan.find({
        owner: ownerId,
        returnedAt: null,
        dueDate: { $lt: todayUtc },
      })
        .sort({ dueDate: 1, _id: -1 })
        .limit(5)
        .lean(),
      Loan.find({
        owner: ownerId,
        returnedAt: null,
      })
        .sort({ createdAt: -1, _id: -1 })
        .limit(5)
        .lean(),
    ]);

  const summary = itemTotals[0] || {
    totalItems: 0,
    totalUnits: 0,
    availableUnits: 0,
  };

  const unitsOnLoan = Math.max(0, summary.totalUnits - summary.availableUnits);

  return {
    totalItems: summary.totalItems,
    totalUnits: summary.totalUnits,
    availableUnits: summary.availableUnits,
    unitsOnLoan,
    activeLoansCount,
    overdueLoansCount,
    overdueLoans: overdueLoans.map((loan) => toLoanDto(loan, todayUtc)),
    recentActiveLoans: recentActiveLoans.map((loan) => toLoanDto(loan, todayUtc)),
  };
}

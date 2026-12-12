import { z } from 'zod';
import { getTodayUtcString, isValidDateString } from '../utils/dates.js';
import { positiveIntSchema } from './common.js';

export const createLoanSchema = z.preprocess(
  (body) => {
    if (body && typeof body === 'object' && !Array.isArray(body)) {
      const normalized = { ...body };
      if (normalized.itemId === undefined && normalized.item !== undefined) {
        normalized.itemId = normalized.item;
      }
      return normalized;
    }
    return body;
  },
  z.object({
    itemId: z
      .string({ error: 'Equipment item is required' })
      .trim()
      .min(1, { error: 'Equipment item is required' }),
    borrowerName: z
      .string({ error: 'Borrower name is required' })
      .trim()
      .min(1, { error: 'Borrower name is required' })
      .max(100, { error: 'Borrower name must be 100 characters or fewer' }),
    borrowerContact: z
      .string({ error: 'Borrower contact must be text' })
      .trim()
      .max(120, { error: 'Borrower contact must be 120 characters or fewer' })
      .optional()
      .default(''),
    quantity: positiveIntSchema('Quantity', 1, 100000),
    dueDate: z
      .string({ error: 'Due date is required' })
      .trim()
      .min(1, { error: 'Due date is required' })
      .refine((value) => isValidDateString(value), {
        error: 'Due date must be a valid YYYY-MM-DD date',
      })
      .refine((value) => value >= getTodayUtcString(), {
        error: 'Due date cannot be in the past',
      }),
  })
);

export const listLoansQuerySchema = z.object({
  status: z.enum(['active', 'overdue', 'returned']).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(10),
});

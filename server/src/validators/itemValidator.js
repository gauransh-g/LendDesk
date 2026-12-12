import { z } from 'zod';

function positiveIntSchema(label, min = 1, max = 100000) {
  return z.preprocess(
    (val) => (val === '' || val === null ? undefined : val),
    z.coerce
      .number({ error: `${label} is required` })
      .int({ error: `${label} must be a whole number` })
      .min(min, { error: `${label} must be at least ${min}` })
      .max(max, { error: `${label} cannot exceed ${max}` })
  );
}

export const createItemSchema = z.object({
  name: z
    .string({ error: 'Item name is required' })
    .trim()
    .min(1, { error: 'Item name is required' })
    .max(100, { error: 'Item name must be 100 characters or fewer' }),
  category: z
    .string({ error: 'Category is required' })
    .trim()
    .min(1, { error: 'Category is required' })
    .max(60, { error: 'Category must be 60 characters or fewer' }),
  totalQty: positiveIntSchema('Total quantity', 1, 100000),
});

export const updateItemSchema = z
  .object({
    name: z
      .string({ error: 'Item name must be text' })
      .trim()
      .min(1, { error: 'Item name is required' })
      .max(100, { error: 'Item name must be 100 characters or fewer' })
      .optional(),
    category: z
      .string({ error: 'Category must be text' })
      .trim()
      .min(1, { error: 'Category is required' })
      .max(60, { error: 'Category must be 60 characters or fewer' })
      .optional(),
    totalQty: positiveIntSchema('Total quantity', 1, 100000).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    error: 'Provide at least one field to update',
  });

export const listItemsQuerySchema = z.object({
  search: z.string().trim().max(100).optional().default(''),
  category: z.string().trim().max(60).optional().default(''),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(10),
});

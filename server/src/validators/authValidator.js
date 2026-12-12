import { z } from 'zod';

const emailSchema = z
  .string({ error: 'Email is required' })
  .trim()
  .min(1, { error: 'Email is required' })
  .toLowerCase()
  .pipe(z.email({ error: 'Enter a valid email address' }));

export const registerSchema = z.object({
  name: z
    .string({ error: 'Name is required' })
    .trim()
    .min(2, { error: 'Name must be at least 2 characters' })
    .max(80, { error: 'Name must be 80 characters or fewer' }),
  email: emailSchema,
  password: z
    .string({ error: 'Password is required' })
    .min(8, { error: 'Password must be at least 8 characters' })
    .max(72, { error: 'Password must be 72 characters or fewer' }),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z
    .string({ error: 'Password is required' })
    .min(1, { error: 'Password is required' })
    .max(72, { error: 'Password must be 72 characters or fewer' }),
});

import { z } from 'zod';

export function positiveIntSchema(label, min = 1, max = 100000) {
  return z.preprocess(
    (val) => (val === '' || val === null ? undefined : val),
    z.coerce
      .number({ error: `${label} is required` })
      .int({ error: `${label} must be a whole number` })
      .min(min, { error: `${label} must be at least ${min}` })
      .max(max, { error: `${label} cannot exceed ${max}` })
  );
}

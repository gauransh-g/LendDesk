/**
 * Returns today's date in UTC as YYYY-MM-DD.
 */
export function getTodayUtcString() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Checks that a string is a valid calendar date in YYYY-MM-DD format.
 */
export function isValidDateString(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

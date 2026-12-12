/**
 * Escapes RegExp metacharacters so user search input is treated as literal text.
 */
export function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

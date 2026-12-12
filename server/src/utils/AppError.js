/**
 * Operational application error carrying an HTTP status code, machine-readable
 * error code, message, and optional validation/context details.
 */
export class AppError extends Error {
  constructor(statusCode, code, message, details = null) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

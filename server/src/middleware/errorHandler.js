import { AppError } from '../utils/AppError.js';

const ALLOWED_STATUS_CODES = new Set([400, 401, 404, 409, 500]);

function formatErrorBody(code, message, details = null) {
  return {
    error: {
      code,
      message,
      details,
    },
  };
}

/**
 * Forwards unmatched routes as a standardized 404 AppError.
 */
export function notFoundHandler(req, _res, next) {
  next(new AppError(404, 'NOT_FOUND', `Route ${req.method} ${req.originalUrl} not found`));
}

/**
 * Central Express 5 error handler returning { error: { code, message, details } }
 * without ever exposing stack traces.
 */
export function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    const status = ALLOWED_STATUS_CODES.has(err.statusCode) ? err.statusCode : 500;
    return res.status(status).json(formatErrorBody(err.code, err.message, err.details));
  }

  if (err.type === 'entity.parse.failed' || (err instanceof SyntaxError && err.status === 400)) {
    return res
      .status(400)
      .json(formatErrorBody('INVALID_JSON', 'Malformed JSON request body', null));
  }

  if (err.type === 'entity.too.large') {
    return res
      .status(400)
      .json(formatErrorBody('PAYLOAD_TOO_LARGE', 'Request body exceeds size limit', null));
  }

  if (err.name === 'ZodError' && Array.isArray(err.issues)) {
    const fieldErrors = {};
    for (const issue of err.issues) {
      const key = issue.path.length > 0 ? issue.path.join('.') : '_root';
      if (!fieldErrors[key]) {
        fieldErrors[key] = issue.message;
      }
    }
    return res
      .status(400)
      .json(formatErrorBody('VALIDATION_ERROR', 'Validation failed', fieldErrors));
  }

  if (err.name === 'ValidationError' && err.errors) {
    const fieldErrors = {};
    for (const [field, validationError] of Object.entries(err.errors)) {
      fieldErrors[field] = validationError.message;
    }
    return res
      .status(400)
      .json(formatErrorBody('VALIDATION_ERROR', 'Validation failed', fieldErrors));
  }

  if (err.name === 'CastError') {
    return res
      .status(400)
      .json(formatErrorBody('INVALID_ID', `Invalid value for ${err.path}`, null));
  }

  if (err.code === 11000) {
    const duplicateFields = err.keyValue ? Object.keys(err.keyValue) : null;
    return res
      .status(409)
      .json(
        formatErrorBody('CONFLICT', 'A record with that value already exists', duplicateFields)
      );
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error('Unhandled error:', err.message);
  }

  return res.status(500).json(formatErrorBody('INTERNAL_ERROR', 'Internal server error', null));
}

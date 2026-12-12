import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { AUTH_COOKIE_NAME, verifyAuthToken } from '../utils/jwt.js';
import { toSafeUser } from '../services/authService.js';

/**
 * Verifies the JWT cookie and attaches the authenticated owner to req.user.
 */
export async function requireAuth(req, _res, next) {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (!token) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
  }

  let payload;
  try {
    payload = verifyAuthToken(token);
  } catch {
    return next(new AppError(401, 'UNAUTHORIZED', 'Invalid or expired session'));
  }

  if (!payload?.sub || !mongoose.isValidObjectId(payload.sub)) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Invalid or expired session'));
  }

  const user = await User.findById(payload.sub).select('_id name email').lean();
  if (!user) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
  }

  req.user = toSafeUser(user);
  return next();
}

import { loginSchema, registerSchema } from '../validators/authValidator.js';
import { loginUser, registerUser } from '../services/authService.js';
import { AUTH_COOKIE_NAME, getAuthCookieOptions, getClearAuthCookieOptions } from '../utils/jwt.js';

export async function register(req, res) {
  const input = registerSchema.parse(req.body ?? {});
  const { user, token } = await registerUser(input);

  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
  res.status(201).json({ user });
}

export async function login(req, res) {
  const input = loginSchema.parse(req.body ?? {});
  const { user, token } = await loginUser(input);

  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
  res.status(200).json({ user });
}

export function logout(_req, res) {
  res.clearCookie(AUTH_COOKIE_NAME, getClearAuthCookieOptions());
  res.status(200).json({ message: 'Logged out' });
}

export function me(req, res) {
  res.status(200).json({ user: req.user });
}

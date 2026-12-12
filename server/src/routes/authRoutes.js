import { Router } from 'express';
import { login, logout, me, register } from '../controllers/authController.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { createAuthRateLimiter } from '../middleware/rateLimiters.js';

const router = Router();
const authLimiter = createAuthRateLimiter({
  limit: process.env.NODE_ENV === 'test' ? 100 : 25,
});

router.post('/register', authLimiter, register);
router.post('/login', authLimiter, login);
router.post('/logout', logout);
router.get('/me', requireAuth, me);

export default router;

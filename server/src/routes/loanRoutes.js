import { Router } from 'express';
import { create, list, markReturned } from '../controllers/loanController.js';
import { requireAuth } from '../middleware/requireAuth.js';

const router = Router();

router.use(requireAuth);

router.get('/', list);
router.post('/', create);
router.patch('/:id/return', markReturned);

export default router;

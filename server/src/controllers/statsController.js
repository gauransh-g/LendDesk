import { getDashboardStats } from '../services/statsService.js';

export async function getStats(req, res) {
  const stats = await getDashboardStats(req.user.id);
  res.status(200).json(stats);
}

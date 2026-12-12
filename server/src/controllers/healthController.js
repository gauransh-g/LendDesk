import { getDbStatus } from '../config/db.js';

/**
 * Reports service health and current MongoDB connection state.
 */
export function getHealth(_req, res) {
  res.status(200).json({
    status: 'ok',
    database: getDbStatus(),
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
}

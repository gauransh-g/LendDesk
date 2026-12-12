import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { seedDemoData } from './services/seedService.js';

async function runSeed() {
  try {
    await connectDB(env.mongoUri);
    const summary = await seedDemoData();
    console.log(
      `Seed complete for ${summary.email} (new user: ${summary.createdUser}, new items: ${summary.createdItems}, new loans: ${summary.createdLoans})`
    );
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}

runSeed();

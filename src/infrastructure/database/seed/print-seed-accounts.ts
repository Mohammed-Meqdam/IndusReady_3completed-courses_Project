/**
 * `npm run seed`: prints the demo logins. With DATA_SOURCE=memory the API seeds
 * itself at startup (SeedService), so there is nothing to write. A real
 * database seed arrives with Prisma in Phase 8.
 */
import { DEMO_PASSWORD, SEED_ACCOUNTS } from './seed-data';

console.log('\nIndusReady demo accounts (synthetic, development only)');
console.log('Loaded automatically at startup when DATA_SOURCE=memory.\n');
console.table(
  SEED_ACCOUNTS.map(({ email, role, status, note }) => ({ email, role, status, note })),
);
console.log(`Password for every account: ${DEMO_PASSWORD}\n`);

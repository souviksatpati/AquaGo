import 'dotenv/config';
import { connectWithRetry, prisma } from '../repositories/prisma/client.js';

async function main() {
  try {
    await connectWithRetry();
    console.log('OK');
  } catch (err: any) {
    console.error('Database check failed:', err?.message || 'Unknown error');
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect().catch(() => {});
  }
}

main();

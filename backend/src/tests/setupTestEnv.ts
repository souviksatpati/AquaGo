import dotenv from 'dotenv';
import { assertSafeTestDatabase } from '../utils/dbSafety.js';

dotenv.config();

// Isolate all backend tests into a separate Postgres schema ("test")
// or DATABASE_URL_TEST so real production/dev data is never touched.
if (process.env.DATABASE_URL_TEST) {
  process.env.DATABASE_URL = process.env.DATABASE_URL_TEST;
} else if (process.env.DATABASE_URL) {
  try {
    const url = new URL(process.env.DATABASE_URL);
    url.searchParams.set('schema', 'test');
    process.env.DATABASE_URL = url.toString();
  } catch {
    const sep = process.env.DATABASE_URL.includes('?') ? '&' : '?';
    if (!process.env.DATABASE_URL.includes('schema=')) {
      process.env.DATABASE_URL = `${process.env.DATABASE_URL}${sep}schema=test`;
    }
  }
}

assertSafeTestDatabase('Vitest backend test suite');

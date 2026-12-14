/**
 * Database safety guards to ensure tests and destructive scripts
 * NEVER run against production or the main Neon schema.
 */

export function isTestDatabaseUrl(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    const schema = parsed.searchParams.get('schema');
    if (schema === 'test' || schema?.startsWith('test_')) return true;
    const dbName = parsed.pathname.replace(/^\//, '').toLowerCase();
    if (dbName.includes('test')) return true;
    return false;
  } catch {
    return url.includes('schema=test');
  }
}

export function assertNotProductionDestructive(operationName: string): void {
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      `SAFETY BLOCK: Refusing to run "${operationName}" when NODE_ENV=production.`
    );
  }
}

export function assertSafeTestDatabase(operationName: string): void {
  assertNotProductionDestructive(operationName);
  if (!isTestDatabaseUrl(process.env.DATABASE_URL)) {
    throw new Error(
      `SAFETY BLOCK: Refusing to run "${operationName}" because DATABASE_URL does not target a test schema (?schema=test) or test database.`
    );
  }
}

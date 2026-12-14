import { app } from './app.js';
import { config } from './config/index.js';
import { connectWithRetry } from './repositories/prisma/client.js';
import { runSeed } from './seed/seed.js';

async function bootstrap() {
  // Handle Neon auto-suspend cold start with retry/backoff
  try {
    await connectWithRetry();
  } catch (err) {
    console.error('Database connection failed after retries:', err instanceof Error ? err.message : 'Unknown error');
  }

  // Idempotently ensure owner account and default SiteSettings exist
  try {
    await runSeed();
  } catch (err) {
    console.warn('Seed initialization error (ignoring if already seeded):', err instanceof Error ? err.message : err);
  }

  app.listen(config.port, () => {
    console.log(`AquaGo Backend API listening on port ${config.port} (${config.nodeEnv})`);
  });
}

bootstrap();

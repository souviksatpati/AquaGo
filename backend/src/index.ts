import { app } from './app.js';
import { config } from './config/index.js';
import { runSeed } from './seed/seed.js';

async function bootstrap() {
  // Ensure seed data and admin account exist
  try {
    await runSeed();
  } catch (err) {
    console.warn('Seed initialization error (ignoring if already seeded):', err);
  }

  app.listen(config.port, () => {
    console.log(`===============================================`);
    console.log(`  AquaGo Backend API Server Running!           `);
    console.log(`  Port: ${config.port}                         `);
    console.log(`  URL:  http://localhost:${config.port}/api/v1 `);
    console.log(`===============================================`);
  });
}

bootstrap();

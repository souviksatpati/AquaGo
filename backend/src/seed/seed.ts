// ═══════════════════════════════════════════════════════════════════
//  AquaGo – Clean Foundation Database Seed (Admin + SiteSettings ONLY)
// ═══════════════════════════════════════════════════════════════════

import bcrypt from 'bcryptjs';
import { prisma } from '../repositories/prisma/client.js';
import { config } from '../config/index.js';

export async function runSeed() {
  console.log('Seeding AquaGo foundation database...');

  // 1. Seed Owner/Admin account strictly from environment variables (ADMIN_ID & ADMIN_PASSWORD)
  const adminId = config.adminId.toLowerCase();
  const adminPassword = config.adminPassword;

  if (adminId && adminPassword) {
    const adminHash = await bcrypt.hash(adminPassword, 10);

    // Remove any old default admin@aquago.in if ADMIN_ID has changed
    // Idempotent owner bootstrap:
    // - In dev/production: create the Owner row ONLY if no ADMIN exists in Neon yet,
    //   so any email/password changes made directly in Neon are preserved.
    // - In Vitest test runs: sync the test ADMIN row to env credentials.
    const existingAdmin = await prisma.user.findFirst({ where: { role: 'ADMIN' } });
    if (!existingAdmin) {
      await prisma.user.create({
        data: {
          email: adminId,
          passwordHash: adminHash,
          name: 'AquaGo Owner',
          phone: '+91 98765 00001',
          role: 'ADMIN',
        },
      });
      console.log('✓ Owner/Admin account created in database');
    } else if (process.env.VITEST) {
      await prisma.user.update({
        where: { id: existingAdmin.id },
        data: { email: adminId, name: 'AquaGo Owner', passwordHash: adminHash },
      });
      console.log('✓ Owner/Admin account synced from environment variables');
    } else {
      console.log('✓ Owner/Admin account already exists in database (preserving DB details)');
    }
  } else {
    console.warn('⚠ ADMIN_ID or ADMIN_PASSWORD not set in .env; skipping admin seed.');
  }

  // 2. Seed Default SiteSettings
  await prisma.siteSettings.upsert({
    where: { id: 'site_settings' },
    update: {},
    create: {
      id: 'site_settings',
      businessName: 'AquaGo',
      phone: '+91 98765 43210',
      email: null,
      address: 'Sarenga, Bankura, West Bengal – 722150',
      businessHoursText: '6:00 AM – 10:00 PM (All 7 Days)',
      deliveryZones: ['722150', 'Bankura', 'Sarenga'],
      maxActiveOrdersPerPartner: 3,
      timezone: 'Asia/Kolkata',
    },
  });

  console.log('✓ Default SiteSettings ready (business hours: 6:00 AM – 10:00 PM)');
  console.log('🎉 Foundation database seed complete with zero dummy data.');
}

// Allow direct CLI execution ONLY when run as `tsx src/seed/seed.ts`
const isDirectRun =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1]?.replace(/\\/g, '/').endsWith('/seed.ts');

if (isDirectRun && !process.env.VITEST) {
  runSeed()
    .then(async () => {
      await prisma.$disconnect();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('Seed error:', err);
      await prisma.$disconnect();
      process.exit(1);
    });
}

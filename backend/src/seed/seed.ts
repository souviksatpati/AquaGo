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
    if (adminId !== 'admin@aquago.in') {
      await prisma.user.deleteMany({
        where: { email: 'admin@aquago.in', role: 'ADMIN' },
      }).catch(() => { });
    }

    await prisma.user.upsert({
      where: { email: adminId },
      update: {
        name: 'AquaGo Owner',
        role: 'ADMIN',
        passwordHash: adminHash,
      },
      create: {
        email: adminId,
        passwordHash: adminHash,
        name: 'AquaGo Owner',
        phone: '+91 98765 00001',
        role: 'ADMIN',
      },
    });
    console.log('✓ Owner/Admin account synced from environment variables');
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

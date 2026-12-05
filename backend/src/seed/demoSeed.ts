// ═══════════════════════════════════════════
//  AquaGo – Optional Demo Seed Script (Development/Test Only)
// ═══════════════════════════════════════════

import bcrypt from 'bcryptjs';
import { prisma } from '../repositories/prisma/client.js';
import { productRepo, userRepo, partnerRepo } from '../repositories/index.js';

export async function runDemoSeed(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('DEMO_SEED_FORBIDDEN: Demo seed cannot be run in production environment.');
  }

  console.log('Seeding demo catalogue and test accounts...');

  // 1. PRODUCTS
  const demoProducts = [
    {
      id: 'prod-20l',
      name: '20L Mineral Water Jar',
      size: '20L',
      description: '10-stage RO+UV purified water in hygienic food-grade jar.',
      pricePaise: 6000, // ₹60.00
      initialStock: 60,
      minStock: 15,
      imageUrl: '/uploads/products/jar-20l.png',
    },
    {
      id: 'prod-10l',
      name: '10L Pure Water Jar',
      size: '10L',
      description: 'Compact 10-litre jar with easy-carry handle.',
      pricePaise: 4000, // ₹40.00
      initialStock: 30,
      minStock: 10,
      imageUrl: '/uploads/products/jar-10l.png',
    },
    {
      id: 'prod-5l',
      name: '5L Mineral Bottle',
      size: '5L',
      description: 'Convenient 5L bottle for kitchens, picnics, or travel.',
      pricePaise: 2500, // ₹25.00
      initialStock: 40,
      minStock: 10,
      imageUrl: '/uploads/products/bottle-5l.png',
    },
    {
      id: 'prod-20l-cold',
      name: '20L Chilled Water Jar',
      size: '20L',
      description: 'Insulated pre-chilled refreshing pure mineral water.',
      pricePaise: 8000, // ₹80.00
      initialStock: 25,
      minStock: 5,
      imageUrl: '/uploads/products/jar-20l-cold.png',
    },
  ];

  for (const p of demoProducts) {
    const existing = await productRepo.findById(p.id);
    if (!existing) {
      await productRepo.create(p);
      console.log(`✓ Product added: ${p.name}`);
    }
  }

  // 2. DEMO CUSTOMER: rahul@gmail.com / Rahul@123
  const rahulEmail = 'rahul@gmail.com';
  const rahulHash = await bcrypt.hash('Rahul@123', 10);
  const existingRahul = await userRepo.findByEmail(rahulEmail);

  if (!existingRahul) {
    const rahulUser = await prisma.user.create({
      data: {
        id: 'cust-rahul',
        email: rahulEmail,
        passwordHash: rahulHash,
        name: 'Rahul Sen',
        phone: '+91 98765 44001',
        role: 'CUSTOMER',
        customerProfile: {
          create: {
            address: 'House 14, Main Road, Sarenga',
            city: 'Bankura',
            pincode: '722150',
            emptyJarsOwed: 1,
          },
        },
        addresses: {
          create: {
            label: 'Home',
            houseFlat: 'House 14',
            street: 'Main Road',
            area: 'Sarenga',
            city: 'Bankura',
            pincode: '722150',
            phone: '+91 98765 44001',
            isDefault: true,
          },
        },
      },
    });
    console.log(`✓ Demo Customer created: ${rahulUser.email} (Rahul@123)`);
  }

  // 3. DEMO DELIVERY PARTNER: ramesh.partner@aquago.in / Partner@123
  const rameshEmail = 'ramesh.partner@aquago.in';
  const rameshHash = await bcrypt.hash('Partner@123', 10);
  const existingRamesh = await partnerRepo.findByEmail(rameshEmail);

  if (!existingRamesh) {
    const rameshUser = await prisma.user.create({
      data: {
        id: 'part-ramesh',
        email: rameshEmail,
        passwordHash: rameshHash,
        name: 'Ramesh Kumar',
        phone: '+91 98765 43210',
        role: 'DELIVERY_PARTNER',
        partnerProfile: {
          create: {
            name: 'Ramesh Kumar',
            mobile: '+91 98765 43210',
            email: rameshEmail,
            address: 'Main Road, Sarenga Bazar, Bankura',
            status: 'APPROVED',
            isActive: true,
            isOnline: true,
            cashInHandPaise: 0,
            rating: 5.0,
            totalDeliveries: 12,
          },
        },
      },
    });
    console.log(`✓ Demo Partner created: ${rameshUser.email} (Partner@123, Online)`);
  }

  console.log('🎉 Demo data seeded successfully.');
}

runDemoSeed()
  .then(async () => {
    await prisma.$disconnect();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error('Demo seed error:', err.message);
    await prisma.$disconnect();
    process.exit(1);
  });

// ═══════════════════════════════════════════
//  AquaGo – API v1 Master Router
// ═══════════════════════════════════════════

import { Router } from 'express';
import { authRouter } from './authRoutes.js';
import { customerRouter } from './customerRoutes.js';
import { dealerRouter } from './dealerRoutes.js';
import { partnerRouter } from './partnerRoutes.js';
import { adminRouter } from './adminRoutes.js';
import { settingsRepo, productRepo, prisma } from '../repositories/index.js';
import { getPaymentMethodsAvailability } from '../services/paymentProvider.js';

export const v1Router = Router();

// Public Health Check
v1Router.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'AquaGo API Server',
    version: '2.0.0',
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

// Public Payment Methods Availability
v1Router.get('/payment-methods', (_req, res) => {
  res.json({ paymentMethods: getPaymentMethodsAvailability() });
});

// Public Website Settings (business info, zones, contact, hours)
v1Router.get('/settings', async (_req, res) => {
  try {
    const settings = await settingsRepo.getSettings();
    res.json({ settings });
  } catch {
    res.status(500).json({ error: 'Failed to retrieve site settings' });
  }
});

// Public Product List
v1Router.get('/products', async (_req, res) => {
  try {
    const products = await productRepo.list(true);
    res.json({ products });
  } catch {
    res.status(500).json({ error: 'Failed to retrieve products' });
  }
});

// Public Product Image (served from PostgreSQL ProductImage table)
v1Router.get('/images/:id', async (req, res) => {
  try {
    const img = await prisma.productImage.findUnique({
      where: { id: req.params.id },
      select: { data: true, contentType: true, sizeBytes: true, sha256: true },
    });
    if (!img) {
      res.status(404).json({ error: 'Image not found' });
      return;
    }

    const etag = `"${img.sha256}"`;
    res.setHeader('Content-Type', img.contentType);
    res.setHeader('Content-Length', String(img.sizeBytes));
    res.setHeader('ETag', etag);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');

    if (req.headers['if-none-match'] === etag) {
      res.status(304).end();
      return;
    }

    res.send(Buffer.from(img.data));
  } catch {
    res.status(500).json({ error: 'Failed to load image' });
  }
});

// Mounted Sub-Routers
v1Router.use('/auth', authRouter);
v1Router.use('/customer', customerRouter);
v1Router.use('/dealer', dealerRouter);
v1Router.use('/partner', partnerRouter);
v1Router.use('/admin', adminRouter);

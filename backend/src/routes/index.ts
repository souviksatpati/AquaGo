// ═══════════════════════════════════════════
//  AquaGo – API v1 Master Router
// ═══════════════════════════════════════════

import { Router } from 'express';
import { authRouter } from './authRoutes.js';
import { customerRouter } from './customerRoutes.js';
import { dealerRouter } from './dealerRoutes.js';
import { partnerRouter } from './partnerRoutes.js';
import { adminRouter } from './adminRoutes.js';
import { settingsRepo, productRepo } from '../repositories/index.js';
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

// Mounted Sub-Routers
v1Router.use('/auth', authRouter);
v1Router.use('/customer', customerRouter);
v1Router.use('/dealer', dealerRouter);
v1Router.use('/partner', partnerRouter);
v1Router.use('/admin', adminRouter);

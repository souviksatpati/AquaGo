// ═══════════════════════════════════════════
//  AquaGo – Customer Routes
// ═══════════════════════════════════════════

import { Router } from 'express';
import { customerController } from '../controllers/customerController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

export const customerRouter = Router();

// Public catalogue and menu
customerRouter.get('/menu', (req, res) => customerController.getMenu(req, res));
customerRouter.get('/products', (req, res) => customerController.getMenu(req, res));
customerRouter.get('/catalog', (req, res) => customerController.getMenu(req, res));

// Customer Protected Routes
customerRouter.use(authenticate, requireRole('customer'));

// Profile & Password
customerRouter.get('/profile', (req, res) => customerController.getProfile(req, res));
customerRouter.put('/profile', (req, res) => customerController.updateProfile(req, res));
customerRouter.put('/password', (req, res) => customerController.changePassword(req, res));

// Address CRUD
customerRouter.get('/addresses', (req, res) => customerController.getAddresses(req, res));
customerRouter.post('/addresses', (req, res) => customerController.createAddress(req, res));
customerRouter.post('/addresses/merge-duplicates', (req, res) => customerController.mergeDuplicateAddresses(req, res));
customerRouter.put('/addresses/:id', (req, res) => customerController.updateAddress(req, res));
customerRouter.delete('/addresses/:id', (req, res) => customerController.deleteAddress(req, res));
customerRouter.post('/addresses/:id/default', (req, res) => customerController.setDefaultAddress(req, res));

// Orders
customerRouter.post('/orders', (req, res) => customerController.createOrder(req, res));
customerRouter.get('/orders', (req, res) => customerController.getOrders(req, res));
customerRouter.get('/orders/:id', (req, res) => customerController.getOrderById(req, res));
customerRouter.post('/orders/:id/cancel', (req, res) => customerController.cancelOrder(req, res));

// Bills
customerRouter.get('/bills', (req, res) => customerController.getBills(req, res));

// In-App Notifications
customerRouter.get('/notifications', (req, res) => customerController.getNotifications(req, res));
customerRouter.put('/notifications/:id/read', (req, res) => customerController.markNotificationRead(req, res));
customerRouter.put('/notifications/read-all', (req, res) => customerController.markAllNotificationsRead(req, res));

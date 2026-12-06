// ═══════════════════════════════════════════
//  AquaGo – Delivery Partner Routes
// ═══════════════════════════════════════════

import { Router } from 'express';
import { partnerController } from '../controllers/partnerController.js';
import { authenticate, requireRole } from '../middleware/auth.js';

export const partnerRouter = Router();

partnerRouter.use(authenticate, requireRole('partner'));

// Dashboard & Profile
partnerRouter.get('/dashboard', (req, res) => partnerController.getDashboard(req, res));
partnerRouter.get('/profile', (req, res) => partnerController.getProfile(req, res));
partnerRouter.put('/profile', (req, res) => partnerController.updateProfile(req, res));

// Online Status Toggle
partnerRouter.post('/toggle-online', (req, res) => partnerController.toggleOnlineStatus(req, res));
partnerRouter.post('/online', (req, res) => partnerController.toggleOnlineStatus(req, res));

// Orders
partnerRouter.get('/orders/my', (req, res) => partnerController.getMyOrders(req, res));
partnerRouter.get('/orders/mine', (req, res) => partnerController.getMyOrders(req, res));
partnerRouter.get('/orders', (req, res) => partnerController.getMyOrders(req, res));

partnerRouter.post('/orders/:id/accept', (req, res) => partnerController.acceptOrder(req, res));
partnerRouter.post('/orders/:id/reject', (req, res) => partnerController.rejectOrder(req, res));
partnerRouter.post('/orders/:id/start', (req, res) => partnerController.startDelivery(req, res));
partnerRouter.post('/orders/:id/deliver', (req, res) => partnerController.completeDelivery(req, res));

// Notifications
partnerRouter.get('/notifications', (req, res) => partnerController.getNotifications(req, res));
partnerRouter.put('/notifications/:id/read', (req, res) => partnerController.markNotificationRead(req, res));
partnerRouter.put('/notifications/read-all', (req, res) => partnerController.markAllNotificationsRead(req, res));

// ═══════════════════════════════════════════
//  AquaGo – Delivery Partner Routes
// ═══════════════════════════════════════════

import { Router, type Response, type NextFunction } from 'express';
import { partnerController } from '../controllers/partnerController.js';
import { authenticate, requireRole, type AuthenticatedRequest } from '../middleware/auth.js';
import { partnerRepo } from '../repositories/index.js';

export const partnerRouter = Router();

partnerRouter.use(authenticate, requireRole('partner'));

async function requireApprovedPartner(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const partner = await partnerRepo.findById(req.user!.id);
  if (!partner) {
    res.status(404).json({ error: 'Partner account not found.' });
    return;
  }
  const status = String(partner.status || 'pending').toLowerCase();
  if (status === 'pending') {
    res.status(403).json({ error: 'Your delivery partner application is waiting for owner approval.' });
    return;
  }
  if (status === 'rejected') {
    res.status(403).json({ error: 'Your delivery partner application was rejected. Please update your details and re-apply.' });
    return;
  }
  if (status === 'suspended' || partner.isActive === false) {
    res.status(403).json({ error: 'Your delivery partner account is suspended or deactivated. Please contact the owner.' });
    return;
  }
  next();
}

// Profile & Re-apply (accessible to pending/rejected/approved partners)
partnerRouter.get('/profile', (req, res) => partnerController.getProfile(req, res));
partnerRouter.put('/profile', (req, res) => partnerController.updateProfile(req, res));
partnerRouter.post('/reapply', (req, res) => partnerController.reapply(req, res));

// Dashboard, Online Status & Orders (approved & active partners only)
partnerRouter.get('/dashboard', requireApprovedPartner, (req, res) => partnerController.getDashboard(req, res));
partnerRouter.post('/toggle-online', requireApprovedPartner, (req, res) => partnerController.toggleOnlineStatus(req, res));
partnerRouter.post('/online', requireApprovedPartner, (req, res) => partnerController.toggleOnlineStatus(req, res));

partnerRouter.get('/orders/my', requireApprovedPartner, (req, res) => partnerController.getMyOrders(req, res));
partnerRouter.get('/orders/mine', requireApprovedPartner, (req, res) => partnerController.getMyOrders(req, res));
partnerRouter.get('/orders', requireApprovedPartner, (req, res) => partnerController.getMyOrders(req, res));

partnerRouter.post('/orders/:id/accept', requireApprovedPartner, (req, res) => partnerController.acceptOrder(req, res));
partnerRouter.post('/orders/:id/reject', requireApprovedPartner, (req, res) => partnerController.rejectOrder(req, res));
partnerRouter.post('/orders/:id/start', requireApprovedPartner, (req, res) => partnerController.startDelivery(req, res));
partnerRouter.post('/orders/:id/deliver', requireApprovedPartner, (req, res) => partnerController.completeDelivery(req, res));

// Notifications
partnerRouter.get('/notifications', (req, res) => partnerController.getNotifications(req, res));
partnerRouter.put('/notifications/:id/read', (req, res) => partnerController.markNotificationRead(req, res));
partnerRouter.put('/notifications/read-all', (req, res) => partnerController.markAllNotificationsRead(req, res));

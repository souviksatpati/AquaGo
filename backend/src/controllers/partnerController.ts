// ═══════════════════════════════════════════
//  AquaGo – Delivery Partner Operations Controller
// ═══════════════════════════════════════════

import type { Response } from 'express';
import { z } from 'zod';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { orderService } from '../services/orderService.js';
import { assignmentService } from '../services/assignmentService.js';
import { partnerRepo, orderRepo, notificationRepo, auditRepo, prisma } from '../repositories/index.js';
import type { PartnerUser } from '../types/index.js';

export class PartnerController {
  // ─── 1. DASHBOARD & PROFILE ───
  async getDashboard(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const partner = (await partnerRepo.findById(req.user!.id)) || (req.user as PartnerUser);
      const myOrders = await orderRepo.list({ partnerId: partner.id });

      const nowKolkata = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
      const todayDelivered = myOrders.filter(
        (o) => o.status === 'DELIVERED' && o.deliveredAt && new Date(o.deliveredAt).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) === nowKolkata
      );

      const activeOrders = myOrders.filter((o) =>
        ['ASSIGNED', 'ACCEPTED', 'OUT_FOR_DELIVERY'].includes(o.status)
      );

      res.json({
        partner: {
          id: partner.id,
          name: partner.name,
          phone: partner.phone,
          status: partner.status,
          address: partner.address || partner.homeAddress,
          isOnline: partner.isOnline,
          isActive: partner.isActive,
          rating: partner.rating,
          totalDeliveries: partner.totalDeliveries,
          cashInHandPaise: partner.cashInHandPaise,
          cashInHand: (partner.cashInHandPaise || 0) / 100,
        },
        stats: {
          todayDeliveriesCount: todayDelivered.length,
          activeOrdersCount: activeOrders.length,
          cashInHandPaise: partner.cashInHandPaise,
          cashInHandINR: (partner.cashInHandPaise || 0) / 100,
        },
        activeOrders,
      });
    } catch (err: any) {
      res.status(err.statusCode || 500).json({ error: err.message });
    }
  }

  async getProfile(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const partner = await partnerRepo.findById(req.user!.id);
      if (!partner) {
        res.status(404).json({ error: 'Partner not found' });
        return;
      }
      const { passwordHash, ...safePartner } = partner as any;
      res.json({ partner: safePartner });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  async updateProfile(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const schema = z.object({
        name: z.string().min(2).optional(),
        phone: z.string().min(10).optional(),
        address: z.string().optional(),
        homeAddress: z.string().optional(),
        homeLat: z.number().optional(),
        homeLng: z.number().optional(),
      });
      const data = schema.parse(req.body);
      const updated = await partnerRepo.update(req.user!.id, data);
      res.json({ message: 'Profile updated successfully', partner: updated });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  }

  async reapply(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const partner = await partnerRepo.findById(req.user!.id);
      if (!partner) {
        res.status(404).json({ error: 'Partner account not found.' });
        return;
      }
      const status = String(partner.status || '').toLowerCase();
      if (status !== 'rejected') {
        res.status(400).json({ error: 'Only rejected applications can re-apply.' });
        return;
      }

      const schema = z.object({
        name: z.string().trim().min(2, 'Full name must be at least 2 characters.'),
        phone: z.string().trim().min(10, 'Please enter a valid 10-digit mobile number.'),
        homeAddress: z.string().trim().min(4, 'Please enter your complete home address.'),
        homeLat: z.number().optional(),
        homeLng: z.number().optional(),
      });
      const data = schema.parse(req.body);

      const updated = await partnerRepo.update(partner.id, {
        name: data.name,
        phone: data.phone,
        homeAddress: data.homeAddress,
        address: data.homeAddress,
        homeLat: data.homeLat,
        homeLng: data.homeLng,
        status: 'pending',
        rejectionReason: null as any,
        isActive: false,
        isOnline: false,
      });

      auditRepo.record({
        action: 'PARTNER_REAPPLIED',
        entityType: 'partner',
        entityId: partner.id,
        details: `Partner ${data.name} updated details and re-applied`,
        performedBy: partner.email,
        userId: partner.id,
      }).catch(() => {});

      res.json({ message: 'Application re-submitted for owner approval.', partner: updated });
    } catch (err: any) {
      const msg = err instanceof z.ZodError ? err.issues[0]?.message || 'Invalid details' : err.message;
      res.status(400).json({ error: msg });
    }
  }

  async toggleOnlineStatus(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const partner = await partnerRepo.findById(req.user!.id);
      if (!partner) {
        res.status(404).json({ error: 'Partner not found' });
        return;
      }

      const newStatus = typeof req.body.isOnline === 'boolean' ? req.body.isOnline : !partner.isOnline;
      const updated = await partnerRepo.update(partner.id, { isOnline: newStatus });

      if (newStatus) {
        // Came online -> auto process any orders waiting in PENDING_ASSIGNMENT queue!
        await assignmentService.processPendingQueue().catch(() => { });
      } else {
        // Went offline -> return any unaccepted ASSIGNED orders to the queue!
        await assignmentService.returnUnacceptedOrdersToQueue(partner.id, 'Partner Went Offline').catch(() => { });
      }

      res.json({
        message: `Status updated: You are now ${newStatus ? 'ONLINE' : 'OFFLINE'}`,
        isOnline: newStatus,
        partner: updated,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  // ─── 2. PARTNER ORDERS ───
  async getMyOrders(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const orders = await orderRepo.list({ partnerId: req.user!.id });
      res.json({ orders });
    } catch (err: any) {
      res.status(err.statusCode || 500).json({ error: err.message });
    }
  }

  async acceptOrder(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const order = await orderService.partnerAcceptOrder(req.params.id, req.user!.id);
      res.json({ message: 'Order accepted successfully', order });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message });
    }
  }

  async rejectOrder(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const order = await orderService.partnerRejectOrder(
        req.params.id,
        req.user!.id,
        req.body.reason
      );
      res.json({ message: 'Order rejected and returned to queue', order });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message });
    }
  }

  async startDelivery(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const order = await orderService.partnerStartDelivery(req.params.id, req.user!.id);
      res.json({ message: 'Order out for delivery', order });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message });
    }
  }

  async completeDelivery(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      if (req.body.cashCollected === false) {
        res.status(400).json({ error: 'Please confirm cash has been collected before marking COD order delivered.' });
        return;
      }
      const order = await orderService.partnerCompleteDelivery(
        req.params.id,
        req.user!.id,
        req.body.deliveryCode
      );
      res.json({ message: 'Order delivered successfully', order });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message });
    }
  }

  // ─── 3. NOTIFICATIONS ───
  async getNotifications(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const notifications = await notificationRepo.listForRecipient('DELIVERY_PARTNER', req.user!.id);
      res.json({ notifications });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  async markNotificationRead(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      await notificationRepo.markAsRead(req.params.id);
      res.json({ message: 'Notification marked as read' });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  async markAllNotificationsRead(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const count = await notificationRepo.markAllAsRead('DELIVERY_PARTNER', req.user!.id);
      res.json({ message: 'All notifications marked as read', count });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }
}

export const partnerController = new PartnerController();

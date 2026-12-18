// ═══════════════════════════════════════════
//  AquaGo – Operations Admin Controller
// ═══════════════════════════════════════════

import type { Response, Request } from 'express';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { orderService } from '../services/orderService.js';
import { assignmentService } from '../services/assignmentService.js';
import { authService } from '../services/authService.js';
import { reportingService } from '../services/reportingService.js';
import { storageProvider } from '../services/storageProvider.js';
import {
  orderRepo,
  partnerRepo,
  productRepo,
  stockRepo,
  settingsRepo,
  auditRepo,
  notificationRepo,
  userRepo,
  prisma,
} from '../repositories/index.js';
import type { PartnerStatus, OrderStatus, Product } from '../types/index.js';
import { BadRequestError, NotFoundError } from '../utils/errors.js';

export class AdminController {
  // ─── 1. DASHBOARD & REVENUE ───
  async getDashboard(_req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const [stats, recentOrders, allPartners, needsActionOrders, inventory] = await Promise.all([
        orderService.getRevenueAndStats(),
        orderRepo.list({ limit: 10 }),
        partnerRepo.list(),
        orderRepo.listPendingAssignmentQueue(),
        stockRepo.getInventory(),
      ]);

      const pendingPartners = allPartners.filter((p) => String(p.status).toLowerCase() === 'pending');
      const activePartners = allPartners.filter(
        (p) => String(p.status).toLowerCase() === 'approved' && p.isActive !== false
      );
      const lowStockAlertsCount = inventory.filter((i) => i.quantity <= i.minStock).length;

      res.json({
        stats: {
          ...stats,
          unassignedOrdersAlertCount: needsActionOrders.length,
          pendingPartnersCount: pendingPartners.length,
          activePartnersCount: activePartners.length,
          lowStockAlertsCount,
        },
        recentOrders,
        needsActionOrders,
        pendingPartners,
        availablePartners: activePartners,
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  async getRevenueStats(_req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const stats = await orderService.getRevenueAndStats();
      res.json(stats);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  async getPayments(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const payments = await prisma.payment.findMany({
        include: {
          order: {
            select: {
              orderNumber: true,
              customerId: true,
              deliveryAddress: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });
      res.json({ payments });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  // ─── 2. ORDERS MANAGEMENT ───
  async getOrders(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { status, search, partnerId, customerId } = req.query;
      const orders = await orderRepo.list({
        status: status as OrderStatus | undefined,
        search: search as string | undefined,
        partnerId: partnerId as string | undefined,
        customerId: customerId as string | undefined,
      });
      res.json({ orders });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  async getNeedsActionQueue(_req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const orders = await orderRepo.listPendingAssignmentQueue();
      res.json({ orders });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  async getOrderById(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const order = await orderRepo.findById(req.params.id);
      if (!order) throw new NotFoundError('Order not found.');
      res.json({ order });
    } catch (err: any) {
      res.status(err.statusCode || 500).json({ error: err.message });
    }
  }

  async assignPartnerToOrder(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const { partnerId } = req.body;
      if (!partnerId) throw new BadRequestError('partnerId is required.');

      const order = await orderService.adminAssignPartner(
        req.params.id,
        partnerId,
        req.user?.name || 'Admin'
      );

      auditRepo.record({
        action: 'ORDER_ASSIGNED',
        entityType: 'order',
        entityId: order.id,
        details: `Order #${order.orderNumber} manually assigned to partner ${partnerId}`,
        performedBy: req.user!.email,
        userId: req.user!.id,
      }).catch(() => { });

      res.json({ message: 'Order assigned to partner', order });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message });
    }
  }

  async cancelOrder(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const order = await orderService.cancelOrder(
        req.params.id,
        req.user!.id,
        'admin',
        req.body.reason || 'Cancelled by Operations Admin'
      );

      auditRepo.record({
        action: 'ORDER_CANCELLED',
        entityType: 'order',
        entityId: order.id,
        details: `Order #${order.orderNumber} cancelled by admin. Stock restored.`,
        performedBy: req.user!.email,
        userId: req.user!.id,
      }).catch(() => { });

      res.json({ message: 'Order cancelled and stock restored', order });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message });
    }
  }

  // ─── 3. PRODUCTS CRUD (WITH IMAGE UPLOAD) ───
  async getProducts(_req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const products = await productRepo.list(false);
      res.json({ products });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  async createProduct(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const schema = z.object({
        name: z.string().min(2, 'Product name is required'),
        size: z.string().optional(),
        description: z.string().optional(),
        pricePaise: z.coerce.number().int().positive().optional(),
        price: z.coerce.number().positive().optional(),
        initialStock: z.coerce.number().int().min(0).default(0),
        minStock: z.coerce.number().int().min(0).default(10),
      });

      const data = schema.parse(req.body);
      const pricePaise = data.pricePaise || Math.round((data.price || 0) * 100);
      if (!pricePaise || pricePaise <= 0) {
        throw new BadRequestError('Valid product price is required.');
      }

      let imageUrl: string | undefined = undefined;
      if (req.file) {
        const stored = await storageProvider.saveProductImage(req.file);
        imageUrl = stored.url;
      } else if (req.body.imageUrl) {
        imageUrl = req.body.imageUrl;
      }

      const product = await productRepo.create({
        name: data.name,
        size: data.size,
        description: data.description,
        pricePaise,
        initialStock: data.initialStock,
        minStock: data.minStock,
        imageUrl,
      });

      auditRepo.record({
        action: 'PRODUCT_CREATED',
        entityType: 'product',
        entityId: product.id,
        details: `Product "${product.name}" created with price ₹${(pricePaise / 100).toFixed(2)} and initial stock ${data.initialStock}`,
        performedBy: req.user!.email,
        userId: req.user!.id,
      }).catch(() => { });

      res.status(201).json({ message: 'Product created successfully', product });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message });
    }
  }

  async updateProduct(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const prodId = req.params.id;
      const existing = await productRepo.findById(prodId);
      if (!existing) throw new NotFoundError('Product not found.');

      const updates: any = {};
      if (req.body.name !== undefined) updates.name = req.body.name;
      if (req.body.size !== undefined) updates.size = req.body.size;
      if (req.body.description !== undefined) updates.description = req.body.description;
      if (req.body.pricePaise !== undefined) updates.pricePaise = Number(req.body.pricePaise);
      if (req.body.price !== undefined && req.body.pricePaise === undefined) {
        updates.pricePaise = Math.round(Number(req.body.price) * 100);
      }
      if (req.body.dealerPricePaise !== undefined) {
        updates.dealerPricePaise = req.body.dealerPricePaise === null ? null : Number(req.body.dealerPricePaise);
      }
      updates.changedBy = req.user!.email;
      if (req.body.isActive !== undefined) updates.isActive = req.body.isActive === 'true' || req.body.isActive === true;
      if (req.body.minStock !== undefined) updates.minStock = Number(req.body.minStock);
      if (req.body.stockQty !== undefined) updates.stockQty = Number(req.body.stockQty);

      if (req.file) {
        const stored = await storageProvider.saveProductImage(req.file);
        updates.imageUrl = stored.url;
      } else if (req.body.imageUrl) {
        updates.imageUrl = req.body.imageUrl;
      }

      const updated = await productRepo.update(prodId, updates);

      auditRepo.record({
        action: 'PRODUCT_UPDATED',
        entityType: 'product',
        entityId: prodId,
        details: `Product "${updated?.name}" updated`,
        performedBy: req.user!.email,
        userId: req.user!.id,
      }).catch(() => { });

      res.json({ message: 'Product updated successfully', product: updated });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message });
    }
  }

  async deleteProduct(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const success = await productRepo.delete(req.params.id);
      if (!success) throw new NotFoundError('Product not found or cannot be deleted.');

      auditRepo.record({
        action: 'PRODUCT_DELETED',
        entityType: 'product',
        entityId: req.params.id,
        details: `Product ${req.params.id} deleted by admin`,
        performedBy: req.user!.email,
        userId: req.user!.id,
      }).catch(() => { });

      res.json({ message: 'Product deleted successfully' });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message });
    }
  }

  async adjustProductStock(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const schema = z.object({
        change: z.number().int(),
        reason: z.string().min(1, 'Reason is required'),
      });
      const data = schema.parse(req.body);

      const result = await stockRepo.adjustStock(
        req.params.id,
        data.change,
        data.reason,
        req.user?.name || 'Admin',
        data.change >= 0 ? 'ADJUSTMENT' : 'DAMAGE'
      );

      auditRepo.record({
        action: 'STOCK_ADJUSTED',
        entityType: 'stock',
        entityId: req.params.id,
        details: `Stock changed by ${data.change} (reason: ${data.reason}). New total: ${result.quantity}`,
        performedBy: req.user!.email,
        userId: req.user!.id,
      }).catch(() => { });

      res.json({ message: 'Stock adjusted successfully', result });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message });
    }
  }

  // ─── 4. STOCK & MOVEMENTS ───
  async getStockSummary(_req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const inventory = await stockRepo.getInventory();
      res.json({ inventory });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  async getMovements(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const result = await stockRepo.listMovements({
        productId: req.query.productId as string,
        limit: Number(req.query.limit || 50),
        offset: Number(req.query.offset || 0),
      });
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  // ─── 5. PARTNERS FLEET & APPROVALS ───
  async getPartners(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const status = req.query.status ? (String(req.query.status).toUpperCase() as PartnerStatus) : undefined;
      const [partners, activeOrders] = await Promise.all([
        partnerRepo.list(status),
        prisma.order.findMany({
          where: { status: { in: ['ASSIGNED', 'ACCEPTED', 'OUT_FOR_DELIVERY'] } },
          select: { partnerId: true },
        }),
      ]);

      const workloadMap = new Map<string, number>();
      for (const o of activeOrders) {
        if (o.partnerId) {
          workloadMap.set(o.partnerId, (workloadMap.get(o.partnerId) || 0) + 1);
        }
      }

      const enriched = partners.map((p) => ({
        ...p,
        activeOrdersCount: workloadMap.get(p.id) || 0,
      }));
      res.json({ partners: enriched });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  async createPartner(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const schema = z.object({
        name: z.string().min(2),
        phone: z.string().min(10),
        email: z.string().email(),
        password: z.string().min(6),
        address: z.string().optional(),
        status: z.enum(['PENDING', 'APPROVED']).default('APPROVED'),
      });
      const data = schema.parse(req.body);

      const passwordHash = await bcrypt.hash(data.password, 10);
      const partner = await partnerRepo.create({
        id: `part-${Date.now().toString(36)}`,
        name: data.name,
        phone: data.phone,
        email: data.email,
        passwordHash,
        role: 'partner',
        status: data.status as any,
        address: data.address || '',
        homeAddress: data.address || '',
        isActive: true,
        isOnline: false,
        rating: 5.0,
        totalDeliveries: 0,
        cashInHandPaise: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      auditRepo.record({
        action: 'PARTNER_CREATED',
        entityType: 'partner',
        entityId: partner.id,
        details: `Partner ${partner.name} (${partner.phone}) registered by admin`,
        performedBy: req.user!.email,
        userId: req.user!.id,
      }).catch(() => { });

      res.status(201).json({ message: 'Delivery partner registered', partner });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message });
    }
  }

  async updatePartner(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const updated = await partnerRepo.update(req.params.id, req.body);
      if (!updated) throw new NotFoundError('Partner not found.');
      res.json({ message: 'Partner details updated', partner: updated });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message });
    }
  }

  async approvePartner(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const updated = await partnerRepo.update(req.params.id, {
        status: 'approved',
        isActive: true,
      });
      if (!updated) throw new NotFoundError('Partner not found.');

      auditRepo.record({
        action: 'PARTNER_APPROVED',
        entityType: 'partner',
        entityId: updated.id,
        details: `Partner ${updated.name} approved by admin`,
        performedBy: req.user!.email,
        userId: req.user!.id,
      }).catch(() => { });

      // Trigger queue in case partner was already set online
      if (updated.isOnline) {
        assignmentService.processPendingQueue().catch(() => { });
      }

      res.json({ message: 'Partner approved successfully', partner: updated });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message });
    }
  }

  async rejectPartner(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const reason = String(req.body.reason || '').trim();
      if (!reason) {
        throw new BadRequestError('Rejection reason is required.');
      }
      const updated = await partnerRepo.update(req.params.id, {
        status: 'rejected',
        rejectionReason: reason,
        isActive: false,
        isOnline: false,
      });
      if (!updated) throw new NotFoundError('Partner not found.');

      auditRepo.record({
        action: 'PARTNER_REJECTED',
        entityType: 'partner',
        entityId: updated.id,
        details: `Partner ${updated.name} rejected: ${reason}`,
        performedBy: req.user!.email,
        userId: req.user!.id,
      }).catch(() => { });

      res.json({ message: 'Partner application rejected', partner: updated });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message });
    }
  }

  async suspendPartner(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const updated = await partnerRepo.update(req.params.id, {
        status: 'suspended',
        isActive: false,
        isOnline: false,
      });
      if (!updated) throw new NotFoundError('Partner not found.');

      // Return their ASSIGNED unaccepted orders to queue!
      await assignmentService.returnUnacceptedOrdersToQueue(updated.id, 'Partner Suspended');

      auditRepo.record({
        action: 'PARTNER_SUSPENDED',
        entityType: 'partner',
        entityId: updated.id,
        details: `Partner ${updated.name} suspended by admin`,
        performedBy: req.user!.email,
        userId: req.user!.id,
      }).catch(() => { });

      res.json({ message: 'Partner suspended', partner: updated });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message });
    }
  }

  async reactivatePartner(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const updated = await partnerRepo.update(req.params.id, {
        status: 'approved',
        isActive: true,
      });
      if (!updated) throw new NotFoundError('Partner not found.');

      auditRepo.record({
        action: 'PARTNER_REACTIVATED',
        entityType: 'partner',
        entityId: updated.id,
        details: `Partner ${updated.name} reactivated by admin`,
        performedBy: req.user!.email,
        userId: req.user!.id,
      }).catch(() => { });

      if (updated.isOnline) {
        assignmentService.processPendingQueue().catch(() => { });
      }

      res.json({ message: 'Partner reactivated', partner: updated });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message });
    }
  }

  // ─── 6. SITE SETTINGS ───
  async getSettings(_req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const settings = await settingsRepo.getSettings();
      res.json({ settings });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  async updateSettings(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const updated = await settingsRepo.updateSettings(req.body);

      auditRepo.record({
        action: 'SETTINGS_UPDATED',
        entityType: 'settings',
        entityId: 'site_settings',
        details: 'Site configuration updated',
        performedBy: req.user!.email,
        userId: req.user!.id,
      }).catch(() => { });

      res.json({ message: 'Settings saved successfully', settings: updated });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  }

  // ─── 7. OWNER PROFILE & PASSWORD ───
  async getProfile(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const user = await userRepo.findById(req.user!.id);
      if (!user) throw new NotFoundError('User not found.');
      const { passwordHash, ...safeUser } = user as any;
      res.json({ user: safeUser });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  async changePassword(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const schema = z.object({
        currentPassword: z.string().min(1, 'Current password is required'),
        newPassword: z.string().min(6, 'New password must be at least 6 characters'),
      });
      const { currentPassword, newPassword } = schema.parse(req.body);
      await authService.changePassword(req.user!.id, currentPassword, newPassword);

      auditRepo.record({
        action: 'PASSWORD_CHANGED',
        entityType: 'user',
        entityId: req.user!.id,
        details: 'Admin password changed',
        performedBy: req.user!.email,
        userId: req.user!.id,
      }).catch(() => { });

      res.json({ message: 'Password changed successfully' });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message });
    }
  }

  // ─── 8. AUDIT LOGS ───
  async getAuditLogs(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const result = await auditRepo.list({
        entityType: req.query.entityType as string,
        action: req.query.action as string,
        limit: Number(req.query.limit || 50),
        offset: Number(req.query.offset || 0),
      });
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  // ─── 9. DEALER MANAGEMENT & WHOLESALE PRICING ───
  async getDealerPrices(_req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const products = await productRepo.list(false);
      res.json({
        products: products.map((p) => ({
          id: p.id,
          name: p.name,
          size: p.size,
          retailPricePaise: p.pricePaise,
          dealerPricePaise: p.dealerPricePaise ?? null,
          isActive: p.isActive,
        })),
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  async bulkUpdateDealerPrices(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const schema = z.object({
        items: z
          .array(
            z.object({
              productId: z.string().min(1),
              dealerPricePaise: z.number().int().min(0).nullable(),
            })
          )
          .min(1),
      });
      const { items } = schema.parse(req.body);
      const updated = [];
      for (const item of items) {
        const resProd = await productRepo.update(item.productId, {
          dealerPricePaise: item.dealerPricePaise,
          changedBy: req.user!.email,
        } as any);
        if (resProd) updated.push(resProd);
      }
      res.json({ message: 'Dealer prices updated', products: updated });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message });
    }
  }

  async updateProductDealerPrice(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const schema = z.object({
        dealerPricePaise: z.number().int().min(0).nullable(),
      });
      const { dealerPricePaise } = schema.parse(req.body);
      const updated = await productRepo.update(req.params.id, {
        dealerPricePaise,
        changedBy: req.user!.email,
      } as any);
      if (!updated) throw new NotFoundError('Product not found.');
      res.json({ message: 'Dealer price updated', product: updated });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message });
    }
  }

  async getProductPriceHistory(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const history = await prisma.productPriceHistory.findMany({
        where: { productId: req.params.id },
        orderBy: { createdAt: 'desc' },
      });
      res.json({ history });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  async getDealers(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const status = req.query.status ? String(req.query.status).toUpperCase() : undefined;
      const dealers = await (userRepo as any).listDealers(status);
      res.json({
        dealers: dealers.map((d: any) => {
          const { passwordHash, ...safe } = d;
          return safe;
        }),
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  private async resolveDealerUserId(idOrProfileId: string): Promise<string | null> {
    const byUser = await prisma.user.findUnique({ where: { id: idOrProfileId }, select: { id: true, role: true } });
    if (byUser && byUser.role === 'DEALER') return byUser.id;
    const byProfile = await prisma.dealerProfile.findUnique({ where: { id: idOrProfileId }, select: { userId: true } });
    return byProfile?.userId ?? null;
  }

  async approveDealer(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const userId = await this.resolveDealerUserId(req.params.id);
      if (!userId) throw new NotFoundError('Dealer not found.');
      const updated = await userRepo.update(userId, { status: 'APPROVED', rejectionReason: null } as any);
      if (!updated) throw new NotFoundError('Dealer not found.');
      const { passwordHash, ...safe } = updated as any;

      auditRepo.record({
        action: 'DEALER_APPROVED',
        entityType: 'dealer',
        entityId: userId,
        details: `Dealer ${safe.businessName || safe.name} approved`,
        performedBy: req.user!.email,
        userId: req.user!.id,
      }).catch(() => { });

      res.json({ message: 'Dealer approved', dealer: safe });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message });
    }
  }

  async rejectDealer(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const userId = await this.resolveDealerUserId(req.params.id);
      if (!userId) throw new NotFoundError('Dealer not found.');
      const reason = String(req.body?.reason || '').trim() || 'Not approved';
      const updated = await userRepo.update(userId, {
        status: 'REJECTED',
        rejectionReason: reason,
      } as any);
      if (!updated) throw new NotFoundError('Dealer not found.');
      const { passwordHash, ...safe } = updated as any;

      auditRepo.record({
        action: 'DEALER_REJECTED',
        entityType: 'dealer',
        entityId: userId,
        details: `Dealer ${safe.businessName || safe.name} rejected: ${reason}`,
        performedBy: req.user!.email,
        userId: req.user!.id,
      }).catch(() => { });

      res.json({ message: 'Dealer rejected', dealer: safe });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message });
    }
  }

  async suspendDealer(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const userId = await this.resolveDealerUserId(req.params.id);
      if (!userId) throw new NotFoundError('Dealer not found.');
      const updated = await userRepo.update(userId, { status: 'SUSPENDED' } as any);
      if (!updated) throw new NotFoundError('Dealer not found.');
      const { passwordHash, ...safe } = updated as any;

      auditRepo.record({
        action: 'DEALER_SUSPENDED',
        entityType: 'dealer',
        entityId: userId,
        details: `Dealer ${safe.businessName || safe.name} suspended`,
        performedBy: req.user!.email,
        userId: req.user!.id,
      }).catch(() => { });

      res.json({ message: 'Dealer suspended', dealer: safe });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message });
    }
  }

  async reactivateDealer(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const userId = await this.resolveDealerUserId(req.params.id);
      if (!userId) throw new NotFoundError('Dealer not found.');
      const updated = await userRepo.update(userId, { status: 'APPROVED', rejectionReason: null } as any);
      if (!updated) throw new NotFoundError('Dealer not found.');
      const { passwordHash, ...safe } = updated as any;

      auditRepo.record({
        action: 'DEALER_REACTIVATED',
        entityType: 'dealer',
        entityId: userId,
        details: `Dealer ${safe.businessName || safe.name} reactivated`,
        performedBy: req.user!.email,
        userId: req.user!.id,
      }).catch(() => { });

      res.json({ message: 'Dealer reactivated', dealer: safe });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message });
    }
  }

  // ─── 10. REPORTING (IST Asia/Kolkata) ───
  async getReportSummary(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const summary = await reportingService.getSummary({
        range: req.query.range as string,
        from: req.query.from as string,
        to: req.query.to as string,
        orderType: req.query.orderType as string,
      });
      res.json(summary);
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message });
    }
  }

  async getReportOrders(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const report = await reportingService.getOrders({
        range: req.query.range as string,
        from: req.query.from as string,
        to: req.query.to as string,
        orderType: req.query.orderType as string,
        status: req.query.status as string,
        page: Number(req.query.page || 1),
        limit: Number(req.query.limit || 20),
      });
      res.json(report);
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message });
    }
  }

  async getPartnersPerformance(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const data = await reportingService.getPartnerPerformance({
        range: req.query.range as string,
        from: req.query.from as string,
        to: req.query.to as string,
      });
      res.json(data);
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message });
    }
  }
}

export const adminController = new AdminController();

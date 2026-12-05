import type { Response } from 'express';
import { z } from 'zod';
import { prisma } from '../repositories/prisma/client.js';
import { orderService } from '../services/orderService.js';
import { billRepo } from '../repositories/index.js';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import type { DealerUser } from '../types/index.js';
import { ForbiddenError } from '../utils/errors.js';

export class DealerController {
  async getProfile(req: AuthenticatedRequest, res: Response): Promise<void> {
    const dealer = req.user as DealerUser;
    const { passwordHash, ...safeDealer } = dealer as any;
    res.json({ dealer: safeDealer });
  }

  async getProducts(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const dealer = req.user as DealerUser;
      if (String(dealer.status).toUpperCase() !== 'APPROVED') {
        throw new ForbiddenError('Dealer account is pending approval. Wholesale pricing is hidden until approved.');
      }

      const products = await prisma.product.findMany({
        where: {
          isActive: true,
          dealerPricePaise: { not: null },
        },
        include: { stock: true },
        orderBy: { createdAt: 'asc' },
      });

      res.json({
        products: products.map((p) => ({
          id: p.id,
          name: p.name,
          size: p.size,
          description: p.description,
          imageUrl: p.imageUrl,
          retailPricePaise: p.pricePaise,
          dealerPricePaise: p.dealerPricePaise!,
          dealerPrice: p.dealerPricePaise! / 100,
          stockQty: p.stock?.quantity ?? 0,
          isActive: p.isActive,
        })),
      });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message });
    }
  }

  async createOrder(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const schema = z.object({
        deliveryAddress: z.string().min(3, 'Delivery address is required').optional(),
        deliveryArea: z.string().optional(),
        pincode: z.string().min(4).optional(),
        latitude: z.number().optional(),
        longitude: z.number().optional(),
        deliveryLat: z.number().optional(),
        deliveryLng: z.number().optional(),
        accuracyMeters: z.number().optional(),
        locationCapturedAt: z.string().optional(),
        deliveryDate: z.string().optional(),
        items: z
          .array(
            z.object({
              productId: z.string().min(1),
              quantity: z.number().int().min(1),
            })
          )
          .min(1, 'At least one item is required'),
        paymentMethod: z.enum(['COD', 'ONLINE', 'cod', 'online']).default('COD'),
        notes: z.string().optional(),
        idempotencyKey: z.string().optional(),
      });

      const data = schema.parse(req.body);
      const dealer = req.user as DealerUser;

      const order = await orderService.createCustomerOrder({
        customerId: dealer.id,
        orderType: 'DEALER',
        orderedByUserId: dealer.id,
        deliveryAddress: data.deliveryAddress || dealer.businessAddress || 'Dealer Business Address',
        deliveryArea: data.deliveryArea || 'Central',
        pincode: data.pincode || '722150',
        latitude: data.latitude ?? data.deliveryLat,
        longitude: data.longitude ?? data.deliveryLng,
        accuracyMeters: data.accuracyMeters,
        locationCapturedAt: data.locationCapturedAt,
        deliveryDate: data.deliveryDate,
        items: data.items,
        paymentMethod: data.paymentMethod,
        notes: data.notes,
        idempotencyKey: data.idempotencyKey,
        actor: `${dealer.businessName} (${dealer.contactName})`,
      });

      res.status(201).json({
        message: 'Wholesale order placed successfully',
        order,
      });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message });
    }
  }

  async getOrders(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const orders = await orderService.getCustomerOrders(req.user!.id);
      res.json({ orders });
    } catch (err: any) {
      res.status(err.statusCode || 500).json({ error: err.message });
    }
  }

  async getOrderById(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const order = await orderService.getCustomerOrderById(req.params.id, req.user!.id);
      res.json({ order });
    } catch (err: any) {
      res.status(err.statusCode || 404).json({ error: err.message });
    }
  }

  async getBills(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const bills = await billRepo.listByCustomer(req.user!.id);
      res.json({ bills });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }
}

export const dealerController = new DealerController();

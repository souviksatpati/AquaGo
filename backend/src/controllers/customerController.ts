// ═══════════════════════════════════════════
//  AquaGo – Customer Controller (Clean Production)
// ═══════════════════════════════════════════

import type { Response, Request } from 'express';
import { z } from 'zod';
import type { AuthenticatedRequest } from '../middleware/auth.js';
import { orderService } from '../services/orderService.js';
import { authService } from '../services/authService.js';
import { productRepo, userRepo, billRepo, notificationRepo, prisma } from '../repositories/index.js';
import type { CustomerUser } from '../types/index.js';
import { BadRequestError, NotFoundError } from '../utils/errors.js';
import { validateCoordinates } from '../utils/location.js';

export class CustomerController {
  // ─── 1. PUBLIC MENU & PRODUCTS ───
  async getMenu(_req: Request, res: Response): Promise<void> {
    try {
      const activeProducts = await productRepo.list(true);
      res.json({ products: activeProducts });
    } catch (err: any) {
      res.status(err.statusCode || 500).json({ error: err.message });
    }
  }

  // ─── 2. PROFILE & PASSWORD ───
  async getProfile(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const user = (await userRepo.findById(req.user!.id)) as CustomerUser;
      if (!user) throw new NotFoundError('User not found');
      const { passwordHash, ...safeUser } = user as any;
      res.json({ user: safeUser });
    } catch (err: any) {
      res.status(err.statusCode || 500).json({ error: err.message });
    }
  }

  async updateProfile(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const schema = z.object({
        name: z.string().min(2).optional(),
        phone: z.string().min(10).optional(),
        address: z.string().optional(),
        city: z.string().optional(),
        pincode: z.string().optional(),
      });
      const data = schema.parse(req.body);
      const updated = await userRepo.update(req.user!.id, data);
      res.json({ message: 'Profile updated successfully', user: updated });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message });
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
      res.json({ message: 'Password changed successfully' });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message });
    }
  }

  // ─── 3. ADDRESS CRUD ───
  async getAddresses(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const addresses = await prisma.address.findMany({
        where: { userId: req.user!.id },
        orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
      });
      res.json({ addresses });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }

  async createAddress(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const schema = z.object({
        label: z.string().default('Home'),
        houseFlat: z.string().min(1, 'House/Flat is required'),
        street: z.string().optional().default(''),
        area: z.string().optional().default(''),
        city: z.string().default('Bankura'),
        pincode: z.string().min(4, 'Valid pincode required'),
        phone: z.string().optional(),
        lat: z.number().optional(),
        lng: z.number().optional(),
        latitude: z.number().optional(),
        longitude: z.number().optional(),
        accuracyMeters: z.number().optional(),
        locationCapturedAt: z.string().optional(),
        isDefault: z.boolean().optional(),
      });
      const data = schema.parse(req.body);

      const locCheck = validateCoordinates({
        latitude: data.latitude ?? data.lat,
        longitude: data.longitude ?? data.lng,
        accuracyMeters: data.accuracyMeters,
        locationCapturedAt: data.locationCapturedAt,
      });
      if (!locCheck.ok) {
        res.status(400).json({ error: locCheck.error });
        return;
      }

      const existingAddresses = await prisma.address.findMany({
        where: { userId: req.user!.id },
        orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
      });

      const norm = (s?: string | null) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
      const haversineMeters = (lat1: number, lng1: number, lat2: number, lng2: number) => {
        const toRad = (deg: number) => (deg * Math.PI) / 180;
        const R = 6371000;
        const dLat = toRad(lat2 - lat1);
        const dLng = toRad(lng2 - lng1);
        const a =
          Math.sin(dLat / 2) ** 2 +
          Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
        return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      };

      const targetLat = locCheck.value.latitude;
      const targetLng = locCheck.value.longitude;

      const duplicate = existingAddresses.find((a) => {
        const sameTextAndPin =
          norm(a.houseFlat) === norm(data.houseFlat) &&
          norm(a.area) === norm(data.area) &&
          norm(a.pincode) === norm(data.pincode);
        if (sameTextAndPin) return true;
        const aLat = a.latitude ?? a.lat;
        const aLng = a.longitude ?? a.lng;
        if (
          typeof targetLat === 'number' &&
          typeof targetLng === 'number' &&
          typeof aLat === 'number' &&
          typeof aLng === 'number'
        ) {
          return haversineMeters(aLat, aLng, targetLat, targetLng) <= 100;
        }
        return false;
      });

      const shouldBeDefault = existingAddresses.length === 0 || Boolean(data.isDefault);

      if (shouldBeDefault) {
        await prisma.address.updateMany({
          where: { userId: req.user!.id },
          data: { isDefault: false },
        });
      }

      if (duplicate) {
        const updated = await prisma.address.update({
          where: { id: duplicate.id },
          data: {
            label: data.label,
            houseFlat: data.houseFlat,
            street: data.street,
            area: data.area,
            city: data.city,
            pincode: data.pincode,
            phone: data.phone || duplicate.phone || req.user!.phone,
            lat: targetLat ?? duplicate.lat,
            lng: targetLng ?? duplicate.lng,
            latitude: targetLat ?? duplicate.latitude,
            longitude: targetLng ?? duplicate.longitude,
            accuracyMeters: locCheck.value.accuracyMeters ?? duplicate.accuracyMeters,
            locationCapturedAt: locCheck.value.locationCapturedAt ?? duplicate.locationCapturedAt,
            isDefault: shouldBeDefault || duplicate.isDefault,
          },
        });
        res.status(200).json({ message: 'Existing nearby address updated', address: updated, deduplicated: true });
        return;
      }

      const address = await prisma.address.create({
        data: {
          userId: req.user!.id,
          label: data.label,
          houseFlat: data.houseFlat,
          street: data.street,
          area: data.area,
          city: data.city,
          pincode: data.pincode,
          phone: data.phone || req.user!.phone,
          lat: locCheck.value.latitude,
          lng: locCheck.value.longitude,
          latitude: locCheck.value.latitude,
          longitude: locCheck.value.longitude,
          accuracyMeters: locCheck.value.accuracyMeters,
          locationCapturedAt: locCheck.value.locationCapturedAt,
          isDefault: shouldBeDefault,
        },
      });

      res.status(201).json({ message: 'Address added successfully', address });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  }

  async updateAddress(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const addr = await prisma.address.findFirst({
        where: { id: req.params.id, userId: req.user!.id },
      });
      if (!addr) throw new NotFoundError('Address not found.');

      if (req.body.isDefault) {
        await prisma.address.updateMany({
          where: { userId: req.user!.id },
          data: { isDefault: false },
        });
      }

      const locCheck = validateCoordinates({
        latitude: req.body.latitude ?? req.body.lat,
        longitude: req.body.longitude ?? req.body.lng,
        accuracyMeters: req.body.accuracyMeters,
        locationCapturedAt: req.body.locationCapturedAt,
      });
      if (!locCheck.ok) {
        res.status(400).json({ error: locCheck.error });
        return;
      }

      const updated = await prisma.address.update({
        where: { id: req.params.id },
        data: {
          label: req.body.label,
          houseFlat: req.body.houseFlat,
          street: req.body.street,
          area: req.body.area,
          city: req.body.city,
          pincode: req.body.pincode,
          phone: req.body.phone,
          lat: locCheck.value.latitude ?? req.body.lat,
          lng: locCheck.value.longitude ?? req.body.lng,
          ...(locCheck.value.latitude !== null
            ? {
              latitude: locCheck.value.latitude,
              longitude: locCheck.value.longitude,
              accuracyMeters: locCheck.value.accuracyMeters,
              locationCapturedAt: locCheck.value.locationCapturedAt,
            }
            : {}),
          isDefault: req.body.isDefault,
        },
      });

      res.json({ message: 'Address updated successfully', address: updated });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  }

  async deleteAddress(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const addr = await prisma.address.findFirst({
        where: { id: req.params.id, userId: req.user!.id },
      });
      if (!addr) throw new NotFoundError('Address not found.');

      await prisma.address.delete({ where: { id: req.params.id } });
      res.json({ message: 'Address deleted successfully' });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  }

  async setDefaultAddress(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      await prisma.address.updateMany({
        where: { userId: req.user!.id },
        data: { isDefault: false },
      });
      const updated = await prisma.address.update({
        where: { id: req.params.id },
        data: { isDefault: true },
      });
      res.json({ message: 'Default address updated', address: updated });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  }

  async mergeDuplicateAddresses(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const addresses = await prisma.address.findMany({
        where: { userId: req.user!.id },
        orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
      });

      const norm = (s?: string | null) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
      const haversineMeters = (lat1: number, lng1: number, lat2: number, lng2: number) => {
        const toRad = (deg: number) => (deg * Math.PI) / 180;
        const R = 6371000;
        const dLat = toRad(lat2 - lat1);
        const dLng = toRad(lng2 - lng1);
        const a =
          Math.sin(dLat / 2) ** 2 +
          Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
        return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      };

      const kept: typeof addresses = [];
      const toDeleteIds: string[] = [];

      for (const addr of addresses) {
        const match = kept.find((k) => {
          const sameText =
            norm(k.houseFlat) === norm(addr.houseFlat) &&
            norm(k.area) === norm(addr.area) &&
            norm(k.pincode) === norm(addr.pincode);
          if (sameText) return true;
          const kLat = k.latitude ?? k.lat;
          const kLng = k.longitude ?? k.lng;
          const aLat = addr.latitude ?? addr.lat;
          const aLng = addr.longitude ?? addr.lng;
          if (
            typeof kLat === 'number' &&
            typeof kLng === 'number' &&
            typeof aLat === 'number' &&
            typeof aLng === 'number'
          ) {
            return haversineMeters(kLat, kLng, aLat, aLng) <= 100;
          }
          return false;
        });

        if (match) {
          toDeleteIds.push(addr.id);
        } else {
          kept.push(addr);
        }
      }

      if (toDeleteIds.length > 0) {
        await prisma.address.deleteMany({
          where: { id: { in: toDeleteIds }, userId: req.user!.id },
        });
      }

      res.json({
        message: toDeleteIds.length > 0 ? `Merged ${toDeleteIds.length} duplicate address(es).` : 'No duplicate addresses found.',
        mergedCount: toDeleteIds.length,
        addresses: kept,
      });
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  }

  // ─── 4. ORDERS ───
  async createOrder(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const schema = z.object({
        deliveryAddress: z.string().min(3, 'Delivery address is required'),
        deliveryArea: z.string().optional(),
        pincode: z.string().min(4, 'Pincode is required'),
        deliveryLat: z.number().optional(),
        deliveryLng: z.number().optional(),
        latitude: z.number().optional(),
        longitude: z.number().optional(),
        accuracyMeters: z.number().optional(),
        locationCapturedAt: z.string().optional(),
        deliveryDate: z.string().optional(),
        items: z.array(
          z.object({
            productId: z.string().min(1),
            quantity: z.number().int().min(1),
          })
        ).min(1, 'At least one item is required'),
        paymentMethod: z.enum(['COD', 'ONLINE', 'cod', 'online', 'upi']).default('COD'),
        notes: z.string().optional(),
        idempotencyKey: z.string().optional(),
      });

      const data = schema.parse(req.body);

      const order = await orderService.createCustomerOrder({
        customerId: req.user!.id,
        deliveryAddress: data.deliveryAddress,
        deliveryArea: data.deliveryArea,
        pincode: data.pincode,
        deliveryLat: data.deliveryLat,
        deliveryLng: data.deliveryLng,
        latitude: data.latitude,
        longitude: data.longitude,
        accuracyMeters: data.accuracyMeters,
        locationCapturedAt: data.locationCapturedAt,
        deliveryDate: data.deliveryDate,
        items: data.items,
        paymentMethod: data.paymentMethod,
        notes: data.notes,
        idempotencyKey: data.idempotencyKey,
        actor: req.user!.name,
      });

      res.status(201).json({
        message: 'Order placed successfully',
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
      const bill = await billRepo.findById(order.id) || await prisma.bill.findFirst({ where: { orderId: order.id } });
      res.json({ order, bill });
    } catch (err: any) {
      res.status(err.statusCode || 500).json({ error: err.message });
    }
  }

  async cancelOrder(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const order = await orderService.cancelOrder(
        req.params.id,
        req.user!.id,
        'customer',
        req.body.reason
      );
      res.json({ message: 'Order cancelled successfully', order });
    } catch (err: any) {
      res.status(err.statusCode || 400).json({ error: err.message });
    }
  }

  // ─── 5. BILLS & NOTIFICATIONS ───
  async getBills(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const bills = await billRepo.listByCustomer(req.user!.id);
      res.json({ bills });
    } catch (err: any) {
      res.status(err.statusCode || 500).json({ error: err.message });
    }
  }

  async getNotifications(req: AuthenticatedRequest, res: Response): Promise<void> {
    try {
      const notifications = await notificationRepo.listForRecipient('CUSTOMER', req.user!.id);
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
      const count = await notificationRepo.markAllAsRead('CUSTOMER', req.user!.id);
      res.json({ message: 'All notifications marked as read', count });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  }
}

export const customerController = new CustomerController();

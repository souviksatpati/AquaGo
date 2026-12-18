// ═══════════════════════════════════════════
//  AquaGo – Prisma Order Repository
// ═══════════════════════════════════════════

import { prisma } from './client.js';
import type { IOrderRepo } from '../interfaces.js';
import type { Order, OrderItem, OrderTimelineItem, OrderStatus, PaymentMethod, PaymentStatus } from '../../types/index.js';

export function mapPrismaOrder(o: any): Order {
  const items: OrderItem[] = (o.items || []).map((i: any) => ({
    id: i.id,
    productId: i.productId,
    productName: i.productName,
    quantity: i.quantity,
    pricePaise: i.pricePaise,
    totalPricePaise: i.totalPricePaise,
    pricePerUnit: i.pricePaise / 100,
    totalPrice: i.totalPricePaise / 100,
  }));

  const timeline: OrderTimelineItem[] = (o.timeline || []).map((t: any) => ({
    id: t.id,
    status: t.status as OrderStatus,
    time: t.time instanceof Date ? t.time.toISOString() : String(t.time),
    actor: t.actor,
    note: t.note ?? undefined,
  }));

  const rejectedPartnerIds = Array.isArray(o.rejectedPartnerIds)
    ? o.rejectedPartnerIds
    : typeof o.rejectedPartnerIds === 'string'
      ? JSON.parse(o.rejectedPartnerIds || '[]')
      : [];

  const payment = o.payment
    ? {
      id: o.payment.id,
      orderId: o.payment.orderId,
      method: o.payment.method as PaymentMethod,
      status: o.payment.status as PaymentStatus,
      amountPaise: o.payment.amountPaise,
      paidAt: o.payment.paidAt ? o.payment.paidAt.toISOString() : undefined,
      transactionId: o.payment.transactionId ?? undefined,
      createdAt: o.payment.createdAt.toISOString(),
      updatedAt: o.payment.updatedAt.toISOString(),
    }
    : undefined;

  const lat = o.latitude ?? o.deliveryLat ?? null;
  const lng = o.longitude ?? o.deliveryLng ?? null;
  const mapsDirectionsUrl =
    lat !== null && lat !== undefined && lng !== null && lng !== undefined
      ? `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(o.deliveryAddress || '')}`;

  return {
    id: o.id,
    orderNumber: o.orderNumber,
    idempotencyKey: o.idempotencyKey ?? undefined,
    orderType: (o.orderType || 'CUSTOMER') as any,
    orderedByUserId: o.orderedByUserId ?? o.customerId,
    customerId: o.customerId,
    customerName:
      o.orderType === 'DEALER'
        ? (o.customer?.dealerProfile?.businessName || o.customer?.name || undefined)
        : (o.customer?.name ?? undefined),
    customerPhone:
      o.orderType === 'DEALER'
        ? (o.customer?.dealerProfile?.mobile || o.customer?.phone || undefined)
        : (o.customer?.phone ?? undefined),
    dealerBusinessName: o.customer?.dealerProfile?.businessName ?? undefined,
    dealerContactName: o.customer?.dealerProfile?.contactName ?? undefined,
    deliveryAddress: o.deliveryAddress,
    deliveryArea: o.deliveryArea,
    pincode: o.pincode,
    deliveryLat: lat ?? undefined,
    deliveryLng: lng ?? undefined,
    latitude: lat,
    longitude: lng,
    accuracyMeters: o.accuracyMeters ?? null,
    locationCapturedAt: o.locationCapturedAt
      ? (o.locationCapturedAt instanceof Date ? o.locationCapturedAt.toISOString() : String(o.locationCapturedAt))
      : null,
    mapsDirectionsUrl,
    deliveryDate: o.deliveryDate,
    subtotalPaise: o.subtotalPaise,
    depositPaise: o.depositPaise,
    deliveryFeePaise: o.deliveryFeePaise,
    discountPaise: o.discountPaise,
    totalAmountPaise: o.totalAmountPaise,
    status: o.status as OrderStatus,
    partnerId: o.partnerId ?? undefined,
    partnerName: o.partner?.name ?? undefined,
    partnerPhone: o.partner?.phone ?? undefined,
    rejectedPartnerIds,
    deliveryCode: o.deliveryCode,
    notes: o.notes ?? undefined,
    deliveredAt: o.deliveredAt ? (o.deliveredAt instanceof Date ? o.deliveredAt.toISOString() : String(o.deliveredAt)) : undefined,
    cancelledAt: o.cancelledAt ? (o.cancelledAt instanceof Date ? o.cancelledAt.toISOString() : String(o.cancelledAt)) : undefined,
    cancelReason: o.cancelReason ?? undefined,
    items,
    timeline,
    payment,
    createdAt: o.createdAt instanceof Date ? o.createdAt.toISOString() : String(o.createdAt),
    updatedAt: o.updatedAt instanceof Date ? o.updatedAt.toISOString() : String(o.updatedAt),

    // Legacy aliases
    subtotal: o.subtotalPaise / 100,
    totalAmount: o.totalAmountPaise / 100,
    paymentMode: o.payment?.method as any,
    paymentMethod: o.payment?.method as any,
    paymentStatus: o.payment?.status as any,
    addr: o.deliveryAddress,
    qty: items.reduce((acc, it) => acc + it.quantity, 0),
    total: o.totalAmountPaise / 100,
    phone: o.customer?.phone,
  };
}

export class PrismaOrderRepo implements IOrderRepo {
  async findById(id: string): Promise<Order | null> {
    const o = await prisma.order.findUnique({
      where: { id },
      include: {
        items: true,
        timeline: { orderBy: { time: 'asc' } },
        payment: true,
        customer: { include: { dealerProfile: true } },
        partner: true,
      },
    });
    return o ? mapPrismaOrder(o) : null;
  }

  async findByOrderNumber(orderNumber: string): Promise<Order | null> {
    const o = await prisma.order.findUnique({
      where: { orderNumber },
      include: {
        items: true,
        timeline: { orderBy: { time: 'asc' } },
        payment: true,
        customer: { include: { dealerProfile: true } },
        partner: true,
      },
    });
    return o ? mapPrismaOrder(o) : null;
  }

  async findByIdempotencyKey(idempotencyKey: string): Promise<Order | null> {
    const o = await prisma.order.findUnique({
      where: { idempotencyKey },
      include: {
        items: true,
        timeline: { orderBy: { time: 'asc' } },
        payment: true,
        customer: { include: { dealerProfile: true } },
        partner: true,
      },
    });
    return o ? mapPrismaOrder(o) : null;
  }

  async create(orderData: {
    orderNumber: string;
    idempotencyKey?: string;
    customerId: string;
    deliveryAddress: string;
    deliveryArea: string;
    pincode: string;
    deliveryDate: string;
    subtotalPaise: number;
    depositPaise?: number;
    deliveryFeePaise?: number;
    discountPaise?: number;
    totalAmountPaise: number;
    status?: OrderStatus;
    deliveryCode: string;
    notes?: string;
    paymentMethod: PaymentMethod;
    items: Array<{
      productId: string;
      productName: string;
      quantity: number;
      pricePaise: number;
      totalPricePaise: number;
    }>;
    initialTimelineNote?: string;
    actor?: string;
  }): Promise<Order> {
    const status = orderData.status || 'PENDING_ASSIGNMENT';
    const initialActor = orderData.actor || 'Customer';

    const o = await prisma.order.create({
      data: {
        orderNumber: orderData.orderNumber,
        idempotencyKey: orderData.idempotencyKey || null,
        customerId: orderData.customerId,
        deliveryAddress: orderData.deliveryAddress,
        deliveryArea: orderData.deliveryArea,
        pincode: orderData.pincode,
        deliveryDate: orderData.deliveryDate,
        subtotalPaise: orderData.subtotalPaise,
        depositPaise: orderData.depositPaise || 0,
        deliveryFeePaise: orderData.deliveryFeePaise || 0,
        discountPaise: orderData.discountPaise || 0,
        totalAmountPaise: orderData.totalAmountPaise,
        status: status as any,
        deliveryCode: orderData.deliveryCode,
        notes: orderData.notes,
        items: {
          create: orderData.items.map((it) => ({
            productId: it.productId,
            productName: it.productName,
            quantity: it.quantity,
            pricePaise: it.pricePaise,
            totalPricePaise: it.totalPricePaise,
          })),
        },
        timeline: {
          create: {
            status: status as any,
            actor: initialActor,
            note: orderData.initialTimelineNote || 'Order placed',
          },
        },
        payment: {
          create: {
            method: (String(orderData.paymentMethod).toUpperCase() === 'ONLINE' ? 'ONLINE' : 'COD') as any,
            status: 'PENDING',
            amountPaise: orderData.totalAmountPaise,
          },
        },
      },
      include: {
        items: true,
        timeline: { orderBy: { time: 'asc' } },
        payment: true,
        customer: { include: { dealerProfile: true } },
        partner: true,
      },
    });

    return mapPrismaOrder(o);
  }

  async update(id: string, updates: {
    status?: OrderStatus;
    partnerId?: string | null;
    rejectedPartnerIds?: string[];
    deliveredAt?: string | null;
    cancelledAt?: string | null;
    cancelReason?: string | null;
    notes?: string;
    timelineItem?: {
      status: OrderStatus;
      actor: string;
      note?: string;
    };
    paymentStatus?: PaymentStatus;
    paidAt?: string;
  }): Promise<Order | null> {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({
        where: { id },
        include: { items: true, timeline: true, payment: true },
      });
      if (!existing) return null;

      const data: any = {};
      if (updates.status !== undefined) data.status = updates.status as any;
      if (updates.partnerId !== undefined) data.partnerId = updates.partnerId;
      if (updates.rejectedPartnerIds !== undefined) data.rejectedPartnerIds = updates.rejectedPartnerIds;
      if (updates.deliveredAt !== undefined) {
        data.deliveredAt = updates.deliveredAt ? new Date(updates.deliveredAt) : null;
      }
      if (updates.cancelledAt !== undefined) {
        data.cancelledAt = updates.cancelledAt ? new Date(updates.cancelledAt) : null;
      }
      if (updates.cancelReason !== undefined) data.cancelReason = updates.cancelReason;
      if (updates.notes !== undefined) data.notes = updates.notes;

      if (updates.timelineItem) {
        data.timeline = {
          create: {
            status: updates.timelineItem.status as any,
            actor: updates.timelineItem.actor,
            note: updates.timelineItem.note || null,
          },
        };
      }

      const updated = await tx.order.update({
        where: { id },
        data,
        include: {
          items: true,
          timeline: { orderBy: { time: 'asc' } },
          payment: true,
          customer: { include: { dealerProfile: true } },
          partner: true,
        },
      });

      if (updates.paymentStatus && updated.payment) {
        await tx.payment.update({
          where: { id: updated.payment.id },
          data: {
            status: updates.paymentStatus as any,
            paidAt: updates.paidAt ? new Date(updates.paidAt) : updates.paymentStatus === 'PAID' ? new Date() : null,
          },
        });
      }

      // Re-fetch with fresh payment
      const fresh = await tx.order.findUnique({
        where: { id },
        include: {
          items: true,
          timeline: { orderBy: { time: 'asc' } },
          payment: true,
          customer: { include: { dealerProfile: true } },
          partner: true,
        },
      });

      return fresh ? mapPrismaOrder(fresh) : null;
    }, { timeout: 30000, maxWait: 15000 });
  }

  async list(filters?: {
    customerId?: string;
    partnerId?: string;
    status?: OrderStatus | string;
    pincode?: string;
    area?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
    offset?: number;
  }): Promise<Order[]> {
    const where: any = {};
    if (filters?.customerId) where.customerId = filters.customerId;
    if (filters?.partnerId) where.partnerId = filters.partnerId;
    if (filters?.status) where.status = filters.status as any;
    if (filters?.pincode) where.pincode = filters.pincode;
    if (filters?.area) where.deliveryArea = filters.area;
    if (filters?.startDate || filters?.endDate) {
      where.createdAt = {};
      if (filters.startDate) where.createdAt.gte = new Date(filters.startDate);
      if (filters.endDate) where.createdAt.lte = new Date(filters.endDate);
    }
    if (filters?.search) {
      where.OR = [
        { orderNumber: { contains: filters.search, mode: 'insensitive' } },
        { customer: { name: { contains: filters.search, mode: 'insensitive' } } },
        { customer: { phone: { contains: filters.search, mode: 'insensitive' } } },
        { customer: { dealerProfile: { businessName: { contains: filters.search, mode: 'insensitive' } } } },
        { deliveryAddress: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    const list = await prisma.order.findMany({
      where,
      include: {
        items: true,
        timeline: { orderBy: { time: 'asc' } },
        payment: true,
        customer: { include: { dealerProfile: true } },
        partner: true,
      },
      orderBy: { createdAt: 'desc' },
      take: filters?.limit,
      skip: filters?.offset,
    });

    return list.map(mapPrismaOrder);
  }

  async listPendingAssignmentQueue(): Promise<Order[]> {
    const list = await prisma.order.findMany({
      where: { status: 'PENDING_ASSIGNMENT' },
      include: {
        items: true,
        timeline: { orderBy: { time: 'asc' } },
        payment: true,
        customer: { include: { dealerProfile: true } },
        partner: true,
      },
      orderBy: { createdAt: 'asc' }, // FIFO: oldest pending order first
    });
    return list.map(mapPrismaOrder);
  }
}

export const prismaOrderRepo = new PrismaOrderRepo();

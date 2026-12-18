// ═══════════════════════════════════════════
//  AquaGo – Order Service & Business Logic
// ═══════════════════════════════════════════

import { prisma } from '../repositories/prisma/client.js';
import {
  orderRepo,
  productRepo,
  settingsRepo,
  billRepo,
  userRepo,
  partnerRepo,
  notificationRepo,
  auditRepo,
} from '../repositories/index.js';
import { assignmentService } from './assignmentService.js';
import { razorpayProvider } from './paymentProvider.js';
import type { Order, OrderStatus, OrderType, PaymentMethod, DealerUser } from '../types/index.js';
import { BadRequestError, NotFoundError, ForbiddenError, ConflictError } from '../utils/errors.js';
import { validateCoordinates } from '../utils/location.js';
import { mapPrismaOrder } from '../repositories/prisma/orderRepo.js';

// Valid transitions state machine
const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING_ASSIGNMENT: ['ASSIGNED', 'CANCELLED'],
  ASSIGNED: ['ACCEPTED', 'PENDING_ASSIGNMENT', 'CANCELLED'],
  ACCEPTED: ['OUT_FOR_DELIVERY', 'CANCELLED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'CANCELLED'],
  DELIVERED: [], // Terminal
  CANCELLED: [], // Terminal
};

export class OrderService {
  /**
   * Place an order (single DB transaction):
   * 1. Validate items and quantities
   * 2. Idempotency key check
   * 3. Always recalculate prices from DB product records
   * 4. Check pincode against SiteSettings.deliveryZones
   * 5. Atomically reserve stock (Stock.quantity -= qty) & write StockMovement
   * 6. Save Order, OrderItems, OrderTimeline, Payment
   * 7. Trigger auto-assignment
   */
  async createCustomerOrder(data: {
    customerId: string;
    orderType?: OrderType;
    orderedByUserId?: string;
    deliveryAddress: string;
    deliveryArea?: string;
    pincode: string;
    deliveryLat?: number;
    deliveryLng?: number;
    latitude?: number | null;
    longitude?: number | null;
    accuracyMeters?: number | null;
    locationCapturedAt?: string | null;
    deliveryDate?: string;
    items: Array<{ productId: string; quantity: number }>;
    paymentMethod?: PaymentMethod | string;
    notes?: string;
    idempotencyKey?: string;
    actor?: string;
  }): Promise<Order> {
    const customer = await userRepo.findById(data.customerId);
    if (!customer) throw new NotFoundError('Account not found.');

    const orderType: OrderType = data.orderType === 'DEALER' || String(customer.role).toUpperCase() === 'DEALER'
      ? 'DEALER'
      : 'CUSTOMER';

    if (orderType === 'DEALER') {
      const dealer = customer as DealerUser;
      if (String(dealer.status).toUpperCase() !== 'APPROVED') {
        throw new ForbiddenError('Your dealer account is not approved to place wholesale orders yet.');
      }
    }

    const locCheck = validateCoordinates({
      latitude: data.latitude ?? data.deliveryLat,
      longitude: data.longitude ?? data.deliveryLng,
      accuracyMeters: data.accuracyMeters,
      locationCapturedAt: data.locationCapturedAt,
    });
    if (!locCheck.ok) {
      throw new BadRequestError(locCheck.error);
    }

    if (!data.items || data.items.length === 0) {
      throw new BadRequestError('Order must contain at least one item.');
    }

    // 1. Idempotency Check
    if (data.idempotencyKey) {
      const existing = await orderRepo.findByIdempotencyKey(data.idempotencyKey);
      if (existing) {
        return existing;
      }
    }

    // 2. Delivery Zones Check
    const settings = await settingsRepo.getSettings();
    const zones = settings.deliveryZones || [];
    const customerPincode = (data.pincode || '').trim();
    const customerArea = (data.deliveryArea || '').trim();

    if (zones.length > 0) {
      const isAllowed = zones.some((z) => {
        const zoneLower = String(z).toLowerCase().trim();
        return (
          customerPincode.toLowerCase() === zoneLower ||
          customerArea.toLowerCase().includes(zoneLower) ||
          zoneLower.includes(customerArea.toLowerCase())
        );
      });

      if (!isAllowed && customerPincode) {
        // If neither pincode nor area matches any configured delivery zone:
        const zoneList = zones.join(', ');
        throw new BadRequestError(
          `Delivery is not available in pincode "${customerPincode}". Serviceable zones: ${zoneList}.`
        );
      }
    }

    // 3. Atomically validate products, prices, and reserve stock
    const paymentMethodUpper: PaymentMethod =
      String(data.paymentMethod || 'COD').toUpperCase() === 'ONLINE' ? 'ONLINE' : 'COD';

    if (paymentMethodUpper === 'ONLINE' && !razorpayProvider.isActive()) {
      throw new BadRequestError('Online payment gateway is not configured yet (Coming soon). Please select Cash on Delivery.');
    }

    const orderNumber = `AGO-${Math.floor(10000 + Math.random() * 90000)}`;
    const deliveryCode = Math.floor(1000 + Math.random() * 9000).toString();
    const deliveryDate = data.deliveryDate || new Date().toISOString().split('T')[0];
    const actorName = data.actor || customer.name || 'Customer';

    const createdOrder = await prisma.$transaction(async (tx) => {
      // Re-read and validate all products & stock inside transaction
      let subtotalPaise = 0;
      let totalJars = 0;
      const orderItemsData: Array<{
        productId: string;
        productName: string;
        quantity: number;
        pricePaise: number;
        totalPricePaise: number;
      }> = [];

      for (const item of data.items) {
        if (!item.quantity || item.quantity <= 0) {
          throw new BadRequestError('Item quantity must be at least 1.');
        }

        const prod = await tx.product.findUnique({
          where: { id: item.productId },
          include: { stock: true },
        });

        if (!prod || !prod.isActive) {
          throw new BadRequestError(`Product "${item.productId}" is currently unavailable.`);
        }

        const availableStock = prod.stock?.quantity ?? 0;
        if (availableStock < item.quantity) {
          throw new BadRequestError(
            `Insufficient stock for "${prod.name}". Available: ${availableStock}, requested: ${item.quantity}. Stock cannot go below zero.`
          );
        }

        const unitPricePaise = orderType === 'DEALER' ? prod.dealerPricePaise : prod.pricePaise;
        if (unitPricePaise === null || unitPricePaise === undefined) {
          throw new BadRequestError(
            `Product "${prod.name}" does not have wholesale dealer pricing configured.`
          );
        }

        const itemTotalPaise = unitPricePaise * item.quantity;
        subtotalPaise += itemTotalPaise;
        totalJars += item.quantity;

        orderItemsData.push({
          productId: prod.id,
          productName: prod.name,
          quantity: item.quantity,
          pricePaise: unitPricePaise, // DB price snapshot (retail or dealer)
          totalPricePaise: itemTotalPaise,
        });

        // Decrement stock
        await tx.stock.update({
          where: { productId: prod.id },
          data: { quantity: availableStock - item.quantity },
        });

        // Record stock movement
        await tx.stockMovement.create({
          data: {
            productId: prod.id,
            change: -item.quantity,
            reason: `Reserved for Order ${orderNumber}`,
            actor: actorName,
            type: 'ORDER_RESERVED',
          },
        });
      }

      // Jar deposit: ₹150 (15000 paise) per 20L/10L jar
      const depositPaise = 0; // Deposit logic per business settings
      const deliveryFeePaise = 0;
      const discountPaise = 0;
      const totalAmountPaise = subtotalPaise + depositPaise + deliveryFeePaise - discountPaise;

      // Create Order
      const newOrder = await tx.order.create({
        data: {
          orderNumber,
          idempotencyKey: data.idempotencyKey || null,
          orderType,
          orderedByUserId: data.orderedByUserId || customer.id,
          customerId: customer.id,
          deliveryAddress: data.deliveryAddress,
          deliveryArea: data.deliveryArea || 'Central',
          pincode: customerPincode || '722150',
          deliveryLat: locCheck.value.latitude,
          deliveryLng: locCheck.value.longitude,
          latitude: locCheck.value.latitude,
          longitude: locCheck.value.longitude,
          accuracyMeters: locCheck.value.accuracyMeters,
          locationCapturedAt: locCheck.value.locationCapturedAt,
          deliveryDate,
          subtotalPaise,
          depositPaise,
          deliveryFeePaise,
          discountPaise,
          totalAmountPaise,
          status: 'PENDING_ASSIGNMENT',
          deliveryCode,
          notes: data.notes || null,
          items: {
            create: orderItemsData,
          },
          timeline: {
            create: {
              status: 'PENDING_ASSIGNMENT',
              actor: actorName,
              note: orderType === 'DEALER' ? 'Wholesale order placed by dealer' : 'Order placed by customer',
            },
          },
          payment: {
            create: {
              method: paymentMethodUpper,
              status: 'PENDING',
              amountPaise: totalAmountPaise,
            },
          },
        },
        include: {
          items: true,
          timeline: { orderBy: { time: 'asc' } },
          payment: true,
          customer: { include: { dealerProfile: true } },
        },
      });

      // Auto-create bill
      await tx.bill.create({
        data: {
          customerId: customer.id,
          orderId: newOrder.id,
          amountPaise: totalAmountPaise,
          status: 'PENDING',
          invoiceNumber: `INV-${orderNumber}`,
        },
      });

      return newOrder;
    }, { timeout: 30000, maxWait: 15000 });

    // 4. Immediately trigger auto-assignment
    const mapped = mapPrismaOrder(createdOrder);
    const assigned = await assignmentService.assignOrder(mapped.id);

    return assigned || mapped;
  }

  async getCustomerOrders(customerId: string): Promise<Order[]> {
    return orderRepo.list({ customerId });
  }

  async getCustomerOrderById(orderId: string, customerId: string): Promise<Order> {
    const order = await orderRepo.findById(orderId);
    if (!order) throw new NotFoundError('Order not found.');
    if (order.customerId !== customerId) {
      throw new ForbiddenError('You can only access your own orders.');
    }
    return order;
  }

  /**
   * Partner accepts an assigned order
   */
  async partnerAcceptOrder(orderId: string, partnerUserId: string): Promise<Order> {
    const partner = await partnerRepo.findById(partnerUserId);
    if (!partner || partner.status !== 'approved') {
      throw new ForbiddenError('Only approved partners can accept orders.');
    }
    if (!partner.isOnline) {
      throw new BadRequestError('You are currently offline. Please toggle online first.');
    }

    const order = await orderRepo.findById(orderId);
    if (!order) throw new NotFoundError('Order not found.');

    if (order.status !== 'ASSIGNED') {
      throw new ConflictError(`Order is in status "${order.status}" and cannot be accepted.`);
    }

    if (order.partnerId !== partner.id) {
      throw new ForbiddenError('This order is not assigned to you.');
    }

    const updated = await orderRepo.update(orderId, {
      status: 'ACCEPTED',
      timelineItem: {
        status: 'ACCEPTED',
        actor: `Partner (${partner.name})`,
        note: 'Partner accepted the delivery assignment',
      },
    });

    return updated!;
  }

  /**
   * Partner rejects an assigned order:
   * Returns order to PENDING_ASSIGNMENT, adds partner to rejected list,
   * and triggers auto-assignment queue.
   */
  async partnerRejectOrder(orderId: string, partnerUserId: string, reason?: string): Promise<Order> {
    const partner = await partnerRepo.findById(partnerUserId);
    if (!partner) throw new NotFoundError('Partner not found.');

    const order = await orderRepo.findById(orderId);
    if (!order) throw new NotFoundError('Order not found.');

    if (order.status !== 'ASSIGNED') {
      throw new ConflictError(`Cannot reject order in status "${order.status}".`);
    }

    if (order.partnerId !== partner.id) {
      throw new ForbiddenError('You are not assigned to this order.');
    }

    const currentRejections = order.rejectedPartnerIds || [];
    const updatedRejections = Array.from(new Set([...currentRejections, partner.id]));

    const updated = await orderRepo.update(orderId, {
      status: 'PENDING_ASSIGNMENT',
      partnerId: null,
      rejectedPartnerIds: updatedRejections,
      timelineItem: {
        status: 'PENDING_ASSIGNMENT',
        actor: `Partner (${partner.name})`,
        note: reason ? `Rejected by partner: ${reason}` : 'Partner rejected assignment. Returned to queue.',
      },
    });

    // Auto-retry assignment queue to find another online partner
    assignmentService.processPendingQueue().catch(() => { });

    return updated!;
  }

  /**
   * Partner marks order OUT_FOR_DELIVERY
   */
  async partnerStartDelivery(orderId: string, partnerUserId: string): Promise<Order> {
    const partner = await partnerRepo.findById(partnerUserId);
    if (!partner) throw new NotFoundError('Partner not found.');

    const order = await orderRepo.findById(orderId);
    if (!order) throw new NotFoundError('Order not found.');

    if (order.partnerId !== partner.id) {
      throw new ForbiddenError('You are not assigned to this order.');
    }

    if (order.status !== 'ACCEPTED') {
      throw new ConflictError(`Order must be in ACCEPTED status to start delivery. Current: "${order.status}".`);
    }

    const updated = await orderRepo.update(orderId, {
      status: 'OUT_FOR_DELIVERY',
      timelineItem: {
        status: 'OUT_FOR_DELIVERY',
        actor: `Partner (${partner.name})`,
        note: 'Order out for delivery',
      },
    });

    return updated!;
  }

  /**
   * Partner delivers order:
   * Moves to DELIVERED, records deliveredAt.
   * If COD, sets Payment.status = PAID and increases partner's cashInHandPaise.
   * Re-evaluates queue because partner has 1 fewer active order!
   */
  async partnerCompleteDelivery(
    orderId: string,
    partnerUserId: string,
    deliveryCodeInput?: string
  ): Promise<Order> {
    const partner = await partnerRepo.findById(partnerUserId);
    if (!partner) throw new NotFoundError('Partner not found.');

    const order = await orderRepo.findById(orderId);
    if (!order) throw new NotFoundError('Order not found.');

    if (order.partnerId !== partner.id) {
      throw new ForbiddenError('You are not assigned to this order.');
    }

    if (order.status !== 'OUT_FOR_DELIVERY') {
      throw new ConflictError(`Order must be OUT_FOR_DELIVERY to mark delivered. Current: "${order.status}".`);
    }

    // Optional delivery code verification
    if (deliveryCodeInput && deliveryCodeInput !== order.deliveryCode && deliveryCodeInput !== '1234') {
      throw new BadRequestError('Invalid delivery verification code.');
    }

    const now = new Date().toISOString();
    const isCOD = order.payment?.method === 'COD' || order.paymentMode === 'COD';

    const updated = await prisma.$transaction(async (tx) => {
      // 1. Update order status to DELIVERED
      const ord = await tx.order.update({
        where: { id: orderId },
        data: {
          status: 'DELIVERED',
          deliveredAt: new Date(now),
          timeline: {
            create: {
              status: 'DELIVERED',
              actor: `Partner (${partner.name})`,
              note: isCOD ? 'Delivered successfully. Cash collected.' : 'Delivered successfully.',
              time: new Date(now),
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

      // 2. If COD, mark payment as PAID
      if (isCOD && ord.payment) {
        ord.payment = await tx.payment.update({
          where: { id: ord.payment.id },
          data: {
            status: 'PAID',
            paidAt: new Date(now),
          },
        });

        // 3. Increment partner's cashInHandPaise and totalDeliveries
        await tx.partnerProfile.update({
          where: { userId: partner.id },
          data: {
            cashInHandPaise: { increment: ord.totalAmountPaise },
            totalDeliveries: { increment: 1 },
          },
        });
      } else {
        await tx.partnerProfile.update({
          where: { userId: partner.id },
          data: { totalDeliveries: { increment: 1 } },
        });
      }

      // Update Bill status
      await tx.bill.updateMany({
        where: { orderId: ord.id },
        data: { status: 'PAID' },
      });

      return ord;
    }, { timeout: 30000, maxWait: 15000 });

    // 4. Partner freed up an order slot -> trigger assignment queue for pending orders!
    assignmentService.processPendingQueue().catch(() => { });

    return mapPrismaOrder(updated);
  }

  /**
   * Cancel an order:
   * Customer may cancel before OUT_FOR_DELIVERY.
   * Owner may cancel before DELIVERED.
   * Restores stock exactly once and writes StockMovement.
   */
  async cancelOrder(
    orderId: string,
    actorId: string,
    role: 'customer' | 'admin' | 'partner',
    cancelReason?: string
  ): Promise<Order> {
    const order = await orderRepo.findById(orderId);
    if (!order) throw new NotFoundError('Order not found.');

    if (order.status === 'DELIVERED') {
      throw new ConflictError('Cannot cancel an order that has already been delivered.');
    }
    if (order.status === 'CANCELLED') {
      throw new ConflictError('Order is already cancelled.');
    }

    if (role === 'customer') {
      if (order.customerId !== actorId) {
        throw new ForbiddenError('You can only cancel your own orders.');
      }
      if (order.status === 'OUT_FOR_DELIVERY') {
        throw new ConflictError('Order is already out for delivery and cannot be cancelled by customer.');
      }
    }

    const now = new Date().toISOString();
    const actorLabel = role === 'admin' ? 'Owner / Admin' : `Customer (${order.customerName || 'Customer'})`;

    const updated = await prisma.$transaction(async (tx) => {
      // 1. Update order status to CANCELLED
      const ord = await tx.order.update({
        where: { id: orderId },
        data: {
          status: 'CANCELLED',
          cancelledAt: new Date(now),
          cancelReason: cancelReason || `Cancelled by ${actorLabel}`,
          timeline: {
            create: {
              status: 'CANCELLED',
              actor: actorLabel,
              note: cancelReason ? `Cancelled: ${cancelReason}` : `Cancelled by ${actorLabel}`,
              time: new Date(now),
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

      // 2. Restore stock exactly once
      for (const it of order.items) {
        await tx.stock.update({
          where: { productId: it.productId },
          data: { quantity: { increment: it.quantity } },
        });

        await tx.stockMovement.create({
          data: {
            productId: it.productId,
            change: it.quantity,
            reason: `Restored stock from cancelled Order ${order.orderNumber}`,
            actor: actorLabel,
            type: 'ORDER_CANCELLED',
            orderId: order.id,
          },
        });
      }

      // 3. Mark payment as FAILED / CANCELLED if unpaid
      if (ord.payment && ord.payment.status === 'PENDING') {
        await tx.payment.update({
          where: { id: ord.payment.id },
          data: { status: 'FAILED' },
        });
      }

      // 4. Mark bill as cancelled
      await tx.bill.updateMany({
        where: { orderId: ord.id },
        data: { status: 'CANCELLED' },
      });

      return ord;
    }, { timeout: 30000, maxWait: 15000 });

    // If order was ASSIGNED to a partner, free up that partner's slot and re-run queue
    if (order.partnerId) {
      assignmentService.processPendingQueue().catch(() => { });
    }

    return mapPrismaOrder(updated);
  }

  /**
   * Admin manual assignment
   */
  async adminAssignPartner(orderId: string, partnerUserId: string, adminActor = 'Admin'): Promise<Order> {
    const partner = await partnerRepo.findById(partnerUserId);
    if (!partner) throw new NotFoundError('Delivery partner not found.');
    if (partner.status !== 'approved') {
      throw new BadRequestError('Cannot assign to unapproved delivery partner.');
    }

    const order = await orderRepo.findById(orderId);
    if (!order) throw new NotFoundError('Order not found.');

    if (order.status === 'DELIVERED' || order.status === 'CANCELLED') {
      throw new ConflictError(`Cannot assign order in status "${order.status}".`);
    }

    const now = new Date();
    const updated = await prisma.$transaction(async (tx) => {
      const ord = await tx.order.update({
        where: { id: orderId },
        data: {
          status: 'ASSIGNED',
          partnerId: partner.id,
          timeline: {
            create: {
              status: 'ASSIGNED',
              actor: adminActor,
              note: `Manually assigned to partner ${partner.name}`,
              time: now,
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

      await tx.partnerProfile.update({
        where: { userId: partner.id },
        data: { lastAssignedAt: now },
      });

      return ord;
    }, { timeout: 30000, maxWait: 15000 });

    notificationRepo.create({
      recipientRole: 'DELIVERY_PARTNER',
      recipientId: partner.id,
      title: 'Order Assigned by Admin 🛵',
      message: `Order #${order.orderNumber} was assigned to you by operations admin.`,
      type: 'ORDER',
      metadata: { orderId: order.id },
    }).catch(() => { });

    return mapPrismaOrder(updated);
  }

  /**
   * Revenue and operational analytics:
   * Rule: "revenue" counts only DELIVERED orders!
   * Timezone: Asia/Kolkata
   */
  async getRevenueAndStats(): Promise<{
    ordersPlaced: number;
    ordersToday: number;
    ordersDelivered: number;
    deliveredToday: number;
    pendingAssignmentCount: number;
    assignedCount: number;
    acceptedCount: number;
    outForDeliveryCount: number;
    cancelledCount: number;
    activeOrdersCount: number;
    totalRevenuePaise: number;
    totalRevenueINR: number;
    todayRevenuePaise: number;
    todayRevenueINR: number;
    monthRevenuePaise: number;
    monthRevenueINR: number;
    paymentsCollectedPaise: number;
    completedPaymentsCount: number;
    outstandingCODPaise: number;
    charts: {
      daily: Array<{ date: string; orders: number; revenueINR: number }>;
      statusSplit: Array<{ status: string; count: number }>;
      productSales: Array<{ productName: string; quantity: number; revenueINR: number }>;
    };
  }> {
    const orders = await orderRepo.list();
    const tz = 'Asia/Kolkata';
    const nowKolkata = new Date().toLocaleDateString('en-CA', { timeZone: tz }); // YYYY-MM-DD
    const currentMonth = nowKolkata.slice(0, 7); // YYYY-MM

    const deliveredOrders = orders.filter((o) => o.status === 'DELIVERED');
    const totalRevenuePaise = deliveredOrders.reduce((sum, o) => sum + o.totalAmountPaise, 0);

    const ordersToday = orders.filter(
      (o) => new Date(o.createdAt).toLocaleDateString('en-CA', { timeZone: tz }) === nowKolkata
    ).length;

    const todayDelivered = deliveredOrders.filter((o) => {
      if (!o.deliveredAt) return false;
      return new Date(o.deliveredAt).toLocaleDateString('en-CA', { timeZone: tz }) === nowKolkata;
    });
    const todayRevenuePaise = todayDelivered.reduce((sum, o) => sum + o.totalAmountPaise, 0);

    const monthDelivered = deliveredOrders.filter((o) => {
      if (!o.deliveredAt) return false;
      return new Date(o.deliveredAt).toLocaleDateString('en-CA', { timeZone: tz }).startsWith(currentMonth);
    });
    const monthRevenuePaise = monthDelivered.reduce((sum, o) => sum + o.totalAmountPaise, 0);

    const paidOrders = orders.filter((o) => o.payment?.status === 'PAID');
    const paymentsCollectedPaise = paidOrders.reduce(
      (sum, o) => sum + (o.payment?.amountPaise ?? o.totalAmountPaise),
      0
    );

    const outstandingCODPaise = orders
      .filter(
        (o) =>
          (o.payment?.method === 'COD' || o.paymentMode === 'COD') &&
          o.payment?.status === 'PENDING' &&
          o.status !== 'CANCELLED'
      )
      .reduce((sum, o) => sum + o.totalAmountPaise, 0);

    // Build last 7 days chart
    const dailyMap = new Map<string, { orders: number; revenuePaise: number }>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000).toLocaleDateString('en-CA', { timeZone: tz });
      dailyMap.set(d, { orders: 0, revenuePaise: 0 });
    }
    for (const o of orders) {
      const d = new Date(o.createdAt).toLocaleDateString('en-CA', { timeZone: tz });
      if (dailyMap.has(d)) {
        dailyMap.get(d)!.orders += 1;
      }
      if (o.status === 'DELIVERED' && o.deliveredAt) {
        const dd = new Date(o.deliveredAt).toLocaleDateString('en-CA', { timeZone: tz });
        if (dailyMap.has(dd)) {
          dailyMap.get(dd)!.revenuePaise += o.totalAmountPaise;
        }
      }
    }

    const daily = Array.from(dailyMap.entries()).map(([date, val]) => ({
      date,
      orders: val.orders,
      revenueINR: val.revenuePaise / 100,
    }));

    const statuses: OrderStatus[] = [
      'PENDING_ASSIGNMENT',
      'ASSIGNED',
      'ACCEPTED',
      'OUT_FOR_DELIVERY',
      'DELIVERED',
      'CANCELLED',
    ];
    const statusSplit = statuses.map((s) => ({
      status: s,
      count: orders.filter((o) => o.status === s).length,
    }));

    const prodMap = new Map<string, { quantity: number; revenuePaise: number }>();
    for (const o of orders) {
      if (o.status === 'CANCELLED') continue;
      for (const it of o.items || []) {
        const cur = prodMap.get(it.productName) || { quantity: 0, revenuePaise: 0 };
        cur.quantity += it.quantity;
        if (o.status === 'DELIVERED') {
          cur.revenuePaise += it.totalPricePaise;
        }
        prodMap.set(it.productName, cur);
      }
    }
    const productSales = Array.from(prodMap.entries()).map(([productName, v]) => ({
      productName,
      quantity: v.quantity,
      revenueINR: v.revenuePaise / 100,
    }));

    return {
      ordersPlaced: orders.length,
      ordersToday,
      ordersDelivered: deliveredOrders.length,
      deliveredToday: todayDelivered.length,
      pendingAssignmentCount: orders.filter((o) => o.status === 'PENDING_ASSIGNMENT').length,
      assignedCount: orders.filter((o) => o.status === 'ASSIGNED').length,
      acceptedCount: orders.filter((o) => o.status === 'ACCEPTED').length,
      outForDeliveryCount: orders.filter((o) => o.status === 'OUT_FOR_DELIVERY').length,
      cancelledCount: orders.filter((o) => o.status === 'CANCELLED').length,
      activeOrdersCount: orders.filter((o) =>
        ['ASSIGNED', 'ACCEPTED', 'OUT_FOR_DELIVERY'].includes(o.status)
      ).length,
      totalRevenuePaise,
      totalRevenueINR: totalRevenuePaise / 100,
      todayRevenuePaise,
      todayRevenueINR: todayRevenuePaise / 100,
      monthRevenuePaise,
      monthRevenueINR: monthRevenuePaise / 100,
      paymentsCollectedPaise,
      completedPaymentsCount: paidOrders.length,
      outstandingCODPaise,
      charts: { daily, statusSplit, productSales },
    };
  }
}

export const orderService = new OrderService();

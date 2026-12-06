import { prisma } from '../repositories/prisma/client.js';
import { mapPrismaOrder } from '../repositories/prisma/orderRepo.js';
import { BadRequestError } from '../utils/errors.js';

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

export type DateRangePreset = 'today' | 'yesterday' | 'week' | 'month' | 'custom';

export interface ResolvedDateRange {
  range: DateRangePreset;
  from: Date;
  to: Date;
  fromIso: string;
  toIso: string;
}

/**
 * Resolves a report date range in Asia/Kolkata (+05:30) timezone.
 * - today: 00:00:00.000 IST today -> 23:59:59.999 IST today
 * - yesterday: 00:00:00.000 IST yesterday -> 23:59:59.999 IST yesterday
 * - week: Monday 00:00:00.000 IST of current week -> 23:59:59.999 IST today
 * - month: 1st of current month 00:00:00.000 IST -> 23:59:59.999 IST today
 * - custom: fromDate 00:00:00.000 IST -> toDate 23:59:59.999 IST (inclusive)
 */
export function resolveIstDateRange(params: {
  range?: string;
  from?: string;
  to?: string;
  now?: Date;
}): ResolvedDateRange {
  const rangeRaw = String(params.range || 'today').toLowerCase() as DateRangePreset;
  const now = params.now || new Date();

  // Shift current UTC timestamp to IST wall-clock components
  const istNow = new Date(now.getTime() + IST_OFFSET_MS);
  const year = istNow.getUTCFullYear();
  const month = istNow.getUTCMonth();
  const day = istNow.getUTCDate();
  const dayOfWeek = istNow.getUTCDay(); // 0=Sun, 1=Mon, ...

  const istDayStartUtc = (y: number, m: number, d: number) =>
    new Date(Date.UTC(y, m, d, 0, 0, 0, 0) - IST_OFFSET_MS);
  const istDayEndUtc = (y: number, m: number, d: number) =>
    new Date(Date.UTC(y, m, d, 23, 59, 59, 999) - IST_OFFSET_MS);

  if (rangeRaw === 'yesterday') {
    const yDate = new Date(Date.UTC(year, month, day - 1));
    const from = istDayStartUtc(yDate.getUTCFullYear(), yDate.getUTCMonth(), yDate.getUTCDate());
    const to = istDayEndUtc(yDate.getUTCFullYear(), yDate.getUTCMonth(), yDate.getUTCDate());
    return { range: 'yesterday', from, to, fromIso: from.toISOString(), toIso: to.toISOString() };
  }

  if (rangeRaw === 'week') {
    const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const monDate = new Date(Date.UTC(year, month, day - diffToMonday));
    const from = istDayStartUtc(monDate.getUTCFullYear(), monDate.getUTCMonth(), monDate.getUTCDate());
    const to = istDayEndUtc(year, month, day);
    return { range: 'week', from, to, fromIso: from.toISOString(), toIso: to.toISOString() };
  }

  if (rangeRaw === 'month') {
    const from = istDayStartUtc(year, month, 1);
    const to = istDayEndUtc(year, month, day);
    return { range: 'month', from, to, fromIso: from.toISOString(), toIso: to.toISOString() };
  }

  if (rangeRaw === 'custom') {
    if (!params.from || !params.to) {
      throw new BadRequestError('Custom range requires both "from" and "to" dates (YYYY-MM-DD).');
    }
    const fromMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(params.from.trim());
    const toMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(params.to.trim());
    if (!fromMatch || !toMatch) {
      throw new BadRequestError('Dates must be in YYYY-MM-DD format.');
    }
    const from = istDayStartUtc(Number(fromMatch[1]), Number(fromMatch[2]) - 1, Number(fromMatch[3]));
    const to = istDayEndUtc(Number(toMatch[1]), Number(toMatch[2]) - 1, Number(toMatch[3]));
    if (from > to) {
      throw new BadRequestError('"from" date must be on or before "to" date.');
    }
    return { range: 'custom', from, to, fromIso: from.toISOString(), toIso: to.toISOString() };
  }

  // Default: today
  const from = istDayStartUtc(year, month, day);
  const to = istDayEndUtc(year, month, day);
  return { range: 'today', from, to, fromIso: from.toISOString(), toIso: to.toISOString() };
}

export class ReportingService {
  async getSummary(params: { range?: string; from?: string; to?: string; orderType?: string }) {
    const resolved = resolveIstDateRange(params);
    const typeFilter =
      params.orderType && ['CUSTOMER', 'DEALER'].includes(params.orderType.toUpperCase())
        ? (params.orderType.toUpperCase() as 'CUSTOMER' | 'DEALER')
        : undefined;

    const where: any = {
      createdAt: { gte: resolved.from, lte: resolved.to },
      ...(typeFilter ? { orderType: typeFilter } : {}),
    };

    const orders = await prisma.order.findMany({
      where,
      include: {
        items: true,
        payment: true,
      },
    });

    const delivered = orders.filter((o) => o.status === 'DELIVERED');
    const cancelled = orders.filter((o) => o.status === 'CANCELLED');
    const pending = orders.filter((o) => o.status !== 'DELIVERED' && o.status !== 'CANCELLED');

    const totalRevenuePaise = delivered.reduce((sum, o) => sum + o.totalAmountPaise, 0);
    const customerDelivered = delivered.filter((o) => o.orderType === 'CUSTOMER');
    const dealerDelivered = delivered.filter((o) => o.orderType === 'DEALER');
    const customerRevenuePaise = customerDelivered.reduce((sum, o) => sum + o.totalAmountPaise, 0);
    const dealerRevenuePaise = dealerDelivered.reduce((sum, o) => sum + o.totalAmountPaise, 0);

    const paidOrders = delivered.filter((o) => o.payment?.status === 'PAID');
    const collectedPaise = paidOrders.reduce((sum, o) => sum + o.totalAmountPaise, 0);
    const outstandingCodPaise = delivered
      .filter((o) => o.payment?.method === 'COD' && o.payment?.status !== 'PAID')
      .reduce((sum, o) => sum + o.totalAmountPaise, 0);

    const jarsDelivered = delivered.reduce(
      (sum, o) => sum + o.items.reduce((s, it) => s + it.quantity, 0),
      0
    );

    return {
      range: resolved.range,
      timezone: 'Asia/Kolkata',
      from: resolved.fromIso,
      to: resolved.toIso,
      totals: {
        totalOrders: orders.length,
        deliveredOrders: delivered.length,
        cancelledOrders: cancelled.length,
        activeOrders: pending.length,
        jarsDelivered,
        revenuePaise: totalRevenuePaise,
        revenueInr: totalRevenuePaise / 100,
        collectedPaise,
        outstandingCodPaise,
        customerOrders: orders.filter((o) => o.orderType === 'CUSTOMER').length,
        dealerOrders: orders.filter((o) => o.orderType === 'DEALER').length,
        customerRevenuePaise,
        dealerRevenuePaise,
      },
    };
  }

  async getOrders(params: {
    range?: string;
    from?: string;
    to?: string;
    orderType?: string;
    status?: string;
    page?: number;
    limit?: number;
  }) {
    const resolved = resolveIstDateRange(params);
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(100, Math.max(1, params.limit || 20));
    const skip = (page - 1) * limit;

    const where: any = {
      createdAt: { gte: resolved.from, lte: resolved.to },
    };
    if (params.orderType && ['CUSTOMER', 'DEALER'].includes(params.orderType.toUpperCase())) {
      where.orderType = params.orderType.toUpperCase();
    }
    if (params.status) {
      where.status = params.status.toUpperCase();
    }

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: {
          items: true,
          timeline: { orderBy: { time: 'asc' } },
          payment: true,
          customer: { select: { id: true, name: true, phone: true, email: true } },
          partner: { select: { id: true, name: true, phone: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.order.count({ where }),
    ]);

    return {
      range: resolved.range,
      from: resolved.fromIso,
      to: resolved.toIso,
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      orders: orders.map(mapPrismaOrder),
    };
  }

  async getPartnerPerformance(params: { range?: string; from?: string; to?: string }) {
    const resolved = resolveIstDateRange(params);

    const partners = await prisma.partnerProfile.findMany({
      include: { user: { select: { id: true, name: true, phone: true, email: true } } },
    });

    const orders = await prisma.order.findMany({
      where: {
        partnerId: { not: null },
        createdAt: { gte: resolved.from, lte: resolved.to },
      },
      include: {
        items: true,
        payment: true,
      },
    });

    const rows = partners.map((p) => {
      const pOrders = orders.filter((o) => o.partnerId === p.userId);
      const delivered = pOrders.filter((o) => o.status === 'DELIVERED');
      const cancelled = pOrders.filter((o) => o.status === 'CANCELLED');
      const jarsDelivered = delivered.reduce(
        (sum, o) => sum + o.items.reduce((s, it) => s + it.quantity, 0),
        0
      );
      const codCollectedPaise = delivered
        .filter((o) => o.payment?.method === 'COD' && o.payment?.status === 'PAID')
        .reduce((sum, o) => sum + o.totalAmountPaise, 0);
      const totalRevenuePaise = delivered.reduce((sum, o) => sum + o.totalAmountPaise, 0);

      return {
        partnerId: p.userId,
        name: p.user.name || p.name,
        phone: p.user.phone || p.mobile,
        status: p.status,
        isOnline: p.isOnline,
        assignedCount: pOrders.length,
        deliveredCount: delivered.length,
        cancelledCount: cancelled.length,
        jarsDelivered,
        codCollectedPaise,
        totalRevenuePaise,
        rating: Number(p.rating),
        currentCashInHandPaise: p.cashInHandPaise,
      };
    });

    return {
      range: resolved.range,
      timezone: 'Asia/Kolkata',
      from: resolved.fromIso,
      to: resolved.toIso,
      partners: rows,
    };
  }
}

export const reportingService = new ReportingService();

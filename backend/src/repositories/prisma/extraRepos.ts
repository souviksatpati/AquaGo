// ═══════════════════════════════════════════
//  AquaGo – Prisma Extra Repos (Audit, Bill, Notification, Settings)
// ═══════════════════════════════════════════

import { prisma } from './client.js';
import type { IAuditRepo, IBillRepo, INotificationRepo, ISettingsRepo } from '../interfaces.js';
import type { AuditLog, Bill, AppNotification, SiteSettings } from '../../types/index.js';

// ─── AUDIT REPOSITORY ───
export class PrismaAuditRepo implements IAuditRepo {
  async record(entry: {
    action: string;
    entityType: string;
    entityId: string;
    details: string;
    oldValue?: unknown;
    newValue?: unknown;
    performedBy: string;
    userId?: string;
    ipAddress?: string;
  }): Promise<AuditLog> {
    const a = await prisma.auditLog.create({
      data: {
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        details: entry.details,
        oldValue: entry.oldValue ? (entry.oldValue as any) : undefined,
        newValue: entry.newValue ? (entry.newValue as any) : undefined,
        performedBy: entry.performedBy,
        userId: entry.userId || null,
        ipAddress: entry.ipAddress || null,
      },
    });

    return {
      id: a.id,
      action: a.action,
      entityType: a.entityType,
      entityId: a.entityId,
      details: a.details,
      oldValue: a.oldValue,
      newValue: a.newValue,
      performedBy: a.performedBy,
      userId: a.userId ?? undefined,
      ipAddress: a.ipAddress ?? undefined,
      createdAt: a.createdAt.toISOString(),
    };
  }

  async list(filters?: {
    entityType?: string;
    action?: string;
    performedBy?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ logs: AuditLog[]; total: number }> {
    const where: any = {};
    if (filters?.entityType) where.entityType = filters.entityType;
    if (filters?.action) where.action = filters.action;
    if (filters?.performedBy) where.performedBy = { contains: filters.performedBy, mode: 'insensitive' };
    if (filters?.search) {
      where.OR = [
        { details: { contains: filters.search, mode: 'insensitive' } },
        { entityId: { contains: filters.search, mode: 'insensitive' } },
      ];
    }
    if (filters?.startDate || filters?.endDate) {
      where.createdAt = {};
      if (filters.startDate) where.createdAt.gte = new Date(filters.startDate);
      if (filters.endDate) where.createdAt.lte = new Date(filters.endDate);
    }

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: filters?.limit ?? 50,
        skip: filters?.offset ?? 0,
      }),
      prisma.auditLog.count({ where }),
    ]);

    return {
      logs: logs.map((a) => ({
        id: a.id,
        action: a.action,
        entityType: a.entityType,
        entityId: a.entityId,
        details: a.details,
        oldValue: a.oldValue,
        newValue: a.newValue,
        performedBy: a.performedBy,
        userId: a.userId ?? undefined,
        ipAddress: a.ipAddress ?? undefined,
        createdAt: a.createdAt.toISOString(),
      })),
      total,
    };
  }
}

// ─── BILL REPOSITORY ───
export class PrismaBillRepo implements IBillRepo {
  async findById(id: string): Promise<Bill | null> {
    const b = await prisma.bill.findUnique({
      where: { id },
      include: { customer: true },
    });
    if (!b) return null;
    return {
      id: b.id,
      customerId: b.customerId,
      customerName: b.customer?.name,
      orderId: b.orderId ?? undefined,
      amountPaise: b.amountPaise,
      status: b.status,
      invoiceNumber: b.invoiceNumber ?? undefined,
      createdAt: b.createdAt.toISOString(),
    };
  }

  async listByCustomer(customerId: string): Promise<Bill[]> {
    const list = await prisma.bill.findMany({
      where: { customerId },
      include: { customer: true },
      orderBy: { createdAt: 'desc' },
    });
    return list.map((b) => ({
      id: b.id,
      customerId: b.customerId,
      customerName: b.customer?.name,
      orderId: b.orderId ?? undefined,
      amountPaise: b.amountPaise,
      status: b.status,
      invoiceNumber: b.invoiceNumber ?? undefined,
      createdAt: b.createdAt.toISOString(),
    }));
  }

  async listAll(): Promise<Bill[]> {
    const list = await prisma.bill.findMany({
      include: { customer: true },
      orderBy: { createdAt: 'desc' },
    });
    return list.map((b) => ({
      id: b.id,
      customerId: b.customerId,
      customerName: b.customer?.name,
      orderId: b.orderId ?? undefined,
      amountPaise: b.amountPaise,
      status: b.status,
      invoiceNumber: b.invoiceNumber ?? undefined,
      createdAt: b.createdAt.toISOString(),
    }));
  }

  async create(data: {
    id?: string;
    customerId: string;
    orderId?: string;
    amountPaise: number;
    status?: string;
    invoiceNumber?: string;
  }): Promise<Bill> {
    const b = await prisma.bill.create({
      data: {
        id: data.id || undefined,
        customerId: data.customerId,
        orderId: data.orderId || null,
        amountPaise: data.amountPaise,
        status: data.status || 'PENDING',
        invoiceNumber: data.invoiceNumber || `INV-${Date.now()}`,
      },
      include: { customer: true },
    });
    return {
      id: b.id,
      customerId: b.customerId,
      customerName: b.customer?.name,
      orderId: b.orderId ?? undefined,
      amountPaise: b.amountPaise,
      status: b.status,
      invoiceNumber: b.invoiceNumber ?? undefined,
      createdAt: b.createdAt.toISOString(),
    };
  }

  async update(id: string, updates: Partial<Bill>): Promise<Bill | null> {
    const existing = await prisma.bill.findUnique({ where: { id } });
    if (!existing) return null;

    const data: any = {};
    if (updates.status !== undefined) data.status = updates.status;
    if (updates.amountPaise !== undefined) data.amountPaise = updates.amountPaise;

    const b = await prisma.bill.update({
      where: { id },
      data,
      include: { customer: true },
    });

    return {
      id: b.id,
      customerId: b.customerId,
      customerName: b.customer?.name,
      orderId: b.orderId ?? undefined,
      amountPaise: b.amountPaise,
      status: b.status,
      invoiceNumber: b.invoiceNumber ?? undefined,
      createdAt: b.createdAt.toISOString(),
    };
  }
}

// ─── NOTIFICATION REPOSITORY ───
export class PrismaNotificationRepo implements INotificationRepo {
  async create(n: {
    recipientRole: string;
    recipientId?: string;
    title: string;
    message: string;
    type: string;
    metadata?: Record<string, unknown>;
  }): Promise<AppNotification> {
    const notif = await prisma.notification.create({
      data: {
        recipientRole: n.recipientRole.toUpperCase(),
        recipientId: n.recipientId || null,
        title: n.title,
        message: n.message,
        type: n.type.toUpperCase(),
        metadata: n.metadata ? (n.metadata as any) : undefined,
      },
    });

    return {
      id: notif.id,
      recipientRole: notif.recipientRole,
      recipientId: notif.recipientId ?? undefined,
      title: notif.title,
      message: notif.message,
      type: notif.type,
      isRead: notif.isRead,
      metadata: notif.metadata ? (notif.metadata as any) : undefined,
      createdAt: notif.createdAt.toISOString(),
    };
  }

  async listForRecipient(role: string, recipientId?: string, limit = 50): Promise<AppNotification[]> {
    const roleUpper = role.toUpperCase();
    const where: any = {
      OR: [
        { recipientRole: 'ALL' },
        { recipientRole: roleUpper, recipientId: null },
        ...(recipientId ? [{ recipientRole: roleUpper, recipientId }] : []),
      ],
    };

    const list = await prisma.notification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    return list.map((n) => ({
      id: n.id,
      recipientRole: n.recipientRole,
      recipientId: n.recipientId ?? undefined,
      title: n.title,
      message: n.message,
      type: n.type,
      isRead: n.isRead,
      metadata: n.metadata ? (n.metadata as any) : undefined,
      createdAt: n.createdAt.toISOString(),
    }));
  }

  async markAsRead(id: string): Promise<boolean> {
    try {
      await prisma.notification.update({
        where: { id },
        data: { isRead: true },
      });
      return true;
    } catch {
      return false;
    }
  }

  async markAllAsRead(role: string, recipientId?: string): Promise<number> {
    const roleUpper = role.toUpperCase();
    const where: any = {
      isRead: false,
      OR: [
        { recipientRole: 'ALL' },
        { recipientRole: roleUpper, recipientId: null },
        ...(recipientId ? [{ recipientRole: roleUpper, recipientId }] : []),
      ],
    };

    const res = await prisma.notification.updateMany({
      where,
      data: { isRead: true },
    });
    return res.count;
  }

  async getUnreadCount(role: string, recipientId?: string): Promise<number> {
    const roleUpper = role.toUpperCase();
    const where: any = {
      isRead: false,
      OR: [
        { recipientRole: 'ALL' },
        { recipientRole: roleUpper, recipientId: null },
        ...(recipientId ? [{ recipientRole: roleUpper, recipientId }] : []),
      ],
    };
    return prisma.notification.count({ where });
  }
}

// ─── SITE SETTINGS REPOSITORY ───
export class PrismaSettingsRepo implements ISettingsRepo {
  async getSettings(): Promise<SiteSettings> {
    let s = await prisma.siteSettings.findUnique({
      where: { id: 'site_settings' },
    });

    if (!s) {
      s = await prisma.siteSettings.create({
        data: {
          id: 'site_settings',
          businessName: 'AquaGo',
          phone: '+91 98765 43210',
          email: 'contact@aquago.in',
          address: 'Main Road, Sarenga, Bankura, West Bengal - 722150',
          businessHoursText: '6:00 AM – 10:00 PM (All Days)',
          deliveryZones: ['722150', 'Bankura', 'Sarenga'],
          maxActiveOrdersPerPartner: 3,
          autoApproveDealers: false,
          timezone: 'Asia/Kolkata',
        },
      });
    }

    const zones = Array.isArray(s.deliveryZones)
      ? s.deliveryZones
      : typeof s.deliveryZones === 'string'
        ? JSON.parse(s.deliveryZones || '[]')
        : ['722150', 'Bankura', 'Sarenga'];

    return {
      id: s.id,
      businessName: s.businessName,
      phone: s.phone,
      email: s.email ?? undefined,
      address: s.address,
      businessHoursText: s.businessHoursText,
      deliveryZones: zones as string[],
      socialLinks: s.socialLinks ? (s.socialLinks as Record<string, string>) : undefined,
      maxActiveOrdersPerPartner: s.maxActiveOrdersPerPartner,
      autoApproveDealers: s.autoApproveDealers ?? false,
      timezone: s.timezone,
      updatedAt: s.updatedAt.toISOString(),
    };
  }

  async updateSettings(updates: Partial<SiteSettings>): Promise<SiteSettings> {
    const data: any = {};
    if (updates.businessName !== undefined) data.businessName = updates.businessName;
    if (updates.phone !== undefined) data.phone = updates.phone;
    if (updates.email !== undefined) data.email = updates.email;
    if (updates.address !== undefined) data.address = updates.address;
    if (updates.businessHoursText !== undefined) data.businessHoursText = updates.businessHoursText;
    if (updates.deliveryZones !== undefined) data.deliveryZones = updates.deliveryZones;
    if (updates.socialLinks !== undefined) data.socialLinks = updates.socialLinks;
    if (updates.maxActiveOrdersPerPartner !== undefined) data.maxActiveOrdersPerPartner = updates.maxActiveOrdersPerPartner;
    if (updates.autoApproveDealers !== undefined) data.autoApproveDealers = updates.autoApproveDealers;
    if (updates.timezone !== undefined) data.timezone = updates.timezone;

    const s = await prisma.siteSettings.upsert({
      where: { id: 'site_settings' },
      create: {
        id: 'site_settings',
        ...data,
      },
      update: data,
    });

    const zones = Array.isArray(s.deliveryZones)
      ? s.deliveryZones
      : typeof s.deliveryZones === 'string'
        ? JSON.parse(s.deliveryZones || '[]')
        : ['722150', 'Bankura', 'Sarenga'];

    return {
      id: s.id,
      businessName: s.businessName,
      phone: s.phone,
      email: s.email ?? undefined,
      address: s.address,
      businessHoursText: s.businessHoursText,
      deliveryZones: zones as string[],
      socialLinks: s.socialLinks ? (s.socialLinks as Record<string, string>) : undefined,
      maxActiveOrdersPerPartner: s.maxActiveOrdersPerPartner,
      autoApproveDealers: s.autoApproveDealers ?? false,
      timezone: s.timezone,
      updatedAt: s.updatedAt.toISOString(),
    };
  }
}

export const prismaAuditRepo = new PrismaAuditRepo();
export const prismaBillRepo = new PrismaBillRepo();
export const prismaNotificationRepo = new PrismaNotificationRepo();
export const prismaSettingsRepo = new PrismaSettingsRepo();

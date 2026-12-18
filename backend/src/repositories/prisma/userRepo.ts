// ═══════════════════════════════════════════
//  AquaGo – Prisma User Repository
// ═══════════════════════════════════════════

import { prisma } from './client.js';
import type { IUserRepo } from '../interfaces.js';
import type { User, CustomerUser, DealerUser, PartnerUser, AdminUser } from '../../types/index.js';

export function mapPrismaUser(u: any): User {
  const roleUpper = String(u.role).toUpperCase();
  const base = {
    id: u.id,
    email: u.email,
    passwordHash: u.passwordHash,
    name: u.name,
    phone: u.phone ?? '',
    googleId: u.googleId ?? undefined,
    photoUrl: u.photoUrl ?? undefined,
    role: (roleUpper === 'ADMIN'
      ? 'admin'
      : roleUpper === 'DELIVERY_PARTNER'
        ? 'partner'
        : roleUpper === 'DEALER'
          ? 'dealer'
          : 'customer') as any,
    isBlocked: u.isBlocked ?? false,
    createdAt: u.createdAt instanceof Date ? u.createdAt.toISOString() : String(u.createdAt),
    updatedAt: u.updatedAt instanceof Date ? u.updatedAt.toISOString() : String(u.updatedAt),
    lastLoginAt: u.lastLoginAt ? (u.lastLoginAt instanceof Date ? u.lastLoginAt.toISOString() : String(u.lastLoginAt)) : undefined,
  };

  if (roleUpper === 'CUSTOMER') {
    const cp = u.customerProfile || {};
    const cust: CustomerUser = {
      ...base,
      role: 'customer',
      address: cp.address || '',
      city: cp.city || 'Bankura',
      pincode: cp.pincode || '722150',
      emptyJarsOwed: cp.emptyJarsOwed ?? 0,
      savedAddresses: (u.addresses || []).map((a: any) => ({
        id: a.id,
        label: a.label || 'Home',
        houseFlat: a.houseFlat || '',
        street: a.street || '',
        area: a.area || '',
        city: a.city || 'Bankura',
        pincode: a.pincode || '722150',
        phone: a.phone || u.phone,
        lat: a.latitude ?? a.lat ?? undefined,
        lng: a.longitude ?? a.lng ?? undefined,
        latitude: a.latitude ?? a.lat ?? undefined,
        longitude: a.longitude ?? a.lng ?? undefined,
        accuracyMeters: a.accuracyMeters ?? undefined,
        locationCapturedAt: a.locationCapturedAt
          ? (a.locationCapturedAt instanceof Date ? a.locationCapturedAt.toISOString() : String(a.locationCapturedAt))
          : undefined,
        isDefault: a.isDefault ?? false,
      })),
    };
    return cust;
  }

  if (roleUpper === 'DEALER') {
    const dp = u.dealerProfile || {};
    const dealer: DealerUser = {
      ...base,
      role: 'dealer',
      businessName: dp.businessName || u.name || '',
      contactName: dp.contactName || u.name || '',
      mobile: dp.mobile || u.phone || '',
      businessAddress: dp.businessAddress || '',
      gstin: dp.gstin ?? undefined,
      status: (dp.status ? String(dp.status).toUpperCase() : 'PENDING') as any,
      rejectionReason: dp.rejectionReason ?? undefined,
    };
    return dealer;
  }

  if (roleUpper === 'DELIVERY_PARTNER') {
    const pp = u.partnerProfile || {};
    const part: PartnerUser = {
      ...base,
      role: 'partner',
      status: (pp.status ? String(pp.status).toLowerCase() : 'pending') as any,
      rejectionReason: pp.rejectionReason ?? undefined,
      address: pp.address || '',
      homeAddress: pp.address || '',
      homeLat: pp.lat ?? undefined,
      homeLng: pp.lng ?? undefined,
      isActive: pp.isActive ?? true,
      isOnline: pp.isOnline ?? false,
      rating: pp.rating ? Number(pp.rating) : 5.0,
      ratingsCount: pp.ratingsCount ?? 0,
      totalDeliveries: pp.totalDeliveries ?? 0,
      cashInHandPaise: pp.cashInHandPaise ?? 0,
      cashInHand: (pp.cashInHandPaise ?? 0) / 100,
      lastAssignedAt: pp.lastAssignedAt ? (pp.lastAssignedAt instanceof Date ? pp.lastAssignedAt.toISOString() : String(pp.lastAssignedAt)) : undefined,
      appliedAt: pp.createdAt ? (pp.createdAt instanceof Date ? pp.createdAt.toISOString() : String(pp.createdAt)) : base.createdAt,
    };
    return part;
  }

  const adm: AdminUser = {
    ...base,
    role: 'admin',
    permissions: ['all'],
  };
  return adm;
}

export class PrismaUserRepo implements IUserRepo {
  async findById(id: string): Promise<User | null> {
    const u = await prisma.user.findUnique({
      where: { id },
      include: {
        customerProfile: true,
        dealerProfile: true,
        partnerProfile: true,
        addresses: true,
      },
    });
    return u ? mapPrismaUser(u) : null;
  }

  async findByEmail(emailOrPhone: string): Promise<User | null> {
    const query = emailOrPhone.trim().toLowerCase();
    const cleanDigits = query.replace(/\D/g, '');

    const u = await prisma.user.findFirst({
      where: {
        OR: [
          { email: { equals: query, mode: 'insensitive' } },
          ...(cleanDigits.length >= 10 ? [{ phone: { contains: cleanDigits } }] : []),
        ],
      },
      include: {
        customerProfile: true,
        dealerProfile: true,
        partnerProfile: true,
        addresses: true,
      },
    });
    return u ? mapPrismaUser(u) : null;
  }

  async findByGoogleId(googleId: string): Promise<User | null> {
    const u = await prisma.user.findUnique({
      where: { googleId },
      include: {
        customerProfile: true,
        dealerProfile: true,
        partnerProfile: true,
        addresses: true,
      },
    });
    return u ? mapPrismaUser(u) : null;
  }

  async create(user: User): Promise<User> {
    const rawRole = String(user.role).toUpperCase();
    const roleUpper = rawRole === 'ADMIN'
      ? 'ADMIN'
      : rawRole === 'PARTNER' || rawRole === 'DELIVERY_PARTNER'
        ? 'DELIVERY_PARTNER'
        : rawRole === 'DEALER'
          ? 'DEALER'
          : 'CUSTOMER';

    const cleanPhone = user.phone && user.phone.trim() ? user.phone.trim() : null;

    const created = await prisma.user.create({
      data: {
        id: user.id || undefined,
        email: user.email.toLowerCase().trim(),
        passwordHash: user.passwordHash || '',
        name: user.name,
        phone: cleanPhone,
        googleId: user.googleId || null,
        photoUrl: user.photoUrl || null,
        role: roleUpper as any,
        isBlocked: user.isBlocked ?? false,
        customerProfile:
          roleUpper === 'CUSTOMER'
            ? {
              create: {
                address: (user as CustomerUser).address || '',
                city: (user as CustomerUser).city || 'Bankura',
                pincode: (user as CustomerUser).pincode || '722150',
                emptyJarsOwed: (user as CustomerUser).emptyJarsOwed || 0,
              },
            }
            : undefined,
        dealerProfile:
          roleUpper === 'DEALER'
            ? {
              create: {
                businessName: (user as DealerUser).businessName || user.name,
                contactName: (user as DealerUser).contactName || user.name,
                mobile: (user as DealerUser).mobile || cleanPhone || '',
                email: user.email.toLowerCase().trim(),
                businessAddress: (user as DealerUser).businessAddress || '',
                gstin: (user as DealerUser).gstin || null,
                status: ((user as DealerUser).status ? String((user as DealerUser).status).toUpperCase() : 'PENDING') as any,
              },
            }
            : undefined,
        partnerProfile:
          roleUpper === 'DELIVERY_PARTNER'
            ? {
              create: {
                name: user.name,
                mobile: cleanPhone || '',
                email: user.email.toLowerCase().trim(),
                address: (user as PartnerUser).homeAddress || (user as PartnerUser).address || '',
                lat: (user as PartnerUser).homeLat ?? null,
                lng: (user as PartnerUser).homeLng ?? null,
                status: ((user as PartnerUser).status ? String((user as PartnerUser).status).toUpperCase() : 'PENDING') as any,
                isActive: (user as PartnerUser).isActive ?? false,
                isOnline: (user as PartnerUser).isOnline ?? false,
              },
            }
            : undefined,
      },
      include: {
        customerProfile: true,
        dealerProfile: true,
        partnerProfile: true,
        addresses: true,
      },
    });

    return mapPrismaUser(created);
  }

  async update(id: string, updates: Partial<User>): Promise<User | null> {
    const existing = await prisma.user.findUnique({
      where: { id },
      include: { customerProfile: true, dealerProfile: true, partnerProfile: true },
    });
    if (!existing) return null;

    const data: any = {};
    if (updates.name !== undefined) data.name = updates.name;
    if (updates.phone !== undefined) data.phone = updates.phone ? updates.phone.trim() : null;
    if (updates.googleId !== undefined) data.googleId = updates.googleId;
    if (updates.photoUrl !== undefined) data.photoUrl = updates.photoUrl;
    if (updates.passwordHash !== undefined) data.passwordHash = updates.passwordHash;
    if (updates.isBlocked !== undefined) data.isBlocked = updates.isBlocked;
    if (updates.lastLoginAt !== undefined) data.lastLoginAt = new Date(updates.lastLoginAt);

    // Update customerProfile
    if (existing.role === 'CUSTOMER' && existing.customerProfile) {
      const custUpdates: any = {};
      const c = updates as Partial<CustomerUser>;
      if (c.address !== undefined) custUpdates.address = c.address;
      if (c.city !== undefined) custUpdates.city = c.city;
      if (c.pincode !== undefined) custUpdates.pincode = c.pincode;
      if (c.emptyJarsOwed !== undefined) custUpdates.emptyJarsOwed = c.emptyJarsOwed;

      if (Object.keys(custUpdates).length > 0) {
        data.customerProfile = { update: custUpdates };
      }
    }

    // Update dealerProfile
    if ((existing.role as any) === 'DEALER' && existing.dealerProfile) {
      const dealerUpdates: any = {};
      const d = updates as Partial<DealerUser>;
      if (d.businessName !== undefined) dealerUpdates.businessName = d.businessName;
      if (d.contactName !== undefined) dealerUpdates.contactName = d.contactName;
      if (d.mobile !== undefined) dealerUpdates.mobile = d.mobile;
      if (d.businessAddress !== undefined) dealerUpdates.businessAddress = d.businessAddress;
      if (d.gstin !== undefined) dealerUpdates.gstin = d.gstin;
      if (d.status !== undefined) {
        dealerUpdates.status = String(d.status).toUpperCase();
      }
      if (d.rejectionReason !== undefined) dealerUpdates.rejectionReason = d.rejectionReason;

      if (Object.keys(dealerUpdates).length > 0) {
        data.dealerProfile = { update: dealerUpdates };
      }
    }

    // Update partnerProfile
    if (existing.role === 'DELIVERY_PARTNER' && existing.partnerProfile) {
      const partUpdates: any = {};
      const p = updates as Partial<PartnerUser>;
      if (updates.name !== undefined) partUpdates.name = updates.name;
      if (updates.phone !== undefined) partUpdates.mobile = updates.phone ? updates.phone.trim() : '';
      if (p.status !== undefined) partUpdates.status = String(p.status).toUpperCase();
      if (p.rejectionReason !== undefined) partUpdates.rejectionReason = p.rejectionReason;
      if (p.homeAddress !== undefined || p.address !== undefined) partUpdates.address = p.homeAddress || p.address;
      if (p.homeLat !== undefined) partUpdates.lat = p.homeLat;
      if (p.homeLng !== undefined) partUpdates.lng = p.homeLng;
      if (p.isActive !== undefined) partUpdates.isActive = p.isActive;
      if (p.isOnline !== undefined) partUpdates.isOnline = p.isOnline;
      if (p.cashInHandPaise !== undefined) partUpdates.cashInHandPaise = p.cashInHandPaise;
      if (p.totalDeliveries !== undefined) partUpdates.totalDeliveries = p.totalDeliveries;
      if (p.lastAssignedAt !== undefined) partUpdates.lastAssignedAt = new Date(p.lastAssignedAt);

      if (Object.keys(partUpdates).length > 0) {
        data.partnerProfile = { update: partUpdates };
      }
    }

    const updated = await prisma.user.update({
      where: { id },
      data,
      include: {
        customerProfile: true,
        dealerProfile: true,
        partnerProfile: true,
        addresses: true,
      },
    });

    return mapPrismaUser(updated);
  }

  async listDealers(status?: string): Promise<DealerUser[]> {
    const list = await prisma.user.findMany({
      where: {
        role: 'DEALER' as any,
        ...(status ? { dealerProfile: { status: status.toUpperCase() as any } } : {}),
      },
      include: {
        dealerProfile: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    return list.map((u) => mapPrismaUser(u) as DealerUser);
  }

  async listAll(): Promise<User[]> {
    const list = await prisma.user.findMany({
      include: {
        customerProfile: true,
        dealerProfile: true,
        partnerProfile: true,
        addresses: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    return list.map(mapPrismaUser);
  }

  async listCustomers(): Promise<CustomerUser[]> {
    const list = await prisma.user.findMany({
      where: { role: 'CUSTOMER' },
      include: {
        customerProfile: true,
        addresses: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    return list.map((u) => mapPrismaUser(u) as CustomerUser);
  }

  async delete(id: string): Promise<boolean> {
    try {
      await prisma.user.delete({ where: { id } });
      return true;
    } catch {
      return false;
    }
  }
}

export const prismaUserRepo = new PrismaUserRepo();

// ═══════════════════════════════════════════
//  AquaGo – Prisma Delivery Partner Repository
// ═══════════════════════════════════════════

import { prisma } from './client.js';
import type { IPartnerRepo } from '../interfaces.js';
import type { PartnerUser, PartnerStatus } from '../../types/index.js';
import { mapPrismaUser } from './userRepo.js';

export class PrismaPartnerRepo implements IPartnerRepo {
  async findById(id: string): Promise<PartnerUser | null> {
    const u = await prisma.user.findFirst({
      where: {
        OR: [
          { id },
          { partnerProfile: { id } },
        ],
        role: 'DELIVERY_PARTNER',
      },
      include: { partnerProfile: true },
    });
    return u ? (mapPrismaUser(u) as PartnerUser) : null;
  }

  async findByEmail(email: string): Promise<PartnerUser | null> {
    const u = await prisma.user.findFirst({
      where: {
        email: { equals: email.trim().toLowerCase(), mode: 'insensitive' },
        role: 'DELIVERY_PARTNER',
      },
      include: { partnerProfile: true },
    });
    return u ? (mapPrismaUser(u) as PartnerUser) : null;
  }

  async create(partner: PartnerUser): Promise<PartnerUser> {
    const created = await prisma.user.create({
      data: {
        id: partner.id || undefined,
        email: partner.email.toLowerCase().trim(),
        passwordHash: partner.passwordHash || '',
        name: partner.name,
        phone: partner.phone,
        role: 'DELIVERY_PARTNER',
        isBlocked: partner.isBlocked ?? false,
        partnerProfile: {
          create: {
            name: partner.name,
            mobile: partner.phone,
            email: partner.email.toLowerCase().trim(),
            address: partner.homeAddress || partner.address || '',
            lat: partner.homeLat,
            lng: partner.homeLng,
            status: (partner.status ? String(partner.status).toUpperCase() : 'PENDING') as any,
            isActive: partner.isActive ?? true,
            isOnline: partner.isOnline ?? false,
            cashInHandPaise: partner.cashInHandPaise ?? 0,
            rating: partner.rating ? Number(partner.rating) : 5.0,
            totalDeliveries: partner.totalDeliveries ?? 0,
          },
        },
      },
      include: { partnerProfile: true },
    });

    return mapPrismaUser(created) as PartnerUser;
  }

  async update(id: string, updates: Partial<PartnerUser>): Promise<PartnerUser | null> {
    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ id }, { partnerProfile: { id } }],
        role: 'DELIVERY_PARTNER',
      },
      include: { partnerProfile: true },
    });
    if (!existing) return null;

    const userData: any = {};
    if (updates.name !== undefined) userData.name = updates.name;
    if (updates.phone !== undefined) userData.phone = updates.phone;
    if (updates.passwordHash !== undefined) userData.passwordHash = updates.passwordHash;
    if (updates.isBlocked !== undefined) userData.isBlocked = updates.isBlocked;

    const profileData: any = {};
    if (updates.name !== undefined) profileData.name = updates.name;
    if (updates.phone !== undefined) profileData.mobile = updates.phone;
    if (updates.status !== undefined) profileData.status = String(updates.status).toUpperCase();
    if (updates.rejectionReason !== undefined) profileData.rejectionReason = updates.rejectionReason;
    if (updates.homeAddress !== undefined || updates.address !== undefined) {
      profileData.address = updates.homeAddress || updates.address;
    }
    if (updates.homeLat !== undefined) profileData.lat = updates.homeLat;
    if (updates.homeLng !== undefined) profileData.lng = updates.homeLng;
    if (updates.isActive !== undefined) profileData.isActive = updates.isActive;
    if (updates.isOnline !== undefined) profileData.isOnline = updates.isOnline;
    if (updates.cashInHandPaise !== undefined) profileData.cashInHandPaise = updates.cashInHandPaise;
    if (updates.totalDeliveries !== undefined) profileData.totalDeliveries = updates.totalDeliveries;
    if (updates.lastAssignedAt !== undefined) {
      profileData.lastAssignedAt = updates.lastAssignedAt ? new Date(updates.lastAssignedAt) : null;
    }

    const updated = await prisma.user.update({
      where: { id: existing.id },
      data: {
        ...userData,
        partnerProfile: {
          upsert: {
            create: {
              name: updates.name || existing.name,
              mobile: updates.phone || existing.phone,
              email: existing.email,
              address: updates.homeAddress || updates.address || '',
              status: (updates.status ? String(updates.status).toUpperCase() : 'PENDING') as any,
              isActive: updates.isActive ?? true,
              isOnline: updates.isOnline ?? false,
            },
            update: profileData,
          },
        },
      },
      include: { partnerProfile: true },
    });

    return mapPrismaUser(updated) as PartnerUser;
  }

  async list(status?: PartnerStatus): Promise<PartnerUser[]> {
    const where: any = { role: 'DELIVERY_PARTNER' };
    if (status) {
      where.partnerProfile = {
        status: String(status).toUpperCase() as any,
      };
    }

    const list = await prisma.user.findMany({
      where,
      include: { partnerProfile: true },
      orderBy: { createdAt: 'desc' },
    });

    return list.map((u) => mapPrismaUser(u) as PartnerUser);
  }

  async countPending(): Promise<number> {
    return prisma.partnerProfile.count({
      where: { status: 'PENDING' },
    });
  }

  async setOnline(userId: string, isOnline: boolean): Promise<PartnerUser | null> {
    return this.update(userId, { isOnline });
  }

  // Find eligible partners for auto-assignment:
  // Approved, active, online, fewer active orders than max, sorted by fewest active orders then oldest lastAssignedAt
  async findEligiblePartners(maxActiveOrders = 3, excludePartnerIds: string[] = []): Promise<Array<PartnerUser & { activeOrdersCount: number }>> {
    const partners = await prisma.user.findMany({
      where: {
        role: 'DELIVERY_PARTNER',
        id: { notIn: excludePartnerIds },
        partnerProfile: {
          status: 'APPROVED',
          isActive: true,
          isOnline: true,
        },
      },
      include: {
        partnerProfile: true,
        ordersAssigned: {
          where: {
            status: { in: ['ASSIGNED', 'ACCEPTED', 'OUT_FOR_DELIVERY'] },
          },
          select: { id: true },
        },
      },
    });

    const eligible = partners
      .map((p) => {
        const activeCount = p.ordersAssigned.length;
        const mapped = mapPrismaUser(p) as PartnerUser;
        return {
          ...mapped,
          activeOrdersCount: activeCount,
        };
      })
      .filter((p) => p.activeOrdersCount < maxActiveOrders);

    // Sort: fewest active orders first, tie break: oldest lastAssignedAt (null first)
    eligible.sort((a, b) => {
      if (a.activeOrdersCount !== b.activeOrdersCount) {
        return a.activeOrdersCount - b.activeOrdersCount;
      }
      const timeA = a.lastAssignedAt ? new Date(a.lastAssignedAt).getTime() : 0;
      const timeB = b.lastAssignedAt ? new Date(b.lastAssignedAt).getTime() : 0;
      return timeA - timeB;
    });

    return eligible;
  }
}

export const prismaPartnerRepo = new PrismaPartnerRepo();

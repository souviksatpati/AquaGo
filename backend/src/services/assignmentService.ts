// ═══════════════════════════════════════════
//  AquaGo – Order Auto-Assignment Engine
// ═══════════════════════════════════════════

import { prisma } from '../repositories/prisma/client.js';
import { settingsRepo, notificationRepo } from '../repositories/index.js';
import type { Order } from '../types/index.js';
import { mapPrismaOrder } from '../repositories/prisma/orderRepo.js';

export class AssignmentService {
  /**
   * Attempt to assign an order to the best eligible partner.
   * Eligible criteria:
   *  - Role: DELIVERY_PARTNER
   *  - PartnerProfile: status = APPROVED, isActive = true, isOnline = true
   *  - Not in rejectedPartnerIds for this order
   *  - Active orders count < SiteSettings.maxActiveOrdersPerPartner (default 3)
   * Selection:
   *  - Fewest active orders
   *  - Tie breaker: oldest lastAssignedAt (null first)
   */
  async assignOrder(orderId: string): Promise<Order | null> {
    const settings = await settingsRepo.getSettings();
    const maxActive = settings.maxActiveOrdersPerPartner || 3;

    return prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: {
          items: true,
          timeline: { orderBy: { time: 'asc' } },
          payment: true,
          customer: { include: { dealerProfile: true } },
        },
      });

      if (!order) return null;
      if (order.status !== 'PENDING_ASSIGNMENT') {
        return mapPrismaOrder(order);
      }

      const rejectedIds: string[] = Array.isArray(order.rejectedPartnerIds)
        ? (order.rejectedPartnerIds as string[])
        : typeof order.rejectedPartnerIds === 'string'
        ? JSON.parse(order.rejectedPartnerIds || '[]')
        : [];

      // Find all approved, active, online delivery partners not in rejected list
      const partners = await tx.user.findMany({
        where: {
          role: 'DELIVERY_PARTNER',
          id: { notIn: rejectedIds },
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

      // Filter partners who have fewer active orders than max
      const eligible = partners
        .map((p) => ({
          user: p,
          activeCount: p.ordersAssigned.length,
          lastAssignedAt: p.partnerProfile?.lastAssignedAt
            ? new Date(p.partnerProfile.lastAssignedAt).getTime()
            : 0,
        }))
        .filter((e) => e.activeCount < maxActive);

      if (eligible.length === 0) {
        // No partner available right now -> order stays in PENDING_ASSIGNMENT queue
        return mapPrismaOrder(order);
      }

      // Sort: fewest active orders first, tie breaker: least recently assigned (oldest timestamp first)
      eligible.sort((a, b) => {
        if (a.activeCount !== b.activeCount) {
          return a.activeCount - b.activeCount;
        }
        return a.lastAssignedAt - b.lastAssignedAt;
      });

      const selected = eligible[0].user;
      const now = new Date();

      // Atomically update order to ASSIGNED
      const updatedOrder = await tx.order.update({
        where: { id: order.id },
        data: {
          status: 'ASSIGNED',
          partnerId: selected.id,
          timeline: {
            create: {
              status: 'ASSIGNED',
              actor: 'System Auto-Assigner',
              note: `Assigned to delivery partner ${selected.name}`,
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

      // Update partner's lastAssignedAt
      await tx.partnerProfile.update({
        where: { userId: selected.id },
        data: { lastAssignedAt: now },
      });

      // Non-blocking notification for partner
      notificationRepo.create({
        recipientRole: 'DELIVERY_PARTNER',
        recipientId: selected.id,
        title: 'New Delivery Assigned 🛵',
        message: `Order #${order.orderNumber} has been assigned to you. Please accept or reject promptly.`,
        type: 'ORDER',
        metadata: { orderId: order.id, orderNumber: order.orderNumber },
      }).catch(() => {});

      return mapPrismaOrder(updatedOrder);
    }, { timeout: 20000, maxWait: 10000 });
  }

  /**
   * Process the PENDING_ASSIGNMENT queue (FIFO by createdAt).
   * Called automatically when:
   *  - A partner goes online
   *  - A partner finishes a delivery
   *  - A partner is approved or reactivated
   *  - An order is rejected by a partner
   */
  async processPendingQueue(): Promise<number> {
    const pendingOrders = await prisma.order.findMany({
      where: { status: 'PENDING_ASSIGNMENT' },
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    });

    let assignedCount = 0;
    for (const po of pendingOrders) {
      const assigned = await this.assignOrder(po.id);
      if (assigned && assigned.status === 'ASSIGNED') {
        assignedCount++;
      }
    }

    return assignedCount;
  }

  /**
   * When a partner goes offline or is deactivated:
   * Reclaim their ASSIGNED (not yet accepted) orders and return them to PENDING_ASSIGNMENT.
   */
  async returnUnacceptedOrdersToQueue(partnerId: string, actor = 'System'): Promise<number> {
    const unaccepted = await prisma.order.findMany({
      where: {
        partnerId,
        status: 'ASSIGNED',
      },
      select: { id: true, orderNumber: true },
    });

    for (const ord of unaccepted) {
      await prisma.$transaction(async (tx) => {
        await tx.order.update({
          where: { id: ord.id },
          data: {
            status: 'PENDING_ASSIGNMENT',
            partnerId: null,
            timeline: {
              create: {
                status: 'PENDING_ASSIGNMENT',
                actor,
                note: 'Returned to queue because partner became unavailable',
              },
            },
          },
        });
      }, { timeout: 30000, maxWait: 15000 });
    }

    if (unaccepted.length > 0) {
      // Immediately try to reassign to other online partners
      this.processPendingQueue().catch(() => {});
    }

    return unaccepted.length;
  }
}

export const assignmentService = new AssignmentService();

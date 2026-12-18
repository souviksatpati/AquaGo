// ═══════════════════════════════════════════
//  AquaGo – Prisma Stock & Movement Repository
// ═══════════════════════════════════════════

import { prisma } from './client.js';
import type { IStockRepo } from '../interfaces.js';
import type { StockMovement, StockMovementType } from '../../types/index.js';

export class PrismaStockRepo implements IStockRepo {
  async getStock(productId: string): Promise<number> {
    const s = await prisma.stock.findUnique({
      where: { productId },
    });
    return s?.quantity ?? 0;
  }

  async getInventory(): Promise<Array<{
    productId: string;
    productName: string;
    size?: string;
    quantity: number;
    minStock: number;
    status: 'ok' | 'low' | 'out';
    updatedAt: string;
  }>> {
    const products = await prisma.product.findMany({
      include: { stock: true },
      orderBy: { createdAt: 'asc' },
    });

    return products.map((p) => {
      const quantity = p.stock?.quantity ?? 0;
      const status: 'ok' | 'low' | 'out' =
        quantity <= 0 ? 'out' : quantity <= p.minStock ? 'low' : 'ok';
      return {
        productId: p.id,
        productName: p.name,
        size: p.size ?? undefined,
        quantity,
        minStock: p.minStock,
        status,
        updatedAt: p.stock?.updatedAt ? p.stock.updatedAt.toISOString() : p.updatedAt.toISOString(),
      };
    });
  }

  // Atomic stock change with non-negative constraint
  async adjustStock(
    productId: string,
    change: number,
    reason: string,
    actor: string,
    type: StockMovementType,
    orderId?: string
  ): Promise<{ quantity: number; movement: StockMovement }> {
    return prisma.$transaction(async (tx) => {
      const stock = await tx.stock.findUnique({
        where: { productId },
      });

      const currentQty = stock?.quantity ?? 0;
      const newQty = currentQty + change;

      if (newQty < 0) {
        throw new Error(
          `Insufficient stock for product ${productId}. Available: ${currentQty}, requested change: ${change}. Stock cannot go below zero.`
        );
      }

      await tx.stock.upsert({
        where: { productId },
        create: { productId, quantity: newQty },
        update: { quantity: newQty },
      });

      const movement = await tx.stockMovement.create({
        data: {
          productId,
          change,
          reason,
          actor,
          type,
          orderId: orderId || null,
        },
      });

      return {
        quantity: newQty,
        movement: {
          id: movement.id,
          productId: movement.productId,
          change: movement.change,
          reason: movement.reason,
          orderId: movement.orderId ?? undefined,
          actor: movement.actor,
          type: movement.type as StockMovementType,
          createdAt: movement.createdAt.toISOString(),
        },
      };
    }, { timeout: 30000, maxWait: 15000 });
  }

  async recordMovement(movement: {
    productId: string;
    change: number;
    reason: string;
    actor: string;
    type: StockMovementType;
    orderId?: string;
  }): Promise<StockMovement> {
    const m = await prisma.stockMovement.create({
      data: {
        productId: movement.productId,
        change: movement.change,
        reason: movement.reason,
        actor: movement.actor,
        type: movement.type,
        orderId: movement.orderId || null,
      },
    });

    return {
      id: m.id,
      productId: m.productId,
      change: m.change,
      reason: m.reason,
      orderId: m.orderId ?? undefined,
      actor: m.actor,
      type: m.type as StockMovementType,
      createdAt: m.createdAt.toISOString(),
    };
  }

  async listMovements(filters?: {
    productId?: string;
    type?: StockMovementType;
    startDate?: string;
    endDate?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ movements: StockMovement[]; total: number }> {
    const where: any = {};
    if (filters?.productId) where.productId = filters.productId;
    if (filters?.type) where.type = filters.type;
    if (filters?.startDate || filters?.endDate) {
      where.createdAt = {};
      if (filters.startDate) where.createdAt.gte = new Date(filters.startDate);
      if (filters.endDate) where.createdAt.lte = new Date(filters.endDate);
    }

    const [movements, total] = await Promise.all([
      prisma.stockMovement.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: filters?.limit ?? 50,
        skip: filters?.offset ?? 0,
      }),
      prisma.stockMovement.count({ where }),
    ]);

    return {
      movements: movements.map((m) => ({
        id: m.id,
        productId: m.productId,
        change: m.change,
        reason: m.reason,
        orderId: m.orderId ?? undefined,
        actor: m.actor,
        type: m.type as StockMovementType,
        createdAt: m.createdAt.toISOString(),
      })),
      total,
    };
  }
}

export const prismaStockRepo = new PrismaStockRepo();

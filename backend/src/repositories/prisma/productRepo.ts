// ═══════════════════════════════════════════
//  AquaGo – Prisma Product Repository
// ═══════════════════════════════════════════

import { prisma } from './client.js';
import type { IProductRepo } from '../interfaces.js';
import type { Product } from '../../types/index.js';

export function mapPrismaProduct(p: any): Product {
  const stockQty = p.stock?.quantity ?? p.stockQty ?? 0;
  return {
    id: p.id,
    name: p.name,
    size: p.size ?? undefined,
    category: p.size ? `${p.size} Water` : 'Water',
    description: p.description ?? undefined,
    pricePaise: p.pricePaise,
    price: p.pricePaise / 100, // INR convenience
    dealerPricePaise: p.dealerPricePaise ?? null,
    dealerPrice: p.dealerPricePaise != null ? p.dealerPricePaise / 100 : null,
    imageUrl: p.imageUrl ?? undefined,
    stockQty,
    minStock: p.minStock ?? 10,
    isActive: p.isActive ?? true,
    createdAt: p.createdAt instanceof Date ? p.createdAt.toISOString() : String(p.createdAt),
    updatedAt: p.updatedAt instanceof Date ? p.updatedAt.toISOString() : String(p.updatedAt),
  };
}

export class PrismaProductRepo implements IProductRepo {
  async list(activeOnly = false): Promise<Product[]> {
    const list = await prisma.product.findMany({
      where: activeOnly ? { isActive: true } : undefined,
      include: { stock: true },
      orderBy: { createdAt: 'asc' },
    });
    return list.map(mapPrismaProduct);
  }

  async findById(id: string): Promise<Product | null> {
    const p = await prisma.product.findUnique({
      where: { id },
      include: { stock: true },
    });
    return p ? mapPrismaProduct(p) : null;
  }

  async create(data: {
    id?: string;
    name: string;
    size?: string;
    description?: string;
    imageUrl?: string;
    pricePaise: number;
    dealerPricePaise?: number | null;
    isActive?: boolean;
    minStock?: number;
    initialStock?: number;
    changedBy?: string;
  }): Promise<Product> {
    const initialQty = data.initialStock ?? 0;
    const p = await prisma.product.create({
      data: {
        id: data.id || undefined,
        name: data.name,
        size: data.size,
        description: data.description,
        imageUrl: data.imageUrl,
        pricePaise: data.pricePaise,
        dealerPricePaise: data.dealerPricePaise ?? null,
        isActive: data.isActive ?? true,
        minStock: data.minStock ?? 10,
        stock: {
          create: {
            quantity: initialQty,
          },
        },
      },
      include: { stock: true },
    });
    if (data.changedBy) {
      await prisma.productPriceHistory.create({
        data: {
          productId: p.id,
          priceType: 'RETAIL',
          oldPricePaise: null,
          newPricePaise: p.pricePaise,
          changedBy: data.changedBy,
        },
      });
      if (p.dealerPricePaise !== null && p.dealerPricePaise !== undefined) {
        await prisma.productPriceHistory.create({
          data: {
            productId: p.id,
            priceType: 'DEALER',
            oldPricePaise: null,
            newPricePaise: p.dealerPricePaise,
            changedBy: data.changedBy,
          },
        });
      }
    }
    return mapPrismaProduct(p);
  }

  async update(
    id: string,
    updates: Partial<Product & { stockQty?: number; changedBy?: string }>
  ): Promise<Product | null> {
    const existing = await prisma.product.findUnique({ where: { id }, include: { stock: true } });
    if (!existing) return null;

    const prodData: any = {};
    if (updates.name !== undefined) prodData.name = updates.name;
    if (updates.size !== undefined) prodData.size = updates.size;
    if (updates.description !== undefined) prodData.description = updates.description;
    if (updates.imageUrl !== undefined) prodData.imageUrl = updates.imageUrl;
    if (updates.pricePaise !== undefined) prodData.pricePaise = updates.pricePaise;
    if (updates.price !== undefined && updates.pricePaise === undefined) {
      prodData.pricePaise = Math.round(updates.price * 100);
    }
    if (updates.dealerPricePaise !== undefined) prodData.dealerPricePaise = updates.dealerPricePaise;
    if (updates.dealerPrice !== undefined && updates.dealerPricePaise === undefined) {
      prodData.dealerPricePaise = updates.dealerPrice === null ? null : Math.round(updates.dealerPrice * 100);
    }
    if (updates.isActive !== undefined) prodData.isActive = updates.isActive;
    if (updates.minStock !== undefined) prodData.minStock = updates.minStock;

    if (updates.stockQty !== undefined) {
      prodData.stock = {
        upsert: {
          create: { quantity: Math.max(0, updates.stockQty) },
          update: { quantity: Math.max(0, updates.stockQty) },
        },
      };
    }

    const updated = await prisma.product.update({
      where: { id },
      data: prodData,
      include: { stock: true },
    });

    const actor = updates.changedBy || 'ADMIN';
    if (prodData.pricePaise !== undefined && prodData.pricePaise !== existing.pricePaise) {
      await prisma.productPriceHistory.create({
        data: {
          productId: id,
          priceType: 'RETAIL',
          oldPricePaise: existing.pricePaise,
          newPricePaise: prodData.pricePaise,
          changedBy: actor,
        },
      });
    }
    if (
      prodData.dealerPricePaise !== undefined &&
      prodData.dealerPricePaise !== existing.dealerPricePaise &&
      prodData.dealerPricePaise !== null
    ) {
      await prisma.productPriceHistory.create({
        data: {
          productId: id,
          priceType: 'DEALER',
          oldPricePaise: existing.dealerPricePaise,
          newPricePaise: prodData.dealerPricePaise,
          changedBy: actor,
        },
      });
    }

    return mapPrismaProduct(updated);
  }

  async delete(id: string): Promise<boolean> {
    try {
      const usedInOrders = await prisma.orderItem.count({ where: { productId: id } });
      if (usedInOrders > 0) {
        await prisma.product.update({
          where: { id },
          data: { isActive: false },
        });
        return true;
      }
      await prisma.stockMovement.deleteMany({ where: { productId: id } });
      await prisma.product.delete({ where: { id } });
      return true;
    } catch {
      return false;
    }
  }
}

export const prismaProductRepo = new PrismaProductRepo();

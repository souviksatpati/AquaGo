// ═══════════════════════════════════════════
//  AquaGo – Repositories Master Entry Point
// ═══════════════════════════════════════════

import {
  prisma,
  prismaUserRepo,
  prismaPartnerRepo,
  prismaProductRepo,
  prismaStockRepo,
  prismaOrderRepo,
  prismaAuditRepo,
  prismaBillRepo,
  prismaNotificationRepo,
  prismaSettingsRepo,
} from './prisma/index.js';

export { prisma };
export const userRepo = prismaUserRepo;
export const partnerRepo = prismaPartnerRepo;
export const productRepo = prismaProductRepo;
export const stockRepo = prismaStockRepo;
export const orderRepo = prismaOrderRepo;
export const auditRepo = prismaAuditRepo;
export const billRepo = prismaBillRepo;
export const notificationRepo = prismaNotificationRepo;
export const settingsRepo = prismaSettingsRepo;

// Re-export interfaces and types
export * from './interfaces.js';

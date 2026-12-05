// ═══════════════════════════════════════════
//  AquaGo – Prisma Repositories Export
// ═══════════════════════════════════════════

export { prisma } from './client.js';
export { prismaUserRepo } from './userRepo.js';
export { prismaPartnerRepo } from './partnerRepo.js';
export { prismaProductRepo } from './productRepo.js';
export { prismaStockRepo } from './stockRepo.js';
export { prismaOrderRepo } from './orderRepo.js';
export {
  prismaAuditRepo,
  prismaBillRepo,
  prismaNotificationRepo,
  prismaSettingsRepo,
} from './extraRepos.js';

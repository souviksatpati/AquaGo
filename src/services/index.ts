// ═══════════════════════════════════════════
//  AquaGo – Central Service Layer Export
// ═══════════════════════════════════════════

import {
  LocalAuthService,
  LocalOrderService,
  LocalCustomerService,
  LocalSubscriptionService,
  LocalBillService,
  LocalProductService,
  LocalPartnerService,
  LocalSlotService,
  LocalSettingsService,
} from './localStorageServices';

export * from './types';

// Singleton instances for the application
export const authService = new LocalAuthService();
export const orderService = new LocalOrderService();
export const customerService = new LocalCustomerService();
export const subscriptionService = new LocalSubscriptionService();
export const billService = new LocalBillService();
export const productService = new LocalProductService();
export const partnerService = new LocalPartnerService();
export const slotService = new LocalSlotService();
export const settingsService = new LocalSettingsService();

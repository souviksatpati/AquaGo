// ═══════════════════════════════════════════
//  AquaGo – Repository Interfaces
// ═══════════════════════════════════════════

import type {
  User,
  CustomerUser,
  PartnerUser,
  AdminUser,
  Order,
  Product,
  StockInventory,
  StockMovement,
  Bill,
  AuditLog,
  DeliverySlot,
  PartnerStatus,
  SystemSettings,
  AppNotification,
  PartnerRating,
} from '../types/index.js';

export interface IUserRepo {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  create(user: User): Promise<User>;
  update(id: string, updates: Partial<User>): Promise<User | null>;
  listAll(): Promise<User[]>;
  listCustomers(): Promise<CustomerUser[]>;
  delete(id: string): Promise<boolean>;
}

export interface IPartnerRepo {
  findById(id: string): Promise<PartnerUser | null>;
  findByEmail(email: string): Promise<PartnerUser | null>;
  create(partner: PartnerUser): Promise<PartnerUser>;
  update(id: string, updates: Partial<PartnerUser>): Promise<PartnerUser | null>;
  list(status?: PartnerStatus): Promise<PartnerUser[]>;
  countPending(): Promise<number>;
}

export interface IOrderRepo {
  findById(id: string): Promise<Order | null>;
  create(orderData: any): Promise<Order>;
  update(id: string, updates: Partial<Order>): Promise<Order | null>;
  list(filters?: {
    customerId?: string;
    partnerId?: string;
    status?: string;
    area?: string;
    paymentMode?: string;
    startDate?: string;
    endDate?: string;
    search?: string;
  }): Promise<Order[]>;
  listAvailableForArea?(area?: string): Promise<Order[]>;
}

export interface IStockRepo {
  getInventory(): Promise<any[]>;
  getInventoryByProduct?(productId: string): Promise<any>;
  updateInventory?(productId: string, updates: any): Promise<any>;
  adjustStock?(productId: string, delta: number, reason: string, actor: string, orderId?: string, type?: any): Promise<any>;
  recordMovement(movement: any): Promise<any>;
  listMovements(filters?: {
    productId?: string;
    type?: string;
    partnerId?: string;
    startDate?: string;
    endDate?: string;
    search?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ movements: StockMovement[]; total: number }>;
}

export interface IProductRepo {
  list(): Promise<Product[]>;
  findById(id: string): Promise<Product | null>;
  create(product: Product): Promise<Product>;
  update(id: string, updates: Partial<Product>): Promise<Product | null>;
  delete(id: string): Promise<boolean>;
}

export interface IBillRepo {
  findById(id: string): Promise<Bill | null>;
  listByCustomer(customerId: string): Promise<Bill[]>;
  listAll(): Promise<Bill[]>;
  create(bill: Bill): Promise<Bill>;
  update(id: string, updates: Partial<Bill>): Promise<Bill | null>;
}

export interface IAuditRepo {
  record(entry: AuditLog): Promise<AuditLog>;
  list(filters?: {
    entityType?: string;
    action?: string;
    performedBy?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ logs: AuditLog[]; total: number }>;
}

export interface ISettingsRepo {
  getSettings(): Promise<SystemSettings>;
  updateSettings(updates: Partial<SystemSettings>, updatedBy: string): Promise<SystemSettings>;
}

export interface INotificationRepo {
  create(notification: AppNotification): Promise<AppNotification>;
  listForRecipient(role: string, recipientId?: string, limit?: number): Promise<AppNotification[]>;
  markAsRead(id: string): Promise<boolean>;
  markAllAsRead(role: string, recipientId?: string): Promise<number>;
  getUnreadCount(role: string, recipientId?: string): Promise<number>;
}

export interface IPartnerRatingRepo {
  create(rating: PartnerRating): Promise<PartnerRating>;
  listByPartner(partnerId: string): Promise<PartnerRating[]>;
  listAll(): Promise<PartnerRating[]>;
}

export interface ISlotRepo {
  list(): Promise<DeliverySlot[]>;
  update(id: string, updates: Partial<DeliverySlot>): Promise<DeliverySlot | null>;
}

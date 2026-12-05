// ═══════════════════════════════════════════
//  AquaGo – Service Interfaces
// ═══════════════════════════════════════════

import type {
  User,
  Order,
  OrderStatus,
  Product,
  Subscription,
  Bill,
  BillStatus,
  DeliveryPartner,
  DeliverySlot,
  SiteSettings,
} from '../types';

export interface AuthService {
  getCurrentUser(): User | null;
  login(email: string, password?: string): Promise<User>;
  loginWithGoogle(credential?: string, email?: string, name?: string): Promise<User>;
  register(userData: {
    name: string;
    email: string;
    phone?: string;
    address?: string;
    city?: string;
    pincode?: string;
    password?: string;
  }): Promise<User>;
  updateProfile(userId: string, data: Partial<User>): Promise<User>;
  logout(): Promise<void>;
  adminLogin(email: string, password: string): Promise<User>;
}

export interface OrderService {
  getOrders(userId?: string): Promise<Order[]>;
  getOrderById(orderId: string): Promise<Order | null>;
  createOrder(order: Omit<Order, 'id' | 'timestamp'>): Promise<Order>;
  updateOrderStatus(orderId: string, status: OrderStatus, partnerId?: string, partnerName?: string): Promise<Order>;
  assignPartner(orderId: string, partnerId: string, partnerName: string): Promise<Order>;
}

export interface CustomerService {
  getCustomers(): Promise<User[]>;
  getCustomerById(userId: string): Promise<User | null>;
  updateCustomer(userId: string, data: Partial<User>): Promise<User>;
}

export interface SubscriptionService {
  getSubscriptions(userId?: string): Promise<Subscription[]>;
  createSubscription(sub: Omit<Subscription, 'id' | 'status'>): Promise<Subscription>;
  updateSubscriptionStatus(id: string, status: 'active' | 'paused' | 'cancelled'): Promise<Subscription>;
}

export interface BillService {
  getBills(userId?: string): Promise<Bill[]>;
  createBill(bill: Omit<Bill, 'date'>): Promise<Bill>;
  markBillStatus(billId: string, status: BillStatus): Promise<Bill>;
  getBillStats(userId?: string): Promise<{ total: number; pending: number; paid: number; due: number }>;
}

export interface ProductService {
  getProducts(): Promise<Product[]>;
  updateProduct(id: string, data: Partial<Product>): Promise<Product>;
}

export interface PartnerService {
  getPartners(): Promise<DeliveryPartner[]>;
  addPartner(partner: Omit<DeliveryPartner, 'id' | 'assignedOrdersCount'>): Promise<DeliveryPartner>;
  updatePartner(id: string, data: Partial<DeliveryPartner>): Promise<DeliveryPartner>;
  deletePartner(id: string): Promise<void>;
}

export interface SlotService {
  getSlots(): Promise<DeliverySlot[]>;
  updateSlot(id: string, data: Partial<DeliverySlot>): Promise<DeliverySlot>;
}

export interface SettingsService {
  getSettings(): Promise<SiteSettings>;
  updateSettings(data: Partial<SiteSettings>): Promise<SiteSettings>;
}

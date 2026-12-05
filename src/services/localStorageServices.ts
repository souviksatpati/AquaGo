// ═══════════════════════════════════════════
//  AquaGo – LocalStorage Service Implementation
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
import type {
  AuthService,
  OrderService,
  CustomerService,
  SubscriptionService,
  BillService,
  ProductService,
  PartnerService,
  SlotService,
  SettingsService,
} from './types';
import {
  SEED_USERS,
  SEED_PARTNERS,
  SEED_PRODUCTS,
  SEED_SLOTS,
  SEED_ORDERS,
  SEED_SUBSCRIPTIONS,
  SEED_BILLS,
  SEED_SETTINGS,
} from '../data/seed';

const KEYS = {
  users: 'ago_users',
  currentUser: 'ago_current_user',
  orders: 'ago_orders',
  partners: 'ago_partners',
  products: 'ago_products',
  slots: 'ago_slots',
  subs: 'ago_subs',
  bills: 'ago_bills',
  settings: 'ago_settings',
  orderCounter: 'ago_order_counter',
  theme: 'ago_theme',
} as const;

function getItem<T>(key: string, defaultValue: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(defaultValue));
      return defaultValue;
    }
    return JSON.parse(raw) as T;
  } catch {
    return defaultValue;
  }
}

function setItem<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
}

// ─── AUTH SERVICE ───
export class LocalAuthService implements AuthService {
  getCurrentUser(): User | null {
    try {
      const raw = localStorage.getItem(KEYS.currentUser);
      return raw ? (JSON.parse(raw) as User) : null;
    } catch {
      return null;
    }
  }

  async login(email: string, password?: string): Promise<User> {
    const users = getItem<User[]>(KEYS.users, SEED_USERS);
    const normalizedEmail = email.trim().toLowerCase();
    const user = users.find((u) => u.email.toLowerCase() === normalizedEmail);

    if (!user) {
      throw new Error('Account not found with this email.');
    }
    if (password && user.password && user.password !== password) {
      throw new Error('Incorrect password. Please try again.');
    }

    const { password: _, ...cleanUser } = user;
    setItem(KEYS.currentUser, cleanUser);
    return cleanUser as User;
  }

  async loginWithGoogle(_credential?: string, email?: string, name?: string): Promise<User> {
    const users = getItem<User[]>(KEYS.users, SEED_USERS);
    const targetEmail = (email || 'google.user@aquago.in').toLowerCase();
    const targetName = name || 'Google Customer';

    let user = users.find((u) => u.email.toLowerCase() === targetEmail);

    if (!user) {
      user = {
        id: `usr_g_${Date.now()}`,
        name: targetName,
        email: targetEmail,
        role: 'customer',
        isProfileComplete: false,
        createdAt: new Date().toISOString(),
      };
      users.push(user);
      setItem(KEYS.users, users);
    }

    const { password: _, ...cleanUser } = user;
    setItem(KEYS.currentUser, cleanUser);
    return cleanUser as User;
  }

  async register(userData: {
    name: string;
    email: string;
    phone?: string;
    address?: string;
    city?: string;
    pincode?: string;
    password?: string;
  }): Promise<User> {
    const users = getItem<User[]>(KEYS.users, SEED_USERS);
    const normalizedEmail = userData.email.trim().toLowerCase();

    if (users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      throw new Error('An account with this email already exists.');
    }

    const isComplete = Boolean(userData.phone && userData.address);

    const newUser: User = {
      id: `usr_${Date.now()}`,
      name: userData.name.trim(),
      email: normalizedEmail,
      phone: userData.phone?.trim(),
      address: userData.address?.trim(),
      city: userData.city?.trim() || 'Sarenga, Bankura',
      pincode: userData.pincode?.trim() || '722150',
      role: 'customer',
      isProfileComplete: isComplete,
      createdAt: new Date().toISOString(),
      password: userData.password || 'user123',
    };

    users.push(newUser);
    setItem(KEYS.users, users);

    const { password: _, ...cleanUser } = newUser;
    setItem(KEYS.currentUser, cleanUser);
    return cleanUser as User;
  }

  async updateProfile(userId: string, data: Partial<User>): Promise<User> {
    const users = getItem<User[]>(KEYS.users, SEED_USERS);
    const index = users.findIndex((u) => u.id === userId);

    if (index === -1) {
      throw new Error('User not found.');
    }

    const existing = users[index];
    const updated = {
      ...existing,
      ...data,
      isProfileComplete: Boolean(
        (data.phone || existing.phone) && (data.address || existing.address)
      ),
    } as User;

    users[index] = updated;
    setItem(KEYS.users, users);

    const current = this.getCurrentUser();
    if (current && current.id === userId) {
      const { password: _, ...cleanUser } = updated;
      setItem(KEYS.currentUser, cleanUser);
    }

    return updated;
  }

  async logout(): Promise<void> {
    localStorage.removeItem(KEYS.currentUser);
  }

  async adminLogin(_email: string, _password: string): Promise<User> {
    throw new Error('Admin login must be authenticated via the backend server.');
  }
}

// ─── ORDER SERVICE ───
export class LocalOrderService implements OrderService {
  private getNextCounter(): number {
    const current = parseInt(localStorage.getItem(KEYS.orderCounter) || '5', 10);
    localStorage.setItem(KEYS.orderCounter, String(current + 1));
    return current;
  }

  async getOrders(userId?: string): Promise<Order[]> {
    const orders = getItem<Order[]>(KEYS.orders, SEED_ORDERS);
    if (!userId) return orders;
    return orders.filter((o) => o.userId === userId);
  }

  async getOrderById(orderId: string): Promise<Order | null> {
    const orders = getItem<Order[]>(KEYS.orders, SEED_ORDERS);
    const found = orders.find((o) => o.id.toLowerCase() === orderId.toLowerCase());
    return found || null;
  }

  async createOrder(order: Omit<Order, 'id' | 'timestamp'>): Promise<Order> {
    const orders = getItem<Order[]>(KEYS.orders, SEED_ORDERS);
    const num = this.getNextCounter();
    const id = `AGO-2026-${String(num).padStart(3, '0')}`;

    const newOrder: Order = {
      ...order,
      id,
      timestamp: new Date().toISOString(),
    };

    orders.unshift(newOrder);
    setItem(KEYS.orders, orders);
    return newOrder;
  }

  async updateOrderStatus(
    orderId: string,
    status: OrderStatus,
    partnerId?: string,
    partnerName?: string
  ): Promise<Order> {
    const orders = getItem<Order[]>(KEYS.orders, SEED_ORDERS);
    const index = orders.findIndex((o) => o.id === orderId);

    if (index === -1) throw new Error('Order not found');

    const updated: Order = {
      ...orders[index],
      status,
      ...(partnerId ? { partnerId, partnerName } : {}),
    };

    orders[index] = updated;
    setItem(KEYS.orders, orders);
    return updated;
  }

  async assignPartner(orderId: string, partnerId: string, partnerName: string): Promise<Order> {
    return this.updateOrderStatus(orderId, 'Confirmed', partnerId, partnerName);
  }
}

// ─── CUSTOMER SERVICE ───
export class LocalCustomerService implements CustomerService {
  async getCustomers(): Promise<User[]> {
    const users = getItem<User[]>(KEYS.users, SEED_USERS);
    return users.filter((u) => u.role === 'customer');
  }

  async getCustomerById(userId: string): Promise<User | null> {
    const users = getItem<User[]>(KEYS.users, SEED_USERS);
    return users.find((u) => u.id === userId) || null;
  }

  async updateCustomer(userId: string, data: Partial<User>): Promise<User> {
    const users = getItem<User[]>(KEYS.users, SEED_USERS);
    const index = users.findIndex((u) => u.id === userId);
    if (index === -1) throw new Error('Customer not found');

    const updated = { ...users[index], ...data } as User;
    users[index] = updated;
    setItem(KEYS.users, users);
    return updated;
  }
}

// ─── SUBSCRIPTION SERVICE ───
export class LocalSubscriptionService implements SubscriptionService {
  async getSubscriptions(userId?: string): Promise<Subscription[]> {
    const subs = getItem<Subscription[]>(KEYS.subs, SEED_SUBSCRIPTIONS);
    if (!userId) return subs;
    return subs.filter((s) => s.userId === userId);
  }

  async createSubscription(sub: Omit<Subscription, 'id' | 'status'>): Promise<Subscription> {
    const subs = getItem<Subscription[]>(KEYS.subs, SEED_SUBSCRIPTIONS);
    const id = `SUB-2026-${String(subs.length + 1).padStart(2, '0')}`;
    const newSub: Subscription = {
      ...sub,
      id,
      status: 'active',
    };
    subs.unshift(newSub);
    setItem(KEYS.subs, subs);
    return newSub;
  }

  async updateSubscriptionStatus(
    id: string,
    status: 'active' | 'paused' | 'cancelled'
  ): Promise<Subscription> {
    const subs = getItem<Subscription[]>(KEYS.subs, SEED_SUBSCRIPTIONS);
    const index = subs.findIndex((s) => s.id === id);
    if (index === -1) throw new Error('Subscription not found');

    const updated: Subscription = { ...subs[index], status };
    subs[index] = updated;
    setItem(KEYS.subs, subs);
    return updated;
  }
}

// ─── BILL SERVICE ───
export class LocalBillService implements BillService {
  async getBills(userId?: string): Promise<Bill[]> {
    const bills = getItem<Bill[]>(KEYS.bills, SEED_BILLS);
    if (!userId) return bills;
    return bills.filter((b) => b.userId === userId);
  }

  async createBill(bill: Omit<Bill, 'date'>): Promise<Bill> {
    const bills = getItem<Bill[]>(KEYS.bills, SEED_BILLS);
    const newBill: Bill = {
      ...bill,
      date: new Date().toISOString().split('T')[0],
    };
    bills.unshift(newBill);
    setItem(KEYS.bills, bills);
    return newBill;
  }

  async markBillStatus(billId: string, status: BillStatus): Promise<Bill> {
    const bills = getItem<Bill[]>(KEYS.bills, SEED_BILLS);
    const index = bills.findIndex((b) => b.id === billId);
    if (index === -1) throw new Error('Bill not found');

    const updated = { ...bills[index], status };
    bills[index] = updated;
    setItem(KEYS.bills, bills);
    return updated;
  }

  async getBillStats(userId?: string): Promise<{
    total: number;
    pending: number;
    paid: number;
    due: number;
  }> {
    const bills = await this.getBills(userId);
    const total = bills.length;
    const pending = bills.filter((b) => b.status !== 'paid').length;
    const paid = bills.filter((b) => b.status === 'paid').length;
    const due = bills
      .filter((b) => b.status !== 'paid')
      .reduce((acc, curr) => acc + curr.amount, 0);

    return { total, pending, paid, due };
  }
}

// ─── PRODUCT SERVICE ───
export class LocalProductService implements ProductService {
  async getProducts(): Promise<Product[]> {
    return getItem<Product[]>(KEYS.products, SEED_PRODUCTS);
  }

  async updateProduct(id: string, data: Partial<Product>): Promise<Product> {
    const products = getItem<Product[]>(KEYS.products, SEED_PRODUCTS);
    const index = products.findIndex((p) => p.id === id);
    if (index === -1) throw new Error('Product not found');

    const updated = { ...products[index], ...data };
    products[index] = updated;
    setItem(KEYS.products, products);
    return updated;
  }
}

// ─── PARTNER SERVICE ───
export class LocalPartnerService implements PartnerService {
  async getPartners(): Promise<DeliveryPartner[]> {
    return getItem<DeliveryPartner[]>(KEYS.partners, SEED_PARTNERS);
  }

  async addPartner(
    partner: Omit<DeliveryPartner, 'id' | 'assignedOrdersCount'>
  ): Promise<DeliveryPartner> {
    const partners = getItem<DeliveryPartner[]>(KEYS.partners, SEED_PARTNERS);
    const newPartner: DeliveryPartner = {
      ...partner,
      id: `dp_${Date.now()}`,
      assignedOrdersCount: 0,
    };
    partners.push(newPartner);
    setItem(KEYS.partners, partners);
    return newPartner;
  }

  async updatePartner(id: string, data: Partial<DeliveryPartner>): Promise<DeliveryPartner> {
    const partners = getItem<DeliveryPartner[]>(KEYS.partners, SEED_PARTNERS);
    const index = partners.findIndex((p) => p.id === id);
    if (index === -1) throw new Error('Partner not found');

    const updated = { ...partners[index], ...data };
    partners[index] = updated;
    setItem(KEYS.partners, partners);
    return updated;
  }

  async deletePartner(id: string): Promise<void> {
    let partners = getItem<DeliveryPartner[]>(KEYS.partners, SEED_PARTNERS);
    partners = partners.filter((p) => p.id !== id);
    setItem(KEYS.partners, partners);
  }
}

// ─── SLOT SERVICE ───
export class LocalSlotService implements SlotService {
  async getSlots(): Promise<DeliverySlot[]> {
    return getItem<DeliverySlot[]>(KEYS.slots, SEED_SLOTS);
  }

  async updateSlot(id: string, data: Partial<DeliverySlot>): Promise<DeliverySlot> {
    const slots = getItem<DeliverySlot[]>(KEYS.slots, SEED_SLOTS);
    const index = slots.findIndex((s) => s.id === id);
    if (index === -1) throw new Error('Slot not found');

    const updated = { ...slots[index], ...data };
    slots[index] = updated;
    setItem(KEYS.slots, slots);
    return updated;
  }
}

// ─── SETTINGS SERVICE ───
export class LocalSettingsService implements SettingsService {
  async getSettings(): Promise<SiteSettings> {
    return getItem<SiteSettings>(KEYS.settings, SEED_SETTINGS);
  }

  async updateSettings(data: Partial<SiteSettings>): Promise<SiteSettings> {
    const settings = getItem<SiteSettings>(KEYS.settings, SEED_SETTINGS);
    const updated = { ...settings, ...data };
    setItem(KEYS.settings, updated);
    return updated;
  }
}

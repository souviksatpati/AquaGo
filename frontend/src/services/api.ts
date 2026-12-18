// ═══════════════════════════════════════════
//  AquaGo – Typed Backend API Client
// ═══════════════════════════════════════════

import type {
  CustomerUser,
  DealerUser,
  PartnerUser,
  AdminUser,
  User,
  Order,
  Product,
  StockMovement,
  Subscription,
  Bill,
  AuditLog,
  DeliverySlot,
  PartnerStatus,
  SystemSettings,
  AppNotification,
} from '../types';

const BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';

export type AuthRoleKey = 'customer' | 'dealer' | 'partner' | 'admin';

export const SESSION_KEYS: Record<AuthRoleKey, string> = {
  customer: 'ago_session_customer',
  dealer: 'ago_session_dealer',
  partner: 'ago_session_partner',
  admin: 'ago_session_admin',
} as const;

export interface SessionData<T extends User = User> {
  token: string;
  user: T;
}

export function getSession<T extends User>(role: AuthRoleKey): SessionData<T> | null {
  try {
    const raw = localStorage.getItem(SESSION_KEYS[role]);
    if (!raw) return null;
    return JSON.parse(raw) as SessionData<T>;
  } catch {
    return null;
  }
}

export function saveSession<T extends User>(role: AuthRoleKey, data: SessionData<T>): void {
  localStorage.setItem(SESSION_KEYS[role], JSON.stringify(data));
}

export function clearSession(role: AuthRoleKey): void {
  localStorage.removeItem(SESSION_KEYS[role]);
}

const inflightRefreshes = new Map<AuthRoleKey, Promise<SessionData | null>>();

export async function refreshRoleSession(role: AuthRoleKey): Promise<SessionData | null> {
  const existing = inflightRefreshes.get(role);
  if (existing) return existing;

  const p = (async () => {
    try {
      const res = await fetch(`${BASE_URL}/auth/${role}/refresh`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        credentials: 'include',
      });
      if (!res.ok) {
        clearSession(role);
        return null;
      }
      const data = (await res.json()) as { token: string; user: User };
      if (data?.token && data?.user) {
        const sessionData: SessionData = { token: data.token, user: data.user };
        saveSession(role, sessionData);
        window.dispatchEvent(new CustomEvent('aquago-session-updated', { detail: { role, session: sessionData } }));
        return sessionData;
      }
      clearSession(role);
      return null;
    } catch {
      return null;
    } finally {
      inflightRefreshes.delete(role);
    }
  })();

  inflightRefreshes.set(role, p);
  return p;
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {},
  role?: AuthRoleKey,
  retried = false
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  if (role) {
    const session = getSession(role);
    if (session?.token) {
      headers.set('Authorization', `Bearer ${session.token}`);
    }
  }

  const url = `${BASE_URL}${endpoint}`;
  const response = await fetch(url, { ...options, headers, credentials: 'include' });

  if (response.status === 401 && role && !retried) {
    const refreshed = await refreshRoleSession(role);
    if (refreshed?.token) {
      return request<T>(endpoint, options, role, true);
    }
  }

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({ error: 'Request failed' }));
    const errorMsg = errorBody.error || `HTTP ${response.status}: ${response.statusText}`;

    if (response.status === 401 && role) {
      clearSession(role);
    }

    const err = new Error(errorMsg) as Error & { status?: number; data?: any };
    err.status = response.status;
    err.data = errorBody;
    throw err;
  }

  return response.json() as Promise<T>;
}

// ─── AUTH APIS ───
export const apiAuth = {
  registerCustomer: (data: any) =>
    request<{ user: CustomerUser; token: string }>('/auth/customer/register', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  loginCustomer: (email: string, password?: string, keepMeSignedIn = true) =>
    request<{ user: CustomerUser; token: string }>('/auth/customer/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, keepMeSignedIn }),
    }),

  registerDealer: (data: any) =>
    request<{ user: DealerUser; token: string; status: string }>('/auth/dealer/register', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  loginDealer: (email: string, password?: string, keepMeSignedIn = true) =>
    request<{ user: DealerUser; token: string }>('/auth/dealer/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, keepMeSignedIn }),
    }),

  registerPartner: (data: any) =>
    request<{ user: PartnerUser; token: string; status: PartnerStatus }>('/auth/partner/register', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  loginPartner: (email: string, password?: string, keepMeSignedIn = true) =>
    request<{ user: PartnerUser; token: string }>('/auth/partner/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, keepMeSignedIn }),
    }),

  loginAdmin: (id: string, password?: string, keepMeSignedIn = true) =>
    request<{ user: AdminUser; token: string }>('/auth/admin/login', {
      method: 'POST',
      body: JSON.stringify({ id, email: id, password, keepMeSignedIn }),
    }),

  forgotPassword: (identifier: string) =>
    request<{ message: string; devResetToken?: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ identifier }),
    }),

  resetPassword: (token: string, newPassword: string) =>
    request<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, newPassword }),
    }),

  changePassword: (role: AuthRoleKey, currentPassword: string, newPassword: string) =>
    request<{ message: string }>(
      '/auth/change-password',
      {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      },
      role
    ),

  getMe: <T extends User>(role: AuthRoleKey) =>
    request<{ user: T }>('/auth/me', { method: 'GET' }, role),

  logout: (role: AuthRoleKey) =>
    request<{ message: string }>(`/auth/${role}/logout`, { method: 'POST' }, role),

  logoutAll: (role: AuthRoleKey) =>
    request<{ message: string }>('/auth/logout-all', { method: 'POST' }, role),
};

// ─── CUSTOMER APIS ───
export const apiCustomer = {
  getOrders: () => request<{ orders: Order[] }>('/customer/orders', { method: 'GET' }, 'customer'),

  getOrderById: (id: string) =>
    request<{ order: Order }>(`/customer/orders/${id}`, { method: 'GET' }, 'customer'),

  createOrder: (data: any) =>
    request<{ message: string; order: Order }>('/customer/orders', {
      method: 'POST',
      body: JSON.stringify(data),
    }, 'customer'),

  getSubscriptions: () =>
    request<{ subscriptions: Subscription[] }>('/customer/subscriptions', { method: 'GET' }, 'customer'),

  createSubscription: (data: any) =>
    request<{ message: string; subscription: Subscription }>('/customer/subscriptions', {
      method: 'POST',
      body: JSON.stringify(data),
    }, 'customer'),

  updateSubscription: (id: string, data: any) =>
    request<{ message: string; subscription: Subscription }>(`/customer/subscriptions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }, 'customer'),

  getBills: () => request<{ bills: Bill[] }>('/customer/bills', { method: 'GET' }, 'customer'),

  payBill: (id: string, paymentMode: string = 'upi') =>
    request<{ message: string; bill: Bill }>(`/customer/bills/${id}/pay`, {
      method: 'POST',
      body: JSON.stringify({ paymentMode }),
    }, 'customer'),

  // Ratings & In-App Notifications
  ratePartner: (orderId: string, rating: number, feedback?: string) =>
    request<{ message: string; partnerRating: number }>(`/customer/orders/${orderId}/rate`, {
      method: 'POST',
      body: JSON.stringify({ rating, feedback }),
    }, 'customer'),

  getNotifications: () =>
    request<{ notifications: AppNotification[]; unreadCount: number }>('/customer/notifications', {
      method: 'GET',
    }, 'customer'),

  markNotificationRead: (id: string) =>
    request<{ success: boolean }>(`/customer/notifications/${id}/read`, {
      method: 'PUT',
    }, 'customer'),

  markAllNotificationsRead: () =>
    request<{ success: boolean; count: number }>('/customer/notifications/read-all', {
      method: 'PUT',
    }, 'customer'),

  getProfile: () => request<{ user: CustomerUser; profile?: CustomerUser }>('/customer/profile', { method: 'GET' }, 'customer'),

  updateProfile: (data: Partial<CustomerUser>) =>
    request<{ message: string; user: CustomerUser }>('/customer/profile', {
      method: 'PUT',
      body: JSON.stringify(data),
    }, 'customer'),

  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ message: string }>('/customer/password', {
      method: 'PUT',
      body: JSON.stringify({ currentPassword, newPassword }),
    }, 'customer'),

  getAddresses: () =>
    request<{ addresses: import('../types').SavedAddress[] }>('/customer/addresses', { method: 'GET' }, 'customer'),

  createAddress: (data: any) =>
    request<{ message: string; address: import('../types').SavedAddress }>('/customer/addresses', {
      method: 'POST',
      body: JSON.stringify(data),
    }, 'customer'),

  updateAddress: (id: string, data: any) =>
    request<{ message: string; address: import('../types').SavedAddress }>(`/customer/addresses/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }, 'customer'),

  deleteAddress: (id: string) =>
    request<{ message: string }>(`/customer/addresses/${id}`, {
      method: 'DELETE',
    }, 'customer'),

  setDefaultAddress: (id: string) =>
    request<{ message: string; address: import('../types').SavedAddress }>(`/customer/addresses/${id}/default`, {
      method: 'POST',
    }, 'customer'),

  mergeDuplicateAddresses: () =>
    request<{ message: string; mergedCount: number; addresses: import('../types').SavedAddress[] }>('/customer/addresses/merge-duplicates', {
      method: 'POST',
    }, 'customer'),

  cancelOrder: (id: string, reason?: string) =>
    request<{ message: string; order: Order }>(`/customer/orders/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }, 'customer'),

  getMenu: () =>
    request<{ products: Product[] }>('/customer/menu', { method: 'GET' }),

  getSettings: () =>
    request<{ settings: SystemSettings }>('/settings', { method: 'GET' }),

  getPaymentMethods: () =>
    request<{
      paymentMethods: {
        cod: { id: string; label: string; active: boolean; description: string };
        online: { id: string; label: string; active: boolean; provider: string; badge: string; description: string };
      };
    }>('/payment-methods', { method: 'GET' }),

  getCatalog: () =>
    request<{ products: Product[]; slots: DeliverySlot[] }>('/customer/catalog', { method: 'GET' }),
};

// ─── PARTNER APIS ───
export const apiPartner = {
  getDashboard: () =>
    request<{
      partner: PartnerUser;
      stats: {
        todayDeliveriesCount: number;
        todayEarnings: number;
        cashInHand: number;
        activeOrdersCount: number;
        availableOrdersCount: number;
      };
    }>('/partner/dashboard', { method: 'GET' }, 'partner'),

  getAvailableOrders: () =>
    request<{ orders: Order[] }>('/partner/orders/available', { method: 'GET' }, 'partner'),

  getMyOrders: () =>
    request<{ orders: Order[] }>('/partner/orders/my', { method: 'GET' }, 'partner'),

  acceptOrder: (id: string) =>
    request<{ message: string; order: Order }>(`/partner/orders/${id}/accept`, {
      method: 'POST',
    }, 'partner'),

  rejectOrder: (id: string, reason?: string) =>
    request<{ message: string; order: Order }>(`/partner/orders/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }, 'partner'),

  startDelivery: (id: string) =>
    request<{ message: string; order: Order }>(`/partner/orders/${id}/start`, {
      method: 'POST',
    }, 'partner'),

  updateOrderStatus: (id: string, status: string, failureReason?: string) =>
    request<{ message: string; order: Order }>(`/partner/orders/${id}/status`, {
      method: 'POST',
      body: JSON.stringify({ status, failureReason }),
    }, 'partner'),

  completeDelivery: (id: string, options?: { cashCollected?: boolean; deliveryCode?: string }) =>
    request<{ message: string; order: Order }>(`/partner/orders/${id}/deliver`, {
      method: 'POST',
      body: JSON.stringify(options || { cashCollected: true }),
    }, 'partner'),

  getProfile: () =>
    request<{ partner: PartnerUser }>('/partner/profile', { method: 'GET' }, 'partner'),

  updateProfile: (data: Partial<PartnerUser>) =>
    request<{ message: string; partner: PartnerUser }>('/partner/profile', {
      method: 'PUT',
      body: JSON.stringify(data),
    }, 'partner'),

  reapply: (data: { name: string; phone: string; homeAddress: string; homeLat?: number; homeLng?: number }) =>
    request<{ message: string; partner: PartnerUser }>('/partner/reapply', {
      method: 'POST',
      body: JSON.stringify(data),
    }, 'partner'),

  getStock: () =>
    request<{
      stockInHand: Record<string, number>;
      emptyJarsInHand: number;
      cashInHand: number;
      rating: number;
      ratingsCount: number;
      recentMovements: StockMovement[];
    }>('/partner/stock', { method: 'GET' }, 'partner'),

  getEarnings: () =>
    request<{
      totalEarnings: number;
      cashInHand: number;
      completedDeliveriesCount: number;
      history: any[];
    }>('/partner/earnings', { method: 'GET' }, 'partner'),

  toggleOnline: (isOnline?: boolean) =>
    request<{ message: string; isOnline: boolean }>('/partner/toggle-online', {
      method: 'POST',
      body: JSON.stringify({ isOnline }),
    }, 'partner'),

  // Partner in-app notifications
  getNotifications: () =>
    request<{ notifications: AppNotification[]; unreadCount: number }>('/partner/notifications', {
      method: 'GET',
    }, 'partner'),

  markNotificationRead: (id: string) =>
    request<{ success: boolean }>(`/partner/notifications/${id}/read`, {
      method: 'PUT',
    }, 'partner'),

  markAllNotificationsRead: () =>
    request<{ success: boolean; count: number }>('/partner/notifications/read-all', {
      method: 'PUT',
    }, 'partner'),
};

// ─── ADMIN APIS ───
export const apiAdmin = {
  getDashboard: () => request<any>('/admin/dashboard', { method: 'GET' }, 'admin'),

  getRevenue: () => request<any>('/admin/revenue', { method: 'GET' }, 'admin'),

  getPayments: () => request<{ payments: any[] }>('/admin/payments', { method: 'GET' }, 'admin'),

  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ message: string }>('/admin/profile/password', {
      method: 'PUT',
      body: JSON.stringify({ currentPassword, newPassword }),
    }, 'admin'),

  getPartners: (status?: PartnerStatus) =>
    request<{ partners: PartnerUser[] }>(`/admin/partners${status ? `?status=${status}` : ''}`, {
      method: 'GET',
    }, 'admin'),

  createPartner: (data: {
    name: string;
    phone: string;
    email: string;
    password: string;
    address?: string;
    status?: 'PENDING' | 'APPROVED';
  }) =>
    request<{ message: string; partner: PartnerUser }>('/admin/partners', {
      method: 'POST',
      body: JSON.stringify(data),
    }, 'admin'),

  updatePartner: (id: string, data: Partial<PartnerUser>) =>
    request<{ message: string; partner: PartnerUser }>(`/admin/partners/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }, 'admin'),

  approvePartner: (id: string) =>
    request<{ message: string; partner: PartnerUser }>(`/admin/partners/${id}/approve`, {
      method: 'POST',
    }, 'admin'),

  rejectPartner: (id: string, reason: string) =>
    request<{ message: string; partner: PartnerUser }>(`/admin/partners/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }, 'admin'),

  suspendPartner: (id: string) =>
    request<{ message: string; partner: PartnerUser }>(`/admin/partners/${id}/suspend`, {
      method: 'POST',
    }, 'admin'),

  reactivatePartner: (id: string) =>
    request<{ message: string; partner: PartnerUser }>(`/admin/partners/${id}/reactivate`, {
      method: 'POST',
    }, 'admin'),

  // Reporting (IST)
  getReportSummary: (params: { range: string; from?: string; to?: string; orderType?: string }) => {
    const q = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '') as [string, string][]
    ).toString();
    return request<any>(`/admin/reports/summary?${q}`, { method: 'GET' }, 'admin');
  },

  getReportOrders: (params: {
    range: string;
    from?: string;
    to?: string;
    orderType?: string;
    status?: string;
    page?: number;
    limit?: number;
  }) => {
    const q = new URLSearchParams(
      Object.entries(params)
        .filter(([, v]) => v !== undefined && v !== '')
        .map(([k, v]) => [k, String(v)])
    ).toString();
    return request<any>(`/admin/reports/orders?${q}`, { method: 'GET' }, 'admin');
  },

  getPartnersPerformance: (params: { range: string; from?: string; to?: string }) => {
    const q = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== '') as [string, string][]
    ).toString();
    return request<{ range: string; from: string; to: string; partners: any[] }>(
      `/admin/partners/performance?${q}`,
      { method: 'GET' },
      'admin'
    );
  },

  // Price for Dealer & Price History
  getDealerPrices: () =>
    request<{ products: any[] }>('/admin/dealer-prices', { method: 'GET' }, 'admin'),

  bulkUpdateDealerPrices: (items: Array<{ productId: string; dealerPricePaise: number | null }>) =>
    request<{ message: string; products: any[] }>(
      '/admin/dealer-prices',
      {
        method: 'PUT',
        body: JSON.stringify({ items }),
      },
      'admin'
    ),

  updateProductDealerPrice: (id: string, dealerPricePaise: number | null) =>
    request<{ message: string; product: any }>(
      `/admin/products/${id}/dealer-price`,
      {
        method: 'PUT',
        body: JSON.stringify({ dealerPricePaise }),
      },
      'admin'
    ),

  getProductPriceHistory: (id: string) =>
    request<{ history: any[] }>(`/admin/products/${id}/price-history`, { method: 'GET' }, 'admin'),

  // Dealers Management
  getDealers: (status?: string) =>
    request<{ dealers: DealerUser[] }>(
      `/admin/dealers${status ? `?status=${encodeURIComponent(status)}` : ''}`,
      { method: 'GET' },
      'admin'
    ),

  approveDealer: (id: string) =>
    request<{ message: string; dealer: DealerUser }>(`/admin/dealers/${id}/approve`, { method: 'POST' }, 'admin'),

  rejectDealer: (id: string, reason: string) =>
    request<{ message: string; dealer: DealerUser }>(
      `/admin/dealers/${id}/reject`,
      { method: 'POST', body: JSON.stringify({ reason }) },
      'admin'
    ),

  suspendDealer: (id: string) =>
    request<{ message: string; dealer: DealerUser }>(`/admin/dealers/${id}/suspend`, { method: 'POST' }, 'admin'),

  reactivateDealer: (id: string) =>
    request<{ message: string; dealer: DealerUser }>(`/admin/dealers/${id}/reactivate`, { method: 'POST' }, 'admin'),

  getOrders: (params?: { status?: string; search?: string; partnerId?: string }) => {
    const q = new URLSearchParams(
      Object.entries(params || {}).filter(([, v]) => Boolean(v)) as [string, string][]
    ).toString();
    return request<{ orders: Order[] }>(`/admin/orders${q ? `?${q}` : ''}`, { method: 'GET' }, 'admin');
  },

  getNeedsActionQueue: () =>
    request<{ orders: Order[] }>('/admin/orders/needs-action', { method: 'GET' }, 'admin'),

  getOrderById: (id: string) =>
    request<{ order: Order }>(`/admin/orders/${id}`, { method: 'GET' }, 'admin'),

  assignOrder: (id: string, partnerId: string) =>
    request<{ message: string; order: Order }>(`/admin/orders/${id}/assign`, {
      method: 'POST',
      body: JSON.stringify({ partnerId }),
    }, 'admin'),

  cancelOrder: (id: string, reason: string) =>
    request<{ message: string; order: Order }>(`/admin/orders/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }, 'admin'),

  getProducts: () => request<{ products: Product[] }>('/admin/products', { method: 'GET' }, 'admin'),

  createProduct: (data: FormData | Record<string, any>) =>
    request<{ message: string; product: Product }>('/admin/products', {
      method: 'POST',
      body: data instanceof FormData ? data : JSON.stringify(data),
    }, 'admin'),

  updateProduct: (id: string, data: FormData | Record<string, any>) =>
    request<{ message: string; product: Product }>(`/admin/products/${id}`, {
      method: 'PUT',
      body: data instanceof FormData ? data : JSON.stringify(data),
    }, 'admin'),

  deleteProduct: (id: string) =>
    request<{ message: string }>(`/admin/products/${id}`, { method: 'DELETE' }, 'admin'),

  adjustProductStock: (id: string, change: number, reason: string) =>
    request<{ message: string; result: any }>(`/admin/products/${id}/stock`, {
      method: 'POST',
      body: JSON.stringify({ change, reason }),
    }, 'admin'),

  getStockSummary: () =>
    request<{
      inventory: Array<{
        productId: string;
        productName: string;
        size?: string;
        quantity: number;
        minStock: number;
        status: 'ok' | 'low' | 'out';
        updatedAt: string;
      }>;
    }>('/admin/stock', { method: 'GET' }, 'admin'),

  getMovements: (params?: { productId?: string; limit?: number; offset?: number }) => {
    const q = new URLSearchParams(
      Object.entries(params || {}).filter(([, v]) => v !== undefined && v !== '') as [string, string][]
    ).toString();
    return request<{ movements: StockMovement[]; total: number }>(
      `/admin/stock/movements${q ? `?${q}` : ''}`,
      { method: 'GET' },
      'admin'
    );
  },

  getSettings: () => request<{ settings: any }>('/admin/settings', { method: 'GET' }, 'admin'),

  updateSettings: (data: Record<string, any>) =>
    request<{ message: string; settings: any }>('/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(data),
    }, 'admin'),

  getAuditLogs: (params?: {
    entityType?: string;
    action?: string;
    search?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
    offset?: number;
  }) => {
    const q = new URLSearchParams(
      Object.entries(params || {}).filter(([, v]) => v !== undefined && v !== '') as [string, string][]
    ).toString();
    return request<{ logs: AuditLog[]; total: number }>(`/admin/audit-logs${q ? `?${q}` : ''}`, { method: 'GET' }, 'admin');
  },

  getReports: (params?: { period?: string; startDate?: string; endDate?: string }) => {
    const q = new URLSearchParams(params as any).toString();
    return request<{ report: any }>(`/admin/revenue${q ? `?${q}` : ''}`, { method: 'GET' }, 'admin');
  },

  getNotifications: () =>
    request<{ notifications: AppNotification[]; unreadCount: number }>('/admin/notifications', {
      method: 'GET',
    }, 'admin').catch(() => ({ notifications: [], unreadCount: 0 })),

  markNotificationRead: (id: string) =>
    request<{ success: boolean }>(`/admin/notifications/${id}/read`, {
      method: 'PUT',
    }, 'admin').catch(() => ({ success: false })),

  markAllNotificationsRead: () =>
    request<{ success: boolean; count: number }>('/admin/notifications/read-all', {
      method: 'PUT',
    }, 'admin').catch(() => ({ success: false, count: 0 })),
};

// ─── DEALER APIS ───
export const apiDealer = {
  getProfile: () => request<{ dealer: DealerUser }>('/dealer/profile', { method: 'GET' }, 'dealer'),

  reapply: (data: {
    businessName: string;
    contactName: string;
    mobile: string;
    businessAddress: string;
    gstin?: string;
  }) =>
    request<{ message: string; dealer: DealerUser }>(
      '/dealer/reapply',
      { method: 'PUT', body: JSON.stringify(data) },
      'dealer'
    ),

  getProducts: () =>
    request<{
      products: Array<{
        id: string;
        name: string;
        size?: string;
        description?: string;
        imageUrl?: string;
        dealerPricePaise: number;
        dealerPrice: number;
        stockQty: number;
        isActive: boolean;
      }>;
    }>('/dealer/products', { method: 'GET' }, 'dealer'),

  createOrder: (data: any) =>
    request<{ message: string; order: Order }>(
      '/dealer/orders',
      {
        method: 'POST',
        body: JSON.stringify(data),
      },
      'dealer'
    ),

  getOrders: () => request<{ orders: Order[] }>('/dealer/orders', { method: 'GET' }, 'dealer'),

  getOrderById: (id: string) => request<{ order: Order }>(`/dealer/orders/${id}`, { method: 'GET' }, 'dealer'),

  getBills: () => request<{ bills: Bill[] }>('/dealer/bills', { method: 'GET' }, 'dealer'),

  getSettings: () => request<{ settings: SystemSettings }>('/settings', { method: 'GET' }),

  getPaymentMethods: () =>
    request<{ paymentMethods: { cod: { active: boolean }; online: { active: boolean; badge?: string } } }>(
      '/payment-methods',
      { method: 'GET' }
    ),
};

// ─── PUBLIC APIS (NO AUTH REQUIRED) ───
export const apiPublic = {
  getSettings: () => request<{ settings: SystemSettings }>('/settings', { method: 'GET' }),
};

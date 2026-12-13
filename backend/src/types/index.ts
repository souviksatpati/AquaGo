// ═══════════════════════════════════════════════════════════════════
//  AquaGo – Domain Models & Type Definitions (Production Foundation)
// ═══════════════════════════════════════════════════════════════════

export type UserRole = 'CUSTOMER' | 'DEALER' | 'ADMIN' | 'DELIVERY_PARTNER' | 'customer' | 'dealer' | 'admin' | 'partner';

export type OrderType = 'CUSTOMER' | 'DEALER';
export type PriceType = 'RETAIL' | 'DEALER';

export type PartnerStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED' | 'pending' | 'approved' | 'rejected' | 'suspended';
export type DealerStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';

export type OrderStatus =
  | 'PENDING_ASSIGNMENT'
  | 'ASSIGNED'
  | 'ACCEPTED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

export type PaymentMethod = 'COD' | 'ONLINE' | 'cod' | 'upi' | 'card' | 'wallet';
export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'pending' | 'paid' | 'failed';

export type StockMovementType =
  | 'PURCHASE_REFILL'
  | 'ORDER_RESERVED'
  | 'ORDER_CANCELLED'
  | 'DAMAGE'
  | 'ADJUSTMENT'
  | 'RETURN_UNSOLD';

export interface BaseUser {
  id: string;
  email: string;
  passwordHash?: string;
  name: string;
  phone: string;
  googleId?: string;
  photoUrl?: string;
  role: UserRole;
  isBlocked?: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
}

export interface CustomerUser extends BaseUser {
  role: 'CUSTOMER' | 'customer';
  address?: string;
  city?: string;
  pincode?: string;
  savedAddresses?: Array<{
    id: string;
    label: string; // Home, Office
    houseFlat?: string;
    street?: string;
    area?: string;
    city: string;
    pincode: string;
    phone?: string;
    lat?: number;
    lng?: number;
    latitude?: number;
    longitude?: number;
    accuracyMeters?: number;
    locationCapturedAt?: string;
    isDefault: boolean;
  }>;
  emptyJarsOwed: number;
}

export interface DealerUser extends BaseUser {
  role: 'DEALER' | 'dealer';
  businessName: string;
  contactName: string;
  mobile: string;
  businessAddress: string;
  gstin?: string;
  status: DealerStatus;
  rejectionReason?: string;
  approvedAt?: string;
}

export interface PartnerUser extends BaseUser {
  role: 'DELIVERY_PARTNER' | 'partner';
  status: PartnerStatus;
  rejectionReason?: string;
  area?: string;
  city?: string;
  homeAddress?: string;
  address?: string;
  homeLat?: number;
  homeLng?: number;
  isActive: boolean;
  isOnline: boolean;
  rating: number; // e.g. 5.0
  ratingsCount?: number;
  totalDeliveries: number;
  cashInHandPaise: number; // in integer paise
  cashInHand?: number; // legacy in INR (cashInHandPaise / 100)
  stockInHand?: Record<string, number>;
  lastAssignedAt?: string;
  appliedAt?: string;
}

export interface AdminUser extends BaseUser {
  role: 'ADMIN' | 'admin';
  permissions?: string[];
}

export type User = CustomerUser | DealerUser | PartnerUser | AdminUser;

// ─── PRODUCT & INVENTORY ───
export interface Product {
  id: string;
  name: string;
  size?: string; // "20L", "10L", "5L"
  category?: string;
  description?: string;
  pricePaise: number; // Integer paise
  price?: number;     // INR (pricePaise / 100)
  dealerPricePaise?: number | null; // Wholesale dealer price in paise
  dealerPrice?: number | null;      // Wholesale dealer price in INR
  imageUrl?: string;
  stockQty: number;   // In Stock relation (>= 0)
  minStock: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Stock {
  id: string;
  productId: string;
  quantity: number;
  updatedAt: string;
}

export interface StockMovement {
  id: string;
  productId: string;
  change: number; // positive or negative
  reason: string;
  orderId?: string;
  actor: string;
  type: StockMovementType;
  createdAt: string;
}

// ─── ORDERS ───
export interface OrderItem {
  id?: string;
  productId: string;
  productName: string;
  quantity: number;
  pricePaise: number; // Integer paise
  totalPricePaise: number;
  pricePerUnit?: number; // legacy INR
  totalPrice?: number;   // legacy INR
}

export interface OrderTimelineItem {
  id?: string;
  status: OrderStatus;
  time: string;
  actor: string;
  note?: string;
}

export interface Payment {
  id: string;
  orderId: string;
  method: PaymentMethod;
  status: PaymentStatus;
  amountPaise: number;
  paidAt?: string;
  transactionId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Order {
  id: string;
  orderNumber: string; // e.g. AGO-10001
  idempotencyKey?: string;
  orderType: OrderType;
  orderedByUserId?: string;
  customerId: string;
  customerName?: string;
  customerPhone?: string;
  dealerBusinessName?: string;
  dealerContactName?: string;
  deliveryAddress: string;
  deliveryArea: string;
  pincode: string;
  deliveryLat?: number;
  deliveryLng?: number;
  latitude?: number | null;
  longitude?: number | null;
  accuracyMeters?: number | null;
  locationCapturedAt?: string | null;
  mapsDirectionsUrl?: string;
  deliveryDate: string; // YYYY-MM-DD
  subtotalPaise: number;
  depositPaise: number;
  deliveryFeePaise: number;
  discountPaise: number;
  totalAmountPaise: number;
  status: OrderStatus;
  partnerId?: string;
  partnerName?: string;
  partnerPhone?: string;
  rejectedPartnerIds?: string[];
  deliveryCode: string;
  notes?: string;
  deliveredAt?: string;
  cancelledAt?: string;
  cancelReason?: string;
  items: OrderItem[];
  timeline: OrderTimelineItem[];
  payment?: Payment;
  createdAt: string;
  updatedAt: string;

  // Legacy convenience getters/aliases
  subtotal?: number;
  totalAmount?: number;
  paymentMode?: PaymentMethod;
  paymentMethod?: PaymentMethod;
  paymentStatus?: PaymentStatus;
  addr?: string;
  qty?: number;
  total?: number;
  phone?: string;
}

// ─── BILLS ───
export interface Bill {
  id: string;
  customerId: string;
  customerName?: string;
  orderId?: string;
  amountPaise: number;
  status: string; // PENDING, PAID, CANCELLED
  invoiceNumber?: string;
  createdAt: string;
}

// ─── AUDIT TRAIL ───
export interface AuditLog {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  oldValue?: unknown;
  newValue?: unknown;
  performedBy: string;
  userId?: string;
  ipAddress?: string;
  createdAt: string;
}

// ─── SITE SETTINGS ───
export interface SiteSettings {
  id: string;
  businessName: string;
  phone: string;
  email?: string;
  address: string;
  businessHoursText: string;
  deliveryZones: string[];
  socialLinks?: Record<string, string>;
  maxActiveOrdersPerPartner: number;
  autoApproveDealers: boolean;
  timezone: string;
  updatedAt: string;
}

// ─── NOTIFICATIONS ───
export interface AppNotification {
  id: string;
  recipientRole: string; // "CUSTOMER", "DELIVERY_PARTNER", "ADMIN", "ALL"
  recipientId?: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

// ─── COMPATIBILITY TYPES ───
export type SystemSettings = SiteSettings;

export interface StockInventory {
  productId: string;
  productName?: string;
  size?: string;
  filledWarehouse: number;
  emptyWarehouse?: number;
  inTransit?: number;
  damaged?: number;
  updatedAt?: string;
}

export interface DeliverySlot {
  id: string;
  label: string;
  startTime: string;
  endTime: string;
  maxOrders: number;
  isActive: boolean;
}

export interface PartnerRating {
  id: string;
  partnerId: string;
  customerId: string;
  orderId: string;
  rating: number;
  feedback?: string;
  createdAt: string;
}


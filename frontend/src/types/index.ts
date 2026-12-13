// ═══════════════════════════════════════════
//  AquaGo – Central TypeScript Types
// ═══════════════════════════════════════════

export type UserRole = 'customer' | 'dealer' | 'partner' | 'admin';

export type PartnerStatus = 'pending' | 'approved' | 'rejected' | 'suspended';
export type DealerStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED' | 'pending' | 'approved' | 'rejected' | 'suspended';

export type OrderType = 'CUSTOMER' | 'DEALER';

export type Theme = 'light' | 'dark';

export interface BaseUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  city?: string;
  pincode?: string;
  role: UserRole;
  isProfileComplete?: boolean;
  createdAt: string;
  password?: string;
}

export interface SavedAddress {
  id: string;
  label: string;
  houseFlat?: string;
  street?: string;
  area?: string;
  address?: string;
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
}

export interface CustomerUser extends BaseUser {
  role: 'customer';
  savedAddresses?: SavedAddress[];
  emptyJarsOwed?: number;
}

export interface DealerUser extends BaseUser {
  role: 'dealer';
  businessName: string;
  contactName: string;
  mobile: string;
  businessAddress: string;
  gstin?: string;
  status: DealerStatus;
  rejectionReason?: string;
}

export interface PartnerUser extends BaseUser {
  role: 'partner';
  status: PartnerStatus;
  rejectionReason?: string;
  area?: string;
  homeAddress?: string;
  homeLat?: number;
  homeLng?: number;
  vehicleType?: 'bike' | 'auto' | 'van' | 'truck';
  vehicleNumber?: string;
  licenseNumber?: string;
  isOnline: boolean;
  isActive?: boolean;
  rating: number;
  totalDeliveries: number;
  cashInHand: number;
  cashInHandPaise?: number;
  stockInHand?: Record<string, number>;
  emptyJarsInHand?: number;
  ratingsCount?: number;
  appliedAt: string;
  reviewedAt?: string;
}

export interface AdminUser extends BaseUser {
  role: 'admin';
  permissions?: string[];
}

export type User = CustomerUser | DealerUser | PartnerUser | AdminUser;

export type OrderStatus =
  | 'PENDING_ASSIGNMENT'
  | 'ASSIGNED'
  | 'ACCEPTED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'Placed'
  | 'Order Placed'
  | 'Pending'
  | 'Confirmed'
  | 'Assigned'
  | 'Accepted'
  | 'Picked Up'
  | 'Packed'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Failed'
  | 'Cancelled'
  | 'Rejected';

export interface OrderItem {
  id?: string;
  productId: string;
  productName: string;
  quantity: number;
  pricePaise?: number;
  totalPricePaise?: number;
  pricePerUnit?: number;
  totalPrice?: number;
}

export interface OrderTimelineItem {
  id?: string;
  status: OrderStatus;
  time: string;
  actor: string;
  note?: string;
}

export interface Order {
  id: string;
  orderNumber?: string;
  userId?: string;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  dealerBusinessName?: string;
  dealerContactName?: string;
  phone?: string;
  qty?: number;
  size?: number;
  price?: number;
  total?: number;
  totalAmount?: number;
  totalAmountPaise?: number;
  subtotal?: number;
  subtotalPaise?: number;
  depositTotal?: number;
  deliveryFee?: number;
  addr?: string;
  deliveryAddress?: string;
  deliveryArea?: string;
  pincode?: string;
  deliveryLat?: number;
  deliveryLng?: number;
  latitude?: number | null;
  longitude?: number | null;
  accuracyMeters?: number | null;
  locationCapturedAt?: string | null;
  mapsDirectionsUrl?: string;
  orderType?: OrderType;
  date?: string;
  deliveryDate?: string;
  slot?: string;
  deliverySlot?: string;
  notes?: string;
  status: OrderStatus;
  paymentMode?: 'COD' | 'ONLINE' | 'cod' | 'upi' | 'card' | 'wallet';
  paymentMethod?: 'COD' | 'ONLINE' | 'cod' | 'upi' | 'card' | 'wallet';
  paymentStatus?: 'PENDING' | 'PAID' | 'FAILED' | 'pending' | 'paid' | 'failed' | 'refunded';
  payment?: {
    id: string;
    method: string;
    status: string;
    amountPaise: number;
    paidAt?: string;
  };
  deliveryCode?: string; // 4-digit code
  deliveryCodeAttempts?: number;
  deliveryCodeLockedUntil?: string;
  partnerId?: string;
  assignedPartnerId?: string;
  assignedPartnerName?: string;
  assignedPartnerPhone?: string;
  partnerName?: string;
  partnerPhone?: string;
  deliveredAt?: string;
  cancelledAt?: string;
  cancelReason?: string;
  deliveryFailureReason?: string;
  emptyJarsReturned?: number;
  timeline?: OrderTimelineItem[];
  timestamp?: string;
  createdAt?: string;
  updatedAt?: string;
  items?: OrderItem[];
}

export interface Product {
  id?: string;
  name?: string;
  title?: string;
  subtitle?: string;
  size: any;
  capacityLitres?: number;
  price: number;
  pricePaise?: number;
  dealerPrice?: number | null;
  dealerPricePaise?: number | null;
  stockQty?: number;
  minStock?: number;
  isActive?: boolean;
  depositPerJar?: number;
  description?: string;
  available?: boolean;
  popular?: boolean;
  isPopular?: boolean;
  emoji?: string;
  label?: string;
  imageUrl?: string;
}

export interface StockInventory {
  productId: string;
  productName: string;
  filledWarehouse: number;
  warehouseFilled?: number;
  emptyWarehouse: number;
  warehouseEmpty?: number;
  inTransit: number;
  damaged: number;
  lowStockThreshold: number;
  status?: 'ok' | 'low' | 'out';
  updatedAt: string;
}

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  type:
  | 'purchase_refill'
  | 'issue_to_partner'
  | 'partner_returned_empty'
  | 'order_delivered'
  | 'damage_loss'
  | 'manual_adjustment'
  | 'refill_empties'
  | 'return_unsold';
  quantity: number;
  change?: number;
  from?: string;
  to?: string;
  partnerId?: string;
  partnerName?: string;
  orderId?: string;
  reason: string;
  actor?: string;
  performedBy: string;
  timestamp: string;
  createdAt?: string;
}

export interface Subscription {
  id: string;
  userId?: string;
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  dealerBusinessName?: string;
  dealerContactName?: string;
  deliveryAddress?: string;
  plan?: string;
  productId?: string;
  productName?: string;
  price?: number;
  size?: number;
  quantityPerDelivery?: number;
  frequency: 'Daily' | 'Weekly' | 'Monthly' | 'daily' | 'alternate' | 'weekly';
  deliverySlot?: string;
  startDate: string;
  nextDeliveryDate?: string;
  status: 'active' | 'paused' | 'cancelled';
  monthlySavings?: number;
  createdAt?: string;
}

export interface SubscriptionPlanFeature {
  text: string;
  included: boolean;
}

export interface SubscriptionPlan {
  name: string;
  tag?: string;
  price: number;
  period?: string;
  description?: string;
  features: SubscriptionPlanFeature[];
  isPopular?: boolean;
  buttonVariant?: string;
  perDay?: number;
  size?: number;
  freq?: string;
}

export type BillStatus = 'paid' | 'pending' | 'overdue';

export interface Bill {
  id: string;
  userId?: string;
  customerId?: string;
  customerName?: string;
  orderId?: string;
  date: string;
  issueDate?: string;
  dueDate?: string;
  desc: string;
  amount: number;
  status: BillStatus;
  paymentMode?: string;
  paidAt?: string;
}

export interface DeliveryPartner {
  id: string;
  name: string;
  phone: string;
  vehicleNumber: string;
  active: boolean;
  rating: number;
  assignedOrdersCount: number;
  status?: PartnerStatus;
  area?: string;
  city?: string;
  vehicleType?: string;
  licenseNumber?: string;
  cashInHand?: number;
  stockInHand?: Record<string, number>;
  appliedAt?: string;
}

export interface DeliverySlot {
  id?: string;
  label?: string;
  time?: string;
  value?: string;
  timeWindow?: string;
  capacity?: number;
  bookedCount?: number;
  active?: boolean;
  isActive?: boolean;
}

export interface AuditLog {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  oldValue?: unknown;
  newValue?: unknown;
  performedBy: string;
  ipAddress?: string;
  timestamp: string;
}

export interface SystemSettings {
  id: string;
  businessName: string;
  contactEmail: string;
  supportPhone: string;
  address: string;
  xLink: string;
  instagramLink: string;
  facebookLink: string;
  deliveryHours: string;
  deliveryAreas: string[];
  deliveryZones?: string[];
  partnerCommissionPerJar: number;
  lowStockDefaultThreshold: number;
  codAllowed: boolean;
  deliveryCodeRequired: boolean;
  updatedAt: string;
  updatedBy?: string;
}

export interface AppNotification {
  id: string;
  recipientRole: 'admin' | 'partner' | 'customer' | 'all';
  recipientId?: string;
  title: string;
  message: string;
  type: 'order' | 'stock' | 'partner' | 'cash' | 'system' | 'rating';
  isRead: boolean;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface PartnerRating {
  id: string;
  orderId: string;
  customerId: string;
  customerName: string;
  partnerId: string;
  rating: number;
  feedback?: string;
  createdAt: string;
}

export interface SiteSettings {
  businessName: string;
  contactEmail: string;
  phone: string;
  address: string;
  workingHours: string;
  twitterUrl: string;
  instagramUrl: string;
  facebookUrl: string;
}

export type PaymentMethod = 'upi' | 'card' | 'cod';

export type NotificationType = 'success' | 'error' | 'info' | 'warning';

export interface Testimonial {
  name: string;
  role?: string;
  comment?: string;
  quote?: string;
  initials?: string;
  location?: string;
  rating: number;
  avatar?: string;
}

export interface ServiceItem {
  icon: string;
  title: string;
  description: string;
  badge?: string;
}

export interface HowItWorksStep {
  number: string;
  icon: string;
  title: string;
  description: string;
}

export interface UpiApp {
  name: string;
  emoji: string;
  color?: string;
}

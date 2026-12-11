export type AdminSection =
  | 'dashboard'
  | 'products'
  | 'orders'
  | 'customers'
  | 'discounts'
  | 'analytics'
  | 'settings'
  | 'support';

export type OrderStatus = 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled';
export type ProductStatus = 'Active' | 'Draft';
export type ProductCategory = 'Signature Bars' | 'Botanical Scrubs' | 'Gift Sets' | 'Limited Batch';
export type DiscountType = 'percentage' | 'fixed' | 'free_shipping';
export type CampaignChannel = 'Email' | 'Instagram' | 'WhatsApp' | 'Store Banner';
export type CampaignStatus = 'Active' | 'Scheduled' | 'Draft' | 'Completed';
export type TimeframeKey = '7D' | '30D' | '90D' | '1Y';

export interface AdminProduct {
  id: string;
  sku: string;
  name: string;
  subtitle: string;
  category: ProductCategory;
  price: number;
  compareAtPrice: number | null;
  stock: number;
  lowStockThreshold: number;
  sold: number;
  pack: string;
  scentNotes: string;
  status: ProductStatus;
  image: string;
  rating: number;
  updatedAt: string;
}

export interface OrderLineItem {
  productId: string;
  name: string;
  qty: number;
  price: number;
  image: string;
}

export interface ShipmentInfo {
  shipmentId: string;
  /** Shiprocket's internal order id (needed to cancel before an AWB exists). */
  shiprocketOrderId?: string;
  awb: string;
  courier: string;
  trackingUrl: string;
  createdAt: string;
  /** Carrier status last pulled from Shiprocket (e.g. "Delivered", "In Transit"). */
  status?: string;
  cancelledAt?: string;
  lastSyncedAt?: string;
  syncError?: string;
}

export interface AdminOrder {
  id: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  shippingCity: string;
  shippingState?: string;
  shippingPostcode?: string;
  shippingAddress: string;
  items: OrderLineItem[];
  subtotal: number;
  handlingFee?: number;
  discountCode: string | null;
  discountAmount: number;
  total: number;
  status: OrderStatus;
  paymentMethod: 'UPI' | 'Cashfree' | 'Card' | 'COD';
  paymentReference?: string;
  paymentId?: string;
  notes: string;
  createdAt: string;
  shipment?: ShipmentInfo;
  /** Last failed Shiprocket sync (checkout auto-sync errors land here when no shipment was created). */
  syncError?: string;
}

export interface AdminCustomer {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  address: string;
  segment: 'VIP' | 'Repeat' | 'New';
  ordersCount: number;
  totalSpent: number;
  favoriteScent: string;
  notes: string;
  joinedAt: string;
  lastOrderAt: string;
}

export interface AdminDiscount {
  id: string;
  code: string;
  description: string;
  type: DiscountType;
  value: number;
  minOrder: number;
  usageCount: number;
  usageLimit: number | null;
  active: boolean;
  expiresAt: string;
}

export interface AdminCampaign {
  id: string;
  title: string;
  channel: CampaignChannel;
  audience: string;
  discountCode: string | null;
  message: string;
  status: CampaignStatus;
  scheduledDate: string;
  reach: number;
  clicks: number;
  revenueAttributed: number;
}

export interface AdminNotification {
  id: string;
  title: string;
  detail: string;
  time: string;
  type: 'order' | 'inventory' | 'campaign';
  read: boolean;
  targetSection: AdminSection;
}

export interface SupportTicket {
  id: string;
  customerName: string;
  customerEmail: string;
  subject: string;
  message: string;
  status: 'Open' | 'Resolved';
  priority: 'High' | 'Normal';
  reply: string;
  createdAt: string;
}

export interface StoreSettings {
  atelierName: string;
  atelierSubtitle: string;
  currencySymbol: string;
  lowStockDefault: number;
  gstPercent: number;
  freeShippingAbove: number;
  orderAlerts: boolean;
  lowStockAlerts: boolean;
  averageRating: number;
}

export interface SalesPoint {
  label: string;
  revenue: number;
  orders: number;
}

export interface AdminStoreState {
  products: AdminProduct[];
  orders: AdminOrder[];
  customers: AdminCustomer[];
  discounts: AdminDiscount[];
  campaigns: AdminCampaign[];
  notifications: AdminNotification[];
  tickets: SupportTicket[];
  settings: StoreSettings;
  salesSeries: Record<TimeframeKey, SalesPoint[]>;
}

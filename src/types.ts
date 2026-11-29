export type MenuCategory =
  | 'sandwiches_frios'
  | 'sandwiches_calientes'
  | 'clasicos'
  | 'al_plato'
  | 'pizzetas'
  | 'papas'
  | 'bebidas';

export type ToppingCategory = 'proteina' | 'queso' | 'vegetal' | 'salsa';

export type OrderChannel = 'whatsapp_web' | 'barra';

export type DeliveryMode = 'retiro' | 'envio' | 'barra';

export type PaymentStatus = 'pending' | 'confirmed' | 'rejected';

export type OrderStatus =
  | 'pending_payment'
  | 'preparing'
  | 'ready'
  | 'delivered'
  | 'cancelled';

export type UserRole = 'admin' | 'barra' | 'customer';

export interface BreadOption {
  id: string;
  name: string;
  subtitle?: string;
  variants?: string[];
  extraPrice: number;
  customBasePrice: number;
  available: boolean;
}

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  category: MenuCategory;
  price: number;
  supportsBread: boolean;
  supportsExtras: boolean;
  available: boolean;
  sortOrder: number;
}

export interface ToppingItem {
  id: string;
  name: string;
  category: ToppingCategory;
  price: number;
  available: boolean;
}

export interface StoreSettings {
  shopName: string;
  whatsappPhone: string;
  bankName: string;
  bankHolder: string;
  bankAlias: string;
  bankCbu: string;
  customSandwichBaseFee: number;
  deliveryFee: number;
}

export interface OrderItemTopping {
  toppingId: string;
  name: string;
  price: number;
}

export interface OrderItem {
  id: string;
  menuItemId: string | null;
  isCustom: boolean;
  name: string;
  category: MenuCategory | 'personalizado';
  breadId?: string;
  breadName?: string;
  breadVariant?: string;
  basePrice: number;
  toppings: OrderItemTopping[];
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  notes?: string;
}

export interface OrderCustomerInfo {
  name: string;
  phone?: string;
  email?: string;
  address?: string;
  transferReference?: string;
}

export interface Order {
  id: string;
  orderNumber: number;
  code: string;
  trackingToken: string;
  channel: OrderChannel;
  deliveryMode: DeliveryMode;
  customerId?: string;
  customer: OrderCustomerInfo;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  paymentMethod: 'transferencia';
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  paymentConfirmedAt?: string;
  printedCount: number;
  lastPrintedAt?: string;
}

export interface PrintJob {
  id: string;
  orderId: string;
  orderCode: string;
  channel: OrderChannel;
  createdAt: string;
  printedAt?: string;
  status: 'queued' | 'printed';
  trigger: 'auto_payment_confirmed' | 'manual_reprint';
  ticketPayload: {
    code: string;
    channelLabel: string;
    deliveryLabel: string;
    customerName: string;
    customerPhone?: string;
    address?: string;
    transferReference?: string;
    items: OrderItem[];
    subtotal: number;
    deliveryFee: number;
    total: number;
    notes?: string;
    createdAt: string;
    paymentConfirmedAt?: string;
  };
}

export interface AuthUser {
  id: string;
  username: string;
  name: string;
  role: UserRole;
  phone?: string;
  email?: string;
}

export interface AuthStatus {
  adminConfigured: boolean;
  barraConfigured: boolean;
  user: AuthUser | null;
}

export interface CustomerSummary {
  key: string;
  name: string;
  phone: string;
  email: string;
  registered: boolean;
  orderCount: number;
  totalSpent: number;
  lastOrderAt: string;
  favoriteItems: string[];
}

export interface SalesMetrics {
  totalRevenueConfirmed: number;
  todayRevenueConfirmed: number;
  totalOrdersCount: number;
  confirmedOrdersCount: number;
  pendingPaymentCount: number;
  averageTicket: number;
  byChannel: {
    barra: { count: number; revenue: number };
    whatsapp_web: { count: number; revenue: number };
  };
  topItems: Array<{ name: string; quantity: number; revenue: number }>;
  topToppings: Array<{ name: string; count: number; revenue: number }>;
  dailyRevenue: Array<{ date: string; label: string; revenue: number; orders: number }>;
  customers: CustomerSummary[];
}

export interface CartItemDraft {
  draftId: string;
  menuItemId: string | null;
  isCustom: boolean;
  name: string;
  category: MenuCategory | 'personalizado';
  breadId?: string;
  breadName?: string;
  breadVariant?: string;
  basePrice: number;
  toppings: OrderItemTopping[];
  quantity: number;
  notes?: string;
}

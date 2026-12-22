export type TenantLimit = {
  key: string;
  label: string;
  allowed: number;
  used: number | null;
  remaining: number | null;
};

export type TenantLimits = {
  plan: { id: string; title: string } | null;
  status: string | null;
  expiresAt: string | null;
  limits: TenantLimit[];
};

export type TenantMaster = {
  tenant: {
    id: string;
    code: string;
    name: string;
    email: string;
    industryType: string;
    isActive: boolean;
    status: string;
    createdAt?: string;
    updatedAt?: string;
  };
  profile: {
    displayName: string;
    logoUrl: string | null;
    phone: string | null;
    address: string | null;
    supportEmail: string | null;
  } | null;
  settings: {
    timezone: string;
    currency: string;
    baseUom: string;
    baseLocale: string;
  } | null;
  theme: {
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    darkMode: boolean;
  } | null;
  geoPolicy: {
    scopeType: string;
    countryId: string | null;
    stateId: string | null;
    isActive: boolean;
  } | null;
  modules: {
    id: string;
    key: string | null;
    name: string | null;
    enabled: boolean;
  }[];
  subscription: {
    status: string;
    expiresAt: string | null;
    plan: { id: string; title: string } | null;
  } | null;
};

export type Restaurant = {
  id: string;
  name: string;
  slug?: string;
  address?: string;
  contactPhone?: string | null;
  status?: string;
  settings?: Record<string, unknown>;
};

export type Branch = {
  id: string;
  name: string;
  code: string;
  address?: string;
  contactPhone?: string | null;
  bankName?: string | null;
  accountTitle?: string | null;
  accountNumber?: string | null;
  iban?: string | null;
  paymentNote?: string | null;
  status?: string;
  isDefault?: boolean;
  restaurantId?: string;
  restaurantName?: string;
  settings?: Record<string, unknown>;
};

export type BranchMenuImage = {
  id: string;
  url: string;
  mimeType?: string | null;
  originalName?: string | null;
  sortOrder: number;
  createdAt?: string;
};

export type RestaurantHour = {
  id?: string;
  weekday: number;
  opensAt: string;
  closesAt: string;
  isClosed: boolean;
};

export type MenuCategory = {
  id: string;
  name: string;
  sortOrder: number;
  active: boolean;
};

export type ItemVariant = {
  id: string;
  name: string;
  price: string;
  available: boolean;
  sortOrder?: number;
};

export type Modifier = {
  id: string;
  name: string;
  extraPrice: string;
  available: boolean;
};

export type ModifierGroup = {
  id: string;
  name: string;
  minSelect: number;
  maxSelect: number;
  active: boolean;
  modifiers?: Modifier[];
};

export type MenuItem = {
  id: string;
  name: string;
  sku?: string | null;
  hsCode?: string | null;
  uom?: string | null;
  saleType?: string | null;
  taxRate?: string | null;
  sroScheduleNo?: string | null;
  sroItemSerialNo?: string | null;
  description?: string | null;
  basePrice: string;
  currency?: string;
  active: boolean;
  available: boolean;
  category?: { id: string; name?: string } | null;
  categoryId?: string;
  variants?: ItemVariant[];
  modifierGroups?: ModifierGroup[];
};

export type DealItem = {
  id?: string;
  menuItemId: string;
  name?: string;
  variantId?: string | null;
  variantName?: string | null;
  quantity: number;
  unitPrice?: string;
  sortOrder?: number;
};

export type Deal = {
  id: string;
  restaurantId?: string;
  name: string;
  description?: string | null;
  price: string;
  listPrice?: string;
  savings?: string;
  currency?: string;
  active: boolean;
  available: boolean;
  startsAt?: string | null;
  endsAt?: string | null;
  sortOrder?: number;
  items?: DealItem[];
};

export type Order = {
  id: string;
  orderNumber: string;
  status: string;
  channel?: "POS" | "WHATSAPP" | string;
  fulfillmentType?: "SERVING" | "PICKUP" | "DELIVERY" | string;
  paymentMethod?: string;
  paymentStatus?: string;
  currency?: string;
  subtotal?: string;
  discount?: string;
  tax?: string;
  deliveryFee?: string;
  total: string;
  createdAt: string;
  estimatedDeliveryAt?: string | null;
  cancellationReason?: string | null;
  addressSnapshot?: Record<string, unknown> | null;
  customer?: Customer | null;
  restaurant?: { id: string; name?: string } | null;
  branch?: { id: string; name?: string; code?: string } | null;
  tenderType?: string | null;
  fbr?: {
    sale?: {
      id?: string;
      status?: string;
      fbrInvoiceNumber?: string | null;
      qrDataUrl?: string | null;
      error?: string | null;
    } | null;
    debitNote?: {
      status?: string;
      fbrInvoiceNumber?: string | null;
    } | null;
  } | null;
  items?: OrderItem[];
  history?: {
    id?: string;
    status?: string;
    fromStatus?: string | null;
    toStatus?: string;
    reason?: string | null;
    createdAt?: string;
  }[];
  statusHistory?: {
    id?: string;
    status?: string;
    fromStatus?: string | null;
    toStatus?: string;
    reason?: string | null;
    createdAt?: string;
  }[];
  allowedNextStatuses?: string[];
  delivery?: DeliveryRecord | null;
  deliveryRecord?: DeliveryRecord | null;
  payments?: {
    id: string;
    status: string;
    method?: string;
    amount?: string;
    proofUrl?: string | null;
    proofReceivedAt?: string | null;
  }[];
};

export type OrderItem = {
  id: string;
  name?: string;
  itemName?: string;
  nameSnapshot?: string;
  variantSnapshot?: string | null;
  detailSnapshot?: string | null;
  instructions?: string | null;
  quantity?: number;
  qty?: number;
  unitPrice?: string;
  lineTotal?: string;
  total?: string;
  deal?: { id: string; name?: string } | null;
};

export type Rider = {
  id: string;
  fullName: string;
  phone?: string | null;
  status: "AVAILABLE" | "ON_ROUTE" | "OFFLINE" | string;
  isActive: boolean;
  branch?: Branch | null;
  createdAt?: string;
};

export type DeliveryRecord = {
  id?: string;
  status?: string;
  riderId?: string | null;
  rider?: Rider | null;
  riderName?: string | null;
  riderPhone?: string | null;
  failureReason?: string | null;
};

export type Customer = {
  id: string;
  displayName?: string | null;
  phone?: string | null;
  waId?: string;
  source?: "WALK_IN" | "WHATSAPP" | "POS" | string;
  lastSeenAt?: string;
  createdAt?: string;
  restaurant?: { id: string; name?: string } | null;
  orders?: Order[];
  recentOrders?: Order[];
  addresses?: { id: string; label?: string; line1?: string; address?: string; city?: string }[];
};

export type StaffRole = {
  id: string;
  code: string;
  name: string;
  isActive?: boolean;
  permissions?: { code: string; name?: string }[];
};

export type Staff = {
  id: string;
  email: string;
  fullName: string;
  isActive: boolean;
  role?: StaffRole | null;
  roleId?: string;
  createdAt?: string;
  branches?: {
    id: string;
    name: string;
    code: string;
    restaurantId?: string;
    isDefault?: boolean;
  }[];
};

export type DeliveryZone = {
  id: string;
  name: string;
  fee: string;
  minimumOrder: string;
  etaMinutes: number;
  active: boolean;
  rules?: {
    type?: string;
    lat?: number;
    lng?: number;
    radiusMeters?: number;
    /** @deprecated use radiusMeters */
    radiusKm?: number;
    label?: string | null;
  } & Record<string, unknown>;
};

export type Payment = {
  id: string;
  method?: string;
  provider?: string | null;
  providerReference?: string | null;
  amount: string;
  currency?: string;
  status: string;
  paidAt?: string | null;
  createdAt?: string;
  order?: { id: string; orderNumber?: string } | null;
  appointment?: { id: string; appointmentNumber?: string } | null;
  orderId?: string;
  proofUrl?: string | null;
  proofReceivedAt?: string | null;
  refunds?: { id: string; amount: string; reason?: string; status: string; createdAt?: string }[];
};

export type Conversation = {
  id: string;
  state: string;
  botPaused: boolean;
  lastInboundAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  customer?: Customer | null;
  humanOwner?: { id: string; fullName?: string } | null;
  messages?: Message[];
};

export type Message = {
  id: string;
  direction: string;
  body?: string | null;
  text?: string | null;
  type?: string;
  createdAt?: string;
  mediaUrl?: string | null;
  metadata?: {
    location?: {
      latitude?: number;
      longitude?: number;
      name?: string | null;
      address?: string | null;
    };
    paymentProof?: boolean;
  } | null;
};

export type DashboardStats = {
  ordersToday?: number;
  pendingOrders?: number;
  revenueToday?: string | number;
  customers?: number;
  menuItems?: number;
  openConversations?: number;
  [key: string]: unknown;
};

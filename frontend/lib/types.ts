export type UserRole = 'SUPER_ADMIN' | 'TENANT_ADMIN' | 'DELIVERY_AGENT' | 'CUSTOMER';

export type ShipmentStatus =
  | 'CREATED'
  | 'PICKED_UP'
  | 'AT_SORTING_FACILITY'
  | 'IN_TRANSIT'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'FAILED'
  | 'RETRY'
  | 'RETURNED'
  | 'FAILED_RETRY_RETURNED';

export const SHIPMENT_STATUS_ORDER: ShipmentStatus[] = [
  'CREATED',
  'PICKED_UP',
  'AT_SORTING_FACILITY',
  'IN_TRANSIT',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
];

export const SHIPMENT_STATUS_LABELS: Record<ShipmentStatus, string> = {
  CREATED: 'Created',
  PICKED_UP: 'Picked Up',
  AT_SORTING_FACILITY: 'At Sorting Facility',
  IN_TRANSIT: 'In Transit',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered',
  FAILED: 'Failed',
  RETRY: 'Retry',
  RETURNED: 'Returned',
  FAILED_RETRY_RETURNED: 'Failed / Retry / Returned',
};

export const SHIPMENT_STATUS_TRANSITIONS: Record<ShipmentStatus, ShipmentStatus[]> = {
  CREATED: ['PICKED_UP'],
  PICKED_UP: ['AT_SORTING_FACILITY'],
  AT_SORTING_FACILITY: ['IN_TRANSIT'],
  IN_TRANSIT: ['AT_SORTING_FACILITY', 'OUT_FOR_DELIVERY'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'FAILED'],
  FAILED: ['RETRY', 'RETURNED'],
  RETRY: ['OUT_FOR_DELIVERY', 'RETURNED'],
  DELIVERED: ['RETURNED'],
  RETURNED: [],
  FAILED_RETRY_RETURNED: ['RETRY', 'RETURNED'],
};

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  tenantId: string | null;
  tenant?: {
    id: string;
    name: string;
    slug: string;
    isActive: boolean;
  } | null;
  agentProfile?: {
    id: string;
    hubId: string | null;
    isAvailable: boolean;
    vehicleType: string;
  } | null;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  priceMonthly: number;
  maxShipmentsPerMonth: number;
  maxHubs: number;
  maxAgents: number;
  features: string[];
  isActive: boolean;
  _count?: { tenants: number };
}

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  contactEmail: string;
  contactPhone: string | null;
  address: string | null;
  isActive: boolean;
  planId: string | null;
  plan?: { id: string; name: string; slug: string; priceMonthly: number } | null;
  _count?: { users: number; hubs: number; agents: number; shipments: number };
}

export interface Hub {
  id: string;
  tenantId: string;
  name: string;
  code: string;
  city: string;
  state: string | null;
  address: string;
  latitude: number | null;
  longitude: number | null;
  isActive: boolean;
  _count?: { agents: number; currentShipments: number };
}

export interface Agent {
  id: string;
  tenantId: string;
  userId: string;
  hubId: string | null;
  vehicleType: string;
  vehicleNumber: string | null;
  isAvailable: boolean;
  currentLat: number | null;
  currentLng: number | null;
  lastLocationAt: string | null;
  user: { id: string; name: string; email: string; phone: string | null; isActive: boolean };
  hub?: { id: string; name: string; code: string; city: string } | null;
  _count?: { shipments: number };
}

export interface ShipmentEvent {
  id: string;
  status: ShipmentStatus;
  location: string;
  latitude: number | null;
  longitude: number | null;
  remarks: string | null;
  createdAt: string;
  hub?: { name: string; code: string; city: string } | null;
}

export interface Shipment {
  id: string;
  tenantId: string;
  trackingId: string;
  senderName: string;
  senderPhone: string;
  senderAddress: string;
  recipientName: string;
  recipientEmail: string | null;
  recipientPhone: string;
  recipientAddress: string;
  currentStatus: ShipmentStatus;
  weightKg: number;
  estimatedDeliveryAt: string | null;
  deliveredAt: string | null;
  proofOfDeliveryUrl: string | null;
  originHub?: { id: string; name: string; code: string; city: string } | null;
  currentHub?: { id: string; name: string; code: string; city: string } | null;
  destinationHub?: { id: string; name: string; code: string; city: string } | null;
  assignedAgent?: {
    id: string;
    vehicleType: string;
    user: { id: string; name: string; phone: string | null };
  } | null;
  events?: ShipmentEvent[];
  createdAt: string;
}

export interface PublicTrackingData {
  trackingId: string;
  currentStatus: ShipmentStatus;
  estimatedDeliveryAt: string | null;
  deliveredAt: string | null;
  weightKg: number;
  proofOfDeliveryUrl: string | null;
  createdAt: string;
  tenant: { name: string; slug: string };
  originHub?: { name: string; code: string; city: string; latitude?: number | null; longitude?: number | null } | null;
  currentHub?: { name: string; code: string; city: string; latitude?: number | null; longitude?: number | null } | null;
  destinationHub?: { name: string; code: string; city: string; latitude?: number | null; longitude?: number | null } | null;
  assignedAgent?: {
    vehicleType: string;
    currentLat: number | null;
    currentLng: number | null;
    lastLocationAt: string | null;
    user: { name: string };
  } | null;
  events: ShipmentEvent[];
}

export interface AnalyticsOverview {
  totalShipments: number;
  deliveredCount: number;
  pendingCount: number;
  failedCount: number;
  activeHubs: number;
  activeAgents: number;
  statusBreakdown: Array<{ status: ShipmentStatus; count: number }>;
  recentShipments: Array<{
    id: string;
    trackingId: string;
    recipientName: string;
    currentStatus: ShipmentStatus;
    estimatedDeliveryAt: string | null;
    createdAt: string;
  }>;
}

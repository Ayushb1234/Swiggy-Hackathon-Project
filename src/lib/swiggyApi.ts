import { apiRequest } from './api';

export type SwiggyStatus = {
  configured: boolean;
  connected: boolean;
  connectedAt: string | null;
  tokenExpiresAt: string | null;
  selectedAddressId: string | null;
  analyticsConsent: boolean;
  mode: 'live' | 'not-connected';
};

export type SwiggyAddress = {
  id: string;
  addressLine: string;
  addressCategory?: string;
  addressTag?: string;
};

export type SwiggyOrdersResponse = {
  orders: SwiggyOrderSummary[];
  statusMessage?: string | null;
  source: 'swiggy-live';
};

export type SwiggyOrderSummary = {
  orderId: string;
  restaurantId: string;
  restaurantName: string;
  restaurantAreaName?: string;
  orderTotal: string;
  orderStatus: string;
  orderDeliveryStatus?: string;
  orderType: string;
  orderedItems: string;
  orderedTime: string;
  isActiveOrder: boolean;
};

export type SwiggyOrderItem = {
  item_id?: string;
  name: string;
  quantity: string;
  total?: string;
  subtotal?: string;
  final_price?: string;
  base_price?: string;
  is_veg?: string;
  variants?: Array<{ name: string; price: number }>;
  addons?: Array<{ name: string; price: number }>;
};

export type SwiggyOrderDetail = {
  order_id: number | string;
  order_items?: SwiggyOrderItem[];
  charges?: Record<string, string>;
  order_time?: string;
  confirmed_time?: string;
  order_status?: string;
  post_status?: string;
  restaurant_name?: string;
  restaurant_address?: string;
  restaurant_locality?: string;
  restaurant_cuisine?: string[];
  payment_method?: string;
  order_total?: number;
  item_total?: number;
  order_tax?: number;
  order_discount?: number;
  coupon_discount?: number;
  order_delivery_charge?: number;
  delivery_address?: { address?: string; area?: string; city?: string; name?: string };
};

export function swiggyRequest<T>(path: string, options: {
  method?: 'GET' | 'POST' | 'PATCH';
  token: string;
  body?: unknown;
}): Promise<T> {
  return apiRequest<T>(`/swiggy${path}`, options);
}

export function formatRupees(value: unknown) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value);
  }
  const text = String(value ?? '').trim();
  if (!text) return '—';
  return text.startsWith('₹') ? text : `₹${text}`;
}

export function downloadOrdersCsv(orders: SwiggyOrderSummary[]) {
  const columns = ['Order ID', 'Restaurant', 'Items', 'Total', 'Status', 'Ordered At'];
  const escape = (value: unknown) => {
    let raw = String(value ?? '');
    // Stop spreadsheet apps from running a cell that starts like a formula.
    if (/^[=+\-@\t\r]/.test(raw)) raw = `'${raw}`;
    return `"${raw.replaceAll('"', '""')}"`;
  };
  const rows = orders.map((order) => [order.orderId, order.restaurantName, order.orderedItems, order.orderTotal, order.orderStatus, order.orderedTime].map(escape).join(','));
  const csv = [columns.map(escape).join(','), ...rows].join('\r\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `campusloop-swiggy-orders-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

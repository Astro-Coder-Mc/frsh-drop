export interface ServiceItem {
  id: 'standard_wash' | 'commercial_dry' | 'wash_dry_combo';
  name: string;
  price: number;
  meta: string;
  badge: string | null;
  eligibleForWashDiscount: boolean;
}

export interface MachineItem {
  id: string;
  type: 'washer' | 'dryer';
  label: string;
  status: 'Free' | 'In Use';
}

export interface AddonItem {
  id: 'detergent_pod' | 'hot_drink' | 'personal_locker' | 'wifi_charging';
  name: string;
  price: number;
}

export const SERVICES: ServiceItem[] = [
  {
    id: 'standard_wash',
    name: 'Standard Wash (8–10 kg)',
    price: 4.0,
    meta: '35–40 min · Eco 30–40°C default',
    badge: null,
    eligibleForWashDiscount: true,
  },
  {
    id: 'commercial_dry',
    name: 'Commercial Dry (10–12 kg)',
    price: 2.5,
    meta: '35–40 min · Gentle high-flow heat',
    badge: null,
    eligibleForWashDiscount: false,
  },
  {
    id: 'wash_dry_combo',
    name: 'Wash + Dry Combo',
    price: 6.0,
    meta: '70–80 min total · Off-peak bundle',
    badge: 'BEST VALUE',
    eligibleForWashDiscount: true,
  },
];

export const MACHINES: MachineItem[] = [
  { id: 'W1', type: 'washer', label: 'W1', status: 'Free' },
  { id: 'W2', type: 'washer', label: 'W2', status: 'Free' },
  { id: 'W3', type: 'washer', label: 'W3', status: 'In Use' },
  { id: 'W4', type: 'washer', label: 'W4', status: 'Free' },
  { id: 'D1', type: 'dryer', label: 'D1', status: 'Free' },
  { id: 'D2', type: 'dryer', label: 'D2', status: 'Free' },
  { id: 'D3', type: 'dryer', label: 'D3', status: 'In Use' },
];

export const ADDONS: AddonItem[] = [
  { id: 'detergent_pod', name: 'Detergent Pod', price: 1.0 },
  { id: 'hot_drink', name: 'Hot Coffee / Tea', price: 1.5 },
  { id: 'personal_locker', name: 'Personal Locker', price: 0.0 },
  { id: 'wifi_charging', name: 'Wi-Fi & Charging', price: 0.0 },
];

export const TIME_SLOTS = ['Now (15m)', '18:00', '19:30'] as const;
export type TimeSlot = (typeof TIME_SLOTS)[number];

export type CartQuantities = Record<ServiceItem['id'], number>;
export type AddonSelections = Record<AddonItem['id'], boolean>;

export interface OrderTotals {
  serviceCount: number;
  addonCount: number;
  totalItemCount: number;
  hasWashOrCombo: boolean;
  subtotal: number;
  discount: number;
  total: number;
}

export interface OrderPayload {
  machine: string;
  slot: string;
  cart: Array<{
    id: ServiceItem['id'];
    name: string;
    qty: number;
    unit_price: number;
    line_total: number;
  }>;
  addons: Array<{
    id: AddonItem['id'];
    name: string;
    price: number;
  }>;
  promo_code: string | null;
  discount: number;
  subtotal: number;
  total: number;
  locker_pin: string;
}

export function formatMoney(amount: number): string {
  return `$${amount.toFixed(2)}`;
}

export function validatePromoCode(rawCode: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const normalized = rawCode.trim().toUpperCase();
  if (!normalized) {
    return { valid: false, normalized: '', error: 'Enter a promo code first (hint: FRESH50).' };
  }
  if (normalized === 'FRESH50') {
    return { valid: true, normalized };
  }
  return {
    valid: false,
    normalized,
    error: `Code "${normalized}" is not valid. Use FRESH50 for 50% off your first wash.`,
  };
}

export function computeOrderTotals(
  cart: CartQuantities,
  addons: AddonSelections,
  promoApplied: boolean,
): OrderTotals {
  let serviceSubtotal = 0;
  let serviceCount = 0;
  let hasWashOrCombo = false;

  for (const svc of SERVICES) {
    const qty = Math.max(0, cart[svc.id] ?? 0);
    serviceCount += qty;
    serviceSubtotal += qty * svc.price;
    if (qty > 0 && svc.eligibleForWashDiscount) {
      hasWashOrCombo = true;
    }
  }

  let addonsSubtotal = 0;
  let addonCount = 0;
  for (const addon of ADDONS) {
    if (addons[addon.id]) {
      addonCount += 1;
      addonsSubtotal += addon.price;
    }
  }

  const subtotal = Number((serviceSubtotal + addonsSubtotal).toFixed(2));
  let discount = 0;
  if (promoApplied && hasWashOrCombo) {
    const washPrice = cart.standard_wash > 0 ? 4.0 : 6.0;
    discount = Math.min(2.0, Number((washPrice * 0.5).toFixed(2)));
  }

  const total = Math.max(0, Number((subtotal - discount).toFixed(2)));

  return {
    serviceCount,
    addonCount,
    totalItemCount: serviceCount + addonCount,
    hasWashOrCombo,
    subtotal,
    discount,
    total,
  };
}

export function generateLockerPin(randomFn: () => number = Math.random): string {
  const value = Math.floor(1000 + randomFn() * 9000);
  return String(Math.min(9999, Math.max(1000, value)));
}

export function buildOrderPayload(params: {
  machine: string;
  slot: string;
  cart: CartQuantities;
  addons: AddonSelections;
  promoApplied: boolean;
  lockerPin?: string;
}): OrderPayload {
  const totals = computeOrderTotals(params.cart, params.addons, params.promoApplied);
  if (totals.serviceCount === 0) {
    throw new Error('Select at least one wash or dry service before checking out.');
  }

  const selectedMachine = MACHINES.find((m) => m.id === params.machine);
  if (!selectedMachine || selectedMachine.status !== 'Free') {
    throw new Error('Select an available washer or dryer.');
  }

  const selectedCart = SERVICES.filter((s) => (params.cart[s.id] ?? 0) > 0).map((s) => ({
    id: s.id,
    name: s.name,
    qty: params.cart[s.id],
    unit_price: s.price,
    line_total: Number((s.price * params.cart[s.id]).toFixed(2)),
  }));

  const selectedAddons = ADDONS.filter((a) => params.addons[a.id]).map((a) => ({
    id: a.id,
    name: a.name,
    price: a.price,
  }));

  return {
    machine: params.machine,
    slot: params.slot,
    cart: selectedCart,
    addons: selectedAddons,
    promo_code: params.promoApplied && totals.discount > 0 ? 'FRESH50' : null,
    discount: totals.discount,
    subtotal: totals.subtotal,
    total: totals.total,
    locker_pin: params.lockerPin ?? generateLockerPin(),
  };
}

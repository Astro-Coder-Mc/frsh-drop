import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildOrderPayload,
  computeOrderTotals,
  generateLockerPin,
  validatePromoCode,
  type AddonSelections,
  type CartQuantities,
} from './orderPricing';

const emptyCart: CartQuantities = {
  standard_wash: 0,
  commercial_dry: 0,
  wash_dry_combo: 0,
};

const emptyAddons: AddonSelections = {
  detergent_pod: false,
  hot_drink: false,
  personal_locker: false,
  wifi_charging: false,
};

test('computeOrderTotals calculates standard wash + detergent + FRESH50 discount', () => {
  const totals = computeOrderTotals(
    { ...emptyCart, standard_wash: 1 },
    { ...emptyAddons, detergent_pod: true, personal_locker: true },
    true,
  );
  assert.equal(totals.serviceCount, 1);
  assert.equal(totals.addonCount, 2);
  assert.equal(totals.totalItemCount, 3);
  assert.equal(totals.subtotal, 5.0);
  assert.equal(totals.discount, 2.0);
  assert.equal(totals.total, 3.0);
});

test('FRESH50 caps discount at $2.00 for Wash + Dry Combo ($6.00)', () => {
  const totals = computeOrderTotals(
    { ...emptyCart, wash_dry_combo: 1 },
    emptyAddons,
    true,
  );
  assert.equal(totals.subtotal, 6.0);
  assert.equal(totals.discount, 2.0);
  assert.equal(totals.total, 4.0);
});

test('FRESH50 does not discount dryer-only orders', () => {
  const totals = computeOrderTotals(
    { ...emptyCart, commercial_dry: 1 },
    emptyAddons,
    true,
  );
  assert.equal(totals.hasWashOrCombo, false);
  assert.equal(totals.discount, 0);
  assert.equal(totals.total, 2.5);
});

test('validatePromoCode normalizes case and rejects invalid codes', () => {
  assert.equal(validatePromoCode(' fresh50 ').valid, true);
  assert.equal(validatePromoCode('FRESH50').normalized, 'FRESH50');
  assert.equal(validatePromoCode('').valid, false);
  assert.equal(validatePromoCode('BOGUS').valid, false);
});

test('buildOrderPayload rejects empty cart or busy machine', () => {
  assert.throws(
    () =>
      buildOrderPayload({
        machine: 'W1',
        slot: 'Now (15m)',
        cart: emptyCart,
        addons: emptyAddons,
        promoApplied: false,
      }),
    /Select at least one/,
  );

  assert.throws(
    () =>
      buildOrderPayload({
        machine: 'W3',
        slot: 'Now (15m)',
        cart: { ...emptyCart, standard_wash: 1 },
        addons: emptyAddons,
        promoApplied: false,
      }),
    /available washer or dryer/,
  );
});

test('buildOrderPayload produces deterministic 4-digit pin and exact payload structure', () => {
  const pin = generateLockerPin(() => 0.42);
  assert.match(pin, /^\d{4}$/);

  const payload = buildOrderPayload({
    machine: 'W2',
    slot: '18:00',
    cart: { ...emptyCart, standard_wash: 1, commercial_dry: 1 },
    addons: { ...emptyAddons, hot_drink: true, wifi_charging: true },
    promoApplied: true,
    lockerPin: pin,
  });

  assert.equal(payload.machine, 'W2');
  assert.equal(payload.slot, '18:00');
  assert.equal(payload.locker_pin, pin);
  assert.equal(payload.promo_code, 'FRESH50');
  assert.equal(payload.subtotal, 8.0);
  assert.equal(payload.discount, 2.0);
  assert.equal(payload.total, 6.0);
  assert.equal(payload.cart.length, 2);
  assert.equal(payload.addons.length, 2);
});

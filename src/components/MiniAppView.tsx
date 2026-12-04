import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  Clock,
  Coffee,
  Lock,
  Minus,
  Plus,
  Sparkles,
  Waves,
  Wifi,
  Wind,
  X,
} from 'lucide-react';
import {
  ADDONS,
  MACHINES,
  SERVICES,
  TIME_SLOTS,
  buildOrderPayload,
  computeOrderTotals,
  formatMoney,
  validatePromoCode,
  type AddonItem,
  type AddonSelections,
  type CartQuantities,
  type OrderPayload,
  type ServiceItem,
} from '../utils/orderPricing';

interface TelegramWebApp {
  initData?: string;
  platform?: string;
  ready?: () => void;
  expand?: () => void;
  setHeaderColor?: (color: string) => void;
  sendData?: (data: string) => void;
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: TelegramWebApp;
    };
  }
}

interface MiniAppViewProps {
  onOrderSubmitted?: (payload: OrderPayload) => void;
}

const ADDON_ICONS: Record<AddonItem['id'], React.ComponentType<{ className?: string }>> = {
  detergent_pod: Sparkles,
  hot_drink: Coffee,
  personal_locker: Lock,
  wifi_charging: Wifi,
};

export const MiniAppView: React.FC<MiniAppViewProps> = ({ onOrderSubmitted }) => {
  useEffect(() => {
    const tg = window.Telegram?.WebApp;
    if (tg) {
      try {
        tg.ready?.();
        tg.expand?.();
        tg.setHeaderColor?.('#0B1D3A');
      } catch {
        // Safe browser fallback outside Telegram
      }
    }
  }, []);
  const [cart, setCart] = useState<CartQuantities>({
    standard_wash: 0,
    commercial_dry: 0,
    wash_dry_combo: 0,
  });
  const [selectedMachine, setSelectedMachine] = useState<string>('W1');
  const [addons, setAddons] = useState<AddonSelections>({
    detergent_pod: false,
    hot_drink: false,
    personal_locker: false,
    wifi_charging: false,
  });
  const [slot, setSlot] = useState<string>('Now (15m)');
  const [promoInput, setPromoInput] = useState<string>('');
  const [promoApplied, setPromoApplied] = useState<boolean>(false);
  const [promoError, setPromoError] = useState<string>('');
  const [checkoutError, setCheckoutError] = useState<string>('');
  const [confirmedOrder, setConfirmedOrder] = useState<OrderPayload | null>(null);

  const totals = computeOrderTotals(cart, addons, promoApplied);
  const freeCount = MACHINES.filter((m) => m.status === 'Free').length;
  const busyCount = MACHINES.length - freeCount;

  const updateServiceQty = (id: ServiceItem['id'], delta: number) => {
    setCheckoutError('');
    setCart((prev) => ({
      ...prev,
      [id]: Math.max(0, Math.min(10, (prev[id] ?? 0) + delta)),
    }));
  };

  const toggleAddon = (id: AddonItem['id']) => {
    setCheckoutError('');
    setAddons((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleApplyPromo = () => {
    const result = validatePromoCode(promoInput);
    if (result.valid) {
      setPromoApplied(true);
      setPromoError('');
    } else {
      setPromoApplied(false);
      setPromoError(result.error ?? 'Invalid promo code.');
    }
  };

  const handleCheckout = () => {
    try {
      const payload = buildOrderPayload({
        machine: selectedMachine,
        slot,
        cart,
        addons,
        promoApplied,
      });

      const tg = window.Telegram?.WebApp;
      if (tg && typeof tg.sendData === 'function' && tg.platform && tg.platform !== 'unknown') {
        try {
          tg.sendData(JSON.stringify(payload));
        } catch {
          // Safe fallback if sendData is unavailable in this WebView context
        }
      }

      setCheckoutError('');
      setConfirmedOrder(payload);
      onOrderSubmitted?.(payload);
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Unable to complete reservation.');
    }
  };

  return (
    <div className="bg-[#EFF6FF] text-[#0B1D3A] flex flex-col relative rounded-3xl border border-[#1E88E5]/15 shadow-sm overflow-hidden">
      {/* Header Gradient Card */}
      <div className="p-4 pb-0">
        <div
          className="rounded-3xl p-5 text-white shadow-md shadow-[#0B1D3A]/15"
          style={{
            background: 'linear-gradient(135deg, #0B1D3A 0%, #143B70 52%, #1E88E5 100%)',
          }}
        >
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M12 2.5C12 2.5 5.5 9.6 5.5 14.3C5.5 17.9 8.4 20.8 12 20.8C15.6 20.8 18.5 17.9 18.5 14.3C18.5 9.6 12 2.5 12 2.5Z"
                    fill="#FFFFFF"
                    fillOpacity="0.95"
                  />
                  <circle cx="12" cy="14.4" r="3.4" stroke="#1E88E5" strokeWidth="1.8" />
                  <path
                    d="M10.4 14.4C10.9 13.7 11.7 13.7 12.2 14.4C12.7 15.1 13.4 15.1 13.8 14.4"
                    stroke="#1E88E5"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
              <div className="min-w-0">
                <h2 className="text-xl font-bold tracking-tight leading-tight">Fresh Drop</h2>
                <p className="text-[11px] text-blue-100/95 mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                  <span className="inline-flex items-center gap-1 whitespace-nowrap">
                    <Clock className="w-3 h-3 shrink-0" />
                    <span>7 AM–10 PM</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="whitespace-nowrap">Self-Service</span>
                </p>
              </div>
            </div>

            <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#FBBF24] text-[#0B1D3A] text-[11px] font-extrabold tracking-wide whitespace-nowrap shrink-0">
              50% OFF 1ST
            </span>
          </div>

          <div className="mt-4 rounded-2xl bg-white/12 border border-white/15 p-3.5">
            <div className="flex flex-wrap items-center justify-between text-xs mb-2 gap-x-2 gap-y-1">
              <span className="font-semibold text-white flex items-center gap-1.5 whitespace-nowrap">
                <Award className="w-4 h-4 text-[#FBBF24]" />
                Loyalty Card
              </span>
              <span className="font-medium text-blue-100 tabular-nums whitespace-nowrap">
                3 / 10 washes · 10th wash is free
              </span>
            </div>
            <div
              className="w-full h-2.5 rounded-full bg-[#0B1D3A]/45 overflow-hidden"
              role="progressbar"
              aria-valuenow={3}
              aria-valuemin={0}
              aria-valuemax={10}
              aria-label="Loyalty progress: 3 of 10 washes completed"
            >
              <div className="h-full rounded-full bg-[#FBBF24]" style={{ width: '30%' }} />
            </div>
          </div>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="p-4 space-y-5">
        {/* 1. Services */}
        <section aria-labelledby="react-services-heading">
          <div className="flex items-baseline justify-between mb-2.5">
            <h3 id="react-services-heading" className="text-sm font-bold text-[#0B1D3A]">
              1. Choose Services
            </h3>
            <span className="text-xs font-medium text-[#0B1D3A]/60">Tap + to add loads</span>
          </div>
          <div className="space-y-2.5">
            {SERVICES.map((svc) => {
              const qty = cart[svc.id] ?? 0;
              return (
                <div
                  key={svc.id}
                  className={`bg-white rounded-2xl border p-3.5 transition-colors ${
                    qty > 0
                      ? 'border-[#1E88E5] ring-1 ring-[#1E88E5]/20'
                      : 'border-[#1E88E5]/15'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-[#0B1D3A]">{svc.name}</span>
                        {svc.badge && (
                          <span className="px-2 py-0.5 rounded-md bg-[#FBBF24] text-[#0B1D3A] text-[10px] font-extrabold tracking-wide">
                            {svc.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#0B1D3A]/65 mt-1">{svc.meta}</p>
                      <p className="text-sm font-extrabold text-[#1E88E5] mt-1 tabular-nums">
                        {formatMoney(svc.price)}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0 bg-[#EFF6FF] p-1 rounded-xl border border-[#1E88E5]/15">
                      <button
                        type="button"
                        onClick={() => updateServiceQty(svc.id, -1)}
                        disabled={qty === 0}
                        aria-label={`Decrease ${svc.name} quantity`}
                        className={`w-11 h-11 rounded-lg flex items-center justify-center text-[#0B1D3A] transition-colors ${
                          qty === 0
                            ? 'opacity-35 cursor-not-allowed'
                            : 'bg-white shadow-sm hover:bg-blue-50 active:scale-95'
                        }`}
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span
                        className="w-7 text-center text-sm font-bold text-[#0B1D3A] tabular-nums"
                        aria-label={`${svc.name} quantity`}
                      >
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateServiceQty(svc.id, 1)}
                        aria-label={`Increase ${svc.name} quantity`}
                        className="w-11 h-11 rounded-lg bg-[#1E88E5] text-white flex items-center justify-center shadow-sm hover:bg-[#1976D2] active:scale-95 transition-all"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 2. Live Machine Availability */}
        <section aria-labelledby="react-machines-heading">
          <div className="flex items-center justify-between mb-2.5">
            <h3 id="react-machines-heading" className="text-sm font-bold text-[#0B1D3A]">
              2. Live Machine Availability
            </h3>
            <span className="text-xs font-semibold text-[#1E88E5] tabular-nums">
              {freeCount} Free · {busyCount} In Use
            </span>
          </div>

          <div className="bg-white rounded-2xl border border-[#1E88E5]/15 p-3.5 space-y-3">
            <div>
              <p className="text-xs font-semibold text-[#0B1D3A]/70 mb-2 flex items-center gap-1.5">
                <Waves className="w-3.5 h-3.5 text-[#1E88E5]" />
                Washers (8–10 kg)
              </p>
              <div className="grid grid-cols-4 gap-2">
                {MACHINES.filter((m) => m.type === 'washer').map((m) => {
                  const isFree = m.status === 'Free';
                  const isSelected = selectedMachine === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      disabled={!isFree}
                      onClick={() => {
                        setSelectedMachine(m.id);
                        setCheckoutError('');
                      }}
                      aria-pressed={isSelected}
                      aria-label={`Washer ${m.label}, ${m.status}`}
                      className={`min-h-[52px] rounded-xl border px-2 py-2 flex flex-col items-center justify-center transition-all ${
                        !isFree
                          ? 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                          : isSelected
                          ? 'border-2 border-[#1E88E5] bg-[#1E88E5] text-white shadow-sm'
                          : 'border-[#1E88E5]/20 bg-[#EFF6FF] text-[#0B1D3A] hover:border-[#1E88E5]'
                      }`}
                    >
                      <span className="text-sm font-extrabold leading-tight">{m.label}</span>
                      <span
                        className={`text-[11px] font-semibold mt-0.5 ${
                          !isFree
                            ? 'text-slate-400'
                            : isSelected
                            ? 'text-blue-100'
                            : 'text-[#1E88E5]'
                        }`}
                      >
                        {m.status}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-[#EFF6FF] pt-3">
              <p className="text-xs font-semibold text-[#0B1D3A]/70 mb-2 flex items-center gap-1.5">
                <Wind className="w-3.5 h-3.5 text-[#1E88E5]" />
                Dryers (10–12 kg)
              </p>
              <div className="grid grid-cols-3 gap-2">
                {MACHINES.filter((m) => m.type === 'dryer').map((m) => {
                  const isFree = m.status === 'Free';
                  const isSelected = selectedMachine === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      disabled={!isFree}
                      onClick={() => {
                        setSelectedMachine(m.id);
                        setCheckoutError('');
                      }}
                      aria-pressed={isSelected}
                      aria-label={`Dryer ${m.label}, ${m.status}`}
                      className={`min-h-[52px] rounded-xl border px-2 py-2 flex flex-col items-center justify-center transition-all ${
                        !isFree
                          ? 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                          : isSelected
                          ? 'border-2 border-[#1E88E5] bg-[#1E88E5] text-white shadow-sm'
                          : 'border-[#1E88E5]/20 bg-[#EFF6FF] text-[#0B1D3A] hover:border-[#1E88E5]'
                      }`}
                    >
                      <span className="text-sm font-extrabold leading-tight">{m.label}</span>
                      <span
                        className={`text-[11px] font-semibold mt-0.5 ${
                          !isFree
                            ? 'text-slate-400'
                            : isSelected
                            ? 'text-blue-100'
                            : 'text-[#1E88E5]'
                        }`}
                      >
                        {m.status}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* 3. Add-Ons & Free Perks */}
        <section aria-labelledby="react-addons-heading">
          <div className="flex items-baseline justify-between mb-2.5">
            <h3 id="react-addons-heading" className="text-sm font-bold text-[#0B1D3A]">
              3. Add-Ons &amp; Free Perks
            </h3>
            <span className="text-xs font-medium text-[#0B1D3A]/60">Tap to include</span>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {ADDONS.map((addon) => {
              const Icon = ADDON_ICONS[addon.id];
              const active = addons[addon.id];
              return (
                <button
                  key={addon.id}
                  type="button"
                  onClick={() => toggleAddon(addon.id)}
                  aria-pressed={active}
                  className={`min-h-[68px] rounded-2xl border p-3 text-left flex flex-col justify-between gap-2 transition-all ${
                    active
                      ? 'bg-[#0B1D3A] border-[#0B1D3A] text-white shadow-sm'
                      : 'bg-white border-[#1E88E5]/15 text-[#0B1D3A] hover:border-[#1E88E5]/50'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                        active ? 'bg-[#1E88E5] text-white' : 'bg-[#EFF6FF] text-[#1E88E5]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <span
                      className={`text-xs font-bold tabular-nums ${
                        active
                          ? 'text-[#FBBF24]'
                          : addon.price === 0
                          ? 'text-[#1E88E5]'
                          : 'text-[#0B1D3A]'
                      }`}
                    >
                      {addon.price === 0 ? 'Free' : `+${formatMoney(addon.price)}`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1 w-full">
                    <span className="text-xs font-bold leading-snug">{addon.name}</span>
                    {active && <Check className="w-3.5 h-3.5 text-[#FBBF24] shrink-0" />}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 4. Arrival Window & Promo */}
        <section aria-labelledby="react-arrival-heading" className="space-y-3">
          <div>
            <h3 id="react-arrival-heading" className="text-sm font-bold text-[#0B1D3A] mb-2">
              4. Arrival Window
            </h3>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="Arrival time slots">
              {TIME_SLOTS.map((item) => {
                const active = slot === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setSlot(item)}
                    aria-pressed={active}
                    className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold border transition-all whitespace-nowrap ${
                      active
                        ? 'bg-[#1E88E5] border-[#1E88E5] text-white shadow-sm'
                        : 'bg-white border-[#1E88E5]/15 text-[#0B1D3A] hover:border-[#1E88E5]'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#1E88E5]/15 p-3.5">
            <label htmlFor="react-promo-input" className="block text-xs font-semibold text-[#0B1D3A] mb-2">
              Promo Code <span className="text-[#0B1D3A]/55 font-normal">· Try FRESH50</span>
            </label>
            <div className="flex gap-2">
              <input
                id="react-promo-input"
                type="text"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleApplyPromo();
                  }
                }}
                placeholder="Enter code (e.g. FRESH50)"
                className="flex-1 min-w-0 h-11 px-3 rounded-xl bg-[#EFF6FF] border border-[#1E88E5]/20 text-sm font-semibold text-[#0B1D3A] placeholder:text-[#0B1D3A]/40 focus:outline-none focus:ring-2 focus:ring-[#1E88E5] uppercase"
              />
              <button
                type="button"
                onClick={handleApplyPromo}
                className="h-11 px-4 rounded-xl bg-[#0B1D3A] text-white text-sm font-semibold whitespace-nowrap shrink-0 hover:bg-[#143B70] transition-colors"
              >
                Apply
              </button>
            </div>
            {promoApplied && (
              <p className="text-xs mt-2 font-semibold text-[#1E88E5]" role="status">
                {totals.hasWashOrCombo
                  ? 'FRESH50 applied: -$2.00 off your first wash!'
                  : 'FRESH50 saved — add a Standard Wash or Combo to apply -$2.00.'}
              </p>
            )}
            {!promoApplied && promoError && (
              <p className="text-xs mt-2 font-medium text-red-600" role="status">
                {promoError}
              </p>
            )}
          </div>
        </section>

        {/* Live Breakdown */}
        {totals.totalItemCount > 0 && (
          <div className="bg-white rounded-2xl border border-[#1E88E5]/15 p-3.5 text-sm space-y-1.5">
            <div className="flex justify-between text-[#0B1D3A]/75">
              <span>Subtotal</span>
              <span className="font-medium tabular-nums">{formatMoney(totals.subtotal)}</span>
            </div>
            {totals.discount > 0 && (
              <div className="flex justify-between text-[#1E88E5] font-medium">
                <span>Promo (FRESH50)</span>
                <span className="tabular-nums">-{formatMoney(totals.discount)}</span>
              </div>
            )}
            <div className="border-t border-[#EFF6FF] pt-2 flex justify-between font-bold text-[#0B1D3A]">
              <span>Total Due</span>
              <span className="tabular-nums">{formatMoney(totals.total)}</span>
            </div>
          </div>
        )}

        {checkoutError && (
          <div
            role="alert"
            className="rounded-xl bg-[#0B1D3A] text-white text-xs font-medium px-3.5 py-2.5 flex items-center justify-between gap-2"
          >
            <span>{checkoutError}</span>
            <button
              type="button"
              onClick={() => setCheckoutError('')}
              className="text-blue-200 hover:text-white font-semibold"
            >
              OK
            </button>
          </div>
        )}
      </div>

      {/* Bottom Checkout Bar */}
      <div className="sticky bottom-0 z-20 p-4 pt-2 bg-gradient-to-t from-[#EFF6FF] via-[#EFF6FF]/95 to-transparent">
        <button
          type="button"
          onClick={handleCheckout}
          className="w-full h-14 px-4 rounded-2xl bg-[#1E88E5] hover:bg-[#1976D2] active:scale-[0.99] text-white shadow-lg shadow-[#1E88E5]/25 flex items-center justify-between gap-3 transition-all"
        >
          <div className="flex flex-col items-start text-left min-w-0">
            <span className="text-[11px] font-medium text-blue-100 truncate tabular-nums">
              {totals.totalItemCount === 1 ? '1 item' : `${totals.totalItemCount} items`} · Machine{' '}
              {selectedMachine} · {slot}
            </span>
            <span className="text-sm font-bold leading-tight whitespace-nowrap">
              Reserve &amp; Checkout
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0 bg-[#0B1D3A]/20 px-3 py-1.5 rounded-xl">
            <span className="text-base font-extrabold tabular-nums">{formatMoney(totals.total)}</span>
            <ArrowRight className="w-4 h-4" />
          </div>
        </button>
      </div>

      {/* Confirmation Modal */}
      {confirmedOrder && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B1D3A]/60 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="react-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setConfirmedOrder(null);
            }
          }}
        >
          <div className="w-full max-w-md bg-white rounded-3xl p-5 shadow-2xl border border-[#1E88E5]/15 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#EFF6FF] text-[#1E88E5] flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <h4 id="react-modal-title" className="text-lg font-bold text-[#0B1D3A]">
                    Reservation Confirmed
                  </h4>
                  <p className="text-xs text-[#0B1D3A]/65">
                    Your machine is held for your arrival
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmedOrder(null)}
                aria-label="Close confirmation"
                className="min-w-[44px] min-h-[44px] -mr-2 -mt-2 rounded-xl flex items-center justify-center text-[#0B1D3A]/60 hover:text-[#0B1D3A] hover:bg-[#EFF6FF]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#EFF6FF] border border-[#1E88E5]/20 p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-[#1E88E5]">Personal Locker PIN</p>
                <p className="text-xs text-[#0B1D3A]/65 mt-0.5">Use at kiosk on arrival</p>
              </div>
              <div className="text-2xl font-extrabold tracking-widest text-[#0B1D3A] bg-white px-3.5 py-1.5 rounded-xl border border-[#1E88E5]/20 tabular-nums">
                #{confirmedOrder.locker_pin}
              </div>
            </div>

            <dl className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between py-1.5 border-b border-[#EFF6FF]">
                <dt className="text-[#0B1D3A]/65">Reserved Machine</dt>
                <dd className="font-bold text-[#0B1D3A]">{confirmedOrder.machine}</dd>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-[#EFF6FF]">
                <dt className="text-[#0B1D3A]/65">Arrival Window</dt>
                <dd className="font-bold text-[#0B1D3A]">{confirmedOrder.slot}</dd>
              </div>
              <div className="flex items-start justify-between gap-4 py-1.5 border-b border-[#EFF6FF]">
                <dt className="text-[#0B1D3A]/65 shrink-0">Services &amp; Add-Ons</dt>
                <dd className="font-medium text-[#0B1D3A] text-right">
                  {[
                    ...confirmedOrder.cart.map((item) => `${item.qty}× ${item.name}`),
                    ...confirmedOrder.addons.map((addon) => addon.name),
                  ].join(', ')}
                </dd>
              </div>
              <div className="flex items-center justify-between pt-1">
                <dt className="font-bold text-[#0B1D3A]">Total Due</dt>
                <dd className="text-lg font-extrabold text-[#1E88E5] tabular-nums">
                  {formatMoney(confirmedOrder.total)}
                </dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={() => setConfirmedOrder(null)}
              className="w-full h-12 rounded-2xl bg-[#0B1D3A] hover:bg-[#143B70] text-white font-semibold text-sm transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

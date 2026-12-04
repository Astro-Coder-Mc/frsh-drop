export interface TelegramCartItem {
  id: string;
  name: string;
  qty: number;
  unit_price: number;
  line_total: number;
}

export interface TelegramAddonItem {
  id: string;
  name: string;
  price: number;
}

export interface TelegramOrderPayload {
  machine: string;
  slot: string;
  cart: TelegramCartItem[];
  addons: TelegramAddonItem[];
  promo_code: string | null;
  discount: number;
  subtotal: number;
  total: number;
  locker_pin: string;
}

export interface ReceivedTelegramOrder {
  id: string;
  receivedAt: string;
  chatId: number;
  customerName: string;
  username?: string;
  payload: TelegramOrderPayload;
}

export interface BotStatusSnapshot {
  configured: boolean;
  running: boolean;
  botUsername: string | null;
  miniAppUrl: string;
  ordersCount: number;
  lastError: string | null;
}

export const BTN_OPEN_APP = '🧺 Open Fresh Drop Mini App';
export const BTN_PRICES_HOURS = '💵 Prices & Hours';
export const BTN_LOCATION = '📍 Location';

export function escapeHtml(input: unknown): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatCurrency(amount: unknown): string {
  const num = Number(amount);
  if (!Number.isFinite(num)) {
    return '$0.00';
  }
  return `$${num.toFixed(2)}`;
}

export interface TelegramKeyboardButton {
  text: string;
  web_app?: { url: string };
}

export interface TelegramReplyKeyboardMarkup {
  keyboard: TelegramKeyboardButton[][];
  resize_keyboard: boolean;
  input_field_placeholder: string;
}

export function buildReplyKeyboard(miniAppUrl: string): TelegramReplyKeyboardMarkup {
  return {
    keyboard: [
      [
        {
          text: BTN_OPEN_APP,
          web_app: { url: miniAppUrl },
        },
      ],
      [{ text: BTN_PRICES_HOURS }, { text: BTN_LOCATION }],
    ],
    resize_keyboard: true,
    input_field_placeholder: 'Choose an option or open Fresh Drop...',
  };
}

export function getStartGreetingHtml(firstName?: string): string {
  const safeName = firstName ? escapeHtml(firstName) : 'there';
  return [
    `👋 Hey ${safeName}, welcome to <b>Fresh Drop</b>!`,
    '',
    'Skip the wait at our self-service laundromat:',
    '• Check live washer &amp; dryer availability',
    '• Reserve Standard Wash, Commercial Dry, or Wash + Dry Combo',
    '• Grab detergent pods, coffee/tea, and a free personal locker',
    '',
    'Tap <b>🧺 Open Fresh Drop Mini App</b> below to book your machine in seconds.',
  ].join('\n');
}

export function getPricesAndHoursHtml(): string {
  return [
    '💵 <b>Fresh Drop — Menu, Prices &amp; Hours</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    '<b>Self-Service Machines:</b>',
    '• <b>Standard Wash (8–10 kg):</b> $4.00 · 35–40 min · Eco 30–40°C default',
    '• <b>Commercial Dry (10–12 kg):</b> $2.50 · 35–40 min · Gentle high-flow heat',
    '• <b>Wash + Dry Combo (BEST VALUE):</b> $6.00 · 70–80 min · Off-peak bundle',
    '',
    '<b>Add-Ons &amp; Free Perks:</b>',
    '• Detergent Pod: +$1.00',
    '• Hot Coffee / Tea: +$1.50',
    '• Personal Locker: Free',
    '• Wi-Fi &amp; Charging: Free',
    '',
    '🕒 <b>Operating Hours:</b> 7:00 AM – 10:00 PM daily',
    '🎁 <b>Promo Code:</b> Use <code>FRESH50</code> in the Mini App for 50% off your first wash (up to $2.00 off)!',
    '⭐ <b>Loyalty Card:</b> 10th wash is free.',
  ].join('\n');
}

export function getLocationHtml(): string {
  return [
    '📍 <b>Fresh Drop Location</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    'Ground-floor storefront right next to the student dorms &amp; residential apartments.',
    '',
    '• Step-free street-level access with laundry cart bay',
    '• Free Wi-Fi, study seating &amp; charging outlets inside',
    '• Open daily: <b>7:00 AM – 10:00 PM</b>',
  ].join('\n');
}

export function parseMiniAppOrderPayload(rawData: string): TelegramOrderPayload {
  const parsed: unknown = JSON.parse(rawData);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Order payload must be a JSON object.');
  }

  const record = parsed as Record<string, unknown>;
  const rawCart = record.cart;
  if (!Array.isArray(rawCart) || rawCart.length === 0) {
    throw new Error('Order payload is missing cart items.');
  }

  const cart: TelegramCartItem[] = [];
  for (const item of rawCart) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const qty = Number(obj.qty ?? 1);
    const unitPrice = Number(obj.unit_price ?? 0);
    const lineTotal =
      obj.line_total !== undefined ? Number(obj.line_total) : Number((unitPrice * qty).toFixed(2));
    cart.push({
      id: String(obj.id ?? 'service'),
      name: String(obj.name ?? obj.id ?? 'Service'),
      qty: Number.isFinite(qty) && qty > 0 ? Math.floor(qty) : 1,
      unit_price: Number.isFinite(unitPrice) ? unitPrice : 0,
      line_total: Number.isFinite(lineTotal) ? lineTotal : 0,
    });
  }

  if (cart.length === 0) {
    throw new Error('Cart contains no valid items.');
  }

  const rawAddons = Array.isArray(record.addons) ? record.addons : [];
  const addons: TelegramAddonItem[] = [];
  for (const addon of rawAddons) {
    if (addon && typeof addon === 'object') {
      const obj = addon as Record<string, unknown>;
      addons.push({
        id: String(obj.id ?? 'addon'),
        name: String(obj.name ?? obj.id ?? 'Add-On'),
        price: Number.isFinite(Number(obj.price)) ? Number(obj.price) : 0,
      });
    } else if (typeof addon === 'string') {
      addons.push({ id: addon, name: addon, price: 0 });
    }
  }

  const discount = Number.isFinite(Number(record.discount)) ? Number(record.discount) : 0;
  const subtotal = Number.isFinite(Number(record.subtotal)) ? Number(record.subtotal) : 0;
  const total = Number.isFinite(Number(record.total)) ? Number(record.total) : 0;

  return {
    machine: String(record.machine || 'Unassigned'),
    slot: String(record.slot || 'Now (15m)'),
    cart,
    addons,
    promo_code: record.promo_code ? String(record.promo_code) : null,
    discount,
    subtotal,
    total,
    locker_pin: String(record.locker_pin || '0000'),
  };
}

export function formatOrderReceiptHtml(payload: TelegramOrderPayload): string {
  const machine = escapeHtml(payload.machine);
  const slot = escapeHtml(payload.slot);
  const lockerPin = escapeHtml(payload.locker_pin);

  const cartLines = payload.cart.map(
    (item) => `• ${item.qty}× ${escapeHtml(item.name)} — ${formatCurrency(item.line_total)}`,
  );

  const addonLines =
    payload.addons.length > 0
      ? payload.addons.map((addon) => {
          const priceStr = addon.price === 0 ? 'Free' : formatCurrency(addon.price);
          return `• ${escapeHtml(addon.name)} (${priceStr})`;
        })
      : ['• None'];

  const discountLine =
    payload.discount > 0
      ? `\n🏷 <b>Promo (${escapeHtml(payload.promo_code ?? 'FRESH50')}):</b> -${formatCurrency(payload.discount)}`
      : '';

  return [
    '🧺 <b>Fresh Drop — Order Confirmed!</b>',
    '━━━━━━━━━━━━━━━━━━━━',
    `⚙️ <b>Reserved Machine:</b> ${machine}`,
    `🕒 <b>Arrival Window:</b> ${slot}`,
    `🔐 <b>Personal Locker PIN:</b> <code>#${lockerPin}</code>`,
    '',
    '<b>Services:</b>',
    ...cartLines,
    '',
    '<b>Add-Ons &amp; Perks:</b>',
    ...addonLines,
    ...(discountLine ? [discountLine.trimStart()] : []),
    '━━━━━━━━━━━━━━━━━━━━',
    `💳 <b>Total Due:</b> ${formatCurrency(payload.total)}`,
    '',
    "Show or enter your locker PIN at the kiosk when you arrive. We'll hold your machine for your selected window!",
  ].join('\n');
}

interface TelegramApiResponse<T> {
  ok: boolean;
  result?: T;
  description?: string;
}

interface TelegramUpdate {
  update_id: number;
  message?: {
    message_id: number;
    chat: { id: number };
    from?: { id: number; first_name?: string; username?: string };
    text?: string;
    web_app_data?: { data: string; button_text?: string };
  };
}

export class TelegramBotService {
  private readonly token: string;
  private readonly miniAppUrl: string;
  private readonly onOrderReceived?: (order: ReceivedTelegramOrder) => void;
  private polling = false;
  private running = false;
  private offset = 0;
  private botUsername: string | null = null;
  private lastError: string | null = null;
  private abortController: AbortController | null = null;

  constructor(options: {
    token: string;
    miniAppUrl: string;
    onOrderReceived?: (order: ReceivedTelegramOrder) => void;
  }) {
    this.token = options.token.trim();
    this.miniAppUrl = options.miniAppUrl.trim();
    this.onOrderReceived = options.onOrderReceived;
  }

  getStatus(ordersCount: number): BotStatusSnapshot {
    return {
      configured: Boolean(this.token),
      running: this.running,
      botUsername: this.botUsername,
      miniAppUrl: this.miniAppUrl,
      ordersCount,
      lastError: this.lastError,
    };
  }

  private async callTelegram<T>(
    method: string,
    body?: Record<string, unknown>,
    signal?: AbortSignal,
  ): Promise<T> {
    const response = await fetch(`https://api.telegram.org/bot${this.token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal,
    });
    const json = (await response.json()) as TelegramApiResponse<T>;
    if (!response.ok || !json.ok || json.result === undefined) {
      throw new Error(json.description || `Telegram API error on ${method} (${response.status})`);
    }
    return json.result;
  }

  async start(): Promise<void> {
    if (!this.token || this.polling) return;
    this.polling = true;

    try {
      const me = await this.callTelegram<{ username?: string }>('getMe');
      this.botUsername = me.username ?? null;
      this.lastError = null;

      await this.callTelegram('deleteWebhook', { drop_pending_updates: false });
      await this.callTelegram('setMyCommands', {
        commands: [
          { command: 'start', description: 'Open Fresh Drop & launch Mini App' },
          { command: 'prices', description: 'View washing & drying prices and hours' },
          { command: 'location', description: 'View Fresh Drop laundromat location' },
        ],
      });

      this.running = true;
      console.log(
        `[FreshDropBot] Live Telegram bot started as @${this.botUsername ?? 'unknown'} (Mini App: ${this.miniAppUrl})`,
      );
      void this.pollLoop();
    } catch (err) {
      this.running = false;
      this.polling = false;
      this.lastError = err instanceof Error ? err.message : 'Failed to initialize Telegram bot';
      console.error('[FreshDropBot] Initialization failed:', this.lastError);
    }
  }

  stop(): void {
    this.polling = false;
    this.running = false;
    this.abortController?.abort();
  }

  private async pollLoop(): Promise<void> {
    while (this.polling) {
      try {
        this.abortController = new AbortController();
        const updates = await this.callTelegram<TelegramUpdate[]>(
          'getUpdates',
          {
            offset: this.offset,
            timeout: 25,
            allowed_updates: ['message'],
          },
          this.abortController.signal,
        );
        this.lastError = null;

        for (const update of updates) {
          this.offset = Math.max(this.offset, update.update_id + 1);
          await this.handleUpdate(update);
        }
      } catch (err) {
        if (!this.polling) break;
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('aborted')) break;
        this.lastError = msg;
        console.error('[FreshDropBot] Polling error:', msg);
        await new Promise((resolve) => setTimeout(resolve, 3000));
      }
    }
  }

  private async sendMessage(
    chatId: number,
    text: string,
    replyMarkup?: TelegramReplyKeyboardMarkup | Record<string, unknown>,
  ): Promise<void> {
    await this.callTelegram('sendMessage', {
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
    });
  }

  private async handleUpdate(update: TelegramUpdate): Promise<void> {
    const message = update.message;
    if (!message) return;

    const chatId = message.chat.id;
    const text = (message.text ?? '').trim();

    if (message.web_app_data?.data) {
      try {
        const payload = parseMiniAppOrderPayload(message.web_app_data.data);
        const receipt = formatOrderReceiptHtml(payload);
        await this.sendMessage(chatId, receipt);
        this.onOrderReceived?.({
          id: `tg-${message.message_id}-${Date.now()}`,
          receivedAt: new Date().toISOString(),
          chatId,
          customerName: message.from?.first_name ?? 'Telegram Customer',
          username: message.from?.username,
          payload,
        });
      } catch (err) {
        console.warn('[FreshDropBot] Invalid web_app_data payload:', err);
        await this.sendMessage(
          chatId,
          "⚠️ Sorry, we couldn't read your order details cleanly. Please reopen the Fresh Drop Mini App and submit your reservation again.",
        );
      }
      return;
    }

    if (text.startsWith('/start')) {
      await this.sendMessage(
        chatId,
        getStartGreetingHtml(message.from?.first_name),
        buildReplyKeyboard(this.miniAppUrl),
      );
      return;
    }

    if (text === BTN_PRICES_HOURS || text.startsWith('/prices')) {
      await this.sendMessage(chatId, getPricesAndHoursHtml());
      return;
    }

    if (text === BTN_LOCATION || text.startsWith('/location')) {
      await this.sendMessage(chatId, getLocationHtml());
    }
  }
}

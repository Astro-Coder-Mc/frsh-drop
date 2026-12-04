import { useEffect, useRef, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { MiniAppView } from './components/MiniAppView';
import { BotSimulator, type BotChatMessage } from './components/BotSimulator';
import { SourcePreview } from './components/SourcePreview';
import { formatMoney, type OrderPayload } from './utils/orderPricing';

interface BotStatusResponse {
  configured: boolean;
  running: boolean;
  botUsername: string | null;
  miniAppUrl: string;
  ordersCount: number;
}

interface ReceivedOrderApi {
  id: string;
  receivedAt: string;
  customerName: string;
  username?: string;
  payload: OrderPayload;
}

const INITIAL_BOT_MESSAGES: BotChatMessage[] = [
  {
    id: 'welcome-1',
    sender: 'bot',
    body: [
      '👋 Hey there, welcome to Fresh Drop!',
      '',
      'Skip the wait at our self-service laundromat:',
      '• Check live washer & dryer availability',
      '• Reserve Standard Wash, Commercial Dry, or Wash + Dry Combo',
      '• Grab detergent pods, coffee/tea, and a free personal locker',
      '',
      'Complete a reservation in the Mini App on the left (or in your real Telegram bot) to receive the formatted receipt.',
    ].join('\n'),
  },
];

function formatReceiptChatMessages(
  idPrefix: string,
  customerLabel: string,
  payload: OrderPayload,
): BotChatMessage[] {
  const cartLines = payload.cart
    .map((item) => `• ${item.qty}× ${item.name} — ${formatMoney(item.line_total)}`)
    .join('\n');
  const addonLines =
    payload.addons.length > 0
      ? payload.addons
          .map((a) => `• ${a.name} (${a.price === 0 ? 'Free' : formatMoney(a.price)})`)
          .join('\n')
      : '• None';

  const discountLine =
    payload.discount > 0
      ? `\n🏷 Promo (${payload.promo_code ?? 'FRESH50'}): -${formatMoney(payload.discount)}`
      : '';

  return [
    {
      id: `${idPrefix}-u`,
      sender: 'user',
      body: `${customerLabel} sent web_app_data order for Machine ${payload.machine} (${payload.slot})`,
    },
    {
      id: `${idPrefix}-b`,
      sender: 'bot',
      title: 'Fresh Drop — Order Confirmed!',
      body: `Services:\n${cartLines}\n\nAdd-Ons & Perks:\n${addonLines}${discountLine}`,
      payload,
    },
  ];
}

export default function App() {
  const [activeTab, setActiveTab] = useState<'workspace' | 'source'>('workspace');
  const [messages, setMessages] = useState<BotChatMessage[]>(INITIAL_BOT_MESSAGES);
  const [botUsername, setBotUsername] = useState<string | null>(null);
  const [miniAppUrl, setMiniAppUrl] = useState<string>(
    `${typeof window !== 'undefined' ? window.location.origin : ''}/fresh_drop_mini_app.html`,
  );
  const seenOrderIds = useRef<Set<string>>(new Set());

  useEffect(() => {
    let active = true;

    async function syncBotState() {
      try {
        const [statusRes, ordersRes] = await Promise.all([
          fetch('/api/bot/status'),
          fetch('/api/bot/orders'),
        ]);
        if (!active) return;

        if (statusRes.ok) {
          const status = (await statusRes.json()) as BotStatusResponse;
          setBotUsername(status.botUsername);
          if (status.miniAppUrl) {
            setMiniAppUrl(status.miniAppUrl);
          }
        }

        if (ordersRes.ok) {
          const data = (await ordersRes.json()) as { orders: ReceivedOrderApi[] };
          const newOrders = [...data.orders]
            .reverse()
            .filter((o) => !seenOrderIds.current.has(o.id));
          if (newOrders.length > 0) {
            const addedMessages: BotChatMessage[] = [];
            for (const order of newOrders) {
              seenOrderIds.current.add(order.id);
              const label = order.username
                ? `@${order.username}`
                : order.customerName || 'Telegram Customer';
              addedMessages.push(...formatReceiptChatMessages(order.id, label, order.payload));
            }
            setMessages((prev) => [...prev, ...addedMessages]);
          }
        }
      } catch {
        // Ignore transient network errors during dev server restarts
      }
    }

    void syncBotState();
    const timer = window.setInterval(syncBotState, 4000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const handleOrderSubmitted = (payload: OrderPayload) => {
    setMessages((prev) => [
      ...prev,
      ...formatReceiptChatMessages(`sim-${Date.now()}`, 'Preview User', payload),
    ]);
  };

  const handleCommand = (command: 'start' | 'prices' | 'location') => {
    const idBase = Date.now();
    if (command === 'start') {
      setMessages((prev) => [
        ...prev,
        { id: `u-${idBase}`, sender: 'user', body: '/start' },
        { ...INITIAL_BOT_MESSAGES[0], id: `b-${idBase + 1}` },
      ]);
      return;
    }

    if (command === 'prices') {
      setMessages((prev) => [
        ...prev,
        { id: `u-${idBase}`, sender: 'user', body: '💵 Prices & Hours' },
        {
          id: `b-${idBase + 1}`,
          sender: 'bot',
          body: [
            '💵 Fresh Drop — Menu, Prices & Hours',
            '• Standard Wash (8–10 kg): $4.00 · 35–40 min · Eco 30–40°C default',
            '• Commercial Dry (10–12 kg): $2.50 · 35–40 min · Gentle high-flow heat',
            '• Wash + Dry Combo (BEST VALUE): $6.00 · 70–80 min · Off-peak bundle',
            '• Add-Ons: Detergent Pod +$1.00 · Hot Coffee/Tea +$1.50 · Personal Locker Free · Wi-Fi & Charging Free',
            '',
            '🕒 Open Daily: 7:00 AM – 10:00 PM',
            '🎁 Promo Code: FRESH50 for 50% off your first wash (up to $2.00 off)',
          ].join('\n'),
        },
      ]);
      return;
    }

    setMessages((prev) => [
      ...prev,
      { id: `u-${idBase}`, sender: 'user', body: '📍 Location' },
      {
        id: `b-${idBase + 1}`,
        sender: 'bot',
        body: [
          '📍 Fresh Drop Location',
          'Ground-floor storefront right next to the student dorms & residential apartments.',
          '• Step-free street-level access with laundry cart bay',
          '• Free Wi-Fi, study seating & charging outlets inside',
          '• Open daily: 7:00 AM – 10:00 PM',
        ].join('\n'),
      },
    ]);
  };

  return (
    <div className="min-h-screen bg-[#EFF6FF] text-[#0B1D3A]">
      {/* Clean 3-Zone Top Navigation Bar */}
      <header className="bg-white/90 backdrop-blur-md border-b border-[#1E88E5]/15 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="/"
            className="text-lg font-extrabold tracking-tight text-[#0B1D3A] whitespace-nowrap shrink-0"
          >
            Fresh Drop
          </a>

          <nav className="flex items-center gap-6 text-sm font-semibold" aria-label="Primary">
            <button
              type="button"
              onClick={() => setActiveTab('workspace')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'workspace'
                  ? 'border-[#1E88E5] text-[#0B1D3A]'
                  : 'border-transparent text-[#0B1D3A]/60 hover:text-[#0B1D3A]'
              }`}
            >
              Mini App &amp; Bot
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('source')}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                activeTab === 'source'
                  ? 'border-[#1E88E5] text-[#0B1D3A]'
                  : 'border-transparent text-[#0B1D3A]/60 hover:text-[#0B1D3A]'
              }`}
            >
              Deliverable Files
            </button>
          </nav>

          <a
            href="/fresh_drop_mini_app.html"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B1D3A] hover:bg-[#143B70] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
          >
            Standalone Mini App
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {activeTab === 'workspace' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 max-w-md w-full mx-auto">
              <MiniAppView onOrderSubmitted={handleOrderSubmitted} />
            </div>
            <div className="lg:col-span-7 lg:sticky lg:top-24">
              <BotSimulator
                messages={messages}
                botUsername={botUsername}
                miniAppUrl={miniAppUrl}
                onCommand={handleCommand}
                onReset={() => setMessages(INITIAL_BOT_MESSAGES)}
              />
            </div>
          </div>
        ) : (
          <SourcePreview />
        )}
      </main>
    </div>
  );
}


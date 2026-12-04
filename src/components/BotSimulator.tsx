import React, { useEffect, useRef, useState } from 'react';
import { Bot, ExternalLink, MapPin, Receipt, RotateCcw, Send } from 'lucide-react';
import { formatMoney, type OrderPayload } from '../utils/orderPricing';

export interface BotChatMessage {
  id: string;
  sender: 'user' | 'bot';
  title?: string;
  body: string;
  payload?: OrderPayload;
}

interface BotSimulatorProps {
  messages: BotChatMessage[];
  botUsername: string | null;
  miniAppUrl: string;
  onCommand: (command: 'start' | 'prices' | 'location') => void;
  onReset: () => void;
}

export const BotSimulator: React.FC<BotSimulatorProps> = ({
  messages,
  botUsername,
  miniAppUrl,
  onCommand,
  onReset,
}) => {
  const [showRawJson, setShowRawJson] = useState<boolean>(false);
  const threadRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (threadRef.current) {
      threadRef.current.scrollTop = threadRef.current.scrollHeight;
    }
  }, [messages, showRawJson]);

  return (
    <div className="bg-white rounded-3xl border border-[#1E88E5]/15 shadow-sm overflow-hidden flex flex-col h-full">
      {/* Bot Header */}
      <div className="px-5 py-4 bg-[#0B1D3A] text-white flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-[#1E88E5] flex items-center justify-center shrink-0">
            <Bot className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-bold truncate">
              {botUsername ? `@${botUsername}` : '@FreshDropLaundryBot'}
            </h2>
            <p className="text-xs text-blue-200 truncate">
              {botUsername
                ? 'Live Telegram Bot · Receiving web_app_data orders'
                : 'Bot Ready · Add TELEGRAM_BOT_TOKEN in Secrets to go live'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Chat
        </button>
      </div>

      {/* Chat Thread */}
      <div
        ref={threadRef}
        className="p-5 bg-[#EFF6FF]/60 flex-1 space-y-3 overflow-y-auto min-h-[380px] max-h-[520px]"
      >
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[90%] rounded-2xl p-3.5 text-sm leading-relaxed ${
                msg.sender === 'user'
                  ? 'bg-[#1E88E5] text-white rounded-br-md'
                  : 'bg-white border border-[#1E88E5]/15 text-[#0B1D3A] rounded-bl-md shadow-sm'
              }`}
            >
              {msg.title && (
                <p className="font-bold text-[#0B1D3A] mb-1.5 flex items-center gap-1.5">
                  <Receipt className="w-4 h-4 text-[#1E88E5] shrink-0" />
                  {msg.title}
                </p>
              )}

              <p className="whitespace-pre-line text-[13px]">{msg.body}</p>

              {msg.payload && (
                <div className="mt-3 pt-3 border-t border-[#EFF6FF] space-y-2">
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="bg-[#EFF6FF] rounded-xl p-2">
                      <span className="text-[#0B1D3A]/60 block">Machine</span>
                      <span className="font-bold text-[#0B1D3A]">{msg.payload.machine}</span>
                    </div>
                    <div className="bg-[#EFF6FF] rounded-xl p-2">
                      <span className="text-[#0B1D3A]/60 block">Arrival</span>
                      <span className="font-bold text-[#0B1D3A]">{msg.payload.slot}</span>
                    </div>
                    <div className="bg-[#EFF6FF] rounded-xl p-2">
                      <span className="text-[#0B1D3A]/60 block">Locker PIN</span>
                      <span className="font-bold text-[#1E88E5] font-mono tabular-nums">
                        #{msg.payload.locker_pin}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 text-xs pt-1">
                    <span className="font-bold text-[#0B1D3A] tabular-nums whitespace-nowrap">
                      Total Due: {formatMoney(msg.payload.total)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowRawJson((prev) => !prev)}
                      className="text-[#1E88E5] font-semibold hover:underline whitespace-nowrap"
                    >
                      {showRawJson ? 'Hide web_app_data JSON' : 'Inspect web_app_data JSON'}
                    </button>
                  </div>

                  {showRawJson && (
                    <pre className="mt-2 p-3 rounded-xl bg-[#0B1D3A] text-blue-100 text-[11px] font-mono overflow-x-auto">
                      {JSON.stringify(msg.payload, null, 2)}
                    </pre>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Simulated Telegram ReplyKeyboardMarkup */}
      <div className="p-4 bg-white border-t border-[#1E88E5]/15 space-y-2">
        <p className="text-[11px] font-semibold text-[#0B1D3A]/55 truncate">
          Mini App URL: {miniAppUrl}
        </p>
        <a
          href="/fresh_drop_mini_app.html"
          target="_blank"
          rel="noopener noreferrer"
          className="w-full h-11 px-4 rounded-xl bg-[#EFF6FF] hover:bg-[#1E88E5] text-[#0B1D3A] hover:text-white border border-[#1E88E5]/20 font-semibold text-xs flex items-center justify-center gap-2 transition-colors"
        >
          <span>🧺 Open Fresh Drop Mini App (Standalone HTML)</span>
          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
        </a>
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => onCommand('start')}
            className="h-11 px-3 rounded-xl bg-[#EFF6FF] hover:bg-[#1E88E5]/15 text-[#0B1D3A] font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5 text-[#1E88E5]" />
            /start
          </button>
          <button
            type="button"
            onClick={() => onCommand('prices')}
            className="h-11 px-3 rounded-xl bg-[#EFF6FF] hover:bg-[#1E88E5]/15 text-[#0B1D3A] font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
          >
            💵 Prices &amp; Hours
          </button>
          <button
            type="button"
            onClick={() => onCommand('location')}
            className="h-11 px-3 rounded-xl bg-[#EFF6FF] hover:bg-[#1E88E5]/15 text-[#0B1D3A] font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <MapPin className="w-3.5 h-3.5 text-[#1E88E5]" />
            📍 Location
          </button>
        </div>
      </div>
    </div>
  );
};

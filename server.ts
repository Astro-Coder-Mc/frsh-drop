import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  TelegramBotService,
  type BotStatusSnapshot,
  type ReceivedTelegramOrder,
} from './src/server/telegramBot.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function resolveMiniAppUrl(): string {
  const explicitUrl = (process.env.MINI_APP_URL || '').trim();
  if (explicitUrl) {
    return explicitUrl;
  }
  const appUrl = (process.env.APP_URL || '').trim().replace(/\/$/, '');
  if (appUrl && appUrl !== 'MY_APP_URL') {
    return `${appUrl}/fresh_drop_mini_app.html`;
  }
  return `http://localhost:${PORT}/fresh_drop_mini_app.html`;
}

async function createApp() {
  const app = express();
  app.use(express.json());

  const recentOrders: ReceivedTelegramOrder[] = [];
  const miniAppUrl = resolveMiniAppUrl();
  const botToken = (process.env.TELEGRAM_BOT_TOKEN || process.env.BOT_TOKEN || '').trim();

  const botService = botToken
    ? new TelegramBotService({
        token: botToken,
        miniAppUrl,
        onOrderReceived: (order) => {
          recentOrders.unshift(order);
          if (recentOrders.length > 50) {
            recentOrders.length = 50;
          }
        },
      })
    : null;

  // Serve standalone Telegram Mini App HTML in both dev and production
  // (pass Vite module queries like ?import&raw through to Vite middleware in dev)
  const miniAppPath = path.resolve(__dirname, 'fresh_drop_mini_app.html');
  app.get('/fresh_drop_mini_app.html', (req, res, next) => {
    if (!isProduction && ('raw' in req.query || 'import' in req.query)) {
      next();
      return;
    }
    if (!fs.existsSync(miniAppPath)) {
      res.status(404).send('fresh_drop_mini_app.html not found');
      return;
    }
    res.sendFile(miniAppPath);
  });

  // Safe bot status endpoint (never exposes tokens)
  app.get('/api/bot/status', (_req, res) => {
    const status: BotStatusSnapshot = botService
      ? botService.getStatus(recentOrders.length)
      : {
          configured: false,
          running: false,
          botUsername: null,
          miniAppUrl,
          ordersCount: recentOrders.length,
          lastError: null,
        };
    res.json(status);
  });

  // Live orders received by the real Telegram bot via web_app_data
  app.get('/api/bot/orders', (_req, res) => {
    res.json({ orders: recentOrders });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[FreshDrop] Server listening on http://0.0.0.0:${PORT}`);
    console.log(`[FreshDrop] Mini App URL: ${miniAppUrl}`);
    if (botService) {
      void botService.start();
    } else {
      console.log(
        '[FreshDrop] TELEGRAM_BOT_TOKEN not set; running in preview mode until secret is configured.',
      );
    }
  });

  const shutdown = () => {
    botService?.stop();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

createApp().catch((err) => {
  console.error('[FreshDrop] Fatal server error:', err);
  process.exit(1);
});

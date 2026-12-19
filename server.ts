/**
 * Feature: Cloud Run-Ready Express + WebSocket + Vite Full-Stack Server
 *
 * This entry point creates an HTTP server hosting:
 * 1. Express REST API endpoints (`/api/*`) for UP RERA project checks, agreement vision,
 *    plot safety checks, and grounded Saathi Q&A (with generous 20 MB JSON body limit for
 *    photo and PDF uploads).
 * 2. WebSocket endpoint (`/ws/live`) bridging browser microphone & speaker audio to
 *    Google's Gemini Live API (`gemini-4-live`).
 * 3. Vite dev middleware during local development (`npm run dev`) or static `dist/`
 *    serving when deployed on Cloud Run (`npm run start`).
 *
 * Use Cases:
 * 1. Local Development: Single-origin port 3000 serving SPA, REST APIs, and Live WebSocket.
 * 2. Cloud Run Deployment: Honors `process.env.PORT` (defaulting to 3000), binds `0.0.0.0`,
 *    exposes `/api/health`, and reads `GEMINI_API_KEY` exclusively from server secrets.
 */

import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { APP_CONFIG } from './src/config/appConfig.ts';
import { logFunctionCall } from './src/utils/logger.ts';
import { createReraApiRouter } from './server/routes/reraRoutes.ts';
import { attachGeminiLiveWebSocketServer } from './server/services/liveVoiceBridge.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Boots the Express HTTP server, attaches the Gemini Live WebSocket bridge, and mounts
 * Vite middleware (development) or static compiled assets (production / Cloud Run).
 *
 * @returns Promise resolving once the server starts accepting connections.
 */
async function startServer(): Promise<void> {
  const port = Number(process.env.PORT) || APP_CONFIG.app.port;
  const distDir = path.resolve(__dirname, 'dist');
  const hasBuiltDist = fs.existsSync(path.join(distDir, 'index.html'));
  const isProduction =
    process.env.NODE_ENV === 'production' ||
    (process.env.npm_lifecycle_event === 'start' && hasBuiltDist);

  logFunctionCall('startServer', { port, isProduction, hasBuiltDist });

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '20mb' }));

  app.use('/api', createReraApiRouter());

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (hasBuiltDist) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const httpServer = http.createServer(app);
  attachGeminiLiveWebSocketServer(httpServer);

  httpServer.listen(port, '0.0.0.0', () => {
    console.info(
      `[INFO][SERVER] ${APP_CONFIG.app.name} ready on http://0.0.0.0:${port} (ws: ${APP_CONFIG.ai.live.wsPath})`
    );
  });
}

startServer().catch((error) => {
  console.error('[ERROR][SERVER] Startup failed:', error);
  process.exit(1);
});

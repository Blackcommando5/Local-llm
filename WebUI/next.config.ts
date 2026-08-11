import path from 'node:path';
import type { NextConfig } from 'next';

/**
 * The Python chat server (Shared/chat_server.py) owns chat persistence,
 * settings, hardware stats and the Ollama proxy. Next only serves the UI and
 * forwards those paths through, so every fetch in the browser stays
 * same-origin and no CORS/mixed-port setup is needed.
 */
const CHAT_SERVER_PORT = process.env.CHAT_SERVER_PORT ?? '3333';
const CHAT_SERVER_ORIGIN =
  process.env.CHAT_SERVER_ORIGIN ?? `http://127.0.0.1:${CHAT_SERVER_PORT}`;

const nextConfig: NextConfig = {
  // Emits .next/standalone with a minimal node_modules so the USB build can run
  // on a portable Node without a 300 MB install. See scripts/bundle.mjs.
  output: 'standalone',
  outputFileTracingRoot: path.join(import.meta.dirname),

  // The UI is served from a USB stick with no network; never phone home.
  poweredByHeader: false,
  productionBrowserSourceMaps: false,

  // `next dev` only trusts localhost by default, which breaks developing against
  // 127.0.0.1 or from a phone on the LAN. Production builds ignore this.
  allowedDevOrigins: [
    'localhost',
    '127.0.0.1',
    '192.168.0.0/16',
    '10.0.0.0/8',
    '172.16.0.0/12',
  ],

  async rewrites() {
    return {
      beforeFiles: [],
      afterFiles: [
        { source: '/api/:path*', destination: `${CHAT_SERVER_ORIGIN}/api/:path*` },
        { source: '/ollama/:path*', destination: `${CHAT_SERVER_ORIGIN}/ollama/:path*` },
      ],
      fallback: [],
    };
  },
};

export default nextConfig;

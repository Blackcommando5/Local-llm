# Portable AI — Web UI

The chat interface, as a Next.js 16 app (App Router, React 19, TypeScript, Tailwind v4).
This folder is **source**. The thing that actually runs on the USB drive is the built
output in `../Shared/webui/`.

## Architecture

```
Browser
   │
   ▼
Node  :3000   Next.js — serves the UI, rewrites /api/* and /ollama/*
   │
   ▼
Python :3333  Shared/chat_server.py — chat persistence, settings,
   │          hardware stats, Ollama proxy
   ▼
Ollama :11434 Shared/bin-v10280/ollama-windows.exe
```

Every request the browser makes is same-origin. `next.config.ts` forwards `/api/*`
and `/ollama/*` to the Python server, so there is no CORS setup and no second
hostname to configure when you open the UI from a phone on the LAN.

`chat_server.py` is unchanged apart from one line in its Ollama proxy: it now uses
`read1()` instead of `read()` on streaming responses, so tokens forward as the engine
emits them instead of batching into 4 KB blocks.

## Develop

```bash
npm install
npm run dev          # http://localhost:3000
```

The Python server and Ollama must be running for models, chats and stats to work.
Start them the usual way (`Windows/start-fast-chat.bat`) — it will notice the UI is
already served and you can ignore the copy it opens, or run
`python ../Shared/chat_server.py --no-browser` yourself.

## Build for the USB drive

```bash
npm run bundle       # next build + assemble into ../Shared/webui
```

`output: 'standalone'` produces `server.js` plus only the `node_modules` actually
reached at runtime — about 25 MB, versus ~300 MB for a full install. `scripts/bundle.mjs`
copies that, `.next/static` and `public/` into `../Shared/webui/`, which **is** committed
so the USB runs without a toolchain.

The launchers run it with `node server.js` (honouring `PORT` and `HOSTNAME`), downloading
a portable Node into `Shared/node/` on first run if the machine has none.

### Ports

Port 3000 is a crowded default, so the launchers don't assume it's free or theirs. They
probe 3000–3010 and take the first port that is either unused or already answering with
this UI (matched on the page title), skipping anything that belongs to another program.
The port actually chosen is printed in the startup banner.

The API port (3333) cannot move: `rewrites()` runs during `next build`, so the chat
server's address is baked into the routes manifest rather than read at startup. If
something else holds 3333 the launcher stops with an explicit error instead of quietly
proxying the UI to a stranger. To use a different API port, set `CHAT_SERVER_PORT`
before `npm run bundle` and change `CHAT_SERVER_PORT` in `chat_server.py` to match.

## Layout

| Path | What |
| --- | --- |
| `app/` | Root layout (fonts, theme bootstrap) and the single page |
| `components/` | UI, one concern per file |
| `lib/store.ts` | Zustand store — all state and actions, including the stream loop |
| `lib/api.ts` | Every call to the Python server / Ollama |
| `lib/markdown.ts` | marked + highlight.js renderer for assistant output |
| `lib/attachments.ts` | Image / PDF / text handling, prompt assembly |
| `app/globals.css` | Design tokens as CSS vars, exposed to Tailwind via `@theme inline` |

## Notes

- **Theming** is a `data-theme` attribute on `<html>`, applied by an inline script before
  first paint so light-theme machines don't flash dark. Colours are CSS variables, so
  `bg-bg2` / `text-t1` re-resolve on toggle rather than baking in a literal.
- **Streaming** buffers token deltas and flushes to React every ~90 ms. Updating state
  per token would re-render the message list hundreds of times a second.
- **Icons** are `lucide-react` (inline SVG) rather than the Font Awesome webfont the old
  UI used — no font file to ship, no icon flash on load.
- **Fonts** are pulled by `next/font` at *build* time and self-hosted in the output, so
  the running app never touches the network.
- `../Shared/FastChatUI.html` is the previous single-file UI. `chat_server.py` still
  serves it on port 3333, so it stays available as a fallback.

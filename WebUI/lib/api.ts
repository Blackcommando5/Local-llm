import type { Conversation, LogMode, OllamaModel } from './types';

/**
 * Everything is same-origin: next.config.ts rewrites /api/* and /ollama/* to
 * the Python chat server, which in turn proxies Ollama.
 */
const OLLAMA = '/ollama';

export interface ServerSettings {
  globalSystemPrompt: string;
  logMode: LogMode;
}

export async function getSettings(): Promise<ServerSettings | null> {
  try {
    const r = await fetch('/api/settings');
    if (!r.ok) return null;
    const s = await r.json();
    return {
      globalSystemPrompt: s.globalSystemPrompt || '',
      logMode: s.logMode === 'all' ? 'all' : 'errors_only',
    };
  } catch {
    return null;
  }
}

export async function saveSettings(patch: Partial<ServerSettings>): Promise<void> {
  try {
    await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
  } catch {
    /* offline / server down — the UI keeps its in-memory value */
  }
}

export async function getChats(): Promise<unknown> {
  try {
    const r = await fetch('/api/chats');
    if (!r.ok) return [];
    return await r.json();
  } catch {
    return [];
  }
}

export async function saveChats(convs: Conversation[]): Promise<void> {
  try {
    await fetch('/api/chats', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(convs),
    });
  } catch {
    /* best-effort; retried on the next save */
  }
}

export interface StatsResponse {
  cpu_percent: number;
  ram_percent: number;
}

export async function getStats(): Promise<StatsResponse | null> {
  try {
    const r = await fetch('/api/stats');
    if (!r.ok) return null;
    const d = (await r.json()) as StatsResponse;
    // The server returns -1 when psutil isn't available.
    if (d.ram_percent === -1) return null;
    return d;
  } catch {
    return null;
  }
}

export async function listModels(): Promise<OllamaModel[]> {
  const r = await fetch(`${OLLAMA}/api/tags`);
  if (!r.ok) throw new Error(`Engine returned ${r.status}`);
  const d = await r.json();
  return Array.isArray(d.models) ? d.models : [];
}

/** Ask the engine what a model can actually do (`vision`, `tools`, …). */
export async function showModelCapabilities(name: string): Promise<string[] | null> {
  try {
    const r = await fetch(`${OLLAMA}/api/show`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: name }),
    });
    if (!r.ok) return null;
    const d = await r.json();
    return Array.isArray(d.capabilities) ? d.capabilities : null;
  } catch {
    return null;
  }
}

export interface ChatRequestMessage {
  role: string;
  content: string;
  images?: string[];
}

export async function streamChat(
  body: {
    model: string;
    messages: ChatRequestMessage[];
    options: { temperature: number };
  },
  signal: AbortSignal,
): Promise<Response> {
  const res = await fetch(`${OLLAMA}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, stream: true }),
    signal,
  });

  if (!res.ok) {
    let message = `Ollama error ${res.status}`;
    try {
      const err = await res.json();
      if (err?.error) message = err.error;
    } catch {
      try {
        const text = await res.text();
        if (text.trim()) message = text.trim();
      } catch {
        /* keep the status-code message */
      }
    }
    throw new Error(message);
  }

  return res;
}

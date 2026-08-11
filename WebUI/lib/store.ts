'use client';

import { create } from 'zustand';
import * as api from './api';
import {
  MAX_IMAGES,
  TooManyImagesError,
  buildPromptWithDocuments,
  readAttachment,
} from './attachments';
import {
  calcTokensPerSecond,
  estimateTokens,
  gid,
} from './format';
import { isMobileViewport } from './viewport';
import type {
  Conversation,
  HardwareStats,
  LogMode,
  Message,
  Metrics,
  OllamaModel,
  PendingAttachment,
  StoredAttachment,
  Theme,
  Toast,
} from './types';

/**
 * Fallback only — real vision detection uses /api/show -> capabilities.
 * Used when the engine can't answer (older builds, model not pulled yet).
 */
const VISION_MODEL_HINTS = [
  'llava',
  'moondream',
  'bakllava',
  'vision',
  'minicpm-v',
  'cogvlm',
  'qwen-vl',
  'phi-3-vision',
];

const LS_THEME = 'g-theme';
const LS_MODEL = 'g-model';
const LS_TEMP = 'g-temp';

const SAVE_DEBOUNCE_MS = 800;
/** Repaint the streaming message at most this often, so tokens don't thrash React. */
const STREAM_FLUSH_MS = 90;

let saveTimer: ReturnType<typeof setTimeout> | null = null;
let streamAbort: AbortController | null = null;

function emptyMetrics(): Metrics {
  return {
    outputTokens: 0,
    liveTokens: 0,
    tokensPerSecond: 0,
    elapsedMs: 0,
    done: false,
  };
}

/** Heal conversations from older schema versions (or partial writes). */
function sanitizeConversations(raw: unknown): Conversation[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((c: Record<string, unknown>) => ({
    id: (c.id as string) || gid(),
    title: (c.title as string) || 'Untitled',
    ts: (c.ts as number) || Date.now(),
    model: (c.model as string) || '',
    sys: (c.sys as string) || '',
    // migrate the old `messages` key -> `msgs`
    msgs: Array.isArray(c.msgs)
      ? (c.msgs as Message[])
      : Array.isArray(c.messages)
        ? (c.messages as Message[])
        : [],
  }));
}

export interface ChatState {
  // ── Data ──────────────────────────────────────────────────
  convs: Conversation[];
  curId: string | null;
  hydrated: boolean;

  // ── Engine ────────────────────────────────────────────────
  models: OllamaModel[];
  caps: Record<string, string[]>;
  model: string;
  engineReady: boolean;
  engineChecked: boolean;
  /** True when /api/tags itself failed — the engine isn't answering at all. */
  engineOffline: boolean;

  // ── Composer ──────────────────────────────────────────────
  attachments: PendingAttachment[];
  streaming: boolean;
  temperature: number;
  draftSys: string;

  // ── Settings ──────────────────────────────────────────────
  globalSys: string;
  logMode: LogMode;

  // ── Chrome ────────────────────────────────────────────────
  theme: Theme;
  sidebarOpen: boolean;
  toasts: Toast[];
  hw: HardwareStats;

  // ── Actions ───────────────────────────────────────────────
  init: () => Promise<void>;
  pushToast: (message: string) => void;
  dismissToast: (id: string) => void;

  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
  toggleSidebar: (force?: boolean) => void;

  refreshModels: () => Promise<void>;
  applyModel: (name: string) => void;
  /** Picks a model from the menu and pins it to the open conversation. */
  selectModel: (name: string) => void;
  isVision: (name: string) => boolean;

  refreshStats: () => Promise<void>;

  createConv: () => void;
  deleteConv: (id: string) => void;
  clearAll: () => void;
  switchConv: (id: string) => void;
  currentConv: () => Conversation | undefined;

  addFiles: (files: FileList | File[] | null) => Promise<void>;
  removeAttachment: (id: string) => void;
  clearAttachments: () => void;

  setTemperature: (value: number) => void;
  setDraftSys: (value: string) => void;

  saveGlobalPrompt: () => Promise<void>;
  clearGlobalPrompt: () => Promise<void>;
  setLogMode: (mode: LogMode) => Promise<void>;

  send: (text: string) => Promise<void>;
  stopStream: () => void;
  rateMessage: (id: string, kind: 'like' | 'dislike') => void;
  copyMessage: (id: string) => void;
}

export const useChatStore = create<ChatState>((set, get) => {
  /** Debounced write-through to chat_server.py. */
  function persist() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      void api.saveChats(get().convs);
    }, SAVE_DEBOUNCE_MS);
  }

  /** Replace one message in one conversation, leaving every other object identity intact. */
  function patchMessage(convId: string, msgId: string, patch: Partial<Message>) {
    set((state) => ({
      convs: state.convs.map((c) =>
        c.id !== convId
          ? c
          : {
              ...c,
              msgs: c.msgs.map((m) => (m.id === msgId ? { ...m, ...patch } : m)),
            },
      ),
    }));
  }

  return {
    convs: [],
    curId: null,
    hydrated: false,

    models: [],
    caps: {},
    model: '',
    engineReady: false,
    engineChecked: false,
    engineOffline: false,

    attachments: [],
    streaming: false,
    temperature: 0.7,
    draftSys: '',

    globalSys: '',
    logMode: 'errors_only',

    theme: 'dark',
    sidebarOpen: true,
    toasts: [],
    hw: { cpu: null, ram: null },

    // ── Boot ────────────────────────────────────────────────
    async init() {
      const storedTheme = localStorage.getItem(LS_THEME);
      const theme: Theme = storedTheme === 'light' ? 'light' : 'dark';
      const storedTemp = Number(localStorage.getItem(LS_TEMP));

      set({
        theme,
        model: localStorage.getItem(LS_MODEL) || '',
        temperature: Number.isFinite(storedTemp) && storedTemp > 0 ? storedTemp : 0.7,
        sidebarOpen: !isMobileViewport(),
      });
      document.documentElement.setAttribute('data-theme', theme);

      const settings = await api.getSettings();
      if (settings) {
        set({
          globalSys: settings.globalSystemPrompt,
          logMode: settings.logMode,
        });
      }

      await get().refreshModels();

      const convs = sanitizeConversations(await api.getChats());
      set({ convs, hydrated: true });
      if (convs.length > 0) get().switchConv(convs[0].id);
    },

    // ── Toasts ──────────────────────────────────────────────
    pushToast(message) {
      const toast: Toast = { id: gid(), message };
      set((s) => ({ toasts: [...s.toasts, toast] }));
      setTimeout(() => get().dismissToast(toast.id), 2600);
    },
    dismissToast(id) {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    },

    // ── Chrome ──────────────────────────────────────────────
    setTheme(theme) {
      set({ theme });
      document.documentElement.setAttribute('data-theme', theme);
      localStorage.setItem(LS_THEME, theme);
    },
    toggleTheme() {
      get().setTheme(get().theme === 'dark' ? 'light' : 'dark');
    },
    toggleSidebar(force) {
      set((s) => ({ sidebarOpen: force !== undefined ? force : !s.sidebarOpen }));
    },

    // ── Engine ──────────────────────────────────────────────
    async refreshModels() {
      try {
        const models = await api.listModels();

        // Capabilities are cached per name so the 15s poll doesn't re-query.
        const unknown = models.map((m) => m.name).filter((n) => !get().caps[n]);
        if (unknown.length) {
          const resolved = await Promise.all(
            unknown.map(async (n) => [n, await api.showModelCapabilities(n)] as const),
          );
          const caps = { ...get().caps };
          for (const [name, list] of resolved) if (list) caps[name] = list;
          set({ caps });
        }

        set({
          models,
          engineReady: models.length > 0,
          engineChecked: true,
          engineOffline: false,
        });

        const current = get().model;
        if (models.length && (!current || !models.some((m) => m.name === current))) {
          get().applyModel(models[0].name);
        } else if (!models.length) {
          set({ model: '' });
        }
      } catch {
        set({
          models: [],
          model: '',
          engineReady: false,
          engineChecked: true,
          engineOffline: true,
        });
      }
    },

    applyModel(name) {
      set({ model: name });
      localStorage.setItem(LS_MODEL, name);
    },

    selectModel(name) {
      get().applyModel(name);
      const convId = get().curId;
      if (!convId) return;
      set((s) => ({
        convs: s.convs.map((c) => (c.id === convId ? { ...c, model: name } : c)),
      }));
      persist();
    },

    isVision(name) {
      const caps = get().caps[name];
      if (Array.isArray(caps)) return caps.includes('vision');
      const lower = (name || '').toLowerCase();
      return VISION_MODEL_HINTS.some((hint) => lower.includes(hint));
    },

    async refreshStats() {
      const stats = await api.getStats();
      if (!stats) return;
      set({ hw: { cpu: stats.cpu_percent, ram: stats.ram_percent } });
    },

    // ── Conversations ───────────────────────────────────────
    currentConv() {
      const { convs, curId } = get();
      return convs.find((c) => c.id === curId);
    },

    createConv() {
      const conv: Conversation = {
        id: gid(),
        title: 'New chat',
        msgs: [],
        ts: Date.now(),
        model: get().model,
        sys: get().globalSys,
      };
      set((s) => ({ convs: [conv, ...s.convs], curId: conv.id, draftSys: conv.sys }));
      persist();
    },

    deleteConv(id) {
      const remaining = get().convs.filter((c) => c.id !== id);
      set({ convs: remaining });
      if (get().curId === id) {
        if (remaining.length > 0) get().switchConv(remaining[0].id);
        else set({ curId: null, draftSys: '' });
      }
      persist();
      get().pushToast('Chat deleted');
    },

    clearAll() {
      set({ convs: [], curId: null, draftSys: '' });
      persist();
      get().pushToast('All chats cleared');
    },

    switchConv(id) {
      const conv = get().convs.find((c) => c.id === id);
      set({ curId: id, draftSys: conv?.sys ?? '' });
      if (conv?.model) get().applyModel(conv.model);
      if (isMobileViewport()) set({ sidebarOpen: false });
    },

    // ── Attachments ─────────────────────────────────────────
    async addFiles(files) {
      const list = Array.from(files ?? []).filter(Boolean);
      if (!list.length) return;

      let rejected = 0;
      let hitImageCap = false;
      const staged: PendingAttachment[] = [];

      for (const file of list) {
        const imageCount =
          get().attachments.filter((a) => a.type === 'image').length +
          staged.filter((a) => a.type === 'image').length;
        try {
          const attachment = await readAttachment(file, imageCount);
          if (attachment) staged.push(attachment);
          else rejected++;
        } catch (err) {
          if (err instanceof TooManyImagesError) hitImageCap = true;
          else rejected++;
        }
      }

      if (staged.length) set((s) => ({ attachments: [...s.attachments, ...staged] }));

      if (hitImageCap) {
        get().pushToast(
          `Up to ${MAX_IMAGES} images per message. Send these, then attach more in the next message.`,
        );
      } else if (rejected) {
        get().pushToast(
          rejected === list.length
            ? 'No supported files selected'
            : `${rejected} file(s) skipped`,
        );
      }
    },

    removeAttachment(id) {
      set((s) => ({ attachments: s.attachments.filter((a) => a.id !== id) }));
    },

    clearAttachments() {
      if (!get().attachments.length) return;
      set({ attachments: [] });
    },

    setTemperature(value) {
      set({ temperature: value });
      localStorage.setItem(LS_TEMP, String(value));
    },

    setDraftSys(value) {
      set({ draftSys: value });
    },

    // ── Settings ────────────────────────────────────────────
    async saveGlobalPrompt() {
      const globalSys = get().draftSys.trim();
      set({ globalSys });
      await api.saveSettings({ globalSystemPrompt: globalSys, logMode: get().logMode });
      get().pushToast('Default prompt saved');
    },

    async clearGlobalPrompt() {
      set({ globalSys: '', draftSys: '' });
      await api.saveSettings({ globalSystemPrompt: '', logMode: get().logMode });
      get().pushToast('Default prompt cleared');
    },

    async setLogMode(mode) {
      set({ logMode: mode });
      await api.saveSettings({ logMode: mode });
      get().pushToast(mode === 'all' ? 'Logging: everything' : 'Logging: errors only');
    },

    // ── Send / stream ───────────────────────────────────────
    async send(text) {
      const state = get();

      if (!state.engineReady || !state.model) {
        get().pushToast(
          state.models.length ? 'Select a model first' : 'No models installed',
        );
        return;
      }

      const baseText = text.trim();
      if ((!baseText && !state.attachments.length) || state.streaming) return;

      const model = state.model;
      const sys = state.draftSys.trim();
      const docs = state.attachments.filter(
        (a): a is Extract<PendingAttachment, { type: 'doc' }> => a.type === 'doc',
      );
      const images = state.attachments.filter(
        (a): a is Extract<PendingAttachment, { type: 'image' }> => a.type === 'image',
      );

      const storedAttachments: StoredAttachment[] = state.attachments.map((a) => ({
        id: a.id,
        type: a.type,
        kind: a.type === 'doc' ? a.kind : null,
        name: a.name,
        mime: a.type === 'image' ? a.mime : null,
        b64: a.type === 'image' ? a.b64 : null,
      }));

      const userMsg: Message = {
        id: gid(),
        role: 'user',
        content: buildPromptWithDocuments(baseText, docs),
        displayContent: baseText,
        ts: Date.now(),
        ...(images.length ? { images: images.map((a) => a.b64) } : {}),
        ...(storedAttachments.length ? { _attachments: storedAttachments } : {}),
      };

      const title =
        baseText.substring(0, 40) + (baseText.length > 40 ? '...' : '');

      // Reuse the open conversation, or start one on the fly.
      let convId = state.curId;
      const existing = state.convs.find((c) => c.id === convId);

      if (!existing) {
        const conv: Conversation = {
          id: gid(),
          title: title || 'New chat',
          msgs: [userMsg],
          ts: Date.now(),
          model,
          sys,
        };
        convId = conv.id;
        set((s) => ({ convs: [conv, ...s.convs], curId: conv.id }));
      } else {
        convId = existing.id;
        set((s) => ({
          convs: s.convs.map((c) =>
            c.id !== convId
              ? c
              : {
                  ...c,
                  model,
                  sys,
                  title: c.msgs.length === 0 ? title || c.title : c.title,
                  msgs: [...(Array.isArray(c.msgs) ? c.msgs : []), userMsg],
                },
          ),
        }));
      }

      set({ attachments: [] });
      persist();

      await runStream(convId!, model, sys);
    },

    stopStream() {
      streamAbort?.abort();
    },

    rateMessage(id, kind) {
      const convId = get().curId;
      if (!convId) return;
      const msg = get()
        .convs.find((c) => c.id === convId)
        ?.msgs.find((m) => m.id === id);
      if (!msg) return;

      patchMessage(
        convId,
        id,
        kind === 'like'
          ? { liked: !msg.liked, disliked: false }
          : { disliked: !msg.disliked, liked: false },
      );
      persist();
    },

    copyMessage(id) {
      const msg = get()
        .currentConv()
        ?.msgs.find((m) => m.id === id);
      if (!msg) return;
      void navigator.clipboard
        .writeText(msg.content)
        .then(() => get().pushToast('Copied'));
    },
  };

  /**
   * Streams one assistant reply into `convId`. Token deltas are buffered and
   * flushed on a ~90 ms cadence so a fast model doesn't trigger a React render
   * per token.
   */
  async function runStream(convId: string, model: string, sys: string) {
    const aiMsg: Message = {
      id: gid(),
      role: 'assistant',
      content: '',
      pending: true,
      status: 'Thinking',
      metrics: emptyMetrics(),
      ts: Date.now(),
      liked: false,
      disliked: false,
    };

    set((s) => ({
      streaming: true,
      convs: s.convs.map((c) =>
        c.id === convId ? { ...c, msgs: [...c.msgs, aiMsg] } : c,
      ),
    }));

    // Build the request from history *before* the placeholder was appended.
    const conv = get().convs.find((c) => c.id === convId);
    const history = (conv?.msgs ?? []).slice(0, -1).map((m) => ({
      role: m.role,
      content: m.content,
      ...(m.images ? { images: m.images } : {}),
    }));
    const apiMsgs = sys ? [{ role: 'system', content: sys }, ...history] : history;

    const abort = new AbortController();
    streamAbort = abort;

    const startedAt = performance.now();
    let content = '';
    const metrics: Metrics = emptyMetrics();

    let flushTimer: ReturnType<typeof setTimeout> | null = null;
    let lastFlush = 0;

    // Reassure the user while a cold model loads; suppressed once tokens land.
    const statusTimers = [
      setTimeout(() => {
        if (get().streaming && !content) {
          patchMessage(convId, aiMsg.id, { status: 'Warming up model' });
        }
      }, 1800),
      setTimeout(() => {
        if (get().streaming && !content) {
          patchMessage(convId, aiMsg.id, { status: 'Still working' });
        }
      }, 7000),
    ];

    const flush = (force = false) => {
      const now = performance.now();
      const wait = Math.max(0, STREAM_FLUSH_MS - (now - lastFlush));
      if (!force && wait > 0) {
        if (!flushTimer) {
          flushTimer = setTimeout(() => {
            flushTimer = null;
            flush(true);
          }, wait);
        }
        return;
      }
      if (flushTimer) {
        clearTimeout(flushTimer);
        flushTimer = null;
      }
      lastFlush = now;
      patchMessage(convId, aiMsg.id, {
        content,
        pending: false,
        status: '',
        metrics: { ...metrics },
      });
    };

    try {
      const res = await api.streamChat(
        {
          model,
          messages: apiMsgs,
          options: { temperature: get().temperature },
        },
        abort.signal,
      );

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        // Ollama emits newline-delimited JSON; the last piece may be partial.
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          if (!line.trim()) continue;
          let payload: Record<string, unknown>;
          try {
            payload = JSON.parse(line);
          } catch {
            continue;
          }

          const delta = (payload.message as { content?: string } | undefined)?.content;
          if (delta) {
            content += delta;
            metrics.elapsedMs = performance.now() - startedAt;
            metrics.liveTokens = estimateTokens(content);
            metrics.tokensPerSecond = calcTokensPerSecond(
              metrics.liveTokens,
              metrics.elapsedMs,
            );
            flush(delta.includes('\n'));
          }

          if (payload.done) {
            metrics.elapsedMs = performance.now() - startedAt;
            if (Number.isFinite(payload.eval_count)) {
              metrics.outputTokens = payload.eval_count as number;
              metrics.tokensPerSecond = calcTokensPerSecond(
                metrics.outputTokens,
                metrics.elapsedMs,
              );
            }
            if (Number.isFinite(payload.prompt_eval_count)) {
              metrics.promptTokens = payload.prompt_eval_count as number;
            }
            if (Number.isFinite(payload.total_duration)) {
              metrics.ollamaMs = (payload.total_duration as number) / 1e6;
            }
            metrics.done = true;
          }
        }
      }

      metrics.elapsedMs = performance.now() - startedAt;
      metrics.done = true;
      if (!metrics.outputTokens) metrics.outputTokens = estimateTokens(content);
      flush(true);
    } catch (err) {
      const error = err as Error;

      if (error.name === 'AbortError') {
        metrics.elapsedMs = performance.now() - startedAt;
        metrics.outputTokens = estimateTokens(content);
        metrics.tokensPerSecond = calcTokensPerSecond(
          metrics.outputTokens,
          metrics.elapsedMs,
        );
        metrics.stopped = true;
        metrics.done = true;
        flush(true);
      } else {
        // Drop the placeholder and surface the engine's error in its place.
        patchMessage(convId, aiMsg.id, {
          pending: false,
          status: '',
          content: '',
          error: error.message,
          metrics: undefined,
        });
      }
    } finally {
      if (flushTimer) clearTimeout(flushTimer);
      statusTimers.forEach(clearTimeout);
      streamAbort = null;
      set({ streaming: false });
      patchMessage(convId, aiMsg.id, { pending: false, status: '' });
      persist();
    }
  }
});

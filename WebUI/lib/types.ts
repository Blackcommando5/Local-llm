export type Theme = 'dark' | 'light';
export type LogMode = 'errors_only' | 'all';

/** Live + final generation numbers shown under an assistant message. */
export interface Metrics {
  outputTokens: number;
  liveTokens: number;
  tokensPerSecond: number;
  elapsedMs: number;
  promptTokens?: number;
  ollamaMs?: number;
  stopped?: boolean;
  done: boolean;
}

/**
 * Attachment as persisted inside a message. The `_attachments` key is kept
 * verbatim from the original UI so chat_data written by older versions still
 * renders after the upgrade.
 */
export interface StoredAttachment {
  id: string;
  type: 'image' | 'doc';
  kind: 'pdf' | 'text' | null;
  name: string;
  mime: string | null;
  b64: string | null;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  /** What is sent to the model (documents inlined). */
  content: string;
  /** What is shown in the bubble (user's raw text, no document dump). */
  displayContent?: string;
  /** base64 image payloads for Ollama's multimodal input. */
  images?: string[];
  _attachments?: StoredAttachment[];
  ts: number;
  pending?: boolean;
  status?: string;
  metrics?: Metrics;
  liked?: boolean;
  disliked?: boolean;
  /** Set when the request failed; rendered in place of content. */
  error?: string;
}

export interface Conversation {
  id: string;
  title: string;
  msgs: Message[];
  ts: number;
  model: string;
  sys: string;
}

export interface OllamaModel {
  name: string;
  size: number;
}

/** Attachment staged in the composer, before it becomes part of a message. */
export type PendingAttachment =
  | {
      id: string;
      type: 'image';
      name: string;
      mime: string;
      b64: string;
      previewUrl: string;
    }
  | {
      id: string;
      type: 'doc';
      kind: 'pdf' | 'text';
      name: string;
      text: string;
      pages: number;
    };

export interface Toast {
  id: string;
  message: string;
}

export interface HardwareStats {
  cpu: number | null;
  ram: number | null;
}

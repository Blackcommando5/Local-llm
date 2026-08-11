/** Collision-resistant-enough id, same scheme the original UI persisted. */
export function gid(): string {
  return Date.now().toString(36) + Math.random().toString(36).substring(2, 8);
}

/**
 * Rough token count for the live tok/s readout while streaming. Ollama only
 * reports the real `eval_count` in the final chunk, so this fills the gap.
 */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  return (text.match(/[\p{L}\p{N}_]+|[^\s]/gu) || []).length;
}

export function calcTokensPerSecond(tokens: number, elapsedMs: number): number {
  if (!Number.isFinite(tokens) || !Number.isFinite(elapsedMs) || elapsedMs <= 0) {
    return 0;
  }
  return tokens / (elapsedMs / 1000);
}

export function formatRate(rate: number): string {
  if (!Number.isFinite(rate) || rate <= 0) return '0.0';
  return rate < 10 ? rate.toFixed(1) : rate.toFixed(0);
}

export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms)) return '';
  if (ms < 1000) return `${Math.max(1, Math.round(ms))} ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(ms < 10000 ? 1 : 0)} s`;
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.round((ms % 60000) / 1000);
  return `${minutes}m ${seconds}s`;
}

export function formatBytesToGB(bytes: number): string {
  return `${(bytes / 1e9).toFixed(1)} GB`;
}

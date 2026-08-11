import hljs from 'highlight.js';
import { Marked } from 'marked';

/** HTML-escape without touching the DOM, so this is safe during SSR. */
export function esc(text: string): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const COPY_ICON =
  '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/>' +
  '<path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>';

export const CHECK_ICON =
  '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  '<path d="M20 6 9 17l-5-5"/></svg>';

export const COPY_BUTTON_LABEL = `${COPY_ICON} Copy`;

const marked = new Marked({
  gfm: true,
  breaks: true,
  renderer: {
    code({ text, lang }: { text: string; lang?: string }) {
      const language = (lang || '').trim().split(/\s+/)[0] ?? '';
      const safeLang = esc(language);
      const displayLang = safeLang || 'code';

      let highlighted = esc(text);
      try {
        highlighted =
          language && hljs.getLanguage(language)
            ? hljs.highlight(text, { language }).value
            : hljs.highlightAuto(text).value;
      } catch {
        /* fall back to the escaped source */
      }

      return (
        `<div class="cblk"><div class="cbh"><span>${displayLang}</span>` +
        `<button class="cbc-btn" type="button" data-copy-code>${COPY_BUTTON_LABEL}</button></div>` +
        `<pre><code class="hljs${safeLang ? ` language-${safeLang}` : ''}">${highlighted}</code></pre></div>`
      );
    },
  },
});

export function renderMarkdown(text: string): string {
  if (!text) return '';
  return marked.parse(text) as string;
}

/**
 * While a response streams, the last code fence is usually still open. Close it
 * temporarily so marked renders a code block instead of dumping raw backticks.
 */
export function renderStreamingMarkdown(text: string): string {
  if (!text) return '';
  const fenceCount = (text.match(/(^|\n)```/g) || []).length;
  return renderMarkdown(fenceCount % 2 === 1 ? `${text}\n\`\`\`` : text);
}

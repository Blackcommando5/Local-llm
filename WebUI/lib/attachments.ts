import { gid } from './format';
import type { PendingAttachment } from './types';

/**
 * Multi-image works on the b10280 runner (Shared/bin-v10280). Each image costs
 * ~256 tokens; capped at 4 to stay well within the 4096 context and keep memory
 * sane on 4 GB VRAM. Raise if you run a bigger context.
 */
export const MAX_IMAGES = 4;

/** Documents are inlined into the prompt, so cap how much of each we send. */
export const MAX_DOC_CHARS = 12000;

export class TooManyImagesError extends Error {
  constructor() {
    super(
      `Up to ${MAX_IMAGES} images per message. Send these, then attach more in the next message.`,
    );
    this.name = 'TooManyImagesError';
  }
}

/** pdf.js is ~1 MB — only pull it in when a PDF is actually attached. */
let pdfjsPromise: Promise<typeof import('pdfjs-dist')> | null = null;

async function loadPdfJs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import('pdfjs-dist').then((mod) => {
      // scripts/copy-pdf-worker.mjs places the worker in public/ before build.
      mod.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
      return mod;
    });
  }
  return pdfjsPromise;
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(String(e.target?.result ?? ''));
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

async function readImage(file: File): Promise<PendingAttachment> {
  const src = await readAsDataUrl(file);
  const b64 = src.split(',')[1] ?? '';
  return {
    id: gid(),
    type: 'image',
    name: file.name,
    mime: file.type || 'image/jpeg',
    b64,
    previewUrl: src,
  };
}

async function readPdf(file: File): Promise<PendingAttachment> {
  const pdfjs = await loadPdfJs();
  const buf = await file.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(buf) }).promise;

  let text = '';
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ');
    text += `--- Page ${i} ---\n${pageText}\n\n`;
  }

  return {
    id: gid(),
    type: 'doc',
    kind: 'pdf',
    name: file.name,
    text: text.trim(),
    pages: pdf.numPages,
  };
}

async function readTextFile(file: File): Promise<PendingAttachment> {
  return {
    id: gid(),
    type: 'doc',
    kind: 'text',
    name: file.name,
    text: await file.text(),
    pages: 0,
  };
}

/**
 * Turns one dropped/picked file into a staged attachment.
 * Returns null for unsupported types; throws TooManyImagesError at the cap.
 */
export async function readAttachment(
  file: File,
  currentImageCount: number,
): Promise<PendingAttachment | null> {
  const name = file.name.toLowerCase();

  if (file.type.startsWith('image/')) {
    if (currentImageCount >= MAX_IMAGES) throw new TooManyImagesError();
    return readImage(file);
  }

  if (file.type === 'application/pdf' || name.endsWith('.pdf')) {
    try {
      return await readPdf(file);
    } catch {
      return null;
    }
  }

  if (
    file.type === 'text/plain' ||
    name.endsWith('.md') ||
    name.endsWith('.txt')
  ) {
    return readTextFile(file);
  }

  return null;
}

/**
 * Builds the prompt text sent to the model: the user's message with any
 * attached documents inlined above it. Images ride along separately in the
 * Ollama `images` field, so they aren't part of this.
 */
export function buildPromptWithDocuments(
  baseText: string,
  docs: Extract<PendingAttachment, { type: 'doc' }>[],
): string {
  if (!docs.length) return baseText;

  const blocks = docs
    .map((doc, idx) => {
      const body =
        doc.text.length > MAX_DOC_CHARS
          ? `${doc.text.slice(0, MAX_DOC_CHARS)}\n\n[truncated...]`
          : doc.text;
      return `Document ${idx + 1}: "${doc.name}"\n\n${body}`;
    })
    .join('\n\n====================\n\n');

  return `Attached document context:\n\n${blocks}\n\n---\nUser: ${baseText || '[no text]'}`;
}

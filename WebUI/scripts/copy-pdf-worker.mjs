// pdf.js needs its worker at a stable URL. Bundlers can't follow the runtime
// `workerSrc` string, so the worker is copied into public/ before dev/build.
import { copyFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const root = path.join(import.meta.dirname, '..');

const CANDIDATES = [
  'pdfjs-dist/build/pdf.worker.min.mjs',
  'pdfjs-dist/build/pdf.worker.mjs',
  'pdfjs-dist/legacy/build/pdf.worker.min.mjs',
];

let source;
for (const candidate of CANDIDATES) {
  try {
    source = require.resolve(candidate);
    break;
  } catch {
    // try the next layout
  }
}

if (!source) {
  console.error(
    '[copy-pdf-worker] Could not locate the pdf.js worker. PDF attachments will not work.',
  );
  process.exit(1);
}

const destDir = path.join(root, 'public');
const dest = path.join(destDir, 'pdf.worker.min.mjs');

await mkdir(destDir, { recursive: true });
await copyFile(source, dest);
console.log(`[copy-pdf-worker] ${path.relative(root, source)} -> public/pdf.worker.min.mjs`);

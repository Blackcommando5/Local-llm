/**
 * Assembles the Next.js standalone output into Shared/webui/ — the folder the
 * USB launcher runs with `node server.js`.
 *
 * `output: 'standalone'` emits server.js plus a trimmed node_modules, but Next
 * deliberately leaves .next/static and public/ out of it (they're meant to be
 * CDN-served). Since there's no CDN on a USB stick, we copy them in.
 *
 * Run via `npm run bundle` from WebUI/.
 */
import { cp, mkdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

const webuiRoot = path.join(import.meta.dirname, '..');
const repoRoot = path.join(webuiRoot, '..');
const standalone = path.join(webuiRoot, '.next', 'standalone');
const dest = path.join(repoRoot, 'Shared', 'webui');

async function exists(p) {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
}

if (!(await exists(standalone))) {
  console.error(
    `[bundle] ${path.relative(repoRoot, standalone)} not found. Run "npm run build" first.`,
  );
  process.exit(1);
}

console.log(`[bundle] Cleaning ${path.relative(repoRoot, dest)}`);
await rm(dest, { recursive: true, force: true });
await mkdir(dest, { recursive: true });

console.log('[bundle] Copying standalone server + trimmed node_modules');
await cp(standalone, dest, { recursive: true });

console.log('[bundle] Copying .next/static');
await cp(path.join(webuiRoot, '.next', 'static'), path.join(dest, '.next', 'static'), {
  recursive: true,
});

if (await exists(path.join(webuiRoot, 'public'))) {
  console.log('[bundle] Copying public/');
  await cp(path.join(webuiRoot, 'public'), path.join(dest, 'public'), {
    recursive: true,
  });
}

// A breadcrumb so anyone poking at the USB knows this folder is generated.
await writeFile(
  path.join(dest, 'README.txt'),
  [
    'Generated output — do not edit by hand.',
    '',
    'Built from WebUI/ with:  npm run bundle',
    'Run with:                node server.js   (PORT and HOSTNAME env vars honoured)',
    '',
    'The UI proxies /api/* and /ollama/* to the Python chat server on port 3333,',
    'which must be running (Shared/chat_server.py).',
    '',
  ].join('\n'),
  'utf8',
);

console.log(`[bundle] Done -> ${path.relative(repoRoot, dest)}`);

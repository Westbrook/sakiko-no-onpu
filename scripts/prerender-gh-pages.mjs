import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');
const webRoot = resolve(repoRoot, 'apps/web');
const clientDist = resolve(webRoot, 'dist/client');
const serverEntry = resolve(webRoot, 'dist/server/render-page.js');
const manifestPath = resolve(clientDist, '.vite/manifest.json');

const rawBase = process.env.SAKIKO_BASE_PATH || '/sakiko-no-onpu/';
const basePath = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const entry =
  manifest['src/client.ts'] ??
  manifest['index.html'] ??
  Object.values(manifest).find((v) => v?.isEntry);

if (!entry?.file) {
  throw new Error(`Could not locate client entry in ${manifestPath}`);
}

const clientEntryUrl = `${basePath}${entry.file.replace(/^\//, '')}`;
const stylesheetUrls = Array.isArray(entry.css)
  ? entry.css.map((cssFile) => `${basePath}${cssFile.replace(/^\//, '')}`)
  : [];
const { renderPage } = await import(pathToFileURL(serverEntry).href);

const appHtml = await renderPage({
  locale: 'ja',
  route: 'app',
  basePath,
  clientEntryUrl,
  stylesheetUrls,
});

const adminHtml = await renderPage({
  locale: 'ja',
  route: 'admin',
  basePath,
  clientEntryUrl,
  stylesheetUrls,
});

writeFileSync(resolve(clientDist, 'index.html'), appHtml, 'utf8');
writeFileSync(resolve(clientDist, '404.html'), appHtml, 'utf8');
mkdirSync(resolve(clientDist, 'admin'), { recursive: true });
writeFileSync(resolve(clientDist, 'admin/index.html'), adminHtml, 'utf8');
writeFileSync(resolve(clientDist, '.nojekyll'), '', 'utf8');

const swPath = resolve(clientDist, 'sw.js');
try {
  const swSource = readFileSync(swPath, 'utf8');
  const buildRev = entry.file.replace(/[^a-zA-Z0-9_-]+/g, '-');
  writeFileSync(swPath, swSource.replace('__SAKIKO_SW_REVISION__', buildRev), 'utf8');
} catch {
  // Ignore if sw.js was not copied
}

console.log(`Prerendered GitHub Pages static site (base=${basePath}) -> ${clientDist}`);

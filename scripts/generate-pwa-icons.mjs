import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');
const publicDir = resolve(repoRoot, 'apps/web/public');
const iconsDir = resolve(publicDir, 'icons');
const faviconSvgPath = resolve(publicDir, 'favicon.svg');

/**
 * Extract the inner `<defs>` + graphic nodes from `favicon.svg` so the
 * maskable and Apple Touch icon templates reuse the exact master emblem vector
 * without drift.
 */
function extractMasterSvgInner(masterSvg) {
  const start = masterSvg.indexOf('>');
  const end = masterSvg.lastIndexOf('</svg>');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('Invalid favicon.svg: missing root <svg> tags.');
  }
  return masterSvg.slice(start + 1, end).trim();
}

/**
 * Build a full-bleed soft prism gradient SVG template with the master Prism Fanfare
 * emblem centered inside the requested inset size.
 *
 * For maskable icons (`emblemBox = 340` on a 512×512 canvas):
 * - Gold rim outer width = 472 * (340 / 512) ≈ 313.4px, corner radius ≈ 77px.
 * - Maximum radial corner extent ≈ 189.7px (74.1% diameter), strictly inside
 *   the inner 76% safe zone (194.56px radius) so Android/ChromeOS/Windows adaptive
 *   masks never clip the musical note, sparkles, or gold bezel.
 */
function buildFullBleedPrismSvg(masterInnerSvg, { emblemBox, auraRadius, label }) {
  const inset = Math.round((512 - emblemBox) / 2);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="${label}">
  <defs>
    <!-- Soft pastel-prism full-bleed backdrop -->
    <linearGradient id="backdrop-prism" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FFD8EC" />
      <stop offset="50%" stop-color="#EAE0FF" />
      <stop offset="100%" stop-color="#D2F3FF" />
    </linearGradient>

    <!-- Warm radial fanfare glow behind the badge -->
    <radialGradient id="backdrop-aura" cx="50%" cy="48%" r="50%">
      <stop offset="0%" stop-color="#FFFDF7" stop-opacity="0.95" />
      <stop offset="58%" stop-color="#FFF6FB" stop-opacity="0.45" />
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0" />
    </radialGradient>

    <!-- Subtle drop shadow lifting the gold prism badge off the soft backdrop -->
    <filter id="badge-lift" x="-16%" y="-16%" width="132%" height="136%">
      <feDropShadow dx="0" dy="10" stdDeviation="12" flood-color="#5B2A86" flood-opacity="0.22" />
    </filter>
  </defs>

  <rect width="512" height="512" fill="url(#backdrop-prism)" />
  <circle cx="256" cy="248" r="${auraRadius}" fill="url(#backdrop-aura)" />

  <!-- Subtle corner pastel prism rays -->
  <polygon points="0,0 240,0 130,180 0,140" fill="#F54EA2" fill-opacity="0.10" />
  <polygon points="512,512 272,512 382,332 512,372" fill="#16B8E5" fill-opacity="0.12" />

  <g filter="url(#badge-lift)">
    <svg x="${inset}" y="${inset}" width="${emblemBox}" height="${emblemBox}" viewBox="0 0 512 512">
      ${masterInnerSvg}
    </svg>
  </g>
</svg>`;
}

/**
 * Assemble a standards-compliant binary `.ico` buffer embedding PNG payloads
 * (PNG-in-ICO, supported across all modern desktop & mobile browsers).
 *
 * @param {Array<{ size: number; png: Buffer }>} frames
 * @returns {Buffer}
 */
function buildIcoFromPngs(frames) {
  const headerSize = 6;
  const entrySize = 16;
  const directorySize = headerSize + entrySize * frames.length;

  const header = Buffer.alloc(headerSize);
  header.writeUInt16LE(0, 0); // Reserved
  header.writeUInt16LE(1, 2); // Image type: 1 = ICO
  header.writeUInt16LE(frames.length, 4);

  const entries = [];
  let offset = directorySize;

  for (const frame of frames) {
    const entry = Buffer.alloc(entrySize);
    const dim = frame.size >= 256 ? 0 : frame.size;
    entry.writeUInt8(dim, 0); // Width
    entry.writeUInt8(dim, 1); // Height
    entry.writeUInt8(0, 2); // Color palette count (0 = truecolor)
    entry.writeUInt8(0, 3); // Reserved
    entry.writeUInt16LE(1, 4); // Color planes
    entry.writeUInt16LE(32, 6); // Bits per pixel
    entry.writeUInt32LE(frame.png.length, 8); // Image payload size
    entry.writeUInt32LE(offset, 12); // Image payload offset
    entries.push(entry);
    offset += frame.png.length;
  }

  return Buffer.concat([header, ...entries, ...frames.map((frame) => frame.png)]);
}

/**
 * Rasterize an SVG markup string to a pixel-exact PNG buffer using Playwright Chromium.
 */
async function renderSvgToPng(page, svgMarkup, size, { transparent }) {
  await page.setViewportSize({ width: size, height: size });
  const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      html, body {
        margin: 0;
        padding: 0;
        width: ${size}px;
        height: ${size}px;
        overflow: hidden;
        background: ${transparent ? 'transparent' : '#FFFBF4'};
      }
      svg {
        display: block;
        width: ${size}px;
        height: ${size}px;
      }
    </style>
  </head>
  <body>${svgMarkup}</body>
</html>`;
  await page.setContent(html, { waitUntil: 'load' });
  return page.screenshot({
    type: 'png',
    omitBackground: transparent,
    clip: { x: 0, y: 0, width: size, height: size },
  });
}

async function main() {
  mkdirSync(iconsDir, { recursive: true });

  const masterSvg = readFileSync(faviconSvgPath, 'utf8');
  const masterInnerSvg = extractMasterSvgInner(masterSvg);

  const maskableSvg = buildFullBleedPrismSvg(masterInnerSvg, {
    emblemBox: 340,
    auraRadius: 235,
    label: "咲子の音符 — Sakiko's Notes Maskable App Icon",
  });

  const appleTouchSvg = buildFullBleedPrismSvg(masterInnerSvg, {
    emblemBox: 420,
    auraRadius: 244,
    label: "咲子の音符 — Sakiko's Notes Apple Touch Icon",
  });

  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ deviceScaleFactor: 1 });
    const page = await context.newPage();

    // Standard transparent rounded-badge icons
    const png16 = await renderSvgToPng(page, masterSvg, 16, { transparent: true });
    const png32 = await renderSvgToPng(page, masterSvg, 32, { transparent: true });
    const png192 = await renderSvgToPng(page, masterSvg, 192, { transparent: true });
    const png512 = await renderSvgToPng(page, masterSvg, 512, { transparent: true });

    // Opaque Apple Touch Icon (180x180)
    const pngApple180 = await renderSvgToPng(page, appleTouchSvg, 180, { transparent: false });

    // Full-bleed Maskable Icons (192x192 & 512x512)
    const pngMaskable192 = await renderSvgToPng(page, maskableSvg, 192, { transparent: false });
    const pngMaskable512 = await renderSvgToPng(page, maskableSvg, 512, { transparent: false });

    // Binary multi-frame favicon.ico (16x16 + 32x32)
    const icoBuffer = buildIcoFromPngs([
      { size: 16, png: png16 },
      { size: 32, png: png32 },
    ]);

    const outputs = [
      { path: resolve(publicDir, 'favicon.ico'), data: icoBuffer },
      { path: resolve(iconsDir, 'favicon-32.png'), data: png32 },
      { path: resolve(iconsDir, 'apple-touch-icon.png'), data: pngApple180 },
      { path: resolve(iconsDir, 'icon-192.png'), data: png192 },
      { path: resolve(iconsDir, 'icon-512.png'), data: png512 },
      { path: resolve(iconsDir, 'icon-maskable-192.png'), data: pngMaskable192 },
      { path: resolve(iconsDir, 'icon-maskable-512.png'), data: pngMaskable512 },
    ];

    for (const file of outputs) {
      writeFileSync(file.path, file.data);
      const rel = file.path.slice(repoRoot.length + 1);
      console.log(`generated ${rel} (${file.data.length} bytes)`);
    }
  } finally {
    await browser.close();
  }
}

await main();

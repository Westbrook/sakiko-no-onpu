import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { Locale } from '@sakiko/pedagogy';

export type AppRoute = 'app' | 'admin';

export interface RenderPageOptions {
  readonly locale?: Locale;
  readonly route?: AppRoute;
  readonly basePath?: string;
  readonly clientEntryUrl?: string;
  readonly additionalHeadHtml?: string;
}

interface SsrRuntime {
  readonly renderToString: (value: unknown) => Promise<string>;
  readonly html: typeof import('lit').html;
  readonly defaultTokensCss: string;
  readonly prismThemeCss: string;
}

let runtimePromise: Promise<SsrRuntime> | null = null;

function loadEnReveDefaultCss(): string {
  try {
    const req = createRequire(import.meta.url);
    const cssPath = req.resolve('@en-reve/tokens/default.css');
    return readFileSync(cssPath, 'utf8');
  } catch {
    return '';
  }
}

/**
 * Idempotently initialize Lit SSR with `@en-reve/ssr/install.js` executed FIRST
 * before any custom element definitions (`@sakiko/ui/define`, `<onpu-app-shell>`) are imported.
 */
async function getSsrRuntime(): Promise<SsrRuntime> {
  if (!runtimePromise) {
    runtimePromise = (async () => {
      // CRITICAL: install DOM & customElements shims BEFORE importing any element modules
      await import('@en-reve/ssr/install.js');

      const [{ renderToString }, { html }, { emitPrismThemeCSS }, { PRISM_FANFARE_PACK }] =
        await Promise.all([
          import('@en-reve/ssr'),
          import('lit'),
          import('@sakiko/ui'),
          import('@sakiko/content-prism-fanfare'),
        ]);

      await import('../register-elements.ts');

      return {
        renderToString,
        html,
        defaultTokensCss: loadEnReveDefaultCss(),
        prismThemeCss: emitPrismThemeCSS({
          ...PRISM_FANFARE_PACK.theme,
          name: PRISM_FANFARE_PACK.id,
        }),
      };
    })();
  }
  return runtimePromise;
}

/**
 * Resolve initial locale (`ja` default, or `en`) from `?lang=` query parameter or `onpu_lang` cookie.
 */
export function resolveLocaleFromRequest(request: Request): Locale {
  try {
    const url = new URL(request.url);
    const param = url.searchParams.get('lang');
    if (param === 'en' || param === 'ja') return param;
  } catch {
    // ignore malformed URL
  }

  const cookieHeader = request.headers.get('cookie') ?? '';
  for (const part of cookieHeader.split(';')) {
    const [rawKey, rawVal] = part.trim().split('=');
    if (rawKey === 'onpu_lang' && (rawVal === 'en' || rawVal === 'ja')) {
      return rawVal;
    }
  }
  return 'ja';
}

/**
 * Resolve SSR route (`app` or `admin`) from the incoming request URL path.
 */
export function resolveRouteFromRequest(request: Request): AppRoute {
  try {
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, '') || '/';
    if (pathname === '/admin') return 'admin';
  } catch {
    // ignore malformed URL
  }
  return 'app';
}

const BASE_DOCUMENT_CSS = `
@font-face {
  font-family: 'Zen Maru Gothic Fallback';
  src: local('Hiragino Maru Gothic ProN'), local('Hiragino Kaku Gothic ProN'), local('BIZ UDPGothic'), local('Noto Sans JP'), local('Arial Rounded MT Bold'), local('Arial');
  size-adjust: 100%;
  ascent-override: 92%;
  descent-override: 24%;
  line-gap-override: 0%;
}
html {
  color-scheme: light dark;
  scroll-padding-top: calc(108px + env(safe-area-inset-top, 0px));
  min-height: 100%;
  background-color: var(--onpu-paper, #FFFBF4);
  background-image:
    radial-gradient(circle at 8% 4%, rgba(245, 78, 162, 0.1) 0%, transparent 38%),
    radial-gradient(circle at 92% 6%, rgba(22, 184, 229, 0.1) 0%, transparent 40%),
    radial-gradient(circle at 50% 96%, rgba(142, 86, 242, 0.08) 0%, transparent 45%);
  background-repeat: no-repeat;
}
@media (prefers-color-scheme: dark) {
  html {
    background-color: var(--onpu-paper, #1A1228);
    background-image:
      radial-gradient(circle at 8% 4%, rgba(245, 78, 162, 0.16) 0%, transparent 42%),
      radial-gradient(circle at 92% 6%, rgba(22, 184, 229, 0.14) 0%, transparent 42%),
      radial-gradient(circle at 50% 96%, rgba(142, 86, 242, 0.16) 0%, transparent 48%);
  }
}
html, body {
  margin: 0;
  padding: 0;
  color: var(--onpu-ink, #3D2638);
  font-family: var(--onpu-font-sans, 'Zen Maru Gothic', 'Zen Maru Gothic Fallback', 'Hiragino Kaku Gothic ProN', 'BIZ UDPGothic', 'Noto Sans JP', system-ui, sans-serif);
  -webkit-font-smoothing: antialiased;
  text-size-adjust: 100%;
}
body {
  min-height: 100dvh;
  background: transparent;
}
`;

const ZEN_MARU_FONT_HEAD_HTML = [
  '  <link rel="preconnect" href="https://fonts.googleapis.com" />',
  '  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />',
  '  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Zen+Maru+Gothic:wght@500;700;900&display=swap" />',
].join('\n');

/**
 * Render the complete SSR HTML document with Declarative Shadow DOM for
 * `<onpu-app-shell>` (default) or `<onpu-admin-page>` (`route: 'admin'`).
 */
export async function renderPage(options: RenderPageOptions = {}): Promise<string> {
  const locale: Locale = options.locale === 'en' ? 'en' : 'ja';
  const route: AppRoute = options.route === 'admin' ? 'admin' : 'app';
  const rawBase = options.basePath ?? '/';
  const basePath = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  const clientEntryUrl = options.clientEntryUrl ?? `${basePath}src/client.ts`;
  const runtime = await getSsrRuntime();

  const bodyHtml = await runtime.renderToString(
    route === 'admin'
      ? runtime.html`<onpu-admin-page initial-locale=${locale}></onpu-admin-page>`
      : runtime.html`<onpu-app-shell initial-locale=${locale}></onpu-app-shell>`,
  );

  const pageTitle =
    route === 'admin'
      ? locale === 'ja'
        ? '咲子の音符 — カリキュラム品質・難易度レビュー (Admin)'
        : "Sakiko's Notes — Curriculum & Difficulty Review (Admin)"
      : locale === 'ja'
        ? '咲子の音符 — ぼうけんマップ＆B♭トランペット音楽クエスト'
        : "Sakiko's Notes — Rhythm Quest & B♭ Trumpet Adventure";

  return [
    '<!doctype html>',
    `<html lang="${locale}">`,
    '<head>',
    '  <meta charset="utf-8" />',
    '  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content" />',
    '  <meta name="color-scheme" content="light dark" />',
    '  <meta name="theme-color" media="(prefers-color-scheme: light)" content="#F7F1FF" />',
    '  <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#1A1228" />',
    '  <meta name="apple-mobile-web-app-capable" content="yes" />',
    '  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />',
    '  <meta name="apple-mobile-web-app-title" content="咲子の音符" />',
    '  <meta name="mobile-web-app-capable" content="yes" />',
    '  <meta name="application-name" content="咲子の音符" />',
    ZEN_MARU_FONT_HEAD_HTML,
    `  <link rel="icon" href="${basePath}favicon.ico" sizes="32x32" />`,
    `  <link rel="icon" href="${basePath}favicon.svg" type="image/svg+xml" />`,
    `  <link rel="apple-touch-icon" sizes="180x180" href="${basePath}icons/apple-touch-icon.png" />`,
    `  <link rel="manifest" href="${basePath}manifest.json" />`,
    `  <title>${pageTitle}</title>`,
    `  <style id="en-reve-tokens">${runtime.defaultTokensCss}</style>`,
    `  <style id="onpu-prism-theme">${runtime.prismThemeCss}\n${BASE_DOCUMENT_CSS}</style>`,
    options.additionalHeadHtml ? `  ${options.additionalHeadHtml}` : '',
    '</head>',
    '<body>',
    bodyHtml,
    `  <script type="module" src="${clientEntryUrl}"></script>`,
    '</body>',
    '</html>',
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * Standard Fetch Request -> Response handler used by Netlify Functions and Vite SSR middleware.
 */
export async function handleSsrRequest(
  request: Request,
  options: Omit<RenderPageOptions, 'locale' | 'route'> = {},
): Promise<Response> {
  const locale = resolveLocaleFromRequest(request);
  const route = resolveRouteFromRequest(request);
  const documentHtml = await renderPage({ ...options, locale, route });
  return new Response(documentHtml, {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

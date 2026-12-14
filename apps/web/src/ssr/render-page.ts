import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { Locale } from '@sakiko/pedagogy';

export interface RenderPageOptions {
  readonly locale?: Locale;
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

const BASE_DOCUMENT_CSS = `
html {
  scroll-padding-top: 96px;
}
html, body {
  margin: 0;
  padding: 0;
  min-height: 100dvh;
  background-color: var(--onpu-paper, #FFFDF8);
  color: var(--onpu-ink, #1F1B2E);
  -webkit-font-smoothing: antialiased;
  text-size-adjust: 100%;
}
`;

/**
 * Render the complete SSR HTML document with Declarative Shadow DOM for `<onpu-app-shell>`.
 */
export async function renderPage(options: RenderPageOptions = {}): Promise<string> {
  const locale: Locale = options.locale === 'en' ? 'en' : 'ja';
  const clientEntryUrl = options.clientEntryUrl ?? '/src/client.ts';
  const runtime = await getSsrRuntime();

  const bodyHtml = await runtime.renderToString(
    runtime.html`<onpu-app-shell initial-locale=${locale}></onpu-app-shell>`,
  );

  const pageTitle =
    locale === 'ja'
      ? '咲子の音符 — 手拍子・読譜＆B♭トランペット練習'
      : "Sakiko's Notes — Rhythm, Reading & B♭ Trumpet Practice";

  return [
    '<!doctype html>',
    `<html lang="${locale}">`,
    '<head>',
    '  <meta charset="utf-8" />',
    '  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content" />',
    '  <meta name="theme-color" content="#FFFDF8" />',
    '  <link rel="manifest" href="/manifest.json" />',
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
  options: Omit<RenderPageOptions, 'locale'> = {},
): Promise<Response> {
  const locale = resolveLocaleFromRequest(request);
  const documentHtml = await renderPage({ ...options, locale });
  return new Response(documentHtml, {
    status: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

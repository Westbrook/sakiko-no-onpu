import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '../..');

interface RenderPageModule {
  renderPage: (options?: {
    locale?: 'ja' | 'en';
    route?: 'app' | 'admin';
    clientEntryUrl?: string;
  }) => Promise<string>;
  resolveLocaleFromRequest: (request: Request) => 'ja' | 'en';
  resolveRouteFromRequest: (request: Request) => 'app' | 'admin';
}

function isHtmlPageRequest(req: IncomingMessage): boolean {
  const url = req.url ?? '/';
  const pathname = url.split('?')[0] ?? '/';
  if (
    pathname !== '/' &&
    pathname !== '/index.html' &&
    pathname !== '/admin' &&
    pathname !== '/admin/'
  ) {
    return false;
  }
  const accept = req.headers.accept ?? '';
  return accept.includes('text/html') || accept.includes('*/*') || accept === '';
}

function toFetchRequest(req: IncomingMessage): Request {
  const host = req.headers.host ?? '127.0.0.1:5173';
  const url = `http://${host}${req.url ?? '/'}`;
  const headers = new Headers();
  for (const [key, val] of Object.entries(req.headers)) {
    if (typeof val === 'string') headers.set(key, val);
    else if (Array.isArray(val)) headers.set(key, val.join(', '));
  }
  return new Request(url, { method: req.method ?? 'GET', headers });
}

function readBuiltClientEntry(): string {
  const manifestPath = resolve(__dirname, 'dist/client/.vite/manifest.json');
  if (!existsSync(manifestPath)) return '/src/client.ts';
  try {
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as Record<
      string,
      { file?: string; isEntry?: boolean }
    >;
    const entry =
      manifest['src/client.ts'] ??
      manifest['index.html'] ??
      Object.values(manifest).find((v) => v.isEntry);
    if (entry?.file) {
      return `/${entry.file.replace(/^\//, '')}`;
    }
  } catch {
    // ignore
  }
  return '/src/client.ts';
}

function sakikoSsrPlugin(): Plugin {
  return {
    name: 'sakiko-lit-ssr',
    configureServer(server) {
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next) => {
        if (!isHtmlPageRequest(req)) {
          next();
          return;
        }
        try {
          const mod = (await server.ssrLoadModule('/src/ssr/render-page.ts')) as RenderPageModule;
          const fetchReq = toFetchRequest(req);
          const locale = mod.resolveLocaleFromRequest(fetchReq);
          const route = mod.resolveRouteFromRequest(fetchReq);
          const rawHtml = await mod.renderPage({
            locale,
            route,
            clientEntryUrl: '/src/client.ts',
          });
          const html = await server.transformIndexHtml(req.url ?? '/', rawHtml);
          res.statusCode = 200;
          res.setHeader('content-type', 'text/html; charset=utf-8');
          res.end(html);
        } catch (err) {
          server.ssrFixStacktrace(err as Error);
          next(err);
        }
      });
    },
    configurePreviewServer(server) {
      let cachedMod: RenderPageModule | null = null;
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next) => {
        if (!isHtmlPageRequest(req)) {
          next();
          return;
        }
        try {
          const serverEntryPath = resolve(__dirname, 'dist/server/render-page.js');
          if (!existsSync(serverEntryPath)) {
            next();
            return;
          }
          if (!cachedMod) {
            cachedMod = (await import(pathToFileURL(serverEntryPath).href)) as RenderPageModule;
          }
          const fetchReq = toFetchRequest(req);
          const locale = cachedMod.resolveLocaleFromRequest(fetchReq);
          const route = cachedMod.resolveRouteFromRequest(fetchReq);
          const html = await cachedMod.renderPage({
            locale,
            route,
            clientEntryUrl: readBuiltClientEntry(),
          });
          res.statusCode = 200;
          res.setHeader('content-type', 'text/html; charset=utf-8');
          res.end(html);
        } catch (err) {
          next(err);
        }
      });
    },
    closeBundle() {
      const swPath = resolve(__dirname, 'dist/client/sw.js');
      if (!existsSync(swPath)) return;
      try {
        const entry = readBuiltClientEntry();
        const rev = entry.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'v2';
        const src = readFileSync(swPath, 'utf8');
        if (src.includes('__SAKIKO_SW_REVISION__')) {
          writeFileSync(swPath, src.replace('__SAKIKO_SW_REVISION__', rev), 'utf8');
        }
      } catch {
        // Ignore SW stamping errors
      }
    },
  };
}

export default defineConfig({
  root: __dirname,
  base: process.env.SAKIKO_BASE_PATH || '/',
  publicDir: resolve(__dirname, 'public'),
  plugins: [sakikoSsrPlugin()],
  resolve: {
    alias: {
      '@sakiko/pedagogy': resolve(repoRoot, 'packages/pedagogy/src/index.ts'),
      '@sakiko/audio': resolve(repoRoot, 'packages/audio/src/index.ts'),
      '@sakiko/content-prism-fanfare': resolve(
        repoRoot,
        'packages/content-prism-fanfare/src/index.ts',
      ),
      '@sakiko/ui/define': resolve(repoRoot, 'packages/ui/src/define.ts'),
      '@sakiko/ui/theme': resolve(repoRoot, 'packages/ui/src/theme.ts'),
      '@sakiko/ui': resolve(repoRoot, 'packages/ui/src/index.ts'),
    },
  },
  build: {
    outDir: resolve(__dirname, 'dist/client'),
    emptyOutDir: true,
    manifest: true,
    rollupOptions: {
      input: {
        client: resolve(__dirname, 'src/client.ts'),
        styleguide: resolve(__dirname, 'styleguide.html'),
      },
    },
  },
  ssr: {
    noExternal: [
      '@sakiko/pedagogy',
      '@sakiko/audio',
      '@sakiko/content-prism-fanfare',
      '@sakiko/ui',
    ],
  },
});

import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { handleSsrRequest } from '../../src/ssr/render-page.ts';

interface ViteManifestEntry {
  readonly file: string;
  readonly isEntry?: boolean;
}

function resolveProductionClientEntry(): string {
  const candidates = [
    resolve(process.cwd(), 'apps/web/dist/client/.vite/manifest.json'),
    resolve(process.cwd(), 'dist/client/.vite/manifest.json'),
  ];
  for (const manifestPath of candidates) {
    if (!existsSync(manifestPath)) continue;
    try {
      const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as Record<
        string,
        ViteManifestEntry
      >;
      const entry =
        manifest['src/client.ts'] ??
        manifest['index.html'] ??
        Object.values(manifest).find((v) => v.isEntry);
      if (entry?.file) {
        return `/${entry.file.replace(/^\//, '')}`;
      }
    } catch {
      // ignore malformed manifest
    }
  }
  return '/assets/client.js';
}

export default async function handler(request: Request): Promise<Response> {
  const clientEntryUrl = resolveProductionClientEntry();
  return handleSsrRequest(request, { clientEntryUrl });
}

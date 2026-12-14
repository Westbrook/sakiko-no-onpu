import { parse } from 'parse5';
import { describe, expect, it } from 'vitest';
import { createPracticeRepository, generateUuidV7 } from '../../src/repository.ts';
import {
  handleSsrRequest,
  renderPage,
  resolveLocaleFromRequest,
} from '../../src/ssr/render-page.ts';

interface AstAttr {
  readonly name: string;
  readonly value: string;
}

interface AstNode {
  readonly nodeName: string;
  readonly tagName?: string;
  readonly attrs?: readonly AstAttr[];
  readonly childNodes?: readonly AstNode[];
  readonly content?: AstNode;
  readonly value?: string;
}

function findElements(root: AstNode, tagName: string): AstNode[] {
  const results: AstNode[] = [];
  const walk = (node: AstNode): void => {
    if (node.tagName === tagName) {
      results.push(node);
    }
    if (node.childNodes) {
      for (const child of node.childNodes) walk(child);
    }
    if (node.content) {
      walk(node.content);
    }
  };
  walk(root);
  return results;
}

function getAttr(node: AstNode, name: string): string | undefined {
  return node.attrs?.find((a) => a.name === name)?.value;
}

function collectText(node: AstNode): string {
  let out = '';
  const walk = (n: AstNode): void => {
    if (n.nodeName === '#text' && n.value) {
      out += n.value;
    }
    if (n.childNodes) {
      for (const child of n.childNodes) walk(child);
    }
    if (n.content) {
      walk(n.content);
    }
  };
  walk(node);
  return out;
}

describe('@sakiko/web Lit SSR & Declarative Shadow DOM', () => {
  it('renders Japanese default page with <html lang="ja">, viewport/theme meta, and open DSD', async () => {
    const htmlDoc = await renderPage({ locale: 'ja' });
    const doc = parse(htmlDoc) as unknown as AstNode;

    const htmlEl = findElements(doc, 'html')[0];
    expect(htmlEl).toBeDefined();
    expect(htmlEl ? getAttr(htmlEl, 'lang') : undefined).toBe('ja');

    const metaEls = findElements(doc, 'meta');
    const viewportMeta = metaEls.find((m) => getAttr(m, 'name') === 'viewport');
    expect(viewportMeta).toBeDefined();
    expect(viewportMeta ? getAttr(viewportMeta, 'content') : '').toContain('viewport-fit=cover');

    const themeMeta = metaEls.find((m) => getAttr(m, 'name') === 'theme-color');
    expect(themeMeta).toBeDefined();

    const styleEls = findElements(doc, 'style');
    expect(styleEls.length).toBeGreaterThanOrEqual(2);

    const appShells = findElements(doc, 'onpu-app-shell');
    expect(appShells.length).toBe(1);

    const dsdTemplates = findElements(appShells[0] as AstNode, 'template').filter(
      (tpl) => getAttr(tpl, 'shadowrootmode') === 'open',
    );
    expect(dsdTemplates.length).toBeGreaterThan(0);

    const renderedText = collectText(appShells[0] as AstNode);
    expect(renderedText).toContain('咲子');
    expect(renderedText).toContain('れんしゅう');
    expect(renderedText).toContain('手拍子スタジオ');
  });

  it('renders English page with <html lang="en"> and localized DSD content', async () => {
    const htmlDoc = await renderPage({ locale: 'en' });
    const doc = parse(htmlDoc) as unknown as AstNode;

    const htmlEl = findElements(doc, 'html')[0];
    expect(htmlEl).toBeDefined();
    expect(htmlEl ? getAttr(htmlEl, 'lang') : undefined).toBe('en');

    const appShells = findElements(doc, 'onpu-app-shell');
    expect(appShells.length).toBe(1);

    const dsdTemplates = findElements(appShells[0] as AstNode, 'template').filter(
      (tpl) => getAttr(tpl, 'shadowrootmode') === 'open',
    );
    expect(dsdTemplates.length).toBeGreaterThan(0);

    const renderedText = collectText(appShells[0] as AstNode);
    expect(renderedText).toContain("Sakiko's Notes");
    expect(renderedText).toContain('Practice Stage');
    expect(renderedText).toContain('Rhythm Studio');
  });

  it('resolves locale from query string and cookie via handleSsrRequest', async () => {
    expect(resolveLocaleFromRequest(new Request('https://example.com/'))).toBe('ja');
    expect(resolveLocaleFromRequest(new Request('https://example.com/?lang=en'))).toBe('en');
    expect(
      resolveLocaleFromRequest(
        new Request('https://example.com/', {
          headers: { cookie: 'other=1; onpu_lang=en' },
        }),
      ),
    ).toBe('en');

    const response = await handleSsrRequest(new Request('https://example.com/?lang=en'));
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/html');
    const doc = parse(await response.text()) as unknown as AstNode;
    const htmlEl = findElements(doc, 'html')[0];
    expect(htmlEl ? getAttr(htmlEl, 'lang') : undefined).toBe('en');
  });

  it('persists UUIDv7 events and round-trips .onpu.json export/import', async () => {
    const repo = createPracticeRepository();
    const id = generateUuidV7();
    expect(id.length).toBe(36);

    await repo.savePreferences({ locale: 'en', concertPitchHz: 440 });
    await repo.appendEvent({
      id,
      learnerId: repo.learnerId,
      deviceId: repo.deviceId,
      occurredAt: new Date().toISOString(),
      schemaVersion: 1,
      type: 'PreferenceUpdated',
      locale: 'en',
      tuningReferenceHz: 440,
    });

    const exported = await repo.exportKeepsakeJson();
    const repo2 = createPracticeRepository();
    const restored = await repo2.importKeepsakeJson(exported);

    expect(restored.preferences.locale).toBe('en');
    expect(restored.preferences.concertPitchHz).toBe(440);
    expect(restored.events.some((ev) => ev.id === id)).toBe(true);
  });
});

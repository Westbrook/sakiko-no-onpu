import { parse } from 'parse5';
import { describe, expect, it } from 'vitest';
import { createPracticeRepository, generateUuidV7 } from '../../src/repository.ts';
import {
  handleSsrRequest,
  renderPage,
  resolveLocaleFromRequest,
  resolveRouteFromRequest,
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
  it('renders Japanese default page with <html lang="ja">, Zen Maru Gothic font links, viewport/theme meta, and open DSD', async () => {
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
    expect(themeMeta ? getAttr(themeMeta, 'content') : undefined).toBe('#F7F1FF');

    const appleCapableMeta = metaEls.find(
      (m) => getAttr(m, 'name') === 'apple-mobile-web-app-capable',
    );
    expect(appleCapableMeta).toBeDefined();
    expect(appleCapableMeta ? getAttr(appleCapableMeta, 'content') : undefined).toBe('yes');

    const appleStatusBarMeta = metaEls.find(
      (m) => getAttr(m, 'name') === 'apple-mobile-web-app-status-bar-style',
    );
    expect(appleStatusBarMeta).toBeDefined();
    expect(appleStatusBarMeta ? getAttr(appleStatusBarMeta, 'content') : undefined).toBe(
      'black-translucent',
    );

    const switches = findElements(doc, 'en-switch');
    expect(switches.some((el) => getAttr(el, 'data-testid') === 'setting-metronome-flash')).toBe(
      true,
    );

    const appleTitleMeta = metaEls.find((m) => getAttr(m, 'name') === 'apple-mobile-web-app-title');
    expect(appleTitleMeta).toBeDefined();
    expect(appleTitleMeta ? getAttr(appleTitleMeta, 'content') : undefined).toBe('咲子の音符');

    const mobileCapableMeta = metaEls.find((m) => getAttr(m, 'name') === 'mobile-web-app-capable');
    expect(mobileCapableMeta).toBeDefined();
    expect(mobileCapableMeta ? getAttr(mobileCapableMeta, 'content') : undefined).toBe('yes');

    const appNameMeta = metaEls.find((m) => getAttr(m, 'name') === 'application-name');
    expect(appNameMeta).toBeDefined();
    expect(appNameMeta ? getAttr(appNameMeta, 'content') : undefined).toBe('咲子の音符');

    const linkEls = findElements(doc, 'link');
    const faviconIcoLink = linkEls.find(
      (el) => getAttr(el, 'rel') === 'icon' && getAttr(el, 'href') === '/favicon.ico',
    );
    expect(faviconIcoLink).toBeDefined();
    expect(faviconIcoLink ? getAttr(faviconIcoLink, 'sizes') : undefined).toBe('32x32');

    const faviconSvgLink = linkEls.find(
      (el) => getAttr(el, 'rel') === 'icon' && getAttr(el, 'href') === '/favicon.svg',
    );
    expect(faviconSvgLink).toBeDefined();
    expect(faviconSvgLink ? getAttr(faviconSvgLink, 'type') : undefined).toBe('image/svg+xml');

    const appleTouchIconLink = linkEls.find((el) => getAttr(el, 'rel') === 'apple-touch-icon');
    expect(appleTouchIconLink).toBeDefined();
    expect(appleTouchIconLink ? getAttr(appleTouchIconLink, 'sizes') : undefined).toBe('180x180');
    expect(appleTouchIconLink ? getAttr(appleTouchIconLink, 'href') : undefined).toBe(
      '/icons/apple-touch-icon.png',
    );

    const manifestLink = linkEls.find((el) => getAttr(el, 'rel') === 'manifest');
    expect(manifestLink).toBeDefined();
    expect(manifestLink ? getAttr(manifestLink, 'href') : undefined).toBe('/manifest.json');

    expect(linkEls.some((el) => (getAttr(el, 'href') ?? '').includes('fonts.googleapis.com'))).toBe(
      false,
    );
    expect(linkEls.some((el) => (getAttr(el, 'href') ?? '').includes('fonts.gstatic.com'))).toBe(
      false,
    );

    const styleEls = findElements(doc, 'style');
    expect(styleEls.length).toBeGreaterThanOrEqual(2);
    expect(styleEls.some((el) => collectText(el).includes('Zen Maru Gothic Fallback'))).toBe(true);

    const appShells = findElements(doc, 'onpu-app-shell');
    expect(appShells.length).toBe(1);

    const dsdTemplates = findElements(appShells[0] as AstNode, 'template').filter(
      (tpl) => getAttr(tpl, 'shadowrootmode') === 'open',
    );
    expect(dsdTemplates.length).toBeGreaterThan(0);

    // New Precure game components are rendered with open DSD on initial SSR load
    expect(findElements(appShells[0] as AstNode, 'onpu-quest-map').length).toBe(1);
    const mascotCoaches = findElements(appShells[0] as AstNode, 'onpu-mascot-coach');
    expect(mascotCoaches.length).toBeGreaterThanOrEqual(1);
    expect(mascotCoaches.some((el) => getAttr(el, 'floating') !== undefined)).toBe(true);

    const mapDocks = findElements(appShells[0] as AstNode, 'div').filter(
      (el) => getAttr(el, 'data-testid') === 'map-dock',
    );
    expect(mapDocks.length).toBe(1);
    const playButtons = findElements(mapDocks[0] as AstNode, 'onpu-jewel-button').filter(
      (el) => getAttr(el, 'data-testid') === 'map-play-cta',
    );
    expect(playButtons.length).toBe(1);

    const renderedText = collectText(appShells[0] as AstNode);
    expect(renderedText).toContain('咲子');
    expect(renderedText).toContain('ぼうけんマップ');
    expect(renderedText).toContain('れんしゅう');
    expect(renderedText).toContain('アルバム');
    expect(renderedText).toContain('見習いフェアリー');

    // Clickable Stars & Rank HUD pills
    const nativeButtons = findElements(appShells[0] as AstNode, 'button');
    const nativeBtnIds = nativeButtons.map((el) => getAttr(el, 'data-testid'));
    expect(nativeBtnIds).toContain('hud-stars');
    expect(nativeBtnIds).toContain('hud-rank');
    const jewelBtns = findElements(appShells[0] as AstNode, 'onpu-jewel-button').map((el) =>
      getAttr(el, 'data-testid'),
    );
    expect(jewelBtns.some((id) => (id ?? '').startsWith('album-world-launch-'))).toBe(true);

    // Zero-shift locale-toggle uses empty visual label + aria-label
    const segmentedControls = findElements(appShells[0] as AstNode, 'en-segmented-control');
    const localeToggle = segmentedControls.find(
      (el) => getAttr(el, 'data-testid') === 'locale-toggle',
    );
    expect(localeToggle).toBeDefined();
    expect(localeToggle ? getAttr(localeToggle, 'label') : undefined).toBe('');
    expect(localeToggle ? getAttr(localeToggle, 'aria-label') : undefined).toBe('言語切替');

    // Japanese locale includes the Furigana toggle (now an en-switch inside Settings)
    const settingSwitches = findElements(appShells[0] as AstNode, 'en-switch');
    const switchIds = settingSwitches.map((el) => getAttr(el, 'data-testid'));
    expect(switchIds).toContain('furigana-toggle');

    // Settings dialog & Prism Album deep-link buttons
    expect(switchIds).toContain('setting-fingerings');
    expect(switchIds).toContain('setting-counting');
    expect(switchIds).toContain('setting-playhead');
    expect(switchIds).toContain('setting-metronome');
    const enButtons = findElements(appShells[0] as AstNode, 'en-button');
    const enButtonIds = enButtons.map((el) => getAttr(el, 'data-testid'));
    expect(enButtonIds).toContain('restore-pipon-tips');
    expect(enButtonIds).toContain('album-practice-rhythm');
    expect(enButtonIds).toContain('album-practice-trumpet');
    const rowIds = findElements(appShells[0] as AstNode, 'onpu-row').map((el) =>
      getAttr(el, 'data-testid'),
    );
    expect(rowIds).toContain('album-review-launch');
  });

  it('renders English page with <html lang="en">, localized DSD content, and omits Furigana toggle', async () => {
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

    // English locale MUST omit the Furigana toggle
    const enToggleButtons = findElements(appShells[0] as AstNode, 'en-toggle-button');
    expect(enToggleButtons.some((el) => getAttr(el, 'data-testid') === 'furigana-toggle')).toBe(
      false,
    );

    const renderedText = collectText(appShells[0] as AstNode);
    expect(renderedText).toContain("Sakiko's Notes");
    expect(renderedText).toContain('Quest Map');
    expect(renderedText).toContain('Clap Dojo');
    expect(renderedText).toContain('Prism Album');
    expect(renderedText).toContain('Apprentice Fairy');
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

  it('resolves /admin route and renders <onpu-admin-page> + <onpu-admin-review> with DSD in ja and en', async () => {
    expect(resolveRouteFromRequest(new Request('https://example.com/'))).toBe('app');
    expect(resolveRouteFromRequest(new Request('https://example.com/admin'))).toBe('admin');
    expect(resolveRouteFromRequest(new Request('https://example.com/admin/?lang=en'))).toBe(
      'admin',
    );

    const response = await handleSsrRequest(new Request('https://example.com/admin?lang=en'));
    expect(response.status).toBe(200);
    const doc = parse(await response.text()) as unknown as AstNode;
    const adminPages = findElements(doc, 'onpu-admin-page');
    expect(adminPages).toHaveLength(1);
    const adminReviews = findElements(doc, 'onpu-admin-review');
    expect(adminReviews).toHaveLength(1);

    const reviewText = collectText(adminReviews[0] as AstNode);
    expect(reviewText).toContain('Curriculum Content, Quality & Difficulty Review');
    expect(reviewText).toContain('Sparkling Prism March');
    expect(reviewText).toContain('Duet with Pipon');
    expect(reviewText).toContain('Starlight Ribbon Waltz');
  });

  it('persists UUIDv7 events and round-trips .onpu.json v2 stars, XP, streak, and settings', async () => {
    const repo = createPracticeRepository();
    const id = generateUuidV7();
    expect(id.length).toBe(36);

    await repo.savePreferences({
      locale: 'en',
      instrument: 'harp',
      concertPitchHz: 440,
      sfxEnabled: false,
      showPlayhead: false,
      metronomeEnabled: false,
      dismissedTipIds: ['map-spotlight', 'clap-dojo'],
    });
    await repo.saveProgression({
      stageStars: { 'prism-fanfare:1:rhythm': 3, 'prism-fanfare:1:trumpet': 2 },
      etudeStars: { 'etude-1-steady-quarter': 3 },
      prismXp: 145,
      dailyXp: 40,
      streakDays: 5,
      lastPracticeDate: '2026-12-14',
    });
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

    expect(restored.schemaVersion).toBe(2);
    expect(restored.preferences.locale).toBe('en');
    expect(restored.preferences.instrument).toBe('harp');
    expect(restored.preferences.concertPitchHz).toBe(440);
    expect(restored.preferences.sfxEnabled).toBe(false);
    expect(restored.preferences.showPlayhead).toBe(false);
    expect(restored.preferences.metronomeEnabled).toBe(false);
    expect(restored.preferences.dismissedTipIds).toEqual(['map-spotlight', 'clap-dojo']);
    expect(restored.stageStars).toEqual({
      'prism-fanfare:1:rhythm': 3,
      'prism-fanfare:1:trumpet': 2,
    });
    expect(restored.etudeStars).toEqual({ 'etude-1-steady-quarter': 3 });
    expect(restored.prismXp).toBe(145);
    expect(restored.dailyXp).toBe(40);
    expect(restored.streakDays).toBe(5);
    expect(restored.lastPracticeDate).toBe('2026-12-14');
    expect(restored.events.some((ev) => ev.id === id)).toBe(true);
  });

  it('imports legacy v1 .onpu.json snapshots without progression fields cleanly', async () => {
    const repo = createPracticeRepository();
    const legacyV1 = JSON.stringify({
      schemaVersion: 1,
      exportedAt: '2026-10-01T00:00:00.000Z',
      learnerId: 'learner-legacy',
      deviceId: 'device-legacy',
      preferences: { locale: 'ja', concertPitchHz: 442 },
      fsrsCards: [],
      stageProgress: [{ songId: 'prism-fanfare', completed: [1], rhythm: [1], trumpet: [] }],
      keepsakes: [],
      events: [],
    });

    const restored = await repo.importKeepsakeJson(legacyV1);
    expect(restored.schemaVersion).toBe(2);
    expect(restored.preferences.locale).toBe('ja');
    expect(restored.preferences.instrument).toBeUndefined();
    expect(restored.stageProgress).toHaveLength(1);
    expect(restored.stageStars).toEqual({});
    expect(restored.etudeStars).toEqual({});
    expect(restored.prismXp).toBe(0);
    expect(restored.dailyXp).toBe(0);
    expect(restored.streakDays).toBe(0);
    expect(restored.lastPracticeDate).toBeNull();
  });

  it('derives complete ja and en rhythm syllables for every notated timeline event across all bars', async () => {
    await import('@en-reve/ssr/install.js');
    const [{ deriveRhythmSyllablesForExercise }, { PRISM_FANFARE_PACK }, { buildScoreTimeline }] =
      await Promise.all([
        import('../../src/app-shell.ts'),
        import('@sakiko/content-prism-fanfare'),
        import('@sakiko/pedagogy'),
      ]);

    const firstStageRhythm = PRISM_FANFARE_PACK.throughLines[0]?.stages[0]?.rhythmExercise;
    expect(firstStageRhythm).toBeDefined();
    if (!firstStageRhythm) return;

    const timeline = buildScoreTimeline(firstStageRhythm.scoreHtml, {
      tempoBpm: firstStageRhythm.tempoBpm,
      transposeSemitones: firstStageRhythm.transposeSemitones,
    });
    const jaSyllables = deriveRhythmSyllablesForExercise(firstStageRhythm, 'ja');
    const enSyllables = deriveRhythmSyllablesForExercise(firstStageRhythm, 'en');

    expect(jaSyllables.length).toBe(timeline.length);
    expect(enSyllables.length).toBe(timeline.length);
    expect(jaSyllables.every((s) => s.length > 0)).toBe(true);
    expect(enSyllables.every((s) => s.length > 0)).toBe(true);
    expect(jaSyllables).toContain('タン');
    expect(jaSyllables).toContain('ウン');
    expect(enSyllables).toContain('1');
    expect(enSyllables).toContain('shh');
  });
});

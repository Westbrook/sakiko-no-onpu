import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

interface ConsoleCollector {
  pageErrors: string[];
  consoleErrors: string[];
}

function attachErrorCollectors(page: Page): ConsoleCollector {
  const collector: ConsoleCollector = {
    pageErrors: [],
    consoleErrors: [],
  };

  page.on('pageerror', (err) => {
    collector.pageErrors.push(err.message);
  });

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      collector.consoleErrors.push(msg.text());
    }
  });

  return collector;
}

async function waitForHydratedScore(
  page: Page,
  scoreStageTestId: 'map-score-preview' | 'score-stage' = 'map-score-preview',
): Promise<void> {
  await page.waitForFunction((testId) => {
    const shell = document.querySelector('onpu-app-shell');
    if (!shell?.shadowRoot) return false;
    if (!customElements.get('onpu-app-shell')) return false;
    if (!customElements.get('music-staff')) return false;
    const stage = shell.shadowRoot.querySelector(`onpu-score-stage[data-testid="${testId}"]`);
    if (!stage?.shadowRoot) return false;
    const staff = stage.shadowRoot.querySelector('music-staff');
    if (!staff?.shadowRoot) return false;
    const svg = staff.shadowRoot.querySelector('svg.notation-svg');
    return svg !== null && svg.getBoundingClientRect().width > 0;
  }, scoreStageTestId);
}

async function readScoreStaffInfo(
  page: Page,
  scoreStageTestId: 'map-score-preview' | 'score-stage',
): Promise<{
  shellDefined: boolean;
  staffDefined: boolean;
  hasSvg: boolean;
  svgWidth: number;
  svgHeight: number;
  staffNotation: string;
}> {
  return page.evaluate((testId) => {
    const shell = document.querySelector('onpu-app-shell');
    const stage = shell?.shadowRoot?.querySelector(`onpu-score-stage[data-testid="${testId}"]`);
    const staff = stage?.shadowRoot?.querySelector('music-staff');
    const svg = staff?.shadowRoot?.querySelector('svg.notation-svg');
    const rect = svg?.getBoundingClientRect();
    return {
      shellDefined: Boolean(customElements.get('onpu-app-shell')),
      staffDefined: Boolean(customElements.get('music-staff')),
      hasSvg: Boolean(svg),
      svgWidth: rect?.width ?? 0,
      svgHeight: rect?.height ?? 0,
      staffNotation: staff?.getAttribute('notation') ?? 'treble',
    };
  }, scoreStageTestId);
}

async function countVisibleRubyRt(page: Page): Promise<number> {
  return page.evaluate(() => {
    const shell = document.querySelector('onpu-app-shell');
    if (!shell?.shadowRoot) return 0;
    const walk = (root: ParentNode | ShadowRoot): number => {
      let total = 0;
      for (const el of root.querySelectorAll('*')) {
        if (el.tagName.toLowerCase() === 'rt') {
          total += 1;
        }
        if (el.shadowRoot) {
          total += walk(el.shadowRoot);
        }
      }
      return total;
    };
    return walk(shell.shadowRoot);
  });
}

async function expectTranscriptHidden(
  page: Page,
  scoreStageTestId: 'map-score-preview' | 'score-stage',
): Promise<void> {
  const transcript = page.locator(
    `onpu-score-stage[data-testid="${scoreStageTestId}"] music-staff details.transcript`,
  );
  if ((await transcript.count()) > 0) {
    await expect(transcript.first()).not.toBeVisible();
  }
}

async function expectNoDialogHorizontalOverflow(page: Page, label: string): Promise<void> {
  const metrics = await page.evaluate(() => {
    const shell = document.querySelector('onpu-app-shell');
    const dialogHost = shell?.shadowRoot?.querySelector('en-dialog[data-testid="settings-dialog"]');
    const body = dialogHost?.querySelector('.settings-body') as HTMLElement | null;
    const nativeDialog = dialogHost?.shadowRoot?.querySelector('dialog') as HTMLElement | null;
    return {
      bodyScrollWidth: body?.scrollWidth ?? 0,
      bodyClientWidth: body?.clientWidth ?? 0,
      dialogScrollWidth: nativeDialog?.scrollWidth ?? 0,
      dialogClientWidth: nativeDialog?.clientWidth ?? 0,
    };
  });

  expect(metrics.bodyClientWidth, `${label}: .settings-body clientWidth`).toBeGreaterThan(0);
  expect(
    metrics.bodyScrollWidth,
    `${label}: .settings-body overflowed horizontally (${metrics.bodyScrollWidth} > ${metrics.bodyClientWidth})`,
  ).toBeLessThanOrEqual(metrics.bodyClientWidth + 2);

  if (metrics.dialogClientWidth > 0) {
    expect(
      metrics.dialogScrollWidth,
      `${label}: <dialog> overflowed horizontally (${metrics.dialogScrollWidth} > ${metrics.dialogClientWidth})`,
    ).toBeLessThanOrEqual(metrics.dialogClientWidth + 2);
  }
}

async function expectNoBlockingAxeViolations(page: Page, contextLabel: string): Promise<void> {
  const results = await new AxeBuilder({ page }).analyze();
  const blocking = results.violations.filter(
    (v) => v.impact === 'critical' || v.impact === 'serious',
  );

  expect(
    blocking,
    `Axe violations on ${contextLabel}: ${JSON.stringify(
      blocking.map((v) => ({
        id: v.id,
        impact: v.impact,
        help: v.help,
        nodes: v.nodes.map((n) => ({ target: n.target, summary: n.failureSummary })),
      })),
      null,
      2,
    )}`,
  ).toEqual([]);
}

test.describe('Sakiko no Onpu — E2E & Accessibility', () => {
  test('hydrates Lit SSR + DSD Quest Map in ja (/) and en (/?lang=en) with stage locking, no English furigana toggle, and hidden score transcript', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);

    await page.goto('/');
    await waitForHydratedScore(page, 'map-score-preview');

    await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
    await expect(page.locator('[data-testid="furigana-toggle"]')).toBeVisible();

    // Adventure HUD pills are visible with initial stats
    const hud = page.locator('[data-testid="adventure-hud"]');
    await expect(hud).toBeVisible();
    await expect(page.locator('[data-testid="hud-streak"]')).toContainText('0日');
    await expect(page.locator('[data-testid="hud-stars"]')).toContainText('0 /');
    await expect(page.locator('[data-testid="hud-daily-xp"]')).toContainText('0 / 50 XP');
    await expect(page.locator('[data-testid="hud-rank"]')).toBeVisible();

    // Quest Map renders 3 Episode world cards & 5 stage nodes with Stages 2-5 locked
    const questMap = page.locator('[data-testid="quest-map"]');
    await expect(questMap).toBeVisible();
    const worldCards = questMap.locator('button.world-card');
    await expect(worldCards).toHaveCount(3);
    await expect(worldCards.first()).toHaveAttribute('aria-pressed', 'true');
    const stageNodes = questMap.locator('button.node-btn');
    await expect(stageNodes).toHaveCount(5);

    await expect(stageNodes.nth(0)).toBeEnabled();
    for (let idx = 1; idx < 5; idx += 1) {
      await expect(stageNodes.nth(idx)).toBeDisabled();
      await expect(stageNodes.nth(idx)).toHaveAttribute('aria-disabled', 'true');
    }

    // Attempting to click a locked Stage 2 node does NOT skip ahead into Game Arena
    await stageNodes.nth(1).click({ force: true });
    await expect(page.locator('[data-testid="practice-view"]')).toHaveCount(0);
    await expect(questMap).toBeVisible();

    // Stage Spotlight live <onpu-score-stage data-testid="map-score-preview"> engraves music-notes SVG with hidden transcript
    const jaScore = await readScoreStaffInfo(page, 'map-score-preview');
    expect(jaScore.shellDefined).toBe(true);
    expect(jaScore.staffDefined).toBe(true);
    expect(jaScore.hasSvg).toBe(true);
    expect(jaScore.svgWidth).toBeGreaterThan(50);
    expect(jaScore.svgHeight).toBeGreaterThan(20);
    await expectTranscriptHidden(page, 'map-score-preview');

    // Switch Episode card on Quest Map and confirm selection updates cleanly
    await worldCards.nth(1).click();
    await expect(worldCards.nth(1)).toHaveAttribute('aria-pressed', 'true');
    await waitForHydratedScore(page, 'map-score-preview');

    // English SSR + DSD landing: no Furigana toggle, World 2 "Duet with Pipon", locked Stages 2-5
    await page.goto('/?lang=en');
    await waitForHydratedScore(page, 'map-score-preview');

    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('h1.brand-title')).toContainText("Sakiko's Notes");
    await expect(page.locator('[data-testid="furigana-toggle"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="hud-streak"]')).toContainText('0d');
    await expect(page.locator('[data-testid="map-play-cta"]')).toContainText('PLAY THIS STAGE!');
    await expect(page.locator('[data-testid="quest-map"] button.world-card')).toHaveCount(3);
    await expect(page.locator('[data-testid="quest-map"] button.world-card').nth(1)).toContainText(
      'Duet with Pipon',
    );
    const enStageNodes = page.locator('[data-testid="quest-map"] button.node-btn');
    await expect(enStageNodes).toHaveCount(5);
    await expect(enStageNodes.nth(0)).toBeEnabled();
    for (let idx = 1; idx < 5; idx += 1) {
      await expect(enStageNodes.nth(idx)).toBeDisabled();
      await expect(enStageNodes.nth(idx)).toHaveAttribute('aria-disabled', 'true');
    }

    const enScore = await readScoreStaffInfo(page, 'map-score-preview');
    expect(enScore.hasSvg).toBe(true);
    expect(enScore.svgWidth).toBeGreaterThan(50);
    await expectTranscriptHidden(page, 'map-score-preview');

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('toggles bilingual locale (日本語 ↔ EN) and hides furigana toggle in English while toggling <ruby><rt> in Japanese', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    await page.goto('/');
    await waitForHydratedScore(page, 'map-score-preview');

    await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
    await expect(page.locator('[data-testid="furigana-toggle"]')).toBeVisible();

    // Verify furigana <rt> elements are rendered in Japanese default mode
    const initialRtCount = await countVisibleRubyRt(page);
    expect(initialRtCount).toBeGreaterThan(0);

    // Toggle furigana OFF
    await page.locator('[data-testid="furigana-toggle"]').click();
    await expect.poll(async () => countVisibleRubyRt(page)).toBe(0);

    // Toggle furigana back ON
    await page.locator('[data-testid="furigana-toggle"]').click();
    await expect.poll(async () => countVisibleRubyRt(page)).toBeGreaterThan(0);

    // Switch locale to EN -> furigana toggle disappears completely
    await page.locator('[data-testid="locale-toggle"] en-segmented-item[value="en"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('[data-testid="furigana-toggle"]')).toHaveCount(0);
    await expect(page.locator('h1.brand-title')).toContainText("Sakiko's Notes");
    await expect(page.locator('[data-testid="settings-button"]')).toContainText('Settings');
    await expect(page.locator('[data-testid="map-play-cta"]')).toContainText('PLAY THIS STAGE!');

    // Switch locale back to JA -> furigana toggle reappears
    await page.locator('[data-testid="locale-toggle"] en-segmented-item[value="ja"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
    await expect(page.locator('[data-testid="furigana-toggle"]')).toBeVisible();
    await expect(page.locator('[data-testid="settings-button"]')).toContainText('せってい');
    await expect(page.locator('[data-testid="map-play-cta"]')).toContainText(
      'このステージにちょうせん！',
    );

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('enters Focused Game Arena (no Hub tabs), verifies zero-shift Listen ↔ Pause button, scores Clap & Read -> Victory Curtain -> HUD XP/Streak, and returns cleanly to Quest Map', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    await page.goto('/');
    await waitForHydratedScore(page, 'map-score-preview');

    await expect(page.locator('[data-testid="main-tabs"]')).toBeVisible();
    await expect(page.locator('[data-testid="hud-daily-xp"]')).toContainText('0 / 50 XP');
    await expect(page.locator('[data-testid="hud-streak"]')).toContainText('0日');

    // Launch Focused Game Arena via Stage Spotlight CTA
    await page.locator('[data-testid="map-play-cta"]').click();
    await expect(page.locator('[data-testid="practice-view"]')).toBeVisible();
    await expect(page.locator('[data-testid="main-tabs"]')).toHaveCount(0);
    await waitForHydratedScore(page, 'score-stage');

    const staffInfo = await readScoreStaffInfo(page, 'score-stage');
    expect(staffInfo.hasSvg).toBe(true);
    expect(staffInfo.svgWidth).toBeGreaterThan(50);
    await expectTranscriptHidden(page, 'score-stage');

    // Core Game Arena controls are cleanly visible
    const listenButton = page.locator('[data-testid="listen-button"]');
    const recordButton = page.locator('[data-testid="record-button"]');
    const rhythmPad = page.locator('[data-testid="rhythm-pad"]');
    const backToMapBtn = page.locator('[data-testid="back-to-map-button"]');
    await expect(listenButton).toBeVisible();
    await expect(recordButton).toBeVisible();
    await expect(rhythmPad).toBeVisible();
    await expect(backToMapBtn).toBeVisible();
    await expect(page.locator('[data-testid="beat-energy-bar"]')).toBeVisible();
    await expect(page.locator('[data-testid="combo-badge"]')).toBeVisible();

    // Listen <-> Pause <-> Resume zero-layout-shift check (width delta <= 2px)
    const listenLabel = listenButton.locator('.label-sizer > span:not(.sizer-ghost)');
    await expect(listenButton).toHaveAttribute('data-state', 'idle');
    const idleBox = await listenButton.boundingBox();
    expect(idleBox).not.toBeNull();

    await listenButton.click();
    await expect(listenButton).toHaveAttribute('data-state', 'listening');
    await expect(listenLabel).toHaveText('一時停止');
    const listeningBox = await listenButton.boundingBox();
    expect(listeningBox).not.toBeNull();
    expect(Math.abs((listeningBox?.width ?? 0) - (idleBox?.width ?? 0))).toBeLessThanOrEqual(2);

    await listenButton.click();
    await expect(listenButton).toHaveAttribute('data-state', 'paused');
    await expect(listenLabel).toHaveText('つづける');
    const pausedBox = await listenButton.boundingBox();
    expect(pausedBox).not.toBeNull();
    expect(Math.abs((pausedBox?.width ?? 0) - (idleBox?.width ?? 0))).toBeLessThanOrEqual(2);

    await page.locator('[data-testid="stop-button"]').click();
    await expect(listenButton).toHaveAttribute('data-state', 'idle');

    // Start live take and tap Rhythm Pad via pointer & Spacebar
    await recordButton.click();
    const finishBtn = page.locator('[data-testid="finish-score-button"]');
    await expect(finishBtn).toBeVisible();

    const padButton = rhythmPad.locator('button.pad-shell');
    await expect(padButton).toBeVisible();
    await padButton.click();
    await page.waitForTimeout(120);
    await padButton.focus();
    await page.keyboard.down('Space');
    await page.waitForTimeout(80);
    await page.keyboard.up('Space');
    await page.waitForTimeout(120);
    await padButton.click();

    // Finish & score take
    await finishBtn.click();

    // Verify Victory Curtain appears with stars, XP, accuracy, combo, mascot & coaching
    const victoryCurtain = page.locator('[data-testid="post-take-feedback"]');
    await expect(victoryCurtain).toBeVisible();
    await expect(victoryCurtain.locator('.star-burst-row')).toBeVisible();
    await expect(victoryCurtain.locator('.star-slot')).toHaveCount(3);
    await expect(victoryCurtain.locator('.metric-xp')).toContainText('XP');
    await expect(victoryCurtain.locator('.metric-accuracy')).toContainText('%');
    await expect(victoryCurtain.locator('.metric-combo')).toContainText('COMBO');
    await expect(victoryCurtain.locator('onpu-mascot-coach')).toBeVisible();
    await expect(victoryCurtain.locator('.coaching-card')).toBeVisible();
    await expect(victoryCurtain.locator('[data-testid="victory-replay-button"]')).toBeVisible();
    await expect(victoryCurtain.locator('[data-testid="pin-keepsake-button"]')).toBeVisible();

    // Return cleanly to Quest Map and confirm Hub tabs + updated Adventure HUD XP & Streak
    await backToMapBtn.click();
    await expect(page.locator('[data-testid="quest-map"]')).toBeVisible();
    await expect(page.locator('[data-testid="main-tabs"]')).toBeVisible();
    await expect(page.locator('[data-testid="hud-daily-xp"]')).not.toContainText('0 / 50 XP');
    await expect(page.locator('[data-testid="hud-streak"]')).toContainText('1日');

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('launches Stage 1 from Quest Map node into Silent Valve mode with 5-line treble staff, silent-mode-hint, and 1/2 piston input', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    await page.goto('/?lang=en');
    await waitForHydratedScore(page, 'map-score-preview');

    // Select World 2 ("Duet with Pipon") and launch Stage 1 directly via Quest Map stage node
    const questMap = page.locator('[data-testid="quest-map"]');
    await questMap.locator('button.world-card').nth(1).click();
    await expect(questMap.locator('button.world-card').nth(1)).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await questMap.locator('button.node-btn').first().click();

    await expect(page.locator('[data-testid="practice-view"]')).toBeVisible();
    await expect(page.locator('[data-testid="main-tabs"]')).toHaveCount(0);
    await waitForHydratedScore(page, 'score-stage');

    // Switch modality to Silent Valve (5-line treble staff + silent-mode-hint + trumpet valve pad)
    const modalitySwitch = page.locator('[data-testid="modality-switch"]');
    await modalitySwitch.scrollIntoViewIfNeeded();
    await modalitySwitch.locator('en-segmented-item[value="silent-valve"]').click();
    await waitForHydratedScore(page, 'score-stage');

    const staffInfo = await readScoreStaffInfo(page, 'score-stage');
    expect(staffInfo.staffNotation).toBe('treble');
    expect(staffInfo.hasSvg).toBe(true);
    await expectTranscriptHidden(page, 'score-stage');
    await expect(page.locator('[data-testid="silent-mode-hint"]')).toBeVisible();

    // Verify Silent Valve keyboard ('1') and pointer (valve 2) interaction
    const valves = page.locator('[data-testid="trumpet-valves"]');
    await expect(valves).toBeVisible();

    const piston1 = valves.locator('button.piston-btn').nth(0);
    const piston2 = valves.locator('button.piston-btn').nth(1);
    const comboBadge = valves.locator('.combo-badge');

    await piston1.focus();
    await page.keyboard.down('1');
    await expect(piston1).toHaveAttribute('aria-pressed', 'true');
    await expect(comboBadge).toContainText('1');
    await page.keyboard.up('1');
    await expect(piston1).toHaveAttribute('aria-pressed', 'false');

    await piston2.dispatchEvent('pointerdown', { pointerId: 1, bubbles: true });
    await expect(piston2).toHaveAttribute('aria-pressed', 'true');
    await expect(comboBadge).toContainText('2');
    await piston2.dispatchEvent('pointerup', { pointerId: 1, bubbles: true });
    await expect(piston2).toHaveAttribute('aria-pressed', 'false');

    // Return cleanly to Quest Map
    await page.locator('[data-testid="back-to-map-button"]').click();
    await expect(page.locator('[data-testid="quest-map"]')).toBeVisible();
    await expect(page.locator('[data-testid="main-tabs"]')).toBeVisible();

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('dismisses Pipon tips via × button and restores them from Settings dialog', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    await page.goto('/?lang=en');
    await waitForHydratedScore(page, 'map-score-preview');

    const spotlightCoach = page.locator('onpu-mascot-coach[tip-id="map-spotlight"]');
    await expect(spotlightCoach).toBeVisible();

    // Click the × dismiss button inside <onpu-mascot-coach dismissable tip-id="map-spotlight">
    await spotlightCoach.locator('button.dismiss-btn').click();
    await expect(spotlightCoach).toHaveCount(0);

    // Open Settings dialog, click Restore Pipon Tips, close Settings -> Pipon reappears
    await page.locator('[data-testid="settings-button"]').click();
    const dialog = page.locator('[data-testid="settings-dialog"]');
    await expect(dialog).toHaveAttribute('open', '');
    await dialog.locator('[data-testid="restore-pipon-tips"]').click();
    await expect(dialog).toHaveAttribute('open', '');

    await dialog.locator('en-button[variant="primary"]', { hasText: 'Close' }).click();
    await expect(dialog.locator('dialog')).not.toBeVisible();
    await expect(spotlightCoach).toBeVisible();

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('renders Clap Dojo 6 spiral notebooks (launching Focused Arena with 1-line rhythm staff) and Prism Album fluency meters, 3 brooches, World 2 Duet with Pipon, and .onpu.json controls', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    await page.goto('/?lang=en');
    await waitForHydratedScore(page, 'map-score-preview');

    // Open Clap Dojo
    await page.locator('#tab-rhythm-studio').click();
    const dojoView = page.locator('[data-testid="rhythm-studio-view"]');
    await expect(dojoView).toBeVisible();

    const notebooks = dojoView.locator('article.notebook-card');
    await expect(notebooks).toHaveCount(6);
    await expect(dojoView.locator('[data-testid="sparkle-reviews"]')).toBeVisible();

    // Launch first etude notebook -> enters Focused Arena with 1-line <music-staff notation="rhythm">
    await notebooks.first().locator('[data-testid="etude-launch-button"]').click();
    await expect(page.locator('[data-testid="practice-view"]')).toBeVisible();
    await expect(page.locator('[data-testid="main-tabs"]')).toHaveCount(0);
    await waitForHydratedScore(page, 'score-stage');

    const rhythmStaff = await readScoreStaffInfo(page, 'score-stage');
    expect(rhythmStaff.staffNotation).toBe('rhythm');
    expect(rhythmStaff.hasSvg).toBe(true);
    expect(rhythmStaff.svgWidth).toBeGreaterThan(50);
    await expectTranscriptHidden(page, 'score-stage');

    // Return to Hub and open Prism Album
    await page.locator('[data-testid="back-to-map-button"]').click();
    await expect(page.locator('[data-testid="main-tabs"]')).toBeVisible();
    await page.locator('#tab-album').click();
    const albumView = page.locator('[data-testid="album-view"]');
    await expect(albumView).toBeVisible();

    // Rank trophy hero & World 2 "Duet with Pipon"
    const trophyHero = albumView.locator('section.trophy-hero');
    await expect(trophyHero).toBeVisible();
    await expect(trophyHero).toContainText('PRISM RANK');
    await expect(albumView).toContainText('Duet with Pipon');

    // Dual-Pillar Fluency meters
    const progressBars = albumView.locator('en-progress-bar');
    await expect(progressBars).toHaveCount(2);
    await expect(progressBars.nth(0)).toBeVisible();
    await expect(progressBars.nth(1)).toBeVisible();

    // 3 evolving <onpu-prism-emblem> brooches
    const brooches = albumView.locator('.emblem-gallery onpu-prism-emblem');
    await expect(brooches).toHaveCount(3);
    await expect(brooches.nth(0)).toBeVisible();
    await expect(brooches.nth(1)).toBeVisible();
    await expect(brooches.nth(2)).toBeVisible();

    // .onpu.json export & import controls
    await expect(albumView.locator('en-button', { hasText: 'Export .onpu.json' })).toBeVisible();
    await expect(albumView.locator('en-button', { hasText: 'Import .onpu.json' })).toBeVisible();

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('opens Settings dialog with zero horizontal overflow and keeps it open while clicking every notation, playback, and tuning control', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    await page.goto('/?lang=en');
    await waitForHydratedScore(page, 'map-score-preview');

    await page.locator('[data-testid="settings-button"]').click();
    const dialog = page.locator('[data-testid="settings-dialog"]');
    const nativeDialog = dialog.locator('dialog');
    await expect(dialog).toHaveAttribute('open', '');
    await expect(nativeDialog).toBeVisible();

    // Verify zero horizontal scrolling inside the Settings dialog
    await expectNoDialogHorizontalOverflow(page, 'Settings Dialog (EN)');

    // Click every notation, playback, and restore control without closing the dialog
    for (const testId of [
      'setting-fingerings',
      'setting-counting',
      'setting-playhead',
      'setting-metronome',
      'sfx-toggle',
    ]) {
      const control = dialog.locator(`[data-testid="${testId}"]`);
      await control.scrollIntoViewIfNeeded();
      await expect(control).toBeVisible();
      await control.click();
      await expect(dialog).toHaveAttribute('open', '');
      await expect(nativeDialog).toBeVisible();
      // Toggle back to restore initial state
      await control.click();
      await expect(dialog).toHaveAttribute('open', '');
      await expect(nativeDialog).toBeVisible();
    }

    const restoreBtn = dialog.locator('[data-testid="restore-pipon-tips"]');
    await restoreBtn.scrollIntoViewIfNeeded();
    await expect(restoreBtn).toBeVisible();
    await restoreBtn.click();
    await expect(dialog).toHaveAttribute('open', '');
    await expect(nativeDialog).toBeVisible();

    // Toggle 440 Hz and back to 442 Hz without closing dialog
    const hz440 = dialog.locator('en-segmented-item[value="440"]');
    const hz442 = dialog.locator('en-segmented-item[value="442"]');
    await hz440.click();
    await expect(dialog).toHaveAttribute('open', '');
    await expect(nativeDialog).toBeVisible();

    await hz442.click();
    await expect(nativeDialog).toBeVisible();

    await dialog.locator('en-button[variant="primary"]', { hasText: 'Close' }).click();
    await expect(nativeDialog).not.toBeVisible();

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('has zero horizontal overflow across 1440x900, 820x1180, and 390x844 on Quest Map, Settings Dialog, Focused Game Arena, Clap Dojo, and Prism Album', async ({
    page,
  }) => {
    const viewports = [
      { width: 1440, height: 900 },
      { width: 820, height: 1180 },
      { width: 390, height: 844 },
    ];

    const assertNoOverflow = async (label: string): Promise<void> => {
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(overflow.scrollWidth, `${label} overflowed horizontally`).toBeLessThanOrEqual(
        overflow.innerWidth,
      );
    };

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      await page.goto('/?lang=en');
      await waitForHydratedScore(page, 'map-score-preview');
      await assertNoOverflow(`Quest Map @ ${vp.width}x${vp.height}`);

      // Check Settings Dialog horizontal overflow at every viewport (especially 390px mobile)
      await page.locator('[data-testid="settings-button"]').click();
      await expect(page.locator('[data-testid="settings-dialog"]')).toHaveAttribute('open', '');
      await expectNoDialogHorizontalOverflow(page, `Settings Dialog @ ${vp.width}x${vp.height}`);
      await page
        .locator('[data-testid="settings-dialog"] en-button[variant="primary"]', {
          hasText: 'Close',
        })
        .click();
      await expect(page.locator('[data-testid="settings-dialog"] dialog')).not.toBeVisible();

      // Focused Game Arena
      await page.locator('[data-testid="map-play-cta"]').click();
      await expect(page.locator('[data-testid="practice-view"]')).toBeVisible();
      await waitForHydratedScore(page, 'score-stage');
      await assertNoOverflow(`Focused Game Arena @ ${vp.width}x${vp.height}`);

      // Back to Hub -> Clap Dojo & Prism Album
      await page.locator('[data-testid="back-to-map-button"]').click();
      await expect(page.locator('[data-testid="main-tabs"]')).toBeVisible();

      await page.locator('#tab-rhythm-studio').click();
      await expect(page.locator('[data-testid="rhythm-studio-view"]')).toBeVisible();
      await assertNoOverflow(`Clap Dojo @ ${vp.width}x${vp.height}`);

      await page.locator('#tab-album').click();
      await expect(page.locator('[data-testid="album-view"]')).toBeVisible();
      await assertNoOverflow(`Prism Album @ ${vp.width}x${vp.height}`);
    }
  });

  for (const localeCase of [
    { label: 'Japanese (/)', url: '/', closeText: 'とじる' },
    { label: 'English (/?lang=en)', url: '/?lang=en', closeText: 'Close' },
  ] as const) {
    test(`passes axe-core accessibility scan with zero critical or serious violations in ${localeCase.label} across Quest Map, Settings Dialog, Focused Game Arena, Victory Curtain, Silent Valve, Clap Dojo, and Prism Album`, async ({
      page,
    }) => {
      await page.goto(localeCase.url);
      await waitForHydratedScore(page, 'map-score-preview');
      await expectNoBlockingAxeViolations(page, `Quest Map (${localeCase.url})`);

      // Scan Settings Dialog
      await page.locator('[data-testid="settings-button"]').click();
      await expect(page.locator('[data-testid="settings-dialog"]')).toHaveAttribute('open', '');
      await expectNoBlockingAxeViolations(page, `Settings Dialog (${localeCase.url})`);
      await page
        .locator('[data-testid="settings-dialog"] en-button[variant="primary"]', {
          hasText: localeCase.closeText,
        })
        .click();
      await expect(page.locator('[data-testid="settings-dialog"] dialog')).not.toBeVisible();

      // Scan Focused Game Arena
      await page.locator('[data-testid="map-play-cta"]').click();
      await expect(page.locator('[data-testid="practice-view"]')).toBeVisible();
      await waitForHydratedScore(page, 'score-stage');
      await expectNoBlockingAxeViolations(page, `Focused Game Arena (${localeCase.url})`);

      // Complete a quick take so Victory Curtain is also scanned by axe-core
      await page.locator('[data-testid="record-button"]').click();
      await page.locator('[data-testid="rhythm-pad"] button.pad-shell').click();
      await page.locator('[data-testid="finish-score-button"]').click();
      await expect(page.locator('[data-testid="post-take-feedback"]')).toBeVisible();
      await expectNoBlockingAxeViolations(
        page,
        `Focused Game Arena + Victory Curtain (${localeCase.url})`,
      );

      // Switch to Silent Valve so <onpu-trumpet-valves> is also scanned by axe-core
      const modalitySwitch = page.locator('[data-testid="modality-switch"]');
      await modalitySwitch.scrollIntoViewIfNeeded();
      await modalitySwitch.locator('en-segmented-item[value="silent-valve"]').click();
      await expect(page.locator('[data-testid="trumpet-valves"]')).toBeVisible();
      await expectNoBlockingAxeViolations(
        page,
        `Focused Game Arena Silent Valve (${localeCase.url})`,
      );

      // Return to Hub -> scan Clap Dojo and Prism Album
      await page.locator('[data-testid="back-to-map-button"]').click();
      await expect(page.locator('[data-testid="main-tabs"]')).toBeVisible();

      await page.locator('#tab-rhythm-studio').click();
      await expect(page.locator('[data-testid="rhythm-studio-view"]')).toBeVisible();
      await expectNoBlockingAxeViolations(page, `Clap Dojo (${localeCase.url})`);

      await page.locator('#tab-album').click();
      await expect(page.locator('[data-testid="album-view"]')).toBeVisible();
      await expectNoBlockingAxeViolations(page, `Prism Album (${localeCase.url})`);
    });
  }
});

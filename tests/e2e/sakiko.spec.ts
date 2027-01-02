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
  scoreStageTestId:
    | 'map-score-preview'
    | 'map-concept-preview'
    | 'score-stage' = 'map-concept-preview',
): Promise<void> {
  await page.waitForFunction((testId) => {
    const shell = document.querySelector('onpu-app-shell');
    if (!shell?.shadowRoot) return false;
    if (!customElements.get('onpu-app-shell')) return false;
    if (testId === 'map-score-preview' || testId === 'map-concept-preview') {
      if (!customElements.get('onpu-quest-map')) return false;
      const dock = shell.shadowRoot.querySelector('[data-testid="map-dock"]');
      if (!dock) return false;
      return dock.querySelector('[data-testid="map-play-cta"]') !== null;
    }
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

async function dismissPiponIfMobile(page: Page): Promise<void> {
  const vp = page.viewportSize();
  if (!vp || vp.width > 900) return;
  const dismissBtn = page.locator('[data-testid="pipon-float-layer"] .dismiss-btn');
  if ((await dismissBtn.count()) > 0 && (await dismissBtn.first().isVisible())) {
    await dismissBtn.first().click();
    await expect(page.locator('[data-testid="pipon-float-layer"]')).toHaveCount(0);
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

/**
 * Learners never get a Score button while a take is live (takes auto-score at the
 * end of the exercise). To keep the suite fast, assert that no Score control is
 * offered mid-take, then end the take through the shell's automation hook.
 */
async function finishTakeNow(page: Page): Promise<void> {
  await expect(page.locator('[data-testid="take-in-progress"]')).toBeVisible();
  await expect(page.locator('[data-testid="finish-score-button"]')).toHaveCount(0);
  await page.evaluate(async () => {
    const shell = document.querySelector('onpu-app-shell') as
      | (HTMLElement & { finishTakeNow?: () => Promise<void> })
      | null;
    await shell?.finishTakeNow?.();
  });
}

test.describe('Sakiko no Onpu — E2E & Accessibility', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('sakiko-onpu-intro-seen', 'true');
      const songs = ['sparkling-prism-march', 'duet-courage-fanfare', 'starlight-ribbon-waltz'];
      const allStageKeys: string[] = [];
      for (const song of songs) {
        for (let stage = 1; stage <= 5; stage += 1) {
          allStageKeys.push(`${song}:${stage}`);
        }
      }
      window.localStorage.setItem('sakiko-onpu-stage-intros-seen', JSON.stringify(allStageKeys));
    });
  });
  test('hydrates Lit SSR + DSD Quest Map in ja (/) and en (/?lang=en) with stage locking, no English furigana toggle, and hidden score transcript', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);

    await page.goto('/');
    await waitForHydratedScore(page, 'map-score-preview');

    await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
    await expect(page.locator('[data-testid="settings-button"]')).toHaveAttribute(
      'aria-label',
      'せってい',
    );
    await page.locator('[data-testid="settings-button"]').click();
    await expect(page.locator('[data-testid="settings-dialog"]')).toHaveAttribute('open', '');
    await expect(page.locator('[data-testid="furigana-toggle"]')).toBeVisible();
    await page.locator('[data-testid="settings-dialog"] en-button[variant="primary"]').click();
    await expect(page.locator('[data-testid="settings-dialog"] dialog')).not.toBeVisible();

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

    // Map dock shows selected stage title, Play CTA, and star progress rather than the full stage score
    const mapDock = page.locator('[data-testid="map-dock"]');
    await expect(mapDock).toBeVisible();
    await expect(mapDock.locator('[data-testid="map-play-cta"]')).toBeVisible();
    await expect(page.locator('onpu-score-stage[data-testid="map-score-preview"]')).toHaveCount(0);

    // World 2 and World 3 are progressively locked until the previous world's Stage 5 is cleared
    await expect(worldCards.nth(1)).toBeDisabled();
    await expect(worldCards.nth(1)).toHaveAttribute('data-locked', 'true');
    await expect(worldCards.nth(2)).toBeDisabled();
    await expect(worldCards.nth(2)).toHaveAttribute('data-locked', 'true');
    await worldCards.nth(1).click({ force: true });
    await expect(worldCards.first()).toHaveAttribute('aria-pressed', 'true');

    // English SSR + DSD landing: no Furigana toggle, World 2 "Duet with Pipon", locked Stages 2-5
    await page.goto('/?lang=en');
    await waitForHydratedScore(page, 'map-concept-preview');

    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('h1.brand-title')).toContainText("Sakiko's Notes");
    await expect(page.locator('[data-testid="furigana-toggle"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="hud-streak"]')).toContainText('0d');
    await expect(page.locator('[data-testid="map-play-cta"]')).toContainText('Play');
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

    const enMapDock = page.locator('[data-testid="map-dock"]');
    await expect(enMapDock).toBeVisible();
    await expect(enMapDock.locator('[data-testid="map-play-cta"]')).toContainText('Play');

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
    await expect(page.locator('[data-testid="settings-button"]')).toHaveAttribute(
      'aria-label',
      'せってい',
    );

    // Verify furigana <rt> elements are rendered in Japanese default mode
    const initialRtCount = await countVisibleRubyRt(page);
    expect(initialRtCount).toBeGreaterThan(0);

    // Open Settings to access language & furigana controls
    await page.locator('[data-testid="settings-button"]').click();
    await expect(page.locator('[data-testid="settings-dialog"]')).toHaveAttribute('open', '');
    await expect(page.locator('[data-testid="furigana-toggle"]')).toBeVisible();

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
    await expect(page.locator('[data-testid="settings-button"]')).toHaveAttribute(
      'aria-label',
      'Settings',
    );
    await expect(page.locator('[data-testid="map-play-cta"]')).toContainText('Play');

    // Switch locale back to JA -> furigana toggle reappears
    await page.locator('[data-testid="locale-toggle"] en-segmented-item[value="ja"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
    await expect(page.locator('[data-testid="furigana-toggle"]')).toBeVisible();
    await expect(page.locator('[data-testid="settings-button"]')).toHaveAttribute(
      'aria-label',
      'せってい',
    );
    await expect(page.locator('[data-testid="map-play-cta"]')).toContainText('プレイ');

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
    await dismissPiponIfMobile(page);
    await page.locator('[data-testid="map-play-cta"]').click();
    await expect(page.locator('[data-testid="practice-view"]')).toBeVisible();
    await expect(page.locator('[data-testid="main-tabs"]')).toHaveCount(0);
    await waitForHydratedScore(page, 'score-stage');
    await dismissPiponIfMobile(page);

    const staffInfo = await readScoreStaffInfo(page, 'score-stage');
    expect(staffInfo.hasSvg).toBe(true);
    expect(staffInfo.svgWidth).toBeGreaterThan(50);
    await expectTranscriptHidden(page, 'score-stage');

    // Core Game Arena controls: Play orb + Listen when idle; Tap pad & Stop only while playing/listening
    const listenButton = page.locator('[data-testid="listen-button"]');
    const recordButton = page.locator('[data-testid="record-button"]');
    const rhythmPad = page.locator('[data-testid="rhythm-pad"]');
    const stopButton = page.locator('[data-testid="stop-button"]');
    const backToMapBtn = page.locator('[data-testid="back-to-map-button"]');
    await expect(listenButton).toBeVisible();
    await expect(recordButton).toBeVisible();
    await expect(rhythmPad).toHaveCount(0);
    await expect(stopButton).toHaveCount(0);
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
    await expect(stopButton).toBeVisible();
    const listeningBox = await listenButton.boundingBox();
    expect(listeningBox).not.toBeNull();
    expect(Math.abs((listeningBox?.width ?? 0) - (idleBox?.width ?? 0))).toBeLessThanOrEqual(2);

    await listenButton.click();
    await expect(listenButton).toHaveAttribute('data-state', 'paused');
    await expect(listenLabel).toHaveText('つづける');
    const pausedBox = await listenButton.boundingBox();
    expect(pausedBox).not.toBeNull();
    expect(Math.abs((pausedBox?.width ?? 0) - (idleBox?.width ?? 0))).toBeLessThanOrEqual(2);

    await stopButton.click();
    await expect(listenButton).toHaveAttribute('data-state', 'idle');
    await expect(stopButton).toHaveCount(0);

    // Start live take: Play orb swaps in-place to Tap orb with <= 2px shift
    const playOrbBox = await recordButton.boundingBox();
    const leftBeforeBox = await page.locator('[data-testid="hud-bottom-left"]').boundingBox();
    await recordButton.click();
    await expect(page.locator('[data-testid="take-in-progress"]')).toHaveCount(1);
    await expect(page.locator('[data-testid="finish-score-button"]')).toHaveCount(0);
    await expect(stopButton).toBeVisible();

    const padButton = rhythmPad.locator('button.pad-shell');
    await expect(padButton).toBeVisible();
    const tapOrbBox = await padButton.boundingBox();
    const leftAfterBox = await page.locator('[data-testid="hud-bottom-left"]').boundingBox();
    expect(Math.abs((tapOrbBox?.x ?? 0) - (playOrbBox?.x ?? 0))).toBeLessThanOrEqual(2);
    expect(Math.abs((tapOrbBox?.y ?? 0) - (playOrbBox?.y ?? 0))).toBeLessThanOrEqual(2);
    expect(Math.abs((tapOrbBox?.width ?? 0) - (playOrbBox?.width ?? 0))).toBeLessThanOrEqual(2);
    expect(Math.abs((leftAfterBox?.y ?? 0) - (leftBeforeBox?.y ?? 0))).toBeLessThanOrEqual(2);

    await padButton.click();
    await page.waitForTimeout(120);
    await padButton.focus();
    await page.keyboard.down('Space');
    await page.waitForTimeout(80);
    await page.keyboard.up('Space');
    await page.waitForTimeout(120);
    await padButton.click();

    // End & score take (no Score button is offered during play)
    await finishTakeNow(page);

    // Verify Victory Overlay Modal & Victory Curtain appear with stars, XP, accuracy, combo, mascot & coaching
    const victoryModal = page.locator('[data-testid="victory-modal"]');
    await expect(victoryModal.locator('dialog')).toBeVisible();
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

    // Close Victory Overlay Modal cleanly via Escape
    await page.keyboard.press('Escape');
    await expect(victoryModal).toHaveCount(0);

    // Return cleanly to Quest Map and confirm Hub tabs + updated Adventure HUD XP & Streak
    await backToMapBtn.click();
    await expect(page.locator('[data-testid="quest-map"]')).toBeVisible();
    await expect(page.locator('[data-testid="main-tabs"]')).toBeVisible();
    await expect(page.locator('[data-testid="hud-daily-xp"]')).not.toContainText('0 / 50 XP');
    await expect(page.locator('[data-testid="hud-streak"]')).toContainText('1日');

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('launches Stage 1 from Quest Map node, keeps World 2 locked until every World 1 stage clears, and offers no Silent/Quiet mode on the instrument track', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    await page.goto('/?lang=en');
    await waitForHydratedScore(page, 'map-score-preview');

    // World 2 is progressively locked until every World 1 stage is cleared; launch World 1 Stage 1
    const questMap = page.locator('[data-testid="quest-map"]');
    await expect(questMap.locator('button.world-card').nth(0)).toBeEnabled();
    await expect(questMap.locator('button.world-card').nth(1)).toBeDisabled();
    await expect(questMap.locator('button.world-card').nth(1)).toHaveAttribute(
      'data-locked',
      'true',
    );
    await expect(questMap.locator('button.world-card').nth(1)).toContainText(
      'Clear all World 1 stages',
    );
    await questMap.locator('button.node-btn').first().click();

    await expect(page.locator('[data-testid="practice-view"]')).toBeVisible();
    await expect(page.locator('[data-testid="main-tabs"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="stage-focus-badge"]')).toBeVisible();
    await waitForHydratedScore(page, 'score-stage');

    // Enter the Instrument track via Prism Album CTA: mic-only, with fingering reference
    await page.locator('[data-testid="back-to-map-button"]').click();
    await page.locator('#tab-album').click();
    await page.locator('[data-testid="album-practice-trumpet"]').click();
    await waitForHydratedScore(page, 'score-stage');

    await expect(page.locator('[data-testid="quiet-mode-toggle"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="silent-mode-hint"]')).toHaveCount(0);

    const staffInfo = await readScoreStaffInfo(page, 'score-stage');
    expect(staffInfo.staffNotation).toBe('treble');
    expect(staffInfo.hasSvg).toBe(true);
    await expectTranscriptHidden(page, 'score-stage');
    await expect(page.locator('[data-testid="pitch-ribbon"]')).toBeVisible();

    // Return cleanly to Quest Map
    await page.locator('[data-testid="back-to-map-button"]').click();
    await expect(page.locator('[data-testid="quest-map"]')).toBeVisible();
    await expect(page.locator('[data-testid="main-tabs"]')).toBeVisible();

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('renders floating Pipon on Quest Map and Game Arena without blocking clicks, dismisses via ×, and restores from Settings', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    await page.goto('/?lang=en');
    await waitForHydratedScore(page, 'map-score-preview');

    const spotlightCoach = page.locator('onpu-mascot-coach[floating][tip-id="map-spotlight"]');
    const stageCoach = page.locator('onpu-mascot-coach[floating][tip-id^="stage-"]');
    const dojoCoach = page.locator('onpu-mascot-coach[floating][tip-id="clap-dojo"]');
    await expect(spotlightCoach).toBeVisible();
    await expect(stageCoach).toHaveCount(0);

    // On mobile, floating Pipon intentionally sits prominently over content until dismissed via ×
    const isMobile = (page.viewportSize()?.width ?? 1440) <= 680;
    if (isMobile) {
      await spotlightCoach.locator('.dismiss-btn').click();
      await expect(spotlightCoach).toHaveCount(0);
      await page.locator('[data-testid="settings-button"]').click();
      const restoreDialog = page.locator('[data-testid="settings-dialog"]');
      await expect(restoreDialog).toHaveAttribute('open', '');
      await restoreDialog.locator('[data-testid="restore-pipon-tips"]').click();
      await restoreDialog.locator('en-button[variant="primary"]', { hasText: 'Close' }).click();
      await expect(restoreDialog.locator('dialog')).not.toBeVisible();
      await expect(spotlightCoach).toBeVisible();
      await spotlightCoach.locator('.dismiss-btn').click();
      await expect(spotlightCoach).toHaveCount(0);
    }

    // Clicking map-play-cta enters Game Arena where floating stage Pipon appears
    await page.locator('[data-testid="map-play-cta"]').click();
    await expect(page.locator('[data-testid="practice-view"]')).toBeVisible();
    await waitForHydratedScore(page, 'score-stage');

    if (isMobile) {
      await page.locator('[data-testid="settings-button"]').click();
      const restoreDialog = page.locator('[data-testid="settings-dialog"]');
      await expect(restoreDialog).toHaveAttribute('open', '');
      await restoreDialog.locator('[data-testid="restore-pipon-tips"]').click();
      await restoreDialog.locator('en-button[variant="primary"]', { hasText: 'Close' }).click();
      await expect(restoreDialog.locator('dialog')).not.toBeVisible();
    }

    await expect(stageCoach).toBeVisible();
    await expect(spotlightCoach).toHaveCount(0);

    if (isMobile) {
      await stageCoach.locator('.dismiss-btn').click();
      await expect(stageCoach).toHaveCount(0);
    }

    // Starting the stage swaps the center orb to the Rhythm Pad and taps cleanly
    await page.locator('[data-testid="record-button"]').click();
    await page.locator('[data-testid="rhythm-pad"] button.pad-shell').click();
    await page.locator('[data-testid="stop-button"]').click();

    if (isMobile) {
      await page.locator('[data-testid="settings-button"]').click();
      const restoreDialog = page.locator('[data-testid="settings-dialog"]');
      await expect(restoreDialog).toHaveAttribute('open', '');
      await restoreDialog.locator('[data-testid="restore-pipon-tips"]').click();
      await restoreDialog.locator('en-button[variant="primary"]', { hasText: 'Close' }).click();
      await expect(restoreDialog.locator('dialog')).not.toBeVisible();
    }

    // Return to Quest Map -> previous stage Pipon is dismissed and map spotlight appears
    await page.locator('[data-testid="back-to-map-button"]').click();
    await expect(stageCoach).toHaveCount(0);
    await expect(spotlightCoach).toBeVisible();

    // Switching tabs updates Pipon reactively (Clap Dojo -> clap-dojo, Prism Album -> hidden)
    await page.locator('#tab-rhythm-studio').click();
    await expect(dojoCoach).toBeVisible();
    await expect(spotlightCoach).toHaveCount(0);

    await page.locator('#tab-album').click();
    await expect(page.locator('onpu-mascot-coach[floating]')).toHaveCount(0);

    await page.locator('#tab-quest-map').click();
    await expect(spotlightCoach).toBeVisible();

    await spotlightCoach.locator('.dismiss-btn').click();
    await expect(spotlightCoach).toHaveCount(0);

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

  test('maintains zero header layout shift on ja ↔ en toggle across desktop (1440×900) and tablet (820×1180) and keeps persistent header mounted on Stage visit', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    const readRect = async (testId: string) =>
      page.evaluate((id) => {
        const shell = document.querySelector('onpu-app-shell');
        const el = shell?.shadowRoot?.querySelector(`[data-testid="${id}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      }, testId);

    for (const vp of [
      { label: 'desktop', width: 1440, height: 900 },
      { label: 'tablet', width: 820, height: 1180 },
    ]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/?lang=ja');
      await waitForHydratedScore(page, 'map-score-preview');
      await expect(page.locator('html')).toHaveAttribute('lang', 'ja');

      const jaSettings = await readRect('settings-button');
      if (!jaSettings) {
        throw new Error(`${vp.label}: missing ja header settings-button`);
      }

      await page.locator('[data-testid="settings-button"]').click();
      await expect(page.locator('[data-testid="settings-dialog"]')).toHaveAttribute('open', '');
      await page.locator('[data-testid="locale-toggle"] en-segmented-item[value="en"]').click();
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      await page.locator('[data-testid="settings-dialog"] en-button[variant="primary"]').click();
      await expect(page.locator('[data-testid="settings-dialog"] dialog')).not.toBeVisible();

      const enSettings = await readRect('settings-button');
      if (!enSettings) {
        throw new Error(`${vp.label}: missing en header settings-button`);
      }

      for (const [name, ja, en] of [['settings-button', jaSettings, enSettings]] as const) {
        expect(
          Math.abs(ja.x - en.x),
          `${vp.label} ${name} x shift (${ja.x} -> ${en.x})`,
        ).toBeLessThanOrEqual(1.5);
        expect(
          Math.abs(ja.y - en.y),
          `${vp.label} ${name} y shift (${ja.y} -> ${en.y})`,
        ).toBeLessThanOrEqual(1.5);
        expect(
          Math.abs(ja.width - en.width),
          `${vp.label} ${name} width shift (${ja.width} -> ${en.width})`,
        ).toBeLessThanOrEqual(1.5);
        expect(
          Math.abs(ja.height - en.height),
          `${vp.label} ${name} height shift (${ja.height} -> ${en.height})`,
        ).toBeLessThanOrEqual(1.5);
      }
    }

    // Persistent Header on Stage Visit (desktop 1440×900)
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/?lang=ja');
    await waitForHydratedScore(page, 'map-score-preview');

    const mapSettingsRect = await readRect('settings-button');
    if (!mapSettingsRect) {
      throw new Error('Missing settings-button on Quest Map');
    }

    await page.locator('[data-testid="map-play-cta"]').click();
    await expect(page.locator('[data-testid="practice-view"]')).toBeVisible();
    await waitForHydratedScore(page, 'score-stage');

    const arenaSettingsRect = await readRect('settings-button');
    if (!arenaSettingsRect) {
      throw new Error('Missing settings-button in Focused Game Arena');
    }
    expect(
      Math.abs(mapSettingsRect.x - arenaSettingsRect.x),
      `stage visit settings-button x shift (${mapSettingsRect.x} -> ${arenaSettingsRect.x})`,
    ).toBeLessThanOrEqual(1.5);
    expect(
      Math.abs(mapSettingsRect.y - arenaSettingsRect.y),
      `stage visit settings-button y shift (${mapSettingsRect.y} -> ${arenaSettingsRect.y})`,
    ).toBeLessThanOrEqual(1.5);

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('supports HUD & Prism Album deep links (hud-stars -> Album -> Clap Dojo -> World Launch -> FSRS Review Launch)', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    await page.goto('/');
    await waitForHydratedScore(page, 'map-score-preview');

    // Click HUD stars pill to open Prism Album
    await page.locator('[data-testid="hud-stars"]').click();
    const albumView = page.locator('[data-testid="album-view"]');
    await expect(albumView).toBeVisible();

    // Click Rhythm fluency practice button -> opens Clap Dojo
    await albumView.locator('[data-testid="album-practice-rhythm"]').click();
    await expect(page.locator('[data-testid="rhythm-studio-view"]')).toBeVisible();

    // Return to Prism Album via HUD stars pill -> launch World 1 into Focused Game Arena
    await page.locator('[data-testid="hud-stars"]').click();
    await expect(albumView).toBeVisible();
    await albumView.locator('[data-testid="album-world-launch-sparkling-prism-march"]').click();
    await expect(page.locator('[data-testid="practice-view"]')).toBeVisible();
    await waitForHydratedScore(page, 'score-stage');

    // Return to Hub -> open Prism Album -> launch FSRS Sparkle Review into Focused Game Arena
    await page.locator('[data-testid="back-to-map-button"]').click();
    await expect(page.locator('[data-testid="main-tabs"]')).toBeVisible();
    await page.locator('[data-testid="hud-stars"]').click();
    await expect(albumView).toBeVisible();

    const reviewLaunchButtons = albumView.locator('[data-testid="album-review-launch"]');
    expect(await reviewLaunchButtons.count()).toBeGreaterThan(0);
    await reviewLaunchButtons.first().click();
    await expect(page.locator('[data-testid="practice-view"]')).toBeVisible();
    await waitForHydratedScore(page, 'score-stage');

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

    const notebooks = dojoView.locator('onpu-row.etude-row');
    await expect(notebooks).toHaveCount(6);
    await expect(dojoView.locator('[data-testid="sparkle-reviews"]')).toBeVisible();

    // Launch first etude row -> enters Focused Arena with 1-line <music-staff notation="rhythm">
    await notebooks.first().click();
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

      // Verify Pipon floats over content (fixed positioning) on mobile and can be dismissed to tap behind it
      const piponLayer = page.locator('[data-testid="pipon-float-layer"]');
      if ((await piponLayer.count()) > 0) {
        const piponPos = await piponLayer.evaluate((el) => getComputedStyle(el).position);
        expect(piponPos, `Pipon float layer should be fixed @ ${vp.width}x${vp.height}`).toBe(
          'fixed',
        );
        if (vp.width <= 680) {
          await piponLayer.locator('.dismiss-btn').click();
          await expect(piponLayer).toHaveCount(0);
        }
      }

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
    test(`passes axe-core accessibility scan with zero critical or serious violations in ${localeCase.label} across Quest Map, Settings Dialog, Focused Game Arena, Victory Curtain, Instrument Track, Clap Dojo, and Prism Album`, async ({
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
      await dismissPiponIfMobile(page);
      await page.locator('[data-testid="map-play-cta"]').click();
      await expect(page.locator('[data-testid="practice-view"]')).toBeVisible();
      await waitForHydratedScore(page, 'score-stage');
      await expectNoBlockingAxeViolations(page, `Focused Game Arena (${localeCase.url})`);

      // Complete a quick take so Victory Overlay Modal and In-Stage Record Review are both scanned by axe-core
      await dismissPiponIfMobile(page);
      await page.locator('[data-testid="record-button"]').click();
      await page.locator('[data-testid="rhythm-pad"] button.pad-shell').click();
      await finishTakeNow(page);
      await expect(page.locator('[data-testid="victory-modal"] dialog')).toBeVisible();
      await expect(page.locator('[data-testid="post-take-feedback"]')).toBeVisible();
      await expect(
        page.locator('[data-testid="post-take-feedback"] [data-testid="victory-breakdown-strip"]'),
      ).toBeVisible();
      await expect(
        page.locator('[data-testid="post-take-feedback"] [data-testid="victory-review-button"]'),
      ).toBeVisible();
      await expectNoBlockingAxeViolations(
        page,
        `Focused Game Arena + Victory Popover (${localeCase.url})`,
      );

      // Dismiss Victory Popover into In-Stage Record Review and scan it with axe-core
      await page
        .locator('[data-testid="post-take-feedback"] [data-testid="victory-review-button"]')
        .click();
      await expect(page.locator('[data-testid="victory-modal"]')).toHaveCount(0);
      await expect(page.locator('[data-testid="take-review-bar"]')).toBeVisible();
      await expect(page.locator('[data-testid="reopen-results-button"]')).toBeVisible();
      await expect(
        page.locator('onpu-score-stage[data-testid="score-stage"] .eval-pin-btn').first(),
      ).toBeVisible();
      await expectNoBlockingAxeViolations(
        page,
        `Focused Game Arena + In-Stage Record Review (${localeCase.url})`,
      );

      // Clear review bar cleanly before switching modality
      await page.locator('[data-testid="take-review-bar"] [data-testid="review-clear"]').click();
      await expect(page.locator('[data-testid="take-review-bar"]')).toHaveCount(0);
      await expect(page.locator('[data-testid="record-button"]')).toBeVisible();

      // Return to Hub -> scan Clap Dojo and Prism Album
      await page.locator('[data-testid="back-to-map-button"]').click();
      await expect(page.locator('[data-testid="main-tabs"]')).toBeVisible();

      await page.locator('#tab-rhythm-studio').click();
      await expect(page.locator('[data-testid="rhythm-studio-view"]')).toBeVisible();
      await expectNoBlockingAxeViolations(page, `Clap Dojo (${localeCase.url})`);

      await page.locator('#tab-album').click();
      await expect(page.locator('[data-testid="album-view"]')).toBeVisible();
      await expectNoBlockingAxeViolations(page, `Prism Album (${localeCase.url})`);

      // Launch Instrument track via Prism Album so the pitch ribbon is scanned by axe-core (onscreen trumpet valves removed)
      await page.locator('[data-testid="album-practice-trumpet"]').click();
      await expect(page.locator('[data-testid="pitch-ribbon"]')).toBeVisible();
      await expect(page.locator('[data-testid="trumpet-valves"]')).toHaveCount(0);
      await expectNoBlockingAxeViolations(
        page,
        `Focused Game Arena Instrument Track (${localeCase.url})`,
      );
    });
  }

  test('completes Results Popover <-> In-Stage Record Review workflow with interactive score pins, next-issue navigation, bar playback, popover reopen, review clear, and zero horizontal overflow', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);

    const assertNoOverflow = async (label: string): Promise<void> => {
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(overflow.scrollWidth, `${label} overflowed horizontally`).toBeLessThanOrEqual(
        overflow.innerWidth,
      );
    };

    const readSelectedEventIndices = async (): Promise<{
      stageIndex: number | null;
      reviewBarIndex: number | null;
      selectedPinAttr: string | null;
    }> =>
      page.evaluate(() => {
        const shell = document.querySelector('onpu-app-shell');
        const stage = shell?.shadowRoot?.querySelector(
          'onpu-score-stage[data-testid="score-stage"]',
        ) as (HTMLElement & { selectedEventIndex?: number | null }) | null;
        const reviewBar = shell?.shadowRoot?.querySelector(
          'onpu-take-review-bar[data-testid="take-review-bar"]',
        ) as (HTMLElement & { selectedEventIndex?: number | null }) | null;
        const selectedPin = stage?.shadowRoot?.querySelector('.eval-pin-btn[data-selected="true"]');
        return {
          stageIndex: stage?.selectedEventIndex ?? null,
          reviewBarIndex: reviewBar?.selectedEventIndex ?? null,
          selectedPinAttr: selectedPin?.getAttribute('data-event-index') ?? null,
        };
      });

    await page.goto('/?lang=en');
    await waitForHydratedScore(page, 'map-score-preview');

    // Launch Stage 1 into Focused Game Arena
    await dismissPiponIfMobile(page);
    await page.locator('[data-testid="map-play-cta"]').click();
    await expect(page.locator('[data-testid="practice-view"]')).toBeVisible();
    await waitForHydratedScore(page, 'score-stage');

    // Complete a take (record -> tap rhythm pad -> finish & score)
    await dismissPiponIfMobile(page);
    await page.locator('[data-testid="record-button"]').click();

    const padButton = page.locator('[data-testid="rhythm-pad"] button.pad-shell');
    await expect(padButton).toBeVisible();
    await padButton.click();
    await page.waitForTimeout(100);
    await finishTakeNow(page);

    // 1. Victory Popover opens with mini breakdown chips and Review on Score button
    const victoryModal = page.locator('[data-testid="victory-modal"]');
    const victoryCurtain = page.locator('[data-testid="post-take-feedback"]');
    const breakdownStrip = victoryCurtain.locator('[data-testid="victory-breakdown-strip"]');
    const reviewButton = victoryCurtain.locator('[data-testid="victory-review-button"]');

    await expect(victoryModal.locator('dialog')).toBeVisible();
    await expect(victoryCurtain).toBeVisible();
    await expect(breakdownStrip).toBeVisible();
    expect(await breakdownStrip.locator('.breakdown-chip').count()).toBeGreaterThanOrEqual(4);
    await expect(reviewButton).toBeVisible();
    await assertNoOverflow('Victory Popover');

    // 2. Click "Review on Score" -> popover closes, Take Review Bar + Reopen Results pill + interactive score pins appear
    await reviewButton.click();
    await expect(victoryModal).toHaveCount(0);

    const reviewBar = page.locator('[data-testid="take-review-bar"]');
    const reopenResultsBtn = page.locator('[data-testid="reopen-results-button"]');
    const evalPins = page.locator('onpu-score-stage[data-testid="score-stage"] .eval-pin-btn');

    await expect(reviewBar).toBeVisible();
    await expect(reopenResultsBtn).toBeVisible();
    await expect(evalPins.first()).toBeVisible();
    const pinCount = await evalPins.count();
    expect(pinCount).toBeGreaterThan(1);
    await assertNoOverflow('In-Stage Record Review');

    const readReviewDetailText = async (): Promise<{
      location: string;
      detail: string;
    }> =>
      page.evaluate(() => {
        const readDeep = (node: Node | null): string => {
          if (!node) return '';
          if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? '';
          let out = '';
          if (node instanceof Element && node.shadowRoot) {
            for (const child of node.shadowRoot.childNodes) {
              out += readDeep(child);
            }
          }
          for (const child of node.childNodes) {
            out += readDeep(child);
          }
          return out;
        };
        const shell = document.querySelector('onpu-app-shell');
        const bar = shell?.shadowRoot?.querySelector(
          'onpu-take-review-bar[data-testid="take-review-bar"]',
        );
        return {
          location: readDeep(bar?.shadowRoot?.querySelector('.meta-location') ?? null).trim(),
          detail: readDeep(bar?.shadowRoot?.querySelector('.detail-copy') ?? null).trim(),
        };
      });

    // Verify initial coaching detail & selected note halo render cleanly
    const detailCopy = reviewBar.locator('.detail-copy');
    const metaLocation = reviewBar.locator('.meta-location');
    await expect(detailCopy).toBeVisible();
    await expect(metaLocation).toBeVisible();
    const initialDetail = await readReviewDetailText();
    expect(initialDetail.location.length).toBeGreaterThan(2);
    expect(initialDetail.detail.length).toBeGreaterThan(10);

    const initialSelection = await readSelectedEventIndices();
    expect(initialSelection.stageIndex).not.toBeNull();
    expect(initialSelection.reviewBarIndex).toBe(initialSelection.stageIndex);
    expect(initialSelection.selectedPinAttr).toBe(String(initialSelection.stageIndex));
    await expect(
      page.locator('onpu-score-stage[data-testid="score-stage"] .eval-selected-notehead-ring'),
    ).toHaveCount(1);

    // 3a. Click "Next Fix" when visible and confirm selectedEventIndex advances
    const nextIssueBtn = reviewBar.locator('[data-testid="review-next-issue"]');
    if (await nextIssueBtn.isVisible()) {
      await nextIssueBtn.click();
      await expect
        .poll(async () => (await readSelectedEventIndices()).stageIndex)
        .not.toBe(initialSelection.stageIndex);
      const afterNext = await readSelectedEventIndices();
      expect(afterNext.reviewBarIndex).toBe(afterNext.stageIndex);
      expect(afterNext.selectedPinAttr).toBe(String(afterNext.stageIndex));
      const nextDetail = await readReviewDetailText();
      expect(nextDetail.location.length).toBeGreaterThan(2);
      expect(nextDetail.detail.length).toBeGreaterThan(10);
    }

    // 3b. Click a different interactive .eval-pin-btn directly on <onpu-score-stage>
    const currentSelection = await readSelectedEventIndices();
    let targetPinIndex = 0;
    let targetEventIndexAttr = '';
    for (let i = 0; i < pinCount; i += 1) {
      const idxAttr = await evalPins.nth(i).getAttribute('data-event-index');
      if (idxAttr !== null && idxAttr !== String(currentSelection.stageIndex)) {
        targetPinIndex = i;
        targetEventIndexAttr = idxAttr;
        break;
      }
    }
    expect(targetEventIndexAttr).not.toBe('');
    await evalPins.nth(targetPinIndex).click();

    await expect
      .poll(async () => (await readSelectedEventIndices()).stageIndex)
      .toBe(Number(targetEventIndexAttr));
    const afterPinClick = await readSelectedEventIndices();
    expect(afterPinClick.reviewBarIndex).toBe(Number(targetEventIndexAttr));
    expect(afterPinClick.selectedPinAttr).toBe(targetEventIndexAttr);
    await expect(detailCopy).toBeVisible();
    const pinDetail = await readReviewDetailText();
    expect(pinDetail.location.length).toBeGreaterThan(2);
    expect(pinDetail.detail.length).toBeGreaterThan(10);

    // 4. Click "Hear Bar" -> single-bar playback triggers cleanly with 0 console/page errors
    const hearBarBtn = reviewBar.locator('[data-testid="review-hear-bar"]');
    await expect(hearBarBtn).toBeVisible();
    await expect(hearBarBtn).toBeEnabled();
    await hearBarBtn.click();
    await expect(hearBarBtn).toHaveAttribute('data-playing', 'true');
    await expect(hearBarBtn).toHaveAttribute('aria-pressed', 'true');

    // 5. Click Arena "Results" pill -> Victory Popover re-opens cleanly
    await reopenResultsBtn.click();
    await expect(victoryModal.locator('dialog')).toBeVisible();
    await expect(victoryCurtain).toBeVisible();
    await expect(breakdownStrip).toBeVisible();

    // 6. Dismiss popover again via backdrop click and click "Done" (review-clear) -> review bar closes, Play orb returns, and hud-bottom-left stays static
    await page.mouse.click(8, 8);
    await expect(victoryModal).toHaveCount(0);
    await expect(reviewBar).toBeVisible();

    const reviewLeftBox = await page.locator('[data-testid="hud-bottom-left"]').boundingBox();
    expect(reviewLeftBox).not.toBeNull();

    await reviewBar.locator('[data-testid="review-clear"]').click();
    await expect(reviewBar).toHaveCount(0);
    await expect(reopenResultsBtn).toHaveCount(0);
    await expect(page.locator('[data-testid="record-button"]')).toBeVisible();

    const playLeftBox = await page.locator('[data-testid="hud-bottom-left"]').boundingBox();
    expect(playLeftBox).not.toBeNull();
    expect(
      Math.abs((playLeftBox?.x ?? 0) - (reviewLeftBox?.x ?? 0)),
      'Bottom-left HUD should not shift horizontally between Review and Play',
    ).toBeLessThanOrEqual(1.5);
    expect(
      Math.abs((playLeftBox?.y ?? 0) - (reviewLeftBox?.y ?? 0)),
      'Bottom-left HUD should not shift vertically between Review and Play',
    ).toBeLessThanOrEqual(1.5);

    await assertNoOverflow('Game Arena After Review Clear');

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('hides and restores all fingering hints (Pipon tip, pitch ribbon valve chip, trumpet valves panel, and score lane) via Show Fingerings across desktop, tablet, and mobile', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    const viewports = [
      { label: 'desktop', width: 1440, height: 900 },
      { label: 'tablet', width: 820, height: 1180 },
      { label: 'mobile', width: 390, height: 844 },
    ] as const;

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/?lang=en');
      await waitForHydratedScore(page, 'map-score-preview');

      // Launch Trumpet track into Focused Game Arena via Prism Album
      await page.locator('#tab-album').click();
      await page.locator('[data-testid="album-practice-trumpet"]').click();
      await expect(page.locator('[data-testid="practice-view"]')).toBeVisible();
      await waitForHydratedScore(page, 'score-stage');

      const piponText = page.locator(
        'onpu-mascot-coach[floating] .message-text onpu-ruby-text span',
      );
      const pitchRibbon = page.locator('[data-testid="pitch-ribbon"]');
      const valveChip = pitchRibbon.locator('.valve-chip');
      const trumpetValves = page.locator('[data-testid="trumpet-valves"]');
      const fingeringLane = page.locator(
        'onpu-score-stage[data-testid="score-stage"] .lane-fingering',
      );
      const modalityDeck = page.locator('section.modality-deck');

      // Default (Show Fingerings ON): Pipon tip includes (open 0) and (1-2), tuner shows valve chip, score lane visible; onscreen valve UI removed
      await expect(piponText).toContainText('(open 0)');
      await expect(piponText).toContainText('(1-2)');
      await expect(valveChip).toBeVisible();
      await expect(trumpetValves).toHaveCount(0);
      await expect(modalityDeck).toHaveAttribute('data-split', 'false');
      expect(
        await fingeringLane.count(),
        `${vp.label}: score stage should show fingering lane labels when Show Fingerings is ON`,
      ).toBeGreaterThan(0);

      // Open Settings, toggle Show Fingerings OFF, close Settings
      await page.locator('[data-testid="settings-button"]').click();
      const dialog = page.locator('[data-testid="settings-dialog"]');
      await expect(dialog).toHaveAttribute('open', '');
      const fingeringsSwitch = dialog.locator('[data-testid="setting-fingerings"]');
      await fingeringsSwitch.scrollIntoViewIfNeeded();
      await fingeringsSwitch.click();
      await dialog.locator('en-button[variant="primary"]', { hasText: 'Close' }).click();
      await expect(dialog.locator('dialog')).not.toBeVisible();

      // Immediately after toggling OFF: Pipon tip omits (open 0)/(1-2), pitch ribbon hides .valve-chip, score hides lane labels
      await expect(piponText).toHaveText(
        'Just two friendly notes—written C4 and E4. Blow a warm, steady airstream!',
      );
      await expect(piponText).not.toContainText('(open 0)');
      await expect(piponText).not.toContainText('(1-2)');
      await expect(valveChip).toHaveCount(0);
      await expect(trumpetValves).toHaveCount(0);
      await expect(modalityDeck).toHaveAttribute('data-split', 'false');
      await expect(fingeringLane).toHaveCount(0);

      // Toggle Show Fingerings back ON and confirm all fingering hints reappear cleanly
      await page.locator('[data-testid="settings-button"]').click();
      await expect(dialog).toHaveAttribute('open', '');
      await fingeringsSwitch.scrollIntoViewIfNeeded();
      await fingeringsSwitch.click();
      await dialog.locator('en-button[variant="primary"]', { hasText: 'Close' }).click();
      await expect(dialog.locator('dialog')).not.toBeVisible();

      await expect(piponText).toContainText('(open 0)');
      await expect(piponText).toContainText('(1-2)');
      await expect(valveChip).toBeVisible();
      await expect(trumpetValves).toHaveCount(0);
      await expect(modalityDeck).toHaveAttribute('data-split', 'false');
      await expect.poll(async () => fingeringLane.count()).toBeGreaterThan(0);
    }

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('serves valid PWA manifest, Prism Fanfare favicons & icons (any + maskable), and activates /sw.js service worker with zero errors', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);

    await page.goto('/');
    await waitForHydratedScore(page, 'map-score-preview');

    // Verify document head exposes favicon, Apple Touch Icon, and manifest links
    await expect(page.locator('head link[rel="icon"][href="/favicon.ico"]')).toHaveCount(1);
    await expect(page.locator('head link[rel="icon"][href="/favicon.svg"]')).toHaveCount(1);
    await expect(
      page.locator('head link[rel="apple-touch-icon"][href="/icons/apple-touch-icon.png"]'),
    ).toHaveCount(1);
    await expect(page.locator('head link[rel="manifest"][href="/manifest.json"]')).toHaveCount(1);

    // Fetch and parse /manifest.json
    const manifestResponse = await page.request.get('/manifest.json');
    expect(manifestResponse.status()).toBe(200);

    interface ManifestIcon {
      src: string;
      sizes?: string;
      type?: string;
      purpose?: string;
    }

    interface WebAppManifest {
      id?: string;
      name?: string;
      short_name?: string;
      start_url?: string;
      scope?: string;
      display?: string;
      display_override?: string[];
      icons?: ManifestIcon[];
      shortcuts?: Array<{ name?: string; url?: string }>;
    }

    const manifest = (await manifestResponse.json()) as WebAppManifest;
    expect(manifest.id).toBe('/');
    expect(manifest.start_url).toBe('/');
    expect(manifest.scope).toBe('/');
    expect(manifest.display).toBe('standalone');
    expect(manifest.display_override).toContain('standalone');
    expect(manifest.name).toContain('咲子の音符');
    expect(manifest.short_name).toBe('咲子の音符');
    expect(Array.isArray(manifest.icons)).toBe(true);

    const icons = manifest.icons ?? [];
    expect(
      icons.some((icon) => icon.sizes === '192x192' && icon.purpose === 'any'),
      'manifest should include 192x192 any icon',
    ).toBe(true);
    expect(
      icons.some((icon) => icon.sizes === '512x512' && icon.purpose === 'any'),
      'manifest should include 512x512 any icon',
    ).toBe(true);
    expect(
      icons.some((icon) => icon.sizes === '192x192' && icon.purpose === 'maskable'),
      'manifest should include 192x192 maskable icon',
    ).toBe(true);
    expect(
      icons.some((icon) => icon.sizes === '512x512' && icon.purpose === 'maskable'),
      'manifest should include 512x512 maskable icon',
    ).toBe(true);

    // Verify EVERY manifest icon URL plus favicon.ico, apple-touch-icon, and /sw.js resolve HTTP 200 with non-empty content
    const assetUrls = new Set<string>([
      ...icons.map((icon) => icon.src),
      '/favicon.ico',
      '/icons/apple-touch-icon.png',
      '/sw.js',
    ]);

    for (const assetUrl of assetUrls) {
      const res = await page.request.get(assetUrl);
      expect(res.status(), `${assetUrl} should return HTTP 200`).toBe(200);
      const body = await res.body();
      expect(body.byteLength, `${assetUrl} should be non-empty`).toBeGreaterThan(0);
    }

    // Verify navigator.serviceWorker.ready resolves with an active worker registered on /sw.js
    const swInfo = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) {
        return { supported: false, state: null, scriptURL: null };
      }
      const registration = await navigator.serviceWorker.ready;
      return {
        supported: true,
        state: registration.active?.state ?? null,
        scriptURL: registration.active?.scriptURL ?? null,
      };
    });

    expect(swInfo.supported).toBe(true);
    expect(swInfo.state).toBe('activated');
    expect(swInfo.scriptURL).toBeDefined();
    expect(new URL(swInfo.scriptURL ?? 'http://invalid').pathname).toBe('/sw.js');

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('allows Space bar to drive all clap-based inputs (clap-read and silent-valve) without focusing the pad or triggering Stop', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/?lang=en');
    await waitForHydratedScore(page, 'map-score-preview');

    // Launch Stage 1 into Focused Game Arena (defaults to clap-read)
    await page.locator('[data-testid="map-play-cta"]').click();
    await expect(page.locator('[data-testid="practice-view"]')).toBeVisible();
    await waitForHydratedScore(page, 'score-stage');

    const padShell = page.locator('[data-testid="rhythm-pad"] button.pad-shell');
    const recordBtn = page.locator('[data-testid="record-button"]');
    const stopBtn = page.locator('[data-testid="stop-button"]');
    const takeStatus = page.locator('[data-testid="take-in-progress"]');

    await expect(recordBtn).toBeVisible();
    await expect(padShell).toHaveCount(0);
    await expect(stopBtn).toHaveCount(0);

    // 1. Click Play -> center orb swaps in-place to Rhythm Pad & Stop button appears
    await recordBtn.click();
    await expect(takeStatus).toHaveCount(1);
    await expect(padShell).toBeVisible();
    await expect(padShell).toHaveAttribute('data-pressed', 'false');
    await expect(stopBtn).toBeVisible();
    // No Score control is offered while the learner is actively playing
    await expect(page.locator('[data-testid="finish-score-button"]')).toHaveCount(0);

    // Press Space while focus is still outside the pad -> must press the pad and NOT trigger Stop
    await page.keyboard.down('Space');
    await expect(padShell).toHaveAttribute('data-pressed', 'true');
    await expect(takeStatus).toHaveCount(1);

    await page.keyboard.up('Space');
    await expect(padShell).toHaveAttribute('data-pressed', 'false');
    await expect(takeStatus).toHaveCount(1);

    // Stop the take cleanly (abort without scoring) -> Play orb returns, Stop disappears
    await stopBtn.click();
    await expect(recordBtn).toBeVisible();
    await expect(padShell).toHaveCount(0);
    await expect(stopBtn).toHaveCount(0);
    await expect(page.locator('[data-testid="victory-modal"]')).toHaveCount(0);

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('renders /admin curriculum review page with all worlds, stages, progression chart, filters, audio preview, zero overflow, and zero axe violations', async ({
    page,
  }) => {
    test.slow();
    const errors = attachErrorCollectors(page);

    // 1. Discover and open /admin from the Settings dialog link
    await page.goto('/?lang=en');
    await waitForHydratedScore(page, 'map-score-preview');
    await page.locator('[data-testid="settings-button"]').click();
    const adminLink = page.locator('[data-testid="settings-admin-link"]');
    await adminLink.scrollIntoViewIfNeeded();
    await expect(adminLink).toBeVisible();
    await expect(adminLink).toHaveAttribute('href', '/admin?lang=en');
    await adminLink.click();

    await page.waitForURL('**/admin?lang=en');
    await expect(page.locator('[data-testid="admin-review-main"]')).toBeVisible();

    // 2. Verify KPIs, progression chart, and comparison matrix render all 3 worlds x 5 stages
    await expect(page.locator('[data-testid="admin-kpi-scope"]')).toContainText('3W · 15S');
    await expect(page.locator('[data-testid="admin-kpi-validation"]')).toContainText('Valid');
    await expect(page.locator('[data-testid="admin-progression-chart"]')).toBeVisible();
    await expect(page.locator('[data-testid="admin-progression-matrix"]')).toBeVisible();

    await expect(page.locator('[data-testid^="admin-world-"]')).toHaveCount(3);
    await expect(page.locator('[data-testid^="admin-stage-"]')).toHaveCount(15);
    await expect(page.locator('[data-testid="admin-etudes-section"]')).toBeVisible();

    // Verify matrix cell jump target exists and is clickable
    await page.locator('[data-testid="matrix-cell-duet-courage-fanfare-3"]').click();
    await expect(page.locator('[data-testid="admin-stage-duet-courage-fanfare-3"]')).toBeVisible();

    // 3. Verify filters: World filter -> World 1 only (5 stages, 0 etudes)
    await page.locator('[data-testid="filter-world-sparkling-prism-march"]').click();
    await expect(page.locator('[data-testid^="admin-world-"]')).toHaveCount(1);
    await expect(page.locator('[data-testid^="admin-stage-"]')).toHaveCount(5);
    await expect(page.locator('[data-testid="admin-etudes-section"]')).toHaveCount(0);

    // Pillar filter -> Trumpet only (1 exercise per stage = 5 total)
    await page
      .locator('[data-testid="filter-pillar"]')
      .getByText('Trumpet', { exact: true })
      .click();
    await expect(page.locator('[data-testid^="admin-exercise-"]')).toHaveCount(5);

    // Fingerings preview toggle OFF removes (open 0) / (1-2) from Stage 1 trumpet coach tip
    const s1Trumpet = page.locator('[data-testid="admin-exercise-march-s1-trumpet"]');
    await expect(s1Trumpet).toContainText('(open 0)');
    await page.locator('[data-testid="preview-fingerings-toggle"]').click();
    await expect(s1Trumpet).not.toContainText('(open 0)');
    await page.locator('[data-testid="preview-fingerings-toggle"]').click();
    await expect(s1Trumpet).toContainText('(open 0)');

    // Audio Listen <-> Stop toggle works cleanly
    const listenBtn = page.locator('[data-testid="admin-listen-march-s1-trumpet"]');
    await listenBtn.click();
    await expect(listenBtn).toContainText('Stop');
    await listenBtn.click();
    await expect(listenBtn).toContainText('Listen');

    // Reset filters to All + Both and verify full 15-stage view has zero horizontal overflow
    const filterPillar = page.locator('[data-testid="filter-pillar"]');
    await filterPillar.scrollIntoViewIfNeeded();
    await filterPillar.getByText('Both', { exact: true }).click();
    await page.locator('[data-testid="filter-world-all"]').click();
    await expect(page.locator('[data-testid^="admin-stage-"]')).toHaveCount(15);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 2,
    );
    expect(overflow, '/admin should have zero horizontal viewport overflow').toBe(true);

    // Filter to World 1 (keeps header, KPIs, 3-world chart, 3x5 matrix, filters, and all 5 stages x 2 scores) for fast axe-core scans in ja & en
    await page.locator('[data-testid="filter-world-sparkling-prism-march"]').click();
    await expect(page.locator('[data-testid^="admin-stage-"]')).toHaveCount(5);

    const localeToggle = page.locator('[data-testid="admin-locale-toggle"]');
    await localeToggle.scrollIntoViewIfNeeded();
    await localeToggle.getByText('日本語', { exact: true }).click();
    await expect(page.locator('[data-testid="admin-back-link"]')).toContainText('アプリへもどる');
    await expectNoBlockingAxeViolations(page, '/admin (ja)');

    await localeToggle.scrollIntoViewIfNeeded();
    await localeToggle.getByText('EN', { exact: true }).click();
    await expectNoBlockingAxeViolations(page, '/admin (en)');

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('switches featured instrument between Trumpet, Harp, and Voice in Settings and adapts stage, tuner, companion pad, and album', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);

    await page.goto('/?lang=en');
    await waitForHydratedScore(page, 'map-score-preview');

    // 1. Open Settings: Trumpet is default, Fingerings switch is visible, zero horizontal overflow
    await page.locator('[data-testid="settings-button"]').click();
    const instPicker = page.locator('[data-testid="setting-instrument"]');
    await expect(instPicker).toBeVisible();
    await expect(page.locator('[data-testid="setting-fingerings"]')).toBeVisible();

    const settingsNoOverflow = await page.evaluate(() => {
      const shell = document.querySelector('onpu-app-shell');
      const body = shell?.shadowRoot?.querySelector('.settings-body') as HTMLElement | null;
      return body ? body.scrollWidth <= body.clientWidth + 2 : false;
    });
    expect(
      settingsNoOverflow,
      'Settings dialog with instrument picker should not overflow horizontally',
    ).toBe(true);

    // 2. Switch to Harp -> fingerings switch hides immediately
    await instPicker.scrollIntoViewIfNeeded();
    await instPicker.getByText('Harp', { exact: true }).click();
    await expect(page.locator('[data-testid="setting-fingerings"]')).toHaveCount(0);

    // Close Settings dialog
    await page.keyboard.press('Escape');
    await expect(instPicker).toBeHidden();

    // 3. Enter Harp Focused Game Arena via Prism Album
    await page.locator('#tab-album').click();
    await page.locator('[data-testid="album-practice-trumpet"]').click();
    await waitForHydratedScore(page, 'score-stage');

    await expect(page.locator('[data-testid="score-stage"]')).toContainText('Concert C (Harp)');
    await expect(page.locator('[data-testid="score-stage"] .lane-fingering')).toHaveCount(0);
    await expect(page.locator('[data-testid="record-button"]')).toContainText('Start / Pluck!');

    // Pitch ribbon shows Concert C4 (for written C4) with zero valve chips
    const pitchRibbon = page.locator('[data-testid="pitch-ribbon"]');
    await expect(pitchRibbon).toBeVisible();
    await expect(pitchRibbon).toContainText('Concert C4');
    await expect(pitchRibbon.locator('.valve-chip')).toHaveCount(0);

    // <onpu-instrument-pad mode="harp"> replaces <onpu-trumpet-valves>
    const instrumentPad = page.locator('[data-testid="instrument-pad"]');
    await expect(instrumentPad).toBeVisible();
    await expect(instrumentPad).toHaveAttribute('mode', 'harp');
    await expect(page.locator('[data-testid="trumpet-valves"]')).toHaveCount(0);
    await expect(instrumentPad).toContainText('Red = C');
    await expect(instrumentPad).toContainText('Blue = F');

    // Click a Harp string note tile to verify reference preview works cleanly
    await instrumentPad.locator('button.note-btn').first().click();

    // Floating Pipon tip omits trumpet valve numbers
    const pipon = page.locator('onpu-mascot-coach').first();
    if (await pipon.isVisible()) {
      await expect(pipon).not.toContainText('(open 0)');
    }

    await expectNoBlockingAxeViolations(page, 'Harp Game Arena (en)');

    // 4. Switch to Voice from inside the Game Arena via Settings
    await page.locator('[data-testid="settings-button"]').click();
    await expect(page.locator('[data-testid="setting-fingerings"]')).toHaveCount(0);
    await instPicker.scrollIntoViewIfNeeded();
    await instPicker.getByText('Voice', { exact: true }).click();
    await page.keyboard.press('Escape');
    await expect(instPicker).toBeHidden();

    await expect(page.locator('[data-testid="score-stage"]')).toContainText('Concert C (Voice)');
    await expect(page.locator('[data-testid="record-button"]')).toContainText('Start / Sing!');
    await expect(instrumentPad).toHaveAttribute('mode', 'voice');
    await instrumentPad.locator('button.note-btn').nth(2).click();

    // Silent/Quiet Tap practice has been removed: the Voice track is mic-only
    await expect(page.locator('[data-testid="quiet-mode-toggle"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="pitch-ribbon"]')).toBeVisible();

    await expectNoBlockingAxeViolations(page, 'Voice Game Arena (en)');

    // 5. Return to Map and verify Prism Album reflects Voice labels
    await page.locator('[data-testid="back-to-map-button"]').click();
    await page.locator('#tab-album').click();
    const albumView = page.locator('[data-testid="album-view"]');
    await expect(albumView).toContainText('Voice Gem');
    await expect(albumView).toContainText('Practice Voice');
    await expect(
      albumView.locator('.fluency-card[data-pillar="trumpet"] en-progress-bar'),
    ).toHaveAttribute('label', 'Vocal Pitch & Tone');

    // 6. Reload and confirm Voice preference persisted from IndexedDB, then switch back to Trumpet
    await page.reload();
    await waitForHydratedScore(page, 'map-score-preview');

    await page.locator('[data-testid="settings-button"]').click();
    await expect(page.locator('[data-testid="setting-fingerings"]')).toHaveCount(0);
    await instPicker.scrollIntoViewIfNeeded();
    await instPicker.getByText('Trumpet', { exact: true }).click();
    await expect(page.locator('[data-testid="setting-fingerings"]')).toBeVisible();
    await page.keyboard.press('Escape');

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('centers pitch needle at rest, exposes per-channel audio level sliders in Settings, uses natural timing copy, and renders playful keepsake cards', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);

    await page.goto('/?lang=en');
    await waitForHydratedScore(page, 'map-score-preview');

    // 1. Settings Audio Mixer: all 4 sliders visible, interactive, and zero horizontal overflow
    await page.locator('[data-testid="settings-button"]').click();
    const mixer = page.locator('[data-testid="setting-audio-mixer"]');
    await expect(mixer).toBeVisible();
    for (const id of ['volume-playback', 'volume-backing', 'volume-metronome', 'volume-sfx']) {
      await expect(page.locator(`[data-testid="${id}"]`)).toBeVisible();
    }
    const metroSlider = page.locator('[data-testid="volume-metronome"]');
    await metroSlider.locator('input[type="range"]').fill('60');
    await metroSlider.locator('input[type="range"]').dispatchEvent('change');
    await expect(metroSlider).toHaveAttribute('value-text', '60%');

    const settingsNoOverflow = await page.evaluate(() => {
      const shell = document.querySelector('onpu-app-shell');
      const body = shell?.shadowRoot?.querySelector('.settings-body') as HTMLElement | null;
      return body ? body.scrollWidth <= body.clientWidth + 2 : false;
    });
    expect(settingsNoOverflow, 'Settings with Audio Mixer should not overflow horizontally').toBe(
      true,
    );
    await page.keyboard.press('Escape');

    // 2. Launch Trumpet track via Prism Album and verify pitch ribbon needle is pixel-centered at rest
    await page.locator('#tab-album').click();
    await page.locator('[data-testid="album-practice-trumpet"]').click();
    await waitForHydratedScore(page, 'score-stage');

    await expect(page.locator('[data-testid="pitch-ribbon"]')).toBeVisible();
    const centerDeltaPx = await page.evaluate(() => {
      const shell = document.querySelector('onpu-app-shell');
      const ribbon = shell?.shadowRoot?.querySelector('onpu-pitch-ribbon');
      const track = ribbon?.shadowRoot?.querySelector('.meter-track') as HTMLElement | null;
      const needle = ribbon?.shadowRoot?.querySelector('.needle') as HTMLElement | null;
      if (!track || !needle) return 999;
      const tr = track.getBoundingClientRect();
      const nr = needle.getBoundingClientRect();
      const trackCenter = tr.left + tr.width / 2;
      const needleCenter = nr.left + nr.width / 2;
      return Math.abs(needleCenter - trackCenter);
    });
    expect(
      centerDeltaPx,
      'Pitch ribbon needle should be mathematically centered at rest',
    ).toBeLessThanOrEqual(1.5);

    // 3. Return to the Stage 1 clap track, complete a quick take, verify zero raw 'ms' in Victory Curtain, and save a Keepsake
    await page.locator('[data-testid="back-to-map-button"]').click();
    await page.locator('[data-testid="quest-map"] button.node-btn').first().click();
    await waitForHydratedScore(page, 'score-stage');
    await dismissPiponIfMobile(page);
    await page.locator('[data-testid="record-button"]').click();
    await page.locator('[data-testid="rhythm-pad"] button.pad-shell').click();
    await finishTakeNow(page);

    const victoryModal = page.locator('[data-testid="victory-modal"]');
    await expect(victoryModal.locator('dialog')).toBeVisible();
    const timingFeel = victoryModal.locator('[data-testid="victory-timing-feel"]');
    await expect(timingFeel).toBeVisible();
    await expect(timingFeel).not.toContainText('ms');

    await victoryModal.locator('[data-testid="pin-keepsake-button"]').click();
    await page.keyboard.press('Escape');

    // 4. Verify playful Keepsake Charm card renders in Prism Album
    await page.locator('[data-testid="back-to-map-button"]').click();
    await page.locator('#tab-album').click();
    await expect(page.locator('[data-testid="keepsake-grid"]')).toBeVisible();
    await expect(page.locator('[data-testid="keepsake-card"]').first()).toBeVisible();

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('shows persistent HUD Next Stage button once Stage 2 unlocks and centers score stage', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    await page.goto('/?lang=en');
    await waitForHydratedScore(page, 'map-score-preview');

    // Enter World 1 Stage 1
    await page.locator('[data-testid="quest-map"] button.node-btn').first().click();
    await waitForHydratedScore(page, 'score-stage');

    // Stage 2 is not unlocked yet -> HUD Next Stage button is hidden
    await expect(page.locator('[data-testid="hud-next-stage-button"]')).toHaveCount(0);

    // Verify center/center container wraps the score stage
    await expect(page.locator('[data-testid="arena-stage-center"]')).toBeVisible();

    // Complete Stage 1 with accurate claps to unlock Stage 2
    await dismissPiponIfMobile(page);
    await page.locator('[data-testid="record-button"]').click();
    await page.waitForTimeout(250);
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Space');
      await page.waitForTimeout(160);
    }
    await finishTakeNow(page);

    const victoryModal = page.locator('[data-testid="victory-modal"]');
    await expect(victoryModal.locator('dialog')).toBeVisible();

    // Dismiss the Victory Modal and verify HUD Next Stage button stays visible if Stage 2 unlocked
    await page.keyboard.press('Escape');
    await expect(victoryModal).toHaveCount(0);

    // Ensure Stage 2 is unlocked via store if random timing didn't hit 100%, or verify if already unlocked
    const hudNextVisible = await page.locator('[data-testid="hud-next-stage-button"]').isVisible();
    if (!hudNextVisible) {
      await page.evaluate(() => {
        const shell = document.querySelector('onpu-app-shell') as
          | (HTMLElement & {
              store?: { markStageCompleted: (id: string, stage: number, pillar: string) => void };
            })
          | null;
        shell?.store?.markStageCompleted('sparkling-prism-march', 1, 'rhythm-reading');
      });
    }

    const hudNextBtn = page.locator('[data-testid="hud-next-stage-button"]');
    await expect(hudNextBtn).toBeVisible();
    await expect(hudNextBtn).toContainText('Next Stage');

    // Clicking persistent HUD Next Stage button advances cleanly to Stage 2
    await hudNextBtn.click();
    await waitForHydratedScore(page, 'score-stage');
    await expect(page.locator('[data-testid="stage-title-pill"]')).toContainText('Stage 2');

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });
});

test.describe('First-run Introduction Modal', () => {
  test('auto-opens on first visit, lets user pick instrument, persists across reload, passes axe-core, and retriggers from Settings', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    await page.goto('/?lang=en');
    await waitForHydratedScore(page, 'map-score-preview');

    // 1. Intro modal auto-opens on fresh visit
    const introModal = page.locator('[data-testid="intro-modal"]');
    await expect(introModal.locator('dialog')).toBeVisible();
    await expect(introModal).toContainText("Welcome to Sakiko's Music Notes!");

    // 2. axe-core scan while intro modal is open
    const axeResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(axeResults.violations).toEqual([]);

    // 3. Pick Harp inside the intro modal and click Start Your Adventure
    await introModal.locator('[data-testid="intro-instrument-harp"]').click();
    await expect(introModal.locator('[data-testid="intro-instrument-harp"]')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await introModal.locator('[data-testid="intro-start-button"]').click();
    await expect(introModal).toHaveCount(0);

    // 4. Verify localStorage persisted seen state and stays closed on reload
    const seenFlag = await page.evaluate(() =>
      window.localStorage.getItem('sakiko-onpu-intro-seen'),
    );
    expect(seenFlag).toBe('true');

    await page.reload();
    await waitForHydratedScore(page, 'map-score-preview');
    await expect(page.locator('[data-testid="intro-modal"]')).toHaveCount(0);

    // 5. Retrigger intro modal from Settings -> Show Guide
    await page.locator('[data-testid="settings-button"]').click();
    const replayIntroBtn = page.locator('[data-testid="replay-intro-button"]');
    await replayIntroBtn.scrollIntoViewIfNeeded();
    await expect(replayIntroBtn).toBeVisible();
    await replayIntroBtn.click();

    await expect(page.locator('[data-testid="intro-modal"] dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-testid="intro-modal"]')).toHaveCount(0);

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });
});

test.describe('Stage Concept Intro Modal', () => {
  test('auto-opens on first entry to a stage with new concepts, passes axe-core, remembers seen state, and reopens from HUD Guide button', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    await page.addInitScript(() => {
      window.localStorage.setItem('sakiko-onpu-intro-seen', 'true');
    });

    await page.goto('/?lang=en');
    await waitForHydratedScore(page, 'map-score-preview');

    // Enter Stage 1 for the first time -> stage intro modal opens automatically
    await dismissPiponIfMobile(page);
    await page.locator('[data-testid="map-play-cta"]').click();
    await expect(page.locator('[data-testid="practice-view"]')).toBeVisible();
    await waitForHydratedScore(page, 'score-stage');

    const stageIntro = page.locator('[data-testid="stage-intro-modal"]');
    await expect(stageIntro.locator('dialog')).toBeVisible();
    await expect(stageIntro).toContainText('New in this stage');
    await expect(
      stageIntro.locator('[data-testid="stage-intro-new-list"] li').first(),
    ).toBeVisible();

    // While stage intro is open, floating Pipon is hidden and Record button is disabled
    await expect(page.locator('onpu-mascot-coach[floating]')).toHaveCount(0);
    await expect(page.locator('[data-testid="record-button"] button')).toBeDisabled();

    // axe-core accessibility check while stage intro modal is open
    const axeResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(axeResults.violations).toEqual([]);

    // Start dismisses the modal, enables Record, and reveals Stage Pipon
    await stageIntro.locator('[data-testid="stage-intro-start"]').click();
    await expect(stageIntro).toHaveCount(0);
    await expect(page.locator('[data-testid="record-button"] button')).toBeEnabled();
    await expect(page.locator('onpu-mascot-coach[floating][tip-id^="stage-"]')).toBeVisible();
    await dismissPiponIfMobile(page);

    // Return to map and re-enter Stage 1 -> does not reopen automatically
    await page.locator('[data-testid="back-to-map-button"]').click();
    await expect(page.locator('[data-testid="map-play-cta"]')).toBeVisible();
    await page.locator('[data-testid="map-play-cta"]').click();
    await waitForHydratedScore(page, 'score-stage');
    await expect(stageIntro).toHaveCount(0);

    // Reopen manually from the HUD Guide button and dismiss via Escape
    await page.locator('[data-testid="stage-intro-button"]').click();
    await expect(stageIntro.locator('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(stageIntro).toHaveCount(0);

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });
});

test.describe('OS-Preference Dark Theme', () => {
  test('applies En Reve paired dark tokens via prefers-color-scheme: dark while keeping score paper ivory', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    await page.addInitScript(() => {
      window.localStorage.setItem('sakiko-onpu-intro-seen', 'true');
    });
    await page.emulateMedia({ colorScheme: 'dark' });

    await page.goto('/?lang=en');
    await waitForHydratedScore(page, 'map-score-preview');

    const tokens = await page.evaluate(() => {
      const style = getComputedStyle(document.documentElement);
      return {
        onpuPaper: style.getPropertyValue('--onpu-paper').trim().toUpperCase(),
        onpuScorePaper: style.getPropertyValue('--onpu-score-paper').trim().toUpperCase(),
        inkOnRainbow: style.getPropertyValue('--onpu-ink-on-rainbow').trim().toUpperCase(),
        colorScheme: style.colorScheme,
      };
    });

    expect(tokens.onpuPaper).toBe('#1A1228');
    expect(tokens.onpuScorePaper).toBe('#FFFBF4');
    expect(tokens.inkOnRainbow).toBe('#3D2638');
    expect(tokens.colorScheme).toContain('dark');

    // 1. Quest Map (includes world cards, spotlight card, floating Pipon, rainbow badges)
    const mapAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(mapAxe.violations, 'Quest Map dark mode contrast').toEqual([]);

    // 2. Stage Concept Guide Modal in dark mode -> then Stage Arena
    await dismissPiponIfMobile(page);
    await page.locator('[data-testid="map-play-cta"]').click();
    await waitForHydratedScore(page, 'score-stage');
    const stageIntro = page.locator('[data-testid="stage-intro-modal"]');
    if ((await stageIntro.count()) > 0) {
      await expect(stageIntro.locator('dialog')).toBeVisible();
      const guideAxe = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      expect(guideAxe.violations, 'Stage Guide modal dark mode contrast').toEqual([]);
      await stageIntro.locator('[data-testid="stage-intro-start"]').click();
    }
    const stageAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(stageAxe.violations, 'Stage Arena dark mode contrast').toEqual([]);

    // 3. Return to Map -> Clap Dojo & Prism Album
    await dismissPiponIfMobile(page);
    await page.locator('[data-testid="back-to-map-button"]').click();
    await page.locator('#tab-rhythm-studio').click();
    const dojoAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(dojoAxe.violations, 'Clap Dojo dark mode contrast').toEqual([]);

    await page.locator('#tab-album').click();
    const albumAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(albumAxe.violations, 'Prism Album dark mode contrast').toEqual([]);

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('persists ?lang=en across reloads, keeps Settings icon visible top-right, puts HUD pills on one row, scrolls Quest Map, and fits 3-column Stage Arena on one mobile screen', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    await page.addInitScript(() => {
      window.localStorage.setItem('sakiko-onpu-intro-seen', 'true');
    });
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.setViewportSize({ width: 390, height: 844 });

    // 1. Load /?lang=en then navigate to bare / -> English persists!
    await page.goto('/?lang=en');
    await waitForHydratedScore(page, 'map-score-preview');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');

    await page.goto('/');
    await waitForHydratedScore(page, 'map-score-preview');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('h1.brand-title')).toContainText("Sakiko's Notes");

    // 2. Settings icon is rendered visibly in slot="prefix" and pinned in the top-right corner
    const headerGeom = await page.evaluate(() => {
      const shell = document.querySelector('onpu-app-shell');
      const root = shell?.shadowRoot;
      const settingsBtn = root?.querySelector('[data-testid="settings-button"]');
      const gearSvg = settingsBtn?.querySelector('svg');
      const pills = Array.from(root?.querySelectorAll('.adventure-hud .hud-pill') ?? []);
      return {
        settingsRect: settingsBtn?.getBoundingClientRect().toJSON() ?? null,
        gearRect: gearSvg?.getBoundingClientRect().toJSON() ?? null,
        pillTops: pills.map((p) => p.getBoundingClientRect().top),
      };
    });

    expect(headerGeom.gearRect).not.toBeNull();
    expect(headerGeom.gearRect.width).toBeGreaterThanOrEqual(16);
    expect(headerGeom.gearRect.height).toBeGreaterThanOrEqual(16);
    expect(headerGeom.settingsRect.right).toBeGreaterThan(310);
    expect(headerGeom.settingsRect.top).toBeLessThan(72);

    // All 4 user metadata pills sit on a single horizontal row
    expect(headerGeom.pillTops.length).toBe(4);
    const minTop = Math.min(...headerGeom.pillTops);
    const maxTop = Math.max(...headerGeom.pillTops);
    expect(maxTop - minTop, 'All 4 HUD pills should sit on one single row').toBeLessThanOrEqual(4);

    // 3. Page itself scrolls vertically (enabling mobile browser chrome collapse), 3 worlds sit on one row, and .map-banner is sticky
    const mapMetrics = await page.evaluate(() => {
      const shell = document.querySelector('onpu-app-shell');
      const tabs = shell?.shadowRoot?.querySelector('en-tabs.nav-tabs');
      const panels = tabs?.shadowRoot?.querySelector('[part="panels"]') as HTMLElement | null;
      const questMap = shell?.shadowRoot?.querySelector('onpu-quest-map');
      const worldCards = Array.from(
        questMap?.shadowRoot?.querySelectorAll('button.world-card') ?? [],
      );
      const banner = questMap?.shadowRoot?.querySelector('.map-banner') as HTMLElement | null;
      const doc = document.documentElement;
      const canScrollPage = doc.scrollHeight > window.innerHeight + 20;
      window.scrollTo(0, 140);
      const movedPage = window.scrollY > 0;
      window.scrollTo(0, 0);
      const panelsOverflowY = panels ? window.getComputedStyle(panels).overflowY : '';
      return {
        canScrollPage,
        movedPage,
        panelsOverflowY,
        worldTops: worldCards.map((c) => c.getBoundingClientRect().top),
        bannerPosition: banner ? window.getComputedStyle(banner).position : '',
      };
    });
    expect(mapMetrics.canScrollPage, 'Document should be vertically scrollable on mobile').toBe(
      true,
    );
    expect(mapMetrics.movedPage, 'Window itself should scroll rather than an inner box').toBe(true);
    expect(
      mapMetrics.panelsOverflowY,
      'Tab panels should not trap vertical scrolling inside an inner container',
    ).not.toBe('auto');
    expect(mapMetrics.panelsOverflowY).not.toBe('scroll');
    expect(mapMetrics.worldTops.length).toBe(3);
    expect(
      Math.max(...mapMetrics.worldTops) - Math.min(...mapMetrics.worldTops),
      'All 3 World buttons should sit on one compact horizontal row on mobile',
    ).toBeLessThanOrEqual(2);
    expect(mapMetrics.bannerPosition, 'Map banner should stay sticky on scroll').toBe('sticky');

    // 4. Enter Stage Arena (Clap track): dismiss Stage Guide if shown, verify single-screen fit, 100% centered Play orb & zero-shift Play -> Tap swap
    await dismissPiponIfMobile(page);
    await page.locator('[data-testid="map-play-cta"]').click();
    await waitForHydratedScore(page, 'score-stage');
    const stageIntro = page.locator('[data-testid="stage-intro-modal"]');
    if ((await stageIntro.count()) > 0) {
      await stageIntro.locator('[data-testid="stage-intro-start"]').click();
      await expect(stageIntro).toHaveCount(0);
    }
    await dismissPiponIfMobile(page);

    await expect(page.locator('[data-testid="stop-button"]')).toHaveCount(0);
    await expect(page.locator('[data-testid="rhythm-pad"]')).toHaveCount(0);

    const clapLayout = await page.evaluate(() => {
      const shell = document.querySelector('onpu-app-shell');
      const root = shell?.shadowRoot;
      const left = root?.querySelector('[data-testid="hud-bottom-left"]')?.getBoundingClientRect();
      const center = root
        ?.querySelector('[data-testid="hud-bottom-center"]')
        ?.getBoundingClientRect();
      const orb = root?.querySelector('[data-testid="record-button"]')?.getBoundingClientRect();
      const transport = root?.querySelector('.hud-transport-row')?.getBoundingClientRect();
      const right = root
        ?.querySelector('[data-testid="hud-bottom-right"]')
        ?.getBoundingClientRect();
      const hud = root?.querySelector('.arena-bottom-hud')?.getBoundingClientRect();
      return {
        left: left?.toJSON() ?? null,
        center: center?.toJSON() ?? null,
        orb: orb?.toJSON() ?? null,
        transport: transport?.toJSON() ?? null,
        right: right?.toJSON() ?? null,
        hudBottom: hud?.bottom ?? 9999,
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      };
    });

    expect(clapLayout.scrollWidth).toBeLessThanOrEqual(clapLayout.innerWidth);
    expect(
      clapLayout.hudBottom,
      'Stage Arena should fit within 844px mobile viewport',
    ).toBeLessThanOrEqual(845);
    expect(clapLayout.left.right).toBeLessThanOrEqual(clapLayout.center.left + 2);
    expect(clapLayout.center.right).toBeLessThanOrEqual(clapLayout.transport.left + 2);
    const orbCenterX = clapLayout.orb.left + clapLayout.orb.width / 2;
    expect(
      Math.abs(orbCenterX - clapLayout.innerWidth / 2),
      'Middle Play orb should be 100% horizontally centered in the mobile viewport',
    ).toBeLessThanOrEqual(2);

    // Click Play -> swaps to Tap orb in exact same spot with Stop button visible
    await page.locator('[data-testid="record-button"]').click();
    await expect(page.locator('[data-testid="rhythm-pad"]')).toBeVisible();
    await expect(page.locator('[data-testid="stop-button"]')).toBeVisible();
    const tapOrb = await page.locator('[data-testid="rhythm-pad"] button.pad-shell').boundingBox();
    expect(Math.abs((tapOrb?.x ?? 0) - clapLayout.orb.left)).toBeLessThanOrEqual(2);
    expect(Math.abs((tapOrb?.y ?? 0) - clapLayout.orb.top)).toBeLessThanOrEqual(2);
    await page.locator('[data-testid="stop-button"]').click();
    await expect(page.locator('[data-testid="stop-button"]')).toHaveCount(0);

    // 5. Launch Instrument track via Prism Album -> horizontal pitch ribbon on mobile, vertical on desktop
    await page.locator('[data-testid="back-to-map-button"]').click();
    await page.locator('#tab-album').click();
    await page.locator('[data-testid="album-practice-trumpet"]').click();
    await waitForHydratedScore(page, 'score-stage');
    if ((await stageIntro.count()) > 0) {
      await stageIntro.locator('[data-testid="stage-intro-start"]').click();
      await expect(stageIntro).toHaveCount(0);
    }
    await dismissPiponIfMobile(page);

    const pitchRibbon = page.locator('[data-testid="pitch-ribbon"]');
    await expect(pitchRibbon).toHaveAttribute('orientation', 'horizontal');
    const pitchGeom = await page.evaluate(() => {
      const shell = document.querySelector('onpu-app-shell');
      const ribbon = shell?.shadowRoot?.querySelector('onpu-pitch-ribbon');
      const bar = shell?.shadowRoot
        ?.querySelector('[data-testid="hud-bottom-right"]')
        ?.getBoundingClientRect();
      const card = ribbon?.shadowRoot?.querySelector('.ribbon-card')?.getBoundingClientRect();
      const track = ribbon?.shadowRoot?.querySelector('.meter-track')?.getBoundingClientRect();
      const needle = ribbon?.shadowRoot?.querySelector('.needle')?.getBoundingClientRect();
      if (!track || !needle || !bar || !card) return null;
      return {
        isHorizontal: track.width > track.height,
        xDelta: Math.abs(needle.left + needle.width / 2 - (track.left + track.width / 2)),
        fitsInBar: card.top >= bar.top - 1 && card.bottom <= bar.bottom + 1,
      };
    });
    expect(pitchGeom?.isHorizontal, 'Pitch accuracy track should be horizontal on mobile').toBe(
      true,
    );
    expect(pitchGeom?.fitsInBar, 'Compact pitch ribbon should fit inside the 66px bottom bar').toBe(
      true,
    );
    expect(
      pitchGeom?.xDelta,
      'Horizontal pitch needle should be centered at rest',
    ).toBeLessThanOrEqual(1.5);

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('shows Service Worker update-available toast with Reload action and advances frontier PLAY! sticker to Stage 2 once Stage 1 clears', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    await page.addInitScript(() => {
      window.localStorage.setItem('sakiko-onpu-intro-seen', 'true');
      window.localStorage.setItem(
        'sakiko-onpu-stage-intros-seen',
        JSON.stringify(['prism-march:1', 'prism-march:2']),
      );
    });
    await page.goto('/?lang=en');
    await waitForHydratedScore(page, 'map-concept-preview');

    // 1. Service Worker update-available UI surfaces on demand and invokes applyUpdate on Reload
    await expect(page.locator('[data-testid="sw-update-toast"]')).toHaveCount(0);
    await page.evaluate(() => {
      (window as unknown as { __swApplyCount?: number }).__swApplyCount = 0;
      window.dispatchEvent(
        new CustomEvent('onpu-sw-update-available', {
          detail: {
            applyUpdate: () => {
              (window as unknown as { __swApplyCount?: number }).__swApplyCount =
                ((window as unknown as { __swApplyCount?: number }).__swApplyCount ?? 0) + 1;
            },
          },
        }),
      );
    });

    const swToast = page.locator('[data-testid="sw-update-toast"]');
    const reloadBtn = page.locator('[data-testid="sw-update-reload"]');
    await expect(swToast).toBeVisible();
    await expect(swToast).toContainText('update is available');
    await expect(reloadBtn).toBeVisible();
    await expectNoBlockingAxeViolations(page, 'Service Worker Update Available Toast');

    await reloadBtn.click();
    const applyCount = await page.evaluate(
      () => (window as unknown as { __swApplyCount?: number }).__swApplyCount ?? 0,
    );
    expect(applyCount).toBe(1);

    // 2. Clear Stage 1 -> return to Quest Map -> PLAY! sticker hovers on Stage 2 (not completed Stage 1)
    await dismissPiponIfMobile(page);
    await page.locator('[data-testid="map-play-cta"]').click();
    await waitForHydratedScore(page, 'score-stage');
    const stageIntro = page.locator('[data-testid="stage-intro-modal"]');
    if ((await stageIntro.count()) > 0) {
      await stageIntro.locator('[data-testid="stage-intro-start"]').click();
      await expect(stageIntro).toHaveCount(0);
    }
    await dismissPiponIfMobile(page);

    await page.locator('[data-testid="record-button"]').click();
    await page.waitForTimeout(200);
    await page.keyboard.press('Space');
    await finishTakeNow(page);
    await expect(page.locator('[data-testid="victory-modal"] dialog')).toBeVisible();
    await page.keyboard.press('Escape');

    // Ensure Stage 1 has a deterministic 3-star clear so Stage 2 is unlocked
    await page.evaluate(() => {
      const shell = document.querySelector('onpu-app-shell') as
        | (HTMLElement & {
            store?: {
              markStageCompleted: (songId: string, stage: 1, pillar: 'rhythm-reading') => void;
              recordTakeReward: (input: {
                key: string;
                kind: 'song-stage';
                accuracyScore: number;
                restOrTieErrors: number;
                maxCombo: number;
              }) => unknown;
            };
          })
        | null;
      shell?.store?.markStageCompleted('sparkling-prism-march', 1, 'rhythm-reading');
      shell?.store?.recordTakeReward({
        key: 'sparkling-prism-march:1:rhythm',
        kind: 'song-stage',
        accuracyScore: 0.96,
        restOrTieErrors: 0,
        maxCombo: 8,
      });
    });

    await page.locator('[data-testid="back-to-map-button"]').click();
    await waitForHydratedScore(page, 'map-concept-preview');

    const questMap = page.locator('[data-testid="quest-map"]');
    await expect(questMap.locator('.stage-station[data-stage="1"] .play-sticker')).toHaveCount(0);
    await expect(questMap.locator('.stage-station[data-stage="2"] .play-sticker')).toBeVisible();

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('hydrates static ja-prerendered DSD cleanly when client locale is en (no double content or hydration errors)', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    await page.addInitScript(() => {
      window.localStorage.setItem('sakiko-onpu-locale', 'en');
      window.localStorage.setItem('sakiko-onpu-intro-seen', 'true');
    });

    // Server receives no onpu_lang cookie and no ?lang=en query -> serves initial-locale="ja" DSD,
    // matching GitHub Pages static prerendering while the browser has saved locale="en".
    await page.goto('/');
    await waitForHydratedScore(page, 'map-concept-preview');

    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('h1.brand-title')).toContainText("Sakiko's Notes");

    const domCounts = await page.evaluate(() => {
      const shell = document.querySelector('onpu-app-shell');
      const sr = shell?.shadowRoot;
      return {
        headers: sr?.querySelectorAll('header').length ?? 0,
        mains: sr?.querySelectorAll('main').length ?? 0,
        questMaps: sr?.querySelectorAll('onpu-quest-map').length ?? 0,
        enTabs: sr?.querySelectorAll('en-tabs').length ?? 0,
      };
    });

    expect(domCounts, 'Hydrated shadow DOM must not duplicate SSR content').toEqual({
      headers: 1,
      mains: 1,
      questMaps: 1,
      enTabs: 1,
    });
    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('renders edge-to-edge html background, unified jewel orb across states, and metronome red LED controlled by settings', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => {
      window.localStorage.setItem('sakiko-onpu-intro-seen', 'true');
      window.localStorage.setItem(
        'sakiko-onpu-stage-intros-seen',
        JSON.stringify(['sparkling-prism-march:1']),
      );
    });

    await page.goto('/?lang=en');
    await waitForHydratedScore(page, 'map-concept-preview');

    // 1. Edge-to-edge viewport background texture on <html> with transparent body & shell host
    const bgState = await page.evaluate(() => {
      const htmlStyle = getComputedStyle(document.documentElement);
      const bodyStyle = getComputedStyle(document.body);
      const shell = document.querySelector('onpu-app-shell');
      const shellStyle = shell ? getComputedStyle(shell) : null;
      return {
        htmlBgImage: htmlStyle.backgroundImage,
        bodyBgColor: bodyStyle.backgroundColor,
        shellBgColor: shellStyle?.backgroundColor ?? '',
      };
    });
    expect(bgState.htmlBgImage).toContain('radial-gradient');
    expect(bgState.bodyBgColor).toBe('rgba(0, 0, 0, 0)');
    expect(bgState.shellBgColor).toBe('rgba(0, 0, 0, 0)');

    // 2. Dismiss floating Pipon if present, enter Stage 1, and inspect idle jewel orb + red metronome LED
    const piponDismiss = page.locator('[data-testid="pipon-float-layer"] .dismiss-btn');
    if (await piponDismiss.isVisible()) {
      await piponDismiss.click();
    }
    const mapOrbBottom = await page
      .locator('[data-testid="map-play-cta"] button')
      .evaluate((el) => Math.round(el.getBoundingClientRect().bottom));
    await page.locator('[data-testid="map-play-cta"]').click();
    await expect(page.locator('[data-testid="practice-view"]')).toBeVisible();
    await waitForHydratedScore(page, 'score-stage');

    const led = page.locator('[data-testid="metronome-led"]');
    await expect(led).toBeVisible();
    await expect(led).toHaveAttribute('data-enabled', 'true');
    await expect(led).toHaveAttribute('data-lit', 'false');

    const playOrb = page.locator('[data-testid="record-button"] button');
    await expect(playOrb).toBeVisible();
    const idleOrbMetrics = await playOrb.evaluate((el) => {
      const cs = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      return {
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        bottom: Math.round(rect.bottom),
        borderTopWidth: cs.borderTopWidth,
        borderTopColor: cs.borderTopColor,
        borderRadius: cs.borderRadius,
      };
    });
    expect(idleOrbMetrics.borderTopWidth).toBe('3px');
    expect(idleOrbMetrics.borderTopColor).toBe('rgb(255, 255, 255)');
    expect(idleOrbMetrics.width).toBe(idleOrbMetrics.height);
    expect(idleOrbMetrics.bottom).toBe(mapOrbBottom);

    // 3. Dismiss stage Pipon tip if present, then Start Stage -> Tap orb keeps matching jewel styling and red metronome LED flashes
    if (await piponDismiss.isVisible()) {
      await piponDismiss.click();
    }
    await playOrb.click();
    const tapPad = page.locator('[data-testid="rhythm-pad"] .pad-shell');
    await expect(tapPad).toBeVisible();
    const activeOrbMetrics = await tapPad.evaluate((el) => {
      const cs = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      const ring = el.querySelector('.ring-meter');
      const ringCs = ring ? getComputedStyle(ring) : null;
      return {
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        bottom: Math.round(rect.bottom),
        borderTopWidth: cs.borderTopWidth,
        borderTopColor: cs.borderTopColor,
        ringBorderWidth: ringCs?.borderTopWidth ?? '',
        ringBg: ringCs?.backgroundColor ?? '',
      };
    });
    expect(activeOrbMetrics.borderTopWidth).toBe('3px');
    expect(activeOrbMetrics.borderTopColor).toBe('rgb(255, 255, 255)');
    expect(activeOrbMetrics.ringBorderWidth).toBe('0px');
    expect(activeOrbMetrics.ringBg).toBe('rgba(0, 0, 0, 0)');
    expect(activeOrbMetrics.bottom).toBe(mapOrbBottom);
    expect(Math.abs(activeOrbMetrics.width - idleOrbMetrics.width)).toBeLessThanOrEqual(2);
    expect(Math.abs(activeOrbMetrics.height - idleOrbMetrics.height)).toBeLessThanOrEqual(2);

    // Wait for at least one lit pulse on the red metronome LED during count-in/playback
    await expect(led).toHaveAttribute('data-lit', 'true', { timeout: 3000 });

    // Stop playback
    await page.locator('[data-testid="stop-button"]').click();
    await expect(led).toHaveAttribute('data-lit', 'false');

    // 4. Open Settings, verify single scroll container (.en-overlay-body only), disable Metronome Flash Light, verify LED disables and stays unlit during playback
    await page.locator('[data-testid="settings-button"]').click();
    const dialog = page.locator('[data-testid="settings-dialog"]');
    await expect(dialog).toHaveAttribute('open', '');

    const scrollMetrics = await page.evaluate(() => {
      const shell = document.querySelector('onpu-app-shell');
      const enDialog = shell?.shadowRoot?.querySelector('en-dialog[data-testid="settings-dialog"]');
      const nativeDialog = enDialog?.shadowRoot?.querySelector('dialog');
      const overlayBody = enDialog?.shadowRoot?.querySelector('.en-overlay-body');
      const settingsBody = enDialog?.querySelector('.settings-body');
      const dialogStyle = nativeDialog ? getComputedStyle(nativeDialog) : null;
      const bodyStyle = overlayBody ? getComputedStyle(overlayBody) : null;
      return {
        dialogCanScrollY: nativeDialog
          ? nativeDialog.scrollHeight > nativeDialog.clientHeight
          : null,
        dialogOverscrollY: dialogStyle?.overscrollBehaviorY ?? null,
        bodyCanScrollY: overlayBody ? overlayBody.scrollHeight > overlayBody.clientHeight : null,
        bodyPosition: bodyStyle?.position ?? null,
        bodyOverscrollY: bodyStyle?.overscrollBehaviorY ?? null,
        settingsBodyOverflowY: settingsBody ? getComputedStyle(settingsBody).overflowY : null,
        htmlOverflow: getComputedStyle(document.documentElement).overflow,
      };
    });
    expect(scrollMetrics.dialogCanScrollY).toBe(false);
    expect(scrollMetrics.dialogOverscrollY).toBe('contain');
    expect(scrollMetrics.bodyCanScrollY).toBe(true);
    expect(scrollMetrics.bodyPosition).toBe('relative');
    expect(scrollMetrics.bodyOverscrollY).toBe('contain');
    expect(scrollMetrics.settingsBodyOverflowY).toBe('visible');
    expect(scrollMetrics.htmlOverflow).toBe('hidden');

    const scrollBeforeBackdropWheel = await page.evaluate(() => window.scrollY);
    await page.mouse.move(4, 400);
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(100);
    const scrollAfterBackdropWheel = await page.evaluate(() => window.scrollY);
    expect(scrollAfterBackdropWheel).toBe(scrollBeforeBackdropWheel);

    const flashSwitch = dialog.locator('[data-testid="setting-metronome-flash"]');
    await flashSwitch.scrollIntoViewIfNeeded();
    await flashSwitch.click();
    await dialog.locator('en-button[variant="primary"]', { hasText: 'Close' }).click();
    await expect(dialog.locator('dialog')).not.toBeVisible();
    expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe('');

    await expect(led).toHaveAttribute('data-enabled', 'false');
    await page.locator('[data-testid="listen-button"]').click();
    await page.waitForTimeout(450);
    await expect(led).toHaveAttribute('data-lit', 'false');
    await page.locator('[data-testid="stop-button"]').click();

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });
});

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
  test('hydrates Lit SSR + DSD Quest Map landing in ja (/) and en (/?lang=en) with Adventure HUD and live engraved score preview', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);

    await page.goto('/');
    await waitForHydratedScore(page, 'map-score-preview');

    await expect(page.locator('html')).toHaveAttribute('lang', 'ja');

    // Adventure HUD pills are visible with initial stats
    const hud = page.locator('[data-testid="adventure-hud"]');
    await expect(hud).toBeVisible();
    await expect(page.locator('[data-testid="hud-streak"]')).toContainText('0日');
    await expect(page.locator('[data-testid="hud-stars"]')).toContainText('0 /');
    await expect(page.locator('[data-testid="hud-daily-xp"]')).toContainText('0 / 50 XP');
    await expect(page.locator('[data-testid="hud-rank"]')).toBeVisible();

    // Quest Map renders 3 Episode world cards & 5 stage nodes
    const questMap = page.locator('[data-testid="quest-map"]');
    await expect(questMap).toBeVisible();
    const worldCards = questMap.locator('button.world-card');
    await expect(worldCards).toHaveCount(3);
    await expect(worldCards.first()).toHaveAttribute('aria-pressed', 'true');
    const stageNodes = questMap.locator('button.node-btn');
    await expect(stageNodes).toHaveCount(5);

    // Stage Spotlight live <onpu-score-stage data-testid="map-score-preview"> engraves music-notes SVG
    const jaScore = await readScoreStaffInfo(page, 'map-score-preview');
    expect(jaScore.shellDefined).toBe(true);
    expect(jaScore.staffDefined).toBe(true);
    expect(jaScore.hasSvg).toBe(true);
    expect(jaScore.svgWidth).toBeGreaterThan(50);
    expect(jaScore.svgHeight).toBeGreaterThan(20);

    // Switch Episode card on Quest Map and confirm selection updates cleanly
    await worldCards.nth(1).click();
    await expect(worldCards.nth(1)).toHaveAttribute('aria-pressed', 'true');
    await waitForHydratedScore(page, 'map-score-preview');

    // English SSR + DSD landing
    await page.goto('/?lang=en');
    await waitForHydratedScore(page, 'map-score-preview');

    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('h1.brand-title')).toContainText("Sakiko's Notes");
    await expect(page.locator('[data-testid="hud-streak"]')).toContainText('0d');
    await expect(page.locator('[data-testid="map-play-cta"]')).toContainText('PLAY THIS STAGE!');
    await expect(page.locator('[data-testid="quest-map"] button.world-card')).toHaveCount(3);
    await expect(page.locator('[data-testid="quest-map"] button.node-btn')).toHaveCount(5);

    const enScore = await readScoreStaffInfo(page, 'map-score-preview');
    expect(enScore.hasSvg).toBe(true);
    expect(enScore.svgWidth).toBeGreaterThan(50);

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('toggles bilingual locale (日本語 ↔ EN) and furigana (<ruby><rt>) cleanly', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    await page.goto('/');
    await waitForHydratedScore(page, 'map-score-preview');

    await expect(page.locator('html')).toHaveAttribute('lang', 'ja');

    // Verify furigana <rt> elements are rendered in Japanese default mode
    const initialRtCount = await countVisibleRubyRt(page);
    expect(initialRtCount).toBeGreaterThan(0);

    // Toggle furigana OFF
    await page.locator('[data-testid="furigana-toggle"]').click();
    await expect.poll(async () => countVisibleRubyRt(page)).toBe(0);

    // Toggle furigana back ON
    await page.locator('[data-testid="furigana-toggle"]').click();
    await expect.poll(async () => countVisibleRubyRt(page)).toBeGreaterThan(0);

    // Switch locale to EN
    await page.locator('[data-testid="locale-toggle"] en-segmented-item[value="en"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('h1.brand-title')).toContainText("Sakiko's Notes");
    await expect(page.locator('[data-testid="settings-button"]')).toContainText('Settings');
    await expect(page.locator('[data-testid="map-play-cta"]')).toContainText('PLAY THIS STAGE!');

    // Switch locale back to JA
    await page.locator('[data-testid="locale-toggle"] en-segmented-item[value="ja"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
    await expect(page.locator('[data-testid="settings-button"]')).toContainText('せってい');
    await expect(page.locator('[data-testid="map-play-cta"]')).toContainText(
      'このステージにちょうせん！',
    );

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('flows from Quest Map to Play Stage, Assist Tools, Live Combo, Victory Curtain, and updates Adventure HUD XP & Streak', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    await page.goto('/');
    await waitForHydratedScore(page, 'map-score-preview');

    await expect(page.locator('[data-testid="hud-daily-xp"]')).toContainText('0 / 50 XP');
    await expect(page.locator('[data-testid="hud-streak"]')).toContainText('0日');

    // Launch Play Stage via Stage Spotlight CTA
    await page.locator('[data-testid="map-play-cta"]').click();
    await expect(page.locator('[data-testid="practice-view"]')).toBeVisible();
    await waitForHydratedScore(page, 'score-stage');

    const staffInfo = await readScoreStaffInfo(page, 'score-stage');
    expect(staffInfo.hasSvg).toBe(true);
    expect(staffInfo.svgWidth).toBeGreaterThan(50);

    // Verify collapsible Assist Tools drawer opens to reveal tempo, metronome & disappearing metronome toggles
    const assistTools = page.locator('[data-testid="assist-tools"]');
    await expect(assistTools).toBeVisible();
    await expect(assistTools).not.toHaveAttribute('open', '');
    await assistTools.locator('summary.assist-summary').click();
    await expect(assistTools).toHaveAttribute('open', '');
    await expect(assistTools.locator('en-slider')).toBeVisible();
    const disappearingToggle = assistTools.locator('[data-testid="disappearing-metronome-toggle"]');
    await expect(disappearingToggle).toBeVisible();
    await disappearingToggle.click();
    await disappearingToggle.click();
    await assistTools.locator('summary.assist-summary').click();
    await expect(assistTools).not.toHaveAttribute('open', '');

    // Verify Beat Energy bar and Combo badge are visible
    await expect(page.locator('[data-testid="beat-energy-bar"]')).toBeVisible();
    await expect(page.locator('[data-testid="combo-badge"]')).toBeVisible();

    // Start live take and tap Rhythm Pad via pointer & Spacebar
    await page.locator('[data-testid="record-button"]').click();
    const finishBtn = page.locator('[data-testid="finish-score-button"]');
    await expect(finishBtn).toBeVisible();

    const padButton = page.locator('[data-testid="rhythm-pad"] button.pad-shell');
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

    // Verify Adventure HUD XP & Streak updated from initial 0
    await expect(page.locator('[data-testid="hud-daily-xp"]')).not.toContainText('0 / 50 XP');
    await expect(page.locator('[data-testid="hud-streak"]')).toContainText('1日');

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('launches Play Stage from Quest Map node, progresses Stages 1 -> 3 -> 5 on 5-line treble staff, and updates Silent Valve state', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    await page.goto('/');
    await waitForHydratedScore(page, 'map-score-preview');

    // Select Episode 2 and launch Stage 1 directly via Quest Map stage node
    const questMap = page.locator('[data-testid="quest-map"]');
    await questMap.locator('button.world-card').nth(1).click();
    await expect(questMap.locator('button.world-card').nth(1)).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await questMap.locator('button.node-btn').first().click();

    await expect(page.locator('[data-testid="practice-view"]')).toBeVisible();
    await waitForHydratedScore(page, 'score-stage');

    // Switch modality to Silent Valve (5-line treble staff + trumpet valve pad)
    const modalitySwitch = page.locator('[data-testid="modality-switch"]');
    await modalitySwitch.scrollIntoViewIfNeeded();
    await modalitySwitch.locator('en-segmented-item[value="silent-valve"]').click();
    await waitForHydratedScore(page, 'score-stage');

    const readStageAndNotation = () =>
      page.evaluate(() => {
        const shell = document.querySelector('onpu-app-shell');
        const emblem = shell?.shadowRoot?.querySelector('.arena-strip onpu-prism-emblem') as
          | (HTMLElement & { stage?: number })
          | null;
        const stage = shell?.shadowRoot?.querySelector(
          'onpu-score-stage[data-testid="score-stage"]',
        );
        const staff = stage?.shadowRoot?.querySelector('music-staff');
        const svg = staff?.shadowRoot?.querySelector('svg.notation-svg');
        return {
          emblemStage: emblem?.stage ?? null,
          staffNotation: staff?.getAttribute('notation') ?? 'treble',
          hasSvg: Boolean(svg && svg.getBoundingClientRect().width > 0),
        };
      });

    const stageStepper = page.locator('[data-testid="stage-stepper"]');
    await expect(stageStepper.locator('button.stage-gem-btn')).toHaveCount(5);

    // Stage 1
    const stage1 = await readStageAndNotation();
    expect(stage1.emblemStage).toBe(1);
    expect(stage1.staffNotation).toBe('treble');
    expect(stage1.hasSvg).toBe(true);
    await expect(stageStepper.locator('button.stage-gem-btn[data-stage="1"]')).toHaveAttribute(
      'aria-current',
      'step',
    );

    // Stage 1 -> Stage 3
    await stageStepper.locator('button.stage-gem-btn[data-stage="3"]').click();
    await expect(stageStepper.locator('button.stage-gem-btn[data-stage="3"]')).toHaveAttribute(
      'aria-current',
      'step',
    );
    await expect.poll(async () => (await readStageAndNotation()).emblemStage).toBe(3);
    await waitForHydratedScore(page, 'score-stage');
    expect((await readStageAndNotation()).staffNotation).toBe('treble');

    // Stage 3 -> Stage 5
    await stageStepper.locator('button.stage-gem-btn[data-stage="5"]').click();
    await expect(stageStepper.locator('button.stage-gem-btn[data-stage="5"]')).toHaveAttribute(
      'aria-current',
      'step',
    );
    await expect.poll(async () => (await readStageAndNotation()).emblemStage).toBe(5);
    await waitForHydratedScore(page, 'score-stage');
    expect((await readStageAndNotation()).staffNotation).toBe('treble');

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

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('renders Clap Dojo 6 spiral notebooks (launching 1-line rhythm staff) and Prism Album trophy, fluency meters, 3 brooches, and .onpu.json controls', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    await page.goto('/');
    await waitForHydratedScore(page, 'map-score-preview');

    // Open Clap Dojo (手拍子道場)
    await page.locator('#tab-rhythm-studio').click();
    const dojoView = page.locator('[data-testid="rhythm-studio-view"]');
    await expect(dojoView).toBeVisible();

    const notebooks = dojoView.locator('article.notebook-card');
    await expect(notebooks).toHaveCount(6);
    await expect(dojoView.locator('[data-testid="sparkle-reviews"]')).toBeVisible();

    // Launch first etude notebook -> enters Play Stage with 1-line <music-staff notation="rhythm">
    await notebooks.first().locator('[data-testid="etude-launch-button"]').click();
    await expect(page.locator('[data-testid="practice-view"]')).toBeVisible();
    await waitForHydratedScore(page, 'score-stage');

    const rhythmStaff = await readScoreStaffInfo(page, 'score-stage');
    expect(rhythmStaff.staffNotation).toBe('rhythm');
    expect(rhythmStaff.hasSvg).toBe(true);
    expect(rhythmStaff.svgWidth).toBeGreaterThan(50);

    // Open Prism Album (プリズムアルバム)
    await page.locator('#tab-album').click();
    const albumView = page.locator('[data-testid="album-view"]');
    await expect(albumView).toBeVisible();

    // Rank trophy hero
    const trophyHero = albumView.locator('section.trophy-hero');
    await expect(trophyHero).toBeVisible();
    await expect(trophyHero).toContainText('PRISM RANK');

    // Dual-Pillar Fluency meters
    await expect(albumView).toContainText('読譜・リズムの宝石');
    await expect(albumView).toContainText('トランペットの宝石');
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
    await expect(albumView.locator('en-button', { hasText: '.onpu.json 書き出し' })).toBeVisible();
    await expect(albumView.locator('en-button', { hasText: '.onpu.json 読み込み' })).toBeVisible();

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('opens Settings dialog and keeps it open when toggling 440 Hz and Magic SFX Chimes', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    await page.goto('/');
    await waitForHydratedScore(page, 'map-score-preview');

    await page.locator('[data-testid="settings-button"]').click();
    const dialog = page.locator('[data-testid="settings-dialog"]');
    const nativeDialog = dialog.locator('dialog');
    await expect(dialog).toHaveAttribute('open', '');
    await expect(nativeDialog).toBeVisible();
    await expect(dialog.locator('en-segmented-item[value="442"]')).toBeVisible();
    await expect(dialog.locator('en-segmented-item[value="440"]')).toBeVisible();
    await expect(dialog).toContainText('.onpu.json');

    // Toggle 440 Hz and confirm dialog stays open
    await dialog.locator('en-segmented-item[value="440"]').click();
    await expect(dialog).toHaveAttribute('open', '');
    await expect(nativeDialog).toBeVisible();

    // Toggle Magic SFX Chimes OFF and back ON and confirm dialog stays open
    const sfxToggle = dialog.locator('[data-testid="sfx-toggle"]');
    await expect(sfxToggle).toBeVisible();
    await sfxToggle.click();
    await expect(dialog).toHaveAttribute('open', '');
    await expect(nativeDialog).toBeVisible();

    await sfxToggle.click();
    await expect(dialog).toHaveAttribute('open', '');
    await expect(nativeDialog).toBeVisible();

    // Switch back to 442 Hz and close dialog cleanly
    await dialog.locator('en-segmented-item[value="442"]').click();
    await expect(nativeDialog).toBeVisible();
    await dialog.locator('en-button', { hasText: 'とじる' }).click();
    await expect(nativeDialog).not.toBeVisible();

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('has zero horizontal overflow across 1440x900, 820x1180, and 390x844 on Quest Map, Play Stage, Clap Dojo, and Prism Album', async ({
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
      await page.goto('/');
      await waitForHydratedScore(page, 'map-score-preview');
      await assertNoOverflow(`Quest Map @ ${vp.width}x${vp.height}`);

      await page.locator('[data-testid="map-play-cta"]').click();
      await expect(page.locator('[data-testid="practice-view"]')).toBeVisible();
      await waitForHydratedScore(page, 'score-stage');
      await assertNoOverflow(`Play Stage @ ${vp.width}x${vp.height}`);

      await page.locator('#tab-rhythm-studio').click();
      await expect(page.locator('[data-testid="rhythm-studio-view"]')).toBeVisible();
      await assertNoOverflow(`Clap Dojo @ ${vp.width}x${vp.height}`);

      await page.locator('#tab-album').click();
      await expect(page.locator('[data-testid="album-view"]')).toBeVisible();
      await assertNoOverflow(`Prism Album @ ${vp.width}x${vp.height}`);
    }
  });

  for (const localeCase of [
    { label: 'Japanese (/)', url: '/' },
    { label: 'English (/?lang=en)', url: '/?lang=en' },
  ] as const) {
    test(`passes axe-core accessibility scan with zero critical or serious violations in ${localeCase.label} across Quest Map, Play Stage, Victory Curtain, Silent Valve, Clap Dojo, and Prism Album`, async ({
      page,
    }) => {
      await page.goto(localeCase.url);
      await waitForHydratedScore(page, 'map-score-preview');
      await expectNoBlockingAxeViolations(page, `Quest Map (${localeCase.url})`);

      await page.locator('[data-testid="map-play-cta"]').click();
      await expect(page.locator('[data-testid="practice-view"]')).toBeVisible();
      await waitForHydratedScore(page, 'score-stage');
      await expectNoBlockingAxeViolations(page, `Play Stage (${localeCase.url})`);

      // Complete a quick take so Victory Curtain is also scanned by axe-core
      await page.locator('[data-testid="record-button"]').click();
      await page.locator('[data-testid="rhythm-pad"] button.pad-shell').click();
      await page.locator('[data-testid="finish-score-button"]').click();
      await expect(page.locator('[data-testid="post-take-feedback"]')).toBeVisible();
      await expectNoBlockingAxeViolations(page, `Play Stage + Victory Curtain (${localeCase.url})`);

      // Switch to Silent Valve so <onpu-trumpet-valves> is also scanned by axe-core
      const modalitySwitch = page.locator('[data-testid="modality-switch"]');
      await modalitySwitch.scrollIntoViewIfNeeded();
      await modalitySwitch.locator('en-segmented-item[value="silent-valve"]').click();
      await expect(page.locator('[data-testid="trumpet-valves"]')).toBeVisible();
      await expectNoBlockingAxeViolations(page, `Play Stage Silent Valve (${localeCase.url})`);

      await page.locator('#tab-rhythm-studio').click();
      await expect(page.locator('[data-testid="rhythm-studio-view"]')).toBeVisible();
      await expectNoBlockingAxeViolations(page, `Clap Dojo (${localeCase.url})`);

      await page.locator('#tab-album').click();
      await expect(page.locator('[data-testid="album-view"]')).toBeVisible();
      await expectNoBlockingAxeViolations(page, `Prism Album (${localeCase.url})`);
    });
  }
});

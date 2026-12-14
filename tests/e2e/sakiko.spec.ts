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

async function waitForHydratedScore(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const shell = document.querySelector('onpu-app-shell');
    if (!shell?.shadowRoot) return false;
    if (!customElements.get('onpu-app-shell')) return false;
    if (!customElements.get('music-staff')) return false;
    const stage = shell.shadowRoot.querySelector('onpu-score-stage');
    if (!stage?.shadowRoot) return false;
    const staff = stage.shadowRoot.querySelector('music-staff');
    if (!staff?.shadowRoot) return false;
    const svg = staff.shadowRoot.querySelector('svg.notation-svg');
    return svg !== null && svg.getBoundingClientRect().width > 0;
  });
}

test.describe('Sakiko no Onpu — E2E & Accessibility', () => {
  test('hydrates Lit SSR + DSD in Japanese (/) and English (/?lang=en) and engraves music-notes SVG', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);

    await page.goto('/');
    await waitForHydratedScore(page);

    await expect(page.locator('html')).toHaveAttribute('lang', 'ja');

    const jaCheck = await page.evaluate(() => {
      const shell = document.querySelector('onpu-app-shell');
      const stage = shell?.shadowRoot?.querySelector('onpu-score-stage');
      const staff = stage?.shadowRoot?.querySelector('music-staff');
      const svg = staff?.shadowRoot?.querySelector('svg.notation-svg');
      const rect = svg?.getBoundingClientRect();
      return {
        shellDefined: Boolean(customElements.get('onpu-app-shell')),
        staffDefined: Boolean(customElements.get('music-staff')),
        hasSvg: Boolean(svg),
        svgWidth: rect?.width ?? 0,
        svgHeight: rect?.height ?? 0,
      };
    });

    expect(jaCheck.shellDefined).toBe(true);
    expect(jaCheck.staffDefined).toBe(true);
    expect(jaCheck.hasSvg).toBe(true);
    expect(jaCheck.svgWidth).toBeGreaterThan(50);
    expect(jaCheck.svgHeight).toBeGreaterThan(20);

    await page.goto('/?lang=en');
    await waitForHydratedScore(page);

    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('h1.brand-title')).toContainText("Sakiko's Notes");

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('toggles bilingual locale (日本語 ↔ EN) and furigana (<ruby><rt>) cleanly', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    await page.goto('/');
    await waitForHydratedScore(page);

    await expect(page.locator('html')).toHaveAttribute('lang', 'ja');

    // Verify furigana <rt> elements are rendered in Japanese default mode
    const initialRtCount = await page.evaluate(() => {
      const shell = document.querySelector('onpu-app-shell');
      if (!shell?.shadowRoot) return 0;
      let count = 0;
      for (const el of shell.shadowRoot.querySelectorAll('onpu-ruby-text')) {
        count += el.shadowRoot?.querySelectorAll('ruby rt').length ?? 0;
      }
      return count;
    });
    expect(initialRtCount).toBeGreaterThan(0);

    // Toggle furigana OFF
    await page.locator('[data-testid="furigana-toggle"]').click();
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const shell = document.querySelector('onpu-app-shell');
          if (!shell?.shadowRoot) return -1;
          let count = 0;
          for (const el of shell.shadowRoot.querySelectorAll('onpu-ruby-text')) {
            count += el.shadowRoot?.querySelectorAll('ruby rt').length ?? 0;
          }
          return count;
        }),
      )
      .toBe(0);

    // Toggle furigana back ON
    await page.locator('[data-testid="furigana-toggle"]').click();
    await expect
      .poll(async () =>
        page.evaluate(() => {
          const shell = document.querySelector('onpu-app-shell');
          if (!shell?.shadowRoot) return 0;
          let count = 0;
          for (const el of shell.shadowRoot.querySelectorAll('onpu-ruby-text')) {
            count += el.shadowRoot?.querySelectorAll('ruby rt').length ?? 0;
          }
          return count;
        }),
      )
      .toBeGreaterThan(0);

    // Switch locale to EN
    await page.locator('[data-testid="locale-toggle"] en-segmented-item[value="en"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('h1.brand-title')).toContainText("Sakiko's Notes");
    await expect(page.locator('[data-testid="settings-button"]')).toContainText('Settings');

    // Switch locale back to JA
    await page.locator('[data-testid="locale-toggle"] en-segmented-item[value="ja"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
    await expect(page.locator('[data-testid="settings-button"]')).toContainText('せってい');

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('completes Hand-Clap Studio flow with 1-line rhythm staff and post-take FSRS feedback', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    await page.goto('/');
    await waitForHydratedScore(page);

    // Navigate to Hand-Clap Studio tab
    await page.locator('#tab-rhythm-studio').click();
    const studioView = page.locator('[data-testid="rhythm-studio-view"]');
    await expect(studioView).toBeVisible();

    const etudeCards = studioView.locator('article.etude-card');
    await expect(etudeCards).toHaveCount(6);

    // Launch the first standalone rhythm etude (1-line rhythm staff)
    await etudeCards.first().locator('en-button').click();

    await expect(page.locator('[data-testid="practice-view"]')).toBeVisible();
    await waitForHydratedScore(page);

    // Verify 1-line <music-staff notation="rhythm"> renders
    const notationAttr = await page.evaluate(() => {
      const shell = document.querySelector('onpu-app-shell');
      const stage = shell?.shadowRoot?.querySelector('onpu-score-stage');
      const staff = stage?.shadowRoot?.querySelector('music-staff');
      return staff?.getAttribute('notation') ?? null;
    });
    expect(notationAttr).toBe('rhythm');

    // Start clap/tap session
    await page.locator('[data-testid="record-button"]').click();
    const finishBtn = page.locator('[data-testid="finish-score-button"]');
    await expect(finishBtn).toBeVisible();

    // Tap rhythm pad using both pointer and Space key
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

    // Finish & Score
    await finishBtn.click();

    // Verify post-take feedback card with accuracy percentage and FSRS rating badge
    const feedback = page.locator('[data-testid="post-take-feedback"]');
    await expect(feedback).toBeVisible();
    await expect(feedback.locator('.accuracy-pill')).toContainText('%');
    await expect(feedback.locator('en-badge').first()).toBeVisible();

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('switches through-line songs, advances stages (1 -> 3 -> 5), and updates Silent Valve state', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    await page.goto('/');
    await waitForHydratedScore(page);

    // Switch to the second through-line song
    const songPills = page.locator('button.song-pill');
    await expect(songPills).toHaveCount(3);
    await songPills.nth(1).click();
    await expect(songPills.nth(1)).toHaveAttribute('aria-pressed', 'true');

    // Switch to Silent Valve modality to inspect 5-line treble staff and valve pad
    await page
      .locator('[data-testid="modality-switch"] en-segmented-item[value="silent-valve"]')
      .click();
    await waitForHydratedScore(page);

    const readStageAndNotation = () =>
      page.evaluate(() => {
        const shell = document.querySelector('onpu-app-shell');
        const emblem = shell?.shadowRoot?.querySelector('section.song-hero onpu-prism-emblem') as
          | (HTMLElement & { stage?: number })
          | null;
        const stage = shell?.shadowRoot?.querySelector('onpu-score-stage');
        const staff = stage?.shadowRoot?.querySelector('music-staff');
        const svg = staff?.shadowRoot?.querySelector('svg.notation-svg');
        return {
          emblemStage: emblem?.stage ?? null,
          staffNotation: staff?.getAttribute('notation') ?? 'treble',
          hasSvg: Boolean(svg && svg.getBoundingClientRect().width > 0),
        };
      });

    const selectStage = async (stageNumber: number): Promise<void> => {
      const stepper = page.locator('[data-testid="stage-stepper"]');
      const summary = stepper.locator('summary.en-progress-summary');
      const stepButton = stepper.locator('ol button').nth(stageNumber - 1);
      if ((await summary.isVisible()) && !(await stepButton.isVisible())) {
        await summary.click();
      }
      await stepButton.click();
    };

    // Stage 1 -> Stage 3 -> Stage 5
    const initial = await readStageAndNotation();
    expect(initial.emblemStage).toBe(1);
    expect(initial.staffNotation).toBe('treble');
    expect(initial.hasSvg).toBe(true);

    await selectStage(3);
    await expect.poll(async () => (await readStageAndNotation()).emblemStage).toBe(3);
    await waitForHydratedScore(page);
    expect((await readStageAndNotation()).staffNotation).toBe('treble');

    await selectStage(5);
    await expect.poll(async () => (await readStageAndNotation()).emblemStage).toBe(5);
    await waitForHydratedScore(page);
    expect((await readStageAndNotation()).staffNotation).toBe('treble');

    // Verify Silent Valve keyboard & pointer interaction on [data-testid="trumpet-valves"]
    const valves = page.locator('[data-testid="trumpet-valves"]');
    await expect(valves).toBeVisible();

    const piston1 = valves.locator('button.piston-btn').nth(0);
    const piston2 = valves.locator('button.piston-btn').nth(1);
    const comboBadge = valves.locator('.combo-badge');

    // Keyboard press '1' while focused inside valve panel
    await piston1.focus();
    await page.keyboard.down('1');
    await expect(piston1).toHaveAttribute('aria-pressed', 'true');
    await expect(comboBadge).toContainText('1');
    await page.keyboard.up('1');
    await expect(piston1).toHaveAttribute('aria-pressed', 'false');

    // Pointer press on piston 2
    await piston2.dispatchEvent('pointerdown', { pointerId: 1, bubbles: true });
    await expect(piston2).toHaveAttribute('aria-pressed', 'true');
    await expect(comboBadge).toContainText('2');
    await piston2.dispatchEvent('pointerup', { pointerId: 1, bubbles: true });
    await expect(piston2).toHaveAttribute('aria-pressed', 'false');

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('opens Settings dialog (442/440 Hz & .onpu.json) and displays dual-pillar Progress & Album', async ({
    page,
  }) => {
    const errors = attachErrorCollectors(page);
    await page.goto('/');
    await waitForHydratedScore(page);

    // Open Settings dialog
    await page.locator('[data-testid="settings-button"]').click();
    const dialog = page.locator('[data-testid="settings-dialog"]');
    await expect(dialog).toHaveAttribute('open', '');
    await expect(dialog.locator('dialog')).toBeVisible();
    await expect(dialog.locator('en-segmented-item[value="442"]')).toBeVisible();
    await expect(dialog.locator('en-segmented-item[value="440"]')).toBeVisible();
    await expect(dialog).toContainText('.onpu.json');

    // Switch A4 tuning 442 -> 440 -> 442
    await dialog.locator('en-segmented-item[value="440"]').click();
    await dialog.locator('en-segmented-item[value="442"]').click();

    // Close dialog
    await dialog.locator('en-button', { hasText: 'とじる' }).click();

    // Open Progress & Keepsake Album tab
    await page.locator('#tab-album').click();
    const albumView = page.locator('[data-testid="album-view"]');
    await expect(albumView).toBeVisible();

    // Verify both Reading & Rhythm Fluency and Trumpet Fluency meters are visible
    await expect(albumView).toContainText('読譜・リズム力');
    await expect(albumView).toContainText('トランペット演奏力');
    const progressBars = albumView.locator('en-progress-bar');
    await expect(progressBars).toHaveCount(2);
    await expect(progressBars.nth(0)).toBeVisible();
    await expect(progressBars.nth(1)).toBeVisible();

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('has zero horizontal overflow at desktop (1440x900), tablet (820x1180), and mobile (390x844)', async ({
    page,
  }) => {
    const viewports = [
      { width: 1440, height: 900 },
      { width: 820, height: 1180 },
      { width: 390, height: 844 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      await page.goto('/');
      await waitForHydratedScore(page);

      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(
        overflow.scrollWidth,
        `Viewport ${vp.width}x${vp.height} overflowed horizontally`,
      ).toBeLessThanOrEqual(overflow.innerWidth);
    }
  });

  test('passes axe-core accessibility scan with zero critical or serious violations in ja and en', async ({
    page,
  }) => {
    for (const url of ['/', '/?lang=en']) {
      await page.goto(url);
      await waitForHydratedScore(page);

      const results = await new AxeBuilder({ page }).analyze();
      const blocking = results.violations.filter(
        (v) => v.impact === 'critical' || v.impact === 'serious',
      );

      expect(
        blocking,
        `Axe violations on ${url}: ${JSON.stringify(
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
  });
});

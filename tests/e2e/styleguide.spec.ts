import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('Design System Styleguide (/styleguide.html)', () => {
  test('renders En Reve component specimens with zero overflow, live Dark/Light & EN/JA switching, responsive en-dialog, and zero axe-core critical/serious violations', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.goto('/styleguide.html');
    await expect(page.locator('onpu-styleguide')).toBeVisible();
    await expect(page.locator('onpu-styleguide h1')).toContainText("Sakiko's Notes");

    // Verify zero horizontal overflow on current viewport (desktop 1440px or mobile 390px)
    const overflowDark = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflowDark).toBeLessThanOrEqual(1);

    // Default theme is dark and syncs both data-theme and data-en-appearance
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('html')).toHaveAttribute('data-en-appearance', 'dark');

    // Swatch card inner surface clips colored header fills to its rounded border
    const swatchOverflow = await page
      .locator('onpu-styleguide en-card.sg-swatch-card')
      .first()
      .evaluate((el) => {
        const base = el.shadowRoot?.querySelector('[part="base"]');
        return base ? getComputedStyle(base).overflow : '';
      });
    expect(swatchOverflow).toBe('hidden');

    // Axe-core scan in Dark mode
    const darkAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    const darkBlocking = darkAxe.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious',
    );
    expect(darkBlocking).toEqual([]);

    // Switch theme to Light via En Reve segmented control
    await page
      .locator('en-segmented-control[aria-label="Theme"] en-segmented-item[value="light"]')
      .click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(page.locator('html')).toHaveAttribute('data-en-appearance', 'light');

    // Axe-core scan in Light mode
    const lightAxe = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    const lightBlocking = lightAxe.violations.filter(
      (v) => v.impact === 'critical' || v.impact === 'serious',
    );
    expect(lightBlocking).toEqual([]);

    // Switch locale to Japanese via En Reve segmented control
    await page
      .locator('en-segmented-control[aria-label="Language"] en-segmented-item[value="ja"]')
      .click();
    await expect(page.locator('onpu-styleguide h1')).toContainText('咲子の音符');

    // Open and dismiss the sample responsive en-dialog
    const openDialogBtn = page.locator('onpu-styleguide en-button', {
      hasText: 'ダイアログをひらく',
    });
    await openDialogBtn.scrollIntoViewIfNeeded();
    await openDialogBtn.click();

    const sampleDialog = page.locator('onpu-styleguide en-dialog.onpu-content-dialog');
    await expect(sampleDialog.locator('dialog')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(sampleDialog.locator('dialog')).not.toBeVisible();

    const overflowFinal = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflowFinal).toBeLessThanOrEqual(1);

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});

import {
  colorFromHex,
  createThemePair,
  emitThemePairCSS,
  type ResolvedTheme,
  type ResolvedThemePair,
  resolveTheme,
  type ThemeCSSOptions,
} from '@en-reve/tokens';
import type { PackThemePalette } from '@sakiko/pedagogy';

/**
 * Default "Prism Fanfare" palette combining Pretty Cure radiant candy & jewel tones
 * with warm stationery cream score paper for crisp Operate-mode notation legibility.
 */
export const PRISM_FANFARE_PALETTE: PackThemePalette = {
  name: 'prism-fanfare',
  stagePaper: '#FFFBF4',
  primary: '#F54EA2',
  secondary: '#16B8E5',
  accent: '#F2B729',
  ink: '#3D2638',
  mutedInk: '#6B5066',
  surface: '#FFFFFF',
  border: '#F2D8E6',
  tokens: {
    '--onpu-coral-strong': '#C41D72',
    '--onpu-pink': '#F54EA2',
    '--onpu-pink-strong': '#C41D72',
    '--onpu-orchid': '#8E56F2',
    '--onpu-orchid-strong': '#6930C3',
    '--onpu-sky-strong': '#0A7A9E',
    '--onpu-cyan': '#16B8E5',
    '--onpu-cyan-strong': '#0A7A9E',
    '--onpu-gold-rim': '#D49514',
    '--onpu-gold-strong': '#966400',
    '--onpu-mint': '#19B87A',
    '--onpu-mint-strong': '#0E7D52',
  },
};

/**
 * Coordinated dark "Starlight Cosmos" companion palette applied automatically
 * when the user's OS prefers dark color scheme (`prefers-color-scheme: dark`).
 */
export const PRISM_FANFARE_DARK_PALETTE: PackThemePalette = {
  name: 'prism-fanfare',
  stagePaper: '#1A1228',
  primary: '#FF6CB7',
  secondary: '#4DD2F7',
  accent: '#FFD15C',
  ink: '#F7EEFF',
  mutedInk: '#CBB8DA',
  surface: '#261B38',
  border: '#493663',
  tokens: {
    '--onpu-coral-strong': '#FF7CC0',
    '--onpu-pink': '#FF6CB7',
    '--onpu-pink-strong': '#FF7CC0',
    '--onpu-orchid': '#A97FFF',
    '--onpu-orchid-strong': '#C3A6FF',
    '--onpu-sky-strong': '#5ED8FA',
    '--onpu-cyan': '#4DD2F7',
    '--onpu-cyan-strong': '#5ED8FA',
    '--onpu-gold-rim': '#E8AE2E',
    '--onpu-gold-strong': '#FFD873',
    '--onpu-mint': '#3CD69A',
    '--onpu-mint-strong': '#5AE3AD',
  },
};

/**
 * Resolve a WCAG-checked light @en-reve/tokens theme for the active ContentPack palette.
 * Uses #C41D72 (Bubblegum Hot Pink Strong) for interactive text contrast >= 4.5:1 while
 * keeping #F54EA2 available on --onpu-pink / --onpu-coral for radiant display badges and crests.
 */
export function createPrismTheme(palette: PackThemePalette = PRISM_FANFARE_PALETTE): ResolvedTheme {
  const accessibleAccent =
    palette.tokens?.['--onpu-pink-strong'] ?? palette.tokens?.['--onpu-coral-strong'] ?? '#C41D72';
  return resolveTheme({
    name: palette.name || 'prism-fanfare',
    mode: 'light',
    density: 'comfortable',
    source: {
      palette: {
        accent: { $type: 'color', $value: colorFromHex(accessibleAccent) },
        canvas: { $type: 'color', $value: colorFromHex(palette.stagePaper) },
        surface: { $type: 'color', $value: colorFromHex(palette.surface) },
      },
    },
  });
}

/**
 * Resolve a WCAG-checked dark @en-reve/tokens companion theme for OS dark-mode preference.
 */
export function createPrismDarkTheme(
  palette: PackThemePalette = PRISM_FANFARE_DARK_PALETTE,
): ResolvedTheme {
  const accessibleAccent =
    palette.tokens?.['--onpu-pink-strong'] ?? palette.tokens?.['--onpu-coral-strong'] ?? '#FF7CC0';
  return resolveTheme({
    name: palette.name || 'prism-fanfare',
    mode: 'dark',
    density: 'comfortable',
    source: {
      palette: {
        accent: { $type: 'color', $value: colorFromHex(accessibleAccent) },
        canvas: { $type: 'color', $value: colorFromHex(palette.stagePaper) },
        surface: { $type: 'color', $value: colorFromHex(palette.surface) },
      },
    },
  });
}

/**
 * Pair the independently resolved light and dark Prism Fanfare themes so En Reve
 * switches automatically via OS `prefers-color-scheme` without any page UI toggle.
 */
export function createPrismThemePair(
  lightPalette: PackThemePalette = PRISM_FANFARE_PALETTE,
  darkPalette: PackThemePalette = PRISM_FANFARE_DARK_PALETTE,
): ResolvedThemePair {
  return createThemePair({
    name: lightPalette.name || 'prism-fanfare',
    light: createPrismTheme(lightPalette),
    dark: createPrismDarkTheme(darkPalette),
  });
}

/**
 * Emit the full coordinated @en-reve/tokens paired stylesheet (light + OS-preference dark)
 * plus --onpu-* semantic custom properties. Pure string generation: 100% SSR-safe.
 */
export function emitPrismThemeCSS(
  palette: PackThemePalette = PRISM_FANFARE_PALETTE,
  options: ThemeCSSOptions = { scope: 'root' },
): string {
  const pair = createPrismThemePair(palette, PRISM_FANFARE_DARK_PALETTE);
  const enReveCss = emitThemePairCSS(pair, { ...options, colorScheme: undefined });
  const tokens = palette.tokens ?? {};
  const darkTokens = PRISM_FANFARE_DARK_PALETTE.tokens ?? {};

  const pink = tokens['--onpu-pink'] ?? '#F54EA2';
  const pinkStrong = tokens['--onpu-pink-strong'] ?? tokens['--onpu-coral-strong'] ?? '#C41D72';
  const orchid = tokens['--onpu-orchid'] ?? '#8E56F2';
  const orchidStrong = tokens['--onpu-orchid-strong'] ?? '#6930C3';
  const cyan = tokens['--onpu-cyan'] ?? '#16B8E5';
  const cyanStrong = tokens['--onpu-cyan-strong'] ?? tokens['--onpu-sky-strong'] ?? '#0A7A9E';
  const goldRim = tokens['--onpu-gold-rim'] ?? '#D49514';
  const goldStrong = tokens['--onpu-gold-strong'] ?? '#966400';
  const mint = tokens['--onpu-mint'] ?? '#19B87A';
  const mintStrong = tokens['--onpu-mint-strong'] ?? '#0E7D52';

  const extraTokens = palette.tokens
    ? Object.entries(palette.tokens)
        .filter(([key]) => !key.startsWith('--en-'))
        .map(([key, value]) => `  ${key}: ${value};`)
        .join('\n')
    : '';

  const onpuSemanticCss = `
:root {
  --onpu-paper: ${palette.stagePaper};
  /* Engraved music-stand paper stays warm ivory in dark mode for crisp notation contrast */
  --onpu-score-paper: #FFFBF4;
  --onpu-coral: ${palette.primary};
  --onpu-coral-strong: ${pinkStrong};
  --onpu-coral-soft: rgba(245, 78, 162, 0.13);
  --onpu-pink: ${pink};
  --onpu-pink-strong: ${pinkStrong};
  --onpu-pink-soft: rgba(245, 78, 162, 0.14);
  --onpu-orchid: ${orchid};
  --onpu-orchid-strong: ${orchidStrong};
  --onpu-orchid-soft: rgba(142, 86, 242, 0.13);
  --onpu-sky: ${palette.secondary};
  --onpu-sky-strong: ${cyanStrong};
  --onpu-sky-soft: rgba(22, 184, 229, 0.15);
  --onpu-cyan: ${cyan};
  --onpu-cyan-strong: ${cyanStrong};
  --onpu-gold: ${palette.accent};
  --onpu-gold-rim: ${goldRim};
  --onpu-gold-strong: ${goldStrong};
  --onpu-gold-soft: rgba(242, 183, 41, 0.18);
  --onpu-mint: ${mint};
  --onpu-mint-strong: ${mintStrong};
  --onpu-mint-soft: rgba(25, 184, 122, 0.15);
  --onpu-ink: ${palette.ink};
  --onpu-ink-muted: ${palette.mutedInk};
  --onpu-ink-on-light: #3D2638;
  --onpu-ink-on-rainbow: #3D2638;
  --onpu-surface: ${palette.surface};
  --onpu-surface-elevated: #FFFFFF;
  --onpu-surface-soft: #FFF6FC;
  --onpu-card-gradient: linear-gradient(180deg, #FFFFFF 0%, #FFF8FC 62%, #F9F2FF 100%);
  --onpu-pill-bg: #FFFFFF;
  --onpu-border: ${palette.border};

  /* Precure candy, prism, metallic gold & cosmos surfaces */
  --onpu-rainbow-pill: linear-gradient(90deg, #FFE44D 0%, #7CEFD4 34%, #82B6FF 67%, #FF72B6 100%);
  --onpu-candy-cta: linear-gradient(180deg, #F54EA2 0%, #D92682 48%, #8E56F2 100%);
  --onpu-gold-gradient: linear-gradient(135deg, #FFF3B0 0%, #F2B729 45%, #D49514 82%, #FFE57F 100%);
  --onpu-cosmos-bg:
    radial-gradient(circle at 18% 22%, rgba(245, 78, 162, 0.36) 0%, transparent 42%),
    radial-gradient(circle at 82% 18%, rgba(22, 184, 229, 0.34) 0%, transparent 45%),
    radial-gradient(circle at 52% 94%, rgba(242, 183, 41, 0.24) 0%, transparent 48%),
    linear-gradient(160deg, #1D1246 0%, #2E1968 54%, #47207A 100%);
  --onpu-brick-lavender: #F7F1FF;
  --onpu-brick-buttercream: #FFF8E6;
  --onpu-lace-pink: #FFE8F3;

  /* Concentric border radii (R_outer = R_inner + padding) */
  --onpu-radius-sm: 12px;
  --onpu-radius-md: 18px;
  --onpu-radius-lg: 26px;
  --onpu-radius-pill: 9999px;

  /* Layered transparent cocoa-plum elevation shadows */
  --onpu-shadow-sm: 0 2px 4px rgba(61, 38, 56, 0.06), 0 4px 10px rgba(61, 38, 56, 0.05);
  --onpu-shadow-md: 0 3px 6px rgba(61, 38, 56, 0.07), 0 10px 24px rgba(196, 29, 114, 0.1);
  --onpu-shadow-lg: 0 6px 14px rgba(61, 38, 56, 0.09), 0 20px 42px rgba(142, 86, 242, 0.16);

  /* Die-cut vinyl sticker heading shadow */
  --onpu-sticker-shadow:
    0 2px 0 #FFFFFF,
    0 -2px 0 #FFFFFF,
    2px 0 0 #FFFFFF,
    -2px 0 0 #FFFFFF,
    0 5px 12px rgba(196, 29, 114, 0.22);

  /* Motion grammar */
  --onpu-ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  --onpu-ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
  --onpu-duration-instant: 90ms;
  --onpu-duration-fast: 160ms;
  --onpu-duration-celebrate: 360ms;

  /* Typography */
  --onpu-font-sans: 'Zen Maru Gothic', 'Hiragino Kaku Gothic ProN', 'BIZ UDPGothic', 'Noto Sans JP', system-ui, -apple-system, sans-serif;
  --onpu-font-display: 'Zen Maru Gothic', 'Hiragino Maru Gothic ProN', 'Rounded Mplus 1c', system-ui, sans-serif;

  /* Formalized semantic layer (v2 design system) */
  --onpu-canvas: ${palette.stagePaper};
  --onpu-sheet: ${palette.surface};
  --onpu-raised: #FBEEF6;
  --onpu-sunken: #F3E6EF;
  --onpu-line: rgba(61, 38, 56, 0.12);
  --onpu-ink-faint: #6E5668;
  --onpu-ink-on-jewel: #FFFFFF;
  --onpu-rhythm: ${pinkStrong};
  --onpu-melody: ${cyanStrong};
  --onpu-reward: ${goldRim};
  --onpu-success: ${mintStrong};
  --onpu-magic: ${orchidStrong};
  --onpu-jewel-top: #FF5AA5;
  --onpu-jewel-mid: #D41B77;
  --onpu-jewel-bottom: #8E35D8;
  --onpu-jewel-lip: #8D1457;
  --onpu-jewel-rim: ${goldRim};
  --onpu-jewel: linear-gradient(180deg, var(--onpu-jewel-top) 0%, var(--onpu-jewel-mid) 56%, var(--onpu-jewel-bottom) 100%);
  --onpu-focus: #3D2638;
  --onpu-focus-gap: ${palette.stagePaper};
  --onpu-surface-translucent: color-mix(in oklab, ${palette.surface} 82%, transparent);
  --onpu-warn-soft: #FFFCF2;
  --onpu-warn-border: rgba(150, 100, 0, 0.35);
  --onpu-danger-soft: #FFF5F5;
  --onpu-danger-border: rgba(185, 28, 28, 0.4);

  /* En Reve component token alignment (single source of truth for app + styleguide) */
  --en-card-background: var(--onpu-sheet);
  --en-surface-background: var(--onpu-sheet);
  --en-surface-border-color: var(--onpu-line);
  --en-surface-radius: var(--onpu-radius-md);
  --en-button-radius: var(--onpu-radius-pill);
  --en-button-pressed-scale: 0.96;
  --en-button-press-duration: var(--onpu-duration-press);
  --en-button-release-duration: var(--onpu-duration-fast);
  --en-button-focus-color: var(--onpu-focus);
  --en-button-focus-width: 2px;
  --en-button-focus-offset: 2px;
  --en-button-focus-halo-color: var(--onpu-focus-gap);
  --en-button-focus-halo-width: 2px;
  --en-overlay-background: var(--onpu-sheet);
  --en-overlay-border-color: var(--onpu-line);
  --en-overlay-color: var(--onpu-ink);
  --en-overlay-radius: var(--onpu-radius-lg);
  --en-overlay-focus-color: var(--onpu-focus);
  --en-tab-selected-background: transparent;
  --en-tab-selected-color: var(--onpu-rhythm);
  --en-tab-indicator-color: transparent;
  --en-tab-hover-background: color-mix(in oklab, var(--onpu-ink) 6%, transparent);
  --en-tab-hover-color: var(--onpu-rhythm);
  --en-tab-pressed-scale: 0.96;
  --en-badge-radius: var(--onpu-radius-pill);

  /* Space scale (rem) */
  --onpu-space-1: 0.25rem;
  --onpu-space-2: 0.5rem;
  --onpu-space-3: 0.75rem;
  --onpu-space-4: 1rem;
  --onpu-space-5: 1.5rem;
  --onpu-space-6: 2rem;

  /* Type scale (rem) */
  --onpu-text-caption: 0.8125rem;
  --onpu-text-body: 1rem;
  --onpu-text-title: 1.125rem;
  --onpu-text-headline: 1.375rem;
  --onpu-text-display: 1.75rem;

  /* Extended motion grammar */
  --onpu-duration-press: 100ms;
  --onpu-duration-sheet-open: 500ms;
  --onpu-duration-sheet-close: 300ms;
  --onpu-duration-dialog-open: 200ms;
  --onpu-duration-dialog-close: 150ms;
  --onpu-ease-sheet: cubic-bezier(0.32, 0.72, 0, 1);
  --onpu-ease-spring: cubic-bezier(0.34, 1.56, 0.64, 1);
${extraTokens}
}

:root[data-en-appearance="light"],
:root[data-theme="light"] {
  color-scheme: light;
}

@media (prefers-color-scheme: dark) {
  :root:not([data-en-appearance="light"]):not([data-theme="light"]) {
    color-scheme: dark;
    --onpu-paper: ${PRISM_FANFARE_DARK_PALETTE.stagePaper};
    --onpu-coral: ${PRISM_FANFARE_DARK_PALETTE.primary};
    --onpu-coral-strong: ${darkTokens['--onpu-coral-strong'] ?? '#FF7CC0'};
    --onpu-coral-soft: rgba(255, 108, 183, 0.2);
    --onpu-pink: ${darkTokens['--onpu-pink'] ?? '#FF6CB7'};
    --onpu-pink-strong: ${darkTokens['--onpu-pink-strong'] ?? '#FF7CC0'};
    --onpu-pink-soft: rgba(255, 108, 183, 0.2);
    --onpu-orchid: ${darkTokens['--onpu-orchid'] ?? '#A97FFF'};
    --onpu-orchid-strong: ${darkTokens['--onpu-orchid-strong'] ?? '#C3A6FF'};
    --onpu-orchid-soft: rgba(169, 127, 255, 0.22);
    --onpu-sky: ${PRISM_FANFARE_DARK_PALETTE.secondary};
    --onpu-sky-strong: ${darkTokens['--onpu-sky-strong'] ?? '#5ED8FA'};
    --onpu-sky-soft: rgba(77, 210, 247, 0.2);
    --onpu-cyan: ${darkTokens['--onpu-cyan'] ?? '#4DD2F7'};
    --onpu-cyan-strong: ${darkTokens['--onpu-cyan-strong'] ?? '#5ED8FA'};
    --onpu-gold: ${PRISM_FANFARE_DARK_PALETTE.accent};
    --onpu-gold-rim: ${darkTokens['--onpu-gold-rim'] ?? '#E8AE2E'};
    --onpu-gold-strong: ${darkTokens['--onpu-gold-strong'] ?? '#FFD873'};
    --onpu-gold-soft: rgba(255, 209, 92, 0.2);
    --onpu-mint: ${darkTokens['--onpu-mint'] ?? '#3CD69A'};
    --onpu-mint-strong: ${darkTokens['--onpu-mint-strong'] ?? '#5AE3AD'};
    --onpu-mint-soft: rgba(60, 214, 154, 0.2);
    --onpu-ink: ${PRISM_FANFARE_DARK_PALETTE.ink};
    --onpu-ink-muted: ${PRISM_FANFARE_DARK_PALETTE.mutedInk};
    --onpu-ink-on-light: #3D2638;
    --onpu-ink-on-rainbow: #3D2638;
    --onpu-surface: ${PRISM_FANFARE_DARK_PALETTE.surface};
    --onpu-surface-elevated: #2E2144;
    --onpu-surface-soft: #221734;
    --onpu-card-gradient: linear-gradient(180deg, #2C1F40 0%, #241935 62%, #1E1430 100%);
    --onpu-pill-bg: #2E2144;
    --onpu-border: ${PRISM_FANFARE_DARK_PALETTE.border};
    --onpu-brick-lavender: #221734;
    --onpu-brick-buttercream: #281D38;
    --onpu-lace-pink: #38224A;
    --onpu-shadow-sm: 0 2px 6px rgba(5, 2, 12, 0.45), 0 4px 12px rgba(5, 2, 12, 0.35);
    --onpu-shadow-md: 0 4px 10px rgba(5, 2, 12, 0.5), 0 12px 28px rgba(142, 86, 242, 0.22);
    --onpu-shadow-lg: 0 8px 18px rgba(5, 2, 12, 0.55), 0 24px 48px rgba(169, 127, 255, 0.28);
    --onpu-sticker-shadow:
      0 2px 0 #1A1228,
      0 -2px 0 #1A1228,
      2px 0 0 #1A1228,
      -2px 0 0 #1A1228,
      0 5px 14px rgba(255, 108, 183, 0.35);

    /* Formalized dark semantic layer */
    --onpu-canvas: #1C1228;
    --onpu-sheet: #261833;
    --onpu-raised: #31203F;
    --onpu-sunken: #170E21;
    --onpu-line: rgba(255, 220, 240, 0.12);
    --onpu-ink-faint: #A08AA8;
    --onpu-ink-on-jewel: #FFFFFF;
    --onpu-rhythm: #FF5FB0;
    --onpu-melody: #3FD0F2;
    --onpu-reward: #F6C443;
    --onpu-success: #34D39A;
    --onpu-magic: #A77BFF;
    --onpu-jewel-rim: #E8AE2E;
    --onpu-focus: #FFF4FA;
    --onpu-focus-gap: #1C1228;
    --onpu-surface-translucent: color-mix(in oklab, #261833 74%, transparent);
    --onpu-warn-soft: rgba(246, 196, 67, 0.14);
    --onpu-warn-border: rgba(246, 196, 67, 0.42);
    --onpu-danger-soft: rgba(248, 113, 113, 0.14);
    --onpu-danger-border: rgba(248, 113, 113, 0.45);
    --en-tab-selected-color: #FF6DB8;
    --en-tab-hover-color: #FF8DC8;
  }
}

:root[data-en-appearance="dark"],
:root[data-theme="dark"] {
  color-scheme: dark;
  --onpu-paper: ${PRISM_FANFARE_DARK_PALETTE.stagePaper};
  --onpu-coral: ${PRISM_FANFARE_DARK_PALETTE.primary};
  --onpu-coral-strong: ${darkTokens['--onpu-coral-strong'] ?? '#FF7CC0'};
  --onpu-coral-soft: rgba(255, 108, 183, 0.2);
  --onpu-pink: ${darkTokens['--onpu-pink'] ?? '#FF6CB7'};
  --onpu-pink-strong: ${darkTokens['--onpu-pink-strong'] ?? '#FF7CC0'};
  --onpu-pink-soft: rgba(255, 108, 183, 0.2);
  --onpu-orchid: ${darkTokens['--onpu-orchid'] ?? '#A97FFF'};
  --onpu-orchid-strong: ${darkTokens['--onpu-orchid-strong'] ?? '#C3A6FF'};
  --onpu-orchid-soft: rgba(169, 127, 255, 0.22);
  --onpu-sky: ${PRISM_FANFARE_DARK_PALETTE.secondary};
  --onpu-sky-strong: ${darkTokens['--onpu-sky-strong'] ?? '#5ED8FA'};
  --onpu-sky-soft: rgba(77, 210, 247, 0.2);
  --onpu-cyan: ${darkTokens['--onpu-cyan'] ?? '#4DD2F7'};
  --onpu-cyan-strong: ${darkTokens['--onpu-cyan-strong'] ?? '#5ED8FA'};
  --onpu-gold: ${PRISM_FANFARE_DARK_PALETTE.accent};
  --onpu-gold-rim: ${darkTokens['--onpu-gold-rim'] ?? '#E8AE2E'};
  --onpu-gold-strong: ${darkTokens['--onpu-gold-strong'] ?? '#FFD873'};
  --onpu-gold-soft: rgba(255, 209, 92, 0.2);
  --onpu-mint: ${darkTokens['--onpu-mint'] ?? '#3CD69A'};
  --onpu-mint-strong: ${darkTokens['--onpu-mint-strong'] ?? '#5AE3AD'};
  --onpu-mint-soft: rgba(60, 214, 154, 0.2);
  --onpu-ink: ${PRISM_FANFARE_DARK_PALETTE.ink};
  --onpu-ink-muted: ${PRISM_FANFARE_DARK_PALETTE.mutedInk};
  --onpu-ink-on-light: #3D2638;
  --onpu-ink-on-rainbow: #3D2638;
  --onpu-surface: ${PRISM_FANFARE_DARK_PALETTE.surface};
  --onpu-surface-elevated: #2E2144;
  --onpu-surface-soft: #221734;
  --onpu-card-gradient: linear-gradient(180deg, #2C1F40 0%, #241935 62%, #1E1430 100%);
  --onpu-pill-bg: #2E2144;
  --onpu-border: ${PRISM_FANFARE_DARK_PALETTE.border};
  --onpu-brick-lavender: #221734;
  --onpu-brick-buttercream: #281D38;
  --onpu-lace-pink: #38224A;
  --onpu-shadow-sm: 0 2px 6px rgba(5, 2, 12, 0.45), 0 4px 12px rgba(5, 2, 12, 0.35);
  --onpu-shadow-md: 0 4px 10px rgba(5, 2, 12, 0.5), 0 12px 28px rgba(142, 86, 242, 0.22);
  --onpu-shadow-lg: 0 8px 18px rgba(5, 2, 12, 0.55), 0 24px 48px rgba(169, 127, 255, 0.28);
  --onpu-sticker-shadow:
    0 2px 0 #1A1228,
    0 -2px 0 #1A1228,
    2px 0 0 #1A1228,
    -2px 0 0 #1A1228,
    0 5px 14px rgba(255, 108, 183, 0.35);
  --onpu-canvas: #1C1228;
  --onpu-sheet: #261833;
  --onpu-raised: #31203F;
  --onpu-sunken: #170E21;
  --onpu-line: rgba(255, 220, 240, 0.12);
  --onpu-ink-faint: #A08AA8;
  --onpu-ink-on-jewel: #FFFFFF;
  --onpu-rhythm: #FF5FB0;
  --onpu-melody: #3FD0F2;
  --onpu-reward: #F6C443;
  --onpu-success: #34D39A;
  --onpu-magic: #A77BFF;
  --onpu-jewel-rim: #E8AE2E;
  --onpu-focus: #FFF4FA;
  --onpu-focus-gap: #1C1228;
  --onpu-surface-translucent: color-mix(in oklab, #261833 74%, transparent);
  --onpu-warn-soft: rgba(246, 196, 67, 0.14);
  --onpu-warn-border: rgba(246, 196, 67, 0.42);
  --onpu-danger-soft: rgba(248, 113, 113, 0.14);
  --onpu-danger-border: rgba(248, 113, 113, 0.45);
  --en-tab-selected-color: #FF6DB8;
  --en-tab-hover-color: #FF8DC8;
}

.onpu-sticker-heading {
  font-family: var(--onpu-font-display);
  font-weight: 800;
  text-shadow: var(--onpu-sticker-shadow);
  text-wrap: balance;
}

@media (prefers-reduced-transparency: reduce) {
  :root {
    --onpu-surface-translucent: var(--onpu-sheet);
  }
}

@media (prefers-reduced-motion: reduce) {
  :root {
    --onpu-duration-instant: 0ms;
    --onpu-duration-fast: 0ms;
    --onpu-duration-celebrate: 0ms;
    --onpu-duration-press: 0ms;
    --onpu-duration-sheet-open: 200ms;
    --onpu-duration-sheet-close: 150ms;
    --onpu-duration-dialog-open: 150ms;
    --onpu-duration-dialog-close: 120ms;
  }
}
`.trim();

  return `${enReveCss}\n\n${onpuSemanticCss}`;
}

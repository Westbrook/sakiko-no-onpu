import {
  colorFromHex,
  emitThemeCSS,
  type ResolvedTheme,
  resolveTheme,
  type ThemeCSSOptions,
} from '@en-reve/tokens';
import type { PackThemePalette } from '@sakiko/pedagogy';

/**
 * Default "Prism Fanfare" palette inspired by Pretty Cure's radiant optimism,
 * balanced with calm warm-ivory score paper for Operate-mode notation legibility.
 */
export const PRISM_FANFARE_PALETTE: PackThemePalette = {
  name: 'prism-fanfare',
  stagePaper: '#FFFDF8',
  primary: '#E8437C',
  secondary: '#12A8D8',
  accent: '#E5A91A',
  ink: '#1F1B2E',
  mutedInk: '#5C5470',
  surface: '#FFFFFF',
  border: '#EADEE6',
  tokens: {
    '--onpu-coral-strong': '#C7245E',
    '--onpu-sky-strong': '#0B7FA8',
    '--onpu-gold-strong': '#B8800B',
    '--onpu-mint': '#16A36E',
  },
};

/**
 * Resolve a WCAG-checked @en-reve/tokens theme for the active ContentPack palette.
 * Uses #C7245E (Cure Coral Strong) for interactive text contrast >= 4.5:1 while keeping
 * #E8437C available on --onpu-coral for radiant display badges and crests.
 */
export function createPrismTheme(palette: PackThemePalette = PRISM_FANFARE_PALETTE): ResolvedTheme {
  const accessibleAccent = palette.tokens?.['--onpu-coral-strong'] ?? '#C7245E';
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
 * Emit the full coordinated @en-reve/tokens stylesheet plus --onpu-* semantic custom properties.
 * Pure string generation: 100% SSR-safe with zero browser globals.
 */
export function emitPrismThemeCSS(
  palette: PackThemePalette = PRISM_FANFARE_PALETTE,
  options: ThemeCSSOptions = { scope: 'root', colorScheme: true },
): string {
  const theme = createPrismTheme(palette);
  const enReveCss = emitThemeCSS(theme, options);
  const extraTokens = palette.tokens
    ? Object.entries(palette.tokens)
        .map(([key, value]) => `  ${key}: ${value};`)
        .join('\n')
    : '';

  const onpuSemanticCss = `
:root {
  --onpu-paper: ${palette.stagePaper};
  --onpu-coral: ${palette.primary};
  --onpu-coral-strong: ${palette.tokens?.['--onpu-coral-strong'] ?? '#C7245E'};
  --onpu-coral-soft: rgba(232, 67, 124, 0.12);
  --onpu-sky: ${palette.secondary};
  --onpu-sky-strong: ${palette.tokens?.['--onpu-sky-strong'] ?? '#0B7FA8'};
  --onpu-sky-soft: rgba(18, 168, 216, 0.14);
  --onpu-gold: ${palette.accent};
  --onpu-gold-strong: ${palette.tokens?.['--onpu-gold-strong'] ?? '#B8800B'};
  --onpu-gold-soft: rgba(229, 169, 26, 0.16);
  --onpu-mint: ${palette.tokens?.['--onpu-mint'] ?? '#16A36E'};
  --onpu-mint-soft: rgba(22, 163, 110, 0.14);
  --onpu-ink: ${palette.ink};
  --onpu-ink-muted: ${palette.mutedInk};
  --onpu-surface: ${palette.surface};
  --onpu-border: ${palette.border};

  /* Concentric border radii (R_outer = R_inner + padding) */
  --onpu-radius-sm: 10px;
  --onpu-radius-md: 16px;
  --onpu-radius-lg: 24px;
  --onpu-radius-pill: 9999px;

  /* Layered transparent elevation shadows */
  --onpu-shadow-sm: 0 1px 2px rgba(31, 27, 46, 0.06), 0 2px 6px rgba(31, 27, 46, 0.04);
  --onpu-shadow-md: 0 2px 4px rgba(31, 27, 46, 0.06), 0 8px 20px rgba(31, 27, 46, 0.08);
  --onpu-shadow-lg: 0 4px 10px rgba(31, 27, 46, 0.08), 0 18px 36px rgba(232, 67, 124, 0.14);

  /* Motion grammar */
  --onpu-ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  --onpu-duration-instant: 90ms;
  --onpu-duration-fast: 160ms;
  --onpu-duration-celebrate: 380ms;

  /* Typography */
  --onpu-font-sans: "Hiragino Kaku Gothic ProN", "BIZ UDPGothic", "Noto Sans JP", system-ui, -apple-system, sans-serif;
  --onpu-font-display: "Hiragino Maru Gothic ProN", "Rounded Mplus 1c", "BIZ UDPGothic", system-ui, sans-serif;
${extraTokens}
}

@media (prefers-reduced-motion: reduce) {
  :root {
    --onpu-duration-instant: 0ms;
    --onpu-duration-fast: 0ms;
    --onpu-duration-celebrate: 0ms;
  }
}
`.trim();

  return `${enReveCss}\n\n${onpuSemanticCss}`;
}

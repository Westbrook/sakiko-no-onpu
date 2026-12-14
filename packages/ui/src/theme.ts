import {
  colorFromHex,
  emitThemeCSS,
  type ResolvedTheme,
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
 * Resolve a WCAG-checked @en-reve/tokens theme for the active ContentPack palette.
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
 * Emit the full coordinated @en-reve/tokens stylesheet plus --onpu-* semantic custom properties.
 * Pure string generation: 100% SSR-safe with zero browser globals.
 */
export function emitPrismThemeCSS(
  palette: PackThemePalette = PRISM_FANFARE_PALETTE,
  options: ThemeCSSOptions = { scope: 'root', colorScheme: true },
): string {
  const theme = createPrismTheme(palette);
  const enReveCss = emitThemeCSS(theme, options);
  const tokens = palette.tokens ?? {};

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
        .map(([key, value]) => `  ${key}: ${value};`)
        .join('\n')
    : '';

  const onpuSemanticCss = `
:root {
  --onpu-paper: ${palette.stagePaper};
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
  --onpu-surface: ${palette.surface};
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
${extraTokens}
}

.onpu-sticker-heading {
  font-family: var(--onpu-font-display);
  font-weight: 800;
  text-shadow: var(--onpu-sticker-shadow);
  text-wrap: balance;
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

import type { PackThemePalette } from '@sakiko/pedagogy';

/**
 * Prism Fanfare light-mode-first palette.
 * Designed for music-stand readability (Warm Ivory Score Paper) paired with
 * radiant Pretty Cure-inspired accents (Cure Coral, Sky Prism, Starlight Brass)
 * mapped cleanly to @en-reve/tokens and --onpu-* semantic CSS variables.
 */
export const PRISM_THEME_PALETTE: PackThemePalette = {
  name: 'Prism Fanfare',
  stagePaper: '#fffcf7',
  primary: '#d9386b',
  secondary: '#0b7fa8',
  accent: '#b87b00',
  ink: '#1e1b2e',
  mutedInk: '#59546d',
  surface: '#ffffff',
  border: '#e8dfd3',
  tokens: {
    '--onpu-stage-paper': '#fffcf7',
    '--onpu-stage-paper-tint': '#faf3e8',
    '--onpu-cure-coral': '#d9386b',
    '--onpu-cure-coral-soft': '#fdebf1',
    '--onpu-cure-coral-strong': '#b82555',
    '--onpu-sky-prism': '#0b7fa8',
    '--onpu-sky-prism-soft': '#e5f6fc',
    '--onpu-starlight-brass': '#b87b00',
    '--onpu-starlight-fill': '#f4b938',
    '--onpu-starlight-soft': '#fef6df',
    '--onpu-ink': '#1e1b2e',
    '--onpu-muted-ink': '#59546d',
    '--onpu-surface': '#ffffff',
    '--onpu-border': '#e8dfd3',
    '--en-color-background': '#fffcf7',
    '--en-color-surface': '#ffffff',
    '--en-color-surface-subtle': '#faf3e8',
    '--en-color-primary': '#d9386b',
    '--en-color-primary-hover': '#b82555',
    '--en-color-secondary': '#0b7fa8',
    '--en-color-accent': '#b87b00',
    '--en-color-text': '#1e1b2e',
    '--en-color-text-muted': '#59546d',
    '--en-color-border': '#e8dfd3',
    '--en-focus-ring': '#0b7fa8',
  },
};

export const TRACK_MOTIF_COLORS = {
  sparklingPrismMarch: '#d9386b',
  duetCourageFanfare: '#0b7fa8',
  starlightRibbonWaltz: '#b87b00',
} as const;

import { css } from 'lit';

/**
 * Shared CSS recipes for the five formalized Sakiko's Notes control tiers:
 * 1. Jewel (primary action — `<onpu-jewel-button shape="orb|bar">`, 1 per screen)
 * 2. Secondary (borderless tonal pill — `<en-button variant="secondary">`)
 * 3. Icon (44×44 circular button — `<en-button variant="ghost" icon-only>`)
 * 4. Row (full-row clickable target — `<onpu-row>`)
 * 5. Choice (`<en-segmented-control>` / `<en-switch>`)
 */
export const onpuControlStyles = css`
  /* Custom-themed En Reve buttons matching Sakiko's Secondary & Icon tiers */
  en-button[variant='secondary'] {
    --en-button-background: var(--onpu-raised, #31203f);
    --en-button-rest-background: var(--onpu-raised, #31203f);
    --en-button-border-color: transparent;
    --en-button-color: var(--onpu-ink, #fff4fa);
    --en-button-rest-color: var(--onpu-ink, #fff4fa);
    --en-button-hover-background: color-mix(
      in oklab,
      var(--onpu-ink, #fff4fa) 9%,
      var(--onpu-raised, #31203f)
    );
    --en-button-hover-color: var(--onpu-ink, #fff4fa);
    --en-button-pressed-background: color-mix(
      in oklab,
      var(--onpu-canvas, #1c1228) 12%,
      var(--onpu-raised, #31203f)
    );
    --en-button-radius: var(--onpu-radius-pill, 9999px);
    --en-control-min-size: 44px;
    --en-button-inline-padding: 16px;
    font-family: var(--onpu-font-sans, system-ui, sans-serif);
    font-weight: 700;
  }

  en-button[variant='ghost'][icon-only] {
    --en-button-background: color-mix(in oklab, var(--onpu-ink, #fff4fa) 7%, transparent);
    --en-button-rest-background: color-mix(in oklab, var(--onpu-ink, #fff4fa) 7%, transparent);
    --en-button-border-color: transparent;
    --en-button-color: var(--onpu-ink-muted, #c9b3cf);
    --en-button-rest-color: var(--onpu-ink-muted, #c9b3cf);
    --en-button-hover-background: var(--onpu-raised, #31203f);
    --en-button-hover-color: var(--onpu-ink, #fff4fa);
    --en-button-pressed-background: color-mix(
      in oklab,
      var(--onpu-canvas, #1c1228) 14%,
      var(--onpu-raised, #31203f)
    );
    --en-button-radius: 50%;
    --en-control-min-size: 44px;
    --en-button-inline-size: 44px;
    --en-button-inline-padding: 0;
  }

  en-button.onpu-btn-compact {
    --en-control-min-size: 30px;
    --en-size-target-touch: 30px;
    --en-button-inline-padding: 9px;
    font-size: 0.74rem;
  }

  en-button.onpu-icon-compact {
    --en-control-min-size: 24px;
    --en-size-target-touch: 24px;
    --en-button-inline-size: 24px;
    font-size: 0.84rem;
  }

  @media (max-width: 680px) {
    en-button.onpu-btn-compact {
      --en-button-inline-padding: 6px;
      font-size: 0.68rem;
    }
  }

  /* Match En Reve's .en-icon layout contract on slotted button icons so glyphs center with zero line-box drift */
  en-button > [slot='prefix'],
  en-button > [slot='suffix'] {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    line-height: 1;
    vertical-align: middle;
    color: inherit;
  }

  en-button > [slot='prefix'] > svg,
  en-button > [slot='suffix'] > svg {
    display: block;
    flex: none;
  }

  en-button > en-icon[slot='prefix'],
  en-button > en-icon[slot='suffix'] {
    --en-icon-size: 16px;
    --en-size-icon-stroke: 2px;
  }

  en-button.onpu-btn-compact > en-icon[slot='prefix'],
  en-button.onpu-btn-compact > en-icon[slot='suffix'] {
    --en-icon-size: 14px;
  }

  en-button[icon-only] > en-icon[slot='prefix'],
  en-button[icon-only] > en-icon[slot='suffix'] {
    --en-icon-size: 18px;
  }

  en-button.onpu-icon-compact > en-icon[slot='prefix'],
  en-button.onpu-icon-compact > en-icon[slot='suffix'] {
    --en-icon-size: 14px;
  }

  .onpu-btn-reset {
    appearance: none;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    touch-action: manipulation;
    user-select: none;
  }
`;

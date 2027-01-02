import { css } from 'lit';

/**
 * Shared CSS recipes for the five formalized Sakiko's Notes control tiers:
 * 1. Jewel (primary action — `<onpu-jewel-button shape="orb|bar">`, 1 per screen)
 * 2. Secondary (borderless tonal pill — `<en-button variant="secondary">` or `.onpu-sec-btn`)
 * 3. Icon (44×44 circular button — `<en-button variant="ghost" icon-only>` or `.onpu-icon-btn`)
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

  .onpu-sec-btn {
    appearance: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 44px;
    padding: 0 16px;
    border: 0;
    border-radius: var(--onpu-radius-pill, 9999px);
    background: var(--onpu-raised, #31203f);
    color: var(--onpu-ink, #fff4fa);
    font-family: var(--onpu-font-sans, system-ui, sans-serif);
    font-size: 0.9375rem;
    font-weight: 700;
    cursor: pointer;
    white-space: nowrap;
    -webkit-tap-highlight-color: transparent;
    touch-action: manipulation;
    user-select: none;
    transition:
      transform var(--onpu-duration-press, 100ms) var(--onpu-ease-out, ease-out),
      filter var(--onpu-duration-fast, 160ms) var(--onpu-ease-out, ease-out);
  }

  .onpu-icon-btn {
    appearance: none;
    display: inline-grid;
    place-items: center;
    width: 44px;
    height: 44px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: color-mix(in oklab, var(--onpu-ink, #fff4fa) 7%, transparent);
    color: var(--onpu-ink-muted, #c9b3cf);
    font: inherit;
    cursor: pointer;
    flex-shrink: 0;
    -webkit-tap-highlight-color: transparent;
    touch-action: manipulation;
    user-select: none;
    transition:
      transform var(--onpu-duration-press, 100ms) var(--onpu-ease-out, ease-out),
      background-color var(--onpu-duration-fast, 160ms) var(--onpu-ease-out, ease-out);
  }

  @media (hover: hover) and (pointer: fine) {
    .onpu-sec-btn:hover:not(:disabled):not([aria-disabled='true']) {
      filter: brightness(1.08);
    }

    .onpu-icon-btn:hover:not(:disabled):not([aria-disabled='true']) {
      background: var(--onpu-raised, #31203f);
      color: var(--onpu-ink, #fff4fa);
    }
  }

  .onpu-sec-btn:active:not(:disabled):not([aria-disabled='true']),
  .onpu-icon-btn:active:not(:disabled):not([aria-disabled='true']) {
    transform: scale(0.96);
    filter: brightness(0.95);
  }

  .onpu-sec-btn:focus-visible,
  .onpu-icon-btn:focus-visible {
    outline: 2px solid var(--onpu-focus, #fff4fa);
    outline-offset: 2px;
    box-shadow: 0 0 0 2px var(--onpu-focus-gap, #1c1228);
  }

  .onpu-sec-btn:disabled,
  .onpu-sec-btn[aria-disabled='true'],
  .onpu-icon-btn:disabled,
  .onpu-icon-btn[aria-disabled='true'] {
    opacity: 0.45;
    cursor: not-allowed;
    filter: saturate(0.3);
  }

  @media (prefers-reduced-motion: reduce) {
    .onpu-sec-btn,
    .onpu-icon-btn {
      transition: none;
    }
  }
`;

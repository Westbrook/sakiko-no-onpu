import { css } from 'lit';

/**
 * Shared responsive styling for En Reve `<en-dialog class="onpu-content-dialog">`.
 *
 * - On phones (< 640px): docks to the bottom edge as a rounded bottom sheet.
 * - On desktop (>= 640px): renders as a centered modal dialog.
 * - Relies on En Reve `<en-dialog>` for native top-layer `<dialog>`, scroll lock,
 *   focus trapping, Escape dismissal, and `closedby="any"` backdrop dismissal.
 */
export const onpuSheetStyles = css`
  en-dialog.onpu-content-dialog {
    --en-overlay-max-inline-size: min(560px, 92vw);
    --en-overlay-max-block-size: min(90dvh, 780px);
    --en-overlay-background: var(--onpu-sheet, #261833);
    --en-overlay-border-color: var(--onpu-line, rgba(255, 220, 240, 0.12));
    --en-overlay-color: var(--onpu-ink, #fff4fa);
    --en-overlay-radius: 26px;
    --en-overlay-padding: 16px;
  }

  en-dialog.onpu-content-dialog::part(surface) {
    box-shadow: 0 24px 64px rgba(0, 0, 0, 0.45);
    overscroll-behavior: contain;
  }

  en-dialog.onpu-content-dialog::part(header) {
    padding-block-end: 4px;
  }

  en-dialog.onpu-content-dialog::part(description) {
    display: none;
  }

  en-dialog.onpu-content-dialog::part(footer) {
    display: none;
  }

  /* Victory curtain keeps Save/Review/Replay + primary CTA with no X button (Escape/backdrop dismisses) */
  en-dialog.onpu-victory-dialog::part(close) {
    display: none;
  }

  @media (max-width: 639px) {
    en-dialog.onpu-content-dialog {
      --en-overlay-max-inline-size: 100vw;
      --en-overlay-max-block-size: 90dvh;
      --en-overlay-padding: 14px;
    }

    en-dialog.onpu-content-dialog::part(surface) {
      width: 100%;
      margin-block: auto 0;
      margin-inline: 0;
      border-start-start-radius: 24px;
      border-start-end-radius: 24px;
      border-end-start-radius: 0;
      border-end-end-radius: 0;
      padding-bottom: max(18px, env(safe-area-inset-bottom, 0px));
    }
  }
`;

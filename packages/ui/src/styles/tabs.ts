import { css } from 'lit';

/**
 * Shared custom-themed En Reve `<en-tabs>` styling for Sakiko's Notes.
 * Consumed by both the main app shell and the standalone styleguide so tab
 * chrome stays visually identical across surfaces.
 */
export const onpuTabStyles = css`
  en-tabs.onpu-tabs {
    --en-tab-selected-background: transparent;
    --en-tab-indicator-color: transparent;
    --en-color-line: transparent;
  }

  en-tabs.onpu-tabs en-tab {
    font-family: var(--onpu-font-display, 'Zen Maru Gothic', system-ui, sans-serif);
    font-weight: 800;
    border-radius: var(--onpu-radius-pill, 9999px);
    color: var(--onpu-ink-muted, #6b5066);
    --en-tab-background: transparent;
    --en-tab-border-color: transparent;
    --en-tab-color: var(--onpu-ink-muted, #6b5066);
    --en-tab-selected-background: transparent;
    --en-tab-selected-border-color: transparent;
  }

  en-tabs.onpu-tabs en-tab:not([selected]) .onpu-tab-icon {
    opacity: 0.62;
    filter: saturate(0.45);
    transition:
      opacity var(--onpu-duration-fast, 160ms) var(--onpu-ease-out, ease-out),
      filter var(--onpu-duration-fast, 160ms) var(--onpu-ease-out, ease-out);
  }

  en-tabs.onpu-tabs en-tab[selected] .onpu-tab-icon {
    opacity: 1;
    filter: none;
  }

  .onpu-tab-label {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    white-space: nowrap;
    line-height: 1.1;
  }

  .onpu-tab-icon {
    display: block;
    flex-shrink: 0;
  }
`;

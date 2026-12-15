import { PRISM_FANFARE_PACK } from '@sakiko/content-prism-fanfare';
import type { Locale } from '@sakiko/pedagogy';
import type { OnpuAdminListenDetail, OnpuAdminLocaleChangeDetail } from '@sakiko/ui';
import { css, html, LitElement } from 'lit';
import { type LivePracticeTelemetry, PracticeSessionEngine } from './practice-engine.ts';

/**
 * `<onpu-admin-page>`
 *
 * Thin page container for `/admin` that mounts the reusable `<onpu-admin-review>`
 * dashboard and connects `PracticeSessionEngine` for live reference audio auditioning.
 */
export class OnpuAdminPage extends LitElement {
  static override properties = {
    initialLocale: { type: String, attribute: 'initial-locale' },
    locale: { state: true },
    playingExerciseId: { state: true },
    telemetry: { state: true },
  };

  declare initialLocale: Locale;
  declare locale: Locale;
  declare playingExerciseId: string | null;
  declare telemetry: LivePracticeTelemetry;

  private readonly engine: PracticeSessionEngine;
  private startingPlayback = false;

  static override styles = css`
    :host {
      display: block;
    }
  `;

  constructor() {
    super();
    this.initialLocale = 'ja';
    this.locale = 'ja';
    this.playingExerciseId = null;
    this.engine = new PracticeSessionEngine((next) => {
      this.telemetry = next;
      if (!this.startingPlayback && next.phase === 'idle' && this.playingExerciseId !== null) {
        this.playingExerciseId = null;
      }
    });
    this.telemetry = this.engine.getTelemetry();
  }

  override willUpdate(changed: Map<PropertyKey, unknown>): void {
    if (
      changed.has('initialLocale') &&
      (this.initialLocale === 'ja' || this.initialLocale === 'en')
    ) {
      this.locale = this.initialLocale;
    }
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.engine.stop();
  }

  private handleLocaleChange(e: CustomEvent<OnpuAdminLocaleChangeDetail>): void {
    const next = e.detail.locale;
    this.locale = next;

    if (typeof document !== 'undefined') {
      document.documentElement.lang = next;
      // biome-ignore lint/suspicious/noDocumentCookie: lightweight SSR locale preference cookie
      document.cookie = `onpu_lang=${next}; path=/; max-age=31536000; samesite=lax`;
    }
    if (typeof window !== 'undefined' && typeof window.history?.replaceState === 'function') {
      const url = new URL(window.location.href);
      if (next === 'en') url.searchParams.set('lang', 'en');
      else url.searchParams.delete('lang');
      window.history.replaceState({}, '', url.toString());
    }
  }

  private async handleListen(e: CustomEvent<OnpuAdminListenDetail>): Promise<void> {
    const { exercise } = e.detail;
    this.startingPlayback = true;
    this.playingExerciseId = exercise.id;
    try {
      await this.engine.playReference(exercise, {
        tempoScale: 1,
        concertPitchHz: 442,
        metronomeEnabled: true,
        disappearingMetronome: false,
      });
    } finally {
      this.startingPlayback = false;
      if (this.telemetry.phase === 'idle') {
        this.playingExerciseId = null;
      }
    }
  }

  private handleStop(): void {
    this.playingExerciseId = null;
    this.engine.stop();
  }

  override render() {
    const backHref = this.locale === 'en' ? '/?lang=en' : '/';
    return html`
      <onpu-admin-review
        data-testid="admin-review"
        .pack=${PRISM_FANFARE_PACK}
        .locale=${this.locale}
        .playingExerciseId=${this.playingExerciseId}
        .playheadBeat=${this.telemetry.playheadBeat}
        .backHref=${backHref}
        @onpu-admin-locale-change=${this.handleLocaleChange}
        @onpu-admin-listen=${this.handleListen}
        @onpu-admin-stop=${this.handleStop}
      ></onpu-admin-review>
    `;
  }
}

export function defineOnpuAdminPage(): void {
  if (typeof customElements !== 'undefined' && !customElements.get('onpu-admin-page')) {
    customElements.define('onpu-admin-page', OnpuAdminPage);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'onpu-admin-page': OnpuAdminPage;
  }
}

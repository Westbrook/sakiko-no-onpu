import type { ReactiveController, ReactiveControllerHost } from 'lit';
import { Signal } from 'signal-polyfill';

/**
 * Minimal SSR-safe Lit ReactiveController that bridges signal-polyfill Signals
 * to a LitElement host's `requestUpdate()`.
 *
 * - Safe during Lit SSR: never touches `window` or `document`, and only schedules
 *   microtask updates while connected.
 * - Never mutates tracked state inside the watcher callback.
 */
export class SignalWatcherController<T> implements ReactiveController {
  private readonly host: ReactiveControllerHost;
  private readonly computed: Signal.Computed<T>;
  private watcher: Signal.subtle.Watcher | null = null;
  private pending = false;
  private connected = false;

  constructor(host: ReactiveControllerHost, getter: () => T) {
    this.host = host;
    this.computed = new Signal.Computed(getter);
    host.addController(this);
  }

  /** Read the current derived value (always safe in SSR and client). */
  get value(): T {
    return this.computed.get();
  }

  hostConnected(): void {
    this.connected = true;
    // Prime the computed graph before watching
    this.computed.get();
    this.watcher = new Signal.subtle.Watcher(() => {
      if (!this.connected || this.pending) return;
      this.pending = true;
      queueMicrotask(() => {
        this.pending = false;
        if (!this.connected || !this.watcher) return;
        // Re-evaluate and re-arm watcher, then notify Lit host
        this.computed.get();
        this.watcher.watch();
        this.host.requestUpdate();
      });
    });
    this.watcher.watch(this.computed);
  }

  hostDisconnected(): void {
    this.connected = false;
    this.pending = false;
    if (this.watcher) {
      this.watcher.unwatch(this.computed);
      this.watcher = null;
    }
  }
}

/** Convenience factory to attach a reactive Signal subscription to any LitElement. */
export function watchSignal<T>(
  host: ReactiveControllerHost,
  getter: () => T,
): SignalWatcherController<T> {
  return new SignalWatcherController(host, getter);
}

import type {
  FsrsCardState,
  Locale,
  PracticeEvent,
  PracticeScopeMode,
  ThroughLineStage,
} from '@sakiko/pedagogy';
import type { KeepsakeRecord } from '@sakiko/ui';

export interface UserPreferences {
  readonly locale: Locale;
  readonly furiganaEnabled: boolean;
  readonly concertPitchHz: 442 | 440;
  readonly showConcertBadge: boolean;
  readonly showFingerings: boolean;
  readonly showRhythmSyllables: boolean;
  readonly selectedSongId: string;
  readonly selectedStage: ThroughLineStage;
  readonly scopeMode: PracticeScopeMode;
  readonly calibratedLatencyMs: number;
}

export interface PersistedStageProgress {
  readonly songId: string;
  readonly completed: readonly ThroughLineStage[];
  readonly rhythm: readonly ThroughLineStage[];
  readonly trumpet: readonly ThroughLineStage[];
}

export interface PracticeSnapshot {
  readonly schemaVersion: 1;
  readonly exportedAt: string;
  readonly learnerId: string;
  readonly deviceId: string;
  readonly preferences: Partial<UserPreferences>;
  readonly fsrsCards: readonly FsrsCardState[];
  readonly stageProgress: readonly PersistedStageProgress[];
  readonly keepsakes: readonly KeepsakeRecord[];
  readonly events: readonly PracticeEvent[];
}

export interface PracticeRepository {
  readonly learnerId: string;
  readonly deviceId: string;
  loadSnapshot(): Promise<PracticeSnapshot>;
  appendEvent(event: PracticeEvent): Promise<void>;
  saveFsrsCard(card: FsrsCardState): Promise<void>;
  saveStageProgress(progress: PersistedStageProgress): Promise<void>;
  saveKeepsakes(keepsakes: readonly KeepsakeRecord[]): Promise<void>;
  savePreferences(prefs: Partial<UserPreferences>): Promise<void>;
  exportKeepsakeJson(): Promise<string>;
  importKeepsakeJson(jsonText: string): Promise<PracticeSnapshot>;
}

const DB_NAME = 'sakiko-no-onpu-v1';
const DB_VERSION = 1;
const STORE_EVENTS = 'events';
const STORE_FSRS = 'fsrs';
const STORE_STAGES = 'stages';
const STORE_META = 'meta';

/**
 * Generate a time-ordered UUIDv7 string (RFC 9562) for idempotent event logs.
 * Works identically in Node SSR and browsers.
 */
export function generateUuidV7(nowMs: number = Date.now()): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  // 48-bit big-endian Unix timestamp in milliseconds
  const ts = BigInt(Math.max(0, Math.floor(nowMs)));
  bytes[0] = Number((ts >> 40n) & 0xffn);
  bytes[1] = Number((ts >> 32n) & 0xffn);
  bytes[2] = Number((ts >> 24n) & 0xffn);
  bytes[3] = Number((ts >> 16n) & 0xffn);
  bytes[4] = Number((ts >> 8n) & 0xffn);
  bytes[5] = Number(ts & 0xffn);

  // Version 7 (0111)
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x70;
  // Variant 10xx
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;

  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function getOrCreateStorageId(key: string, prefix: string): string {
  if (typeof globalThis.localStorage !== 'undefined') {
    try {
      const existing = globalThis.localStorage.getItem(key);
      if (existing) return existing;
      const created = `${prefix}-${generateUuidV7()}`;
      globalThis.localStorage.setItem(key, created);
      return created;
    } catch {
      // Ignore storage quota/privacy restrictions
    }
  }
  return `${prefix}-${generateUuidV7()}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseSnapshotJson(jsonText: string): PracticeSnapshot {
  const parsed: unknown = JSON.parse(jsonText);
  if (!isRecord(parsed) || parsed.schemaVersion !== 1) {
    throw new Error('Invalid .onpu.json file: expected schemaVersion 1');
  }
  const fsrsCards = Array.isArray(parsed.fsrsCards) ? (parsed.fsrsCards as FsrsCardState[]) : [];
  const stageProgress = Array.isArray(parsed.stageProgress)
    ? (parsed.stageProgress as PersistedStageProgress[])
    : [];
  const keepsakes = Array.isArray(parsed.keepsakes) ? (parsed.keepsakes as KeepsakeRecord[]) : [];
  const events = Array.isArray(parsed.events) ? (parsed.events as PracticeEvent[]) : [];
  const preferences = isRecord(parsed.preferences)
    ? (parsed.preferences as Partial<UserPreferences>)
    : {};

  return {
    schemaVersion: 1,
    exportedAt:
      typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
    learnerId:
      typeof parsed.learnerId === 'string' ? parsed.learnerId : `learner-${generateUuidV7()}`,
    deviceId: typeof parsed.deviceId === 'string' ? parsed.deviceId : `device-${generateUuidV7()}`,
    preferences,
    fsrsCards,
    stageProgress,
    keepsakes,
    events,
  };
}

class MemoryPracticeRepository implements PracticeRepository {
  readonly learnerId: string;
  readonly deviceId: string;
  private preferences: Partial<UserPreferences> = {};
  private readonly fsrs = new Map<string, FsrsCardState>();
  private readonly stages = new Map<string, PersistedStageProgress>();
  private keepsakes: KeepsakeRecord[] = [];
  private readonly events = new Map<string, PracticeEvent>();

  constructor(learnerId?: string, deviceId?: string) {
    this.learnerId = learnerId ?? `learner-${generateUuidV7()}`;
    this.deviceId = deviceId ?? `device-${generateUuidV7()}`;
  }

  async loadSnapshot(): Promise<PracticeSnapshot> {
    return {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      learnerId: this.learnerId,
      deviceId: this.deviceId,
      preferences: { ...this.preferences },
      fsrsCards: Array.from(this.fsrs.values()),
      stageProgress: Array.from(this.stages.values()),
      keepsakes: [...this.keepsakes],
      events: Array.from(this.events.values()),
    };
  }

  async appendEvent(event: PracticeEvent): Promise<void> {
    this.events.set(event.id, event);
  }

  async saveFsrsCard(card: FsrsCardState): Promise<void> {
    this.fsrs.set(card.atomId, card);
  }

  async saveStageProgress(progress: PersistedStageProgress): Promise<void> {
    this.stages.set(progress.songId, progress);
  }

  async saveKeepsakes(keepsakes: readonly KeepsakeRecord[]): Promise<void> {
    this.keepsakes = [...keepsakes];
  }

  async savePreferences(prefs: Partial<UserPreferences>): Promise<void> {
    this.preferences = { ...this.preferences, ...prefs };
  }

  async exportKeepsakeJson(): Promise<string> {
    const snapshot = await this.loadSnapshot();
    return JSON.stringify(snapshot, null, 2);
  }

  async importKeepsakeJson(jsonText: string): Promise<PracticeSnapshot> {
    const imported = parseSnapshotJson(jsonText);
    this.preferences = { ...this.preferences, ...imported.preferences };
    for (const card of imported.fsrsCards) {
      this.fsrs.set(card.atomId, card);
    }
    for (const stage of imported.stageProgress) {
      this.stages.set(stage.songId, stage);
    }
    const existingKeepsakeIds = new Set(this.keepsakes.map((k) => k.id));
    for (const k of imported.keepsakes) {
      if (!existingKeepsakeIds.has(k.id)) {
        this.keepsakes.push(k);
        existingKeepsakeIds.add(k.id);
      }
    }
    for (const ev of imported.events) {
      this.events.set(ev.id, ev);
    }
    return this.loadSnapshot();
  }
}

class IndexedDbPracticeRepository implements PracticeRepository {
  readonly learnerId: string;
  readonly deviceId: string;
  private dbPromise: Promise<IDBDatabase> | null = null;
  private readonly fallback = new MemoryPracticeRepository();

  constructor() {
    this.learnerId = getOrCreateStorageId('onpu_learner_id', 'learner');
    this.deviceId = getOrCreateStorageId('onpu_device_id', 'device');
  }

  private openDb(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_EVENTS)) {
          db.createObjectStore(STORE_EVENTS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_FSRS)) {
          db.createObjectStore(STORE_FSRS, { keyPath: 'atomId' });
        }
        if (!db.objectStoreNames.contains(STORE_STAGES)) {
          db.createObjectStore(STORE_STAGES, { keyPath: 'songId' });
        }
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META, { keyPath: 'key' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
    });
    return this.dbPromise;
  }

  private async getAll<T>(storeName: string): Promise<T[]> {
    const db = await this.openDb();
    return new Promise<T[]>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(req.result as T[]);
      req.onerror = () => reject(req.error);
    });
  }

  private async putItem<T>(storeName: string, value: T): Promise<void> {
    const db = await this.openDb();
    return new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(value);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  private async getMeta<T>(key: string): Promise<T | null> {
    const db = await this.openDb();
    return new Promise<T | null>((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).get(key);
      req.onsuccess = () => {
        const rec = req.result as { key: string; value: T } | undefined;
        resolve(rec ? rec.value : null);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async loadSnapshot(): Promise<PracticeSnapshot> {
    try {
      const [events, fsrsCards, stageProgress, preferences, keepsakes] = await Promise.all([
        this.getAll<PracticeEvent>(STORE_EVENTS),
        this.getAll<FsrsCardState>(STORE_FSRS),
        this.getAll<PersistedStageProgress>(STORE_STAGES),
        this.getMeta<Partial<UserPreferences>>('preferences'),
        this.getMeta<KeepsakeRecord[]>('keepsakes'),
      ]);
      return {
        schemaVersion: 1,
        exportedAt: new Date().toISOString(),
        learnerId: this.learnerId,
        deviceId: this.deviceId,
        preferences: preferences ?? {},
        fsrsCards,
        stageProgress,
        keepsakes: keepsakes ?? [],
        events,
      };
    } catch {
      return this.fallback.loadSnapshot();
    }
  }

  async appendEvent(event: PracticeEvent): Promise<void> {
    try {
      await this.putItem(STORE_EVENTS, event);
    } catch {
      await this.fallback.appendEvent(event);
    }
  }

  async saveFsrsCard(card: FsrsCardState): Promise<void> {
    try {
      await this.putItem(STORE_FSRS, card);
    } catch {
      await this.fallback.saveFsrsCard(card);
    }
  }

  async saveStageProgress(progress: PersistedStageProgress): Promise<void> {
    try {
      await this.putItem(STORE_STAGES, progress);
    } catch {
      await this.fallback.saveStageProgress(progress);
    }
  }

  async saveKeepsakes(keepsakes: readonly KeepsakeRecord[]): Promise<void> {
    try {
      await this.putItem(STORE_META, { key: 'keepsakes', value: [...keepsakes] });
    } catch {
      await this.fallback.saveKeepsakes(keepsakes);
    }
  }

  async savePreferences(prefs: Partial<UserPreferences>): Promise<void> {
    try {
      const existing = (await this.getMeta<Partial<UserPreferences>>('preferences')) ?? {};
      await this.putItem(STORE_META, { key: 'preferences', value: { ...existing, ...prefs } });
    } catch {
      await this.fallback.savePreferences(prefs);
    }
  }

  async exportKeepsakeJson(): Promise<string> {
    const snapshot = await this.loadSnapshot();
    return JSON.stringify(snapshot, null, 2);
  }

  async importKeepsakeJson(jsonText: string): Promise<PracticeSnapshot> {
    const imported = parseSnapshotJson(jsonText);
    await this.savePreferences(imported.preferences);
    for (const card of imported.fsrsCards) {
      await this.saveFsrsCard(card);
    }
    for (const stage of imported.stageProgress) {
      await this.saveStageProgress(stage);
    }
    const current = await this.loadSnapshot();
    const existingIds = new Set(current.keepsakes.map((k) => k.id));
    const mergedKeepsakes = [...current.keepsakes];
    for (const k of imported.keepsakes) {
      if (!existingIds.has(k.id)) {
        mergedKeepsakes.push(k);
        existingIds.add(k.id);
      }
    }
    await this.saveKeepsakes(mergedKeepsakes);
    for (const ev of imported.events) {
      await this.appendEvent(ev);
    }
    return this.loadSnapshot();
  }
}

/**
 * Create a local-first PracticeRepository.
 * Uses IndexedDB in browser contexts and falls back cleanly to in-memory storage in SSR/Node.
 */
export function createPracticeRepository(): PracticeRepository {
  if (typeof globalThis.indexedDB !== 'undefined') {
    return new IndexedDbPracticeRepository();
  }
  return new MemoryPracticeRepository();
}

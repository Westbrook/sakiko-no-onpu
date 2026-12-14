/**
 * SSR-safe MediaRecorder wrapper and Keepsake Take storage with OPFS primary
 * backend, IndexedDB Blob fallback, and ring-buffer pruning (keeps all pinned
 * Keepsake takes + the last 20 unpinned practice takes).
 */

export type TakeModality = 'clap-read' | 'trumpet-mic' | 'silent-valve';

export interface TakeMetadata {
  id: string;
  createdAt: string;
  durationMs: number;
  mimeType: string;
  sizeBytes: number;
  pinned: boolean;
  modality: TakeModality;
  exerciseId?: string;
  title?: string;
  accuracyPercent?: number;
}

export interface RecordedTake {
  blob: Blob;
  mimeType: string;
  durationMs: number;
}

export interface TakeBlobBackend {
  readonly kind: 'opfs' | 'indexeddb' | 'memory';
  readIndex(): Promise<TakeMetadata[]>;
  writeIndex(items: TakeMetadata[]): Promise<void>;
  writeBlob(id: string, blob: Blob): Promise<void>;
  readBlob(id: string): Promise<Blob | null>;
  deleteBlob(id: string): Promise<void>;
}

const PREFERRED_MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/mp4;codecs=mp4a.40.2',
  'audio/mp4',
  'audio/ogg;codecs=opus',
  'audio/webm',
] as const;

export function pickSupportedAudioMimeType(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return 'audio/webm';
  }
  for (const mime of PREFERRED_MIME_TYPES) {
    if (MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

/**
 * Thin SSR-safe wrapper around browser `MediaRecorder` for capturing
 * practice takes (both clapped rhythm takes and trumpet performance takes).
 */
export class TakeRecorder {
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private startedAtMs = 0;
  private mimeType = '';
  private stopResolver: ((take: RecordedTake) => void) | null = null;
  private stopRejecter: ((err: unknown) => void) | null = null;

  get isRecording(): boolean {
    return this.recorder !== null && this.recorder.state === 'recording';
  }

  start(stream: MediaStream, options: { mimeType?: string; timesliceMs?: number } = {}): void {
    if (typeof MediaRecorder === 'undefined') {
      throw new Error('MediaRecorder is not supported in this runtime environment.');
    }
    if (this.isRecording) {
      throw new Error('TakeRecorder is already recording.');
    }

    const chosenMime = options.mimeType ?? pickSupportedAudioMimeType();
    const recorderOptions: MediaRecorderOptions = chosenMime ? { mimeType: chosenMime } : {};
    const recorder = new MediaRecorder(stream, recorderOptions);

    this.chunks = [];
    this.mimeType = recorder.mimeType || chosenMime || 'audio/webm';
    this.startedAtMs = Date.now();
    this.recorder = recorder;

    recorder.ondataavailable = (event: BlobEvent) => {
      if (event.data && event.data.size > 0) {
        this.chunks.push(event.data);
      }
    };

    recorder.onerror = (event: Event) => {
      const reject = this.stopRejecter;
      this.cleanup();
      reject?.(new Error(`MediaRecorder error: ${event.type}`));
    };

    recorder.onstop = () => {
      const durationMs = Math.max(0, Date.now() - this.startedAtMs);
      const blob = new Blob(this.chunks, { type: this.mimeType });
      const resolve = this.stopResolver;
      const mime = this.mimeType;
      this.cleanup();
      resolve?.({ blob, mimeType: mime, durationMs });
    };

    if (options.timesliceMs && options.timesliceMs > 0) {
      recorder.start(options.timesliceMs);
    } else {
      recorder.start();
    }
  }

  stop(): Promise<RecordedTake> {
    if (!this.recorder || this.recorder.state === 'inactive') {
      return Promise.reject(new Error('TakeRecorder is not currently recording.'));
    }
    return new Promise<RecordedTake>((resolve, reject) => {
      this.stopResolver = resolve;
      this.stopRejecter = reject;
      this.recorder?.stop();
    });
  }

  cancel(): void {
    if (this.recorder && this.recorder.state !== 'inactive') {
      this.recorder.onstop = null;
      this.recorder.onerror = null;
      this.recorder.stop();
    }
    this.cleanup();
  }

  private cleanup(): void {
    this.recorder = null;
    this.chunks = [];
    this.stopResolver = null;
    this.stopRejecter = null;
  }
}

/**
 * Pure ring-buffer pruning selector.
 * Keeps ALL `pinned: true` Keepsake takes and the newest `maxUnpinned` (default 20)
 * unpinned practice takes; returns the IDs of older unpinned takes to prune.
 */
export function selectTakesToPrune(takes: readonly TakeMetadata[], maxUnpinned = 20): string[] {
  const unpinned = takes
    .filter((t) => !t.pinned)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  if (unpinned.length <= maxUnpinned) {
    return [];
  }

  return unpinned.slice(Math.max(0, maxUnpinned)).map((t) => t.id);
}

/**
 * In-memory backend for SSR and deterministic Vitest testing.
 */
export class MemoryBlobBackend implements TakeBlobBackend {
  readonly kind = 'memory' as const;
  private index: TakeMetadata[] = [];
  private readonly blobs = new Map<string, Blob>();

  async readIndex(): Promise<TakeMetadata[]> {
    return this.index.map((item) => ({ ...item }));
  }

  async writeIndex(items: TakeMetadata[]): Promise<void> {
    this.index = items.map((item) => ({ ...item }));
  }

  async writeBlob(id: string, blob: Blob): Promise<void> {
    this.blobs.set(id, blob);
  }

  async readBlob(id: string): Promise<Blob | null> {
    return this.blobs.get(id) ?? null;
  }

  async deleteBlob(id: string): Promise<void> {
    this.blobs.delete(id);
  }
}

/**
 * Origin Private File System (OPFS) backend.
 */
export class OpfsBlobBackend implements TakeBlobBackend {
  readonly kind = 'opfs' as const;
  private readonly dirName: string;

  constructor(dirName = 'sakiko-takes') {
    this.dirName = dirName;
  }

  private async getTakesDir(): Promise<FileSystemDirectoryHandle> {
    if (
      typeof navigator === 'undefined' ||
      !navigator.storage ||
      typeof navigator.storage.getDirectory !== 'function'
    ) {
      throw new Error('OPFS is not available in this browser.');
    }
    const root = await navigator.storage.getDirectory();
    return root.getDirectoryHandle(this.dirName, { create: true });
  }

  async readIndex(): Promise<TakeMetadata[]> {
    const dir = await this.getTakesDir();
    try {
      const handle = await dir.getFileHandle('index.json');
      const file = await handle.getFile();
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      return Array.isArray(parsed) ? (parsed as TakeMetadata[]) : [];
    } catch {
      return [];
    }
  }

  async writeIndex(items: TakeMetadata[]): Promise<void> {
    const dir = await this.getTakesDir();
    const handle = await dir.getFileHandle('index.json', { create: true });
    const writable = await handle.createWritable();
    await writable.write(JSON.stringify(items));
    await writable.close();
  }

  async writeBlob(id: string, blob: Blob): Promise<void> {
    const dir = await this.getTakesDir();
    const handle = await dir.getFileHandle(`${sanitizeFileId(id)}.bin`, { create: true });
    const writable = await handle.createWritable();
    await writable.write(blob);
    await writable.close();
  }

  async readBlob(id: string): Promise<Blob | null> {
    const dir = await this.getTakesDir();
    try {
      const handle = await dir.getFileHandle(`${sanitizeFileId(id)}.bin`);
      return await handle.getFile();
    } catch {
      return null;
    }
  }

  async deleteBlob(id: string): Promise<void> {
    const dir = await this.getTakesDir();
    try {
      await dir.removeEntry(`${sanitizeFileId(id)}.bin`);
    } catch {
      // Ignore missing entry
    }
  }
}

/**
 * IndexedDB Blob fallback backend for browsers without OPFS writable streams.
 */
export class IndexedDbBlobBackend implements TakeBlobBackend {
  readonly kind = 'indexeddb' as const;
  private readonly dbName: string;

  constructor(dbName = 'sakiko-no-onpu-takes') {
    this.dbName = dbName;
  }

  private openDb(): Promise<IDBDatabase> {
    if (typeof indexedDB === 'undefined') {
      return Promise.reject(new Error('IndexedDB is unavailable in this environment.'));
    }
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(this.dbName, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta');
        }
        if (!db.objectStoreNames.contains('blobs')) {
          db.createObjectStore('blobs');
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB.'));
    });
  }

  async readIndex(): Promise<TakeMetadata[]> {
    const db = await this.openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('meta', 'readonly');
      const req = tx.objectStore('meta').get('index');
      req.onsuccess = () => {
        const val = req.result as unknown;
        resolve(Array.isArray(val) ? (val as TakeMetadata[]) : []);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async writeIndex(items: TakeMetadata[]): Promise<void> {
    const db = await this.openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('meta', 'readwrite');
      tx.objectStore('meta').put(items, 'index');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async writeBlob(id: string, blob: Blob): Promise<void> {
    const db = await this.openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('blobs', 'readwrite');
      tx.objectStore('blobs').put(blob, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async readBlob(id: string): Promise<Blob | null> {
    const db = await this.openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('blobs', 'readonly');
      const req = tx.objectStore('blobs').get(id);
      req.onsuccess = () => resolve((req.result as Blob | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  }

  async deleteBlob(id: string): Promise<void> {
    const db = await this.openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('blobs', 'readwrite');
      tx.objectStore('blobs').delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
}

function sanitizeFileId(id: string): string {
  return id.replace(/[^a-zA-Z0-9_-]/g, '_');
}

/**
 * Select the best available storage backend in the current runtime:
 * OPFS -> IndexedDB -> Memory fallback.
 */
export async function createDefaultTakeBackend(): Promise<TakeBlobBackend> {
  if (
    typeof navigator !== 'undefined' &&
    navigator.storage &&
    typeof navigator.storage.getDirectory === 'function'
  ) {
    try {
      const opfs = new OpfsBlobBackend();
      await opfs.readIndex();
      return opfs;
    } catch {
      // Fall through to IndexedDB
    }
  }
  if (typeof indexedDB !== 'undefined') {
    return new IndexedDbBlobBackend();
  }
  return new MemoryBlobBackend();
}

export interface SaveTakeInput {
  id: string;
  blob: Blob;
  durationMs: number;
  modality: TakeModality;
  createdAt?: string;
  pinned?: boolean;
  exerciseId?: string;
  title?: string;
  accuracyPercent?: number;
}

/**
 * High-level Keepsake Take storage with automatic ring-buffer pruning.
 */
export class TakeStorage {
  private readonly backend: TakeBlobBackend;
  private readonly maxUnpinned: number;

  constructor(backend: TakeBlobBackend, options: { maxUnpinned?: number } = {}) {
    this.backend = backend;
    this.maxUnpinned = options.maxUnpinned ?? 20;
  }

  get backendKind(): TakeBlobBackend['kind'] {
    return this.backend.kind;
  }

  async listTakes(): Promise<TakeMetadata[]> {
    const items = await this.backend.readIndex();
    return items.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }

  async saveTake(input: SaveTakeInput): Promise<{ saved: TakeMetadata; prunedIds: string[] }> {
    const metadata: TakeMetadata = {
      id: input.id,
      createdAt: input.createdAt ?? new Date().toISOString(),
      durationMs: input.durationMs,
      mimeType: input.blob.type || 'audio/webm',
      sizeBytes: input.blob.size,
      pinned: input.pinned ?? false,
      modality: input.modality,
      exerciseId: input.exerciseId,
      title: input.title,
      accuracyPercent: input.accuracyPercent,
    };

    await this.backend.writeBlob(metadata.id, input.blob);
    const existing = await this.backend.readIndex();
    const updated = [...existing.filter((t) => t.id !== metadata.id), metadata];
    const prunedIds = selectTakesToPrune(updated, this.maxUnpinned);

    if (prunedIds.length > 0) {
      const prunedSet = new Set(prunedIds);
      const remaining = updated.filter((t) => !prunedSet.has(t.id));
      await this.backend.writeIndex(remaining);
      for (const id of prunedIds) {
        await this.backend.deleteBlob(id);
      }
    } else {
      await this.backend.writeIndex(updated);
    }

    return { saved: metadata, prunedIds };
  }

  async getTakeBlob(id: string): Promise<Blob | null> {
    return this.backend.readBlob(id);
  }

  async setPinned(id: string, pinned: boolean): Promise<TakeMetadata | null> {
    const existing = await this.backend.readIndex();
    let updatedItem: TakeMetadata | null = null;
    const next = existing.map((item) => {
      if (item.id === id) {
        updatedItem = { ...item, pinned };
        return updatedItem;
      }
      return item;
    });
    if (!updatedItem) return null;

    const prunedIds = selectTakesToPrune(next, this.maxUnpinned);
    const prunedSet = new Set(prunedIds);
    const remaining = next.filter((t) => !prunedSet.has(t.id));
    await this.backend.writeIndex(remaining);
    for (const pid of prunedIds) {
      await this.backend.deleteBlob(pid);
    }
    return updatedItem;
  }

  async deleteTake(id: string): Promise<boolean> {
    const existing = await this.backend.readIndex();
    const filtered = existing.filter((t) => t.id !== id);
    if (filtered.length === existing.length) return false;
    await this.backend.writeIndex(filtered);
    await this.backend.deleteBlob(id);
    return true;
  }
}

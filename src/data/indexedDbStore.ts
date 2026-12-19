import type { FarmStateSnapshot } from './farmTypes';
import { sanitizeSnapshotForExport } from './farmSecurity';

const DB_NAME = 'tushar_agro_farm_idb_v1';
const DB_VERSION = 1;
const SNAPSHOT_STORE = 'snapshots';
const SYNC_QUEUE_STORE = 'sync_queue';
const PRIMARY_KEY = 'primary_snapshot';

export interface StorageDiagnosticsSnapshot {
  indexedDbSupported: boolean;
  indexedDbConnected: boolean;
  localStorageUsedKB: number;
  estimatedQuotaMB: number | null;
  estimatedUsageMB: number | null;
  pendingSyncCount: number;
  lastSavedAt: string;
}

export interface SnapshotEnvelope {
  id: string;
  updatedAt: string;
  payload: Partial<FarmStateSnapshot>;
}

export interface SyncQueueEntry {
  id: string;
  createdAt: string;
  action: string;
  farmId: string;
  payloadSummary: string;
  attempts: number;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;
let lastSavedIso = '';

function openFarmDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(SNAPSHOT_STORE)) {
          db.createObjectStore(SNAPSHOT_STORE, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(SYNC_QUEUE_STORE)) {
          db.createObjectStore(SYNC_QUEUE_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

export async function saveSnapshotToIndexedDb(
  state: FarmStateSnapshot,
): Promise<boolean> {
  const db = await openFarmDb();
  if (!db) return false;
  const clean = sanitizeSnapshotForExport(state);
  const now = new Date().toISOString();
  lastSavedIso = now;

  return new Promise<boolean>((resolve) => {
    try {
      const tx = db.transaction(SNAPSHOT_STORE, 'readwrite');
      const store = tx.objectStore(SNAPSHOT_STORE);
      store.put({
        id: PRIMARY_KEY,
        updatedAt: now,
        payload: clean,
      } satisfies SnapshotEnvelope);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function loadSnapshotFromIndexedDb(): Promise<{
  updatedAt: string;
  payload: Partial<FarmStateSnapshot>;
} | null> {
  const db = await openFarmDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(SNAPSHOT_STORE, 'readonly');
      const store = tx.objectStore(SNAPSHOT_STORE);
      const req = store.get(PRIMARY_KEY);
      req.onsuccess = () => {
        const res = req.result as SnapshotEnvelope | undefined;
        if (!res || !res.payload) {
          resolve(null);
          return;
        }
        resolve({ updatedAt: res.updatedAt || '', payload: res.payload });
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function enqueueOfflineSyncAction(
  entry: Omit<SyncQueueEntry, 'attempts'>,
): Promise<void> {
  const db = await openFarmDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(SYNC_QUEUE_STORE, 'readwrite');
      tx.objectStore(SYNC_QUEUE_STORE).put({
        ...entry,
        attempts: 0,
      } satisfies SyncQueueEntry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function getPendingSyncCount(): Promise<number> {
  const db = await openFarmDb();
  if (!db) return 0;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(SYNC_QUEUE_STORE, 'readonly');
      const req = tx.objectStore(SYNC_QUEUE_STORE).count();
      req.onsuccess = () => resolve(req.result || 0);
      req.onerror = () => resolve(0);
    } catch {
      resolve(0);
    }
  });
}

export async function getStorageDiagnostics(): Promise<StorageDiagnosticsSnapshot> {
  const indexedDbSupported = typeof indexedDB !== 'undefined';
  const db = await openFarmDb();
  const pendingSyncCount = await getPendingSyncCount();

  let localStorageUsedBytes = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) || '';
      const v = localStorage.getItem(k) || '';
      localStorageUsedBytes += (k.length + v.length) * 2;
    }
  } catch {
    localStorageUsedBytes = 0;
  }

  let estimatedQuotaMB: number | null = null;
  let estimatedUsageMB: number | null = null;
  try {
    if (navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      if (typeof est.quota === 'number') {
        estimatedQuotaMB = Math.round((est.quota / (1024 * 1024)) * 10) / 10;
      }
      if (typeof est.usage === 'number') {
        estimatedUsageMB = Math.round((est.usage / (1024 * 1024)) * 100) / 100;
      }
    }
  } catch {
    // Non-fatal
  }

  return {
    indexedDbSupported,
    indexedDbConnected: Boolean(db),
    localStorageUsedKB: Math.round((localStorageUsedBytes / 1024) * 10) / 10,
    estimatedQuotaMB,
    estimatedUsageMB,
    pendingSyncCount,
    lastSavedAt: lastSavedIso,
  };
}

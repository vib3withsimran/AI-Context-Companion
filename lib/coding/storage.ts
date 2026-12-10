import { storage } from '#imports';
import type { CodingSnapshot } from './types';

const DB_NAME = 'ai_cc_coding_v1';
const STORE_NAME = 'snapshots';
const TTL_MS = 7 * 24 * 3_600_000;

/** Per-chat flags stored in chrome.storage.local (never page sessionStorage). */
export const codingCheckpointOfferedItem = storage.defineItem<Record<string, number>>(
  'local:coding_checkpoint_offered',
  { fallback: {} },
);

function openCodingDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'chatId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveCodingSnapshot(snapshot: CodingSnapshot): Promise<void> {
  const db = await openCodingDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(snapshot);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function getCodingSnapshot(chatId: string): Promise<CodingSnapshot | null> {
  const db = await openCodingDb();
  try {
    const row = await new Promise<CodingSnapshot | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(chatId);
      req.onsuccess = () => resolve(req.result as CodingSnapshot | undefined);
      req.onerror = () => reject(req.error);
    });
    if (!row) return null;
    if (Date.now() - row.updatedAt > TTL_MS) {
      await clearCodingSnapshot(chatId);
      return null;
    }
    return row;
  } finally {
    db.close();
  }
}

export async function clearCodingSnapshot(chatId: string): Promise<void> {
  const db = await openCodingDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(chatId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function pruneExpiredCodingSnapshots(now: number = Date.now()): Promise<number> {
  const db = await openCodingDb();
  let removed = 0;
  try {
    const all = await new Promise<CodingSnapshot[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as CodingSnapshot[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    const expiredIds = all.filter((s) => now - s.updatedAt > TTL_MS).map((s) => s.chatId);
    if (expiredIds.length > 0) {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        for (const id of expiredIds) {
          store.delete(id);
          removed++;
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }
  } finally {
    db.close();
  }
  return removed;
}

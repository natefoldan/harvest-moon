// Client-side IndexedDB persistence for cached ROM and emulator save states.
const DB_NAME = 'harvest_moon_web_db';
const DB_VERSION = 1;
const STORE_ROM = 'roms';
const STORE_STATES = 'savestates';

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_ROM)) {
        db.createObjectStore(STORE_ROM);
      }
      if (!db.objectStoreNames.contains(STORE_STATES)) {
        db.createObjectStore(STORE_STATES);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet(storeName, key) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).get(key);
    req.onsuccess = () => resolve(req.result ?? null);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
    tx.onerror = () => db.close();
    tx.onabort = () => db.close();
  });
}

async function idbPut(storeName, key, value) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value, key);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

async function idbDelete(storeName, key) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function getCachedRom() {
  return idbGet(STORE_ROM, 'harvest_moon_us');
}

export async function saveCachedRom(record) {
  return idbPut(STORE_ROM, 'harvest_moon_us', record);
}

export async function clearCachedRom() {
  return idbDelete(STORE_ROM, 'harvest_moon_us');
}

export async function saveQuickState(slotKey, blob, meta = {}) {
  const buffer = await blob.arrayBuffer();
  return idbPut(STORE_STATES, slotKey, {
    buffer,
    type: blob.type || 'application/octet-stream',
    savedAt: Date.now(),
    meta,
  });
}

export async function loadQuickState(slotKey) {
  const entry = await idbGet(STORE_STATES, slotKey);
  if (!entry) return null;
  return {
    blob: new Blob([entry.buffer], { type: entry.type }),
    savedAt: entry.savedAt,
    sizeBytes: entry.buffer?.byteLength ?? 0,
    meta: entry.meta || {},
  };
}

export async function deleteQuickState(slotKey) {
  return idbDelete(STORE_STATES, slotKey);
}

async function idbClear(storeName) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).clear();
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function clearAllQuickStates() {
  return idbClear(STORE_STATES);
}

export async function wipeAllStorage() {
  try {
    await idbClear(STORE_STATES);
    await idbClear(STORE_ROM);
  } catch {
    // Continue to delete database even if clearing individual stores fails
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.deleteDatabase(DB_NAME);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function listQuickStates(slotKeys) {
  const out = {};
  for (const key of slotKeys) {
    const entry = await idbGet(STORE_STATES, key);
    out[key] = entry
      ? {
          savedAt: entry.savedAt,
          sizeBytes: entry.buffer?.byteLength ?? 0,
          meta: entry.meta || {},
        }
      : null;
  }
  return out;
}

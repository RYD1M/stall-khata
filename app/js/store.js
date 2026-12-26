// Records live in IndexedDB on this phone, with a copy in memory for drawing the screens.
import { TABLES } from './export.js';

export const state = { ...Object.fromEntries(TABLES.map((t) => [t, []])), settings: {} };
let db;
const listeners = new Set();
const channel = 'BroadcastChannel' in globalThis ? new BroadcastChannel('stall-khata') : null;
if (channel) channel.onmessage = async ({ data }) => {
  if (data === 'erased') { db.close(); location.reload(); return; }
  await load(); listeners.forEach((f) => f()); };
export const onOutsideChange = (f) => listeners.add(f);

export function newId() {
  return [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('stall-khata', 1);
    req.onupgradeneeded = () => {
      TABLES.forEach((t) => req.result.createObjectStore(t, { keyPath: 'id' }));
      req.result.createObjectStore('settings');
    };
    req.onsuccess = () => {
      // Another window is erasing everything. Holding on here would leave that window, and every new one, waiting for good.
      req.result.onversionchange = () => { req.result.close(); location.reload(); };
      resolve(req.result);
    };
    req.onerror = () => reject(req.error);
  });
}

/** iPhones sometimes close the database while the app is in the background. Open it again and do it once more. */
async function withDb(work) {
  try { return await work(); } catch (e) {
    if (!['InvalidStateError', 'UnknownError', 'TransactionInactiveError'].includes(e?.name)) throw e;
    db = await open();
    return work();
  }
}

async function load() {
  await withDb(() => new Promise((resolve, reject) => {
    const tx = db.transaction([...TABLES, 'settings']);
    TABLES.forEach((t) => { tx.objectStore(t).getAll().onsuccess = (e) => { state[t] = e.target.result; }; });
    tx.objectStore('settings').get('main').onsuccess = (e) => { state.settings = e.target.result ?? {}; };
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  }));
}

export async function start() {
  db = await open();
  await load();
  if (!state.settings.deviceId) await saveSettings({ deviceId: newId() });
  // Ask the browser not to clear our records when the phone runs low on space.
  navigator.storage?.persist?.().catch(() => {});
}

/** Deletes every record and setting from this device. */
export async function erase() {
  channel?.postMessage('erased');
  db.close();
  await new Promise((resolve, reject) => {
    const req = indexedDB.deleteDatabase('stall-khata');
    req.onsuccess = resolve;
    req.onblocked = () => setTimeout(resolve, 3000); // a window that does not let go: it is erased as soon as that one is closed
    req.onerror = () => reject(req.error);
  });
}

/** A record with the fields every table shares. deviceId and updatedAt let phones be merged later. */
export function record(fields) {
  const now = Date.now();
  return { id: newId(), ts: now, deviceId: state.settings.deviceId, deleted: false, ...fields, updatedAt: now };
}

/** Saves records to several tables in one step: either all of them are stored or none. */
export async function save(changes) {
  const tables = Object.keys(changes).filter((t) => changes[t].length);
  if (!tables.length) return;
  await withDb(() => new Promise((resolve, reject) => {
    const tx = db.transaction(tables, 'readwrite');
    tables.forEach((t) => changes[t].forEach((r) => tx.objectStore(t).put(r)));
    tx.oncomplete = resolve;
    tx.onerror = tx.onabort = () => reject(tx.error ?? new Error('Not saved'));
  }));
  for (const t of tables) {
    const rows = new Map(state[t].map((r) => [r.id, r]));
    changes[t].forEach((r) => rows.set(r.id, r));
    state[t] = [...rows.values()];
  }
  channel?.postMessage('changed');
}

export async function saveSettings(patch) {
  const next = { ...state.settings, ...patch };
  await withDb(() => new Promise((resolve, reject) => {
    const tx = db.transaction('settings', 'readwrite');
    tx.objectStore('settings').put(next, 'main');
    tx.oncomplete = resolve;
    tx.onerror = tx.onabort = () => reject(tx.error ?? new Error('Not saved'));
  }));
  state.settings = next;
  channel?.postMessage('changed');
}

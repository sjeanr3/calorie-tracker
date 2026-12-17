// storage.js — saving and loading data on this device.
// We use localStorage: a tiny key/value store built into every browser.
// It only holds text, so we convert objects to/from JSON.

const KEYS = {
  log: 'ct.log',       // { "2026-12-17": [entry, entry, ...], ... }
  goal: 'ct.goal',     // number
  apiKey: 'ct.apiKey', // string
};

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback; // corrupted data: start fresh rather than crash
  }
}

function write(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

// Today's date as "YYYY-MM-DD" in the user's LOCAL time zone.
// (toISOString() would use UTC and flip to "tomorrow" in the evening.)
export function dateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// ----- Settings -----
export const getGoal = () => read(KEYS.goal, 2000);
export const setGoal = (n) => write(KEYS.goal, n);
export const getApiKey = () => read(KEYS.apiKey, '');
export const setApiKey = (k) => write(KEYS.apiKey, k);

// ----- Food log -----
export function getEntries(day = dateKey()) {
  return read(KEYS.log, {})[day] || [];
}

export function addEntry(entry, day = dateKey()) {
  const log = read(KEYS.log, {});
  const full = { ...entry, id: Date.now() + Math.random(), addedAt: new Date().toISOString() };
  log[day] = [...(log[day] || []), full];
  write(KEYS.log, log);
  return full;
}

// Change some fields of an existing entry (used when editing).
export function updateEntry(id, patch, day = dateKey()) {
  const log = read(KEYS.log, {});
  log[day] = (log[day] || []).map((e) => (e.id === id ? { ...e, ...patch } : e));
  write(KEYS.log, log);
}

export function removeEntry(id, day = dateKey()) {
  const log = read(KEYS.log, {});
  log[day] = (log[day] || []).filter((e) => e.id !== id);
  write(KEYS.log, log);
}

// Everything, for the "Export backup" button.
export function exportAll() {
  return {
    exportedAt: new Date().toISOString(),
    goal: getGoal(),
    log: read(KEYS.log, {}),
    // The API key is intentionally NOT exported, so backups are safe to keep anywhere.
  };
}

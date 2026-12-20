/**
 * Safe localStorage wrapper with in-memory fallback (handles Safari private mode).
 */

const memoryFallback = new Map();
let storageBlocked = false;

export const STORAGE_KEYS = {
  guestId: "silvesterpokal2026:guestId",
  sport: "silvesterpokal2026:sport",
  introSeen: "silvesterpokal2026:introSeen",
  muted: "silvesterpokal2026:muted",
  scores: "silvesterpokal2026:scores"
};

export function isStorageBlocked() {
  return storageBlocked;
}

export function getItem(key, defaultValue = null) {
  try {
    const val = window.localStorage.getItem(key);
    return val !== null ? val : defaultValue;
  } catch {
    storageBlocked = true;
    return memoryFallback.has(key) ? memoryFallback.get(key) : defaultValue;
  }
}

export function setItem(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    storageBlocked = true;
    memoryFallback.set(key, String(value));
  }
}

export function removeItem(key) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    storageBlocked = true;
    memoryFallback.delete(key);
  }
}

export function getJSON(key, defaultValue = null) {
  const raw = getItem(key, null);
  if (raw === null) return defaultValue;
  try {
    return JSON.parse(raw);
  } catch {
    return defaultValue;
  }
}

export function setJSON(key, value) {
  try {
    setItem(key, JSON.stringify(value));
  } catch {
    // Ignore serialization failures
  }
}

/**
 * Validate CONFIG from data/config.js so malformed edits show a helpful message.
 * @param {object} cfg
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateConfig(cfg) {
  const errors = [];
  if (!cfg || typeof cfg !== "object") {
    return { valid: false, errors: ["CONFIG-Objekt fehlt oder ist ungültig."] };
  }
  if (!cfg.event || !cfg.event.title) {
    errors.push("event.title fehlt in data/config.js.");
  }
  if (!cfg.event?.anpfiff || Number.isNaN(Date.parse(cfg.event.anpfiff))) {
    errors.push("event.anpfiff ist kein gültiges ISO-Datum.");
  }
  if (!cfg.event?.abpfiff || Number.isNaN(Date.parse(cfg.event.abpfiff))) {
    errors.push("event.abpfiff ist kein gültiges ISO-Datum.");
  }
  if (!Array.isArray(cfg.guests) || cfg.guests.length === 0) {
    errors.push("guests muss ein nicht-leeres Array sein.");
  } else {
    const ids = new Set();
    for (const g of cfg.guests) {
      if (!g.id || !g.name) errors.push("Jeder Gast braucht 'id' und 'name'.");
      if (ids.has(g.id)) errors.push(`Doppelte Gast-ID: ${g.id}`);
      ids.add(g.id);
    }
  }
  if (!Array.isArray(cfg.teams)) {
    errors.push("teams muss ein Array sein.");
  }
  if (!Array.isArray(cfg.games)) {
    errors.push("games muss ein Array sein.");
  }
  if (!Array.isArray(cfg.menu)) {
    errors.push("menu muss ein Array sein.");
  }
  return { valid: errors.length === 0, errors };
}

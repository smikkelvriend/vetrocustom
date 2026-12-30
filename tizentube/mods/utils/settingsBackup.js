import { cloneJSON, configHas, configRead, configWrite, defaultConfig } from '../config.js';

// A backup code is "tt1." plus the base64url of a JSON object holding only the settings that differ
// from their defaults, so it stays short enough to scan as a QR code.
const PREFIX = 'tt1.';
const PARAM = 'ttSettings';

// Per-device or time-based state that must not travel to another TV (or back in time).
const EXCLUDED = new Set(['listeners', 'lastAnnouncementCheck', 'dontCheckUpdateUntil', 'lastUpdateCheck', 'lastVersionCheck', 'skipUpdateVersion', 'captionRawKeyBackups', 'pinHash']);

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function toBase64Url(text) {
  return btoa(unescape(encodeURIComponent(text))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(code) {
  const padded = code.replace(/-/g, '+').replace(/_/g, '/');
  return decodeURIComponent(escape(atob(padded + '='.repeat((4 - (padded.length % 4)) % 4))));
}

// Settings whose default is null say nothing about their own shape.
const NULL_DEFAULTS = {
  launchToOnStartup: (value) => typeof value === 'string',
  captionStyleSettings: isPlainObject,
};

// A value is accepted only when it has the same shape as the key's default.
function hasDefaultShape(key, value, fallback) {
  if (fallback === null) return value === null || Boolean(NULL_DEFAULTS[key] && NULL_DEFAULTS[key](value));
  if (Array.isArray(fallback)) return Array.isArray(value);
  if (isPlainObject(fallback)) return isPlainObject(value);
  if (typeof fallback === 'number') return typeof value === 'number' && isFinite(value);
  return typeof value === typeof fallback;
}

/** @param {string[]} [without] settings to leave out as well */
export function exportSettings(without = []) {
  const changed = {};
  for (const key of Object.keys(defaultConfig)) {
    // Made at every start for the copy at Vetro: filling in each default first took a fifth of this script's own start.
    if (!configHas(key) || EXCLUDED.has(key) || without.includes(key)) continue;
    const value = configRead(key);
    if (!same(value, defaultConfig[key])) changed[key] = value;
  }
  return PREFIX + toBase64Url(JSON.stringify(changed));
}

/**
 * Applies a backup code. Never throws: an unreadable code applies nothing.
 * @returns {{ok: boolean, applied: string[], skipped: string[]}}
 */
export function importSettings(code) {
  const result = { ok: false, applied: [], skipped: [] };
  let parsed;
  try {
    const text = String(code || '').replace(/\s+/g, '');
    if (!text.startsWith(PREFIX)) return result;
    parsed = JSON.parse(fromBase64Url(text.slice(PREFIX.length)));
  } catch {
    return result;
  }
  if (!isPlainObject(parsed)) return result;

  for (const key of Object.keys(parsed)) {
    const known = Object.prototype.hasOwnProperty.call(defaultConfig, key) && !EXCLUDED.has(key);
    if (known && hasDefaultShape(key, parsed[key], defaultConfig[key])) {
      configWrite(key, parsed[key]);
      result.applied.push(key);
    } else {
      result.skipped.push(key);
    }
  }
  result.ok = true;
  return result;
}

/**
 * Makes the settings what the code says: one it does not name goes back to its default, except those in `without`.
 * Nothing changes when the code cannot be read or has nothing for this version.
 * @returns {number} settings applied
 */
export function replaceSettings(code, without = []) {
  const before = exportSettings(without);
  const toDefaults = () => {
    for (const key of Object.keys(defaultConfig)) {
      if (EXCLUDED.has(key) || without.includes(key) || same(configRead(key), defaultConfig[key])) continue;
      configWrite(key, cloneJSON(defaultConfig[key]));
    }
  };
  toDefaults();
  const count = importSettings(code).applied.length;
  if (!count) importSettings(before);
  return count;
}

// Finds a backup code passed as a launch parameter (?ttSettings=... or #ttSettings=...).
export function readLaunchCode(loc) {
  const pattern = new RegExp('[?&#]' + PARAM + '=([^&#]+)');
  const match = pattern.exec((loc && loc.search) || '') || pattern.exec((loc && loc.hash) || '');
  if (!match) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return null;
  }
}

export const LAUNCH_PARAM = PARAM;

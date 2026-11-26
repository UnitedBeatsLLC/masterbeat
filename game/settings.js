// MasterBeat player settings: hi-speed (scroll) + per-lane key rebinding.
// Persisted per machine in localStorage by the browser layer; this module is
// the pure, Node-tested truth for defaults, clamping, and (de)serialization.
export const HI_SPEED_MIN = 0.5;
export const HI_SPEED_MAX = 3.0;
export const BASE_LEAD_SEC = 1.6; // seconds of notes visible at hi-speed 1.0

export const DEFAULT_KEYS = ['Shift', 'KeyS', 'KeyD', 'KeyF', 'Space', 'KeyJ', 'KeyK', 'KeyL']; // lanes 0..7

export const defaultSettings = () => ({ hiSpeed: 1.0, keys: [...DEFAULT_KEYS] });

export function clampHiSpeed(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 1.0;
  return Math.min(HI_SPEED_MAX, Math.max(HI_SPEED_MIN, Math.round(n * 20) / 20)); // 0.05 steps
}

// At hi-speed h, notes get h times less visible time: they fall faster.
export function effectiveLeadSec(hiSpeed) {
  return BASE_LEAD_SEC / clampHiSpeed(hiSpeed);
}

// Rebind one lane; refuses duplicates (a key may drive only one lane) and empty codes.
export function rebindKey(settings, lane, code) {
  if (!code || lane < 0 || lane > 7) return { ok: false, reason: 'invalid lane or key' };
  if (settings.keys.some((k, i) => k === code && i !== lane)) {
    return { ok: false, reason: `${code} is already bound to another lane` };
  }
  const next = { ...settings, keys: [...settings.keys] };
  next.keys[lane] = code;
  return { ok: true, settings: next };
}

export function keyToLaneMap(settings) {
  const map = {};
  settings.keys.forEach((code, lane) => { map[code] = lane; });
  return map;
}

export function serializeSettings(s) {
  return JSON.stringify({ hiSpeed: clampHiSpeed(s.hiSpeed), keys: s.keys.slice(0, 8) });
}

export function parseSettings(json) {
  try {
    const raw = JSON.parse(json);
    const s = defaultSettings();
    if (raw && Array.isArray(raw.keys) && raw.keys.length === 8 && raw.keys.every(k => typeof k === 'string' && k)) {
      s.keys = [...raw.keys];
    }
    s.hiSpeed = clampHiSpeed(raw?.hiSpeed);
    // Corrupt/duplicate bindings fall back to defaults rather than breaking input.
    if (new Set(s.keys).size !== 8) return defaultSettings();
    return s;
  } catch { return defaultSettings(); }
}

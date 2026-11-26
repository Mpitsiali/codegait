/**
 * The one way the app touches localStorage.
 * Storage can be missing or blocked (private mode, disabled site data) and saved data can be
 * corrupt or from an older version, so every read goes through a sanitizer and falls back safely.
 */

/** Read and sanitize. `sanitize` returns the cleaned value, or null to use the fallback. */
export function readJSON<T>(key: string, fallback: T, sanitize: (raw: unknown) => T | null): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return sanitize(JSON.parse(raw)) ?? fallback;
  } catch {
    return fallback;
  }
}

/** Returns false when storage is unavailable or full. */
export function writeJSON(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeKey(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* storage unavailable */
  }
}

// ---------- small validators ----------

export const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

export const num = (v: unknown, fallback = 0): number => (typeof v === "number" && Number.isFinite(v) ? v : fallback);

export const str = (v: unknown, fallback = ""): string => (typeof v === "string" ? v : fallback);

/** Keep only the array items `item` accepts (returns null for each item to drop). */
export function arrayOf<T>(v: unknown, item: (x: unknown) => T | null): T[] | null {
  if (!Array.isArray(v)) return null;
  return v.map(item).filter((x): x is T => x !== null);
}

/** Keep only the record values `item` accepts. */
export function recordOf<T>(v: unknown, item: (x: unknown) => T | null): Record<string, T> | null {
  if (!isObject(v)) return null;
  const out: Record<string, T> = {};
  for (const [k, x] of Object.entries(v)) {
    const ok = item(x);
    if (ok !== null) out[k] = ok;
  }
  return out;
}

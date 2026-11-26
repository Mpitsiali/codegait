/**
 * The user's saved snippets and run stats, kept in this browser's localStorage.
 * Snippets are stored as their Markdown source, so format changes only need the parser updated.
 * Every access is wrapped: storage can be missing or blocked (private mode, disabled site data).
 */

import { examples } from "./examples.ts";
import { parseSnippet, toMarkdown } from "./format.ts";
import { removeSnippetProgress } from "./progress.ts";
import type { Snippet } from "./snippets.ts";

const LIBRARY_KEY = "codetyper.library.v1";
const DRAFT_KEY = "codetyper.draft.v1";

export interface Entry {
  id: string;
  markdown: string;
  createdAt: number;
  updatedAt: number;
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

/** Returns false when storage is unavailable or full. */
function write(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function newId(): string {
  try {
    return crypto.randomUUID().slice(0, 8);
  } catch {
    return Math.random().toString(36).slice(2, 10);
  }
}

export const isExample = (id: string) => id.startsWith("ex-");

/** Newest first. */
export function listEntries(): Entry[] {
  return read<Entry[]>(LIBRARY_KEY, []).sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getEntry(id: string): Entry | undefined {
  return listEntries().find((e) => e.id === id);
}

/** Creates a new entry, or updates `id` if given. Returns the id, or null if storage failed. */
export function saveEntry(markdown: string, id?: string): string | null {
  const entries = read<Entry[]>(LIBRARY_KEY, []);
  const now = Date.now();
  const existing = id ? entries.find((e) => e.id === id) : undefined;
  if (existing) {
    existing.markdown = markdown;
    existing.updatedAt = now;
  } else {
    id = newId();
    entries.push({ id, markdown, createdAt: now, updatedAt: now });
  }
  return write(LIBRARY_KEY, entries) ? id! : null;
}

export function deleteEntry(id: string): void {
  write(
    LIBRARY_KEY,
    read<Entry[]>(LIBRARY_KEY, []).filter((e) => e.id !== id),
  );
  removeSnippetProgress(id);
}

/** A built-in example or a saved entry, parsed. Undefined if missing or no longer valid. */
export function loadSnippet(id: string): Snippet | undefined {
  const ex = examples.find((e) => e.id === id);
  if (ex) return ex;
  const entry = getEntry(id);
  if (!entry) return undefined;
  const r = parseSnippet(entry.markdown, id);
  return r.ok ? r.snippet : undefined;
}

export function markdownFor(id: string): string | undefined {
  const ex = examples.find((e) => e.id === id);
  return ex ? toMarkdown(ex) : getEntry(id)?.markdown;
}

export const loadDraft = (): string => read<string>(DRAFT_KEY, "");
export const saveDraft = (text: string) => write(DRAFT_KEY, text);
export const clearDraft = () => {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    /* storage unavailable */
  }
};

/**
 * The user's saved snippets, kept in this browser's localStorage (via storage.ts).
 * Snippets are stored as their Markdown source, so format changes only need the parser updated.
 */

import { catalogOrder } from "./catalog.ts";
import { examples } from "./examples.ts";
import { parseSnippet, toMarkdown } from "./format.ts";
import { removeSnippetProgress } from "./progress.ts";
import type { Snippet } from "./snippets.ts";
import { arrayOf, isObject, num, readJSON, removeKey, str, writeJSON } from "./storage.ts";

// Storage keys keep the old "codetyper." prefix so saved snippets and progress survive the rename.
const LIBRARY_KEY = "codetyper.library.v1";
const DRAFT_KEY = "codetyper.draft.v1";

export interface Entry {
  id: string;
  markdown: string;
  createdAt: number;
  updatedAt: number;
}

function sanitizeEntry(v: unknown): Entry | null {
  if (!isObject(v) || typeof v.id !== "string" || typeof v.markdown !== "string") return null;
  return { id: v.id, markdown: v.markdown, createdAt: num(v.createdAt), updatedAt: num(v.updatedAt) };
}

const readEntries = (): Entry[] => readJSON(LIBRARY_KEY, [], (v) => arrayOf(v, sanitizeEntry));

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
  return readEntries().sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getEntry(id: string): Entry | undefined {
  return listEntries().find((e) => e.id === id);
}

/** Creates a new entry, or updates `id` if given. Returns the id, or null if storage failed. */
export function saveEntry(markdown: string, id?: string): string | null {
  const entries = readEntries();
  const now = Date.now();
  const existing = id ? entries.find((e) => e.id === id) : undefined;
  if (existing) {
    existing.markdown = markdown;
    existing.updatedAt = now;
  } else {
    id = newId();
    entries.push({ id, markdown, createdAt: now, updatedAt: now });
  }
  return writeJSON(LIBRARY_KEY, entries) ? id! : null;
}

export function deleteEntry(id: string): void {
  writeJSON(
    LIBRARY_KEY,
    readEntries().filter((e) => e.id !== id),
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

export const loadDraft = (): string => readJSON(DRAFT_KEY, "", (v) => str(v, ""));
export const saveDraft = (text: string) => writeJSON(DRAFT_KEY, text);
export const clearDraft = () => removeKey(DRAFT_KEY);

/** Library order: your snippets (newest first), then the built-ins in Learn page order. */
export const libraryOrder = (): string[] => [
  ...listEntries().map((e) => e.id),
  ...catalogOrder(),
];

/** The snippet after `id` in library order, wrapping round; the first one if `id` isn't in the library. */
export function nextSnippetId(id: string): string | undefined {
  const all = libraryOrder();
  const next = all[(all.indexOf(id) + 1) % all.length];
  return next === id ? undefined : next;
}

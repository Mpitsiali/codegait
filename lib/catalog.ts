/**
 * How the built-in snippets are organized on the Learn pages: one page per language,
 * snippets grouped by topic. Order here is page order, and "Next snippet" follows it.
 */

import { examples } from "./examples.ts";
import type { Snippet } from "./snippets.ts";

export interface Topic {
  name: string;
  /** Built-in snippet ids (see examples.ts), in order. */
  ids: string[];
}

export interface Language {
  /** URL segment: /learn/<slug>/ */
  slug: string;
  /** Display name, same as Snippet.language. */
  name: string;
  /** Short mark shown on the language keycap. */
  short: string;
  blurb: string;
  topics: Topic[];
}

export const LANGUAGES: Language[] = [
  {
    slug: "python",
    name: "Python",
    short: "py",
    blurb: "Everyday Python: lists and dicts, exceptions, generators, dataclasses and with-blocks.",
    topics: [
      { name: "Data structures", ids: ["ex-python-list-comprehension", "ex-python-dict-word-count"] },
      { name: "Errors", ids: ["ex-python-errors"] },
      { name: "Iteration", ids: ["ex-python-generators"] },
      { name: "Classes", ids: ["ex-python-dataclasses"] },
      { name: "Resources", ids: ["ex-python-context-managers"] },
    ],
  },
  {
    slug: "go",
    name: "Go",
    short: "go",
    blurb: "Idiomatic Go: maps, interfaces and generics, error wrapping, goroutines and select.",
    topics: [
      { name: "Data structures", ids: ["ex-go-maps-word-count"] },
      { name: "Types", ids: ["ex-go-interfaces", "ex-go-generics-map"] },
      { name: "Errors", ids: ["ex-go-errors"] },
      { name: "Concurrency", ids: ["ex-go-goroutines-waitgroup", "ex-go-select-timeout"] },
    ],
  },
];

export const languageBySlug = (slug: string): Language | undefined =>
  LANGUAGES.find((l) => l.slug === slug);

/** The Learn page a built-in snippet belongs to. Undefined for the user's own snippets. */
export const languageOf = (snippetId: string): Language | undefined =>
  LANGUAGES.find((l) => l.topics.some((t) => t.ids.includes(snippetId)));

/** Where "back" goes from a snippet: its language page, or the Learn hub for your own. */
export const learnHref = (snippetId: string): string => {
  const l = languageOf(snippetId);
  return l ? `/learn/${l.slug}/` : "/learn/";
};

/** A topic's snippets, in order. Ids without a matching example are skipped. */
export const topicSnippets = (t: Topic): Snippet[] =>
  t.ids.flatMap((id) => examples.filter((e) => e.id === id));

export const languageSnippets = (l: Language): Snippet[] => l.topics.flatMap(topicSnippets);

/** Every built-in snippet id, in page order. */
export const catalogOrder = (): string[] => LANGUAGES.flatMap((l) => languageSnippets(l).map((s) => s.id));

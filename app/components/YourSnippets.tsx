"use client";

import { useState } from "react";
import { parseSnippet } from "../../lib/format";
import { deleteEntry, listEntries } from "../../lib/library";
import { getBests } from "../../lib/progress";
import type { Snippet } from "../../lib/snippets";
import { AddCodeRow, SnippetList, SnippetRow } from "./SnippetRow";
import { Button, Icon, SectionHead, ShareButton } from "./ui";

interface Item {
  id: string;
  markdown: string;
  snippet: Snippet | null;
}

function loadItems(): Item[] {
  return listEntries().map((e) => {
    const r = parseSnippet(e.markdown, e.id);
    return { id: e.id, markdown: e.markdown, snippet: r.ok ? r.snippet : null };
  });
}

/** The user's own pasted snippets (any language), saved in this browser. */
export default function YourSnippets() {
  const [items, setItems] = useState(loadItems);
  const [bests, setBests] = useState(getBests);

  function remove(item: Item) {
    if (!window.confirm(`Delete "${item.snippet?.title ?? "this snippet"}"? This can't be undone.`)) return;
    deleteEntry(item.id);
    setItems(loadItems());
    setBests(getBests());
  }

  return (
    <section>
      <SectionHead title="Your snippets" note={items.length || undefined} />
      <SnippetList>
        {items.map((item) => (
          <SnippetRow key={item.id} id={item.id} snippet={item.snippet} best={bests[item.id]} tag={item.snippet?.language ?? ""}>
            <Button href={`/new/?id=${item.id}`} variant="ghost" size="sm" iconOnly aria-label="Edit" title="Edit">
              <Icon.Edit />
            </Button>
            <ShareButton markdown={item.markdown} iconOnly />
            <Button variant="danger" size="sm" iconOnly aria-label="Delete" title="Delete" onClick={() => remove(item)}>
              <Icon.Trash />
            </Button>
          </SnippetRow>
        ))}
        <AddCodeRow />
      </SnippetList>
    </section>
  );
}

"use client";

import { useState } from "react";
import { languageBySlug, topicSnippets } from "../../lib/catalog";
import { toMarkdown } from "../../lib/format";
import { getBests } from "../../lib/progress";
import { SnippetList, SnippetRow } from "./SnippetRow";
import { Button, Icon, SectionHead, ShareButton } from "./ui";
import styles from "./LanguageList.module.css";

/** A language's built-in snippets, one section per topic, with your best on each. */
export default function LanguageList({ slug }: { slug: string }) {
  const [bests] = useState(getBests);
  const language = languageBySlug(slug);
  if (!language) return null;

  const all = language.topics.flatMap(topicSnippets);
  const practiced = all.filter((s) => bests[s.id]).length;

  return (
    <div className={styles.list}>
      <p className={styles.progress}>
        <span className={styles.bar} aria-hidden="true">
          <span style={{ transform: `scaleX(${all.length ? practiced / all.length : 0})` }} />
        </span>
        {practiced} of {all.length} practiced
      </p>
      {language.topics.map((topic) => {
        const snippets = topicSnippets(topic);
        if (!snippets.length) return null;
        return (
          <section key={topic.name} className={styles.topic}>
            <SectionHead title={topic.name} note={snippets.length} />
            <SnippetList>
              {snippets.map((s) => (
                <SnippetRow key={s.id} id={s.id} snippet={s} best={bests[s.id]}>
                  <Button href={`/new/?from=${s.id}`} variant="ghost" size="sm" iconOnly aria-label="Edit a copy" title="Edit a copy">
                    <Icon.Edit />
                  </Button>
                  <ShareButton markdown={toMarkdown(s)} iconOnly />
                </SnippetRow>
              ))}
            </SnippetList>
          </section>
        );
      })}
    </div>
  );
}

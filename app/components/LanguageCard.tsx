"use client";

import Link from "next/link";
import { languageSnippets, topicSnippets, type Language } from "../../lib/catalog";
import { Icon } from "./ui";
import styles from "./LanguageCard.module.css";

/** A whole-card link to a language's Learn page: keycap mark, blurb, size and topics. */
export default function LanguageCard({ language }: { language: Language }) {
  const count = languageSnippets(language).length;
  const topics = language.topics.filter((t) => topicSnippets(t).length > 0);
  return (
    <Link href={`/learn/${language.slug}/`} className={styles.card}>
      <span className={styles.key} aria-hidden="true">
        {language.short}
      </span>
      <span className={styles.body}>
        <span className={styles.head}>
          <span className={styles.name}>{language.name}</span>
          <span className={styles.count}>
            {count} {count === 1 ? "snippet" : "snippets"} · {topics.length}{" "}
            {topics.length === 1 ? "topic" : "topics"}
          </span>
        </span>
        <span className={styles.blurb}>{language.blurb}</span>
        <span className={styles.topics}>
          {topics.map((t) => (
            <span key={t.name} className={styles.topic}>
              {t.name}
            </span>
          ))}
        </span>
      </span>
      <span className={styles.arrow} aria-hidden="true">
        <Icon.ArrowRight />
      </span>
    </Link>
  );
}

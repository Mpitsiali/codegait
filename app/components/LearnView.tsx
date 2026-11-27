"use client";

import { LANGUAGES, languageBySlug } from "../../lib/catalog";
import { LanguageList, YourSnippets } from "./client";
import LanguageCard from "./LanguageCard";
import { Button, Icon, PageHead } from "./ui";
import styles from "./LearnView.module.css";

/** /learn/: pick a language, or open one of your own snippets. Rendered to static HTML. */
export function LearnHub() {
  return (
    <>
      <PageHead title="Learn" sub="Pick a language. Each one has short, real snippets grouped by topic." />
      <div className={styles.cards}>
        {LANGUAGES.map((l) => (
          <LanguageCard key={l.slug} language={l} />
        ))}
      </div>
      <div className={styles.yours}>
        <YourSnippets />
      </div>
    </>
  );
}

/** /learn/<slug>/: the header is static HTML; the list (with your progress) loads in the browser. */
export function LearnLanguage({ slug }: { slug: string }) {
  const language = languageBySlug(slug);
  if (!language) return null;
  return (
    <>
      <Button href="/learn/" variant="ghost" size="sm" className={styles.back}>
        <Icon.ArrowLeft />
        All languages
      </Button>
      <header className={styles.head}>
        <span className={styles.key} aria-hidden="true">
          {language.short}
        </span>
        <div>
          <h1 className={styles.title}>{language.name}</h1>
          <p className={styles.sub}>{language.blurb}</p>
        </div>
      </header>
      <LanguageList slug={slug} />
    </>
  );
}

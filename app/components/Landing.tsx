"use client";

import { LANGUAGES, catalogOrder } from "../../lib/catalog";
import { ContinueStrip } from "./client";
import LandingDemo from "./LandingDemo";
import LanguageCard from "./LanguageCard";
import { Button, CopyPromptButton, Icon } from "./ui";
import styles from "./Landing.module.css";

const STEPS = [
  {
    title: "Pick a snippet",
    text: "Short, real code in Python or Go, grouped by topic. Or paste your own.",
  },
  {
    title: "Type it, step by step",
    text: "Each step explains what the code does while you type it. Wrong keys are blocked, so you never practice a typo.",
  },
  {
    title: "Check you got it",
    text: "A quick quiz at the end, then stars for speed and accuracy.",
  },
];

/** The landing page. Rendered to static HTML; only the demo and the Continue strip run code. */
export default function Landing() {
  const count = catalogOrder().length;
  return (
    <div className={styles.page}>
      <ContinueStrip />

      {/* ---------- hero ---------- */}
      <section className={styles.hero}>
        <p className={styles.eyebrow}>Typing practice for real code</p>
        <h1 className={styles.headline}>Type the code. Get the idea.</h1>
        <p className={styles.sub}>
          Real Python and Go snippets, explained one step at a time. Type each step, read why it
          works, then check yourself with a quick quiz.
        </p>
        <div className={styles.ctas}>
          <Button href="/learn/python/" variant="primary" size="lg">
            Start with Python
            <Icon.ArrowRight />
          </Button>
          <Button href="/learn/go/" variant="secondary" size="lg">
            Start with Go
            <Icon.ArrowRight />
          </Button>
        </div>
        <p className={styles.fine}>
          {count} snippets · Free, no sign-up · Your progress stays in this browser
        </p>
        <div className={styles.demo}>
          <LandingDemo />
        </div>
      </section>

      {/* ---------- how it works ---------- */}
      <section className={styles.section} aria-labelledby="how">
        <h2 id="how" className={styles.h2}>
          How it works
        </h2>
        <ol className={styles.steps}>
          {STEPS.map((s, i) => (
            <li key={s.title} className={styles.step}>
              <span className={styles.stepKey} aria-hidden="true">
                {i + 1}
              </span>
              <h3 className={styles.stepTitle}>{s.title}</h3>
              <p className={styles.stepText}>{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ---------- languages ---------- */}
      <section className={styles.section} aria-labelledby="languages">
        <h2 id="languages" className={styles.h2}>
          Pick a language
        </h2>
        <div className={styles.cards}>
          {LANGUAGES.map((l) => (
            <LanguageCard key={l.slug} language={l} />
          ))}
        </div>
      </section>

      {/* ---------- your own code ---------- */}
      <section className={styles.section} aria-labelledby="own">
        <div className={styles.own}>
          <div>
            <h2 id="own" className={styles.h2}>
              Bring your own code
            </h2>
            <p className={styles.ownText}>
              Paste any snippet you want to understand. Or copy the prompt, give it to an AI with
              your code, and paste back a version split into explained steps, with a quiz.
            </p>
          </div>
          <div className={styles.ownActions}>
            <Button href="/new/" variant="primary">
              <Icon.Plus />
              Add code
            </Button>
            <CopyPromptButton comments />
          </div>
        </div>
      </section>
    </div>
  );
}

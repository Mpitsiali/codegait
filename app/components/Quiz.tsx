"use client";

import { useState } from "react";
import type { QuizData } from "../../lib/snippets";
import { cx, Icon, Prose } from "./ui";
import styles from "./Quiz.module.css";

export default function Quiz({ quiz }: { quiz: QuizData }) {
  const [picked, setPicked] = useState<number | null>(null);
  const right = picked === quiz.answer;

  return (
    <section className={styles.quiz} aria-labelledby="quiz-title">
      <h3 id="quiz-title" className={styles.title}>
        Check your understanding
      </h3>
      <Prose text={quiz.question} />
      {quiz.code && <pre className={styles.code}>{quiz.code}</pre>}
      <div className={styles.options}>
        {quiz.options.map((option, i) => {
          const state = picked === null ? null : i === quiz.answer ? "right" : i === picked ? "wrong" : null;
          return (
            <button
              key={i}
              className={cx(styles.option, state === "right" && styles.right, state === "wrong" && styles.wrong)}
              disabled={picked !== null}
              aria-pressed={picked === i}
              onClick={() => setPicked(i)}
            >
              <span className={styles.letter}>{String.fromCharCode(65 + i)}</span>
              <span className={styles.optionText}>{option}</span>
              {state === "right" && <Icon.Check />}
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <p className={cx(styles.verdict, right ? styles.verdictRight : styles.verdictWrong)} role="status">
          <strong>{right ? "Correct. " : "Not quite. "}</strong>
          {quiz.why}
        </p>
      )}
    </section>
  );
}

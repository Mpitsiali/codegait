"use client";

import { useState } from "react";
import type { QuizData } from "../../lib/snippets";
import styles from "./typing.module.css";
import { Prose } from "./ui";

export default function Quiz({ quiz }: { quiz: QuizData }) {
  const [picked, setPicked] = useState<number | null>(null);

  return (
    <section className={styles.quiz}>
      <h3 className={styles.quizTitle}>Check your understanding</h3>
      <Prose text={quiz.question} className={styles.quizQuestion} />
      {quiz.code && <pre className={styles.quizCode}>{quiz.code}</pre>}
      <div className={styles.options}>
        {quiz.options.map((option, i) => {
          const state =
            picked === null
              ? ""
              : i === quiz.answer
                ? styles.right
                : i === picked
                  ? styles.miss
                  : "";
          return (
            <button
              key={i}
              className={`${styles.option} ${state}`}
              disabled={picked !== null}
              onClick={() => setPicked(i)}
            >
              {option}
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <p className={styles.verdict}>
          <strong>{picked === quiz.answer ? "Correct. " : "Not quite. "}</strong>
          {quiz.why}
        </p>
      )}
    </section>
  );
}

"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { commentToken, withNotes } from "../../lib/comments";
import { createEngine, press, type EngineState } from "../../lib/engine";
import { examples } from "../../lib/examples";
import { keyName } from "../../lib/keyboard";
import CodePane from "./play/CodePane";
import { cx, Prose } from "./ui";
import styles from "./LandingDemo.module.css";

/**
 * The landing page hero: a real practice screen typing itself. One step of a Go snippet, then
 * the same idea in Python, on repeat. It drives the real engine, so indentation is filled in
 * exactly as in practice, and code comments show as notes.
 */

interface Scene {
  language: string;
  title: string;
  step: number;
  steps: number;
  explain: string;
  before: string[];
  beforeNotes: string[];
  target: string;
  notes: string[];
}

function scene(id: string, step: number): Scene {
  const ex = examples.find((e) => e.id === id)!;
  const { snippet, notes } = withNotes(ex);
  return {
    language: ex.language,
    title: ex.title,
    step,
    steps: snippet.blocks.length,
    explain: snippet.blocks[step].explain,
    before: snippet.blocks.slice(0, step).map((b) => b.code),
    beforeNotes: notes.slice(0, step).flat(),
    target: snippet.blocks[step].code,
    notes: notes[step],
  };
}

const SCENES: Scene[] = [scene("ex-go-maps-word-count", 1), scene("ex-python-dict-word-count", 1)];

const HOLD_MS = 2600; // finished step stays on screen
const NEXT_MS = 700; // pause before the next scene starts typing
const FIRST_MS = 900;

interface Key {
  label: string;
  id: number;
}

interface Demo {
  scene: number;
  engine: EngineState;
  keys: Key[];
  keyId: number;
}

const startScene = (i: number, keyId = 0): Demo => ({
  scene: i,
  engine: createEngine(SCENES[i].target),
  keys: [],
  keyId,
});

const fullScene = (i: number): Demo => {
  const engine = createEngine(SCENES[i].target);
  return { scene: i, engine: { ...engine, cursor: engine.target.length }, keys: [], keyId: 0 };
};

const REDUCED = "(prefers-reduced-motion: reduce)";
const subscribeReduced = (cb: () => void) => {
  const mq = window.matchMedia(REDUCED);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

export default function LandingDemo() {
  const reduced = useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia(REDUCED).matches,
    () => false,
  );
  const [demo, setDemo] = useState<Demo>(() => startScene(0));
  const ref = useRef(demo);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reduced) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let onScreen = true;
    const running = () => onScreen && document.visibilityState === "visible";

    const tick = () => {
      timer = undefined;
      if (!running()) return; // resumes from the observers below
      const d = ref.current;
      let next: Demo;
      let delay: number;
      if (d.engine.cursor >= d.engine.target.length) {
        next = startScene((d.scene + 1) % SCENES.length, d.keyId);
        delay = NEXT_MS;
      } else {
        const ch = d.engine.target[d.engine.cursor];
        const engine = press(d.engine, ch === "\n" ? "Enter" : ch, performance.now());
        const keys = [...d.keys, { label: keyName(ch), id: d.keyId + 1 }].slice(-7);
        next = { ...d, engine, keys, keyId: d.keyId + 1 };
        const done = engine.cursor >= engine.target.length;
        // Human-ish rhythm: quick letters, a beat after punctuation and at line ends.
        delay = done ? HOLD_MS : ch === "\n" ? 320 : /[ ,.(){}[\]:=]/.test(ch) ? 110 + Math.random() * 60 : 45 + Math.random() * 55;
      }
      ref.current = next;
      setDemo(next);
      timer = setTimeout(tick, delay);
    };
    const resume = () => {
      if (running() && timer === undefined) timer = setTimeout(tick, NEXT_MS);
    };

    const io = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      resume();
    });
    if (boxRef.current) io.observe(boxRef.current);
    document.addEventListener("visibilitychange", resume);
    timer = setTimeout(tick, FIRST_MS);
    return () => {
      clearTimeout(timer);
      io.disconnect();
      document.removeEventListener("visibilitychange", resume);
    };
  }, [reduced]);

  const shown = reduced ? fullScene(0) : demo;
  const s = SCENES[shown.scene];
  const newest = shown.keys[shown.keys.length - 1]?.id;

  return (
    <div ref={boxRef} className={styles.demo}>
      <p className={styles.srOnly}>
        A preview of practice: code is typed one step at a time while the explanation of that step
        is shown beside it.
      </p>
      <div className={styles.stage} aria-hidden="true">
        <div className={styles.pane}>
          <CodePane
            key={shown.scene}
            target={s.target}
            engine={shown.engine}
            before={s.before}
            beforeNotes={s.beforeNotes}
            notes={s.notes}
            live={!reduced}
            nudge={0}
            followCaret={false}
            notesWidth={260}
            commentToken={commentToken(s.language) ?? undefined}
            header={
              <>
                <span className={styles.lang}>{s.language}</span>
                <span className={styles.title}>{s.title}</span>
              </>
            }
          />
        </div>
        <div key={shown.scene} className={styles.explain}>
          <span className={styles.label}>
            Step {s.step + 1} of {s.steps}
          </span>
          <Prose text={s.explain} className={styles.prose} />
        </div>
      </div>
      <div className={styles.keys} aria-hidden="true">
        {shown.keys.map((k) => (
          <span key={k.id} className={cx(styles.key, k.id === newest && styles.pressed, k.label.length > 1 && styles.wide)}>
            {k.label}
          </span>
        ))}
      </div>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { dayStreak, levelFor } from "../../lib/game";
import { getProfile, PROGRESS_EVENT } from "../../lib/progress";
import styles from "./app.module.css";

function read() {
  const p = getProfile();
  return { level: levelFor(p.xp).level, streak: dayStreak(p.days, new Date()) };
}

/** "Lv 3 · 🔥 2" in the header. Refreshes whenever a run is recorded. */
export default function HeaderBadge() {
  const [{ level, streak }, setState] = useState(read);
  useEffect(() => {
    const refresh = () => setState(read());
    window.addEventListener(PROGRESS_EVENT, refresh);
    return () => window.removeEventListener(PROGRESS_EVENT, refresh);
  }, []);
  return (
    <Link href="/stats/" className={styles.badge} title="Your stats">
      Lv {level}
      {streak > 0 && <span> · 🔥 {streak}</span>}
    </Link>
  );
}

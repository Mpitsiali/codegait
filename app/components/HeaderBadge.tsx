"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { dayStreak } from "../../lib/game";
import { getProfile, PROGRESS_EVENT } from "../../lib/progress";
import styles from "./app.module.css";

const readStreak = () => dayStreak(getProfile().days, new Date());

export function FlameIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
      <path d="M8.6 1.2c.3 2-.6 3.2-1.6 4.3C6 6.6 5 7.7 5 9.6 5 11.5 6.4 13 8 13s3-1.4 3-3.2c0-1-.4-1.9-1-2.6.9.3 1.6 1 2 1.8.3-.7.3-1.6 0-2.4C11.4 4.6 10 3 8.6 1.2ZM8 14.5c-2.8 0-4.8-2.2-4.8-4.9 0-2.6 1.4-4 2.5-5.2l.2-.2c.6.9.6 1.7.4 2.4" />
    </svg>
  );
}

/** Day streak in the header: hidden at 0, links to Stats. Refreshes whenever a run is recorded. */
export default function HeaderBadge() {
  const [streak, setStreak] = useState(readStreak);
  useEffect(() => {
    const refresh = () => setStreak(readStreak());
    window.addEventListener(PROGRESS_EVENT, refresh);
    return () => window.removeEventListener(PROGRESS_EVENT, refresh);
  }, []);
  if (streak <= 0) return null;
  return (
    <Link href="/stats/" className={styles.badge} title={`${streak}-day streak. See your stats`}>
      <FlameIcon />
      {streak}
    </Link>
  );
}

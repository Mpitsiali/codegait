"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { dayStreak } from "../../lib/game";
import { getProfile, PROGRESS_EVENT } from "../../lib/progress";
import { Icon } from "./ui";
import styles from "./SiteHeader.module.css";

const readStreak = () => dayStreak(getProfile().days, new Date());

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
    <Link
      href="/stats/"
      className={styles.streak}
      aria-label={`${streak}-day streak. Open stats`}
      title={`${streak}-day streak`}
    >
      <Icon.Flame />
      {streak}
    </Link>
  );
}

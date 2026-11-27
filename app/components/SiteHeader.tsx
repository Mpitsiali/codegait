"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HeaderBadge } from "./client";
import { Button, Icon } from "./ui";
import styles from "./SiteHeader.module.css";

const NAV = [
  { href: "/learn/", label: "Learn", match: (p: string) => p.startsWith("/learn") || p.startsWith("/play") },
  { href: "/stats/", label: "Stats", match: (p: string) => p.startsWith("/stats") },
];

export default function SiteHeader() {
  const path = usePathname() ?? "/";
  return (
    <header className={styles.header}>
      <Link href="/" className={styles.brand} aria-label="CodeGait home">
        <span className={styles.brandKey} aria-hidden="true">
          C
        </span>
        <span aria-hidden="true">odeGait</span>
      </Link>
      <nav className={styles.nav} aria-label="Main">
        {NAV.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            className={styles.navLink}
            aria-current={n.match(path) ? "page" : undefined}
          >
            {n.label}
          </Link>
        ))}
      </nav>
      <div className={styles.right}>
        <HeaderBadge />
        <Button href="/new/" variant="primary" size="sm">
          <Icon.Plus />
          Add code
        </Button>
      </div>
    </header>
  );
}

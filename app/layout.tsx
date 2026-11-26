import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { HeaderBadge } from "./components/client";
import styles from "./components/app.module.css";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "code_typer",
  description: "Learn code by typing it",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <div className={styles.shell}>
          <header className={styles.header}>
            <Link href="/" className={styles.brand}>
              code<span>_</span>typer
            </Link>
            <Link href="/" className={styles.navLink}>
              Library
            </Link>
            <Link href="/stats/" className={styles.navLink}>
              Stats
            </Link>
            <HeaderBadge />
            <Link href="/new/" className={`${styles.btn} ${styles.small} ${styles.primary}`}>
              + Add code
            </Link>
          </header>
          <main>{children}</main>
        </div>
      </body>
    </html>
  );
}

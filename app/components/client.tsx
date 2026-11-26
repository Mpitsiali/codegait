"use client";

import dynamic from "next/dynamic";
import styles from "./app.module.css";

// These views read localStorage and the URL on first render, so they only run in the browser.
const Loading = () => <p className={styles.loading}>Loading…</p>;

export const LibraryPage = dynamic(() => import("./LibraryView"), { ssr: false, loading: Loading });
export const EditorPage = dynamic(() => import("./EditorView"), { ssr: false, loading: Loading });
export const PlayPage = dynamic(() => import("./PlayView"), { ssr: false, loading: Loading });
export const StatsPage = dynamic(() => import("./StatsView"), { ssr: false, loading: Loading });
export const HeaderBadge = dynamic(() => import("./HeaderBadge"), { ssr: false });

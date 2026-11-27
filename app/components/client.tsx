"use client";

import dynamic from "next/dynamic";
import { Loading } from "./ui";

// These views read localStorage and the URL on first render, so they only run in the browser.
const loading = () => <Loading />;

export const EditorPage = dynamic(() => import("./EditorView"), { ssr: false, loading });
export const PlayPage = dynamic(() => import("./PlayView"), { ssr: false, loading });
export const StatsPage = dynamic(() => import("./StatsView"), { ssr: false, loading });
export const HeaderBadge = dynamic(() => import("./HeaderBadge"), { ssr: false });
export const YourSnippets = dynamic(() => import("./YourSnippets"), { ssr: false, loading });
export const LanguageList = dynamic(() => import("./LanguageList"), { ssr: false, loading });
export const ContinueStrip = dynamic(() => import("./ContinueStrip"), { ssr: false });

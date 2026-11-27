import type { Metadata } from "next";
import { LearnHub } from "../components/LearnView";

export const metadata: Metadata = {
  title: "Learn · CodeGait",
  description: "Pick a language: short, real Python and Go snippets, grouped by topic and explained step by step.",
};

export default function Learn() {
  return <LearnHub />;
}

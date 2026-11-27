import type { Metadata } from "next";
import { LANGUAGES, languageBySlug } from "../../../lib/catalog";
import { LearnLanguage } from "../../components/LearnView";

// Static export: only these pages exist; any other /learn/<x>/ is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return LANGUAGES.map((l) => ({ lang: l.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const language = languageBySlug((await params).lang);
  return {
    title: `${language?.name ?? "Learn"} · CodeGait`,
    description: language?.blurb,
  };
}

export default async function LearnLanguagePage({ params }: { params: Promise<{ lang: string }> }) {
  return <LearnLanguage slug={(await params).lang} />;
}

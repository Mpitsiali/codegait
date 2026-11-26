import type { Metadata } from "next";
import { EditorPage } from "../components/client";

export const metadata: Metadata = { title: "Add code · CodeGait" };

export default function NewPage() {
  return <EditorPage />;
}

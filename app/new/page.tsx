import type { Metadata } from "next";
import { EditorPage } from "../components/client";

export const metadata: Metadata = { title: "New snippet · code_typer" };

export default function NewPage() {
  return <EditorPage />;
}

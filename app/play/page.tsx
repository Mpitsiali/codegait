import type { Metadata } from "next";
import { PlayPage } from "../components/client";

export const metadata: Metadata = { title: "Practice · CodeGait" };

export default function Play() {
  return <PlayPage />;
}

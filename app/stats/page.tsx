import type { Metadata } from "next";
import { StatsPage } from "../components/client";

export const metadata: Metadata = { title: "Stats · CodeGait" };

export default function Stats() {
  return <StatsPage />;
}

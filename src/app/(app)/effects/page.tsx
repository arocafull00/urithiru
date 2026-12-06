import type { Metadata } from "next";
import { EffectsPage } from "@/components/tool-pages";

export const metadata: Metadata = { title: "Efectos" };

export default function Page() {
  return <EffectsPage />;
}

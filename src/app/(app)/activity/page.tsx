import type { Metadata } from "next";
import { ActivityPage } from "@/components/tool-pages";

export const metadata: Metadata = { title: "Actividad" };

export default function Page() {
  return <ActivityPage />;
}

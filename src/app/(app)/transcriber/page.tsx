import type { Metadata } from "next";
import { TranscriberPage } from "@/components/tool-pages";

export const metadata: Metadata = { title: "Transcriptor" };

export default function Page() {
  return <TranscriberPage />;
}

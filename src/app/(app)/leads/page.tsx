import type { Metadata } from "next";
import { LeadsPage } from "@/components/tool-pages";

export const metadata: Metadata = { title: "Buscar clientes" };

export default function Page() {
  return <LeadsPage />;
}

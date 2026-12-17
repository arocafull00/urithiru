import type { Metadata } from "next";
import Solicitudes from "@/components/solicitudes";

export const metadata: Metadata = { title: "Solicitudes" };

export default function Page() {
  return <Solicitudes />;
}

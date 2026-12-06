import { Suspense } from "react";
import type { Metadata } from "next";
import { LogsPage } from "@/components/logs";

export const metadata: Metadata = { title: "Logs" };

export default function Page() {
  return (
    <Suspense>
      <LogsPage />
    </Suspense>
  );
}

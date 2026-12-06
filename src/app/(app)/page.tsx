import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Overview } from "@/components/overview";
import { legacyRoute } from "@/lib/routes";

export const metadata: Metadata = { title: "Resumen" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const text = (value: string | string[] | undefined) =>
    typeof value === "string" ? value : "";
  const target = legacyRoute(text(params.view), text(params.project));
  if (target) redirect(target);
  return <Overview />;
}

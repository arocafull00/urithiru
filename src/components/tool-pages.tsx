"use client";
import { useSession } from "@/hooks/use-dashboard-data";
import Activity from "./activity";
import Effects from "./effects";
import Leads from "./leads";
import { PageHeader } from "./page-header";
import Transcriber from "./transcriber";

export function ActivityPage() {
  const session = useSession();
  return (
    <>
      <PageHeader title="Actividad" />
      <Activity userId={session.userId} />
    </>
  );
}

export function TranscriberPage() {
  return (
    <>
      <PageHeader title="Transcriptor" />
      <Transcriber />
    </>
  );
}

export function LeadsPage() {
  return (
    <>
      <PageHeader title="Buscar clientes" />
      <Leads />
    </>
  );
}

export function EffectsPage() {
  return (
    <>
      <PageHeader title="Efectos" />
      <Effects />
    </>
  );
}

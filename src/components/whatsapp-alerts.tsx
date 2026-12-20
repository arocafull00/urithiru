"use client";
import useSWR from "swr";
import { ArrowUpRight } from "lucide-react";
import { useSession } from "@/hooks/use-dashboard-data";
import type { WhatsAppAlertsStatus } from "@/lib/error-alerts";
import { Notice } from "./notice";
import { Status } from "./status";

const WHAPI_URL = "https://panel.whapi.cloud/dashboard";

function useWhatsAppAlerts() {
  const session = useSession();
  return useSWR<WhatsAppAlertsStatus>(["/api/alerts/whatsapp", session.userId], {
    refreshInterval: 300000,
  });
}

function Reconnect() {
  return (
    <a href={WHAPI_URL} target="_blank" rel="noreferrer" className="link shrink-0 text-sm">
      Reconectar
      <ArrowUpRight size={14} aria-hidden="true" />
    </a>
  );
}

export function WhatsAppAlertsState() {
  const { data, error } = useWhatsAppAlerts();
  if (error && !data) return <Status tone="muted">Sin respuesta</Status>;
  if (!data) return <Status tone="muted">Comprobando…</Status>;
  if (data.state === "down")
    return (
      <span className="flex items-baseline gap-3">
        <Status tone="danger">Desconectado</Status>
        <Reconnect />
      </span>
    );
  if (data.state === "ok") return <Status tone="ok">Conectado</Status>;
  if (data.state === "unknown") return <Status tone="warn">Sin respuesta de Whapi</Status>;
  return <Status tone="muted">Sin configurar</Status>;
}

export function WhatsAppAlertsNotice() {
  const { data } = useWhatsAppAlerts();
  if (data?.state !== "down") return null;
  return (
    <Notice error action={<Reconnect />}>
      El WhatsApp de alertas está desconectado: no te llegarán avisos de errores hasta que lo reconectes.
    </Notice>
  );
}

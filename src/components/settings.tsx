"use client";
import { useState } from "react";
import Link from "next/link";
import { useSWRConfig } from "swr";
import { useTheme } from "next-themes";
import { ArrowUpRight } from "lucide-react";
import { useCachedSWR } from "@/hooks/use-cached-swr";
import { useSession, useTeam } from "@/hooks/use-dashboard-data";
import { usageUrl } from "@/lib/routes";
import { formatUsage, type UsageResult } from "@/lib/usage-limits";
import { cn } from "@/lib/utils";
import { useDashboard } from "@/stores/dashboard";
import { Notice } from "./notice";
import { PageHeader } from "./page-header";
import { Status } from "./status";
import { Button } from "./ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";
import { Skeleton } from "./ui/skeleton";
import { WhatsAppAlertsState } from "./whatsapp-alerts";

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="grid scroll-mt-20 gap-x-10 gap-y-3 border-t py-8 first:border-t-0 first:pt-0 lg:grid-cols-[220px_minmax(0,1fr)]"
    >
      <h2 id={`${id}-title`}>{title}</h2>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

function Connection({
  name,
  description,
  connected,
  action,
  children,
}: {
  name: string;
  description: string;
  connected?: boolean;
  action?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3>{name}</h3>
        {action ??
          (connected !== undefined && (
            <Status tone={connected ? "ok" : "muted"}>
              {connected ? "Conectado" : "Sin configurar"}
            </Status>
          ))}
      </div>
      <p className="mt-0.5 max-w-[65ch] text-muted-foreground">{description}</p>
      {children && (
        <details className="mt-2 text-sm">
          <summary className="w-fit text-muted-foreground hover:text-foreground">
            Cómo se configura
          </summary>
          <div className="mt-2 max-w-[65ch] space-y-2 text-muted-foreground [&_li]:pl-1 [&_ol]:m-0 [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-5">
            {children}
          </div>
        </details>
      )}
    </li>
  );
}

const pairing = (
  <p>
    Los proyectos se emparejan por nombre con los de Vercel. Para el resto usa{" "}
    <code>SENTRY_PROJECTS</code> y <code>SUPABASE_PROJECTS</code> con pares{" "}
    <code>origen:proyecto-vercel</code> separados por comas.
  </p>
);

function Usage() {
  const session = useSession();
  const team = useTeam();
  const { data, error } = useCachedSWR<UsageResult>(
    session.vercel ? usageUrl(team) : null,
    session.userId,
    { refreshInterval: 600000 },
  );
  if (!session.vercel)
    return (
      <p className="text-muted-foreground">
        Conecta Vercel para ver el consumo de tus planes.
      </p>
    );
  if (error && !data) return <Notice error>{error.message}</Notice>;
  if (!data) return <Skeleton className="h-48 w-full" />;
  return (
    <div className="grid gap-x-10 gap-y-8 md:grid-cols-2">
      {data.providers.map((provider) => (
        <div key={provider.name} className="min-w-0">
          <div className="flex items-baseline justify-between gap-3">
            <h3>{provider.name}</h3>
            <a
              href={provider.dashboardUrl}
              target="_blank"
              rel="noreferrer"
              className="link text-sm"
            >
              Abrir
              <ArrowUpRight size={14} aria-hidden="true" />
            </a>
          </div>
          <p className="text-xs text-muted-foreground">
            {provider.periodLabel}
            {provider.provider === "vercel" &&
              ` · límites de Hobby${provider.plan && provider.plan !== "hobby" ? ` (tu plan: ${provider.plan})` : ""}`}
          </p>
          {provider.error ? (
            <p className="mt-3 text-danger">{provider.error}</p>
          ) : (
            <ul className="m-0 mt-3 list-none space-y-4 p-0">
              {provider.meters.map((meter) => {
                const percent = meter.limit
                  ? (meter.used / meter.limit) * 100
                  : 0;
                return (
                  <li key={meter.id}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span>{meter.label}</span>
                      <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                        {formatUsage(meter.used, meter.unit)} de{" "}
                        {formatUsage(meter.limit, meter.unit)} ·{" "}
                        <span
                          className={cn(
                            "font-medium",
                            percent >= 90
                              ? "text-danger"
                              : percent >= 70
                                ? "text-warn"
                                : "text-foreground",
                          )}
                        >
                          {Math.round(percent)} %
                        </span>
                      </span>
                    </div>
                    <div
                      role="meter"
                      aria-label={`${provider.name}: ${meter.label}`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(percent)}
                      className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-secondary"
                    >
                      <span
                        className={cn(
                          "block h-full rounded-full",
                          percent >= 90
                            ? "bg-destructive"
                            : percent >= 70
                              ? "bg-warn-fill"
                              : "bg-primary",
                        )}
                        style={{ width: `${Math.min(percent, 100)}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}

export function Settings() {
  const session = useSession();
  const { theme, setTheme } = useTheme();
  const { mutate } = useSWRConfig();
  const [renewed, setRenewed] = useState(false);
  return (
    <>
      <PageHeader title="Configuración" />
      <Section id="connections" title="Conexiones">
        <ul className="m-0 list-none divide-y p-0">
          <Connection
            name="Vercel"
            description="Proyectos, Web Analytics y logs de producción."
            connected={session.vercel}
          >
            <p>
              Configura <code>VERCEL_TOKEN</code> con acceso de lectura a tus
              proyectos y, si quieres fijar el equipo inicial,{" "}
              <code>VERCEL_TEAM_ID</code>.
            </p>
          </Connection>
          <Connection
            name="Usuarios de tus proyectos"
            description="Proyectos con Clerk en producción, detectados desde Vercel."
            action={
              <Link href="/users" className="link text-sm">
                Ver usuarios
              </Link>
            }
          >
            <p>
              Las claves protegidas de Vercel no se pueden leer: conecta esos
              proyectos con una variable{" "}
              <code>NOMBRE_DEL_PROYECTO_CLERK_SECRET_KEY</code> en el servidor
              de Urithiru.
            </p>
          </Connection>
          <Connection
            name="Facturación de Diariamente"
            description="Plan de cada usuario, acceso de por vida y precio de las clínicas."
            connected={session.diariamenteBilling}
          >
            <p>
              Configura <code>DIARIAMENTE_API_URL</code> y{" "}
              <code>DIARIAMENTE_ADMIN_API_SECRET</code> en el servidor.
            </p>
          </Connection>
          <Connection
            name="Histórico de logs"
            description="Guarda en Neon los logs que envía Vercel para consultar errores pasados."
            connected={session.drains}
          >
            <ol>
              <li>
                Configura <code>DATABASE_URL</code> con una base de datos Neon
                y ejecuta <code>pnpm db:migrate</code>.
              </li>
              <li>
                Crea un Log Drain en Vercel con destino HTTPS{" "}
                <code>/api/drains/logs</code>, formato JSON o NDJSON y entorno
                de producción.
              </li>
              <li>
                Guarda el secreto del Drain como{" "}
                <code>VERCEL_DRAIN_SECRET</code>. Si Vercel pide verificar el
                destino, configura <code>VERCEL_DRAIN_VERIFY</code>.
              </li>
            </ol>
            <p>
              El histórico empieza cuando el Drain envía eventos; la retención
              depende de tu plan.{" "}
              <a
                className="link"
                href="https://vercel.com/docs/drains/using-drains"
                target="_blank"
                rel="noreferrer"
              >
                Documentación de Vercel
                <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            </p>
          </Connection>
          <Connection
            name="Sentry"
            description="Issues sin resolver de la organización, junto a los logs de cada proyecto."
            connected={session.sentry}
          >
            <p>
              Crea un token con permisos <code>org:read</code>,{" "}
              <code>project:read</code> y <code>event:read</code>. Configura{" "}
              <code>SENTRY_AUTH_TOKEN</code>, <code>SENTRY_ORG</code> y{" "}
              <code>SENTRY_URL</code> (por ejemplo,{" "}
              <code>https://de.sentry.io</code>).
            </p>
            {pairing}
          </Connection>
          <Connection
            name="WhatsApp de alertas"
            description="Avisa por WhatsApp de errores nuevos en Sentry y de picos de errores. Si se desconecta, te escribe por correo."
            action={<WhatsAppAlertsState />}
          >
            <p>
              Configura <code>ERROR_ALERT_WHAPI_TOKEN</code> con el token del
              canal de Whapi, <code>ERROR_ALERT_WHATSAPP_TO</code> y{" "}
              <code>ERROR_ALERT_CRON_SECRET</code>. Para el aviso por correo,{" "}
              <code>ERROR_ALERT_RESEND_API_KEY</code>,{" "}
              <code>ERROR_ALERT_EMAIL_FROM</code> y{" "}
              <code>ERROR_ALERT_EMAIL_TO</code>.
            </p>
          </Connection>
          <Connection
            name="Supabase"
            description="Avisos y errores de Postgres, Auth, API y Edge Functions de las últimas 24 horas."
            connected={session.supabase}
          >
            <p>
              Crea un token de acceso personal y guárdalo como{" "}
              <code>SUPABASE_ACCESS_TOKEN</code>.
            </p>
            {pairing}
          </Connection>
        </ul>
      </Section>
      <Section id="usage" title="Uso y límites">
        <Usage />
      </Section>
      <Section id="preferences" title="Preferencias">
        <ul className="m-0 list-none divide-y p-0">
          <li className="flex flex-wrap items-center justify-between gap-3 pb-4">
            <h3>Apariencia</h3>
            <Select value={theme ?? "light"} onValueChange={setTheme}>
              <SelectTrigger aria-label="Apariencia" className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="light">Claro</SelectItem>
                <SelectItem value="dark">Oscuro</SelectItem>
                <SelectItem value="system">Sistema</SelectItem>
              </SelectContent>
            </Select>
          </li>
          <li className="flex flex-wrap items-center justify-between gap-3 pt-4">
            <div>
              <h3>Caché local</h3>
              <p className="mt-0.5 text-muted-foreground">
                Borra las lecturas guardadas en este navegador y vuelve a
                consultarlas.
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                useDashboard.getState().patch({ snapshots: {}, cache: {} });
                await mutate(
                  (key) => Array.isArray(key) && key[0] !== "/api/session",
                  undefined,
                  { revalidate: true },
                );
                setRenewed(true);
              }}
            >
              {renewed ? "Caché renovada" : "Renovar caché"}
            </Button>
          </li>
        </ul>
      </Section>
    </>
  );
}

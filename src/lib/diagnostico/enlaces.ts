import type { ReportLink } from "./informe";

const SITE = "https://adrianrocafulldev.es";

const CASES: Record<string, [client: string, headline: string]> = {
  "triple-a-gestion": ["Triple A Gestión", "Las facturas de los autónomos llegan solas al despacho, leídas y ordenadas"],
  "21-dias-informes": ["Clínica de psicología 21 días", "De más de 20 horas de trabajo a 1"],
  "comunica-con-autoridad": ["Comunica con Autoridad", "Cientos de leads con seguimiento 100 % automático"],
  "circulantis-licitaciones": ["Circulantis", "Encontrar automáticamente licitaciones públicas"],
  "circulantis-viabilidad": ["Circulantis", "Análisis de viabilidad de licitaciones con IA"],
  "21-dias-diariamente": ["Clínica de psicología 21 días", "Seguimiento del estado emocional entre paciente y profesional"],
  "rocafull-instalaciones": ["Rocafull Instalaciones", "Una web para que los clientes contraten solos y una app para presupuestar instalaciones de gas"],
};

const TOOLS: Record<string, string> = {
  pactalo: "Páctalo",
  anonymo: "Anonymo",
  "habla-con-tu-excel": "Habla con tu Excel",
  dicto: "Dicto",
  colloquia: "Colloquia",
};

export const CASE_LINKS: Record<string, ReportLink> = Object.fromEntries(
  Object.entries(CASES).map(([slug, [client, headline]]) => [slug, { label: `${client}: ${headline}`, href: `${SITE}/casos/${slug}` }]),
);

export const TOOL_LINKS: Record<string, ReportLink> = Object.fromEntries(
  Object.entries(TOOLS).map(([slug, label]) => [slug, { label, href: `${SITE}/${slug}` }]),
);

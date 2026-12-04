import type { Project } from "./types";

export type ClinicContacts = {
  clicks: number;
  people: number;
  rows: { id: string; pageviews: number; visitors: number }[];
};

export const CONTACT_CHANNELS = { whatsapp: "WhatsApp", phone: "Teléfono", email: "Email" } as const;
type Channel = keyof typeof CONTACT_CHANNELS;

const BUTTONS: Record<string, { channel: Channel; place: string }> = {
  "reserva-portada": { channel: "whatsapp", place: "Portada" },
  "reserva-menu": { channel: "whatsapp", place: "Menú" },
  "reserva-menu-movil": { channel: "whatsapp", place: "Menú móvil" },
  "reserva-servicio": { channel: "whatsapp", place: "Página de servicio" },
  "reserva-contacto": { channel: "whatsapp", place: "Sección de contacto" },
  "whatsapp-flotante": { channel: "whatsapp", place: "Botón flotante" },
  "llamar-menu": { channel: "phone", place: "Menú" },
  "telefono-contacto": { channel: "phone", place: "Sección de contacto" },
  "email-contacto": { channel: "email", place: "Sección de contacto" },
};

export function contactButton(id: string): { channel: Channel | null; place: string } {
  return BUTTONS[id] ?? { channel: null, place: id };
}

export function isClinicProject(project: Pick<Project, "name" | "domain">) {
  return project.name === "clinica-21-dias" || /^(www\.)?21diaspsicoeducacion\.es$/.test(project.domain ?? "");
}

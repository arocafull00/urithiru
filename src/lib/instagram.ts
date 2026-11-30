import "server-only";
import { z } from "zod";
import { HttpError } from "./http";
import type { Transcript } from "./types";
import { readMedia, transcribeMedia } from "./whisper";

const HOSTS = new Set(["instagram.com", "www.instagram.com", "m.instagram.com"]);
const ACTOR = "apify~instagram-scraper";
// One post costs well under a cent; the cap stops a runaway run.
const MAX_CHARGE_USD = 0.05;

export function parseInstagramUrl(input: string) {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    throw new HttpError(400, "Pega un enlace de Instagram válido.");
  }
  if (
    url.protocol !== "https:" || !HOSTS.has(url.hostname.toLowerCase()) ||
    url.username || url.password || url.port
  )
    throw new HttpError(400, "El enlace debe ser de instagram.com y usar HTTPS.");
  const shortcode = url.pathname.match(
    /^\/(?:[\w.]+\/)?(?:reels?|p|tv)\/([\w-]{5,40})\/?$/,
  )?.[1];
  if (!shortcode)
    throw new HttpError(400, "Pega el enlace de un reel o una publicación de Instagram, no de un perfil.");
  return { shortcode, url: `https://www.instagram.com/reel/${shortcode}/` };
}

const post = z.object({
  shortCode: z.string().optional(),
  type: z.string().optional(),
  caption: z.string().nullish(),
  videoUrl: z.string().nullish(),
  videoDuration: z.number().nullish(),
  timestamp: z.string().nullish(),
  ownerUsername: z.string().nullish(),
  ownerFullName: z.string().nullish(),
  childPosts: z.array(z.object({ videoUrl: z.string().nullish() })).nullish(),
  error: z.string().nullish(),
  errorDescription: z.string().nullish(),
});
type Post = z.infer<typeof post>;

async function loadPost(url: string, token: string, fetcher: typeof fetch): Promise<Post> {
  const endpoint = new URL(`https://api.apify.com/v2/acts/${ACTOR}/run-sync-get-dataset-items`);
  endpoint.search = new URLSearchParams({
    maxTotalChargeUsd: String(MAX_CHARGE_USD),
    timeout: "45",
  }).toString();
  let res: Response;
  try {
    res = await fetcher(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        directUrls: [url],
        resultsType: "posts",
        resultsLimit: 1,
        addParentData: false,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(55000),
    });
  } catch {
    throw new HttpError(504, "Apify ha tardado demasiado en leer el reel. Inténtalo de nuevo.");
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const message = body?.error?.message;
    if (res.status === 401) throw new HttpError(503, "Apify ha rechazado APIFY_TOKEN.");
    if (res.status === 402 || /credit|usage limit/i.test(String(message)))
      throw new HttpError(402, `Apify: ${message ?? "sin créditos disponibles"}.`);
    if (res.status === 408)
      throw new HttpError(504, "Apify ha tardado demasiado en leer el reel. Inténtalo de nuevo.");
    throw new HttpError(502, `Apify ha respondido ${res.status}${message ? `: ${message}` : ""}.`);
  }
  const parsed = z.array(post).safeParse(body);
  const item = parsed.success ? parsed.data[0] : undefined;
  if (!item || item.error)
    throw new HttpError(
      404,
      "No se ha encontrado la publicación. Comprueba que el enlace es público y la cuenta no es privada.",
    );
  return item;
}

function videoUrl(item: Post) {
  const raw = item.videoUrl ?? item.childPosts?.find((c) => c.videoUrl)?.videoUrl;
  if (!raw)
    throw new HttpError(422, "Esta publicación no tiene vídeo (puede ser una foto o un carrusel de fotos).");
  const url = new URL(raw);
  const host = url.hostname.toLowerCase();
  if (url.protocol !== "https:" || !(host.endsWith(".cdninstagram.com") || host.endsWith(".fbcdn.net")))
    throw new HttpError(502, "Apify ha devuelto una dirección de vídeo no válida.");
  return url;
}

export async function transcribeInstagram(
  input: string,
  fetcher: typeof fetch = fetch,
  token = process.env.APIFY_TOKEN ?? "",
): Promise<Transcript> {
  const reel = parseInstagramUrl(input);
  if (!token.trim())
    throw new HttpError(503, "Configura APIFY_TOKEN en el servidor para transcribir desde Instagram.");
  const item = await loadPost(reel.url, token.trim(), fetcher);
  const res = await fetcher(videoUrl(item), {
    cache: "no-store",
    signal: AbortSignal.timeout(30000),
  }).catch(() => null);
  if (!res?.ok)
    throw new HttpError(502, `Instagram no ha permitido descargar el vídeo (${res?.status ?? "sin respuesta"}).`);
  const media = await readMedia(res);
  const { text, language } = await transcribeMedia(media, "instagram.mp4", fetcher);
  const shortcode = item.shortCode || reel.shortcode;
  const author = item.ownerUsername ?? "";
  return {
    id: `instagram:${shortcode}`,
    source: "instagram",
    url: `https://www.instagram.com/reel/${shortcode}/`,
    author,
    authorName: item.ownerFullName || author,
    description: item.caption ?? "",
    duration: item.videoDuration != null ? Math.round(item.videoDuration) : null,
    publishedAt: item.timestamp ?? null,
    language,
    text,
    transcribedAt: new Date().toISOString(),
  };
}

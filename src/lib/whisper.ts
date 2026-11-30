import "server-only";
import { HttpError } from "./http";

export const MAX_AUDIO_BYTES = 25 * 1024 * 1024;

export async function readMedia(res: Response) {
  if (Number(res.headers.get("content-length")) > MAX_AUDIO_BYTES)
    throw new HttpError(413, "El vídeo supera los 25 MB que admite Groq.");
  const blob = await res.blob();
  if (blob.size > MAX_AUDIO_BYTES)
    throw new HttpError(413, "El vídeo supera los 25 MB que admite Groq.");
  return blob;
}

/** Transcribes audio or video with Whisper on Groq's free plan. */
export async function transcribeMedia(
  media: Blob,
  filename: string,
  fetcher: typeof fetch = fetch,
) {
  const key = process.env.GROQ_API_KEY;
  if (!key)
    throw new HttpError(
      503,
      "Configura GROQ_API_KEY en el servidor para transcribir.",
    );
  const form = new FormData();
  form.set("file", new File([media], filename, { type: "video/mp4" }));
  form.set("model", "whisper-large-v3-turbo");
  form.set("response_format", "verbose_json");
  form.set("temperature", "0");
  const res = await fetcher(
    "https://api.groq.com/openai/v1/audio/transcriptions",
    {
      method: "POST",
      headers: { Authorization: `Bearer ${key}` },
      body: form,
      signal: AbortSignal.timeout(45000),
    },
  );
  const body = await res.json().catch(() => ({}));
  if (!res.ok)
    throw new HttpError(
      res.status === 429 ? 429 : 502,
      res.status === 429
        ? "Se ha alcanzado el límite gratuito de Groq. Prueba dentro de un rato."
        : `Groq no ha podido transcribir: ${body.error?.message ?? res.status}.`,
    );
  return {
    text: String(body.text ?? "").trim(),
    language: typeof body.language === "string" ? body.language : null,
  };
}

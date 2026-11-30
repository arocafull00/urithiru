import { requireAdmin } from "@/lib/auth";
import { errorResponse, HttpError, json } from "@/lib/http";
import { transcribeInstagram } from "@/lib/instagram";
import { transcribeTikTok } from "@/lib/tiktok";
import { transcribeYouTube } from "@/lib/youtube";

// Instagram waits for an Apify run before downloading and transcribing.
export const maxDuration = 120;
export async function POST(request: Request) {
  try {
    await requireAdmin();
    const body = await request.json().catch(() => null);
    if (typeof body?.url !== "string")
      throw new HttpError(400, "Pega un enlace de vídeo.");
    const source = body.source ?? "tiktok";
    if (source === "youtube")
      return json(await transcribeYouTube(body.url, fetch, process.env.SUPADATA_API_KEY));
    if (source === "instagram") return json(await transcribeInstagram(body.url));
    if (source === "tiktok") return json(await transcribeTikTok(body.url));
    throw new HttpError(400, "Elige TikTok, YouTube o Instagram como origen del vídeo.");
  } catch (error) {
    return errorResponse(error);
  }
}

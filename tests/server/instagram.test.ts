import test from "node:test";
import assert from "node:assert/strict";
import { parseInstagramUrl, transcribeInstagram } from "../../src/lib/instagram";
import { HttpError } from "../../src/lib/http";

test("Instagram: acepta reels y publicaciones y rechaza perfiles y otros dominios", () => {
  for (const url of [
    "https://www.instagram.com/reel/DOEMHa6iPoz/",
    "https://instagram.com/reels/DOEMHa6iPoz",
    "https://www.instagram.com/p/DOEMHa6iPoz/?igsh=abc",
    "https://www.instagram.com/cristiano/reel/DOEMHa6iPoz/",
    " https://m.instagram.com/tv/DOEMHa6iPoz/ ",
  ])
    assert.equal(parseInstagramUrl(url).shortcode, "DOEMHa6iPoz", url);
  assert.equal(
    parseInstagramUrl("https://www.instagram.com/p/DOEMHa6iPoz/").url,
    "https://www.instagram.com/reel/DOEMHa6iPoz/",
  );
  for (const url of [
    "https://www.instagram.com/cristiano/",
    "http://www.instagram.com/reel/DOEMHa6iPoz/",
    "https://instagram.com.evil.test/reel/DOEMHa6iPoz/",
    "no es un enlace",
  ])
    assert.throws(() => parseInstagramUrl(url), HttpError, url);
});

const reel = {
  shortCode: "DOEMHa6iPoz",
  type: "Video",
  caption: "Entrenamiento de hoy\n#futbol",
  videoUrl: "https://scontent-mad1-1.cdninstagram.com/v/t50/video.mp4?x=1",
  videoDuration: 31.4,
  timestamp: "2026-10-01T10:00:00.000Z",
  ownerUsername: "cristiano",
  ownerFullName: "Cristiano Ronaldo",
};

function fakeFetch(items: unknown[], calls: string[] = []) {
  return (async (input: string | URL | Request) => {
    const url = String(input);
    calls.push(url);
    if (url.startsWith("https://api.apify.com/")) return Response.json(items);
    if (url.includes("cdninstagram.com")) return new Response(new Uint8Array([1, 2, 3]));
    if (url.startsWith("https://api.groq.com/"))
      return Response.json({ text: " Hola a todos ", language: "spanish" });
    throw new Error(`unexpected ${url}`);
  }) as typeof fetch;
}

test("Instagram: obtiene el vídeo con Apify y lo transcribe con Groq", async () => {
  process.env.GROQ_API_KEY = "test";
  const calls: string[] = [];
  const t = await transcribeInstagram(
    "https://www.instagram.com/cristiano/reel/DOEMHa6iPoz/",
    fakeFetch([reel], calls),
    "token",
  );
  assert.equal(t.source, "instagram");
  assert.equal(t.id, "instagram:DOEMHa6iPoz");
  assert.equal(t.author, "cristiano");
  assert.equal(t.duration, 31);
  assert.equal(t.text, "Hola a todos");
  assert.match(calls[0], /apify~instagram-scraper\/run-sync-get-dataset-items\?maxTotalChargeUsd=/);
  assert.equal(calls.length, 3);
});

test("Instagram: errores claros para fotos, cuentas privadas, CDN extraño y falta de token", async () => {
  process.env.GROQ_API_KEY = "test";
  const url = "https://www.instagram.com/reel/DOEMHa6iPoz/";
  await assert.rejects(transcribeInstagram(url, fakeFetch([]), ""), { status: 503 });
  await assert.rejects(
    transcribeInstagram(url, fakeFetch([{ ...reel, videoUrl: null, type: "Image" }]), "t"),
    { status: 422 },
  );
  await assert.rejects(
    transcribeInstagram(url, fakeFetch([{ error: "not_found", errorDescription: "Private" }]), "t"),
    { status: 404 },
  );
  await assert.rejects(
    transcribeInstagram(url, fakeFetch([{ ...reel, videoUrl: "https://evil.test/v.mp4" }]), "t"),
    { status: 502 },
  );
});

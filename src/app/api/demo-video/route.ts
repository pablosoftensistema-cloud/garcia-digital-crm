import { DEMO_VIDEO_MP4_BASE64, DEMO_VIDEO_POSTER_JPEG_BASE64 } from "@/lib/demo-video-data";

export const runtime = "nodejs";

/**
 * Item 12: serve o vídeo de tela de 30s (e o pôster com ?poster=1).
 * Público, sem login, como as demais páginas de divulgação.
 */
export async function GET(req: Request) {
  const poster = new URL(req.url).searchParams.get("poster") === "1";
  const body = Buffer.from(poster ? DEMO_VIDEO_POSTER_JPEG_BASE64 : DEMO_VIDEO_MP4_BASE64, "base64");
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": poster ? "image/jpeg" : "video/mp4",
      "Content-Length": String(body.length),
      "Cache-Control": "public, max-age=86400, immutable",
    },
  });
}

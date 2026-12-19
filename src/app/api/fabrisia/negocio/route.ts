import { NextResponse } from "next/server";
import { rateLimited } from "@/lib/fabrisia/session";
import { buildClientPrompt, type BusinessAssistant } from "@/lib/fabrisia/client-prompt";
import { plainText } from "@/lib/fabrisia/text";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 30;

const MODEL = process.env.GEMINI_CHAT_MODEL || "gemini-3.5-flash-lite";

type In = { role: "user" | "assistant"; text: string };

function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || req.headers.get("x-real-ip") || "desconhecido";
}

function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (!origin || !host) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

// Item 76 — Fabrisia de cada cliente, na página pública do negócio dele.
// Mesmas proteções da Fabrisia pública da Garcia Digital (origem +
// limite por IP) e mesma voz (a voz segue em /api/fabrisia/publico/voz).
// A base vem da função public_business_assistant: só textos públicos e
// itens publicados daquele cliente; sem Fabrisia ativa, não responde.
export async function POST(req: Request) {
  if (!sameOrigin(req)) {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 403 });
  }
  if (rateLimited(`fabrisia-negocio:${clientIp(req)}`, 20, 10 * 60 * 1000)) {
    return NextResponse.json(
      { error: "Muitas mensagens em pouco tempo. Aguarde alguns minutos ou chame o negócio no WhatsApp." },
      { status: 429 },
    );
  }

  const key = process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY;
  if (!key) {
    return NextResponse.json({ error: "A Fabrisia ainda não foi configurada." }, { status: 503 });
  }

  let body: { messages?: unknown; slug?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }
  const slug = typeof body.slug === "string" ? body.slug.trim().slice(0, 80) : "";
  if (!slug) return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });

  const raw = Array.isArray(body.messages) ? body.messages : [];
  const msgs: In[] = raw
    .slice(-12)
    .map((m: unknown) => {
      const r = m as { role?: string; text?: unknown };
      return {
        role: r.role === "assistant" ? ("assistant" as const) : ("user" as const),
        text: typeof r.text === "string" ? r.text.slice(0, 1000).trim() : "",
      };
    })
    .filter((m) => m.text.length > 0);
  while (msgs.length && msgs[0].role !== "user") msgs.shift();
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") {
    return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: biz } = await supabase.rpc("public_business_assistant", { p_slug: slug });
  if (!biz) {
    return NextResponse.json({ error: "A Fabrisia deste negócio não está ativa." }, { status: 404 });
  }

  const generationConfig: Record<string, unknown> = { temperature: 0.4, maxOutputTokens: 1200 };
  if (MODEL.includes("2.5-flash")) generationConfig.thinkingConfig = { thinkingBudget: 0 };

  let res: Response;
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: buildClientPrompt(biz as BusinessAssistant) }] },
        contents: msgs.map((m) => ({
          role: m.role === "user" ? "user" : "model",
          parts: [{ text: m.text }],
        })),
        generationConfig,
      }),
      signal: AbortSignal.timeout(25000),
    });
  } catch {
    return NextResponse.json({ error: "A Fabrisia demorou para responder." }, { status: 504 });
  }

  if (!res.ok) {
    console.error("[fabrisia-negocio] chat", res.status, (await res.text()).slice(0, 300));
    return NextResponse.json(
      { error: res.status === 429 ? "A Fabrisia está muito requisitada agora. Tente em instantes." : "Erro ao falar com a Fabrisia." },
      { status: res.status === 429 ? 429 : 502 },
    );
  }

  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = plainText(
    (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join(""),
  );
  if (!text) {
    return NextResponse.json({ error: "Não consegui formular uma resposta. Pode reformular a pergunta?" }, { status: 502 });
  }
  return NextResponse.json({ text });
}

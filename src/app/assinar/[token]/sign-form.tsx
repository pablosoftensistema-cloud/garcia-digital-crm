"use client";

import { useEffect, useRef, useState } from "react";
import { isValidCpf, maskCpfInput } from "@/lib/cpf";

const CONSENT_TEXT =
  "Declaro que li o contrato acima e concordo em assiná-lo eletronicamente pelo celular. " +
  "Autorizo o registro do meu nome, CPF, selfie, assinatura desenhada, data, hora e endereço IP " +
  "como evidências desta assinatura eletrônica, com a mesma validade da minha assinatura em papel.";

export function SignForm({ token, expectedName }: { token: string; expectedName: string | null }) {
  const [name, setName] = useState(expectedName ?? "");
  const [cpf, setCpf] = useState("");
  const [selfie, setSelfie] = useState("");
  const [consent, setConsent] = useState(false);
  const [hasInk, setHasInk] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [doneAt, setDoneAt] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.round(rect.width * ratio);
    canvas.height = Math.round(rect.height * ratio);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(ratio, ratio);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, rect.width, rect.height);
    ctx.strokeStyle = "#14202B";
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  }, []);

  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function clearPad() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, rect.width, rect.height);
    setHasInk(false);
  }

  async function onSelfie(file: File | undefined) {
    if (!file) return;
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 800 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("canvas");
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      setSelfie(canvas.toDataURL("image/jpeg", 0.82));
      setError("");
    } catch {
      setError("Não consegui ler essa foto. Tente tirar a selfie de novo.");
    }
  }

  async function submit() {
    setError("");
    if (name.trim().length < 3) return setError("Informe seu nome completo.");
    if (!isValidCpf(cpf)) return setError("CPF inválido. Confira os números digitados.");
    if (!selfie) return setError("Tire uma selfie para confirmar quem está assinando.");
    if (!hasInk) return setError("Desenhe sua assinatura no quadro.");
    if (!consent) return setError("Marque a concordância com a assinatura eletrônica.");

    setPending(true);
    try {
      const res = await fetch(`/api/assinatura/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          document: cpf,
          signature: canvasRef.current?.toDataURL("image/png") ?? "",
          selfie,
          consent: CONSENT_TEXT,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; signed_at?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || "Não foi possível assinar agora. Tente de novo.");
        return;
      }
      setDoneAt(data.signed_at ?? new Date().toISOString());
    } catch {
      setError("Sem conexão no momento. Verifique a internet e tente de novo.");
    } finally {
      setPending(false);
    }
  }

  if (doneAt) {
    const when = new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short",
    }).format(new Date(doneAt));
    return (
      <div className="rounded-2xl bg-white p-6 text-center shadow">
        <p className="text-4xl" aria-hidden>✅</p>
        <h2 className="mt-2 text-lg font-semibold text-slate-900">Assinatura registrada!</h2>
        <p className="mt-1 text-sm text-slate-600">
          Obrigado, {name.trim().split(" ")[0]}. Sua assinatura foi registrada em {when} e já está no sistema da Garcia Digital.
        </p>
      </div>
    );
  }

  const inputClass =
    "w-full rounded-xl border border-slate-300 px-4 py-3 text-base text-slate-900 outline-none focus:border-blue-600";

  return (
    <div className="space-y-5 rounded-2xl bg-white p-5 shadow">
      <div>
        <label htmlFor="signer-name" className="mb-1 block text-sm font-medium text-slate-800">Nome completo</label>
        <input id="signer-name" className={inputClass} value={name} onChange={(e) => setName(e.target.value)}
          autoComplete="name" placeholder="Seu nome completo" />
      </div>

      <div>
        <label htmlFor="signer-cpf" className="mb-1 block text-sm font-medium text-slate-800">CPF</label>
        <input id="signer-cpf" className={inputClass} value={cpf}
          onChange={(e) => setCpf(maskCpfInput(e.target.value))}
          inputMode="numeric" autoComplete="off" placeholder="000.000.000-00" />
      </div>

      <div>
        <span className="mb-1 block text-sm font-medium text-slate-800">Selfie (foto do seu rosto)</span>
        {selfie ? (
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={selfie} alt="Sua selfie" className="h-20 w-20 rounded-xl object-cover" />
            <label className="cursor-pointer text-sm font-medium text-blue-700 underline">
              Tirar outra foto
              <input type="file" accept="image/*" capture="user" className="hidden"
                onChange={(e) => void onSelfie(e.target.files?.[0])} />
            </label>
          </div>
        ) : (
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 px-4 py-5 text-sm font-medium text-slate-700">
            📷 Tirar selfie agora
            <input type="file" accept="image/*" capture="user" className="hidden"
              onChange={(e) => void onSelfie(e.target.files?.[0])} />
          </label>
        )}
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between">
          <span className="text-sm font-medium text-slate-800">Sua assinatura (desenhe com o dedo)</span>
          <button type="button" onClick={clearPad} className="text-sm font-medium text-blue-700 underline">Limpar</button>
        </div>
        <canvas ref={canvasRef}
          className="h-44 w-full touch-none rounded-xl border border-slate-300 bg-white"
          onPointerDown={(e) => {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            drawing.current = true;
            last.current = point(e);
          }}
          onPointerMove={(e) => {
            if (!drawing.current || !last.current) return;
            e.preventDefault();
            const ctx = canvasRef.current?.getContext("2d");
            if (!ctx) return;
            const p = point(e);
            ctx.beginPath();
            ctx.moveTo(last.current.x, last.current.y);
            ctx.lineTo(p.x, p.y);
            ctx.stroke();
            last.current = p;
            setHasInk(true);
          }}
          onPointerUp={() => { drawing.current = false; last.current = null; }}
          onPointerCancel={() => { drawing.current = false; last.current = null; }}
        />
      </div>

      <label className="flex items-start gap-3 text-sm text-slate-700">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)}
          className="mt-1 h-5 w-5 shrink-0" />
        <span>{CONSENT_TEXT}</span>
      </label>

      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <button type="button" onClick={() => void submit()} disabled={pending}
        className="w-full rounded-xl bg-blue-700 px-4 py-4 text-base font-semibold text-white disabled:opacity-60">
        {pending ? "Registrando assinatura..." : "✍️ Assinar contrato"}
      </button>
    </div>
  );
}

import Link from "next/link";
import { CalendarCheck, Clapperboard, Globe, Megaphone, ShoppingBag, Wrench } from "lucide-react";
import { withChannel, type Channel } from "@/lib/channel";

/**
 * Escada de produtos da Garcia Digital, ligando as páginas públicas
 * entre si: do áudio baratinho ao sistema com manutenção mensal.
 * Preços de Vitrine/Agendamento/Manutenção vêm do catálogo quando
 * existem; os demais são os valores sugeridos aprovados para teste,
 * com condições finais combinadas antes de fechar.
 */
export type EscadaPrecos = {
  vitrine: string | null;
  agendamento: string | null;
  manutencao: string | null;
};

export function EscadaSection({
  channel,
  atual,
  precos,
}: {
  channel: Channel | null;
  atual: string;
  precos: EscadaPrecos;
}) {
  const degraus = [
    {
      id: "carro-de-som",
      icon: Megaphone,
      title: "Carro de Som Digital",
      text: "Áudio com voz de locutor para mandar nos grupos de WhatsApp.",
      price: "R$ 19",
      suffix: "por áudio · ou R$ 49/mês",
      href: "/carro-de-som",
    },
    {
      id: "comercial-na-hora",
      icon: Clapperboard,
      title: "Comercial na Hora",
      text: "Vídeo animado de 15 segundos para status e Reels.",
      price: "R$ 29",
      suffix: "sem a marca · o 1º é grátis com a marca",
      href: "/comercial-na-hora",
    },
    {
      id: "site-na-hora",
      icon: Globe,
      title: "Site na Hora",
      text: "O site do seu negócio no ar, com botão para o seu WhatsApp.",
      price: "R$ 197",
      suffix: "pagamento único, sem mensalidade",
      href: "/site-na-hora",
    },
    {
      id: "vitrine",
      icon: ShoppingBag,
      title: "Vitrine Garcia",
      text: "Produtos com carrinho, total na tela e pedido no seu WhatsApp.",
      price: precos.vitrine ?? "R$ 297",
      suffix: "pagamento único, sem mensalidade",
      href: "/demonstracao",
    },
    {
      id: "agendamento",
      icon: CalendarCheck,
      title: "Agendamento / Landing page",
      text: "Página profissional com agendamento online para quem atende com horário.",
      price: precos.agendamento ?? "R$ 400",
      suffix: "página do negócio",
      href: "/apresentacao",
    },
    {
      id: "manutencao",
      icon: Wrench,
      title: "Manutenção mensal",
      text: "Sistema completo com painel, financeiro e a Garcia cuidando de tudo.",
      price: precos.manutencao ?? "R$ 199",
      suffix: "/mês",
      href: "/apresentacao",
    },
  ];

  return (
    <section className="bg-white px-6 py-14">
      <div className="mx-auto max-w-5xl">
        <h2 className="text-center text-2xl font-semibold">Comece pequeno, cresça quando quiser</h2>
        <p className="mx-auto mt-2 max-w-xl text-center text-sm text-ink-soft">
          Do áudio de R$ 19 ao sistema completo: cada degrau resolve uma coisa e você sobe quando o negócio pedir.
        </p>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {degraus.map((d) => (
            <Link
              key={d.id}
              href={withChannel(d.href, channel)}
              className={`flex flex-col rounded-lg border p-5 transition hover:shadow-md ${
                d.id === atual ? "border-2 bg-paper" : "border-line bg-white"
              }`}
              style={d.id === atual ? { borderColor: "#c9a227" } : undefined}
            >
              <span
                className="mb-3 grid size-10 place-items-center rounded-md"
                style={{ backgroundColor: "#0a1e3c", color: "#c9a227" }}
              >
                <d.icon size={20} />
              </span>
              <h3 className="font-semibold">
                {d.title}
                {d.id === atual && <span className="ml-2 text-xs font-bold uppercase" style={{ color: "#c9a227" }}>você está aqui</span>}
              </h3>
              <p className="mt-1 flex-1 text-sm text-ink-soft">{d.text}</p>
              <p className="mt-3 text-lg font-semibold text-accent-dark">
                {d.price} <span className="text-sm font-medium text-ink-soft">{d.suffix}</span>
              </p>
            </Link>
          ))}
        </div>
        <p className="mx-auto mt-6 max-w-2xl text-center text-xs text-ink-mute">
          Valores de entrada sugeridos para começar; condições finais, prazos e o que está incluído em cada degrau são
          combinados com a Garcia Digital antes de fechar, sem surpresa.
        </p>
      </div>
    </section>
  );
}

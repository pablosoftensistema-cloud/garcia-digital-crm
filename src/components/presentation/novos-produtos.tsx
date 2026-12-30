import { Clapperboard, Megaphone, Store, Zap } from "lucide-react";
import { withChannel, type Channel } from "@/lib/channel";
import { formatBRL } from "@/lib/utils";

/**
 * Quatro produtos novos (29/12/2026) na apresentação, a pedido de
 * Pablo: escada de entrada do mais barato ao maior, cada um com
 * descrição curta, preço sugerido e link para testar na hora.
 * Fachada Nova puxa a identidade visual do catálogo quando existir.
 * Condições finais sempre combinadas com a Garcia Digital.
 */
export function NovosProdutos({
  channel,
  identidadePreco,
}: {
  channel: Channel | null;
  identidadePreco: number | null;
}) {
  const produtos = [
    {
      icon: Megaphone,
      nome: "Carro de Som Digital",
      preco: "R$ 19 por áudio",
      detalhe: "ou R$ 49/mês",
      texto:
        "Escreva a promoção e ouça em voz de locutor de carro de som, com efeito de alto-falante. Pronto para mandar nos grupos de WhatsApp.",
      href: "/carro-de-som",
      cta: "Ouvir minha promoção",
    },
    {
      icon: Clapperboard,
      nome: "Comercial na Hora",
      preco: "Primeiro grátis",
      detalhe: "com marca Garcia · sem marca R$ 29",
      texto:
        "Nome do negócio e oferta viram um comercial animado de 15 segundos, em formato de status e Reels, com cara de propaganda.",
      href: "/comercial-na-hora",
      cta: "Ver meu comercial",
    },
    {
      icon: Zap,
      nome: "Site na Hora",
      preco: "R$ 197",
      detalhe: "pagamento único",
      texto:
        "Escreva o nome do negócio, escolha o ramo e veja o site pronto dentro do celular, na mesma hora, antes de pagar.",
      href: "/site-na-hora",
      cta: "Ver meu site",
    },
    {
      icon: Store,
      nome: "Fachada Nova",
      preco: identidadePreco ? `Identidade a partir de ${formatBRL(identidadePreco)}` : "Prévia antes/depois",
      detalhe: "letreiro, cores e marca novos",
      texto:
        "Foto da frente da loja vira antes e depois com letreiro novo, pronto para postar e imaginar a loja de cara nova.",
      href: "/fachada-nova",
      cta: "Ver minha fachada",
    },
  ];

  return (
    <section className="mx-auto max-w-5xl px-6 pb-14">
      <h2 className="mb-2 text-center text-2xl font-semibold">Novidades para começar gastando pouco</h2>
      <p className="mx-auto mb-10 max-w-xl text-center text-ink-soft">
        Quatro jeitos de divulgar o seu negócio ainda hoje, do áudio de carro de som ao site pronto. Teste cada um
        agora, sem compromisso.
      </p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {produtos.map((p) => (
          <div key={p.nome} className="flex flex-col rounded-lg border border-line bg-white p-5">
            <p.icon size={26} className="text-accent-dark" />
            <h3 className="mt-3 font-semibold">{p.nome}</h3>
            <p className="mt-1 text-lg font-bold">{p.preco}</p>
            <p className="text-xs font-medium text-ink-mute">{p.detalhe}</p>
            <p className="mt-2 flex-1 text-sm text-ink-soft">{p.texto}</p>
            <a
              href={withChannel(p.href, channel)}
              className="mt-4 inline-flex h-11 items-center justify-center rounded-xl bg-black px-4 text-sm font-semibold text-white hover:bg-ink"
            >
              {p.cta}
            </a>
          </div>
        ))}
      </div>
      <p className="mx-auto mt-4 max-w-2xl text-center text-xs text-ink-mute">
        Preços de entrada; condições finais, prazos e o que cada um inclui são combinados com a Garcia Digital antes
        de fechar.
      </p>
    </section>
  );
}

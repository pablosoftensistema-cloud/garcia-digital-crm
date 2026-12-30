import { CalendarCheck, Check, LayoutTemplate, ShoppingBag, Wrench, X } from "lucide-react";
import { AskFabrisiaButton } from "@/components/fabrisia/ask-button";
import { withChannel, type Channel } from "@/lib/channel";
import { formatBRL } from "@/lib/utils";

export type CatalogItem = { name: string; price: number; recurring?: boolean; description?: string };

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/**
 * Preço vigente direto do catálogo público (public_products). Nunca fixe
 * valor no código: se o item não estiver no catálogo ativo, devolve null
 * e a tela simplesmente omite o preço.
 */
export function findCatalogItem(
  catalog: CatalogItem[],
  keywords: string[],
  opts: { recurring?: boolean } = {},
): CatalogItem | null {
  const hits = catalog
    .filter((p) => {
      const name = norm(p.name);
      if (p.price <= 0 || !keywords.some((kw) => name.includes(norm(kw)))) return false;
      if (opts.recurring === true) return Boolean(p.recurring) || name.includes("mensal");
      if (opts.recurring === false) return !p.recurring && !name.includes("manutencao") && !name.includes("mensal");
      return true;
    })
    .sort((a, b) => a.price - b.price);
  return hits[0] ?? null;
}

function PriceLine({ item, suffix }: { item: CatalogItem | null; suffix: string }) {
  if (!item) return null;
  return (
    <p className="mt-3 text-lg font-semibold text-accent-dark">
      {formatBRL(item.price)}
      <span className="text-sm font-medium text-ink-soft"> {suffix}</span>
    </p>
  );
}

function Includes({ yes, no }: { yes: string[]; no: string[] }) {
  return (
    <ul className="mt-4 flex-1 space-y-2 text-sm">
      {yes.map((t) => (
        <li key={t} className="flex items-start gap-2">
          <Check size={16} className="mt-0.5 shrink-0 text-accent-dark" /> {t}
        </li>
      ))}
      {no.map((t) => (
        <li key={t} className="flex items-start gap-2 text-ink-soft">
          <X size={16} className="mt-0.5 shrink-0 text-danger" /> {t}
        </li>
      ))}
    </ul>
  );
}

/**
 * Item 2 das 12 ideias: comparativo de degraus — Vitrine Garcia ×
 * Página de Agendamento/Landing + manutenção mensal. Preços sempre do
 * catálogo; item ausente no catálogo = preço omitido, nunca inventado.
 */
export function StepsCompare({ catalog, channel }: { catalog: CatalogItem[]; channel: Channel | null }) {
  const vitrine = findCatalogItem(catalog, ["vitrine"], { recurring: false });
  const agendamento = findCatalogItem(catalog, ["agendamento"], { recurring: false });
  const landing = findCatalogItem(catalog, ["landing"], { recurring: false });
  const manutencao = findCatalogItem(catalog, ["manutenção", "manutencao"], { recurring: true });
  const demoHref = withChannel("/demonstracao", channel);

  const cards = [
    {
      icon: ShoppingBag,
      title: "Vitrine Garcia",
      tag: "1º degrau · pagamento único, sem mensalidade",
      text: "Sua loja no celular do cliente: produtos organizados, carrinho com total e pedido pronto no seu WhatsApp.",
      price: <PriceLine item={vitrine} suffix="· pagamento único" />,
      yes: [
        "Vitrine interativa em padrão celular, com a sua marca",
        "Carrinho com quantidades e total em tempo real",
        "Pedido montado cai no WhatsApp do lojista",
        "Link único para divulgar no Instagram, status e grupos",
      ],
      no: ["Painel de gestão e financeiro", "Agendamento com horários"],
      ask: "Quero saber mais sobre a Vitrine Garcia. Como funciona e quanto custa?",
    },
    {
      icon: CalendarCheck,
      title: "Página de Agendamento / Landing page",
      tag: "2º degrau · página própria do negócio",
      text: "Página profissional para captar clientes e, para quem atende com horário, agendamento online sem depender de você estar livre.",
      price: (
        <>
          <PriceLine item={agendamento} suffix="· página de agendamento" />
          <PriceLine item={landing} suffix="· landing page" />
        </>
      ),
      yes: [
        "Serviços, valores de referência e botão de WhatsApp",
        "Agendamento online com horários (na página de agendamento)",
        "Endereço próprio para Google, Instagram e QR Code",
      ],
      no: ["Carrinho de compras (isso é a Vitrine)", "Financeiro completo do sistema"],
      ask: "Quero uma página de agendamento ou landing page. Como funciona e quanto custa?",
    },
    {
      icon: Wrench,
      title: "Manutenção mensal",
      tag: "Degrau contínuo · sistema e suporte",
      text: "Para quem quer o sistema completo rodando: painel, financeiro, agendamento e a Garcia cuidando das alterações e do suporte.",
      price: <PriceLine item={manutencao} suffix="/mês" />,
      yes: [
        "Sistema com painel de gestão e financeiro",
        "Alterações de preços e produtos feitas pela Garcia",
        "Suporte e acompanhamento contínuos",
      ],
      no: ["Não é obrigatória para a Vitrine", "Não inclui verba de anúncios"],
      ask: "Como funciona a manutenção mensal e o sistema completo? Quanto custa?",
    },
  ];

  return (
    <section className="mx-auto max-w-5xl px-6 pb-14">
      <h2 className="mb-2 text-center text-2xl font-semibold">Comece pelo degrau certo</h2>
      <p className="mx-auto mb-10 max-w-xl text-center text-ink-soft">
        Você não precisa contratar tudo de uma vez: comece pela Vitrine, suba para a página própria e,
        quando o negócio pedir, para o sistema com manutenção mensal.
      </p>
      <div className="grid gap-4 md:grid-cols-3">
        {cards.map(({ icon: Icon, title, tag, text, price, yes, no, ask }) => (
          <div key={title} className="flex flex-col rounded-2xl border border-line bg-white p-6">
            <span className="mb-3 grid size-10 place-items-center rounded-md bg-accent-tint text-accent-dark">
              <Icon size={20} />
            </span>
            <h3 className="font-semibold">{title}</h3>
            <p className="text-xs font-medium uppercase tracking-wide text-ink-mute">{tag}</p>
            <p className="mt-2 text-sm text-ink-soft">{text}</p>
            {price}
            <Includes yes={yes} no={no} />
            <div className="mt-5 flex flex-col gap-2">
              <a
                href={demoHref}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-black px-4 text-sm font-semibold text-white hover:bg-ink"
              >
                <LayoutTemplate size={16} /> Ver a demonstração
              </a>
              <AskFabrisiaButton
                question={ask}
                label="Perguntar à Fabrisia"
                className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-accent px-4 text-sm font-semibold text-accent-dark hover:bg-accent-tint"
              />
            </div>
          </div>
        ))}
      </div>
      <p className="mt-4 text-center text-xs text-ink-mute">
        Valores vigentes do catálogo da Garcia Digital. Condições e fechamento são sempre com a equipe Garcia.
      </p>
    </section>
  );
}

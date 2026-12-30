import { formatBRL } from "@/lib/utils";
import { findCatalogItem, type CatalogItem } from "@/components/presentation/steps-compare";

/**
 * Item 9 das 12 ideias: FAQ de objeções (só PT), exibido após o FAQ
 * traduzido da apresentação. Preços sempre do catálogo público; item
 * ausente no catálogo = valor omitido, nunca fixado no código.
 * Sem depoimento inventado.
 */
export function ObjectionsFaq({ catalog }: { catalog: CatalogItem[] }) {
  const vitrine = findCatalogItem(catalog, ["vitrine"], { recurring: false });
  const agendamento = findCatalogItem(catalog, ["agendamento"], { recurring: false });
  const landing = findCatalogItem(catalog, ["landing"], { recurring: false });
  const manutencao = findCatalogItem(catalog, ["manutenção", "manutencao"], { recurring: true });

  const priceParts = [
    vitrine ? `a Vitrine Garcia sai por ${formatBRL(vitrine.price)} em pagamento único` : null,
    agendamento ? `a página de agendamento, por ${formatBRL(agendamento.price)}` : null,
    landing ? `a landing page, por ${formatBRL(landing.price)}` : null,
    manutencao ? `a manutenção mensal, por ${formatBRL(manutencao.price)}/mês` : null,
  ].filter(Boolean);

  const items: { q: string; a: string }[] = [
    {
      q: "Quanto custa cada degrau?",
      a: priceParts.length
        ? `Pelo catálogo vigente: ${priceParts.join("; ")}. Você começa pelo degrau que faz sentido hoje e sobe quando o negócio pedir. Condições de pagamento e fechamento são combinados direto com a Garcia Digital.`
        : "Os valores vigentes ficam no catálogo da Garcia Digital e a Fabrisia informa na hora, aqui na página. Você começa pelo degrau que faz sentido hoje e sobe quando o negócio pedir.",
    },
    {
      q: "Tem mensalidade?",
      a: "Na Vitrine Garcia, não: é pagamento único, sem mensalidade. A mensalidade só existe no sistema completo com manutenção, para quem quer painel, financeiro, agendamento e suporte contínuo da Garcia.",
    },
    {
      q: "Quem altera preços e produtos depois?",
      a: "Na Vitrine, as alterações são feitas pela Garcia Digital a seu pedido — você manda o que mudou pelo WhatsApp. Quem tem manutenção mensal já tem essas alterações e o suporte incluídos no acompanhamento.",
    },
    {
      q: "Qual é o prazo para ficar pronto?",
      a: "Depende do degrau e do material que você já tem (nome do negócio, logo, produtos ou serviços e preços). A prévia é montada já com o nome do seu negócio para você ver antes de fechar; o prazo final é combinado com a Garcia Digital na proposta, sem promessa genérica aqui na página.",
    },
    {
      q: "O que não entra na Vitrine?",
      a: "A Vitrine é a loja no celular com carrinho e pedido no seu WhatsApp. Ela não inclui painel de gestão, financeiro nem agendamento com horários — isso é o sistema completo, o degrau seguinte, com manutenção mensal.",
    },
    {
      q: "E se eu começar na Vitrine e depois quiser o sistema?",
      a: "Pode subir de degrau quando quiser: a Vitrine continua sendo a sua loja e o sistema entra para organizar agenda, clientes e financeiro. A Garcia Digital combina a condição da subida com você na época, sem você perder o que já foi montado.",
    },
  ];

  return (
    <div className="mt-3 space-y-3">
      {items.map((item) => (
        <details key={item.q} className="group rounded-lg border border-line bg-white px-5 py-4">
          <summary className="cursor-pointer list-none font-semibold marker:hidden">{item.q}</summary>
          <p className="mt-2 text-sm text-ink-soft">{item.a}</p>
        </details>
      ))}
    </div>
  );
}

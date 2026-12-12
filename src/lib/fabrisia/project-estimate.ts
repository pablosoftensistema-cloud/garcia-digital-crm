// Estimativa a partir do catálogo ativo, com base no prompt do projeto aceito.
// Serve como valor estimado do lead e sugestão de itens do orçamento;
// o valor final continua sendo confirmado na proposta da Garcia Digital.

export type EstimateProduct = {
  id?: string;
  name: string;
  description?: string | null;
  price: number | string;
  recurring?: boolean | null;
};

const CATEGORIES: { key: string; terms: string[] }[] = [
  { key: "landing", terms: ["landing page", "landing", "pagina de captura", "página de captura"] },
  { key: "loja", terms: ["loja virtual", "e-commerce", "ecommerce", "loja online", "vender pela internet"] },
  { key: "app", terms: ["aplicativo", "app ", "android", "iphone", "ios"] },
  { key: "identidade", terms: ["identidade visual", "logotipo", "logo", "marca"] },
  { key: "crm", terms: ["garcia crm", "crm", "sistema de gestao", "sistema de gestão"] },
  { key: "manutencao", terms: ["manutencao", "manutenção", "suporte", "hospedagem"] },
  { key: "site", terms: ["site", "website", "institucional"] },
];

function normalize(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function suggestProducts<T extends EstimateProduct>(prompt: string, products: T[]): T[] {
  const text = ` ${normalize(prompt)} `;
  const picked: T[] = [];
  for (const category of CATEGORIES) {
    const wanted = category.terms.some((t) => text.includes(normalize(t)));
    if (!wanted) continue;
    const matches = products
      .filter((p) => {
        const name = normalize(`${p.name} ${p.description ?? ""}`);
        return category.terms.some((t) => name.includes(normalize(t).trim()));
      })
      .sort((a, b) => Number(a.price) - Number(b.price));
    // Landing page já é um site: não soma site genérico junto.
    if (category.key === "site" && picked.some((p) => normalize(p.name).includes("landing"))) continue;
    if (matches[0] && !picked.includes(matches[0])) picked.push(matches[0]);
    if (picked.length >= 4) break;
  }
  return picked;
}

export function estimateFromPrompt(prompt: string, products: EstimateProduct[]): number | null {
  const picked = suggestProducts(prompt, products);
  if (!picked.length) return null;
  const oneTime = picked.filter((p) => !p.recurring).reduce((s, p) => s + Number(p.price || 0), 0);
  const monthly = picked.filter((p) => p.recurring).reduce((s, p) => s + Number(p.price || 0), 0);
  const total = oneTime > 0 ? oneTime : monthly;
  return total > 0 ? total : null;
}

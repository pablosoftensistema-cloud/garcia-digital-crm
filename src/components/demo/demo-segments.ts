// Segmentos aceitos no link da demonstração (?segmento=bolos|beleza|oficina|loja).
// Lista fixa: valor fora dela é ignorado. Sem "use client" para a página
// (servidor) e os componentes (cliente) poderem importar daqui.

export const DEMO_SEGMENTOS = ["bolos", "beleza", "oficina", "loja"] as const;

export type DemoSegmento = (typeof DEMO_SEGMENTOS)[number];

export const DEMO_SEGMENTO_LABELS: Record<DemoSegmento, string> = {
  bolos: "Bolos e doces",
  beleza: "Beleza",
  oficina: "Oficina",
  loja: "Loja / comércio",
};

export function parseDemoSegmento(v?: string | null): DemoSegmento | null {
  return DEMO_SEGMENTOS.includes(v as DemoSegmento) ? (v as DemoSegmento) : null;
}

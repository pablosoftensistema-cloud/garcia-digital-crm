/**
 * Item 11 das 12 ideias: contador de vagas de fundador.
 *
 * DESLIGADO de propósito: enquanto FOUNDER_SPOTS for null, nada é
 * renderizado — nenhum contador falso aparece na apresentação.
 *
 * Como ativar (decisão de Pablo Garcia e da CEO Leticia Sicutti):
 * 1. Definam o número REAL de vagas de fundador e a condição da oferta.
 * 2. Troquem null pelo número de vagas restantes, ex.: const FOUNDER_SPOTS = 5;
 * 3. Ajustem o texto da condição abaixo para a condição combinada.
 * 4. Atualizem o número a cada vaga preenchida e voltem para null
 *    (ou 0) quando as vagas fecharem — o bloco some sozinho.
 */
const FOUNDER_SPOTS: number | null = null;

export function FounderSpots() {
  if (!FOUNDER_SPOTS || FOUNDER_SPOTS <= 0) return null;
  return (
    <section className="mx-auto max-w-5xl px-6 pb-14">
      <div className="rounded-2xl bg-black px-6 py-8 text-center text-white">
        <p className="text-xs font-semibold uppercase tracking-widest text-white/60">Condição de fundador</p>
        <h2 className="mx-auto mt-2 max-w-xl text-2xl font-semibold">
          Restam {FOUNDER_SPOTS} {FOUNDER_SPOTS === 1 ? "vaga" : "vagas"} de fundador
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-sm text-white/70">
          Condição especial para os primeiros clientes, em troca de depoimento, avaliação e indicação.
          Fale com a Garcia Digital para confirmar se ainda há vaga.
        </p>
      </div>
    </section>
  );
}

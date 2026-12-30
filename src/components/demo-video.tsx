/**
 * Item 12: vídeo curto de tela (30s), sem personagem e sem voz clonada.
 * Arquivo gerado a partir de telas de exemplo da demonstração
 * (servido por /api/demo-video) — MP4 também entregue a Pablo para status/grupo.
 */
export function DemoVideo({ className = "" }: { className?: string }) {
  return (
    <figure className={className}>
      <video
        controls
        playsInline
        preload="metadata"
        poster="/api/demo-video?poster=1"
        className="mx-auto aspect-[9/16] w-full max-w-[320px] rounded-2xl border border-line bg-black shadow-sm"
        aria-label="Vídeo de 30 segundos mostrando a vitrine, o pedido no WhatsApp e o agendamento da Garcia Digital"
      >
        <source src="/api/demo-video" type="video/mp4" />
        Seu navegador não reproduz vídeo. Toque nas abas da demonstração para testar ao vivo.
      </video>
      <figcaption className="mt-2 text-center text-xs text-ink-mute">
        30 segundos: vitrine, pedido no WhatsApp e agendamento funcionando no celular.
      </figcaption>
    </figure>
  );
}

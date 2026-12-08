import { TicketForm } from "@/modules/tickets/ticket-form";

export default function PortalNewTicketPage() {
  return (
    <div>
      <h1 className="mb-6 text-2xl font-semibold">Novo chamado</h1>
      <TicketForm portal />
    </div>
  );
}

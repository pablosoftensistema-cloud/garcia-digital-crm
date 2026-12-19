import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { getOrigin } from "@/lib/origin";
import { ClientProductsManagement } from "@/modules/client-products/management";

// Lote 6 — o cliente gerencia os produtos do próprio negócio no portal
// (cardápio, catálogo, ordem de serviço, ficha, estoque, fidelidade,
// enquetes e presentes). Endereço, produtos ativos e mensalidade da
// Fabrisia são configurados pela Garcia Digital.
export default async function PortalProductsPage() {
  const profile = await requireProfile();
  if (profile.role !== "client" || !profile.client_id) redirect("/portal");
  const origin = await getOrigin();
  return (
    <div className="pb-24 sm:pb-0">
      <ClientProductsManagement
        clients={[]} selected={profile.client_id} isStaff={false}
        origin={origin} basePath="/portal/produtos"
      />
    </div>
  );
}

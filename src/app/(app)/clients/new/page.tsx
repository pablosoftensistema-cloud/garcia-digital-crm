import { requireProfile } from "@/lib/auth";
import { ClientForm } from "@/modules/clients/client-form";

export default async function NewClientPage() {
  await requireProfile();
  return (
    <div className="max-w-3xl">
      <h1 className="mb-6 text-2xl font-semibold">Novo cliente</h1>
      <ClientForm />
    </div>
  );
}

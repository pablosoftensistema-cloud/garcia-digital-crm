"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireStaff } from "@/lib/auth";

const ROLES = ["cliente", "proprietario", "ceo"] as const;
export type SignerRole = (typeof ROLES)[number];

/** Gera link público de assinatura (uso único, válido por 7 dias). */
export async function createSignatureLink(contractId: string, role: string): Promise<void> {
  const profile = await requireStaff();
  if (!ROLES.includes(role as SignerRole)) return;

  const supabase = await createClient();

  let signerName: string | null = null;
  if (role === "cliente") {
    const { data: contract } = await supabase
      .from("contracts")
      .select("clients(name)")
      .eq("id", contractId)
      .single();
    signerName = (contract?.clients as unknown as { name: string } | null)?.name ?? null;
  } else {
    const { data: company } = await supabase
      .from("company_settings")
      .select("representative_name, representative2_name")
      .eq("id", true)
      .single();
    signerName =
      role === "proprietario"
        ? (company?.representative_name ?? null)
        : (company?.representative2_name ?? null);
  }

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  await supabase.from("signature_links").insert({
    contract_id: contractId,
    token,
    signer_role: role,
    signer_name: signerName,
    expires_at: expiresAt,
    created_by: profile.id,
  });

  revalidatePath(`/contracts/${contractId}`);
}

/** Apaga um link de assinatura ainda não usado. */
export async function deleteSignatureLink(contractId: string, linkId: string): Promise<void> {
  await requireStaff();
  const supabase = await createClient();
  await supabase.from("signature_links").delete().eq("id", linkId).is("used_at", null);
  revalidatePath(`/contracts/${contractId}`);
}

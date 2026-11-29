"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PrintButton({ label = "Imprimir / salvar em PDF" }: { label?: string }) {
  return <Button onClick={() => window.print()}><Printer size={15} /> {label}</Button>;
}

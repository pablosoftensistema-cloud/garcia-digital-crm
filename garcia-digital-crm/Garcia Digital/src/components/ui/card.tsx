import * as React from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-lg border border-line bg-white", className)} {...props} />;
}

export function Badge({ tone = "neutral", children }: {
  tone?: "neutral" | "accent" | "warn" | "danger"; children: React.ReactNode;
}) {
  const tones = {
    neutral: "bg-paper text-ink-soft",
    accent: "bg-accent-tint text-accent-dark",
    warn: "bg-warn-tint text-warn",
    danger: "bg-danger-tint text-danger",
  };
  return <span className={cn("inline-flex rounded px-2 py-0.5 text-xs font-medium", tones[tone])}>{children}</span>;
}

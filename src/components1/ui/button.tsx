import * as React from "react";
import { cn } from "@/lib/utils";

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "outline" | "ghost" | "danger";
};

const variants = {
  primary: "bg-accent text-white hover:bg-accent-dark",
  outline: "border border-line bg-white text-ink hover:bg-paper",
  ghost: "text-ink-soft hover:bg-paper",
  danger: "bg-danger text-white hover:opacity-90",
};

export function Button({ className, variant = "primary", ...props }: Props) {
  return (
    <button
      className={cn(
        "inline-flex h-11 items-center md:h-9 justify-center gap-2 rounded-md px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}

export const linkButtonClass = (variant: keyof typeof variants = "primary") =>
  cn(
    "inline-flex h-11 items-center md:h-9 justify-center gap-2 rounded-md px-4 text-sm font-medium transition-colors",
    variants[variant],
  );

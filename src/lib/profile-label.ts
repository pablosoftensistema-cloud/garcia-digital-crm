export const cargoLabel = (p: { job_title?: string | null; role: string }) =>
  `${p.job_title?.trim() || (p.role === "admin" ? "Administrador" : "Funcionário")} da Garcia Digital`;

export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "?";

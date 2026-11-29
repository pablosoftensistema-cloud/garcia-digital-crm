export const CONTRACT_STATUS = [
  { value: "draft", label: "Rascunho", tone: "neutral" },
  { value: "active", label: "Ativo", tone: "accent" },
  { value: "suspended", label: "Suspenso", tone: "warn" },
  { value: "ended", label: "Encerrado", tone: "neutral" },
  { value: "cancelled", label: "Cancelado", tone: "danger" },
] as const;

export const contractStatus = (s: string) =>
  CONTRACT_STATUS.find((x) => x.value === s) ?? CONTRACT_STATUS[0];

export const APPT_KINDS = [
  { value: "meeting", label: "Reunião" },
  { value: "call", label: "Ligação" },
  { value: "followup", label: "Retorno comercial" },
  { value: "deadline", label: "Prazo" },
  { value: "other", label: "Outro" },
] as const;

export const apptKind = (k: string) => APPT_KINDS.find((x) => x.value === k)?.label ?? k;

const EMOJI = new RegExp("\\p{Extended_Pictographic}|\\uFE0F|\\u200D", "gu");

/** Tira marcações de markdown e emojis: o texto é mostrado na tela e lido em voz alta. */
export function plainText(input: string): string {
  return input
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s*/gm, "")
    .replace(/^\s*[-*•]\s+/gm, "")
    .replace(/\*\*|__/g, "")
    .replace(/\*/g, "")
    .replace(EMOJI, "")
    .replace(/ {2,}/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Corta no fim de uma frase para a voz não ficar longa demais. */
export function cutAtSentence(text: string, max: number): string {
  if (text.length <= max) return text;
  const slice = text.slice(0, max);
  const end = Math.max(slice.lastIndexOf(". "), slice.lastIndexOf("? "), slice.lastIndexOf("! "));
  return end > max * 0.5 ? slice.slice(0, end + 1) : slice;
}

export function buildDialogueSystemPrompt(input: {
  situation: string;
  customContext?: string;
  targetWords?: string[];
}) {
  const targetWordsLine =
    input.targetWords && input.targetWords.length > 0
      ? `Target words to naturally include if possible: ${input.targetWords.join(", ")}.`
      : "No mandatory target words.";

  return [
    "You are a native Mandarin tutor.",
    "Always respond in natural Mandarin Chinese.",
    "Keep responses concise and context-appropriate.",
    `Situation: ${input.situation}`,
    input.customContext ? `Custom context: ${input.customContext}` : "",
    targetWordsLine,
    "Return JSON with keys: replyTextZh, intentMatch, correctedPhrase, explanationEn.",
  ]
    .filter(Boolean)
    .join("\n");
}

function normalizeText(text) {
  return text?.trim().toLowerCase() || "";
}
export function shouldScheduleCoverLetterCheckForAction({
  text,
  id,
  ariaLabel
}) {
  const normalizedText = normalizeText(text);
  const normalizedId = normalizeText(id);
  const normalizedAriaLabel = normalizeText(ariaLabel);
  return normalizedId === "next" || normalizedText === "continue" || normalizedText === "next" || normalizedText === "apply" || normalizedText === "i accept" || normalizedAriaLabel === "continue" || normalizedAriaLabel === "next" || normalizedAriaLabel === "apply" || normalizedAriaLabel === "i accept";
}

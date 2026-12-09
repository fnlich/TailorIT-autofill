export function normalizeChoiceText(value) {
  return typeof value !== "string" && typeof value !== "number" ? "" : String(value).normalize("NFKC").replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, " ").trim().toLowerCase();
}
export function isExactChoiceMatch(candidate, target) {
  const normalizedTarget = normalizeChoiceText(target);
  return !!normalizedTarget && normalizeChoiceText(candidate) === normalizedTarget;
}
export function findExactChoice(choices, target, getText, getFallbackText?) {
  if (!normalizeChoiceText(target)) return;
  const matches = choices.filter(choice => isExactChoiceMatch(getText(choice), target));
  if (matches.length) return matches.length === 1 ? matches[0] : undefined;
  if (!getFallbackText) return;
  const fallbackMatches = choices.filter(choice => isExactChoiceMatch(getFallbackText(choice), target));
  return fallbackMatches.length === 1 ? fallbackMatches[0] : undefined;
}

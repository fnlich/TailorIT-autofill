export function resolveAshbyNativeSelectOptionValue(answer, options) {
  const normalizedAnswer = normalizeOptionText(answer);
  if (!normalizedAnswer) return null;
  const enabledOptions = options.filter(option => !option.disabled && !option.hidden);
  const matchingOptions = enabledOptions.filter(option => normalizeOptionText(option.value) === normalizedAnswer || normalizeOptionText(option.text) === normalizedAnswer);
  return matchingOptions.length === 1 ? matchingOptions[0].value : null;
}
function normalizeOptionText(text) {
  return String(text ?? "").normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
}

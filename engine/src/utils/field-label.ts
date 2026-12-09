function normalizeLabelText(label) {
  return String(label ?? "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").replace(/\s*\/\s*/g, " / ").replace(/\s*\*\s*/g, "").trim().toLowerCase();
}
export function normalizeFieldLabel(label, options: Record<string, any> = {}) {
  const normalizedLabel = normalizeLabelText(label);
  return options.loose ? normalizedLabel.replace(/[^a-z0-9\s]/g, "").replace(/\s+/g, " ").trim() : normalizedLabel;
}
export function buildNormalizedFieldLabelSet(labels = [], options = {}) {
  return new Set(labels.map(label => normalizeFieldLabel(label, options)));
}
export function formatFieldLabelForDisplay(label) {
  return String(label ?? "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").replace(/(?:\s*\*)+\s*$/g, "").trim();
}
export function isSameFieldLabel(firstLabel, secondLabel, options = {}) {
  const normalizedFirst = normalizeFieldLabel(firstLabel, options);
  const normalizedSecond = normalizeFieldLabel(secondLabel, options);
  return !!normalizedFirst && normalizedFirst === normalizedSecond;
}
export function removeFieldLabelSpecialCharacters(label) {
  return normalizeFieldLabel(label, {
    loose: true
  }).replace(/\s/g, "");
}

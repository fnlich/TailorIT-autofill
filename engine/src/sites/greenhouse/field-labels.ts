import { fieldCanonicalRules } from "./rules-contract";
function cleanLabel(label) {
  return String(label ?? "").replace(/[*\uff0a]/g, "").trim().replace(/\s+/g, " "); // \uff0a = full-width *
}
function normalizeLabelKey(label) {
  return cleanLabel(label).toLowerCase();
}
export function normalizeGreenhouseFieldLabel({
  rawLabel,
  inputId,
  inputAriaLabel
}) {
  const cleanedLabel = cleanLabel(rawLabel);
  const normalizedInputId = String(inputId ?? "").trim().toLowerCase();
  const ariaLabelKey = normalizeLabelKey(inputAriaLabel);
  const labelKey = normalizeLabelKey(cleanedLabel);
  for (const canonicalRule of fieldCanonicalRules()) {
    const isIdMatch = canonicalRule.idRegExp?.test(normalizedInputId) ?? false;
    if (isIdMatch || canonicalRule.aliases.includes(labelKey) || canonicalRule.aliases.includes(ariaLabelKey)) return canonicalRule.canonical;
  }
  return cleanedLabel;
}

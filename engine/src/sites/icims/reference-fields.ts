import { ICIMS_REFERENCE_DESCRIPTION } from "../../constants/sites/icims";
export { ICIMS_REFERENCE_DESCRIPTION };
export function isIcimsReferencePersonalLabel(label) {
  const normalizedLabel = label.replace(/[\u2019\u2018]/g, "'").replace(/\s+/g, " ").trim();
  return !!/^References \(\d+\) - /i.test(normalizedLabel) || /^(?:(?:professional|personal)\s+)?(?:reference|recommender)(?:'s)?\s+(?:(?:first|middle|last|full)\s+name|name|e-?mail(?:\s+address)?|(?:phone|telephone|mobile)(?:\s+number)?|company(?:\s+name)?|employer|job\s+title|title|relationship)\s*[:*]?$/i.test(normalizedLabel);
}
export function scopeIcimsReferenceLabel(label, element) {
  const fieldset = element.closest("fieldset.iCIMS_CollectionGroup");
  if (!fieldset || !/^references\b/i.test(fieldset.querySelector("legend")?.textContent?.trim() || "")) return label;
  const referenceFieldsets = Array.from(element.ownerDocument.querySelectorAll("fieldset.iCIMS_CollectionGroup")).filter(group => /^references\b/i.test(group.querySelector("legend")?.textContent?.trim() || ""));
  return `References (${referenceFieldsets.indexOf(fieldset) + 1}) - ${label}`;
}

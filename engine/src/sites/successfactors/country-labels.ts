import { isAddressCountryLabel } from "../us-state-candidates";
const normalizeLabel = label => label.replace(/[*:]/g, "").replace(/\s+/g, " ").trim();
export function isSuccessFactorsAddressCountryLabel(label) {
  const normalizedLabel = normalizeLabel(label);
  return isAddressCountryLabel(normalizedLabel) || /^(?:present|current|permanent|home|mailing|residential)\s+(?:address\s+)?country(?:\s*\/\s*(?:region|territory))?(?:\s+of\s+residence)?$/i.test(normalizedLabel);
}
export function isSuccessFactorsCountryCatalogLabel(label) {
  const normalizedLabel = normalizeLabel(label);
  return isSuccessFactorsAddressCountryLabel(normalizedLabel) || /^(?:(?:company|employer|school|education|institution|work|business)\s+)?(?:address\s+)?country(?:\s+code)?$/i.test(normalizedLabel);
}
export function getSuccessFactorsAddressRole(label) {
  const role = normalizeLabel(label).match(/^(present|current|permanent|home|mailing|residential)\b/i)?.[1]?.toLowerCase();
  return role === "current" ? "present" : role || null;
}

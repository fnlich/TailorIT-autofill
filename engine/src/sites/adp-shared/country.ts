import { COUNTRY_ALIAS_GROUPS } from "../../constants/sites/adp-shared";
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase();
}
function findCountryAliasGroup(normalizedCountry) {
  return COUNTRY_ALIAS_GROUPS.find(aliasGroup => aliasGroup.some(alias => alias === normalizedCountry)) ?? null;
}
export function isAdpCountryOptionMatch(country, optionText, optionValue?) {
  const normalizedCountry = normalizeText(country);
  if (!normalizedCountry) return false;
  const aliases = findCountryAliasGroup(normalizedCountry) ?? [normalizedCountry];
  const normalizedOptionText = normalizeText(optionText);
  const normalizedOptionValue = normalizeText(optionValue);
  return [normalizedOptionText, normalizedOptionValue].some(candidate => candidate.length > 0 && aliases.includes(candidate));
}

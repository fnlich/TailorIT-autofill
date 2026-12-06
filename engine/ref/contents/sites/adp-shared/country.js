var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isAdpCountryOptionMatch", () => isAdpCountryOptionMatch);
let COUNTRY_ALIAS_GROUPS = [
  ["us", "usa", "united states", "united states of america"],
  ["ca", "canada"],
  ["uk", "gb", "great britain", "united kingdom"]
];
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase()
}
function findCountryAliasGroup(normalizedCountry) {
  return COUNTRY_ALIAS_GROUPS.find(aliasGroup => aliasGroup.some(alias => alias === normalizedCountry)) ?? null
}
function isAdpCountryOptionMatch(country, optionText, optionValue) {
  let normalizedCountry = normalizeText(country);
  if (!normalizedCountry) return false;
  let aliases = findCountryAliasGroup(normalizedCountry) ?? [normalizedCountry],
    normalizedOptionText = normalizeText(optionText),
    normalizedOptionValue = normalizeText(optionValue);
  return [normalizedOptionText, normalizedOptionValue].some(candidate => candidate.length > 0 && aliases.includes(candidate))
}

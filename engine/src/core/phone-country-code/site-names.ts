import { SITE_COUNTRY_ALIASES } from "../../constants/core";
export const SITE_COUNTRY_NAME_ENTRIES = SITE_COUNTRY_ALIASES.map(entry => ({
  name: entry.alias,
  iso2: entry.iso2
}));
const SITE_ALIAS_TO_ISO2 = new Map(SITE_COUNTRY_ALIASES.map(entry => [entry.alias, entry.iso2]));
export function getIso2ForSiteCountryName(countryName) {
  return SITE_ALIAS_TO_ISO2.get(String(countryName ?? "").trim()) || "";
}

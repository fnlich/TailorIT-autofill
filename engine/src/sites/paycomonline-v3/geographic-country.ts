import { COUNTRY_FIELD_SELECTOR } from "../../constants/sites/paycomonline-v3";
export function isPaycomMainGeographicCountryButton(button) {
  return !!button.getAttribute("aria-label")?.includes("Country combo box") && !!button.closest(COUNTRY_FIELD_SELECTOR);
}
function normalizeCountryText(value) {
  return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\([^)]*\)/g, " ").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}
function canonicalizeCountry(value) {
  const compactValue = normalizeCountryText(value).replace(/\s+/g, "");
  return ["us", "usa", "unitedstates", "unitedstatesofamerica"].includes(compactValue) ? "us" : ["ca", "canada"].includes(compactValue) ? "ca" : ["gb", "uk", "greatbritain", "unitedkingdom"].includes(compactValue) ? "gb" : compactValue;
}
export function formatPaycomGeographicCountrySearch(country) {
  const countryCode = canonicalizeCountry(country);
  return countryCode === "us" ? "United States" : countryCode === "ca" ? "Canada" : countryCode === "gb" ? "United Kingdom" : String(country ?? "").trim();
}
export function findPaycomGeographicCountryOption(options, country) {
  const countryCode = canonicalizeCountry(country);
  if (!countryCode) return null;
  const matchingOptions = options.filter(option => canonicalizeCountry(option.textContent) === countryCode);
  return matchingOptions.length === 1 ? matchingOptions[0] : null;
}
export function isPaycomGeographicCountrySelectionMatch(button, country) {
  const countryCode = canonicalizeCountry(country);
  if (!countryCode) return false;
  const ariaLabel = button.getAttribute("aria-label") || "";
  const selectedLabel = ariaLabel.replace(/^Country combo box\s*,?\s*/i, "").replace(/\s+selected\.?\s*$/i, "");
  return [button.textContent || "", selectedLabel].some(text => canonicalizeCountry(text) === countryCode);
}
export const formatPaycomGeographicCountrySearchForTests = formatPaycomGeographicCountrySearch;
export const findPaycomGeographicCountryOptionForTests = findPaycomGeographicCountryOption;
export const isPaycomGeographicCountrySelectionMatchForTests = isPaycomGeographicCountrySelectionMatch;
export const isPaycomMainGeographicCountryButtonForTests = isPaycomMainGeographicCountryButton;

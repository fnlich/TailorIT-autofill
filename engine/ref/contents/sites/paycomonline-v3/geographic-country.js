var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isPaycomMainGeographicCountryButton",
    () => isPaycomMainGeographicCountryButton
  ),
  parcelHelpers.export(
    exports,
    "formatPaycomGeographicCountrySearch",
    () => formatPaycomGeographicCountrySearch
  ),
  parcelHelpers.export(
    exports,
    "findPaycomGeographicCountryOption",
    () => findPaycomGeographicCountryOption
  ),
  parcelHelpers.export(
    exports,
    "isPaycomGeographicCountrySelectionMatch",
    () => isPaycomGeographicCountrySelectionMatch
  ),
  parcelHelpers.export(
    exports,
    "formatPaycomGeographicCountrySearchForTests",
    () => formatPaycomGeographicCountrySearchForTests
  ),
  parcelHelpers.export(
    exports,
    "findPaycomGeographicCountryOptionForTests",
    () => findPaycomGeographicCountryOptionForTests
  ),
  parcelHelpers.export(
    exports,
    "isPaycomGeographicCountrySelectionMatchForTests",
    () => isPaycomGeographicCountrySelectionMatchForTests
  ),
  parcelHelpers.export(
    exports,
    "isPaycomMainGeographicCountryButtonForTests",
    () => isPaycomMainGeographicCountryButtonForTests
  );
let COUNTRY_FIELD_SELECTOR = '[data-testid="personal-information-country-field-CountryList"]';
function isPaycomMainGeographicCountryButton(button) {
  return !!button.getAttribute("aria-label")?.includes("Country combo box") && !!button.closest(COUNTRY_FIELD_SELECTOR)
}
function normalizeCountryText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(
      /\([^)]*\)/g,
      " "
    )
    .toLowerCase()
    .replace(
      /[^a-z0-9]+/g,
      " "
    )
    .trim()
    .replace(
      /\s+/g,
      " "
    )
}
function canonicalizeCountry(value) {
  let compactValue = normalizeCountryText(value).replace(/\s+/g, "");
  return ["us", "usa", "unitedstates", "unitedstatesofamerica"].includes(compactValue)
    ? "us"
    : ["ca", "canada"].includes(compactValue)
      ? "ca"
      : ["gb", "uk", "greatbritain", "unitedkingdom"].includes(compactValue) ? "gb" : compactValue
}
function formatPaycomGeographicCountrySearch(country) {
  let countryCode = canonicalizeCountry(country);
  return "us" === countryCode
    ? "United States"
    : "ca" === countryCode ? "Canada" : "gb" === countryCode ? "United Kingdom" : String(country ?? "").trim()
}
function findPaycomGeographicCountryOption(options, country) {
  let countryCode = canonicalizeCountry(country);
  if (!countryCode) return null;
  let matchingOptions = options.filter(option => canonicalizeCountry(option.textContent) === countryCode);
  return 1 === matchingOptions.length ? matchingOptions[0] : null
}
function isPaycomGeographicCountrySelectionMatch(button, country) {
  let countryCode = canonicalizeCountry(country);
  if (!countryCode) return false;
  let ariaLabel = button.getAttribute("aria-label") || "",
    selectedLabel = ariaLabel.replace(/^Country combo box\s*,?\s*/i, "").replace(/\s+selected\.?\s*$/i, "");
  return [button.textContent || "", selectedLabel].some(text => canonicalizeCountry(text) === countryCode)
}
let formatPaycomGeographicCountrySearchForTests = formatPaycomGeographicCountrySearch,
  findPaycomGeographicCountryOptionForTests = findPaycomGeographicCountryOption,
  isPaycomGeographicCountrySelectionMatchForTests = isPaycomGeographicCountrySelectionMatch,
  isPaycomMainGeographicCountryButtonForTests = isPaycomMainGeographicCountryButton

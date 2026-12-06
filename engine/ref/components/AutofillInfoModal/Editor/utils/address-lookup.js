var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "normalizeCountryInput", () => normalizeCountryInput);
var _country = require("~constants/country");
let COUNTRY_ALIASES = {
    us: "United States",
    usa: "United States",
    "united states of america": "United States",
    ca: "Canada",
    gb: "United Kingdom",
    uk: "United Kingdom",
    "great britain": "United Kingdom",
    turkey: "Turkiye",
    turkiye: "Turkiye",
    in: "India"
  },
  stripDiacritics = text => text.normalize("NFD").replace(/[\u0300-\u036f]/g, ""),
  normalizeCountryInput = countryInput => {
    let trimmedInput = (countryInput ?? "").trim();
    if (!trimmedInput) return "";
    let normalizedInput = stripDiacritics(trimmedInput).toLowerCase(),
      aliasedCountry = COUNTRY_ALIASES[normalizedInput],
      lookupKey = aliasedCountry ? aliasedCountry.toLowerCase() : normalizedInput,
      matchedOption = (0, _country.COUNTRY_OPTIONS).find(option => {
        let optionValue = stripDiacritics(option.value).toLowerCase(),
          optionLabel = stripDiacritics(option.label).toLowerCase();
        return optionValue === lookupKey || optionLabel === lookupKey
      });
    return matchedOption?.value ?? ""
  }

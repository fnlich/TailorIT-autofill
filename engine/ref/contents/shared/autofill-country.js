var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "DEFAULT_AUTOFILL_COUNTRY", () => DEFAULT_AUTOFILL_COUNTRY),
  parcelHelpers.export(exports, "resolveAutofillCountry", () => resolveAutofillCountry),
  parcelHelpers.export(exports, "hasExplicitAutofillCountry", () => hasExplicitAutofillCountry);
let DEFAULT_AUTOFILL_COUNTRY = "United States";
function resolveAutofillCountry(country, fallbackCountry = DEFAULT_AUTOFILL_COUNTRY) {
  if ("string" == typeof country) {
    let trimmedCountry = country.trim();
    if (trimmedCountry) return trimmedCountry
  }
  return fallbackCountry
}
function hasExplicitAutofillCountry(country) {
  return "string" == typeof country && !!country.trim()
}

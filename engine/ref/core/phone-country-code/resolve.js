var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "resolvePhoneCountryIso2", () => resolvePhoneCountryIso2);
var _data = require("./data"), _parse = require("./parse");
function findCountryByName(countries, normalizedName) {
  if (normalizedName) return countries.find(country => (0, _parse.normalizePhoneCountryText)(country.name) === normalizedName)
}
function resolvePhoneCountryIso2({
  answer: answer,
  addressCountryIso2: addressCountryIso2,
  allowPriorityFallback: allowPriorityFallback = false,
  countries: countries = _data.COUNTRY_RECORDS
}) {
  let dialCode = (0, _parse.getDialCodeDigits)(answer),
    countryName = (0, _parse.normalizePhoneCountryText)((0, _parse.extractPhoneCountryName)(answer))
      || (dialCode ? "" : (0, _parse.normalizePhoneCountryText)(answer)),
    nameMatch = findCountryByName(countries, countryName);
  if (nameMatch) return dialCode && nameMatch.dialCode !== dialCode ? "" : nameMatch.iso2;
  let addressCountry = addressCountryIso2 ? countries.find(country => country.iso2 === addressCountryIso2.trim().toLowerCase()) : undefined;
  if (addressCountry && (!dialCode || addressCountry.dialCode === dialCode)) return addressCountry.iso2;
  if (!allowPriorityFallback || !dialCode) return "";
  let dialCodeCountries = countries === _data.COUNTRY_RECORDS
    ? (0, _data.getCountriesByDialCode)(dialCode)
    : countries
      .filter(country => country.dialCode === dialCode)
      .slice()
      .sort((countryA, countryB) => (countryA.priority ?? Number.MAX_SAFE_INTEGER) - (countryB.priority ?? Number.MAX_SAFE_INTEGER)
        || countryA.iso2.localeCompare(countryB.iso2));
  return dialCodeCountries[0]?.iso2 ?? ""
}

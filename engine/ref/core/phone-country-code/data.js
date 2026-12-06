var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "COUNTRY_RECORDS", () => COUNTRY_RECORDS),
  parcelHelpers.export(exports, "getCountryByIso2", () => getCountryByIso2),
  parcelHelpers.export(exports, "getCountriesByDialCode", () => getCountriesByDialCode),
  parcelHelpers.export(exports, "SHARED_DIAL_CODES", () => SHARED_DIAL_CODES),
  parcelHelpers.export(exports, "isSharedDialCode", () => isSharedDialCode),
  parcelHelpers.export(
    exports,
    "getPrimaryCountryByDialCode",
    () => getPrimaryCountryByDialCode
  );
var _data = require("intl-tel-input/data"),
  _dataDefault = parcelHelpers.interopDefault(_data),
  _en = require("intl-tel-input/i18n/en");
let countryTranslations = _en.countryTranslations,
  COUNTRY_RECORDS = (0, _dataDefault.default).map(country => ({
      iso2: country.iso2,
      dialCode: country.dialCode,
      name: countryTranslations[country.iso2] || country.name || "",
      priority: country.priority ?? Number.MAX_SAFE_INTEGER
    }))
    .filter(record => !!record.iso2 && !!record.dialCode && !!record.name),
  countryByIso2 = new Map,
  countriesByDialCode = new Map;
for (let record of COUNTRY_RECORDS) {
  countryByIso2.set(record.iso2, record);
  let dialCodeCountries = countriesByDialCode.get(record.dialCode);
  dialCodeCountries ? dialCodeCountries.push(record) : countriesByDialCode.set(record.dialCode, [record])
}
for (let countries of countriesByDialCode.values())
  countries.sort((countryA, countryB) => countryA.priority - countryB.priority || countryA.iso2.localeCompare(countryB.iso2));
function getCountryByIso2(iso2) {
  return countryByIso2.get(String(iso2 ?? "").trim().toLowerCase())
}
function getCountriesByDialCode(dialCode) {
  return countriesByDialCode.get(String(dialCode ?? "").replace(/\D/g, "")) || []
}
let SHARED_DIAL_CODES = new Set(Array
  .from(countriesByDialCode.entries())
  .filter(([, countries]) => countries.length > 1)
  .map(([dialCode]) => dialCode));
function isSharedDialCode(dialCode) {
  return SHARED_DIAL_CODES.has(String(dialCode ?? "").replace(/\D/g, ""))
}
function getPrimaryCountryByDialCode(dialCode) {
  return getCountriesByDialCode(dialCode)[0]
}

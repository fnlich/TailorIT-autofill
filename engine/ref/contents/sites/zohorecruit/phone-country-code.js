var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "normalizePhoneCountry", () => normalizePhoneCountry),
  parcelHelpers.export(exports, "findZohoPhoneCountryOption", () => findZohoPhoneCountryOption),
  parcelHelpers.export(exports, "extractDialCode", () => extractDialCode),
  parcelHelpers.export(exports, "formatZohoPhoneNumber", () => formatZohoPhoneNumber);
var _phoneCountryCode = require("~core/phone-country-code");
function normalizePhoneCountry(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[()]/g, " ")
    .replace(/\s*\+\s*(\d+)/g, "+$1")
    .replace(
      /\s+/g,
      " "
    )
    .trim()
}
function findZohoPhoneCountryOption(options, country, addressCountry) {
  if (!normalizePhoneCountry(country)) return null;
  let matchedOption = (0, _phoneCountryCode.findPhoneCountryOption)(
    country,
    options.map(option => (0, _phoneCountryCode.parsePhoneCountryOptionLabel)(option.textContent || "", option)),
    { addressCountry: addressCountry || "", allowPrimaryDialFallback: true }
  );
  return matchedOption?.element ?? null
}
function extractDialCode(text) {
  return String(text ?? "").match(/\+(\d+)/)?.[1] || ""
}
function formatZohoPhoneNumber(phoneNumber, dialCode) {
  let nationalValue = (0, _phoneCountryCode.toNationalPhoneValue)(phoneNumber, dialCode ? `+${dialCode}` : "");
  return nationalValue.replace(/\D/g, "") || String(phoneNumber ?? "").replace(/\D/g, "")
}

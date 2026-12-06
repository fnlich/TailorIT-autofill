var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "normalizePhoneCountryCodeSource",
    () => normalizePhoneCountryCodeSource
  ),
  parcelHelpers.export(exports, "normalizeCountryText", () => normalizeCountryText),
  parcelHelpers.export(exports, "getPhoneCountryName", () => getPhoneCountryName),
  parcelHelpers.export(exports, "getPhoneCountryDialCode", () => getPhoneCountryDialCode),
  parcelHelpers.export(
    exports,
    "findRecruiterflowPhoneCountryOption",
    () => findRecruiterflowPhoneCountryOption
  );
var _phoneCountryCode = require("~constants/phone-country-code"),
  _phoneCountryCode2 = require("~core/phone-country-code");
function normalizePhoneCountryCodeSource(source) {
  let sourceText = (0, _phoneCountryCode2.resolvePhoneAnswerText)(source);
  if (!sourceText) return null;
  let countryName = sourceText.replace(/\(?\s*\+\d{1,4}\s*\)?/g, "").replace(/\s+/g, " ").trim(),
    dialCode = sourceText.match(/\+(\d{1,4})/)?.[1];
  if (dialCode) return countryName ? `${countryName} +${dialCode}` : `+${dialCode}`;
  let digits = sourceText.replace(/\D/g, "");
  return digits && digits.length <= 4 ? `+${digits}` : sourceText
}
function normalizeCountryText(text) {
  return String(text ?? "").replace(/\s+/g, " ").trim().toLowerCase()
}
let PREFERRED_COUNTRY_BY_DIAL_CODE = { 1: "United States", 44: "United Kingdom" };
function getPhoneCountryName(countryItem) {
  return countryItem.querySelector(".iti__country-name")?.textContent || countryItem.textContent || ""
}
function getPhoneCountryDialCode(countryItem) {
  let dataDialCode = countryItem.getAttribute("data-dial-code") || "";
  if (dataDialCode) return dataDialCode.replace(/\D/g, "");
  let dialCodeText = countryItem.querySelector(".iti__dial-code")?.textContent || countryItem.textContent || "";
  return dialCodeText.match(/\+(\d{1,4})/)?.[1] || ""
}
function extractDialCode(text) {
  return String(text ?? "").match(/\+(\d{1,4})/)?.[1] || ""
}
function getCountryNameByDialCode(dialCode) {
  let digits = String(dialCode ?? "").replace(/\D/g, "");
  if (!digits) return "";
  let preferredCountry = PREFERRED_COUNTRY_BY_DIAL_CODE[digits];
  if (preferredCountry) return preferredCountry;
  let matchedOption = (0, _phoneCountryCode.PHONE_COUNTRY_CODE_OPTIONS).find(option => option.value.replace(/\D/g, "") === digits);
  return matchedOption?.label.replace(/^\+\d+\s*/, "").trim() || ""
}
function findRecruiterflowPhoneCountryOption(countryItems, phoneCountryAnswer) {
  if (!normalizeCountryText(phoneCountryAnswer)) return null;
  let matchedOption = (0, _phoneCountryCode2.findPhoneCountryOption)(
    phoneCountryAnswer,
    countryItems.map(countryItem => ({
      countryName: getPhoneCountryName(countryItem).trim(),
      dialCode: getPhoneCountryDialCode(countryItem),
      iso2: countryItem.getAttribute("data-country-code") || "",
      element: countryItem
    }))
  );
  if (matchedOption?.element) return matchedOption.element;
  if ((0, _phoneCountryCode2.extractPhoneCountryName)(phoneCountryAnswer).trim()) return null;
  let dialCode = extractDialCode(phoneCountryAnswer);
  if (!dialCode) return null;
  let expectedCountryName = normalizeCountryText(getCountryNameByDialCode(dialCode));
  return expectedCountryName
    ? countryItems.find(countryItem => getPhoneCountryDialCode(countryItem) === dialCode
        && normalizeCountryText(getPhoneCountryName(countryItem)) === expectedCountryName)
      ?? null
    : null
}

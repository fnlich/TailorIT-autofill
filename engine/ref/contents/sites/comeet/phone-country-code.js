var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "resolveComeetPhoneCountryCode",
    () => resolveComeetPhoneCountryCode
  ),
  parcelHelpers.export(
    exports,
    "getComeetPhoneCountryCodeForRule",
    () => getComeetPhoneCountryCodeForRule
  ),
  parcelHelpers.export(
    exports,
    "parseComeetPhoneCountryOption",
    () => parseComeetPhoneCountryOption
  ),
  parcelHelpers.export(
    exports,
    "formatComeetPhoneCountryOption",
    () => formatComeetPhoneCountryOption
  ),
  parcelHelpers.export(exports, "formatComeetPhoneValue", () => formatComeetPhoneValue),
  parcelHelpers.export(
    exports,
    "findComeetPhoneCountryOption",
    () => findComeetPhoneCountryOption
  );
let PHONE_COUNTRY_CODE_LABEL = "Phone Country Code";
function getFirstNonEmptyValue(answerValue) {
  let values = Array.isArray(answerValue) ? answerValue : [answerValue],
    firstValue = values.find(value => String(value ?? "").trim());
  return undefined === firstValue ? "" : String(firstValue).trim()
}
function resolveComeetPhoneCountryCode(answer) {
  return getFirstNonEmptyValue(answer?.regular?.[PHONE_COUNTRY_CODE_LABEL]) || undefined
}
function isPhoneRule(rule) {
  let input = rule?.$input,
    label = String(rule?.label || "").trim().toLowerCase();
  return input?.type === "tel"
    || input?.classList?.contains("iti__tel-input")
    || /phone|tel/i.test(input?.id || "")
    || "phone" === label
}
function getComeetPhoneCountryCodeForRule(answer, rule) {
  return isPhoneRule(rule) ? resolveComeetPhoneCountryCode(answer) : undefined
}
function parseComeetPhoneCountryOption(countryItem) {
  return {
    countryCode: countryItem.getAttribute("data-country-code") || "",
    countryName: countryItem.querySelector(".iti__country-name")?.textContent?.trim() || "",
    dialCode: (countryItem.getAttribute("data-dial-code") || countryItem.querySelector(".iti__dial-code")?.textContent || "").replace(
      /\D/g,
      ""
    )
  }
}
function formatComeetPhoneCountryOption(option) {
  return [option.countryName, option.dialCode ? `+${option.dialCode}` : ""].filter(Boolean).join(" ")
}
function normalizeCountryName(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()
}
function extractDialCode(text) {
  return text.match(/\+\s*(\d{1,4})/)?.[1] || (/^\s*\d{1,4}\s*$/.test(text) ? text.replace(/\D/g, "") : "")
}
function formatComeetPhoneValue(phoneValue, countryCode) {
  let dialCode = countryCode ? extractDialCode(countryCode) : "";
  if (!dialCode) return phoneValue;
  let dialCodePattern = dialCode.split("").join("\\s*"),
    dialCodePrefixRegex = RegExp(`^\\s*(?:\\(\\s*)?\\+\\s*${dialCodePattern}\\s*(?:\\))?[\\s-]*`);
  return dialCodePrefixRegex.test(phoneValue) ? phoneValue.replace(dialCodePrefixRegex, "").trim() : phoneValue
}
function findComeetPhoneCountryOption(countryCode, options) {
  let dialCode = extractDialCode(countryCode),
    countryName = normalizeCountryName(countryCode.replace(/\+\s*\d{1,4}/, "").replace(/[()]/g, " "));
  if (!dialCode && !countryName) return null;
  if (countryName) return options.find(option => {
      let isNameMatch = normalizeCountryName(option.countryName) === countryName;
      return isNameMatch && (!dialCode || option.dialCode === dialCode)
    })
    || null;
  let dialCodeMatches = options.filter(option => option.dialCode === dialCode);
  return 1 === dialCodeMatches.length ? dialCodeMatches[0] : null
}

var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function resolveUkDialCodeOption(dialCode, options) {
  return "+44" === dialCode
    ? options?.find(option => option.trim().toLowerCase().startsWith("united kingdom +44")) ?? "United Kingdom +44"
    : (options?.length, null)
}
function formatPhoneCountryCodeValue(value, options) {
  let trimmedValue = String(value ?? "").trim();
  if (!trimmedValue) return "";
  let plusDialMatch = trimmedValue.match(/\+\s*(\d{1,4})(?!\d)/);
  if (plusDialMatch && !/[A-Za-z]/.test(trimmedValue)) {
    let plusDialCode = `+${plusDialMatch[1]}`;
    return resolveUkDialCodeOption(plusDialCode, options) ?? plusDialCode
  }
  let digitsOnly = trimmedValue.replace(/[\s()-]/g, "");
  if (/^\d{1,4}$/.test(digitsOnly)) {
    let bareDialCode = `+${digitsOnly}`;
    return resolveUkDialCodeOption(bareDialCode, options) ?? bareDialCode
  }
  let trailingDigitsMatch = trimmedValue.match(/(?:^|\D)(\d{1,4})\s*$/);
  return trailingDigitsMatch && /[A-Za-z]/.test(trimmedValue)
    ? trimmedValue.replace(/\+\s*(\d{1,4})(?!\d)/g, "+$1")
    : trimmedValue
}
function formatPhoneNumber(phone) {
  let digits = phone.replace(/\D/g, "");
  if (phone.trim().startsWith("+1") && 11 === digits.length) {
    let usAreaCode = digits.substring(1, 4),
      usPrefix = digits.substring(4, 7),
      usLineNumber = digits.substring(7, 11);
    return`(${usAreaCode}) ${usPrefix}-${usLineNumber}`
  }
  if (10 === digits.length) {
    let areaCode = digits.substring(0, 3),
      prefix = digits.substring(3, 6),
      lineNumber = digits.substring(6, 10);
    return`(${areaCode}) ${prefix}-${lineNumber}`
  }
  return phone
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "formatPhoneCountryCodeValue",
    () => formatPhoneCountryCodeValue
  ),
  parcelHelpers.export(exports, "formatPhoneNumber", () => formatPhoneNumber),
  parcelHelpers.export(
    exports,
    "formatPhoneCountryCodeValueForTests",
    () => formatPhoneCountryCodeValueForTests
  );
let formatPhoneCountryCodeValueForTests = formatPhoneCountryCodeValue

var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function formatPhoneNumber(phone) {
  let digits = phone.replace(/\D/g, "");
  return 10 === digits.length
    ? { originalPhone: phone, areaCode: "+1", phoneWithoutAreaCode: digits }
    : 11 === digits.length
      ? {
        originalPhone: phone,
        areaCode: "+".concat(digits.charAt(0)),
        phoneWithoutAreaCode: digits.substring(1)
      }
      : { originalPhone: phone, areaCode: "", phoneWithoutAreaCode: digits || phone }
}
function parsePhonePrefix(phone) {
  let trimmedPhone = (phone || "").trim(),
    parenthesizedMatch = trimmedPhone.match(/^\(\+?(\d{1,4})\)(.*)$/);
  if (parenthesizedMatch) return {
    dialCode: parenthesizedMatch[1],
    nationalNumber: parenthesizedMatch[2].replace(/\D/g, "")
  };
  let plusPrefixMatch = trimmedPhone.match(/^\+(\d{1,4})[\s\-.]+(.*)$/);
  return plusPrefixMatch
    ? {
      dialCode: plusPrefixMatch[1],
      nationalNumber: plusPrefixMatch[2].replace(/\D/g, "")
    }
    : { dialCode: "", nationalNumber: trimmedPhone.replace(/\D/g, "") }
}
function formatPhoneNumberWithHyphens(phone) {
  let{ originalPhone: originalPhone, areaCode: areaCode, phoneWithoutAreaCode: phoneWithoutAreaCode } = formatPhoneNumber(phone),
    areaCodeDigits = areaCode.replace(/\D/g, ""),
    localDigits = phoneWithoutAreaCode.replace(/\D/g, ""),
    fullDigits = `${areaCodeDigits}${localDigits}`.trim();
  return fullDigits
    ? 11 === fullDigits.length && fullDigits.startsWith("1")
      ? `${fullDigits[0]}-${fullDigits.slice(1, 4)}-${fullDigits.slice(4, 7)}-${fullDigits.slice(7)}`
      : fullDigits
    : originalPhone
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatPhoneNumber", () => formatPhoneNumber),
  parcelHelpers.export(exports, "parsePhonePrefix", () => parsePhonePrefix),
  parcelHelpers.export(
    exports,
    "formatPhoneNumberWithHyphens",
    () => formatPhoneNumberWithHyphens
  )

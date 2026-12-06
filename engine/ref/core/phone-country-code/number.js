var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "decomposePhone", () => decomposePhone),
  parcelHelpers.export(
    exports,
    "stripPhoneCountryCodePrefix",
    () => stripPhoneCountryCodePrefix
  ),
  parcelHelpers.export(exports, "toNationalPhoneValue", () => toNationalPhoneValue),
  parcelHelpers.export(
    exports,
    "resolveDualControlPhoneValue",
    () => resolveDualControlPhoneValue
  ),
  parcelHelpers.export(exports, "toInternationalPhoneValue", () => toInternationalPhoneValue),
  parcelHelpers.export(exports, "resolvePhoneFieldValue", () => resolvePhoneFieldValue),
  parcelHelpers.export(exports, "resolvePhoneCountrySource", () => resolvePhoneCountrySource);
var _core = require("libphonenumber-js/core"),
  _metadata = require("libphonenumber-js/min/metadata"),
  _metadataDefault = parcelHelpers.interopDefault(_metadata),
  _data = require("./data"),
  _match = require("./match"),
  _parse = require("./parse"),
  _strip = require("./strip");
let EMPTY_DECOMPOSED_PHONE = { iso2: "", dialCode: "", national: "", e164: "", valid: false };
function parseCountryHint(countrySource) {
  let dialCode = (0, _parse.getDialCodeDigits)(countrySource),
    countryName = (0, _parse.normalizePhoneCountryText)((0, _parse.extractPhoneCountryName)(countrySource))
      || (dialCode ? "" : (0, _parse.normalizePhoneCountryText)(countrySource)),
    iso2 = countryName ? (0, _match.resolveIso2FromCountryName)(countryName) : "";
  return {
    dialCode: dialCode || (iso2 ? _data.getCountryByIso2(iso2)?.dialCode : "") || "",
    iso2: iso2
  }
}
let phoneMetadata = _metadataDefault.default?.countries
  ? _metadataDefault.default
  : _metadataDefault.default?.default ?? _metadataDefault.default;
function parsePhone(phoneText) {
  try {
    return (0, _core.parsePhoneNumberFromString)(phoneText, undefined, phoneMetadata)
  } catch {
    return
  }
}
function toPlusPrefixedPhone(phoneText) {
  if (phoneText.startsWith("+")) return phoneText;
  let parenthesizedMatch = phoneText.match(/^\(\s*\+\s*([\d\s]{1,7})\s*\)\s*(.*)$/);
  return parenthesizedMatch ? `+${parenthesizedMatch[1].replace(/\s/g, "")}${parenthesizedMatch[2]}` : undefined
}
function decomposePhone(phone, countrySource) {
  let trimmedPhone = String(phone ?? "").trim();
  if (!trimmedPhone) return EMPTY_DECOMPOSED_PHONE;
  let countryHint = parseCountryHint(countrySource),
    plusPhone = toPlusPrefixedPhone(trimmedPhone),
    parsedPhone = plusPhone ? parsePhone(plusPhone) : undefined,
    parsedDialCode = parsedPhone?.countryCallingCode ? String(parsedPhone.countryCallingCode) : "",
    hasDialCodeConflict = !!countryHint.dialCode && !!parsedDialCode && countryHint.dialCode !== parsedDialCode,
    dialCode = countryHint.dialCode || parsedDialCode,
    national = hasDialCodeConflict || !dialCode ? trimmedPhone : (0, _strip.stripDialCodePrefix)(trimmedPhone,`+${dialCode}`),
    e164Candidate = !hasDialCodeConflict && dialCode ? `+${dialCode}${national.replace(/\D/g, "")}` : "",
    parsedE164 = e164Candidate ? parsePhone(e164Candidate) : undefined;
  return {
    iso2: countryHint.iso2 || (hasDialCodeConflict ? "" : String(parsedE164?.country || "").toLowerCase()),
    dialCode: dialCode,
    national: national,
    e164: parsedE164?.isValid() ? e164Candidate : "",
    valid: !!parsedE164?.isValid()
  }
}
function stripPhoneCountryCodePrefix(phone, countrySource) {
  let trimmedPhone = String(phone ?? "").trim();
  if (!trimmedPhone) return "";
  let countryHint = parseCountryHint(countrySource);
  if (countryHint.dialCode) return (0, _strip.stripDialCodePrefix)(trimmedPhone,`+${countryHint.dialCode}`);
  let plusPhone = toPlusPrefixedPhone(trimmedPhone),
    parsedPhone = plusPhone ? parsePhone(plusPhone) : undefined;
  return parsedPhone?.countryCallingCode
    ? (0, _strip.stripDialCodePrefix)(trimmedPhone,`+${parsedPhone.countryCallingCode}`)
    : trimmedPhone
}
function toNationalPhoneValue(phone, countrySource) {
  return stripPhoneCountryCodePrefix(phone, countrySource)
}
function resolveDualControlPhoneValue(phone, countryCode, addressCountry) {
  return stripPhoneCountryCodePrefix(
    phone,
    resolvePhoneCountrySource(phone, countryCode, addressCountry)
  )
}
function toInternationalPhoneValue(phone, countrySource) {
  let trimmedPhone = String(phone ?? "").trim();
  if (!trimmedPhone) return "";
  let decomposed = decomposePhone(trimmedPhone, countrySource);
  return decomposed.e164 || trimmedPhone
}
function resolvePhoneFieldValue(phone, countryCode, _addressCountry) {
  let trimmedPhone = String(phone ?? "").trim();
  return String(countryCode ?? "").trim() ? stripPhoneCountryCodePrefix(trimmedPhone, countryCode) : trimmedPhone
}
function resolvePhoneCountrySource(phone, countryCode, addressCountry) {
  let trimmedCountryCode = String(countryCode ?? "").trim();
  if (trimmedCountryCode && (0, _parse.getDialCodeDigits)(trimmedCountryCode)) return trimmedCountryCode;
  let trimmedPhone = String(phone ?? "").trim(),
    plusPhone = toPlusPrefixedPhone(trimmedPhone),
    parsedPhone = plusPhone ? parsePhone(plusPhone) : undefined;
  if (parsedPhone?.countryCallingCode) {
    let callingCode = String(parsedPhone.countryCallingCode),
      country = parsedPhone.country ? (0, _data.getCountryByIso2)(parsedPhone.country.toLowerCase()) : undefined;
    return country?.name ? `+${callingCode} ${country.name}` : `+${callingCode}`
  }
  let candidateSource = trimmedCountryCode || String(addressCountry ?? "").trim();
  return candidateSource && decomposePhone(phone, candidateSource).valid ? candidateSource : ""
}

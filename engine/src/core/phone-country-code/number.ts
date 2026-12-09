import { parsePhoneNumberFromString } from "libphonenumber-js/core";
import metadata from "libphonenumber-js/min/metadata";
import { getCountryByIso2 } from "./data";
import { resolveIso2FromCountryName } from "./match";
import { getDialCodeDigits, normalizePhoneCountryText, extractPhoneCountryName } from "./parse";
import { stripDialCodePrefix } from "./strip";
import { EMPTY_DECOMPOSED_PHONE } from "../../constants/core";
function parseCountryHint(countrySource) {
  const dialCode = getDialCodeDigits(countrySource);
  const countryName = normalizePhoneCountryText(extractPhoneCountryName(countrySource)) || (dialCode ? "" : normalizePhoneCountryText(countrySource));
  const iso2 = countryName ? resolveIso2FromCountryName(countryName) : "";
  return {
    dialCode: dialCode || (iso2 ? getCountryByIso2(iso2)?.dialCode : "") || "",
    iso2
  };
}
const phoneMetadata = metadata?.countries ? metadata : (metadata as any)?.default ?? metadata;
function parsePhone(phoneText) {
  try {
    return parsePhoneNumberFromString(phoneText, undefined, phoneMetadata);
  } catch {
    return;
  }
}
function toPlusPrefixedPhone(phoneText) {
  if (phoneText.startsWith("+")) return phoneText;
  const parenthesizedMatch = phoneText.match(/^\(\s*\+\s*([\d\s]{1,7})\s*\)\s*(.*)$/);
  return parenthesizedMatch ? `+${parenthesizedMatch[1].replace(/\s/g, "")}${parenthesizedMatch[2]}` : undefined;
}
export function decomposePhone(phone, countrySource?) {
  const trimmedPhone = String(phone ?? "").trim();
  if (!trimmedPhone) return EMPTY_DECOMPOSED_PHONE;
  const countryHint = parseCountryHint(countrySource);
  const plusPhone = toPlusPrefixedPhone(trimmedPhone);
  const parsedPhone = plusPhone ? parsePhone(plusPhone) : undefined;
  const parsedDialCode = parsedPhone?.countryCallingCode ? String(parsedPhone.countryCallingCode) : "";
  const hasDialCodeConflict = !!countryHint.dialCode && !!parsedDialCode && countryHint.dialCode !== parsedDialCode;
  const dialCode = countryHint.dialCode || parsedDialCode;
  const national = hasDialCodeConflict || !dialCode ? trimmedPhone : stripDialCodePrefix(trimmedPhone, `+${dialCode}`);
  const e164Candidate = !hasDialCodeConflict && dialCode ? `+${dialCode}${national.replace(/\D/g, "")}` : "";
  const parsedE164 = e164Candidate ? parsePhone(e164Candidate) : undefined;
  return {
    iso2: countryHint.iso2 || (hasDialCodeConflict ? "" : String(parsedE164?.country || "").toLowerCase()),
    dialCode,
    national,
    e164: parsedE164?.isValid() ? e164Candidate : "",
    valid: !!parsedE164?.isValid()
  };
}
export function stripPhoneCountryCodePrefix(phone, countrySource) {
  const trimmedPhone = String(phone ?? "").trim();
  if (!trimmedPhone) return "";
  const countryHint = parseCountryHint(countrySource);
  if (countryHint.dialCode) return stripDialCodePrefix(trimmedPhone, `+${countryHint.dialCode}`);
  const plusPhone = toPlusPrefixedPhone(trimmedPhone);
  const parsedPhone = plusPhone ? parsePhone(plusPhone) : undefined;
  return parsedPhone?.countryCallingCode ? stripDialCodePrefix(trimmedPhone, `+${parsedPhone.countryCallingCode}`) : trimmedPhone;
}
export function toNationalPhoneValue(phone, countrySource) {
  return stripPhoneCountryCodePrefix(phone, countrySource);
}
export function resolveDualControlPhoneValue(phone, countryCode, addressCountry?) {
  return stripPhoneCountryCodePrefix(phone, resolvePhoneCountrySource(phone, countryCode, addressCountry));
}
export function toInternationalPhoneValue(phone, countrySource) {
  const trimmedPhone = String(phone ?? "").trim();
  if (!trimmedPhone) return "";
  const decomposed = decomposePhone(trimmedPhone, countrySource);
  return decomposed.e164 || trimmedPhone;
}
export function resolvePhoneFieldValue(phone, countryCode?, _addressCountry?) {
  const trimmedPhone = String(phone ?? "").trim();
  return String(countryCode ?? "").trim() ? stripPhoneCountryCodePrefix(trimmedPhone, countryCode) : trimmedPhone;
}
export function resolvePhoneCountrySource(phone, countryCode, addressCountry?) {
  const trimmedCountryCode = String(countryCode ?? "").trim();
  if (trimmedCountryCode && getDialCodeDigits(trimmedCountryCode)) return trimmedCountryCode;
  const trimmedPhone = String(phone ?? "").trim();
  const plusPhone = toPlusPrefixedPhone(trimmedPhone);
  const parsedPhone = plusPhone ? parsePhone(plusPhone) : undefined;
  if (parsedPhone?.countryCallingCode) {
    const callingCode = String(parsedPhone.countryCallingCode);
    const country = parsedPhone.country ? getCountryByIso2(parsedPhone.country.toLowerCase()) : undefined;
    return country?.name ? `+${callingCode} ${country.name}` : `+${callingCode}`;
  }
  const candidateSource = trimmedCountryCode || String(addressCountry ?? "").trim();
  return candidateSource && decomposePhone(phone, candidateSource).valid ? candidateSource : "";
}

var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "normalizePhoneCountryCode", () => normalizePhoneCountryCode),
  parcelHelpers.export(exports, "extractPhoneCountryName", () => extractPhoneCountryName),
  parcelHelpers.export(exports, "formatPhoneCountryCode", () => formatPhoneCountryCode),
  parcelHelpers.export(
    exports,
    "normalizePhoneCountryCodeWithName",
    () => normalizePhoneCountryCodeWithName
  ),
  parcelHelpers.export(exports, "withPhoneCountryCodeOption", () => withPhoneCountryCodeOption),
  parcelHelpers.export(exports, "normalizePhoneCountryText", () => normalizePhoneCountryText),
  parcelHelpers.export(exports, "getDialCodeDigits", () => getDialCodeDigits);
let PLUS_DIAL_CODE_REGEX = /\+\s*(\d{1,4})(?!\d)/,
  BARE_DIAL_CODE_REGEX = /^\d{1,4}$/,
  TRAILING_DIAL_CODE_REGEX = /(?:^|\D)(\d{1,4})\s*\)?\s*$/,
  normalizePhoneCountryCode = value => {
    let text = String(value ?? "").trim();
    if (!text) return "";
    let plusMatch = text.match(PLUS_DIAL_CODE_REGEX);
    if (plusMatch) return`+${plusMatch[1]}`;
    let compactText = text.replace(/[\s()-]/g, "");
    if (BARE_DIAL_CODE_REGEX.test(compactText)) return`+${compactText}`;
    let trailingMatch = text.match(TRAILING_DIAL_CODE_REGEX);
    return trailingMatch && /[A-Za-z]/.test(text) ? `+${trailingMatch[1]}` : text
  },
  extractPhoneCountryName = value => {
    let text = String(value ?? "").trim(),
      countryCode = normalizePhoneCountryCode(text);
    if (!/^\+\d{1,4}$/.test(countryCode)) return "";
    let dialDigits = countryCode.slice(1);
    return text
      .replace(RegExp(`\\+?\\s*${dialDigits}(?!\\d)`), "")
      .replace(
        /^[\s(),-]+|[\s(),-]+$/g,
        ""
      )
      .replace(
        /\s+/g,
        " "
      )
      .trim()
  },
  formatPhoneCountryCode = (countryCode, countryName) => {
    let normalizedCode = normalizePhoneCountryCode(countryCode),
      normalizedName = String(countryName ?? "").replace(/\s+/g, " ").trim();
    return normalizedCode && normalizedName ? `${normalizedCode} ${normalizedName}` : normalizedCode
  },
  normalizePhoneCountryCodeWithName = value => formatPhoneCountryCode(normalizePhoneCountryCode(value), extractPhoneCountryName(value)),
  withPhoneCountryCodeOption = (options, value) => {
    let countryCode = normalizePhoneCountryCode(value);
    return !countryCode || options.some(option => option.value === countryCode)
      ? options
      : [{ label: countryCode, value: countryCode }, ...options]
  },
  normalizePhoneCountryText = text => String(text ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(),
  getDialCodeDigits = value => {
    let countryCode = normalizePhoneCountryCode(value);
    return /^\+\d{1,4}$/.test(countryCode) ? countryCode.slice(1) : ""
  }

var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "RIPPLEHIRE_PHONE_COUNTRY_CODE_LABEL",
    () => RIPPLEHIRE_PHONE_COUNTRY_CODE_LABEL
  ),
  parcelHelpers.export(
    exports,
    "RIPPLEHIRE_PHONE_WITH_COUNTRY_CODE_DESCRIPTION",
    () => RIPPLEHIRE_PHONE_WITH_COUNTRY_CODE_DESCRIPTION
  ),
  parcelHelpers.export(
    exports,
    "parseRipplehirePhoneCountryOption",
    () => parseRipplehirePhoneCountryOption
  ),
  parcelHelpers.export(
    exports,
    "formatRipplehirePhoneCountryOption",
    () => formatRipplehirePhoneCountryOption
  ),
  parcelHelpers.export(
    exports,
    "findRipplehirePhoneCountryOption",
    () => findRipplehirePhoneCountryOption
  ),
  parcelHelpers.export(exports, "formatRipplehirePhoneValue", () => formatRipplehirePhoneValue),
  parcelHelpers.export(
    exports,
    "resolveRipplehirePhoneCountryCode",
    () => resolveRipplehirePhoneCountryCode
  ),
  parcelHelpers.export(
    exports,
    "readRipplehirePhoneCountryCode",
    () => readRipplehirePhoneCountryCode
  );
let RIPPLEHIRE_PHONE_COUNTRY_CODE_LABEL = "Phone Country Code",
  RIPPLEHIRE_PHONE_WITH_COUNTRY_CODE_DESCRIPTION = "Return only the phone number without the country calling code. Do not include the phone country code because it is provided separately.";
function normalizeCountryText(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim()
}
function extractDialCode(text) {
  return text.match(/\+\s*(\d{1,4})/)?.[1] || (/^\s*\d{1,4}\s*$/.test(text) ? text.replace(/\D/g, "") : "")
}
function getCountryNameVariants(countryName) {
  let nameWithoutSuffix = countryName.replace(/\s*\([^)]*\)\s*$/, "");
  return Array.from(new Set([countryName, nameWithoutSuffix].map(normalizeCountryText).filter(Boolean)))
}
function parseRipplehirePhoneCountryOption(countryItem) {
  return {
    countryCode: countryItem.getAttribute("data-country-code") || "",
    countryName: countryItem.querySelector(".country-name")?.textContent?.trim() || "",
    dialCode: (countryItem.getAttribute("data-dial-code") || countryItem.querySelector(".dial-code")?.textContent || "").replace(
      /\D/g,
      ""
    ),
    element: countryItem
  }
}
function formatRipplehirePhoneCountryOption(option) {
  return [option.countryName, option.dialCode ? `+${option.dialCode}` : ""].filter(Boolean).join(" ")
}
function parseUniqueCountryOptions(countryItems) {
  let seenKeys = new Set;
  return countryItems.map(parseRipplehirePhoneCountryOption)
    .filter(option => {
      let key = [option.countryCode, option.countryName, option.dialCode].join("|");
      return !seenKeys.has(key) && (seenKeys.add(key), true)
    })
}
function findRipplehirePhoneCountryOption(countryQuery, countryItems) {
  let dialCode = extractDialCode(countryQuery),
    countryName = normalizeCountryText(countryQuery.replace(/\+\s*\d{1,4}/, ""));
  if (!dialCode && !countryName) return null;
  let options = parseUniqueCountryOptions(countryItems);
  if (countryName)
    return options.find(option => {
        let isNameMatch = getCountryNameVariants(option.countryName).includes(countryName);
        return isNameMatch && (!dialCode || option.dialCode === dialCode)
      })?.element
      || null;
  let dialCodeMatches = options.filter(option => option.dialCode === dialCode);
  return 1 === dialCodeMatches.length ? dialCodeMatches[0].element : null
}
function formatRipplehirePhoneValue(phoneValue, countryCode) {
  let dialCode = countryCode ? extractDialCode(countryCode) : "";
  if (!dialCode) return phoneValue;
  let dialCodePattern = dialCode.split("").join("\\s*"),
    dialCodePrefixRegex = RegExp(`^\\s*(?:\\(\\s*)?\\+\\s*${dialCodePattern}\\s*(?:\\))?[\\s-]*`);
  return dialCodePrefixRegex.test(phoneValue) ? phoneValue.replace(dialCodePrefixRegex, "").trim() : phoneValue
}
function resolveRipplehirePhoneCountryCode(answers) {
  let rawValue = answers?.regular?.[RIPPLEHIRE_PHONE_COUNTRY_CODE_LABEL],
    values = Array.isArray(rawValue) ? rawValue : [rawValue],
    firstValue = values.find(value => String(value ?? "").trim());
  return undefined === firstValue ? undefined : String(firstValue).trim()
}
function readRipplehirePhoneCountryCode(input) {
  let intlTelInput = input.closest(".intl-tel-input");
  if (!intlTelInput) return "";
  let selectedFlagTitle = intlTelInput.querySelector(".selected-flag")?.getAttribute("title");
  if (selectedFlagTitle) return selectedFlagTitle.replace(/\s*:\s*(?=\+)/, " ").replace(/\s+/g, " ").trim();
  let activeCountryItem = intlTelInput.querySelector("li.country.active");
  return activeCountryItem ? formatRipplehirePhoneCountryOption(parseRipplehirePhoneCountryOption(activeCountryItem)) : ""
}

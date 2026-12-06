var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "PINPOINT_PHONE_COUNTRY_CODE_LABEL",
    () => PINPOINT_PHONE_COUNTRY_CODE_LABEL
  ),
  parcelHelpers.export(
    exports,
    "PINPOINT_PHONE_WITH_COUNTRY_CODE_DESCRIPTION",
    () => PINPOINT_PHONE_WITH_COUNTRY_CODE_DESCRIPTION
  ),
  parcelHelpers.export(exports, "getPinpointPhoneContainer", () => getPinpointPhoneContainer),
  parcelHelpers.export(
    exports,
    "getPinpointPhoneCountryOptionElements",
    () => getPinpointPhoneCountryOptionElements
  ),
  parcelHelpers.export(
    exports,
    "parsePinpointPhoneCountryOption",
    () => parsePinpointPhoneCountryOption
  ),
  parcelHelpers.export(
    exports,
    "formatPinpointPhoneCountryOption",
    () => formatPinpointPhoneCountryOption
  ),
  parcelHelpers.export(
    exports,
    "findPinpointPhoneCountryOption",
    () => findPinpointPhoneCountryOption
  ),
  parcelHelpers.export(exports, "formatPinpointPhoneValue", () => formatPinpointPhoneValue),
  parcelHelpers.export(
    exports,
    "resolvePinpointPhoneCountryCode",
    () => resolvePinpointPhoneCountryCode
  ),
  parcelHelpers.export(
    exports,
    "readPinpointPhoneCountryCode",
    () => readPinpointPhoneCountryCode
  );
let PINPOINT_PHONE_COUNTRY_CODE_LABEL = "Phone Country Code",
  PINPOINT_PHONE_WITH_COUNTRY_CODE_DESCRIPTION = "Return only the phone number without the country calling code. Do not include the phone country code because it is provided separately.";
function normalizeText(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim()
}
function extractDialCode(text) {
  return text.match(/\+\s*(\d{1,4})/)?.[1] || (/^\s*\d{1,4}\s*$/.test(text) ? text.replace(/\D/g, "") : "")
}
function getCountryNameVariants(countryName) {
  let nameWithoutSuffix = countryName.replace(/\s*\([^)]*\)\s*$/, "");
  return Array.from(new Set([countryName, nameWithoutSuffix].map(normalizeText).filter(Boolean)))
}
function getPinpointPhoneContainer(input) {
  return input.closest?.(".intl-tel-input")
}
function getPinpointPhoneCountryOptionElements(input) {
  let container = getPinpointPhoneContainer(input);
  if (!container) return [];
  let phoneWrapper = input.closest?.('[id^="Shared::Form::Phonenumberinput"]');
  return Array.from((phoneWrapper || container).querySelectorAll("li.country"))
}
function parsePinpointPhoneCountryOption(optionElement) {
  return {
    countryCode: optionElement.getAttribute("data-country-code") || "",
    countryName: optionElement.querySelector(".country-name")?.textContent?.trim() || "",
    dialCode: (optionElement.getAttribute("data-dial-code") || optionElement.querySelector(".dial-code")?.textContent || "").replace(
      /\D/g,
      ""
    ),
    element: optionElement
  }
}
function formatPinpointPhoneCountryOption(option) {
  return [option.countryName, option.dialCode ? `+${option.dialCode}` : ""].filter(Boolean).join(" ")
}
function findPinpointPhoneCountryOption(answer, optionElements) {
  let dialCode = extractDialCode(answer),
    countryText = normalizeText(answer.replace(/\+\s*\d{1,4}/, ""));
  if (!dialCode && !countryText) return null;
  let parsedOptions = optionElements.map(parsePinpointPhoneCountryOption);
  if (countryText)
    return parsedOptions.find(option => {
        let isCountryMatch = normalizeText(option.countryCode) === countryText
          || getCountryNameVariants(option.countryName).includes(countryText);
        return isCountryMatch && (!dialCode || option.dialCode === dialCode)
      })?.element
      || null;
  let dialCodeMatches = parsedOptions.filter(option => option.dialCode === dialCode);
  return 1 === dialCodeMatches.length ? dialCodeMatches[0].element : null
}
function formatPinpointPhoneValue(phone, countryCode) {
  let dialCode = countryCode ? extractDialCode(countryCode) : "";
  if (!dialCode) return phone;
  let dialCodePattern = dialCode.split("").join("\\s*"),
    dialCodePrefixRegex = RegExp(`^\\s*(?:\\(\\s*)?\\+\\s*${dialCodePattern}\\s*(?:\\))?[\\s-]*`);
  return dialCodePrefixRegex.test(phone) ? phone.replace(dialCodePrefixRegex, "").trim() : phone
}
function resolvePinpointPhoneCountryCode(answer) {
  let rawValue = answer?.regular?.[PINPOINT_PHONE_COUNTRY_CODE_LABEL],
    values = Array.isArray(rawValue) ? rawValue : [rawValue],
    firstValue = values.find(value => String(value ?? "").trim());
  return undefined === firstValue ? undefined : String(firstValue).trim()
}
function readPinpointPhoneCountryCode(input) {
  let container = getPinpointPhoneContainer(input);
  if (!container) return "";
  let flagTitle = container
    .querySelector(".selected-flag")
    ?.getAttribute("title")
    ?.replace(
      /\s*:\s*(?=\+)/,
      " "
    )
    .replace(
      /\s+/g,
      " "
    )
    .trim();
  if (flagTitle) return flagTitle;
  let activeOption = container.querySelector("li.country.active");
  return activeOption ? formatPinpointPhoneCountryOption(parsePinpointPhoneCountryOption(activeOption)) : ""
}

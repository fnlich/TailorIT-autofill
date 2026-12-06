var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "PINPOINT_COUNTRY_VISIBLE_VALUE_SELECTOR",
    () => PINPOINT_COUNTRY_VISIBLE_VALUE_SELECTOR
  ),
  parcelHelpers.export(
    exports,
    "PINPOINT_COUNTRY_NATIVE_SELECT",
    () => PINPOINT_COUNTRY_NATIVE_SELECT
  ),
  parcelHelpers.export(
    exports,
    "hasPinpointAddressCountryControl",
    () => hasPinpointAddressCountryControl
  ),
  parcelHelpers.export(
    exports,
    "readPinpointAddressCountryReadiness",
    () => readPinpointAddressCountryReadiness
  ),
  parcelHelpers.export(
    exports,
    "waitForPinpointAddressCountryReadiness",
    () => waitForPinpointAddressCountryReadiness
  ),
  parcelHelpers.export(
    exports,
    "isPinpointCountryCommitSettled",
    () => isPinpointCountryCommitSettled
  ),
  parcelHelpers.export(
    exports,
    "isPinpointCountrySelectionSettled",
    () => isPinpointCountrySelectionSettled
  ),
  parcelHelpers.export(
    exports,
    "getPinpointAddressSchemaSignature",
    () => getPinpointAddressSchemaSignature
  ),
  parcelHelpers.export(
    exports,
    "isPinpointAddressSchemaCompatibleWithCountry",
    () => isPinpointAddressSchemaCompatibleWithCountry
  ),
  parcelHelpers.export(
    exports,
    "waitForPinpointAddressSchemaSettlement",
    () => waitForPinpointAddressSchemaSettlement
  ),
  parcelHelpers.export(exports, "isMainPinpointCountryRule", () => isMainPinpointCountryRule),
  parcelHelpers.export(exports, "runPinpointCountryPrefill", () => runPinpointCountryPrefill);
var _autofillCountry = require("~contents/shared/autofill-country"),
  _delay = require("~utils/delay");
let PINPOINT_COUNTRY_FIELD_NAME = "application_form[application][country]",
  PINPOINT_COUNTRY_VISIBLE_VALUE_SELECTOR = ".react-select__single-value",
  PINPOINT_ADDRESS_COMPONENT_SELECTOR = '[id^="Shared::Form::Address-react-component-"]',
  PINPOINT_COUNTRY_NATIVE_SELECT = "select#application_form\\[application\\]\\[country\\]";
function hasPinpointAddressCountryControl(root = document) {
  let countrySelect = root.querySelector(PINPOINT_COUNTRY_NATIVE_SELECT);
  return !!countrySelect?.closest("#address-country")
}
function readPinpointAddressCountryReadiness(root = document) {
  let addressComponent = root.querySelector(PINPOINT_ADDRESS_COMPONENT_SELECTOR),
    countryContainer = root.querySelector("#address-country"),
    countrySelect = countryContainer?.querySelector(PINPOINT_COUNTRY_NATIVE_SELECT),
    reactControl = countryContainer?.querySelector(".react-select__control"),
    combobox = countryContainer?.querySelector('input[role="combobox"]'),
    hasOptions = !!(countrySelect
      && Array.from(countrySelect.options)
        .some(option => !option.disabled && option.value.trim() && option.textContent?.trim())),
    hasCombobox = !!(combobox
      && !combobox.disabled
      && !combobox.readOnly
      && combobox.getClientRects().length
      && "true" !== combobox.getAttribute("aria-disabled")),
    hasReactControl = !!(reactControl && reactControl.getClientRects().length && "true" !== reactControl.getAttribute("aria-disabled")),
    hasSubmitMirror = !!(countrySelect
      && Array.from(countryContainer.querySelectorAll('input[type="hidden"]'))
        .some(hiddenInput => !hiddenInput.disabled
          && (hiddenInput.name === countrySelect.name
            || hiddenInput.name === countrySelect.id
            || hiddenInput.name.includes("[country]")))),
    hasCountrySelect = !!(countrySelect && !countrySelect.disabled),
    hasAddressComponent = !!(addressComponent || countryContainer);
  return {
    status: hasAddressComponent
      ? hasCountrySelect && hasOptions && hasReactControl && hasCombobox && hasSubmitMirror ? "ready" : "pending"
      : "absent",
    hasAddressComponent: hasAddressComponent,
    hasCountrySelect: hasCountrySelect,
    hasOptions: hasOptions,
    hasReactControl: hasReactControl,
    hasCombobox: hasCombobox,
    hasSubmitMirror: hasSubmitMirror
  }
}
async function waitForPinpointAddressCountryReadiness(options = {}) {
  let readiness;
  let readState = options.readState ?? (() => readPinpointAddressCountryReadiness(options.root)),
    sleep = options.sleep ?? _delay.delay,
    maxAttempts = options.maxAttempts ?? 60;
  for (let attempt = 0; attempt <= maxAttempts; attempt++) {
    if (options.isCancelled?.() || (attempt > 0 && await sleep(options.pollMs ?? 250),
      options.isCancelled?.())) return "cancelled";
    if (readiness = readState(),
      (0 === attempt || "pending" !== readiness.status || attempt === maxAttempts)
        && console.info(
          "[PinpointHQ][Country] address-initialization",
          { attempt: attempt, ...readiness }
        ),
      "pending" !== readiness.status)
      return readiness.status
  }
  return "timeout"
}
function normalizeText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim().toLowerCase()
}
function isPinpointCountryCommitSettled({
  expectedCode: expectedCode,
  expectedLabel: expectedLabel,
  nativeCode: nativeCode,
  submittedCode: submittedCode,
  visibleLabel: visibleLabel
}) {
  return isPinpointCountrySelectionSettled({
      expectedCode: expectedCode,
      expectedLabel: expectedLabel,
      nativeCode: nativeCode,
      submittedCode: submittedCode,
      visibleLabel: visibleLabel
    })
    && normalizeText(submittedCode) === normalizeText(expectedCode)
}
function isPinpointCountrySelectionSettled({
  expectedCode: expectedCode,
  expectedLabel: expectedLabel,
  nativeCode: nativeCode,
  visibleLabel: visibleLabel
}) {
  return normalizeText(nativeCode) === normalizeText(expectedCode)
    && normalizeText(visibleLabel) === normalizeText(expectedLabel)
}
function getPinpointAddressSchemaSignature(root = document) {
  let addressComponent = root.querySelector(PINPOINT_ADDRESS_COMPONENT_SELECTOR);
  return addressComponent
    ? Array
      .from(addressComponent.querySelectorAll(".external-form__label"))
      .map(label => normalizeText(label.textContent))
      .filter(Boolean)
      .join("|")
    : ""
}
function isPinpointAddressSchemaCompatibleWithCountry(schemaSignature, countryCode) {
  let schemaLabels = new Set(String(schemaSignature ?? "").split("|").map(normalizeText).filter(Boolean)),
    normalizedCode = String(countryCode ?? "").trim().toUpperCase();
  if ("GB" === normalizedCode) return schemaLabels.has("postcode");
  if ("US" === normalizedCode) {
    let hasStateField = ["state", "state / province", "state/province"].some(label => schemaLabels.has(label)),
      hasZipField = ["zipcode", "zip code", "zip"].some(label => schemaLabels.has(label));
    return hasStateField && hasZipField
  }
  return false
}
async function waitForPinpointAddressSchemaSettlement(readSignature, previousSignature, options = {}) {
  let maxAttempts = options.maxAttempts ?? 300,
    pollMs = options.pollMs ?? 50,
    stableReads = options.stableReads ?? 2,
    lastSignature = "",
    stableCount = 0;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    (attempt > 0 || pollMs > 0) && await (0, _delay.delay)(pollMs);
    let signature = readSignature();
    if (!signature) {
      lastSignature = "", stableCount = 0;
      continue
    }
    if (signature === lastSignature ? stableCount += 1 : (lastSignature = signature, stableCount = 1),
      signature !== previousSignature && stableCount >= stableReads) return true
  }
  return !!previousSignature && lastSignature === previousSignature && stableCount >= stableReads
}
function isMainPinpointCountryRule(rule) {
  let input = rule.$input;
  return !!(input
    && "SELECT" === input.tagName
    && (input.name === PINPOINT_COUNTRY_FIELD_NAME || input.id === PINPOINT_COUNTRY_FIELD_NAME)
    && input.closest("#address-country"))
}
async function runPinpointCountryPrefill(deps) {
  try {
    let autofillInfo = await deps.fetchAutofillInfo(),
      rawCountry = autofillInfo?.location?.country,
      countryProvided = (0, _autofillCountry.hasExplicitAutofillCountry)(rawCountry),
      country = (0, _autofillCountry.resolveAutofillCountry)(rawCountry);
    console.info(`[PinpointHQ][Country] autofill-info-read countryProvided=${countryProvided} countryDefaulted=${!countryProvided}`);
    let fillResult = await deps.fillCountry(country);
    return {
      country: country,
      countryCode: fillResult.countryCode,
      committed: fillResult.committed
    }
  } catch (error) {
    let errorName = error instanceof Error ? error.name : "unknown",
      errorDetail = error instanceof ReferenceError ? error.message : errorName;
    return console.info(`[PinpointHQ][Country] autofill-info-read-failed error=${errorName} detail=${errorDetail}`),
      { country: null, countryCode: "", committed: false }
  }
}

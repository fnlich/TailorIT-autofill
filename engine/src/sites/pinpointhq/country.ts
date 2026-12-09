import { hasExplicitAutofillCountry, resolveAutofillCountry } from "../../fill/shared/autofill-country";
import { delay } from "../../utils/delay";
import { PINPOINT_COUNTRY_FIELD_NAME, PINPOINT_COUNTRY_VISIBLE_VALUE_SELECTOR, PINPOINT_ADDRESS_COMPONENT_SELECTOR, PINPOINT_COUNTRY_NATIVE_SELECT } from "../../constants/sites/pinpointhq";
export { PINPOINT_COUNTRY_VISIBLE_VALUE_SELECTOR };
export { PINPOINT_COUNTRY_NATIVE_SELECT };
export function hasPinpointAddressCountryControl(root = document) {
  const countrySelect = root.querySelector(PINPOINT_COUNTRY_NATIVE_SELECT);
  return !!countrySelect?.closest("#address-country");
}
export function readPinpointAddressCountryReadiness(root = document) {
  const addressComponent = root.querySelector(PINPOINT_ADDRESS_COMPONENT_SELECTOR);
  const countryContainer = root.querySelector("#address-country");
  const countrySelect = countryContainer?.querySelector<HTMLSelectElement>(PINPOINT_COUNTRY_NATIVE_SELECT);
  const reactControl = countryContainer?.querySelector(".react-select__control");
  const combobox = countryContainer?.querySelector<HTMLInputElement>('input[role="combobox"]');
  const hasOptions = !!(countrySelect && Array.from(countrySelect.options).some(option => !option.disabled && option.value.trim() && option.textContent?.trim()));
  const hasCombobox = !!(combobox && !combobox.disabled && !combobox.readOnly && combobox.getClientRects().length && combobox.getAttribute("aria-disabled") !== "true");
  const hasReactControl = !!(reactControl && reactControl.getClientRects().length && reactControl.getAttribute("aria-disabled") !== "true");
  const hasSubmitMirror = !!(countrySelect && Array.from(countryContainer.querySelectorAll<HTMLInputElement>('input[type="hidden"]')).some(hiddenInput => !hiddenInput.disabled && (hiddenInput.name === countrySelect.name || hiddenInput.name === countrySelect.id || hiddenInput.name.includes("[country]"))));
  const hasCountrySelect = !!(countrySelect && !countrySelect.disabled);
  const hasAddressComponent = !!(addressComponent || countryContainer);
  return {
    status: hasAddressComponent ? hasCountrySelect && hasOptions && hasReactControl && hasCombobox && hasSubmitMirror ? "ready" : "pending" : "absent",
    hasAddressComponent,
    hasCountrySelect,
    hasOptions,
    hasReactControl,
    hasCombobox,
    hasSubmitMirror
  };
}
export async function waitForPinpointAddressCountryReadiness(options: Record<string, any> = {}) {
  let readiness;
  const readState = options.readState ?? (() => readPinpointAddressCountryReadiness(options.root));
  const sleep = options.sleep ?? delay;
  const maxAttempts = options.maxAttempts ?? 60;
  for (let attempt = 0; attempt <= maxAttempts; attempt++) {
    if (options.isCancelled?.() || (attempt > 0 && (await sleep(options.pollMs ?? 250)), options.isCancelled?.())) return "cancelled";
    readiness = readState();
    if (attempt === 0 || readiness.status !== "pending" || attempt === maxAttempts) console.info("[PinpointHQ][Country] address-initialization", {
      attempt,
      ...readiness
    });
    if (readiness.status !== "pending") return readiness.status;
  }
  return "timeout";
}
function normalizeText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim().toLowerCase();
}
export function isPinpointCountryCommitSettled({
  expectedCode,
  expectedLabel,
  nativeCode,
  submittedCode,
  visibleLabel
}) {
  return isPinpointCountrySelectionSettled({
    expectedCode,
    expectedLabel,
    nativeCode,
    submittedCode,
    visibleLabel
  }) && normalizeText(submittedCode) === normalizeText(expectedCode);
}
export function isPinpointCountrySelectionSettled({
  expectedCode,
  expectedLabel,
  nativeCode,
  visibleLabel
}: Record<string, any>) {
  return normalizeText(nativeCode) === normalizeText(expectedCode) && normalizeText(visibleLabel) === normalizeText(expectedLabel);
}
export function getPinpointAddressSchemaSignature(root = document) {
  const addressComponent = root.querySelector(PINPOINT_ADDRESS_COMPONENT_SELECTOR);
  return addressComponent ? Array.from(addressComponent.querySelectorAll(".external-form__label")).map(label => normalizeText(label.textContent)).filter(Boolean).join("|") : "";
}
export function isPinpointAddressSchemaCompatibleWithCountry(schemaSignature, countryCode) {
  const schemaLabels = new Set(String(schemaSignature ?? "").split("|").map(normalizeText).filter(Boolean));
  const normalizedCode = String(countryCode ?? "").trim().toUpperCase();
  if (normalizedCode === "GB") return schemaLabels.has("postcode");
  if (normalizedCode === "US") {
    const hasStateField = ["state", "state / province", "state/province"].some(label => schemaLabels.has(label));
    const hasZipField = ["zipcode", "zip code", "zip"].some(label => schemaLabels.has(label));
    return hasStateField && hasZipField;
  }
  return false;
}
export async function waitForPinpointAddressSchemaSettlement(readSignature, previousSignature, options: Record<string, any> = {}) {
  const maxAttempts = options.maxAttempts ?? 300;
  const pollMs = options.pollMs ?? 50;
  const stableReads = options.stableReads ?? 2;
  let lastSignature = "";
  let stableCount = 0;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (attempt > 0 || pollMs > 0) await delay(pollMs);
    const signature = readSignature();
    if (!signature) {
      lastSignature = "";
      stableCount = 0;
      continue;
    }
    if (signature === lastSignature) stableCount += 1;else {
      lastSignature = signature;
      stableCount = 1;
    }
    if (signature !== previousSignature && stableCount >= stableReads) return true;
  }
  return !!previousSignature && lastSignature === previousSignature && stableCount >= stableReads;
}
export function isMainPinpointCountryRule(rule) {
  const input = rule.$input;
  return !!(input && input.tagName === "SELECT" && (input.name === PINPOINT_COUNTRY_FIELD_NAME || input.id === PINPOINT_COUNTRY_FIELD_NAME) && input.closest("#address-country"));
}
export async function runPinpointCountryPrefill(deps) {
  try {
    const autofillInfo = await deps.fetchAutofillInfo();
    const rawCountry = autofillInfo?.location?.country;
    const countryProvided = hasExplicitAutofillCountry(rawCountry);
    const country = resolveAutofillCountry(rawCountry);
    console.info(`[PinpointHQ][Country] autofill-info-read countryProvided=${countryProvided} countryDefaulted=${!countryProvided}`);
    const fillResult = await deps.fillCountry(country);
    return {
      country,
      countryCode: fillResult.countryCode,
      committed: fillResult.committed
    };
  } catch (error) {
    const errorName = error instanceof Error ? error.name : "unknown";
    const errorDetail = error instanceof ReferenceError ? error.message : errorName;
    console.info(`[PinpointHQ][Country] autofill-info-read-failed error=${errorName} detail=${errorDetail}`);
    return {
      country: null,
      countryCode: "",
      committed: false
    };
  }
}

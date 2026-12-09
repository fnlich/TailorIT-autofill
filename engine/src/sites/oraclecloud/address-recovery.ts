import { FIELD_TYPE } from "../../constants/core-enums";
import { resolveOracleCountryValue, getOracleStateSearchCode } from "./answer";
import { RECORD_EDITOR_SELECTOR, INDEPENDENT_ADDRESS_FIELD_NAMES } from "../../constants/sites/oraclecloud";
const INDEPENDENT_ADDRESS_LOCATION_KEY = Symbol("oracleIndependentAddressLocation");
export function getOracleIndependentAddressLocation(record) {
  return record?.[INDEPENDENT_ADDRESS_LOCATION_KEY];
}
function normalizeValue(value) {
  return Array.isArray(value) ? value.length === 1 ? normalizeValue(value[0]) : "" : typeof value === "string" ? value.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase() : "";
}
function isVisibleElement(element) {
  if (!element.isConnected || element.closest('[hidden], [aria-hidden="true"], [inert], .input-row--invisible') || element.checkVisibility?.({
    checkOpacity: true,
    checkVisibilityCSS: true
  }) !== true) return false;
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}
export function getOracleIndependentAddressRules(rules, context) {
  if (!context.countryCommitted || !normalizeValue(context.country) || !context.autofillInfo) return [];
  const location = context.autofillInfo.location;
  if (!location || normalizeValue(resolveOracleCountryValue(location.country)) !== normalizeValue(resolveOracleCountryValue(context.country))) return [];
  const expectedValues = {
    addressLine1: context.autofillInfo.addressLine,
    postalCode: location.postCode,
    city: location.city,
    region2: location.state
  };
  const candidateRules = rules.filter(rule => {
    const input = rule.$input;
    return (rule.type === FIELD_TYPE.TEXT || rule.type === FIELD_TYPE.SELECT) && input?.tagName === "INPUT" && input.type === "text" && INDEPENDENT_ADDRESS_FIELD_NAMES.has(input.name);
  });
  const firstInput = candidateRules[0]?.$input;
  const ownerDoc = firstInput?.ownerDocument;
  if (!ownerDoc || Array.from(ownerDoc.querySelectorAll(RECORD_EDITOR_SELECTOR)).some(isVisibleElement)) return [];
  const addressForms = Array.from(ownerDoc.querySelectorAll("address-form-v2")).filter(isVisibleElement);
  if (addressForms.length !== 1) return [];
  const addressForm = addressForms[0];
  const countryInputs = Array.from(addressForm.querySelectorAll('input[name="country"]')).filter(isVisibleElement);
  const countryInput = countryInputs[0];
  if (countryInputs.length !== 1 || countryInput.closest("address-form-v2") !== addressForm || countryInput.disabled || countryInput.readOnly || countryInput.matches(":disabled") || countryInput.closest('[aria-disabled="true"]') || countryInput.getAttribute("aria-invalid") === "true" || countryInput.closest(".input-row--invalid") || countryInput.getAttribute("aria-expanded") !== "false" || !countryInput.checkValidity() || normalizeValue(resolveOracleCountryValue(countryInput.value)) !== normalizeValue(resolveOracleCountryValue(context.country))) return [];
  for (const fieldName of [...INDEPENDENT_ADDRESS_FIELD_NAMES, "region1"]) {
    const fieldInputs = Array.from(addressForm.querySelectorAll(`input[name="${fieldName}"]`)).filter(isVisibleElement);
    if (fieldInputs.length > 1) return [];
    const currentValue = fieldInputs[0]?.value.trim();
    if (!currentValue) continue;
    const expectedValue = fieldName === "region1" ? location.county : expectedValues[fieldName];
    const isSameStateCode = fieldName === "region2" && getOracleStateSearchCode("region2", currentValue) && getOracleStateSearchCode("region2", currentValue) === getOracleStateSearchCode("region2", expectedValue);
    const isSameCounty = fieldName === "region1" && normalizeValue(expectedValue) && normalizeValue(currentValue).replace(/ county$/, "") === normalizeValue(expectedValue).replace(/ county$/, "");
    if (!normalizeValue(expectedValue) || !isSameStateCode && !isSameCounty && normalizeValue(currentValue) !== normalizeValue(expectedValue)) return [];
  }
  return candidateRules.filter(rule => {
    const input = rule.$input;
    if (input.ownerDocument !== ownerDoc || input.closest("address-form-v2") !== addressForm || !isVisibleElement(input) || input.disabled || input.readOnly || input.matches(":disabled") || input.closest('[aria-disabled="true"]') || input.value.trim() || !normalizeValue(expectedValues[input.name]) || addressForm.querySelectorAll(`input[name="${input.name}"]`).length !== 1 || rules.filter(otherRule => otherRule.$input === input).length !== 1) return false;
    try {
      return normalizeValue(context.readAnswer(rule.label)) === normalizeValue(expectedValues[input.name]);
    } catch {
      return false;
    }
  });
}
export function createOracleIndependentAddressOperationConfig(rules, context, operationConfig) {
  const addressFormByInput = new Map(rules.map(rule => [rule.$input, rule.$input.closest("address-form-v2")]));
  const countryInputByForm = new Map(Array.from(addressFormByInput.values()).map((addressForm: any) => [addressForm, addressForm?.querySelectorAll('input[name="country"]')[0]]));
  return Object.fromEntries(Object.entries(operationConfig).map(([fieldType, operation]) => [fieldType, (rule, record, shouldTrackProgress) => {
    const addressForm: any = addressFormByInput.get(rule.$input);
    return !!(addressForm && rule.$input.closest("address-form-v2") === addressForm && addressForm.querySelectorAll('input[name="country"]')[0] === countryInputByForm.get(addressForm) && getOracleIndependentAddressRules(rules, context).some(recoverableRule => recoverableRule.$input === rule.$input)) && operation?.(rule, {
      ...record,
      [INDEPENDENT_ADDRESS_LOCATION_KEY]: context.autofillInfo?.location
    }, shouldTrackProgress);
  }]));
}

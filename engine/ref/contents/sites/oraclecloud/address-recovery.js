var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getOracleIndependentAddressLocation",
    () => getOracleIndependentAddressLocation
  ),
  parcelHelpers.export(
    exports,
    "getOracleIndependentAddressRules",
    () => getOracleIndependentAddressRules
  ),
  parcelHelpers.export(
    exports,
    "createOracleIndependentAddressOperationConfig",
    () => createOracleIndependentAddressOperationConfig
  );
var _enums = require("~core/enums"),
  _answer = require("./answer");
let OPEN_PROFILE_FORM_SELECTOR = ".profile-item-content--form, timeline-form-inline, timeline-form-builder.timeline-form-dialog__content",
  INDEPENDENT_ADDRESS_FIELD_NAMES = new Set(["addressLine1", "postalCode", "city", "region2"]),
  INDEPENDENT_ADDRESS_LOCATION_KEY = Symbol("oracleIndependentAddressLocation");
function getOracleIndependentAddressLocation(record) {
  return record?.[INDEPENDENT_ADDRESS_LOCATION_KEY]
}
function normalizeValue(value) {
  return Array.isArray(value)
    ? 1 === value.length ? normalizeValue(value[0]) : ""
    : "string" == typeof value ? value.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase() : ""
}
function isVisibleElement(element) {
  if (!element.isConnected
    || element.closest('[hidden], [aria-hidden="true"], [inert], .input-row--invisible')
    || element.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) !== true)
    return false;
  let rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0
}
function getOracleIndependentAddressRules(rules, context) {
  if (!context.countryCommitted || !normalizeValue(context.country) || !context.autofillInfo) return [];
  let location = context.autofillInfo.location;
  if (!location
    || normalizeValue((0, _answer.resolveOracleCountryValue)(location.country)) !== normalizeValue((0, _answer.resolveOracleCountryValue)(context.country)))
    return [];
  let expectedValues = {
      addressLine1: context.autofillInfo.addressLine,
      postalCode: location.postCode,
      city: location.city,
      region2: location.state
    },
    candidateRules = rules.filter(rule => {
      let input = rule.$input;
      return (rule.type === _enums.FIELD_TYPE.TEXT || rule.type === _enums.FIELD_TYPE.SELECT)
        && input?.tagName === "INPUT"
        && "text" === input.type
        && INDEPENDENT_ADDRESS_FIELD_NAMES.has(input.name)
    }),
    firstInput = candidateRules[0]?.$input,
    ownerDoc = firstInput?.ownerDocument;
  if (!ownerDoc || Array.from(ownerDoc.querySelectorAll(OPEN_PROFILE_FORM_SELECTOR)).some(isVisibleElement)) return [];
  let addressForms = Array.from(ownerDoc.querySelectorAll("address-form-v2")).filter(isVisibleElement);
  if (1 !== addressForms.length) return [];
  let addressForm = addressForms[0],
    countryInputs = Array.from(addressForm.querySelectorAll('input[name="country"]')).filter(isVisibleElement),
    countryInput = countryInputs[0];
  if (1 !== countryInputs.length
    || countryInput.closest("address-form-v2") !== addressForm
    || countryInput.disabled
    || countryInput.readOnly
    || countryInput.matches(":disabled")
    || countryInput.closest('[aria-disabled="true"]')
    || "true" === countryInput.getAttribute("aria-invalid")
    || countryInput.closest(".input-row--invalid")
    || "false" !== countryInput.getAttribute("aria-expanded")
    || !countryInput.checkValidity()
    || normalizeValue((0, _answer.resolveOracleCountryValue)(countryInput.value)) !== normalizeValue((0, _answer.resolveOracleCountryValue)(context.country)))
    return [];
  for (let fieldName of [...INDEPENDENT_ADDRESS_FIELD_NAMES, "region1"]) {
    let fieldInputs = Array.from(addressForm.querySelectorAll(`input[name="${fieldName}"]`)).filter(isVisibleElement);
    if (fieldInputs.length > 1) return [];
    let currentValue = fieldInputs[0]?.value.trim();
    if (!currentValue) continue;
    let expectedValue = "region1" === fieldName ? location.county : expectedValues[fieldName],
      isSameStateCode = "region2" === fieldName
        && (0, _answer.getOracleStateSearchCode)("region2", currentValue)
        && (0, _answer.getOracleStateSearchCode)("region2", currentValue) === (0, _answer.getOracleStateSearchCode)("region2", expectedValue),
      isSameCounty = "region1" === fieldName
        && normalizeValue(expectedValue)
        && normalizeValue(currentValue).replace(/ county$/, "") === normalizeValue(expectedValue).replace(/ county$/, "");
    if (!normalizeValue(expectedValue)
      || !isSameStateCode && !isSameCounty && normalizeValue(currentValue) !== normalizeValue(expectedValue)) return []
  }
  return candidateRules.filter(rule => {
    let input = rule.$input;
    if (input.ownerDocument !== ownerDoc
      || input.closest("address-form-v2") !== addressForm
      || !isVisibleElement(input)
      || input.disabled
      || input.readOnly
      || input.matches(":disabled")
      || input.closest('[aria-disabled="true"]')
      || input.value.trim()
      || !normalizeValue(expectedValues[input.name])
      || 1 !== addressForm.querySelectorAll(`input[name="${input.name}"]`).length
      || 1 !== rules.filter(otherRule => otherRule.$input === input).length)
      return false;
    try {
      return normalizeValue(context.readAnswer(rule.label)) === normalizeValue(expectedValues[input.name])
    } catch {
      return false
    }
  })
}
function createOracleIndependentAddressOperationConfig(rules, context, operationConfig) {
  let addressFormByInput = new Map(rules.map(rule => [rule.$input, rule.$input.closest("address-form-v2")])),
    countryInputByForm = new Map(Array.from(addressFormByInput.values())
      .map(addressForm => [addressForm, addressForm?.querySelectorAll('input[name="country"]')[0]]));
  return Object.fromEntries(Object.entries(operationConfig)
    .map(([fieldType, operation]) => [
      fieldType,
      (rule, record, shouldTrackProgress) => {
        let addressForm = addressFormByInput.get(rule.$input);
        return !!(addressForm
            && rule.$input.closest("address-form-v2") === addressForm
            && addressForm.querySelectorAll('input[name="country"]')[0] === countryInputByForm.get(addressForm)
            && getOracleIndependentAddressRules(rules, context)
              .some(recoverableRule => recoverableRule.$input === rule.$input))
          && operation?.(
            rule,
            {
              ...record,
              [INDEPENDENT_ADDRESS_LOCATION_KEY]: context.autofillInfo?.location
            },
            shouldTrackProgress
          )
      }
    ]))
}

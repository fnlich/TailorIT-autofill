var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "SUCCESSFACTORS_ADDRESS_OWNER",
    () => SUCCESSFACTORS_ADDRESS_OWNER
  ),
  parcelHelpers.export(
    exports,
    "isSuccessFactorsAddressStateLabel",
    () => isSuccessFactorsAddressStateLabel
  ),
  parcelHelpers.export(
    exports,
    "getSuccessFactorsAddressPairs",
    () => getSuccessFactorsAddressPairs
  ),
  parcelHelpers.export(
    exports,
    "getSuccessFactorsProfileAddress",
    () => getSuccessFactorsProfileAddress
  ),
  parcelHelpers.export(
    exports,
    "applySuccessFactorsPairedStateCandidates",
    () => applySuccessFactorsPairedStateCandidates
  );
var _enums = require("~core/enums"),
  _countryLabels = require("./country-labels"),
  _stateCandidates = require("./state-candidates"),
  _controlOwner = require("./control-owner");
let SUCCESSFACTORS_ADDRESS_OWNER = ".rcmFormSection, .profileUpperLayout, .profileLowerLayout, table#fieldsContainer, #questions";
function isSuccessFactorsAddressStateLabel(label) {
  return /^(?:(?:present|current|permanent|home|mailing|residential)\s+)?(?:state|province)(?:\s*\/\s*(?:state|province|territory|region|county))*$/i.test(label.replace(/[*:]/g, "").trim())
}
function isAddressFieldRule(rule) {
  return rule.type === _enums.FIELD_TYPE.SELECT || rule.type === _enums.FIELD_TYPE.TEXT
}
function isSameAddressScope(countryRule, stateRule) {
  let countryInput = countryRule.$input,
    stateInput = stateRule.$input,
    countryForm = countryInput ? (0, _controlOwner.getSuccessFactorsControlForm)(countryInput) : null;
  return !!countryForm
    && countryInput?.isConnected !== false
    && stateInput?.isConnected !== false
    && !!stateInput
    && countryForm === (0, _controlOwner.getSuccessFactorsControlForm)(stateInput)
    && countryInput?.ownerDocument === stateInput?.ownerDocument
    && (0, _controlOwner.getSuccessFactorsControlOwner)(countryInput) === (0, _controlOwner.getSuccessFactorsControlOwner)(stateInput)
}
function getSuccessFactorsAddressPairs(rules) {
  let countryRules = rules.filter(rule => isAddressFieldRule(rule) && (0, _countryLabels.isSuccessFactorsAddressCountryLabel)(rule.label || ""));
  return countryRules.map((countryRule, index) => {
    let countryIndex = rules.indexOf(countryRule),
      nextCountryIndex = index + 1 < countryRules.length ? rules.indexOf(countryRules[index + 1]) : rules.length,
      addressRole = (0, _countryLabels.getSuccessFactorsAddressRole)(countryRule.label || ""),
      roleStateRules = addressRole
        ? rules.filter(rule => isAddressFieldRule(rule)
          && isSuccessFactorsAddressStateLabel(rule.label || "")
          && (0, _countryLabels.getSuccessFactorsAddressRole)(rule.label || "") === addressRole
          && isSameAddressScope(countryRule, rule))
        : [],
      stateRules = roleStateRules.length
        ? roleStateRules
        : rules.slice(countryIndex + 1, nextCountryIndex)
          .filter(rule => isAddressFieldRule(rule)
            && isSuccessFactorsAddressStateLabel(rule.label || "")
            && isSameAddressScope(countryRule, rule));
    return stateRules.length
      || 1 !== countryRules.length
      || (stateRules = rules.filter(rule => isAddressFieldRule(rule)
        && isSuccessFactorsAddressStateLabel(rule.label || "")
        && isSameAddressScope(countryRule, rule))),
      { country: countryRule, ...1 === stateRules.length ? { state: stateRules[0] } : {} }
  })
}
function getSuccessFactorsProfileAddress(rules) {
  let addressPairs = getSuccessFactorsAddressPairs(rules);
  if (1 === addressPairs.length) return addressPairs[0];
  let presentPairs = addressPairs.filter(pair => "present" === (0, _countryLabels.getSuccessFactorsAddressRole)(pair.country.label || ""));
  if (1 === presentPairs.length) return presentPairs[0];
  let requiredPairs = addressPairs.filter(pair => true === pair.country.required);
  return 1 !== requiredPairs.length || requiredPairs[0].state?.required !== true ? null : requiredPairs[0]
}
function applySuccessFactorsPairedStateCandidates(rules) {
  let replacements = new Map;
  for (let{ country: country, state: state }of getSuccessFactorsAddressPairs(rules)) {
    if (!state) continue;
    let candidateState = (0, _stateCandidates.applySuccessFactorsUSStateCandidates)([country, state])[1];
    candidateState !== state && replacements.set(state, candidateState)
  }
  return replacements.size ? rules.map(rule => replacements.get(rule) || rule) : rules
}

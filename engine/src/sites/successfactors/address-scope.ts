import { FIELD_TYPE } from "../../constants/core-enums";
import { isSuccessFactorsAddressCountryLabel, getSuccessFactorsAddressRole } from "./country-labels";
import { applySuccessFactorsUSStateCandidates } from "./state-candidates";
import { getSuccessFactorsControlForm, getSuccessFactorsControlOwner } from "./control-owner";
import { SUCCESSFACTORS_FIELD_OWNERS } from "../../constants/sites/successfactors";
export { SUCCESSFACTORS_FIELD_OWNERS as SUCCESSFACTORS_ADDRESS_OWNER };
export function isSuccessFactorsAddressStateLabel(label) {
  return /^(?:(?:present|current|permanent|home|mailing|residential)\s+)?(?:state|province)(?:\s*\/\s*(?:state|province|territory|region|county))*$/i.test(label.replace(/[*:]/g, "").trim());
}
function isAddressFieldRule(rule) {
  return rule.type === FIELD_TYPE.SELECT || rule.type === FIELD_TYPE.TEXT;
}
function isSameAddressScope(countryRule, stateRule) {
  const countryInput = countryRule.$input;
  const stateInput = stateRule.$input;
  const countryForm = countryInput ? getSuccessFactorsControlForm(countryInput) : null;
  return !!countryForm && countryInput?.isConnected !== false && stateInput?.isConnected !== false && !!stateInput && countryForm === getSuccessFactorsControlForm(stateInput) && countryInput?.ownerDocument === stateInput?.ownerDocument && getSuccessFactorsControlOwner(countryInput) === getSuccessFactorsControlOwner(stateInput);
}
export function getSuccessFactorsAddressPairs(rules) {
  const countryRules = rules.filter(rule => isAddressFieldRule(rule) && isSuccessFactorsAddressCountryLabel(rule.label || ""));
  return countryRules.map((countryRule, index) => {
    const countryIndex = rules.indexOf(countryRule);
    const nextCountryIndex = index + 1 < countryRules.length ? rules.indexOf(countryRules[index + 1]) : rules.length;
    const addressRole = getSuccessFactorsAddressRole(countryRule.label || "");
    const roleStateRules = addressRole ? rules.filter(rule => isAddressFieldRule(rule) && isSuccessFactorsAddressStateLabel(rule.label || "") && getSuccessFactorsAddressRole(rule.label || "") === addressRole && isSameAddressScope(countryRule, rule)) : [];
    let stateRules = roleStateRules.length ? roleStateRules : rules.slice(countryIndex + 1, nextCountryIndex).filter(rule => isAddressFieldRule(rule) && isSuccessFactorsAddressStateLabel(rule.label || "") && isSameAddressScope(countryRule, rule));
    if (!(stateRules.length || countryRules.length !== 1)) stateRules = rules.filter(rule => isAddressFieldRule(rule) && isSuccessFactorsAddressStateLabel(rule.label || "") && isSameAddressScope(countryRule, rule));
    return {
      country: countryRule,
      ...(stateRules.length === 1 ? {
        state: stateRules[0]
      } : {})
    };
  });
}
export function getSuccessFactorsProfileAddress(rules) {
  const addressPairs = getSuccessFactorsAddressPairs(rules);
  if (addressPairs.length === 1) return addressPairs[0];
  const presentPairs = addressPairs.filter(pair => getSuccessFactorsAddressRole(pair.country.label || "") === "present");
  if (presentPairs.length === 1) return presentPairs[0];
  const requiredPairs = addressPairs.filter(pair => pair.country.required === true);
  return requiredPairs.length !== 1 || requiredPairs[0].state?.required !== true ? null : requiredPairs[0];
}
export function applySuccessFactorsPairedStateCandidates(rules) {
  const replacements = new Map();
  for (const {
    country,
    state
  } of getSuccessFactorsAddressPairs(rules)) {
    if (!state) continue;
    const candidateState = applySuccessFactorsUSStateCandidates([country, state])[1];
    if (candidateState !== state) replacements.set(state, candidateState);
  }
  return replacements.size ? rules.map(rule => replacements.get(rule) || rule) : rules;
}

import { FIELD_TYPE } from "../../constants/core-enums";
import { isOracleProfileCountryRule, shouldSkipOracleAddressDependentFill, isOracleAddressDependentRule, isOracleLinkRule } from "./answer";
import { isOracleAddressLine1Rule, isOracleAddressLine1SearchRule, isOracleAddressLine1PlainInputRule, getOracleAddressLine1Value } from "./address-operation";
import { RECORD_EDITOR_SELECTOR, RECORD_CONTAINER_SELECTOR, ADDRESS_FORM_SELECTOR, INDEPENDENT_FIELD_TYPES } from "../../constants/sites/oraclecloud";
function isElementVisible(element) {
  return element.isConnected && !element.closest('[hidden], [inert], [aria-hidden="true"], .input-row--invisible') && element.checkVisibility?.() !== false;
}
function getAddressForm(element) {
  return element.closest?.(ADDRESS_FORM_SELECTOR) ?? null;
}
function isIndependentRule(rule, allRules) {
  const input = rule.$input;
  return !(!INDEPENDENT_FIELD_TYPES.has(rule.type) || rule.children?.length || !input || !isElementVisible(input) || input.closest(RECORD_CONTAINER_SELECTOR) || input.querySelector?.(RECORD_CONTAINER_SELECTOR) || input.matches(":disabled, [readonly], [aria-disabled='true'], input[type='file'], input[type='hidden']") || isOracleProfileCountryRule(rule) || shouldSkipOracleAddressDependentFill(rule) || Array.from(input.ownerDocument.querySelectorAll(RECORD_EDITOR_SELECTOR)).some(editor => isElementVisible(editor) && !!editor.querySelector("input, textarea, select, .save-btn, .cancel-btn"))) && allRules.filter(otherRule => otherRule.$input === input).length === 1;
}
export function getOracleIndependentRegularRules(rules, regularAnswers) {
  const addressForms = new Set(rules.map(({
    $input: input
  }) => input && !input.closest?.(RECORD_CONTAINER_SELECTOR) && getAddressForm(input)).filter(Boolean));
  return rules.filter(rule => {
    const input = rule.$input;
    if (!input || !isIndependentRule(rule, rules)) return false;
    const addressForm = getAddressForm(input);
    const isLine1Rule = isOracleAddressLine1Rule(rule);
    if (addressForm || isLine1Rule || isOracleAddressDependentRule(rule)) {
      const isLine1SearchRule = rule.type === FIELD_TYPE.SELECT && isOracleAddressLine1SearchRule(rule);
      if (!regularAnswers || !addressForm || addressForms.size !== 1 || !(isOracleAddressDependentRule(rule) || isOracleAddressLine1PlainInputRule(rule) || isLine1SearchRule && getOracleAddressLine1Value(rule, regularAnswers)) || input.value?.trim()) return false;
    }
    return !isOracleLinkRule(rule) || rule.type === FIELD_TYPE.TEXT && input.tagName === "INPUT";
  });
}
export function createOracleIndependentRegularOperationConfig(rules, operationConfig, allRules = rules, regularAnswers, fillStreet) {
  const ruleSnapshots = new Map(rules.map(rule => [rule, {
    input: rule.$input,
    document: rule.$input.ownerDocument,
    url: rule.$input.ownerDocument.URL,
    address: getAddressForm(rule.$input)
  }]));
  const searchLine1Rules = rules.filter(isOracleAddressLine1SearchRule);
  const searchLine1Rule = searchLine1Rules.length === 1 ? searchLine1Rules[0] : undefined;
  const line1Snapshots = allRules.flatMap(rule => {
    if (!isOracleAddressLine1Rule(rule) || !rule.$input) return [];
    const input = rule.$input;
    const addressForm = getAddressForm(input);
    const line1Value = input.value?.trim();
    return addressForm && line1Value ? [{
      rule,
      input,
      address: addressForm,
      value: line1Value
    }] : [];
  });
  let hasFilledStreet = false;
  let filledStreetValue = "";
  return Object.fromEntries(Object.entries(operationConfig).map(([fieldType, operation]) => [fieldType, async (rule, record, shouldTrackProgress) => {
    const snapshot: any = ruleSnapshots.get(rule);
    const isRuleStillValid = () => !!snapshot && rule.$input === snapshot.input && rule.$input.ownerDocument === snapshot.document && snapshot.document.URL === snapshot.url && getAddressForm(rule.$input) === snapshot.address && isIndependentRule(rule, allRules);
    if (!isRuleStillValid() || !getOracleIndependentRegularRules(allRules, regularAnswers).includes(rule)) return false;
    if (isOracleAddressLine1SearchRule(rule)) {
      if (rule !== searchLine1Rule || !fillStreet) return false;
      const isStreetFilled = await fillStreet(rule, record, isRuleStillValid);
      if (!isRuleStillValid()) return false;
      hasFilledStreet = true;
      const streetValue = rule.$input.value?.trim();
      return !!isStreetFilled && !!streetValue && (filledStreetValue = streetValue, true);
    }
    if (searchLine1Rules.length > 0 && isOracleAddressDependentRule(rule) && (!hasFilledStreet || !searchLine1Rule || !isIndependentRule(searchLine1Rule, allRules) || searchLine1Rule.$input !== (ruleSnapshots.get(searchLine1Rule) as any)?.input || getAddressForm(searchLine1Rule.$input) !== snapshot?.address || searchLine1Rule.$input.value?.trim() !== filledStreetValue) || isOracleAddressDependentRule(rule) && line1Snapshots.some(({
      rule: line1Rule,
      input: line1Input,
      address: line1Address,
      value: savedLine1Value
    }) => line1Address === snapshot?.address && (line1Rule.$input !== line1Input || !isElementVisible(line1Input) || getAddressForm(line1Input) !== line1Address || line1Input.value.trim() !== savedLine1Value))) return false;
    if (isOracleAddressLine1PlainInputRule(rule)) {
      const addressLine1Value = getOracleAddressLine1Value(rule, record);
      if (addressLine1Value) return operation?.(rule, {
        ...record,
        [rule.label]: addressLine1Value
      }, shouldTrackProgress);
    }
    return operation?.(rule, record, shouldTrackProgress);
  }]));
}

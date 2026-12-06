var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getOracleIndependentRegularRules",
    () => getOracleIndependentRegularRules
  ),
  parcelHelpers.export(
    exports,
    "createOracleIndependentRegularOperationConfig",
    () => createOracleIndependentRegularOperationConfig
  );
var _enums = require("~core/enums"),
  _answer = require("./answer"),
  _addressOperation = require("./address-operation");
let RECORD_EDITOR_SELECTOR = ".profile-item-content--form, timeline-form-inline, timeline-form-builder.timeline-form-dialog__content",
  RECORD_CONTAINER_SELECTOR = `${RECORD_EDITOR_SELECTOR}, .apply-flow-profile-item-tile, .beautiful-timeline-item`,
  ADDRESS_FORM_SELECTOR = "address-form-v2, .apply-flow-block--personal-information-address, .apply-flow-block--personal-information-address-v2",
  INDEPENDENT_FIELD_TYPES = new Set([
    _enums.FIELD_TYPE.TEXT,
    _enums.FIELD_TYPE.NUMBER,
    _enums.FIELD_TYPE.SELECT,
    _enums.FIELD_TYPE.SELECT_ORIGINAL,
    _enums.FIELD_TYPE.CHECKBOX,
    _enums.FIELD_TYPE.RADIO,
    _enums.FIELD_TYPE.RADIOGROUP,
    _enums.FIELD_TYPE.LISTBOX,
    _enums.FIELD_TYPE.MULTI_SELECT,
    _enums.FIELD_TYPE.DATE,
    _enums.FIELD_TYPE.DROPDOWN,
    _enums.FIELD_TYPE.SEARCH
  ]);
function isElementVisible(element) {
  return element.isConnected
    && !element.closest('[hidden], [inert], [aria-hidden="true"], .input-row--invisible')
    && element.checkVisibility?.() !== false
}
function getAddressForm(element) {
  return element.closest?.(ADDRESS_FORM_SELECTOR) ?? null
}
function isIndependentRule(rule, allRules) {
  let input = rule.$input;
  return !(!INDEPENDENT_FIELD_TYPES.has(rule.type)
      || rule.children?.length
      || !input
      || !isElementVisible(input)
      || input.closest(RECORD_CONTAINER_SELECTOR)
      || input.querySelector?.(RECORD_CONTAINER_SELECTOR)
      || input.matches(":disabled, [readonly], [aria-disabled='true'], input[type='file'], input[type='hidden']")
      || (0, _answer.isOracleProfileCountryRule)(rule)
      || (0, _answer.shouldSkipOracleAddressDependentFill)(rule)
      || Array.from(input.ownerDocument.querySelectorAll(RECORD_EDITOR_SELECTOR))
        .some(editor => isElementVisible(editor) && !!editor.querySelector("input, textarea, select, .save-btn, .cancel-btn")))
    && 1 === allRules.filter(otherRule => otherRule.$input === input).length
}
function getOracleIndependentRegularRules(rules, regularAnswers) {
  let addressForms = new Set(rules.map(({ $input: input }) => input && !input.closest?.(RECORD_CONTAINER_SELECTOR) && getAddressForm(input))
    .filter(Boolean));
  return rules.filter(rule => {
    let input = rule.$input;
    if (!input || !isIndependentRule(rule, rules)) return false;
    let addressForm = getAddressForm(input),
      isLine1Rule = (0, _addressOperation.isOracleAddressLine1Rule)(rule);
    if (addressForm || isLine1Rule || (0, _answer.isOracleAddressDependentRule)(rule)) {
      let isLine1SearchRule = rule.type === _enums.FIELD_TYPE.SELECT && (0, _addressOperation.isOracleAddressLine1SearchRule)(rule);
      if (!regularAnswers
        || !addressForm
        || 1 !== addressForms.size
        || !((0, _answer.isOracleAddressDependentRule)(rule)
          || (0, _addressOperation.isOracleAddressLine1PlainInputRule)(rule)
          || isLine1SearchRule && (0, _addressOperation.getOracleAddressLine1Value)(rule, regularAnswers))
        || input.value?.trim())
        return false
    }
    return !(0, _answer.isOracleLinkRule)(rule) || rule.type === _enums.FIELD_TYPE.TEXT && "INPUT" === input.tagName
  })
}
function createOracleIndependentRegularOperationConfig(rules, operationConfig, allRules = rules, regularAnswers, fillStreet) {
  let ruleSnapshots = new Map(rules.map(rule => [
      rule,
      {
        input: rule.$input,
        document: rule.$input.ownerDocument,
        url: rule.$input.ownerDocument.URL,
        address: getAddressForm(rule.$input)
      }
    ])),
    searchLine1Rules = rules.filter(_addressOperation.isOracleAddressLine1SearchRule),
    searchLine1Rule = 1 === searchLine1Rules.length ? searchLine1Rules[0] : undefined,
    line1Snapshots = allRules.flatMap(rule => {
      if (!(0, _addressOperation.isOracleAddressLine1Rule)(rule) || !rule.$input) return [];
      let input = rule.$input,
        addressForm = getAddressForm(input),
        line1Value = input.value?.trim();
      return addressForm && line1Value ? [{ rule: rule, input: input, address: addressForm, value: line1Value }] : []
    }),
    hasFilledStreet = false,
    filledStreetValue = "";
  return Object.fromEntries(Object.entries(operationConfig)
    .map(([fieldType, operation]) => [
      fieldType,
      async(rule, record, shouldTrackProgress) => {
        let snapshot = ruleSnapshots.get(rule),
          isRuleStillValid = () => !!snapshot
            && rule.$input === snapshot.input
            && rule.$input.ownerDocument === snapshot.document
            && snapshot.document.URL === snapshot.url
            && getAddressForm(rule.$input) === snapshot.address
            && isIndependentRule(rule, allRules);
        if (!isRuleStillValid() || !getOracleIndependentRegularRules(allRules, regularAnswers).includes(rule)) return false;
        if ((0, _addressOperation.isOracleAddressLine1SearchRule)(rule)) {
          if (rule !== searchLine1Rule || !fillStreet) return false;
          let isStreetFilled = await fillStreet(rule, record, isRuleStillValid);
          if (!isRuleStillValid()) return false;
          hasFilledStreet = true;
          let streetValue = rule.$input.value?.trim();
          return !!isStreetFilled && !!streetValue && (filledStreetValue = streetValue, true)
        }
        if (searchLine1Rules.length > 0
            && (0, _answer.isOracleAddressDependentRule)(rule)
            && (!hasFilledStreet
              || !searchLine1Rule
              || !isIndependentRule(searchLine1Rule, allRules)
              || searchLine1Rule.$input !== ruleSnapshots.get(searchLine1Rule)?.input
              || getAddressForm(searchLine1Rule.$input) !== snapshot?.address
              || searchLine1Rule.$input.value?.trim() !== filledStreetValue)
          || (0, _answer.isOracleAddressDependentRule)(rule)
            && line1Snapshots.some(({ rule: line1Rule, input: line1Input, address: line1Address, value: savedLine1Value }) => line1Address === snapshot?.address
              && (line1Rule.$input !== line1Input
                || !isElementVisible(line1Input)
                || getAddressForm(line1Input) !== line1Address
                || line1Input.value.trim() !== savedLine1Value)))
          return false;
        if ((0, _addressOperation.isOracleAddressLine1PlainInputRule)(rule)) {
          let addressLine1Value = (0, _addressOperation.getOracleAddressLine1Value)(rule, record);
          if (addressLine1Value) return operation?.(rule, { ...record, [rule.label]: addressLine1Value }, shouldTrackProgress)
        }
        return operation?.(rule, record, shouldTrackProgress)
      }
    ]))
}

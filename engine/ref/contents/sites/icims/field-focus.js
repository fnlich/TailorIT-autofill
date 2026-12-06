var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getIcimsIndependentFieldRules",
    () => getIcimsIndependentFieldRules
  ),
  parcelHelpers.export(
    exports,
    "registerIcimsFieldFocusRules",
    () => registerIcimsFieldFocusRules
  );
var _dom = require("~core/dom"),
  _enums = require("~core/enums"),
  _fieldLabel = require("~utils/fieldLabel");
function getIcimsIndependentFieldRules(rules) {
  return rules.flatMap(rule => [(0, _enums.FIELD_TYPE).EDUCATION, (0, _enums.FIELD_TYPE).EMPLOYMENT].includes(rule.type)
    ? []
    : rule.type === _enums.FIELD_TYPE.SECTION && Array.isArray(rule.children)
      ? getIcimsIndependentFieldRules(rule.children)
      : [rule])
}
function registerIcimsFieldFocusRules(rules) {
  let independentRules = getIcimsIndependentFieldRules(rules),
    labelCounts = new Map;
  for (let rule of independentRules) {
    let normalizedLabel = (0, _fieldLabel.normalizeFieldLabel)(rule.label);
    labelCounts.set(normalizedLabel, (labelCounts.get(normalizedLabel) ?? 0) + 1)
  }
  for (let rule of independentRules) {
    if (1 !== labelCounts.get((0, _fieldLabel.normalizeFieldLabel)(rule.label))) continue;
    let input = rule.$input;
    input instanceof HTMLElement && input.isConnected && (0, _dom.updateFieldFocusRuleTarget)(rule.label, input)
  }
}

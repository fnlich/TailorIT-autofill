var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "icimsManualProgressOptions", () => icimsManualProgressOptions),
  parcelHelpers.export(
    exports,
    "flattenIcimsManualProgressRules",
    () => flattenIcimsManualProgressRules
  );
var _enums = require("~core/enums"),
  _fieldLabel = require("~utils/fieldLabel"),
  _fieldFocus = require("./field-focus"),
  _committedProgress = require("./committed-progress");
let suppressedProgressRules = new WeakSet,
  icimsManualProgressOptions = {
    observeNativeValueChanges: true,
    shouldPublishFieldProgress: rule => !suppressedProgressRules.has(rule),
    hasCommittedNativeSelectValue: _committedProgress.hasIcimsCommittedSelect,
    hasCommittedDateValue: element => true === (0, _committedProgress.readIcimsCommittedValue)(element),
    hasCommittedCheckboxValue: _committedProgress.readIcimsCommittedValue
  };
function flattenIcimsManualProgressRules(rules) {
  let independentLabels = new Set((0, _fieldFocus.getIcimsIndependentFieldRules)(rules)
      .map(independentRule => (0, _fieldLabel.normalizeFieldLabel)(independentRule.label))),
    flattenRules = (ruleList, isInsideRepeatableSection = false) => ruleList.flatMap(rule => {
      let isRepeatable = isInsideRepeatableSection || rule.type === _enums.FIELD_TYPE.EDUCATION || rule.type === _enums.FIELD_TYPE.EMPLOYMENT;
      if ([(0, _enums.FIELD_TYPE).SECTION, (0, _enums.FIELD_TYPE).EDUCATION, (0, _enums.FIELD_TYPE).EMPLOYMENT].includes(rule.type)
        && "children" in rule
        && Array.isArray(rule.children))
        return flattenRules(rule.children, isRepeatable);
      if (!isRepeatable || !independentLabels.has((0, _fieldLabel.normalizeFieldLabel)(rule.label))) return [rule];
      let ruleCopy = { ...rule };
      return suppressedProgressRules.add(ruleCopy), [ruleCopy]
    });
  return flattenRules(rules)
}

var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "fillExplicitSsn", () => fillExplicitSsn);
var _operations = require("./operations"),
  _rules = require("./rules");
let filledSsnByFieldRow = new WeakMap;
async function fillExplicitSsn(ssn, doc = document, isCancelled = () => false) {
  if (!ssn || !/^\d{9}$/.test(ssn) || isCancelled()) return false;
  let rules = (0, _rules.extractRules)(doc),
    ssnRuleGroups = ["SSN", "ConfirmSSN"].map(questionId => rules.filter(rule => rule.questionId === questionId));
  if (ssnRuleGroups.some(group => 1 !== group.length)) return false;
  let ssnRules = ssnRuleGroups.map(group => group[0]);
  if (ssnRules.every(_rules.isObfuscatedSsn)) return true;
  if (ssnRules.some(rule => {
    let input = rule.$input;
    return (0, _rules.isObfuscatedSsn)(rule)
      ? filledSsnByFieldRow.get(rule.$fieldRow) !== ssn
      : input.readOnly || input.disabled || !!input.value && input.value.replace(/[\s-]/g, "") !== ssn
  }))
    return false;
  for (let rule of ssnRules) {
    if (isCancelled()) return false;
    if (!rule.$input.value) {
      if (!await (0, _operations.writeTextValue)(rule, ssn)) return false;
      filledSsnByFieldRow.set(rule.$fieldRow, ssn)
    }
  }
  return ssnRules.every(_rules.hasValue)
}

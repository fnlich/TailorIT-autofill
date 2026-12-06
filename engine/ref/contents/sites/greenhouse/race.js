var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isGreenhouseRaceLabel", () => isGreenhouseRaceLabel),
  parcelHelpers.export(
    exports,
    "findGreenhouseRaceContainer",
    () => findGreenhouseRaceContainer
  ),
  parcelHelpers.export(
    exports,
    "isGreenhouseConditionalRaceRule",
    () => isGreenhouseConditionalRaceRule
  ),
  parcelHelpers.export(
    exports,
    "excludeGreenhouseConditionalRaceRules",
    () => excludeGreenhouseConditionalRaceRules
  );
var _xpath = require("~core/xpath"),
  _rulesContract = require("./rules-contract");
let getRaceLabelKeyword = _rulesContract.race.labelKeyword,
  getRaceContainerXpath = () => (0, _rulesContract.race).containerByKeywordXp(getRaceLabelKeyword());
function isGreenhouseRaceLabel(label) {
  return "string" == typeof label && label.toLowerCase().includes(getRaceLabelKeyword())
}
function findGreenhouseRaceContainer() {
  return (0, _xpath.getFirstOrderedNodeSafe)(getRaceContainerXpath(), document)
}
function isGreenhouseConditionalRaceRule(rule) {
  return isGreenhouseRaceLabel(rule?.label) && !rule?.$input
}
function excludeGreenhouseConditionalRaceRules(rules) {
  return rules.filter(rule => !isGreenhouseConditionalRaceRule(rule))
}

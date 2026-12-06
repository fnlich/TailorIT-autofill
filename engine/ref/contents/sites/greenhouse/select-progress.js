var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "hasGreenhouseCommittedSelectValue",
    () => hasGreenhouseCommittedSelectValue
  );
var _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _rulesContract = require("./rules-contract");
function hasGreenhouseCommittedSelectValue(rule) {
  if (rule.type !== _enums.FIELD_TYPE.SELECT && rule.type !== _enums.FIELD_TYPE.SEARCH) return false;
  let input = rule.$input;
  if (!input?.isConnected || "SELECT" === input.tagName) return false;
  let singleValueNodes = Array.from(input.querySelectorAll(`${(0, _rulesContract.reactSelect).singleValue()}, ${(0, _rulesContract.select2).chosen()}`)),
    multiValueLabelNodes = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.reactSelect).multiValueLabelXp(), input);
  return [...singleValueNodes, ...multiValueLabelNodes].some(node => !!node.textContent?.trim())
}

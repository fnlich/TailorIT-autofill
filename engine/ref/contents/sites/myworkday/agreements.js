var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isWorkdayAgreementInput", () => isWorkdayAgreementInput),
  parcelHelpers.export(exports, "getWorkdayAgreementState", () => getWorkdayAgreementState);
var _enums = require("~core/enums"),
  _rules = require("./rules"),
  _rulesContract = require("./rules-contract");
function isWorkdayAgreementInput(input) {
  return (0, _rulesContract.agreements).checkboxNames().includes(input.name)
    || (0, _rulesContract.agreements).checkboxAutomationIds()
      .includes(input.getAttribute?.("data-automation-id") ?? "")
}
function getWorkdayAgreementState(field) {
  return field.type === _enums.FIELD_TYPE.CHECKBOX
    && "$checkboxs" in field
    && 1 === field.$checkboxs.length
    && isWorkdayAgreementInput(field.$checkboxs[0])
    ? field.$checkboxs.every(_rules.isWorkdayInputSelected)
    : null
}

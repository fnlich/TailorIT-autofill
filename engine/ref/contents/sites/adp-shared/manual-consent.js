var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isOptionalAdpSmsConsentRule",
    () => isOptionalAdpSmsConsentRule
  );
var _enums = require("~core/enums");
function isOptionalAdpSmsConsentRule(rule) {
  if (rule.type !== _enums.FIELD_TYPE.CHECKBOX && rule.type !== _enums.FIELD_TYPE.RADIOGROUP || true === rule.required)
    return false;
  let input = rule.$input;
  if (!input) return false;
  let inputName = input.getAttribute?.("name");
  if ("_smsOptIn" === inputName || "smsOptIn" === inputName) return true;
  let formGroup = input.closest?.("adp-form-group[data-name]"),
    groupName = formGroup?.getAttribute("data-name");
  return "smsOptIn" === groupName || "_smsOptIn" === groupName
}

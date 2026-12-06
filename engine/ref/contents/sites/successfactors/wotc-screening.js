var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isSuccessFactorsWotcScreeningAttestation",
    () => isSuccessFactorsWotcScreeningAttestation
  ),
  parcelHelpers.export(
    exports,
    "hasSuccessFactorsWotcScreeningSelection",
    () => hasSuccessFactorsWotcScreeningSelection
  );
var _enums = require("~core/enums"),
  _fieldValidation = require("./field-validation");
function isSuccessFactorsWotcScreeningAttestation(rule) {
  return "i acknowledge that i have completed the wotc verification screening" === rule.label.toLowerCase().replace(/\s+/g, " ").trim().replace(/[\s:*]+$/, "")
}
function hasSuccessFactorsWotcScreeningSelection(rule) {
  if (rule.type !== _enums.FIELD_TYPE.SELECT) return false;
  let input = rule.$input;
  if (input?.tagName !== "INPUT"
    || "text" !== input.type
    || "combobox" !== input.getAttribute("role")
    || !input.isConnected
    || input.disabled
    || input.matches(":disabled")
    || !input.getClientRects().length
    || "true" === input.getAttribute("aria-disabled")
    || "Yes" !== input.value && "No" !== input.value
    || input.value !== input.title
    || !input.checkValidity()
    || (0, _fieldValidation.hasSuccessFactorsFieldValidationError)(input))
    return false;
  let picklistCell = input.closest("#picklist_cust_WOTCAck")?.parentElement;
  if (picklistCell?.tagName !== "TD") return false;
  let hiddenInputs = picklistCell.querySelectorAll(':scope > input[type="hidden"][id="tor__fcust_WOTCAck"][name="tor__fcust_WOTCAck"]');
  return 1 === hiddenInputs.length && hiddenInputs[0].isConnected && !!hiddenInputs[0].value.trim()
}

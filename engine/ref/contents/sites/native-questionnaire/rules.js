var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "visible", () => visible),
  parcelHelpers.export(exports, "hasValue", () => hasValue);
var _enums = require("~core/enums");
function visible(element) {
  return element.getClientRects().length > 0
    && "hidden" !== getComputedStyle(element).visibility
    && !element.closest('[hidden], [aria-hidden="true"]')
}
function hasValue(rule) {
  return rule.type === _enums.FIELD_TYPE.RADIOGROUP || rule.type === _enums.FIELD_TYPE.CHECKBOX
    ? !!rule.$checkboxs?.some(checkbox => checkbox.checked)
    : !!rule.$input?.value?.trim()
}

var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "prepareWorkdayBooleanCheckbox",
    () => prepareWorkdayBooleanCheckbox
  ),
  parcelHelpers.export(
    exports,
    "forgetCommittedWorkdayBooleanCheckbox",
    () => forgetCommittedWorkdayBooleanCheckbox
  ),
  parcelHelpers.export(
    exports,
    "rememberCommittedWorkdayBooleanCheckbox",
    () => rememberCommittedWorkdayBooleanCheckbox
  ),
  parcelHelpers.export(
    exports,
    "hasCommittedWorkdayBooleanValue",
    () => hasCommittedWorkdayBooleanValue
  );
var _enums = require("~core/enums");
let committedBooleanCheckboxes = new WeakMap;
function prepareWorkdayBooleanCheckbox(rule, targetChecked) {
  if (1 !== rule.$checkboxs.length) return null;
  let checkbox = rule.$checkboxs[0];
  if ("checkbox" !== checkbox.type) return null;
  let initialOwnerDocument = checkbox.ownerDocument,
    initialForm = checkbox.form,
    initialId = checkbox.id,
    initialName = checkbox.name,
    initialLabel = rule.label,
    initialOptionsJson = JSON.stringify(rule.options ?? []),
    isCurrent = () => 1 === rule.$checkboxs.length
      && rule.$checkboxs[0] === checkbox
      && checkbox.isConnected
      && checkbox.ownerDocument === initialOwnerDocument
      && checkbox.form === initialForm
      && "checkbox" === checkbox.type
      && checkbox.id === initialId
      && checkbox.name === initialName
      && rule.label === initialLabel
      && JSON.stringify(rule.options ?? []) === initialOptionsJson
      && !checkbox.disabled
      && !checkbox.matches(":disabled")
      && !checkbox.readOnly
      && "true" !== checkbox.getAttribute("aria-disabled"),
    hasValue = () => {
      if (!isCurrent()
        || rule.required && !checkbox.checked
        || "true" === checkbox.getAttribute("aria-invalid")
        || "true" === checkbox.getAttribute("data-ti-workday-forced-checkbox")
        || !checkbox.checkValidity())
        return false;
      for (let element of [checkbox, checkbox.parentElement]) {
        let ariaChecked = element?.getAttribute("aria-checked");
        if (null != ariaChecked && ariaChecked !== String(checkbox.checked)) return false
      }
      return true
    };
  return {
    isCurrent: isCurrent,
    hasValue: hasValue,
    matchesTarget: () => hasValue() && checkbox.checked === targetChecked
  }
}
function forgetCommittedWorkdayBooleanCheckbox(rule) {
  committedBooleanCheckboxes.delete(rule)
}
function rememberCommittedWorkdayBooleanCheckbox(rule, checkboxState) {
  committedBooleanCheckboxes.set(rule, checkboxState)
}
function hasCommittedWorkdayBooleanValue(rule) {
  if (rule.type === _enums.FIELD_TYPE.CHECKBOX) return committedBooleanCheckboxes.get(rule)?.hasValue()
}

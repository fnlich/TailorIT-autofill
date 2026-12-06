var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField);
var _delay = require("~utils/delay");
function isCheckboxEnabled(element) {
  return !!element?.isConnected
    && !element.matches(":disabled")
    && !("readOnly" in element && element.readOnly)
    && "true" !== element.getAttribute("aria-disabled")
    && ("INPUT" === element.tagName || !element.closest("fieldset:disabled"))
}
function isCheckboxChecked(checkbox) {
  return "checked" in checkbox ? !!checkbox.checked : !!checkbox.querySelector(".gh-widget-checkbox-checked")
}
async function fillCheckboxField(rule, values) {
  let targetOption = values?.[0]?.replace(/\s+/g, " ").trim().toLowerCase();
  if (!targetOption) return false;
  let matchedOptions = rule.options.map((option, index) => ({ option: option, index: index }))
    .filter(({ option: option }) => option.toLowerCase() === targetOption);
  if (1 !== matchedOptions.length) return false;
  let checkboxes = rule.$checkboxs,
    targetCheckbox = checkboxes?.[matchedOptions[0].index];
  if (!targetCheckbox || checkboxes.some(checkbox => !isCheckboxEnabled(checkbox))) return false;
  for (let checkbox of checkboxes) {
    let shouldBeChecked = checkbox === targetCheckbox;
    isCheckboxChecked(checkbox) !== shouldBeChecked && (checkbox.click(), await (0, _delay.delay)(100))
  }
  return checkboxes.every(checkbox => isCheckboxEnabled(checkbox) && isCheckboxChecked(checkbox) === (checkbox === targetCheckbox))
}

var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isIcimsNativeMultiSelect", () => isIcimsNativeMultiSelect),
  parcelHelpers.export(
    exports,
    "hasIcimsCommittedNativeMultiSelect",
    () => hasIcimsCommittedNativeMultiSelect
  ),
  parcelHelpers.export(exports, "fillIcimsNativeMultiSelect", () => fillIcimsNativeMultiSelect);
var _utils = require("./utils");
function isIcimsNativeMultiSelect(element) {
  let select = element;
  return select?.tagName === "SELECT" && true === select.multiple
}
function isUsableNativeMultiSelect(element) {
  return isIcimsNativeMultiSelect(element)
    && element.isConnected
    && !element.disabled
    && !element.matches(':disabled, [aria-disabled="true"]')
    && (0, _utils.isVisibleIcimsElement)(element)
}
function isSelectableOption(option) {
  return !option.disabled
    && !option.parentElement?.matches("optgroup:disabled")
    && !!(0, _utils.normalizeIcimsWhitespace)(option.value)
    && !(0, _utils.isIcimsPlaceholderSelectOptionText)(option.text)
}
function findSelectedHiddenInput(select) {
  let fieldRow = select.closest(".iCIMS_FieldRow, .iCIMS_TableRow");
  if (!fieldRow || !select.id) return null;
  let hiddenInputs = Array.from(fieldRow.querySelectorAll('input[type="hidden"]'))
    .filter(input => input.id === `${select.id}_Selected` || select.name && input.name === `${select.name}_Selected`);
  return hiddenInputs.length > 1 ? undefined : hiddenInputs[0] || null
}
function isMultiSelectCommitted(select, expectedOptions) {
  if (!isUsableNativeMultiSelect(select)
    || false === select.validity.valid
    || "true" === select.getAttribute("aria-invalid")) return false;
  let selectedOptions = Array.from(select.selectedOptions);
  if (!selectedOptions.length
    || new Set(selectedOptions.map(option => option.value)).size !== selectedOptions.length
    || selectedOptions.some(option => !isSelectableOption(option) || !Array.from(select.options).includes(option))
    || expectedOptions
      && (selectedOptions.length !== expectedOptions.length
        || expectedOptions.some(expectedOption => !selectedOptions.includes(expectedOption))))
    return false;
  let hiddenInput = findSelectedHiddenInput(select);
  if (undefined === hiddenInput || hiddenInput?.disabled) return false;
  let form = select.form;
  if (form?.id === "profileForm"
    && form.querySelector('input#eeop_form_submit_i[type="submit"], button#eeop_form_submit_i[type="submit"], input#cp_form_submit_i[type="submit"], button#cp_form_submit_i[type="submit"]')?.form === form
    && select.classList.contains("iCIMS_Forms_MultiSelect")
    && "1" !== select.getAttribute("icimsdropdown-enabled")
    && select.name
    && 1 === Array.from(form.elements).filter(formElement => formElement.getAttribute("name") === select.name).length)
    return true;
  if (hiddenInput) {
    let committedValues;
    let hiddenValue = (0, _utils.normalizeIcimsWhitespace)(hiddenInput.value),
      selectedValues = selectedOptions.map(option => option.value);
    if (1 === selectedValues.length && hiddenValue === selectedValues[0]) return true;
    if (selectedValues.some(selectedValue => !/^[A-Za-z0-9_-]{1,128}$/.test(selectedValue))) return false;
    if (hiddenValue.startsWith("["))
      try {
        let parsedValues = JSON.parse(hiddenValue);
        if (!Array.isArray(parsedValues)
          || parsedValues.some(item => "string" != typeof item && !("number" == typeof item && Number.isFinite(item))))
          return false;
        committedValues = parsedValues.map(String)
      } catch {
        return false
      }
    else {
      if (!/^[A-Za-z0-9_-]+(?:\s*[,;|]\s*[A-Za-z0-9_-]+)*$/.test(hiddenValue)) return false;
      committedValues = hiddenValue.split(/\s*[,;|]\s*/)
    }
    if (committedValues.length !== selectedOptions.length
      || selectedOptions.some(option => !committedValues.includes(option.value))) return false
  }
  return true
}
function hasIcimsCommittedNativeMultiSelect(element) {
  return isMultiSelectCommitted(element)
}
async function fillIcimsNativeMultiSelect(select, value) {
  if (!isUsableNativeMultiSelect(select)) return false;
  let targetValues = (Array.isArray(value) ? value : [value]).map(rawValue => "string" == typeof rawValue || "number" == typeof rawValue ? (0, _utils.normalizeIcimsWhitespace)(String(rawValue)) : "");
  if (!targetValues.length || targetValues.some(normalizedValue => !normalizedValue)) return false;
  let options = Array.from(select.options), targetOptions = [];
  for (let targetValue of targetValues) {
    let selectableOptions = options.filter(isSelectableOption),
      valueMatches = selectableOptions.filter(option => (0, _utils.normalizeIcimsWhitespace)(option.value) === targetValue),
      matchingOptions = valueMatches.length
        ? valueMatches
        : selectableOptions.filter(option => [option.text, option.title].some(optionText => (0, _utils.normalizeIcimsWhitespace)(optionText) === targetValue));
    if (1 !== matchingOptions.length) return false;
    targetOptions.includes(matchingOptions[0]) || targetOptions.push(matchingOptions[0])
  }
  if (new Set(targetOptions.map(option => option.value)).size !== targetOptions.length) return false;
  if (isMultiSelectCommitted(select, targetOptions)) return true;
  let previouslySelectedOptions = options.filter(option => option.selected);
  for (let option of options) option.selected = targetOptions.includes(option);
  select.dispatchEvent(new Event("input", { bubbles: true })),
    select.dispatchEvent(new Event("change", { bubbles: true }));
  let deadline = Date.now() + 500;
  for (;;) {
    if (isMultiSelectCommitted(select, targetOptions)) return true;
    if (Date.now() >= deadline || !isUsableNativeMultiSelect(select)) break;
    await new Promise(resolve => setTimeout(resolve, 25))
  }
  for (let option of options)
    Array.from(select.options).includes(option) && (option.selected = previouslySelectedOptions.includes(option));
  return select.isConnected
    && (select.dispatchEvent(new Event("input", { bubbles: true })),
      select.dispatchEvent(new Event("change", { bubbles: true }))),
    false
}

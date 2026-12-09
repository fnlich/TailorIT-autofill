import { isVisibleIcimsElement, normalizeIcimsWhitespace, isIcimsPlaceholderSelectOptionText } from "./utils";
export function isIcimsNativeMultiSelect(element) {
  const select = element;
  return select?.tagName === "SELECT" && select.multiple === true;
}
function isUsableNativeMultiSelect(element) {
  return isIcimsNativeMultiSelect(element) && element.isConnected && !element.disabled && !element.matches(':disabled, [aria-disabled="true"]') && isVisibleIcimsElement(element);
}
function isSelectableOption(option) {
  return !option.disabled && !option.parentElement?.matches("optgroup:disabled") && !!normalizeIcimsWhitespace(option.value) && !isIcimsPlaceholderSelectOptionText(option.text);
}
function findSelectedHiddenInput(select) {
  const fieldRow = select.closest(".iCIMS_FieldRow, .iCIMS_TableRow");
  if (!fieldRow || !select.id) return null;
  const hiddenInputs = Array.from(fieldRow.querySelectorAll('input[type="hidden"]')).filter(input => input.id === `${select.id}_Selected` || select.name && input.name === `${select.name}_Selected`);
  return hiddenInputs.length > 1 ? undefined : hiddenInputs[0] || null;
}
function isMultiSelectCommitted(select, expectedOptions?) {
  if (!isUsableNativeMultiSelect(select) || select.validity.valid === false || select.getAttribute("aria-invalid") === "true") return false;
  const selectedOptions = Array.from(select.selectedOptions);
  if (!selectedOptions.length || new Set(selectedOptions.map(option => option.value)).size !== selectedOptions.length || selectedOptions.some(option => !isSelectableOption(option) || !Array.from(select.options).includes(option)) || expectedOptions && (selectedOptions.length !== expectedOptions.length || expectedOptions.some(expectedOption => !selectedOptions.includes(expectedOption)))) return false;
  const hiddenInput = findSelectedHiddenInput(select);
  if (hiddenInput === undefined || hiddenInput?.disabled) return false;
  const form = select.form;
  if (form?.id === "profileForm" && form.querySelector('input#eeop_form_submit_i[type="submit"], button#eeop_form_submit_i[type="submit"], input#cp_form_submit_i[type="submit"], button#cp_form_submit_i[type="submit"]')?.form === form && select.classList.contains("iCIMS_Forms_MultiSelect") && select.getAttribute("icimsdropdown-enabled") !== "1" && select.name && Array.from(form.elements).filter(formElement => formElement.getAttribute("name") === select.name).length === 1) return true;
  if (hiddenInput) {
    let committedValues;
    const hiddenValue = normalizeIcimsWhitespace(hiddenInput.value);
    const selectedValues = selectedOptions.map(option => option.value);
    if (selectedValues.length === 1 && hiddenValue === selectedValues[0]) return true;
    if (selectedValues.some(selectedValue => !/^[A-Za-z0-9_-]{1,128}$/.test(selectedValue))) return false;
    if (hiddenValue.startsWith("[")) try {
      const parsedValues = JSON.parse(hiddenValue);
      if (!Array.isArray(parsedValues) || parsedValues.some(item => typeof item !== "string" && !(typeof item === "number" && Number.isFinite(item)))) return false;
      committedValues = parsedValues.map(String);
    } catch {
      return false;
    } else {
      if (!/^[A-Za-z0-9_-]+(?:\s*[,;|]\s*[A-Za-z0-9_-]+)*$/.test(hiddenValue)) return false;
      committedValues = hiddenValue.split(/\s*[,;|]\s*/);
    }
    if (committedValues.length !== selectedOptions.length || selectedOptions.some(option => !committedValues.includes(option.value))) return false;
  }
  return true;
}
export function hasIcimsCommittedNativeMultiSelect(element) {
  return isMultiSelectCommitted(element);
}
export async function fillIcimsNativeMultiSelect(select, value) {
  if (!isUsableNativeMultiSelect(select)) return false;
  const targetValues = (Array.isArray(value) ? value : [value]).map(rawValue => typeof rawValue === "string" || typeof rawValue === "number" ? normalizeIcimsWhitespace(String(rawValue)) : "");
  if (!targetValues.length || targetValues.some(normalizedValue => !normalizedValue)) return false;
  const options = Array.from(select.options);
  const targetOptions = [];
  for (const targetValue of targetValues) {
    const selectableOptions = options.filter(isSelectableOption);
    const valueMatches = selectableOptions.filter(option => normalizeIcimsWhitespace(option.value) === targetValue);
    const matchingOptions = valueMatches.length ? valueMatches : selectableOptions.filter(option => [option.text, option.title].some(optionText => normalizeIcimsWhitespace(optionText) === targetValue));
    if (matchingOptions.length !== 1) return false;
    if (!targetOptions.includes(matchingOptions[0])) targetOptions.push(matchingOptions[0]);
  }
  if (new Set(targetOptions.map(option => option.value)).size !== targetOptions.length) return false;
  if (isMultiSelectCommitted(select, targetOptions)) return true;
  const previouslySelectedOptions = options.filter(option => option.selected);
  for (const option of options) option.selected = targetOptions.includes(option);
  select.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  select.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  const deadline = Date.now() + 500;
  for (;;) {
    if (isMultiSelectCommitted(select, targetOptions)) return true;
    if (Date.now() >= deadline || !isUsableNativeMultiSelect(select)) break;
    await new Promise(resolve => setTimeout(resolve, 25));
  }
  for (const option of options) if (Array.from(select.options).includes(option)) option.selected = previouslySelectedOptions.includes(option);
  if (select.isConnected) {
    select.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    select.dispatchEvent(new Event("change", {
      bubbles: true
    }));
  }
  return false;
}

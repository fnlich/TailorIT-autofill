import { FIELD_TYPE } from "../../constants/core-enums";
import { normalizeFieldLabel } from "../../utils/field-label";
import { isIcimsPlaceholderSelectOptionText, getMonthNumber } from "./utils";
function isInteractiveElement(element) {
  return element.isConnected && !element.matches?.(':disabled, [aria-disabled="true"]') && !element.closest?.('[hidden], [inert], [aria-hidden="true"], .iCIMS_NoDisplay');
}
function isElementValid(element) {
  return element.validity?.valid === true && element.getAttribute?.("aria-invalid") !== "true";
}
export function hasIcimsCommittedSelect(select) {
  if (!isInteractiveElement(select) || !isElementValid(select)) return false;
  const selectedOptions = Array.from(select.selectedOptions);
  return selectedOptions.length > 0 && selectedOptions.every(option => !!option.value.trim() && !option.disabled && !option.closest?.("optgroup:disabled") && !isIcimsPlaceholderSelectOptionText(option.text) && !/^loading(?:\.{0,3}|\u2026)?$/i.test(option.text.trim()));
}
function isValidCalendarDate(year, month, day) {
  if (!/^\d{4}$/.test(year) || !/^\d{1,2}$/.test(month) || !/^\d{1,2}$/.test(day)) return false;
  const date = new Date(0);
  date.setUTCFullYear(Number(year), Number(month) - 1, Number(day));
  return Number(year) > 0 && date.getUTCFullYear() === Number(year) && date.getUTCMonth() === Number(month) - 1 && date.getUTCDate() === Number(day);
}
export function readIcimsCommittedValue(field) {
  const input = field.$input;
  if (input && isInteractiveElement(input)) {
    if (field.type === FIELD_TYPE.DATE) {
      const dateParts = input.matches?.("input,select") ? [input] : Array.from(input.querySelectorAll('input:not([type="hidden"]),select'));
      if (!dateParts.length || dateParts.some(part => !isInteractiveElement(part))) return;
      if (dateParts.some(part => !isElementValid(part))) return false;
      const selectParts = dateParts.filter(part => part.tagName === "SELECT");
      const yearInput = dateParts.find(part => part.tagName === "INPUT");
      if (selectParts.length) {
        if (selectParts.some(partSelect => !hasIcimsCommittedSelect(partSelect)) || !yearInput?.value.trim()) return false;
        if (selectParts.length > 2) return;
        const monthNumber = getMonthNumber(selectParts[0].selectedOptions[0]?.text || selectParts[0].value);
        const dayValue = selectParts[1]?.value || "1";
        return isValidCalendarDate(yearInput.value.trim(), monthNumber, dayValue);
      }
      if (yearInput && !input.matches?.("input") && /^\d{4}$/.test(yearInput.value.trim())) return Number(yearInput.value) > 0;
      const dateText = (yearInput?.value || input.value || "").trim();
      const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(dateText);
      const usMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(dateText);
      return isoMatch ? isValidCalendarDate(isoMatch[1], isoMatch[2], isoMatch[3]) : !!usMatch && isValidCalendarDate(usMatch[3], usMatch[1], usMatch[2]);
    }
    if (field.type === FIELD_TYPE.RADIOGROUP || field.type === FIELD_TYPE.CHECKBOX) {
      const choiceInput = input;
      if (!["radio", "checkbox"].includes(choiceInput.type)) return;
      const groupInputs = field.type === FIELD_TYPE.CHECKBOX && "$checkboxs" in field && Array.isArray(field.$checkboxs) ? field.$checkboxs : choiceInput.name ? Array.from(choiceInput.ownerDocument.querySelectorAll('input[type="radio"]')).filter(radio => radio.name === choiceInput.name && radio.form === choiceInput.form) : [choiceInput];
      const visibleInputs = groupInputs.filter(groupInput => isInteractiveElement(groupInput));
      if (field.type === FIELD_TYPE.CHECKBOX && visibleInputs.length === 8 && visibleInputs[0].id === "icims_f_Veteranmilitary" && visibleInputs[7].id === "icims_f_VeteranNotProVet") {
        const veteranGroupStates = [visibleInputs[0].checked, visibleInputs.slice(1, 6).some(protectedVeteranInput => protectedVeteranInput.checked), visibleInputs[6].checked, visibleInputs[7].checked];
        if (veteranGroupStates.filter(Boolean).length !== 1 || visibleInputs[1].checked && !visibleInputs.slice(2, 6).some(protectedVeteranSubtype => protectedVeteranSubtype.checked)) return false;
      }
      return visibleInputs.length ? visibleInputs.some(groupInput => groupInput.checked) && visibleInputs.every(isElementValid) : undefined;
    }
    if (input.tagName === "SELECT") return hasIcimsCommittedSelect(input);
    if (input.tagName === "INPUT" || input.tagName === "TEXTAREA") {
      const textInput = input;
      if (input.tagName === "INPUT" && ["hidden", "file", "password", "radio", "checkbox"].includes(textInput.type) || input.matches?.('.dropdown-search, [role="combobox"]')) return;
      return isElementValid(textInput) && !!textInput.value.trim();
    }
  }
}
export function reconcileIcimsNativeFieldProgress(fields, progressTracker) {
  const fieldsByLabel = new Map();
  const indexFields = fieldList => {
    for (const field of fieldList) {
      if (field.type === FIELD_TYPE.EDUCATION || field.type === FIELD_TYPE.EMPLOYMENT) continue;
      if (field.type === FIELD_TYPE.SECTION && "children" in field) {
        indexFields(field.children);
        continue;
      }
      const labelKey = normalizeFieldLabel(field.label);
      const labelFields = fieldsByLabel.get(labelKey) || [];
      if (!labelFields.some(existingField => existingField.$input === field.$input)) labelFields.push(field);
      fieldsByLabel.set(labelKey, labelFields);
    }
  };
  indexFields(fields);
  let hasChanged = false;
  for (const requiredStatus of progressTracker.fieldStatus.fieldRequiredStatus) {
    const labelKey = normalizeFieldLabel(requiredStatus.label);
    const matchingFields = fieldsByLabel.get(labelKey);
    if (!matchingFields?.length) continue;
    const committedValues = matchingFields.map(readIcimsCommittedValue);
    if (committedValues.some(committedValue => committedValue === undefined)) continue;
    const isCommitted = committedValues.every(Boolean);
    const isMarkedFilled = progressTracker.fieldStatus.filledFields.some(filledLabel => normalizeFieldLabel(filledLabel) === labelKey);
    const isMarkedMissing = progressTracker.fieldStatus.missingFields.some(missingLabel => normalizeFieldLabel(missingLabel) === labelKey);
    if (!(isCommitted === isMarkedFilled && (isCommitted || isMarkedMissing))) {
      if (isCommitted) progressTracker.updateFilledProgress(requiredStatus.label);else progressTracker.updateMissedProgress(requiredStatus.label);
      hasChanged = true;
    }
  }
  if (hasChanged) progressTracker.syncProgress();
}

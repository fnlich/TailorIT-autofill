var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "hasIcimsCommittedSelect", () => hasIcimsCommittedSelect),
  parcelHelpers.export(exports, "readIcimsCommittedValue", () => readIcimsCommittedValue),
  parcelHelpers.export(
    exports,
    "reconcileIcimsNativeFieldProgress",
    () => reconcileIcimsNativeFieldProgress
  );
var _enums = require("~core/enums"),
  _fieldLabel = require("~utils/fieldLabel"),
  _utils = require("./utils");
function isInteractiveElement(element) {
  return element.isConnected
    && !element.matches?.(':disabled, [aria-disabled="true"]')
    && !element.closest?.('[hidden], [inert], [aria-hidden="true"], .iCIMS_NoDisplay')
}
function isElementValid(element) {
  return element.validity?.valid === true && element.getAttribute?.("aria-invalid") !== "true"
}
function hasIcimsCommittedSelect(select) {
  if (!isInteractiveElement(select) || !isElementValid(select)) return false;
  let selectedOptions = Array.from(select.selectedOptions);
  return selectedOptions.length > 0
    && selectedOptions.every(option => !!option.value.trim()
      && !option.disabled
      && !option.closest?.("optgroup:disabled")
      && !(0, _utils.isIcimsPlaceholderSelectOptionText)(option.text)
      && !/^loading(?:\.{0,3}|\u2026)?$/i.test(option.text.trim()))
}
function isValidCalendarDate(year, month, day) {
  if (!/^\d{4}$/.test(year) || !/^\d{1,2}$/.test(month) || !/^\d{1,2}$/.test(day)) return false;
  let date = new Date(0);
  return date.setUTCFullYear(Number(year), Number(month) - 1, Number(day)),
    Number(year) > 0
      && date.getUTCFullYear() === Number(year)
      && date.getUTCMonth() === Number(month) - 1
      && date.getUTCDate() === Number(day)
}
function readIcimsCommittedValue(field) {
  let input = field.$input;
  if (input && isInteractiveElement(input)) {
    if (field.type === _enums.FIELD_TYPE.DATE) {
      let dateParts = input.matches?.("input,select")
        ? [input]
        : Array.from(input.querySelectorAll('input:not([type="hidden"]),select'));
      if (!dateParts.length || dateParts.some(part => !isInteractiveElement(part))) return;
      if (dateParts.some(part => !isElementValid(part))) return false;
      let selectParts = dateParts.filter(part => "SELECT" === part.tagName),
        yearInput = dateParts.find(part => "INPUT" === part.tagName);
      if (selectParts.length) {
        if (selectParts.some(partSelect => !hasIcimsCommittedSelect(partSelect)) || !yearInput?.value.trim()) return false;
        if (selectParts.length > 2) return;
        let monthNumber = (0, _utils.getMonthNumber)(selectParts[0].selectedOptions[0]?.text || selectParts[0].value),
          dayValue = selectParts[1]?.value || "1";
        return isValidCalendarDate(yearInput.value.trim(), monthNumber, dayValue)
      }
      if (yearInput && !input.matches?.("input") && /^\d{4}$/.test(yearInput.value.trim())) return Number(yearInput.value) > 0;
      let dateText = (yearInput?.value || input.value || "").trim(),
        isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(dateText),
        usMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(dateText);
      return isoMatch
        ? isValidCalendarDate(isoMatch[1], isoMatch[2], isoMatch[3])
        : !!usMatch && isValidCalendarDate(usMatch[3], usMatch[1], usMatch[2])
    }
    if (field.type === _enums.FIELD_TYPE.RADIOGROUP || field.type === _enums.FIELD_TYPE.CHECKBOX) {
      let choiceInput = input;
      if (!["radio", "checkbox"].includes(choiceInput.type)) return;
      let groupInputs = field.type === _enums.FIELD_TYPE.CHECKBOX && "$checkboxs" in field && Array.isArray(field.$checkboxs)
          ? field.$checkboxs
          : choiceInput.name
            ? Array.from(choiceInput.ownerDocument.querySelectorAll('input[type="radio"]'))
              .filter(radio => radio.name === choiceInput.name && radio.form === choiceInput.form)
            : [choiceInput],
        visibleInputs = groupInputs.filter(groupInput => isInteractiveElement(groupInput));
      if (field.type === _enums.FIELD_TYPE.CHECKBOX
        && 8 === visibleInputs.length
        && "icims_f_Veteranmilitary" === visibleInputs[0].id
        && "icims_f_VeteranNotProVet" === visibleInputs[7].id) {
        let veteranGroupStates = [
          visibleInputs[0].checked,
          visibleInputs.slice(1, 6).some(protectedVeteranInput => protectedVeteranInput.checked),
          visibleInputs[6].checked,
          visibleInputs[7].checked
        ];
        if (1 !== veteranGroupStates.filter(Boolean).length
          || visibleInputs[1].checked
            && !visibleInputs.slice(2, 6).some(protectedVeteranSubtype => protectedVeteranSubtype.checked)) return false
      }
      return visibleInputs.length
        ? visibleInputs.some(groupInput => groupInput.checked) && visibleInputs.every(isElementValid)
        : undefined
    }
    if ("SELECT" === input.tagName) return hasIcimsCommittedSelect(input);
    if ("INPUT" === input.tagName || "TEXTAREA" === input.tagName) {
      let textInput = input;
      if ("INPUT" === input.tagName && ["hidden", "file", "password", "radio", "checkbox"].includes(textInput.type)
        || input.matches?.('.dropdown-search, [role="combobox"]'))
        return;
      return isElementValid(textInput) && !!textInput.value.trim()
    }
  }
}
function reconcileIcimsNativeFieldProgress(fields, progressTracker) {
  let fieldsByLabel = new Map,
    indexFields = fieldList => {
      for (let field of fieldList) {
        if (field.type === _enums.FIELD_TYPE.EDUCATION || field.type === _enums.FIELD_TYPE.EMPLOYMENT) continue;
        if (field.type === _enums.FIELD_TYPE.SECTION && "children" in field) {
          indexFields(field.children);
          continue
        }
        let labelKey = (0, _fieldLabel.normalizeFieldLabel)(field.label),
          labelFields = fieldsByLabel.get(labelKey) || [];
        labelFields.some(existingField => existingField.$input === field.$input) || labelFields.push(field),
          fieldsByLabel.set(labelKey, labelFields)
      }
    };
  indexFields(fields);
  let hasChanged = false;
  for (let requiredStatus of progressTracker.fieldStatus.fieldRequiredStatus) {
    let labelKey = (0, _fieldLabel.normalizeFieldLabel)(requiredStatus.label),
      matchingFields = fieldsByLabel.get(labelKey);
    if (!matchingFields?.length) continue;
    let committedValues = matchingFields.map(readIcimsCommittedValue);
    if (committedValues.some(committedValue => undefined === committedValue)) continue;
    let isCommitted = committedValues.every(Boolean),
      isMarkedFilled = progressTracker.fieldStatus.filledFields.some(filledLabel => (0, _fieldLabel.normalizeFieldLabel)(filledLabel) === labelKey),
      isMarkedMissing = progressTracker.fieldStatus.missingFields.some(missingLabel => (0, _fieldLabel.normalizeFieldLabel)(missingLabel) === labelKey);
    isCommitted === isMarkedFilled && (isCommitted || isMarkedMissing)
      || (isCommitted
        ? progressTracker.updateFilledProgress(requiredStatus.label)
        : progressTracker.updateMissedProgress(requiredStatus.label),
        hasChanged = true)
  }
  hasChanged && progressTracker.syncProgress()
}

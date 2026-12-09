import { isExactChoiceMatch, findExactChoice } from "../../fill/methods/choice-match";
import { fetchPdfAsBlob } from "../../fill/methods/answer";
import { uploadFiles } from "../../fill/methods/dom";
import { getOrderedNodesSafe } from "../../core/xpath";
import { resolvePhoneCountryIso2, getCountryByIso2, getDialCodeDigits, toNationalPhoneValue } from "../../core/phone-country-code/index";
import getTargetOrTimeout from "../../utils/get-target-or-timeout";
import { delay } from "../../utils/delay";
import { isTeamtailorResumeUploadCommitted } from "./resume-upload";
import { isTeamtailorLocationInput, fillTeamtailorLocation } from "./location";
import { getSelectedTeamtailorPhoneCountryLabel, findTeamtailorPhoneCountryOption, getTeamtailorPhoneCountryOptionLabel } from "./phone-country-code";
function isValidCalendarDate(year, month, day) {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}
function formatIsoDate(year, month, day) {
  return isValidCalendarDate(year, month, day) ? `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}` : "";
}
export function normalizeTeamtailorDateInputValue(value, now = new Date()) {
  const trimmedValue = value.trim();
  if (!trimmedValue) return "";
  if (/^immediately[.!]?$/i.test(trimmedValue)) return formatIsoDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
  const isoMatch = trimmedValue.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/);
  if (isoMatch) return formatIsoDate(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
  const numericMatch = trimmedValue.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/);
  if (numericMatch) return formatIsoDate(Number(numericMatch[3]), Number(numericMatch[1]), Number(numericMatch[2]));
  const longDateMatch = trimmedValue.match(/^(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/i);
  if (longDateMatch) {
    const monthNumber = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"].indexOf(longDateMatch[1].toLowerCase()) + 1;
    return formatIsoDate(Number(longDateMatch[3]), monthNumber, Number(longDateMatch[2]));
  }
  return "";
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const uploadFields = document.querySelectorAll('#upload_resume_field[data-controller~="forms--inputs--upload"]');
  if (uploadFields.length !== 1) return;
  const uploadField = uploadFields[0];
  if (uploadField.querySelector('[data-controller~="forms--inputs--upload-preview"]')) return;
  const fileInput = uploadField.querySelector('input[type="file"][id="candidate_resume_remote_url"]');
  if (!fileInput) return;
  await uploadFiles(fileInput, await fetchPdfAsBlob(resumeInfo), () => {}, () => {}, "Resume/CV");
  const isCommitted = await getTargetOrTimeout(() => !!isTeamtailorResumeUploadCommitted(uploadField) || null, () => false, 200);
  if (isCommitted) {
    updateFieldRequiredStatus({
      label: "Resume/CV",
      required: uploadField.getAttribute("data-forms--inputs--upload-required-value") === "true"
    });
    updateFilledProgress("Resume/CV");
  }
}
export async function removeResume() {
  const uploadFields = document.querySelectorAll('#upload_resume_field[data-controller~="forms--inputs--upload"]');
  if (uploadFields.length !== 1) return;
  const uploadField = uploadFields[0];
  const removeButtons = uploadField.querySelectorAll<HTMLButtonElement>('[data-controller~="forms--inputs--upload-preview"][data-forms--inputs--upload-preview-name-value="resume_remote_url"] button[data-dz-remove]');
  if (!(removeButtons.length !== 1 || removeButtons[0].disabled)) {
    removeButtons[0].click();
    await getTargetOrTimeout(() => !uploadField.querySelector('[data-controller~="forms--inputs--upload-preview"]') || null, () => false, 10);
  }
}
function isEditable(element) {
  return !!element?.isConnected && !element.disabled && !element.readOnly && !element.matches(":disabled");
}
function fillRangeInput(rangeInput, value) {
  const numberProbe = rangeInput.ownerDocument.createElement("input");
  numberProbe.type = "number";
  numberProbe.min = rangeInput.min || "0";
  numberProbe.max = rangeInput.max || "100";
  numberProbe.step = rangeInput.step || "1";
  numberProbe.value = value.trim();
  if (!numberProbe.value || !numberProbe.validity.valid) return false;
  const rangeController = rangeInput.closest('[data-controller~="forms--inputs--range"]');
  rangeInput.value = numberProbe.value;
  rangeInput.dispatchEvent(new Event("input", {
    bubbles: true,
    composed: true
  }));
  rangeInput.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  if (!isEditable(rangeInput) || rangeInput.valueAsNumber !== numberProbe.valueAsNumber) return false;
  if (rangeController?.hasAttribute("data-forms--inputs--range-changed-value")) {
    const valueLabel = rangeController.querySelector('[data-forms--inputs--range-target="value"]');
    const numberInput = rangeController.querySelector('[data-forms--inputs--range-target="nrInput"]');
    if (valueLabel) valueLabel.textContent = rangeInput.value;
    if (numberInput) numberInput.value = rangeInput.value;
    rangeController.setAttribute("data-forms--inputs--range-changed-value", "true");
  }
  return true;
}
function isPhoneValueMatch(actualValue, expectedValue, phoneCountryCode) {
  const normalizedActual = actualValue.replace(/[\s().-]/g, "");
  const normalizedExpected = expectedValue.replace(/[\s().-]/g, "");
  if (normalizedActual === normalizedExpected) return true;
  const countryIso2 = resolvePhoneCountryIso2({
    answer: phoneCountryCode
  });
  const country = countryIso2 ? getCountryByIso2(countryIso2) : undefined;
  const dialCodeDigits = getDialCodeDigits(phoneCountryCode);
  return !!country && (!dialCodeDigits || dialCodeDigits === country.dialCode) && /^\d+$/.test(normalizedExpected) && normalizedActual === `+${country.dialCode}${normalizedExpected}`;
}
export async function fillInputTextField(input, value, phoneCountryCode) {
  if (!isEditable(input)) return false;
  if (input instanceof HTMLInputElement && input.type === "range") return fillRangeInput(input, value);
  if (input instanceof HTMLInputElement && isTeamtailorLocationInput(input)) return fillTeamtailorLocation(input, value);
  const isDateInput = input instanceof HTMLInputElement && input.type === "date";
  if (isDateInput) {
    const normalizedDate = normalizeTeamtailorDateInputValue(value);
    if (!normalizedDate) return false;
    value = normalizedDate;
  }
  const isPhoneInput = input instanceof HTMLInputElement && input.type === "tel";
  if (isPhoneInput) value = toNationalPhoneValue(value, phoneCountryCode);
  input.focus();
  input.dispatchEvent(new FocusEvent("focusin", {
    bubbles: true
  }));
  await getTargetOrTimeout(() => document.activeElement === input || null, () => false, 1);
  const nativeValueSetter = Object.getOwnPropertyDescriptor(input instanceof HTMLInputElement ? window.HTMLInputElement.prototype : window.HTMLTextAreaElement.prototype, "value")?.set;
  if (nativeValueSetter) nativeValueSetter.call(input, "");else input.value = "";
  input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  await getTargetOrTimeout(() => input.value === "" || null, () => false, 1);
  if (!isEditable(input)) return false;
  if (nativeValueSetter) nativeValueSetter.call(input, value);else input.value = value;
  input.dispatchEvent(new Event("input", {
    bubbles: true,
    composed: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true,
    composed: true
  }));
  input.dispatchEvent(new KeyboardEvent("keydown", {
    bubbles: true
  }));
  input.dispatchEvent(new KeyboardEvent("keyup", {
    bubbles: true
  }));
  input.dispatchEvent(new KeyboardEvent("keypress", {
    bubbles: true
  }));
  await getTargetOrTimeout(() => input.value === value || null, () => false, 1);
  input.dispatchEvent(new FocusEvent("focusout", {
    bubbles: true
  }));
  await getTargetOrTimeout(() => true, () => false, 1);
  input.blur();
  await getTargetOrTimeout(() => document.activeElement !== input || null, () => false, 1);
  const currentValue = input.value;
  if (currentValue !== value) {
    if (!isEditable(input)) return false;
    console.warn("[fillInputTextField] Value mismatch! Retrying...");
    if (nativeValueSetter) nativeValueSetter.call(input, value);else input.value = value;
    input.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    input.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await getTargetOrTimeout(() => input.value === value || null, () => false, 1);
  }
  await delay(100);
  const isValueMatched = isPhoneInput ? isPhoneValueMatch(input.value, value, phoneCountryCode) : input.value === value;
  return isEditable(input) && isValueMatched && input.checkValidity();
}
function isPhoneCountrySelected(trigger, countryLabel) {
  const selectedLabel = trigger.getAttribute("aria-label")?.match(/selected\s+(.+)$/i)?.[1];
  if (selectedLabel) return isExactChoiceMatch(selectedLabel.replace(/\s*\((\+\d+)\)$/, " $1"), countryLabel);
  const flagIso2 = trigger.querySelector(".iti__flag")?.className.match(/(?:^|\s)iti__([a-z]{2})(?:\s|$)/)?.[1];
  if (flagIso2) return resolvePhoneCountryIso2({
    answer: countryLabel
  }) === flagIso2;
  const titleText = trigger.getAttribute("title")?.trim();
  return titleText ? isExactChoiceMatch(titleText, countryLabel.replace(/\s*\+\d+\s*$/, "")) : isExactChoiceMatch(getSelectedTeamtailorPhoneCountryLabel(trigger), countryLabel);
}
export async function fillSelectField(rule, values) {
  if (!values || values.length === 0) return false;
  const targetValue = Array.isArray(values) ? values?.[0] || "" : values;
  const input = rule.$input;
  if (!input) return false;
  if (input instanceof HTMLButtonElement) {
    if (rule.label !== "Phone Country Code" && (!input.isConnected || input.disabled || input.matches(":disabled") || input.getAttribute("aria-disabled") === "true")) return false;
    input.focus();
    await getTargetOrTimeout(() => document.activeElement === input || null, () => false, 1);
    input.click();
    await getTargetOrTimeout(() => {
      const dropdownCandidate = input.nextElementSibling;
      return dropdownCandidate && dropdownCandidate.tagName === "DIV" ? dropdownCandidate : null;
    }, () => false, 3);
    const dropdown = input.nextElementSibling as HTMLElement;
    if (!dropdown || dropdown.tagName !== "DIV") return false;
    if (rule.label === "Phone Country Code") {
      const closeDropdown = () => {
        input.click();
      };
      const countryOption = findTeamtailorPhoneCountryOption(dropdown, targetValue);
      if (!countryOption) {
        console.warn(`[fillSelectField] No unambiguous phone country option for: "${targetValue}"`);
        closeDropdown();
        return false;
      }
      const isTriggerEnabled = () => input.isConnected && !input.matches(":disabled") && input.getAttribute("aria-disabled") !== "true";
      const optionLabel = getTeamtailorPhoneCountryOptionLabel(countryOption);
      const canSelectOption = () => isTriggerEnabled() && countryOption.isConnected && !countryOption.matches(":disabled") && countryOption.getAttribute("aria-disabled") !== "true";
      const isCountrySelected = () => isPhoneCountrySelected(input, optionLabel);
      if (!canSelectOption()) {
        closeDropdown();
        return false;
      }
      const isAlreadySelected = countryOption.getAttribute("aria-selected") === "true" || countryOption.classList?.contains("iti__active");
      if (isAlreadySelected) closeDropdown();else {
        countryOption.scrollIntoView?.({
          block: "nearest"
        });
        countryOption.click();
        await getTargetOrTimeout(() => dropdown.style.display === "none" || dropdown.offsetHeight === 0 || null, () => false, 2);
      }
      await delay(100);
      return isTriggerEnabled() && isCountrySelected();
    }
    if (!input.isConnected || input.disabled || input.matches(":disabled")) return false;
    const optionButtons = dropdown.querySelectorAll("button");
    if (optionButtons.length === 0) return false;
    const matchedButton = findExactChoice(Array.from(optionButtons), targetValue, button => button.querySelector("div")?.textContent, () => "");
    return !(!matchedButton || matchedButton.disabled || matchedButton.matches(":disabled")) && matchedButton.getAttribute("aria-disabled") !== "true" && (matchedButton && (matchedButton.click(), await getTargetOrTimeout(() => {
      const dropdownAfterClick = input.nextElementSibling as HTMLElement;
      return !dropdownAfterClick || dropdownAfterClick.style.display === "none" || null;
    }, () => false, 2)), await delay(100), input.isConnected && !input.disabled && !input.matches(":disabled") && input.getAttribute("aria-disabled") !== "true" && (isExactChoiceMatch(input.textContent, targetValue) || matchedButton.isConnected && !matchedButton.disabled && !matchedButton.matches(":disabled") && matchedButton.getAttribute("aria-disabled") !== "true" && matchedButton.getAttribute("aria-selected") === "true"));
  }
  if (input instanceof HTMLSelectElement) {
    if (!input.isConnected || input.disabled || input.multiple || input.getAttribute("aria-disabled") === "true" || input.matches(":disabled")) return false;
    input.focus();
    await getTargetOrTimeout(() => document.activeElement === input || null, () => false, 1);
    const options = getOrderedNodesSafe(".//option", input);
    const matchingOptions = options.filter(option => isExactChoiceMatch(option.textContent, targetValue) || isExactChoiceMatch(option.value, targetValue));
    if (matchingOptions.length !== 1) return false;
    const matchedOption = matchingOptions[0];
    return options.filter(option => option.value === matchedOption.value).length === 1 && !(!matchedOption || matchedOption.disabled || matchedOption.closest("optgroup")?.disabled) && (input.value = matchedOption.value, input.dispatchEvent(new Event("input", {
      bubbles: true
    })), input.dispatchEvent(new Event("change", {
      bubbles: true
    })), await getTargetOrTimeout(() => input.value === matchedOption.value || null, () => false, 1), input.blur(), await getTargetOrTimeout(() => document.activeElement !== input || null, () => false, 1), await delay(100), input.isConnected && !input.disabled && !input.matches(":disabled") && input.checkValidity() && input.selectedOptions[0] === matchedOption);
  }
  return false;
}
export async function fillCheckboxField(rule, values) {
  if (!values?.length || !rule.$radioParent) return false;
  const checkboxes = getOrderedNodesSafe(".//input[@type='checkbox']", rule.$radioParent);
  const targetCheckboxes = values.map(value => findExactChoice(checkboxes, value, checkbox => (checkbox.labels?.[0] || checkbox.closest("label"))?.textContent || checkbox.nextElementSibling?.textContent, checkbox => checkbox.value));
  if (targetCheckboxes.some(checkbox => !checkbox || !isEditable(checkbox))) return false;
  const targetCheckboxSet = new Set(targetCheckboxes);
  const checkboxesToToggle = checkboxes.filter(checkbox => checkbox.checked !== targetCheckboxSet.has(checkbox));
  if (checkboxesToToggle.some(checkbox => !isEditable(checkbox))) return false;
  for (const checkbox of checkboxesToToggle) {
    if (!isEditable(checkbox)) return false;
    checkbox.click();
    checkbox.blur();
  }
  await delay(100);
  return checkboxes.every(checkbox => checkbox.isConnected && checkbox.checked === targetCheckboxSet.has(checkbox) && (!targetCheckboxSet.has(checkbox) || isEditable(checkbox) && checkbox.checkValidity()));
}
export async function fillRadioGroupFiled(rule, values) {
  const targetValue = values?.[0];
  if (!targetValue || !rule.$radioParent) return false;
  const radios = getOrderedNodesSafe('.//input[@type="radio"]', rule.$radioParent);
  const matchedRadio = findExactChoice(radios, targetValue, radio => (radio.labels?.[0] || radio.closest("label"))?.textContent, radio => radio.value);
  return !!(matchedRadio && isEditable(matchedRadio)) && (matchedRadio.checked || matchedRadio.click(), matchedRadio.blur(), await delay(100), isEditable(matchedRadio) && matchedRadio.checked && matchedRadio.checkValidity());
}

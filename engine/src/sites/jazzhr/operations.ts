import { isExactChoiceMatch } from "../../fill/methods/choice-match";
import { fillDefaultInputField } from "../../fill/crawler/utils/input";
import { fetchPdfAsBlob } from "../../fill/methods/answer";
import { uploadFiles } from "../../fill/methods/dom";
import { delay } from "../../utils/delay";
import { normalizeJazzhrDatepickerValue } from "./date";
import { DISABILITY_SIGNATURE_DATE_INPUT_ID } from "../../constants/sites/jazzhr";
function closeDatepicker(input) {
  const pageWindow = window;
  const jQuery = pageWindow.jQuery || pageWindow.$;
  if (typeof jQuery === "function" && jQuery.fn?.datepicker) {
    jQuery(input).datepicker("hide");
    console.info("[JazzHR][disability-signature] closed datepicker", {
      fieldId: input.id,
      method: "jquery-ui"
    });
  } else console.info("[JazzHR][disability-signature] datepicker close fallback", {
    fieldId: input.id,
    method: "blur"
  });
  input.blur();
}
export async function fillInputTextField(input, value) {
  if (!input || !input.isConnected || input.matches(":disabled") || input.readOnly || input.getAttribute("aria-disabled") === "true" || typeof value !== "string" || value.trim() === "") return false;
  if (input instanceof HTMLInputElement && input.id !== DISABILITY_SIGNATURE_DATE_INPUT_ID && input.classList?.contains("resumator-datepicker")) return fillDatepickerField(input, value);
  const validationProbe = input.cloneNode(false);
  validationProbe.value = value;
  return (!(input.maxLength >= 0) || !(value.length > input.maxLength)) && !!validationProbe.validity.valid && (input.scrollIntoView({
    behavior: "smooth",
    block: "center"
  }), await delay(100), await fillDefaultInputField(input, value), input instanceof HTMLInputElement && input.id === DISABILITY_SIGNATURE_DATE_INPUT_ID && closeDatepicker(input), await delay(100), input.isConnected && !input.matches(":disabled") && !input.readOnly && input.getAttribute("aria-disabled") !== "true" && input.getAttribute("aria-invalid") !== "true" && input.validity.valid);
}
async function fillDatepickerField(input, value) {
  const normalizedDate = normalizeJazzhrDatepickerValue(value);
  if (!normalizedDate) return false;
  const validationProbe = input.cloneNode(false);
  validationProbe.value = normalizedDate;
  if (input.maxLength >= 0 && normalizedDate.length > input.maxLength || !validationProbe.validity.valid) return false;
  const isEditable = () => input.isConnected && !input.matches(":disabled") && !input.readOnly && input.getAttribute("aria-disabled") !== "true";
  const nativeValueSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  return !!(nativeValueSetter && isEditable()) && (input.scrollIntoView({
    behavior: "smooth",
    block: "center"
  }), nativeValueSetter.call(input, normalizedDate), input.dispatchEvent(new Event("input", {
    bubbles: true
  })), !!isEditable() && (input.dispatchEvent(new Event("change", {
    bubbles: true
  })), !!isEditable() && (input.blur(), await delay(100), isEditable() && input.value === normalizedDate && input.validity.valid && input.getAttribute("aria-invalid") !== "true")));
}
function isInteractive(element) {
  return element.isConnected && !element.matches(":disabled");
}
function getChoiceLabel(input) {
  const ariaLabel = input.getAttribute("aria-label")?.trim();
  if (ariaLabel) return ariaLabel;
  const labelElement = input.closest("label");
  if (labelElement) {
    const labelClone = labelElement.cloneNode(true);
    labelClone.querySelector("input")?.remove();
    return labelClone.textContent?.trim() || input.value;
  }
  return input.value;
}
export async function fillSelectField(rule, values) {
  const select = rule.$input;
  const targetValue = values?.[0];
  if (!select || !isInteractive(select) || !targetValue?.trim()) return false;
  const matchingOptions = Array.from(select.options).filter(option => isExactChoiceMatch(option.textContent || "", targetValue) || isExactChoiceMatch(option.value, targetValue));
  if (matchingOptions.length !== 1) return false;
  const matchedOption = matchingOptions[0];
  const isOptionSelectable = () => matchedOption.isConnected && !matchedOption.disabled && !matchedOption.closest("optgroup")?.disabled && Array.from(select.options).filter(option => option.value === matchedOption.value).length === 1;
  return !!isOptionSelectable() && (select.scrollIntoView({
    behavior: "smooth",
    block: "center"
  }), select.value = matchedOption.value, select.dispatchEvent(new Event("change", {
    bubbles: true
  })), select.dispatchEvent(new Event("input", {
    bubbles: true
  })), await delay(100), isInteractive(select) && isOptionSelectable() && matchedOption.selected && select.value === matchedOption.value && select.checkValidity());
}
export async function fillCheckboxField(rule, values) {
  const checkboxes = rule.$checkboxs || [];
  if (!checkboxes.length || !values?.length || checkboxes.some(checkbox => !isInteractive(checkbox))) return false;
  const checkboxesToCheck = new Set();
  for (const value of values) {
    if (typeof value !== "string" || !value.trim()) return false;
    const matchingCheckboxes = checkboxes.filter(checkbox => isExactChoiceMatch(getChoiceLabel(checkbox), value));
    if (matchingCheckboxes.length !== 1) return false;
    checkboxesToCheck.add(matchingCheckboxes[0]);
  }
  for (const checkbox of (checkboxes[0].scrollIntoView({
    behavior: "smooth",
    block: "center"
  }), checkboxes)) {
    if (!isInteractive(checkbox)) return false;
    if (checkbox.checked !== checkboxesToCheck.has(checkbox)) checkbox.click();
  }
  await delay(100);
  return checkboxes.every(checkbox => isInteractive(checkbox) && checkbox.checked === checkboxesToCheck.has(checkbox));
}
export async function fillRadioGroupField(rule, values) {
  const radioParent = rule.$radioParent;
  const targetValue = values?.[0];
  if (!radioParent?.isConnected || !targetValue?.trim()) return false;
  const radios = Array.from(radioParent.querySelectorAll('input[type="radio"]'));
  const matchingRadios = radios.filter(radio => isExactChoiceMatch(getChoiceLabel(radio), targetValue));
  if (matchingRadios.length !== 1) return false;
  const matchedRadio = matchingRadios[0];
  return !!isInteractive(matchedRadio) && (radioParent.scrollIntoView({
    behavior: "smooth",
    block: "center"
  }), matchedRadio.checked || matchedRadio.click(), await delay(100), radioParent.isConnected && radioParent.contains(matchedRadio) && isInteractive(matchedRadio) && matchedRadio.checked);
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let fileInput = document.getElementById("resumator-resume-value");
  const uploadWrapper = document.getElementById("resumator-resume-upload-wrapper");
  if (!fileInput || uploadWrapper && uploadWrapper.classList.contains("none")) {
    const chooseUploadButton = document.getElementById("resumator-choose-upload");
    if (chooseUploadButton) {
      chooseUploadButton.click();
      await delay(300);
      fileInput = document.getElementById("resumator-resume-value");
    }
  }
  if (!fileInput) fileInput = document.querySelector('input[type="file"]');
  if (fileInput) await uploadFiles(fileInput, await fetchPdfAsBlob(resumeInfo), updateFieldRequiredStatus, updateFilledProgress, "Resume/CV");
}

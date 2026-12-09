// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
import { fillDefaultInputField } from "../../fill/crawler/utils/input";
import { fetchPdfAsBlob } from "../../fill/methods/answer";
import { findExactChoice } from "../../fill/methods/choice-match";
import { uploadFiles } from "../../fill/methods/dom";
import { FillError } from "../../fill/shared/filler";
import { escapeXPath, getFirstOrderedNodeSafe, getOrderedNodesSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { ops, timing, resume, extraction, locationField } from "./rules-contract";
export async function preFillForm() {
  const applicationTab = document.getElementById(ops.applicationFormTabId());
  if (applicationTab) {
    applicationTab.click();
    await delay(timing.prefillTabClickDelayMs());
  }
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const resumeInput = document.querySelector(resume.uploadInputCss());
  if (resumeInput) await uploadFiles(resumeInput, await fetchPdfAsBlob(resumeInfo), updateFieldRequiredStatus, updateFilledProgress, resume.fieldLabel());
}
export async function removeResume() {
  const resumeInput = document.querySelector(resume.uploadInputAltCss());
  const uploadContainer = resumeInput?.closest(resume.uploadContainerCss());
  const hasFile = uploadContainer?.classList.contains(resume.hasFileClass());
  if (resumeInput && hasFile) {
    resumeInput.value = "";
    resumeInput.dispatchEvent(new Event("change", {
      bubbles: true
    }));
  }
}
export async function fillInputTextField(input, value) {
  const isEditable = () => input?.isConnected && !input.disabled && !input.readOnly && !input.matches(":disabled");
  return !!(isEditable() && typeof value === "string" && value.trim()) && (await fillDefaultInputField(input, value), await delay(100), !!(isEditable() && input.value === value && input.checkValidity()));
}
export async function fillSelectField(rule, values) {
  if (!values || values.length !== 1) return false;
  const targetValue = values[0];
  const label = rule.label;
  let selectElement = rule.$input;
  if (!selectElement) {
    const selectXpath = ops.selectByLabelXp(escapeXPath(label));
    selectElement = getFirstOrderedNodeSafe(selectXpath);
  }
  if (!selectElement) throw new FillError(`(Select) Could not find field for label: "${label}"`);
  if (selectElement.disabled || selectElement.matches(":disabled") || selectElement.isConnected === false) return false;
  const options = getOrderedNodesSafe(extraction.optionXp(), selectElement);
  const matchedOption = findExactChoice(options, targetValue, option => option.textContent, option => option.value);
  return !(!matchedOption || matchedOption.disabled || matchedOption.closest("optgroup")?.disabled) && (selectElement.selectedIndex = Array.from(selectElement.options).indexOf(matchedOption), selectElement.dispatchEvent(new Event("change", {
    bubbles: true
  })), selectElement.dispatchEvent(new Event("input", {
    bubbles: true
  })), await delay(timing.selectCommitDelayMs()), selectElement.isConnected !== false && !selectElement.matches(":disabled") && selectElement.selectedOptions[0] === matchedOption);
}
async function clickRadioOption(radioInput) {
  if (radioInput.checked) return true;
  const parentLabel = radioInput.closest("label");
  if (parentLabel) parentLabel.click();else radioInput.click();
  if (!radioInput.checked) radioInput.click();
  radioInput.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  }));
  radioInput.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  }));
  await delay(timing.radioCommitDelayMs());
  return radioInput.checked;
}
export async function fillRadioGroupFiled(rule, values) {
  if (!Array.isArray(values) || values.length !== 1) return false;
  const label = rule.label;
  const radioParent = rule.$radioParent;
  if (!radioParent) throw new FillError(`(Radio) Could not find $radioParent container for label: "${label}"`);
  let hasChecked = false;
  for (const value of values) {
    const valueText = String(value ?? "").trim();
    if (!valueText) continue;
    const radioInputs = Array.from(radioParent.querySelectorAll(extraction.radioInputCss())).filter(radio => !radio.disabled);
    const matchedRadio = findExactChoice(radioInputs, valueText, radio => {
      const radioLabel = radio.labels?.[0] || (radio.id ? radioParent.querySelector(`label[for="${CSS.escape(radio.id)}"]`) : null);
      return radioLabel?.textContent || radio.closest("label")?.textContent || radio.nextElementSibling?.textContent || "";
    }, radio => radio.value);
    if (matchedRadio) hasChecked = (await clickRadioOption(matchedRadio)) || hasChecked;else console.warn(`(Radio) No option "${valueText}" found for label: "${label}"`);
  }
  return hasChecked;
}
export async function fillCheckboxField(rule, values) {
  const checkboxes = rule.$checkboxs || [];
  if (!checkboxes.length || !values?.length) return false;
  const selectedCheckboxes = new Set();
  for (const value of values) {
    const matchedCheckbox = findExactChoice(checkboxes, value, checkbox => checkbox.closest("label")?.querySelector(ops.checkboxAltTextCss())?.textContent || rule.options?.[checkboxes.indexOf(checkbox)] || "", checkbox => checkbox.value);
    if (!matchedCheckbox || matchedCheckbox.disabled || matchedCheckbox.isConnected === false) return false;
    selectedCheckboxes.add(matchedCheckbox);
  }
  if (checkboxes.some(checkbox => checkbox.isConnected === false || checkbox.disabled && checkbox.checked !== selectedCheckboxes.has(checkbox))) return false;
  for (const checkbox of checkboxes) if (checkbox.checked !== selectedCheckboxes.has(checkbox)) {
    checkbox.click();
    await delay(timing.checkboxClickDelayMs());
  }
  return checkboxes.every(checkbox => checkbox.isConnected !== false && checkbox.checked === selectedCheckboxes.has(checkbox));
}
export function setReactValue(input, value) {
  if (!input) return;
  const valueSetter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")?.set;
  if (valueSetter) valueSetter.call(input, value);else input.value = value;
}
export async function handleLocationInput(rule, locationValue) {
  let locationData;
  let locationName;
  if (!rule.$input) {
    console.error("handleLocationInput: $input element is missing from the rule" /*zh*/);
    return;
  }
  if (typeof locationValue === "object" && locationValue !== null && locationValue.name) {
    locationName = locationValue.name;
    locationData = locationValue;
  } else if (typeof locationValue === "string" && locationValue.trim() !== "") {
    locationName = locationValue;
    locationData = {
      name: locationValue
    };
  } else {
    console.error(`handleLocationInput: invalid value passed in. Received:` /*zh*/, locationValue);
    return;
  }
  const locationInput = rule.$input;
  const inputContainer = locationInput.parentElement;
  if (!inputContainer) return;
  const hiddenInput = inputContainer.querySelector(locationField.hiddenInputCss());
  if (!hiddenInput) return;
  const serializedLocation = JSON.stringify(locationData);
  await fillReactInput(locationInput, locationName);
  await fillReactInput(hiddenInput, serializedLocation);
}
export async function fillReactInput(input, value) {
  if (!input) return;
  const valueSetter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value")?.set;
  if (valueSetter) valueSetter.call(input, value);else input.value = value;
  input.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  }));
  input.blur();
}

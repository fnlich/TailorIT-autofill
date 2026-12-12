import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import fuseJs from "fuse.js";
import { FillError } from "../../fill/shared/filler";
import { fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { checkpoint } from "../../fill/methods/cancellation";
import { uploadFiles } from "../../fill/methods/dom";
import { normalizeAshbyDateInputValue } from "./answer";
import { resolveAshbyPhoneValue } from "./phone-value";
import { resolveAshbyCanonicalSchool } from "./canonical-search";
import { resolveAshbyNativeSelectOptionValue } from "./native-select";
import { getAshbyEducationHistoryContainer, getAshbyEducationRows } from "./rules";
import { readAshbyDomField, createAshbyDomField } from "./dom-progress";
import { prefill, educationSync, upload, classTokens, checkboxControl, textField, selectControl, combobox, locationFill } from "./rules-contract";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getOrderedNodesSafe, escapeXPath, getFirstOrderedNodeSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
export { fillAshbyCountryCombobox, resolveAshbyCountryOption } from "./country";
import { CHOICE_GROUP_SELECTOR, MONTH_FORMATS, DAY_FORMATS } from "../../constants/sites/ashby";
export async function preFillForm() {
  const applicationFormTab = document.getElementById(prefill.applicationFormTabId());
  if (applicationFormTab && applicationFormTab.getAttribute("aria-selected") !== "true" && applicationFormTab.getAttribute("aria-current") !== "page") {
    applicationFormTab.click();
    await delay(prefill.tabClickDelayMs());
  }
}
export async function syncEducationHistorySections(educationCount) {
  const desiredCount = Math.max(educationCount, 1);
  let iterationCount = 0;
  while (getEducationRowCount() < desiredCount) {
    if (iterationCount++ > desiredCount + 5) {
      console.warn("[Ashby][Education] safety break", {
        rows: getEducationRowCount(),
        desiredCount
      });
      break;
    }
    const rowsBefore = getEducationRowCount();
    const addButton = await waitForAddEducationButton({
      maxWaitMs: educationSync.addButtonWaitMs()
    });
    if (!addButton) {
      console.warn("[Ashby][Education] Add education button not found", {
        rows: rowsBefore,
        desiredCount
      });
      break;
    }
    addButton.click();
    const rowsAfter = await waitForEducationRowCountIncrease(rowsBefore, {
      maxWaitMs: educationSync.rowChangeWaitMs(),
      intervalMs: educationSync.rowChangeIntervalMs()
    });
    if (rowsAfter <= rowsBefore) {
      console.warn("[Ashby][Education] click had no effect after 2s", {
        rowsBefore,
        rowsAfter
      });
      break;
    }
  }
  iterationCount = 0;
  while (!(iterationCount++ > 20)) {
    const educationContainer = getAshbyEducationHistoryContainer();
    if (!educationContainer) break;
    const educationRows = getAshbyEducationRows(educationContainer);
    if (educationRows.length <= desiredCount || educationRows.length <= 1) break;
    const deleteButton = findEducationActionButton(educationRows[educationRows.length - 1], "delete");
    if (!deleteButton) {
      console.warn("[Ashby][Education] Delete education button not found");
      break;
    }
    deleteButton.click();
    await delay(educationSync.deleteDelayMs());
  }
}
function getEducationRowCount() {
  const educationContainer = getAshbyEducationHistoryContainer();
  return educationContainer ? getAshbyEducationRows(educationContainer).length : 0;
}
dayjs.extend(customParseFormat);
const ADD_EDUCATION_BUTTON_FINDERS = [() => Array.from(document.querySelectorAll(educationSync.addButtonCss())).find(button => !button.disabled && (button.textContent ?? "").toLowerCase().includes(educationSync.addKeyword())) ?? null, () => Array.from(document.querySelectorAll("button")).find(button => {
  if (button.disabled) return false;
  const buttonText = [button.textContent, button.getAttribute("aria-label")].filter(Boolean).join(" ").toLowerCase();
  return buttonText.includes(educationSync.addKeyword()) && buttonText.includes(educationSync.educationKeyword());
}) ?? null, () => {
  const educationContainer = getAshbyEducationHistoryContainer();
  return educationContainer ? findEducationActionButton(educationContainer, "add") : null;
}];
function findAddEducationButton() {
  for (const findButton of ADD_EDUCATION_BUTTON_FINDERS) {
    const addButton = findButton();
    if (addButton) return addButton;
  }
  return null;
}
async function waitForAddEducationButton(waitOptions) {
  const startTime = Date.now();
  let addButton = findAddEducationButton();
  while (!addButton && Date.now() - startTime < waitOptions.maxWaitMs) {
    await delay(educationSync.buttonPollIntervalMs());
    addButton = findAddEducationButton();
  }
  return addButton;
}
async function waitForEducationRowCountIncrease(previousRowCount, waitOptions) {
  const startTime = Date.now();
  let rowCount = getEducationRowCount();
  while (rowCount <= previousRowCount && Date.now() - startTime < waitOptions.maxWaitMs) {
    await delay(waitOptions.intervalMs);
    rowCount = getEducationRowCount();
  }
  return rowCount;
}
function findEducationActionButton(container, action) {
  const buttons = Array.from(container.querySelectorAll("button"));
  return buttons.find(button => {
    if (button.disabled) return false;
    const buttonDescriptor = getButtonDescriptor(button);
    return action === "add" ? buttonDescriptor.includes(educationSync.addKeyword()) : educationSync.deleteKeywords().some(keyword => buttonDescriptor.includes(keyword));
  }) ?? null;
}
function getButtonDescriptor(button) {
  return [button.textContent, button.getAttribute("aria-label"), button.getAttribute("title")].filter(Boolean).join(" ").replace(/\s+/g, " ").trim().toLowerCase();
}
export function getAshbyResumeInput(root = document) {
  const systemInputs = root.querySelectorAll(upload.resumeSystemInputCss());
  if (systemInputs.length) return systemInputs.length === 1 ? systemInputs[0] : null;
  const fieldEntries = Array.from(root.querySelectorAll(upload.fieldEntryContainerCss()));
  const resumeInputs = [];
  for (const fieldEntry of fieldEntries) {
    const fieldLabel = fieldEntry.querySelector("label");
    const labelText = fieldLabel ? getNormalizedTextContent(fieldLabel) : "";
    if (upload.resumeLabelPattern().test(labelText) && !upload.coverLetterLabelPattern().test(labelText)) {
      const fileInputs = fieldEntry.querySelectorAll(upload.fileInputCss());
      for (const fileInput of fileInputs) if (fileInput.closest(upload.fieldEntryContainerCss()) === fieldEntry) resumeInputs.push(fileInput);
    }
  }
  return resumeInputs.length === 1 ? resumeInputs[0] : null;
}
export async function uploadResume(resumeInfo, updateProgress, updateFilledProgress) {
  const resumeInput = getAshbyResumeInput();
  if (resumeInput) {
    const requirement = getResumeRequirement(resumeInput);
    if (requirement.required) updateProgress({
      label: "Resume/CV",
      required: true
    });
    console.info("[Ashby][Resume] upload status", {
      required: requirement.required,
      requirementSource: requirement.source,
      inputKind: resumeInput.id === "_systemfield_resume" ? "system" : "custom"
    });
    await uploadFiles(resumeInput, await fetchPdfAsBlob(resumeInfo), updateProgress, updateFilledProgress, "Resume/CV", requirement.required);
  }
}
function getResumeRequirement(fileInput) {
  if (fileInput.required) return {
    required: true,
    source: "native-required"
  };
  if (fileInput.getAttribute("aria-required") === "true") return {
    required: true,
    source: "aria-required"
  };
  const fieldEntry = fileInput.closest?.(upload.fieldEntryContainerCss());
  const fieldLabel = fieldEntry?.querySelector("label");
  const isLabelRequired = !!fieldLabel?.className.includes(classTokens.required()) || getNormalizedTextContent(fieldLabel ?? fileInput).includes(classTokens.requiredMarkChar());
  return isLabelRequired ? {
    required: true,
    source: "label-required"
  } : {
    required: false,
    source: "none"
  };
}
export function getAshbyCoverLetterStatus(root = document) {
  const fieldType = getAshbyCoverLetterFieldType(root);
  return fieldType === "file" ? "required" : fieldType === "text" ? "optional" : "";
}
export function getAshbyCoverLetterFieldType(root = document) {
  const coverLetterLabel = findCoverLetterLabel(root);
  const fieldContainer = coverLetterLabel ? getCoverLetterFieldContainer(coverLetterLabel) : null;
  return fieldContainer?.querySelector(upload.fileInputCss()) ? "file" : fieldContainer && findCoverLetterTextControl(fieldContainer) ? "text" : findCoverLetterFileInputByAttributes(root) ? "file" : "";
}
export function getAshbyCoverLetterInput(root = document) {
  const coverLetterLabel = findCoverLetterLabel(root);
  const fieldContainer = coverLetterLabel ? getCoverLetterFieldContainer(coverLetterLabel) : null;
  const fileInput = fieldContainer?.querySelector(upload.fileInputCss());
  return fileInput || findCoverLetterFileInputByAttributes(root);
}
function findCoverLetterTextControl(fieldContainer) {
  return fieldContainer.querySelector(upload.textControlCss());
}
function findCoverLetterLabel(root = document) {
  const labels = Array.from(root.querySelectorAll("label"));
  const labelPattern = upload.coverLetterLabelPattern();
  return labels.find(labelNode => labelPattern.test(getNormalizedTextContent(labelNode))) ?? null;
}
function findCoverLetterFileInputByAttributes(root) {
  const fileInputs = Array.from(root.querySelectorAll(upload.fileInputCss()));
  const fileInputPattern = upload.coverLetterFileInputPattern();
  return fileInputs.find(fileInput => {
    const attributeText = [fileInput.id, fileInput.name, fileInput.getAttribute("aria-label"), fileInput.getAttribute("data-testid"), fileInput.getAttribute("data-qa")].filter(Boolean).join(" ");
    return fileInputPattern.test(attributeText);
  }) ?? null;
}
function getCoverLetterFieldContainer(coverLetterLabel) {
  const fieldEntry = coverLetterLabel.closest?.(upload.fieldEntryContainerCss());
  if (fieldEntry) return fieldEntry;
  let ancestor = coverLetterLabel.parentElement;
  while (ancestor) {
    if (ancestor.querySelector(upload.fieldProbeWithFileCss())) return ancestor;
    if (ancestor === document.body) break;
    ancestor = ancestor.parentElement;
  }
  return coverLetterLabel.parentElement;
}
function getNormalizedTextContent(node) {
  return String(node.textContent ?? "").replace(/\s+/g, " ").trim();
}
export async function uploadCoverLetter(coverLetterInfo, updateProgress, updateFilledProgress) {
  const coverLetterInput = getAshbyCoverLetterInput();
  if (coverLetterInput) await uploadFiles(coverLetterInput, await fetchCoverLetterPdfAsBlob(coverLetterInfo), updateProgress, updateFilledProgress, "Cover Letter");
}
export async function fillCheckboxField(field, answers) {
  const answerText = getSingleChoiceAnswer(answers);
  const matchingButtons = Array.from(field.$input.children).filter(child => child.tagName === "BUTTON" && normalizeAnswerText(child.textContent) === answerText);
  const [optionButton] = matchingButtons;
  if (matchingButtons.length !== 1 || !optionButton.isConnected || optionButton.closest('[aria-disabled="true"], [aria-readonly="true"]')) throw new FillError("Ashby Yes/No answer does not match a unique writable option");
  assertFieldWritable(optionButton);
  const isOptionActive = () => optionButton.getAttribute("aria-pressed") === "true" || optionButton.className.includes(classTokens.active());
  if (!isOptionActive()) {
    checkpoint();
    optionButton.click();
    await delay(checkboxControl.clickDelayMs());
  }
  assertFieldWritable(optionButton);
  if (!optionButton.isConnected || !isOptionActive()) throw new FillError("Checkbox option click was not applied");
}
export async function fillInputTextField(input, answer, label = "") {
  assertFieldWritable(input);
  const answerText = typeof answer === "string" ? answer : String(answer ?? "");
  const resolvedValue = resolveTextInputValue(input, answerText, label);
  if (isDatePickerInput(input) && !parseDateValue(resolvedValue)) throw new FillError("Date input answer is not a supported calendar date");
  if (input instanceof HTMLInputElement && input.type === "number") {
    // 2026-12-11 (the owner's Ashby report: Chrome logged 'The specified value "undefined"' and '"About 30%" cannot be
    // parsed, or is out of range'): a number box is given a number only; anything else is refused before it reaches a
    // control, even the probe, so the browser has nothing to warn about.
    if (!PLAIN_NUMBER.test(resolvedValue.trim())) throw new FillError("Numeric input answer is not a number");
    const numberProbe = input.cloneNode(false) as any;
    numberProbe.value = resolvedValue;
    if (!resolvedValue.trim() || !numberProbe.value || !Number.isFinite(numberProbe.valueAsNumber) || !numberProbe.validity.valid) throw new FillError("Numeric input answer does not satisfy field constraints");
  }
  if (input instanceof HTMLInputElement && input.type !== "number") {
    const textProbe = input.cloneNode(false) as any;
    textProbe.value = resolvedValue;
    if (!textProbe.validity.valid) throw new FillError("Text input answer does not satisfy field constraints");
  }
  await setTextInputValue(input, resolvedValue);
  const datepickerPopper = document.querySelector(textField.datepickerPopperCss());
  if (datepickerPopper) {
    document.body.dispatchEvent(new MouseEvent("mousedown", {
      bubbles: true,
      cancelable: true
    }));
    document.body.dispatchEvent(new MouseEvent("mouseup", {
      bubbles: true,
      cancelable: true
    }));
    document.body.click();
    document.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      cancelable: true
    }));
    input.blur();
    await delay(textField.commitDelayMs());
  } else {
    dispatchTextInputEvents(input);
    await delay(textField.commitDelayMs());
    input.blur();
  }
  const isApplied = await verifyTextInputValue(input, resolvedValue);
  if (!isApplied) throw new FillError(`Text input value was not applied: ${resolvedValue}`);
}
function resolveTextInputValue(input, answerText, label = "") {
  if (input instanceof HTMLInputElement && input.type === "tel") return resolveAshbyPhoneValue(answerText);
  const isDateInput = isDatePickerInput(input);
  const isDateLabel = isDateFieldLabel(label);
  return isDateInput || isDateLabel ? normalizeAshbyDateInputValue(answerText) : answerText;
}
function isDateFieldLabel(label) {
  const normalizedLabel = String(label ?? "").replace(/\s+/g, " ").trim().toLowerCase();
  return textField.dateFieldLabelPattern().test(normalizedLabel) || normalizedLabel.includes(textField.availableStartDateText());
}
function isWritableRadio(radio) {
  return radio.isConnected && !radio.matches(":disabled") && !radio.closest('[aria-disabled="true"], [aria-readonly="true"]');
}
function assertRadioCommitted(radio) {
  const fieldset = radio.closest("fieldset");
  if (!isWritableRadio(radio) || !radio.checked || !radio.checkValidity() || radio.getAttribute("aria-invalid") === "true" || fieldset?.getAttribute("aria-invalid") === "true") throw new FillError("Ashby radio value was not committed to a writable valid control");
}
async function fillMultiSelectCheckboxes(field, answers) {
  const checkboxGroup = field.$input?.closest(CHOICE_GROUP_SELECTOR);
  const answerSet = new Set(answers.map(normalizeAnswerText));
  if (!checkboxGroup || !answerSet.size || answerSet.has("")) throw new FillError("Ashby multi-select requires a checkbox group and nonempty answers");
  const isWritableCheckbox = candidateInput => candidateInput.type === "checkbox" && candidateInput.isConnected && candidateInput.closest(CHOICE_GROUP_SELECTOR) === checkboxGroup && !isDisabledOrReadOnly(candidateInput) && !candidateInput.closest('[aria-disabled="true"], [aria-readonly="true"]');
  const labelByCheckbox = new Map();
  for (const answerText of answerSet) {
    const optionLabels = getOrderedNodesSafe(selectControl.optionLabelXpTpl(escapeXPath(answerText)), field.$label).filter(labelNode => labelNode.closest(CHOICE_GROUP_SELECTOR) === checkboxGroup);
    const [optionLabel] = optionLabels;
    const optionInputs = optionLabels.length === 1 ? getOrderedNodesSafe(selectControl.optionInputXp(), optionLabel) : [];
    const [optionInput] = optionInputs;
    if (optionInputs.length !== 1 || optionLabel.control !== optionInput || !isWritableCheckbox(optionInput) || labelByCheckbox.has(optionInput)) throw new FillError("Ashby multi-select answer does not match a unique writable option");
    labelByCheckbox.set(optionInput, optionLabel);
  }
  for (const [checkbox, checkboxLabel] of labelByCheckbox) {
    if (!isWritableCheckbox(checkbox) || checkboxLabel.control !== checkbox) throw new FillError("Ashby multi-select option became unavailable");
    await clickSelectOption(checkbox, checkboxLabel);
  }
  if (Array.from(labelByCheckbox.keys()).some(selectedCheckbox => !isWritableCheckbox(selectedCheckbox) || !selectedCheckbox.checked)) throw new FillError("Ashby multi-select options were not all committed");
}
export async function fillSelectField(field, answer) {
  const answers = Array.isArray(answer) ? answer : [answer];
  if (field.type === FIELD_TYPE.MULTI_SELECT) {
    await fillMultiSelectCheckboxes(field, answers);
    return;
  }
  if (isCommunicationConsentField(field)) {
    await fillCommunicationConsentField(field, answers);
    return;
  }
  if (field.$input?.type === "radio") {
    const answerText = getSingleChoiceAnswer(answers);
    const optionLabels = getOrderedNodesSafe(selectControl.optionLabelXpTpl(escapeXPath(answerText)), field.$label);
    const [optionLabel] = optionLabels;
    const optionInputs = optionLabels.length === 1 ? getOrderedNodesSafe(selectControl.optionInputXp(), optionLabel) : [];
    const [radioInput] = optionInputs;
    if (optionInputs.length !== 1 || radioInput.type !== "radio" || !isWritableRadio(radioInput)) throw new FillError("Ashby radio answer does not match a unique writable option");
    await clickSelectOption(radioInput, optionLabel);
    return;
  }
  for (const answerItem of answers) {
    if (isNativeSelectElement(field.$input)) {
      await fillNativeSelect(field.$input, answerItem, field.label);
      continue;
    }
    const normalizedAnswer = normalizeAnswerText(answerItem);
    const matchedLabel = getFirstOrderedNodeSafe(selectControl.optionLabelXpTpl(escapeXPath(normalizedAnswer)), field.$label);
    if (matchedLabel) {
      const matchedInput = getFirstOrderedNodeSafe(selectControl.optionInputXp(), matchedLabel);
      if (!matchedInput) throw new FillError(`No clickable select input for label: ${field.label} with value: ${answerItem}`);
      await clickSelectOption(matchedInput, matchedLabel);
    } else throw new FillError(`No matching select option for label: ${field.label} with value: ${answerItem}`);
  }
}
function normalizeAnswerText(rawText) {
  return String(rawText ?? "").replace(/\s+/g, " ").trim();
}
function getSingleChoiceAnswer(answers) {
  const uniqueAnswers = [...new Set(answers.map(normalizeAnswerText))];
  const [singleAnswer] = uniqueAnswers;
  if (uniqueAnswers.length !== 1 || !singleAnswer) throw new FillError("Ashby single-choice field requires one nonempty answer");
  return singleAnswer;
}
async function clickSelectOption(optionInput, optionLabel) {
  if (optionInput.type === "radio" && !isWritableRadio(optionInput)) throw new FillError("Ashby radio option is not writable");
  if (!optionInput.checked) {
    checkpoint();
    optionInput.click();
    await delay(selectControl.clickDelayMs());
    if (optionInput.type === "radio" && !isWritableRadio(optionInput)) throw new FillError("Ashby radio became unavailable after click");
    if (!optionInput.checked && optionLabel instanceof HTMLElement) {
      checkpoint();
      optionLabel.click();
      await delay(selectControl.clickDelayMs());
    }
  }
  if (!optionInput.checked) throw new FillError("Ashby select option click was not applied");
  if (optionInput.type === "radio") assertRadioCommitted(optionInput);
}
function isCommunicationConsentField(field) {
  const input = field.$input;
  const radioParent = field.$radioParent;
  return input?.tagName === "INPUT" && input.type === "radio" && input.name === "communicationConsent" && !!radioParent;
}
async function fillCommunicationConsentField(field, answers) {
  const answerText = normalizeConsentText(answers[0] ?? "");
  const consentRadios = Array.from(field.$radioParent.querySelectorAll('input[type="radio"][name="communicationConsent"]'));
  const matchingRadios = consentRadios.filter(radio => !radio.disabled && normalizeConsentText(radio.closest("label")?.textContent ?? "") === answerText);
  console.info("[Ashby][CommunicationConsent] fill-start", {
    optionCount: consentRadios.length,
    matchCount: matchingRadios.length,
    hasAnswer: !!answerText
  });
  if (!answerText || matchingRadios.length !== 1) throw new FillError(`No unique communication consent option for label: ${field.label}`);
  const consentRadio = matchingRadios[0];
  if (!consentRadio.checked) {
    consentRadio.click();
    await delay(200);
  }
  if (!consentRadio.checked) {
    const radioLabel = consentRadio.closest("label");
    radioLabel?.click();
    await delay(200);
  }
  if (!consentRadio.checked) {
    console.warn("[Ashby][CommunicationConsent] fill-failed", {
      reason: "checked-readback-failed"
    });
    throw new FillError(`Communication consent option click was not applied for label: ${field.label}`);
  }
  console.info("[Ashby][CommunicationConsent] fill-committed", {
    checked: true
  });
}
async function fillNativeSelect(select, answer, label) {
  const selectOptions = Array.from(select.options).map(option => ({
    value: option.value,
    text: option.textContent?.trim() || "",
    disabled: option.disabled,
    hidden: option.hidden
  }));
  const optionValue = resolveAshbyNativeSelectOptionValue(answer, selectOptions);
  if (optionValue === null) throw new FillError(`No matching native select option for label: ${label} with value: ${answer}`);
  const isApplied = await applyNativeSelectValue(select, optionValue);
  if (!isApplied) throw new FillError(`Native select value was not applied for label: ${label} with value: ${answer}`);
}
async function applyNativeSelectValue(select, optionValue) {
  const optionIndex = Array.from(select.options).findIndex(option => option.value === optionValue);
  if (optionIndex < 0) return false;
  const maxAttempts = selectControl.nativeMaxAttempts();
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    setNativeSelectValue(select, optionIndex, optionValue);
    dispatchNativeSelectEvents(select);
    await delay(attempt === 0 ? selectControl.nativeFirstDelayMs() : selectControl.nativeRetryDelayMs());
    if (select.value === optionValue) return true;
  }
  return select.value === optionValue;
}
function setNativeSelectValue(select, optionIndex, optionValue) {
  const valueSetter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value")?.set;
  const selectedIndexSetter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "selectedIndex")?.set;
  const previousValue = select.value;
  if (selectedIndexSetter) selectedIndexSetter.call(select, optionIndex);else select.selectedIndex = optionIndex;
  if (valueSetter) valueSetter.call(select, optionValue);else select.value = optionValue;
  Array.from(select.options).forEach((option, index) => {
    option.selected = index === optionIndex;
  });
  try {
    select._valueTracker?.setValue?.(previousValue);
  } catch (error) {
    console.warn("Ashby native select tracker update failed", error);
  }
}
function dispatchNativeSelectEvents(select) {
  select.focus();
  select.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true
  }));
  select.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true
  }));
  select.dispatchEvent(new MouseEvent("click", {
    bubbles: true
  }));
  select.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  }));
  select.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  }));
  select.blur();
}
function isNativeSelectElement(control) {
  return typeof HTMLSelectElement !== "undefined" && control instanceof HTMLSelectElement || control?.tagName === "SELECT";
}
function normalizeConsentText(rawText) {
  return rawText.normalize("NFKC").replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\s+/g, " ").trim();
}
async function setTextInputValue(input, newValue) {
  if (!input) throw new FillError("Text input element is null");
  input.focus();
  assertFieldWritable(input);
  input.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true
  }));
  input.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true
  }));
  input.dispatchEvent(new MouseEvent("click", {
    bubbles: true
  }));
  assertFieldWritable(input);
  setReactInputValue(input, newValue);
  dispatchTextInputEvents(input);
}
function dispatchTextInputEvents(input) {
  input.dispatchEvent(new InputEvent("input", {
    bubbles: true,
    cancelable: true,
    composed: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  }));
  input.dispatchEvent(new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true
  }));
  input.dispatchEvent(new KeyboardEvent("keyup", {
    bubbles: true,
    cancelable: true
  }));
}
async function verifyTextInputValue(input, expectedValue) {
  const retryCount = textField.verifyRetryCount();
  for (let attempt = 0; attempt < retryCount; attempt++) {
    if (isTextValueApplied(input, expectedValue) && isWritableAndValid(input)) return true;
    await delay(textField.verifyIntervalMs());
  }
  return isTextValueApplied(input, expectedValue) && isWritableAndValid(input);
}
function isWritableAndValid(input) {
  return !isDisabledOrReadOnly(input) && (input.validity?.valid ?? true);
}
function isDisabledOrReadOnly(control) {
  const formControl = control;
  return !!(formControl.disabled || formControl.readOnly || control.matches?.(":disabled") || control.getAttribute?.("aria-disabled") === "true" || control.getAttribute?.("aria-readonly") === "true");
}
function assertFieldWritable(control) {
  if (isDisabledOrReadOnly(control)) throw new FillError("Field is disabled or read-only");
}
/** A number as an <input type="number"> takes it (the HTML's valid floating-point number). */
const PLAIN_NUMBER = /^-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][-+]?\d+)?$/;
function normalizeInputValue(rawValue) {
  return String(rawValue ?? "").replace(/\r\n/g, "\n").trim();
}
function isTextValueApplied(input, expectedValue) {
  const actualText = normalizeInputValue(input.value);
  const expectedText = normalizeInputValue(expectedValue);
  return actualText === expectedText || (isDatePickerInput(input) ? isSameDateValue(actualText, expectedText) : !!isPhoneInput(input) && extractDigits(actualText) === extractDigits(expectedText));
}
function isDatePickerInput(input) {
  return input instanceof HTMLInputElement && (input.placeholder === textField.pickDatePlaceholder() || !!input.closest(textField.datepickerWrapperCss()));
}
function isPhoneInput(input) {
  return input instanceof HTMLInputElement && input.type === "tel";
}
function extractDigits(rawValue) {
  return String(rawValue ?? "").replace(/\D/g, "");
}
function isSameDateValue(actualValue, expectedValue) {
  const actualDate = parseDateValue(actualValue);
  const expectedDate = parseDateValue(expectedValue);
  return !!actualDate && !!expectedDate && (expectedDate.precision === "month" ? actualDate.date.isSame(expectedDate.date, "month") : actualDate.date.isSame(expectedDate.date, "day"));
}
function parseDateValue(rawValue) {
  const dateText = String(rawValue ?? "").trim();
  if (!dateText) return null;
  for (const monthFormat of MONTH_FORMATS) {
    const parsedMonth = dayjs(dateText, monthFormat, true);
    if (parsedMonth.isValid()) return {
      date: parsedMonth,
      precision: "month"
    };
  }
  for (const dayFormat of DAY_FORMATS) {
    const parsedDay = dayjs(dateText, dayFormat, true);
    if (parsedDay.isValid()) return {
      date: parsedDay,
      precision: "day"
    };
  }
  return null;
}
export async function fillComboboxField(field, answer) {
  const answerText = typeof answer === "string" ? answer : String(answer ?? "");
  if (isSchoolLikeLabel(field.label)) {
    const canonicalSchool = await resolveAshbyCanonicalSchool(answerText).catch(() => null);
    if (canonicalSchool) {
      const isSchoolFilled = await fillCanonicalSchoolCombobox(field, canonicalSchool);
      if (isSchoolFilled) return;
    }
  }
  const searchQueries = buildComboboxSearchQueries(field, answerText);
  for (const searchQuery of searchQueries) {
    await typeComboboxSearch(field.$input, searchQuery);
    const matchedOption = await waitForComboboxOption(answerText, field.options);
    if (matchedOption) {
      matchedOption.click();
      await delay(combobox.commitDelayMs());
      return;
    }
  }
  clearComboboxInput(field.$input);
  throw new FillError(`No matching combobox option for label: ${field.label} with value: ${answerText}`);
}
export function findExactAshbyComboboxOption(target, optionElements) {
  const normalizedTarget = normalizeComboboxText(target);
  if (!normalizedTarget) return null;
  const exactMatches = optionElements.filter(optionElement => normalizeComboboxText(optionElement.textContent ?? "") === normalizedTarget);
  return exactMatches.length === 1 ? exactMatches[0] : null;
}
async function clickExactComboboxOption(target, getInput) {
  const deadline = Date.now() + locationFill.optionWaitMs();
  for (;;) {
    checkpoint();
    const input = getInput();
    const listboxId = input.getAttribute("aria-expanded") === "true" ? input.getAttribute("aria-controls") : null;
    const listbox = listboxId ? document.getElementById(listboxId) : null;
    const optionElements = listbox ? Array.from(listbox.querySelectorAll(combobox.controlledOptionCss())) : [];
    const exactOption = findExactAshbyComboboxOption(target, optionElements);
    if (exactOption) {
      checkpoint();
      getInput();
      exactOption.click();
      return true;
    }
    const remainingMs = deadline - Date.now();
    if (remainingMs <= 0) return false;
    await delay(Math.min(combobox.pollIntervalMs(), remainingMs));
  }
}
function getConnectedTextControl(domField) {
  const control = domField.getControl();
  return control?.isConnected && (control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement) ? control : null;
}
async function waitForLocationCommit(domField, target) {
  const normalizedTarget = normalizeComboboxText(target);
  const deadline = Date.now() + locationFill.commitWaitMs();
  for (;;) {
    checkpoint();
    const input = getConnectedTextControl(domField);
    if (input && normalizeComboboxText(input.value) === normalizedTarget && input.getAttribute("aria-expanded") !== "true") {
      const fieldState = await readAshbyDomField(domField);
      checkpoint();
      if (fieldState && getConnectedTextControl(domField) === input && normalizeComboboxText(input.value) === normalizedTarget && input.getAttribute("aria-expanded") !== "true") return input;
    }
    const remainingMs = deadline - Date.now();
    if (remainingMs <= 0) return null;
    await delay(Math.min(combobox.pollIntervalMs(), remainingMs));
  }
}
export async function fillResolvedLocationCombobox(field, resolvedLocation) {
  const target = String(resolvedLocation ?? "").trim();
  if (!target) throw new FillError("Resolved Ashby location value is empty");
  const domField = createAshbyDomField(field.$input, field.label);
  const getCurrentInput = () => getConnectedTextControl(domField);
  const input = getCurrentInput();
  if (!input) throw new FillError("Ashby location input is unavailable");
  console.info("[Ashby][GeoLocation] exact-fill-start", {
    label: field.label,
    targetLength: target.length
  });
  input.setAttribute("data-ti-ashby-resolve-stage", "exact-fill");
  const initialValue = input.value;
  const wasExpanded = input.getAttribute("aria-expanded") === "true";
  let hasTypedTarget = false;
  let hasUserInput = false;
  const handleUserInput = event => {
    hasUserInput ||= event.isTrusted;
  };
  const isInputUntouched = () => !hasUserInput && getCurrentInput() === input;
  const assertInputUnchanged = () => {
    if (!isInputUntouched() || input.value !== (hasTypedTarget ? target : initialValue)) throw new FillError("Ashby location changed during search");
    return input;
  };
  input.addEventListener("input", handleUserInput);
  try {
    checkpoint();
    await typeComboboxSearch(input, target, () => {
      checkpoint();
      assertInputUnchanged();
      hasTypedTarget = true;
    });
    const isOptionClicked = await clickExactComboboxOption(target, assertInputUnchanged);
    checkpoint();
    if (!isOptionClicked) {
      input.setAttribute("data-ti-ashby-resolve-stage", "no-exact-option");
      throw new FillError(`No exact combobox option for label: ${field.label}`);
    }
    getCurrentInput()?.setAttribute("data-ti-ashby-resolve-stage", "verifying-commit");
    await delay(combobox.commitDelayMs());
    const committedInput = await waitForLocationCommit(domField, target);
    if (!committedInput) {
      getCurrentInput()?.setAttribute("data-ti-ashby-resolve-stage", "uncommitted-selection");
      throw new FillError(`Ashby location selection did not commit for label: ${field.label}`);
    }
    console.info("[Ashby][GeoLocation] exact-fill-committed", {
      label: field.label,
      committedLength: committedInput.value.length
    });
    committedInput.setAttribute("data-ti-ashby-resolve-stage", "committed");
  } catch (error) {
    if (isInputUntouched() && input.getAttribute("aria-expanded") === "true" && (hasTypedTarget ? input.value === target : !wasExpanded && input.value === initialValue)) {
      dispatchEscapeKey(input);
      if (isInputUntouched() && input.value === (hasTypedTarget ? target : initialValue)) input.blur();
      if (!initialValue && hasTypedTarget && isInputUntouched() && input.value === target) clearComboboxInput(input);
    }
    throw error;
  } finally {
    input.removeEventListener("input", handleUserInput);
  }
}
async function fillCanonicalSchoolCombobox(field, schoolName) {
  await typeComboboxSearch(field.$input, schoolName);
  const matchedOption = await waitForCanonicalOption(schoolName);
  return !!matchedOption && (matchedOption.click(), await delay(combobox.commitDelayMs()), true);
}
async function waitForCanonicalOption(schoolName) {
  const maxTries = combobox.pollMaxTry();
  const normalizedTarget = normalizeComboboxText(schoolName);
  if (!normalizedTarget) return null;
  for (let attempt = 0; attempt < maxTries; attempt++) {
    const optionElements = document.querySelectorAll(combobox.listboxOptionsCss());
    let prefixMatch = null;
    let partialMatch = null;
    for (const optionElement of optionElements) {
      const optionText = normalizeComboboxText(optionElement.textContent ?? "");
      if (optionText === normalizedTarget) return optionElement;
      if (!prefixMatch && optionText.startsWith(normalizedTarget)) prefixMatch = optionElement;else if (!partialMatch && optionText.includes(normalizedTarget)) partialMatch = optionElement;
    }
    if (prefixMatch ?? partialMatch) return prefixMatch ?? partialMatch;
    await delay(combobox.pollIntervalMs());
  }
  return null;
}
function dispatchEscapeKey(input) {
  input.dispatchEvent(new KeyboardEvent("keydown", {
    key: "Escape",
    bubbles: true,
    cancelable: true
  }));
  input.dispatchEvent(new KeyboardEvent("keyup", {
    key: "Escape",
    bubbles: true
  }));
}
function clearComboboxInput(input) {
  if (input) {
    setReactInputValue(input, "");
    input.dispatchEvent(new InputEvent("input", {
      bubbles: true,
      cancelable: true,
      composed: true
    }));
    input.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true,
      cancelable: true
    }));
    input.blur();
  }
}
function setReactInputValue(input, newValue) {
  const prototype = input instanceof HTMLTextAreaElement ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
  const valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  const previousValue = input.value;
  if (valueSetter) valueSetter.call(input, newValue);else input.value = newValue;
  try {
    const valueTracker = input?._valueTracker;
    if (valueTracker?.setValue) valueTracker.setValue(previousValue);
  } catch (error) {
    console.warn("Ashby react input tracker update failed", error);
  }
}
function buildComboboxSearchQueries(field, answerText) {
  const queries = [];
  const addQuery = query => {
    const trimmedQuery = query.trim();
    if (trimmedQuery) if (!queries.some(existingQuery => normalizeComboboxText(existingQuery) === normalizeComboboxText(trimmedQuery))) queries.push(trimmedQuery);
  };
  for (const primaryQuery of (addQuery(answerText), getPrimarySearchQueries(answerText, field.label, field.options))) addQuery(primaryQuery);
  for (const fallbackQuery of getFallbackSearchQueries(answerText, field.label, field.options)) addQuery(fallbackQuery);
  return queries;
}
function getPrimarySearchQueries(answerText, label, knownOptions = []) {
  const normalizedAnswer = normalizeComboboxText(answerText);
  if (!normalizedAnswer) return [];
  const queries = [];
  const bestOptionText = findBestOptionText(answerText, knownOptions);
  const answerWords = normalizedAnswer.split(" ").filter(Boolean);
  const commaParts = splitAndTrim(answerText, ",");
  const dashParts = splitByDash(answerText);
  if (isSchoolLikeLabel(label)) {
    if (bestOptionText) {
      const optionWords = normalizeComboboxText(bestOptionText).split(" ").filter(Boolean);
      if (optionWords.length >= 2) queries.push(optionWords.slice(0, Math.min(optionWords.length, 4)).join(" "));
    }
    if (answerWords.length >= 4) queries.push(answerWords.slice(0, 4).join(" "));else if (answerWords.length >= 2) queries.push(answerWords.join(" "));
  } else {
    if (bestOptionText) queries.push(bestOptionText);
    if (commaParts[0]) queries.push(commaParts[0]);
    if (dashParts[0]) queries.push(dashParts[0]);
  }
  if (queries.length === 0 && answerWords.length >= 2) queries.push(answerWords.slice(0, Math.min(answerWords.length, 3)).join(" "));
  return queries;
}
function getFallbackSearchQueries(answerText, label, knownOptions = []) {
  const normalizedAnswer = normalizeComboboxText(answerText);
  const queries = [];
  const bestOptionText = findBestOptionText(answerText, knownOptions);
  for (const segment of (bestOptionText && queries.push(bestOptionText), splitSearchSegments(answerText, label))) queries.push(segment);
  if (normalizedAnswer.includes(" ")) {
    const answerWords = normalizedAnswer.split(" ").filter(Boolean);
    for (let wordCount = answerWords.length - 1; wordCount >= 2; wordCount--) queries.push(answerWords.slice(0, wordCount).join(" "));
  }
  return queries;
}
function splitSearchSegments(answerText, label) {
  const normalizedAnswer = normalizeComboboxText(answerText);
  const segments = [];
  const commaParts = normalizedAnswer.split(",").map(commaPart => commaPart.trim()).filter(Boolean);
  segments.push(...commaParts);
  const dashParts = normalizedAnswer.split(/\s+-\s+|-/).map(dashPart => dashPart.trim()).filter(Boolean);
  segments.push(...dashParts);
  const answerWords = normalizedAnswer.split(" ").filter(Boolean);
  if (isSchoolLikeLabel(label) && answerWords.length >= 2) segments.push(answerWords.slice(0, Math.min(answerWords.length, 4)).join(" "));
  return Array.from(new Set(segments.map(segment => segment.trim()).filter(Boolean)));
}
async function waitForComboboxOption(answerText, knownOptions = []) {
  const maxTries = combobox.pollMaxTry();
  for (let attempt = 0; attempt < maxTries; attempt++) {
    const optionElements = Array.from(document.querySelectorAll(combobox.listboxOptionsCss()));
    const matchedOption = findBestComboboxOption(answerText, optionElements, knownOptions);
    if (matchedOption) return matchedOption;
    await delay(combobox.pollIntervalMs());
  }
  return null;
}
function findBestComboboxOption(answerText, optionElements, knownOptions = []) {
  if (optionElements.length === 0) return null;
  const normalizedAnswer = normalizeComboboxText(answerText);
  const bestOptionText = findBestOptionText(answerText, knownOptions);
  const normalizedBestOption = normalizeComboboxText(bestOptionText);
  const directMatch = optionElements.find(exactCandidate => {
    const exactCandidateText = normalizeComboboxText(exactCandidate.textContent ?? "");
    return exactCandidateText === normalizedAnswer || normalizedBestOption && exactCandidateText === normalizedBestOption;
  }) || optionElements.find(partialCandidate => {
    const partialCandidateText = normalizeComboboxText(partialCandidate.textContent ?? "");
    return partialCandidateText.includes(normalizedAnswer) || normalizedAnswer.includes(partialCandidateText);
  });
  if (directMatch) return directMatch;
  const candidates = optionElements.map(optionElement => ({
    element: optionElement,
    text: optionElement.textContent ?? "",
    normalized: normalizeComboboxText(optionElement.textContent ?? "")
  }));
  const fuzzyMatch: any = fuzzyFindCandidate(answerText, candidates);
  return fuzzyMatch?.element || null;
}
function findBestOptionText(answerText, knownOptions = []) {
  if (!knownOptions.length) return "";
  const bestCandidate: any = fuzzyFindCandidate(answerText, knownOptions.map(optionText => ({
    text: optionText,
    normalized: normalizeComboboxText(optionText)
  })));
  return bestCandidate?.text || "";
}
function normalizeComboboxText(rawText) {
  return String(rawText ?? "").normalize("NFKC").replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[(),]/g, " ").replace(/\s*-\s*/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
}
function fuzzyFindCandidate(query, candidates) {
  if (!candidates.length) return null;
  const fuse = new fuseJs(candidates, {
    keys: ["normalized", "text"],
    includeScore: true,
    ignoreLocation: true,
    threshold: 0.35,
    minMatchCharLength: 2
  });
  const normalizedQuery = normalizeComboboxText(query);
  const [bestResult] = fuse.search(normalizedQuery);
  return bestResult?.item || null;
}
function isSchoolLikeLabel(label) {
  const lowerLabel = label.toLowerCase();
  return combobox.schoolLikeKeywords().some(keyword => lowerLabel.includes(keyword));
}
function splitAndTrim(text, separator) {
  return text.split(separator).map(part => part.trim()).filter(Boolean);
}
function splitByDash(text) {
  return text.split(/\s+-\s+|-/).map(part => part.trim()).filter(Boolean);
}
async function typeComboboxSearch(input, searchText, beforeInput?) {
  if (!input) return;
  input.focus();
  input.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true
  }));
  await delay(combobox.searchFocusDelayMs());
  beforeInput?.();
  const inputPrototype = Object.getPrototypeOf(input);
  const valueSetter = Object.getOwnPropertyDescriptor(inputPrototype, "value")?.set;
  if (valueSetter) valueSetter.call(input, searchText);else input.value = searchText;
  input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  input.dispatchEvent(new KeyboardEvent("keydown", {
    bubbles: true
  }));
  input.dispatchEvent(new KeyboardEvent("keyup", {
    bubbles: true
  }));
  await delay(combobox.searchSettleDelayMs());
}
export async function clearExistingResume(root = document) {
  const resumeInput = getAshbyResumeInput(root);
  const fieldEntrySelector = upload.fieldEntryContainerCss();
  const fieldEntry = resumeInput?.closest(fieldEntrySelector);
  if (!fieldEntry) return false;
  const fileInputs = fieldEntry.querySelectorAll(upload.fileInputCss());
  if (fileInputs.length !== 1 || fileInputs[0] !== resumeInput) return false;
  const deleteButtons = getOrderedNodesSafe(upload.deleteFileButtonXp(), fieldEntry);
  const [deleteButton] = deleteButtons;
  return !(deleteButtons.length !== 1 || deleteButton?.tagName !== "BUTTON" || deleteButton.closest(fieldEntrySelector) !== fieldEntry || !fieldEntry.contains(deleteButton) || deleteButton.matches(':disabled, [aria-disabled="true"]')) && (checkpoint(), deleteButton.click(), await delay(upload.deleteDelayMs()), true);
}

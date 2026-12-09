import { isExactChoiceMatch, findExactChoice } from "../../fill/methods/choice-match";
import { delay } from "../../utils/delay";
import { uploadFiles } from "../../fill/methods/dom";
import { fillCheckbox } from "../../fill/crawler/utils/checkbox";
import { getFirstOrderedNode } from "../../core/xpath";
import { fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { waitForCondition } from "../../fill/methods/observer";
import { getFormSnapshot } from "./rules";
import { sendAutofillAnswerPairEvent } from "../autofill-answer-pair-tracking";
import { buildTypeaheadInputSteps } from "./typeahead";
import { useUrlStore } from "../../store/url";
import { SUPPORT_FILE_INPUT_ID, SUPPORT_FILE_CONTAINER_ID, FILES_AND_LINKS_TITLE_ID, FILES_AND_LINKS_GROUP_LABEL, SUPPORT_FILE_DESCRIPTION_ID, SUPPORT_FILE_ROW_SELECTOR, SUPPORT_FILE_NAME_ID_PREFIX, SUPPORT_FILE_CATEGORY_ID_PREFIX, SUPPORT_FILE_REMOVE_ID_PREFIX, COVER_LETTER_CATEGORY_VALUE, COVER_LETTER_STEP_TITLE, CLEAR_STEP_DELAY_MS, TYPE_STEP_DELAY_MS, TIMEOUT_MS as TIMEOUT_MS_2, SKILLS_INPUT_ID } from "../../constants/sites/apple";
import { LOWERCASE_MONTH_ABBREVIATIONS, TIMEOUT_MS } from "../../constants/sites/shared";
function normalizeLabel(label) {
  return label.trim().replace(/\*/g, "").replace(/\(optional\)/gi, "").replace(/\s+/g, " ").trim().toLowerCase();
}
function findElementByLabel(label, elementType = "input") {
  if (!label) return null;
  const normalizedLabel = normalizeLabel(label);
  const labelSpans = document.querySelectorAll("span.form-textbox-label");
  for (const labelSpan of Array.from(labelSpans)) {
    const labelText = labelSpan.textContent || "";
    const normalizedLabelText = normalizeLabel(labelText);
    if (normalizedLabelText === normalizedLabel) {
      const fieldContainer = labelSpan.parentElement;
      if (!fieldContainer) continue;
      if (elementType === "input") {
        const inputElement = fieldContainer.querySelector("input, textarea");
        if (inputElement) return inputElement;
      } else if (elementType === "select") {
        const selectElement = fieldContainer.querySelector("select");
        if (selectElement) return selectElement;
      } else if (elementType === "container") return fieldContainer;
    }
  }
  console.warn("[Apple] Could not find element by label:", label);
  return null;
}
function resolveElementInDom(element, label, elementType = "input") {
  if (document.contains(element)) return element;
  console.warn("[Apple] Element no longer in DOM, attempting to refind by label:", label);
  const refoundElement = findElementByLabel(label, elementType);
  return refoundElement || null;
}
function dispatchPointerClickEvents(element) {
  const eventInit = {
    bubbles: true,
    cancelable: true,
    view: window
  };
  element.dispatchEvent(new PointerEvent("pointerover", eventInit));
  element.dispatchEvent(new MouseEvent("mouseover", eventInit));
  element.dispatchEvent(new PointerEvent("pointerenter", eventInit));
  element.dispatchEvent(new MouseEvent("mouseenter", eventInit));
  element.dispatchEvent(new PointerEvent("pointerdown", eventInit));
  element.dispatchEvent(new MouseEvent("mousedown", eventInit));
  element.dispatchEvent(new PointerEvent("pointerup", eventInit));
  element.dispatchEvent(new MouseEvent("mouseup", eventInit));
  element.dispatchEvent(new MouseEvent("click", eventInit));
}
function normalizeFileName(text) {
  return text?.trim().toLowerCase() || "";
}
export function getAppleCurrentStepTitle() {
  return document.querySelector('li.apply-progress-step[aria-current="step"] .apply-progress-label span')?.textContent?.trim().toLowerCase() || "";
}
export function isAppleCoverLetterStep() {
  return getAppleCurrentStepTitle() === COVER_LETTER_STEP_TITLE;
}
function getSupportFileSection() {
  const titleElement = document.getElementById(FILES_AND_LINKS_TITLE_ID);
  const supportFileContainer = document.getElementById(SUPPORT_FILE_CONTAINER_ID);
  return titleElement?.closest(".row.pt-30") || supportFileContainer?.closest('[role="group"]') || document.querySelector(`[role="group"][aria-label="${FILES_AND_LINKS_GROUP_LABEL}"]`) || document.getElementById(SUPPORT_FILE_DESCRIPTION_ID)?.closest('[role="group"]');
}
function parseSupportFileRow(row) {
  const fileNameInput = row.querySelector(`input[id^="${SUPPORT_FILE_NAME_ID_PREFIX}"]`);
  const categorySelect = row.querySelector(`select[id^="${SUPPORT_FILE_CATEGORY_ID_PREFIX}"]`);
  const deleteButton = row.querySelector(`button[id^="${SUPPORT_FILE_REMOVE_ID_PREFIX}"]`);
  return {
    row,
    fileNameInput,
    categorySelect,
    deleteButton,
    fileName: fileNameInput?.value?.trim() || "",
    categoryValue: categorySelect?.value?.trim() || "",
    hasCoverLetterOption: !!categorySelect?.querySelector(`option[value="${COVER_LETTER_CATEGORY_VALUE}"]`)
  };
}
export function getAppleCoverLetterUploadDom() {
  const section = getSupportFileSection();
  const uploadedList = section?.querySelector('ul[role="list"]');
  const rows = Array.from(uploadedList?.querySelectorAll(SUPPORT_FILE_ROW_SELECTOR) || []).map(rowElement => parseSupportFileRow(rowElement)).filter(row => !!row.fileNameInput || !!row.categorySelect || !!row.deleteButton);
  return {
    section,
    description: document.getElementById(SUPPORT_FILE_DESCRIPTION_ID),
    input: document.getElementById(SUPPORT_FILE_CONTAINER_ID)?.querySelector(`input[type="file"]#${SUPPORT_FILE_INPUT_ID}`) || document.getElementById(SUPPORT_FILE_INPUT_ID),
    uploadedList,
    rows
  };
}
function isCoverLetterSlotReady(uploadDom) {
  const descriptionText = uploadDom.description?.textContent?.toLowerCase() || "";
  const titleElement = document.getElementById(FILES_AND_LINKS_TITLE_ID);
  const supportFileContainer = document.getElementById(SUPPORT_FILE_CONTAINER_ID);
  return !!titleElement && !!supportFileContainer && !!uploadDom.section && !!uploadDom.input && descriptionText.includes("cover letter");
}
function isCompleteSupportFileRow(row) {
  return !!(row?.fileNameInput && row?.deleteButton && row?.categorySelect && row.fileName);
}
function findCoverLetterRow(uploadDom, matchOptions: Record<string, any> = {}) {
  const expectedFileName = normalizeFileName(matchOptions.expectedFileName);
  const reversedRows = [...uploadDom.rows].reverse();
  return reversedRows.find(row => {
    if (!isCompleteSupportFileRow(row) || !row.hasCoverLetterOption) return false;
    const isFileNameMatch = !expectedFileName || normalizeFileName(row.fileName) === expectedFileName;
    return !!isFileNameMatch && (row.categoryValue === COVER_LETTER_CATEGORY_VALUE || !!matchOptions.allowUncategorizedMatch);
  }) || null;
}
function findExistingCoverLetterRow(uploadDom, fileName) {
  const normalizedFileName = normalizeFileName(fileName);
  return [...uploadDom.rows].reverse().find(row => !!isCompleteSupportFileRow(row) && !!row.hasCoverLetterOption && (row.categoryValue === COVER_LETTER_CATEGORY_VALUE || normalizeFileName(row.fileName) === normalizedFileName)) || null;
}
function isCoverLetterUploadVerified(expectedFileName) {
  const uploadDom = getAppleCoverLetterUploadDom();
  const coverLetterRow = findCoverLetterRow(uploadDom, {
    expectedFileName
  });
  return !!(coverLetterRow && isCompleteSupportFileRow(coverLetterRow) && coverLetterRow.categoryValue === COVER_LETTER_CATEGORY_VALUE && (!expectedFileName || normalizeFileName(coverLetterRow.fileName) === normalizeFileName(expectedFileName)));
}
export function getAppleCoverLetterStatus() {
  if (!isAppleCoverLetterStep()) return "";
  const uploadDom = getAppleCoverLetterUploadDom();
  return uploadDom.input && isCoverLetterSlotReady(uploadDom) ? (uploadDom.input as HTMLInputElement).required || uploadDom.input.getAttribute("aria-required") === "true" ? "required" : "optional" : "";
}
async function setCoverLetterCategory(expectedFileName) {
  const coverLetterRow = findCoverLetterRow(getAppleCoverLetterUploadDom(), {
    expectedFileName,
    allowUncategorizedMatch: true
  });
  return !!coverLetterRow?.categorySelect && !!coverLetterRow.hasCoverLetterOption && (coverLetterRow.categorySelect.focus(), coverLetterRow.categorySelect.value = COVER_LETTER_CATEGORY_VALUE, coverLetterRow.categorySelect.dispatchEvent(new Event("input", {
    bubbles: true
  })), coverLetterRow.categorySelect.dispatchEvent(new Event("change", {
    bubbles: true
  })), coverLetterRow.categorySelect.dispatchEvent(new Event("blur", {
    bubbles: true
  })), await waitForCondition(() => isCoverLetterUploadVerified(expectedFileName), {
    timeout: 5000,
    interval: 100,
    observeTarget: getAppleCoverLetterUploadDom().section || document.body
  }));
}
async function removeExistingCoverLetterRows(fileName) {
  let attempt = 0;
  while (attempt < 3) {
    const existingRow = findExistingCoverLetterRow(getAppleCoverLetterUploadDom(), fileName);
    if (!existingRow?.deleteButton) return true;
    existingRow.deleteButton.click();
    const isRemoved = await waitForCondition(() => !findExistingCoverLetterRow(getAppleCoverLetterUploadDom(), fileName), {
      timeout: 5000,
      interval: 100,
      observeTarget: getAppleCoverLetterUploadDom().section || document.body
    });
    if (isRemoved) return true;
    attempt += 1;
  }
  return false;
}
function setNativeValue(input, value) {
  const prototype = input instanceof HTMLTextAreaElement ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
  const valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  if (valueSetter) {
    valueSetter.call(input, value);
    return;
  }
  input.value = value;
}
function dispatchInputEvents(input, nextValue, previousValue) {
  const insertedText = nextValue.length > previousValue.length ? nextValue.slice(previousValue.length) : null;
  const deletedText = nextValue.length < previousValue.length ? previousValue.slice(nextValue.length) : null;
  const eventData = insertedText ?? deletedText ?? "";
  const inputType = insertedText ? "insertText" : deletedText ? "deleteContentBackward" : "insertReplacementText";
  try {
    input.dispatchEvent(new InputEvent("beforeinput", {
      data: eventData,
      inputType,
      bubbles: true,
      cancelable: true
    }));
  } catch {}
  try {
    input.dispatchEvent(new InputEvent("input", {
      data: eventData,
      inputType,
      bubbles: true
    }));
  } catch {
    input.dispatchEvent(new Event("input", {
      bubbles: true
    }));
  }
}
async function typeIntoTypeahead(input, text) {
  const inputSteps = buildTypeaheadInputSteps(input.value || "", text);
  for (const stepValue of inputSteps) {
    const previousValue = input.value || "";
    const key = stepValue.length > previousValue.length ? stepValue.slice(-1) : "Backspace";
    input.dispatchEvent(new KeyboardEvent("keydown", {
      key,
      bubbles: true,
      cancelable: true
    }));
    setNativeValue(input, stepValue);
    dispatchInputEvents(input, stepValue, previousValue);
    input.dispatchEvent(new KeyboardEvent("keyup", {
      key,
      bubbles: true,
      cancelable: true
    }));
    await delay(stepValue === "" ? CLEAR_STEP_DELAY_MS : TYPE_STEP_DELAY_MS);
  }
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
}
async function commitWithEnter(input) {
  input.dispatchEvent(new KeyboardEvent("keydown", {
    key: "Enter",
    bubbles: true,
    cancelable: true
  }));
  input.dispatchEvent(new KeyboardEvent("keypress", {
    key: "Enter",
    bubbles: true,
    cancelable: true
  }));
  input.dispatchEvent(new KeyboardEvent("keyup", {
    key: "Enter",
    bubbles: true,
    cancelable: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  input.dispatchEvent(new FocusEvent("blur", {
    bubbles: true
  }));
  await blurPage();
  await delay(100);
}
export async function fillInputTextField(inputElement, value, label) {
  if (!inputElement || typeof value !== "string" || !value.trim()) return false;
  let targetInput = inputElement;
  if (label) {
    const refoundInput = resolveElementInDom(inputElement, label, "input");
    if (!refoundInput) return false;
    targetInput = refoundInput;
  }
  const isInputEditable = () => targetInput.isConnected && !targetInput.matches(":disabled") && !targetInput.readOnly && targetInput.getAttribute("aria-disabled") !== "true";
  if (!isInputEditable()) return false;
  const probeInput = targetInput.cloneNode();
  probeInput.value = value;
  return !!(probeInput.value === value && probeInput.checkValidity()) && (targetInput.focus(), await delay(50), !!isInputEditable() && (setNativeValue(targetInput, value), targetInput.dispatchEvent(new Event("input", {
    bubbles: true
  })), targetInput.dispatchEvent(new Event("change", {
    bubbles: true
  })), targetInput.dispatchEvent(new Event("blur", {
    bubbles: true
  })), await blurPage(), await delay(50), isInputEditable() && targetInput.value === value && targetInput.checkValidity() && targetInput.getAttribute("aria-invalid") !== "true"));
}
export async function fillListbox(inputElement, value, label) {
  if (!inputElement || !value) return;
  let targetInput = inputElement;
  if (label) {
    const refoundInput = resolveElementInDom(inputElement, label, "input");
    if (!refoundInput) return;
    targetInput = refoundInput;
  }
  const normalizeOptionText = text => text.replace(/\s+/g, " ").trim().toLowerCase();
  const getTypeaheadContainer = () => targetInput.closest(".typeahead-container") || targetInput.parentElement?.closest(".typeahead-container");
  const getOptionButtons = () => {
    const typeaheadContainer = getTypeaheadContainer();
    const listboxId = targetInput.getAttribute("aria-controls") || targetInput.getAttribute("aria-owns");
    const controlledListbox = listboxId ? document.getElementById(listboxId) : null;
    const listbox = controlledListbox || typeaheadContainer?.querySelector('[role="listbox"], .typeahead-list') || document.querySelector('div.typeahead-list, [role="listbox"]');
    return Array.from(listbox?.querySelectorAll('button[role="option"], button.typeahead-button[role="option"]') || []);
  };
  const waitForVisibleOptions = async () => {
    const startTime = Date.now();
    while (Date.now() - startTime < TIMEOUT_MS) {
      const shownOptions = getOptionButtons().filter(optionButton => optionButton.offsetParent !== null);
      if (shownOptions.length > 0) return shownOptions;
      await delay(100);
    }
    return [];
  };
  const selectOption = async optionButton => {
    optionButton.scrollIntoView({
      block: "nearest"
    });
    targetInput.dispatchEvent(new KeyboardEvent("keydown", {
      key: "ArrowDown",
      bubbles: true,
      cancelable: true
    }));
    await delay(50);
    optionButton.focus();
    optionButton.dispatchEvent(new FocusEvent("focus", {
      bubbles: true
    }));
    dispatchPointerClickEvents(optionButton);
    optionButton.click();
    optionButton.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Enter",
      bubbles: true,
      cancelable: true
    }));
    optionButton.dispatchEvent(new KeyboardEvent("keyup", {
      key: "Enter",
      bubbles: true,
      cancelable: true
    }));
    targetInput.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    targetInput.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    targetInput.dispatchEvent(new FocusEvent("blur", {
      bubbles: true
    }));
    await blurPage();
  };
  targetInput.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
  dispatchPointerClickEvents(targetInput);
  targetInput.focus();
  targetInput.dispatchEvent(new FocusEvent("focus", {
    bubbles: true
  }));
  await delay(100);
  await typeIntoTypeahead(targetInput, value);
  const visibleOptions = await waitForVisibleOptions();
  if (visibleOptions.length === 0) {
    await commitWithEnter(targetInput);
    return;
  }
  const normalizedValue = normalizeOptionText(value);
  const exactOption = visibleOptions.find(option => {
    const optionText = normalizeOptionText(option.textContent || "");
    return optionText === normalizedValue;
  });
  const matchedOption = exactOption || visibleOptions.find(option => {
    const optionText = normalizeOptionText(option.textContent || "");
    return isExactChoiceMatch(optionText, normalizedValue);
  });
  const targetOption = matchedOption ?? null;
  if (targetOption) {
    await selectOption(targetOption);
    await delay(300);
  } else await commitWithEnter(targetInput);
}
export async function fillSelectField(selectElement, values, label?) {
  if (!selectElement || !Array.isArray(values) || !values.length || values.some(value => typeof value !== "string" || !value.trim())) return false;
  const uniqueValues = [...new Set(values.map(value => value.trim().toLowerCase()))];
  if (uniqueValues.length !== 1) return false;
  const targetSelect = label ? resolveElementInDom(selectElement, label, "select") : selectElement;
  if (!targetSelect) return false;
  const isSelectEnabled = () => targetSelect.isConnected && !targetSelect.matches(":disabled") && targetSelect.getAttribute("aria-disabled") !== "true";
  if (!isSelectEnabled()) return false;
  const targetValue = uniqueValues[0];
  const matchingOptions = Array.from(targetSelect.options).filter(option => option.text.trim().toLowerCase() === targetValue || option.value.toLowerCase() === targetValue);
  if (matchingOptions.length !== 1) return false;
  const targetOption = matchingOptions[0];
  const isOptionEnabled = () => targetOption.isConnected && !targetOption.disabled && !targetOption.closest("optgroup")?.disabled;
  return !!isOptionEnabled() && Array.from(targetSelect.options).filter(option => option.value === targetOption.value).length === 1 && (targetSelect.selectedIndex = Array.from(targetSelect.options).indexOf(targetOption), targetSelect.dispatchEvent(new Event("input", {
    bubbles: true
  })), targetSelect.dispatchEvent(new Event("change", {
    bubbles: true
  })), await delay(100), isSelectEnabled() && isOptionEnabled() && targetOption.selected && targetSelect.value === targetOption.value && targetSelect.checkValidity() && targetSelect.getAttribute("aria-invalid") !== "true");
}
export async function fillCustomDropdown(containerElement, values, label) {
  if (!containerElement || !values || values.length === 0) return;
  let dropdownContainer = containerElement;
  if (label) {
    const refoundContainer = resolveElementInDom(containerElement, label, "container");
    if (!refoundContainer) return;
    dropdownContainer = refoundContainer;
  }
  const targetValue = values[0];
  const toggleButton = dropdownContainer.querySelector("button");
  if (toggleButton) {
    toggleButton.click();
    await delay(200);
  }
  const optionInputs = Array.from(dropdownContainer.querySelectorAll("ul li input"));
  const matchingInput = optionInputs.find(optionInput => optionInput.value.toLowerCase() === targetValue.toLowerCase());
  if (matchingInput) {
    matchingInput.click();
    await delay(100);
  } else if (toggleButton) {
    toggleButton.click();
    await delay(100);
  }
}
export async function fillRadioGroup(rule, values) {
  if (!rule.$checkboxs || !values || values.length === 0) return;
  const normalizeText = text => text.replace(/\s+/g, " ").trim().toLowerCase();
  normalizeText(values[0]);
  const choices = (rule.options || []).map((optionLabel, index) => ({
    label: optionLabel,
    index
  }));
  const matchedIndex = findExactChoice(choices, values[0], choice => choice.label)?.index;
  if (matchedIndex !== undefined && matchedIndex !== -1 && rule.$checkboxs[matchedIndex]) {
    const radio = rule.$checkboxs[matchedIndex];
    if (!radio.checked) {
      const radioLabel = rule.options?.[matchedIndex] ? rule.$label?.querySelector(`label[for="${radio.id}"]`) : null;
      radio.focus();
      radio.dispatchEvent(new Event("focus", {
        bubbles: true
      }));
      radio.dispatchEvent(new MouseEvent("mousedown", {
        bubbles: true,
        cancelable: true,
        view: window
      }));
      radio.dispatchEvent(new MouseEvent("mouseup", {
        bubbles: true,
        cancelable: true,
        view: window
      }));
      radio.click();
      radio.dispatchEvent(new Event("input", {
        bubbles: true
      }));
      radio.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      if (radioLabel) radioLabel.click();
      await delay(100);
    }
  }
}
export async function fillAgreementCheckbox() {
  const consentCheckbox = getFirstOrderedNode('.//input[@type="checkbox" and @id="selfdisclosure-active-consent-checkbox-consent"]');
  if (consentCheckbox) await fillCheckbox(consentCheckbox, true);
}
export async function openDisabilityModal() {
  const existingModal = document.getElementById("selfdisclosure-disabilitymodal-modal");
  if (existingModal) return existingModal;
  const updateFormButton = Array.from(document.querySelectorAll("button")).find(button => button.textContent?.trim() === "Update Form");
  if (!updateFormButton) return null;
  updateFormButton.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
  updateFormButton.click();
  const startTime = Date.now();
  while (Date.now() - startTime < TIMEOUT_MS_2) {
    const modal = document.getElementById("selfdisclosure-disabilitymodal-modal");
    if (modal) {
      await delay(500);
      return modal;
    }
    await delay(100);
  }
  return null;
}
export async function submitDisabilityModal() {
  const submitButton = document.getElementById("selfdisclosure-disability-modal-submit-button");
  if (!submitButton) return false;
  submitButton.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
  submitButton.click();
  const startTime = Date.now();
  while (Date.now() - startTime < TIMEOUT_MS_2) {
    if (!document.getElementById("selfdisclosure-disabilitymodal-modal")) {
      await delay(300);
      return true;
    }
    await delay(100);
  }
  return false;
}
export async function selectManualFillOption() {
  const manualOption = document.getElementById("manualOption") as any;
  if (!manualOption) return;
  if (!manualOption.checked) {
    manualOption.click();
    manualOption.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(300);
  }
  await delay(200);
  const continueButton = document.getElementById("apply-step-continue-button");
  if (continueButton) {
    continueButton.click();
    await delay(500);
  }
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const removeResumeButton = document.getElementById("resume-remove");
  if (removeResumeButton) {
    removeResumeButton.dispatchEvent(new MouseEvent("mousedown", {
      bubbles: true,
      cancelable: true,
      view: window
    }));
    await delay(50);
    removeResumeButton.dispatchEvent(new MouseEvent("mouseup", {
      bubbles: true,
      cancelable: true,
      view: window
    }));
    removeResumeButton.click();
    await delay(500);
  }
  const uploadButton = document.getElementById("attachfile-button-resume-fileupload");
  if (!uploadButton) return;
  const fileInput = document.querySelector('input[type="file"][id*="resume"], input[type="file"][name*="resume"]');
  if (fileInput) try {
    await uploadFiles(fileInput, await fetchPdfAsBlob(resumeInfo), updateFieldRequiredStatus, updateFilledProgress, "Resume/CV");
  } catch (error) {
    console.error("[Apple] Resume upload failed:", error);
  }
}
export async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  if (!isAppleCoverLetterStep()) {
    console.warn("[Apple] Cover letter upload skipped: current step is not Profile Information");
    return false;
  }
  const uploadDom = getAppleCoverLetterUploadDom();
  if (!isCoverLetterSlotReady(uploadDom) || !uploadDom.input) {
    console.warn("[Apple] Cover letter upload aborted: supportfile slot is not ready");
    return false;
  }
  const expectedFileName = `${coverLetter.coverLetterName}.pdf`;
  const isExistingRemoved = await removeExistingCoverLetterRows(expectedFileName);
  if (!isExistingRemoved) {
    console.warn("[Apple] Existing cover letter row could not be removed");
    return false;
  }
  await uploadFiles(uploadDom.input, await fetchCoverLetterPdfAsBlob(coverLetter), updateFieldRequiredStatus, updateFilledProgress, "Cover Letter", getAppleCoverLetterStatus() === "required");
  const hasUploadedRow = await waitForCondition(() => {
    const currentDom = getAppleCoverLetterUploadDom();
    const uploadedRow = findCoverLetterRow(currentDom, {
      expectedFileName,
      allowUncategorizedMatch: true
    });
    return !!(uploadedRow && isCompleteSupportFileRow(uploadedRow) && normalizeFileName(uploadedRow.fileName) === normalizeFileName(expectedFileName));
  }, {
    timeout: 8000,
    interval: 100,
    observeTarget: uploadDom.section || document.body
  });
  if (!hasUploadedRow) {
    console.warn("[Apple] Cover letter upload did not produce a supportfile success row");
    return false;
  }
  const isCategorySet = await setCoverLetterCategory(expectedFileName);
  if (!isCategorySet) {
    console.warn("[Apple] Cover letter category was not set to Cover Letter", {
      expectedFileName,
      dom: getAppleCoverLetterUploadDom()
    });
    return false;
  }
  const isVerified = await waitForCondition(() => isCoverLetterUploadVerified(expectedFileName), {
    timeout: 5000,
    interval: 100,
    observeTarget: uploadDom.section || document.body
  });
  if (!isVerified) console.warn("[Apple] Cover letter upload did not reach verified success state", {
    expectedFileName,
    dom: getAppleCoverLetterUploadDom()
  });
  return isVerified;
}
export async function fillSplitDate(rule, value) {
  let year;
  let month;
  if (typeof value !== "string" || !value.trim()) return false;
  const isoMatch = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(value.trim());
  if (isoMatch) {
    const isoYear = Number(isoMatch[1]);
    const isoMonth = Number(isoMatch[2]);
    const isoDay = Number(isoMatch[3] || "1");
    const isoDate = new Date(Date.UTC(isoYear, isoMonth - 1, isoDay));
    if (isoDate.getUTCFullYear() !== isoYear || isoDate.getUTCMonth() !== isoMonth - 1 || isoDate.getUTCDate() !== isoDay) return false;
    year = isoMatch[1];
    month = isoMatch[2];
  } else {
    const monthNameMatch = /^([A-Za-z]+)\s+(?:(\d{1,2}),?\s+)?(\d{4})$/.exec(value.trim());
    if (monthNameMatch && !/^(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)$/i.test(monthNameMatch[1])) return false;
    const slashMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value.trim());
    const monthNumber = monthNameMatch ? LOWERCASE_MONTH_ABBREVIATIONS.indexOf(monthNameMatch[1].slice(0, 3).toLowerCase()) + 1 : slashMatch ? Number(slashMatch[1]) : 0;
    const dayNumber = monthNameMatch ? Number(monthNameMatch[2] || "1") : slashMatch ? Number(slashMatch[2]) : 0;
    const yearNumber = monthNameMatch ? Number(monthNameMatch[3]) : slashMatch ? Number(slashMatch[3]) : 0;
    const parsedDate = new Date(Date.UTC(yearNumber, monthNumber - 1, dayNumber));
    if (!monthNumber || parsedDate.getUTCFullYear() !== yearNumber || parsedDate.getUTCMonth() !== monthNumber - 1 || parsedDate.getUTCDate() !== dayNumber) return false;
    month = String(monthNumber).padStart(2, "0");
    year = String(yearNumber);
  }
  const input = rule.$input;
  const fieldset = input?.closest("fieldset");
  const monthSelect = fieldset?.querySelector('select[name="Month"]');
  const yearSelect = fieldset?.querySelector('select[name="Year"]');
  if (!monthSelect || !yearSelect) return false;
  const canSelectOption = (select, optionValue) => {
    const matchingOptions = Array.from(select.options).filter(option => option.text.trim().toLowerCase() === optionValue.toLowerCase() || option.value.toLowerCase() === optionValue.toLowerCase());
    return select.isConnected && !select.matches(":disabled") && select.getAttribute("aria-disabled") !== "true" && matchingOptions.length === 1 && !matchingOptions[0].disabled && !matchingOptions[0].closest("optgroup")?.disabled;
  };
  return !!(canSelectOption(monthSelect, month) && canSelectOption(yearSelect, year) && (await fillSelectField(monthSelect, [month])) && canSelectOption(yearSelect, year) && (await fillSelectField(yearSelect, [year]))) && canSelectOption(monthSelect, month) && monthSelect.value === month && canSelectOption(yearSelect, year) && yearSelect.value === year && monthSelect.checkValidity() && yearSelect.checkValidity();
}
function getEducationSection() {
  return document.getElementById("parsedmodal-review-education-title");
}
function getEmploymentSection() {
  return document.getElementById("parsedmodal-review-employments-title");
}
export async function preclickAddButtons() {
  const educationSection = getEducationSection();
  if (educationSection) {
    await removeExistingEducationSections();
    if (countEducationSections() === 0) {
      await addEducationSection();
      await delay(500);
    }
  }
  const employmentSection = getEmploymentSection();
  if (employmentSection) {
    await removeExistingEmploymentSections();
    if (countEmploymentSections() === 0) {
      await addEmploymentSection();
      await delay(500);
    }
  }
}
async function removeExistingEducationSections() {
  const removeButtons = document.querySelectorAll<HTMLButtonElement>('[id*="remove-education"]');
  for (const removeButton of Array.from(removeButtons)) {
    removeButton.click();
    await delay(300);
  }
}
async function removeExistingEmploymentSections() {
  const removeButtons = document.querySelectorAll<HTMLButtonElement>('[id*="remove-employment"]');
  for (const removeButton of Array.from(removeButtons)) {
    removeButton.click();
    await delay(300);
  }
}
function countEducationSections() {
  const educationSection = getEducationSection();
  return educationSection ? educationSection.querySelectorAll('[id^="parsedmodal-edu-form-"]').length : 0;
}
function countEmploymentSections() {
  const employmentSection = getEmploymentSection();
  if (!employmentSection) return 0;
  const employmentGroup = employmentSection.querySelector('[role="group"][aria-label="Edit Employment Summary"]');
  if (!employmentGroup) return 0;
  const fieldsets = employmentGroup.querySelectorAll("fieldset");
  let employmentCount = 0;
  fieldsets.forEach(fieldset => {
    const legend = fieldset.querySelector("legend");
    if (legend && legend.textContent?.includes("Edit Employment")) employmentCount++;
  });
  return employmentCount;
}
export async function addEducationSection() {
  const addButtons = document.querySelectorAll<HTMLButtonElement>('[id*="add-education"]');
  const lastAddButton = addButtons[addButtons.length - 1];
  if (lastAddButton) {
    lastAddButton.click();
    await delay(500);
  }
}
export async function addEmploymentSection() {
  const addButtons = document.querySelectorAll<HTMLButtonElement>('[id*="add-employment"]');
  const lastAddButton = addButtons[addButtons.length - 1];
  if (lastAddButton) {
    lastAddButton.click();
    await delay(500);
  }
}
export async function fillSkills(skills) {
  const skillList = (Array.isArray(skills) ? skills : [skills]).flatMap(rawSkill => String(rawSkill ?? "").split(/[,\n]/)).map(skillPart => skillPart.trim()).filter(Boolean);
  if (skillList.length === 0) return;
  const skillsInput = document.getElementById(SKILLS_INPUT_ID) as HTMLInputElement;
  if (!skillsInput) return;
  for (const skill of skillList) if (skill) {
    skillsInput.click();
    skillsInput.focus();
    await delay(200);
    setNativeValue(skillsInput, skill);
    skillsInput.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    await delay(400);
    skillsInput.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Enter",
      bubbles: true,
      cancelable: true
    }));
    skillsInput.dispatchEvent(new KeyboardEvent("keypress", {
      key: "Enter",
      bubbles: true,
      cancelable: true
    }));
    skillsInput.dispatchEvent(new KeyboardEvent("keyup", {
      key: "Enter",
      bubbles: true,
      cancelable: true
    }));
    skillsInput.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(500);
    if (skillsInput.value) {
      setNativeValue(skillsInput, "");
      skillsInput.dispatchEvent(new Event("input", {
        bubbles: true
      }));
      await delay(200);
    }
  }
  const rateSkillsButton = getFirstOrderedNode('.//button[@id="rate-skills-button"]') as HTMLButtonElement;
  if (rateSkillsButton) {
    rateSkillsButton.click();
    await delay(500);
  }
}
export async function waitPageClean() {
  const startTime = Date.now();
  while (Date.now() - startTime < TIMEOUT_MS_2) {
    if (document.getElementById("apply-profileInformation-form")) {
      await delay(500);
      return;
    }
    await delay(200);
  }
}
export async function blurPage() {
  const blurTarget = document.getElementById("apply-profileInformation-form") || document.body;
  blurTarget.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true,
    view: window
  }));
  await delay(50);
  blurTarget.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true,
    view: window
  }));
  blurTarget.click();
}
export async function submitHandler(autofillSnapshot, reportingFields) {
  const submitSnapshot = getFormSnapshot();
  const {
    education: submitEducation,
    employment: submitEmployment,
    ...submitRest
  } = (submitSnapshot as any);
  const {
    education: autofillEducation,
    employment: autofillEmployment,
    ...autofillRest
  } = autofillSnapshot;
  sendAutofillAnswerPairEvent({
    ...(reportingFields ? {
      fields: reportingFields
    } : {}),
    formUrl: useUrlStore.getState().currentTabUrl,
    autofillSnapshot: autofillRest,
    submitSnapshot: submitRest,
    additionalAutofillData: {
      education: autofillEducation,
      employment: autofillEmployment
    },
    additionalSubmitData: {
      education: submitEducation,
      employment: submitEmployment
    },
    source: "apple"
  });
}

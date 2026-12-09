import { findExactChoice, isExactChoiceMatch } from "../../fill/methods/choice-match";
import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { sendToBackground } from "../../platform/messaging";
import { findMatchOption } from "../../fill/crawler/utils/select";
import { getEducationOperations, getEmploymentOperations, fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { setSectionResultFocusRules } from "../../core/dom";
import { uploadFiles } from "../../fill/methods/dom";
import { waitForCondition } from "../../fill/methods/observer";
import { buildFalconAutofillAnswerPairData, sendAutofillAnswerPairEvent } from "../autofill-answer-pair-tracking";
import { FIELD_TYPE } from "../../constants/core-enums";
import { useUrlStore } from "../../store/url";
import { delay } from "../../utils/delay";
import getTargetOrTimeout from "../../utils/get-target-or-timeout";
import { FORM_SELECTOR, getStepInfo, RESUME_FILE_INPUT_SELECTOR, getCompositeItemFieldsets, getArrayContainer, getFormRoot, CONTINUE_BUTTON_SELECTOR, getCompositeRules, RESUME_DELETE_SELECTOR, RESUME_UPLOADED_LINK_SELECTOR, getFormSnapshot, getAdditionalFormSnapshotData } from "./rules";
import { RESUME_ALERT_PATCH_ATTR, RESUME_ALERT_SUPPRESSOR_STATE_KEY, RESUME_UPLOAD_SUCCESS_PATTERN, CISCO_COVER_LETTER_NAME, LEGAL_NAME_MAX_CHECKS, LEGAL_NAME_CHECK_INTERVAL_MS, INTERNAL_KEY_PREFIX, LEGAL_NAME_FIELD_MAPPINGS, ARRAY_REMOVE_BUTTON_SELECTOR, FORM_CONTROL_SELECTOR, NON_CLEARABLE_INPUT_TYPES } from "../../constants/sites/cisco";
dayjs.extend(customParseFormat);
function getSnapshotStringFields(snapshot) {
  return !snapshot || typeof snapshot !== "object" || Array.isArray(snapshot) ? {} : Object.fromEntries(Object.entries(snapshot).filter(([key, value]) => !key.startsWith(INTERNAL_KEY_PREFIX) && typeof value === "string"));
}
function collectAllowedLabels(snapshotFields, rules) {
  const allowedLabels = new Set(Object.keys(snapshotFields));
  for (const rule of rules || []) if (typeof rule?.label === "string" && rule.label.trim() !== "") allowedLabels.add(rule.label);
  return allowedLabels;
}
function filterAnswerPairs(answerPairs, allowedLabels) {
  return Object.fromEntries(Object.entries(answerPairs).filter(([key, value]) => key.trim() !== "" && !key.startsWith(INTERNAL_KEY_PREFIX) && typeof value === "string" && (allowedLabels.size === 0 || allowedLabels.has(key))));
}
function getRegularAnswerPairs(answer, allowedLabels) {
  const regularAnswers = answer?.regular;
  return !regularAnswers || typeof regularAnswers !== "object" || Array.isArray(regularAnswers) ? {} : filterAnswerPairs(regularAnswers, allowedLabels);
}
function buildCiscoFalconExtraData(falconData, autofillSnapshot, answer, rules) {
  const snapshotFields = getSnapshotStringFields(autofillSnapshot);
  const allowedLabels = collectAllowedLabels(snapshotFields, rules);
  const regularPairs = getRegularAnswerPairs(answer, allowedLabels);
  const normalPairs = falconData?.normal && typeof falconData.normal === "object" && !Array.isArray(falconData.normal) ? filterAnswerPairs(falconData.normal, allowedLabels) : {};
  const mergedNormal = {
    ...snapshotFields,
    ...regularPairs,
    ...normalPairs
  };
  if (falconData || Object.keys(mergedNormal).length !== 0) return {
    ...(falconData || {}),
    ...(Object.keys(mergedNormal).length > 0 ? {
      normal: mergedNormal
    } : {})
  };
}
export function shouldSuppressCiscoResumeAlertMessage(message) {
  return RESUME_UPLOAD_SUCCESS_PATTERN.test(String(message ?? ""));
}
export async function installCiscoResumeAlertSuppressor() {
  if (document.documentElement?.getAttribute(RESUME_ALERT_PATCH_ATTR) === "true") return true;
  const response = await sendToBackground({
    name: "installMainWorldAlertSuppressor",
    body: {
      markerAttr: RESUME_ALERT_PATCH_ATTR,
      patternFlags: RESUME_UPLOAD_SUCCESS_PATTERN.flags,
      patternSource: RESUME_UPLOAD_SUCCESS_PATTERN.source,
      stateKey: RESUME_ALERT_SUPPRESSOR_STATE_KEY
    }
  });
  return response?.success === true;
}
export async function suppressCiscoResumeSuccessAlert() {
  const isInstalled = await installCiscoResumeAlertSuppressor();
  if (!isInstalled) console.warn("[cisco] resume upload alert suppressor is not installed");
  return isInstalled;
}
function dispatchInputEvents(element) {
  element.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  element.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  element.dispatchEvent(new Event("blur", {
    bubbles: true
  }));
}
function simulateMouseClick(element) {
  const eventInit = {
    bubbles: true,
    cancelable: true,
    view: window
  };
  element.dispatchEvent(new MouseEvent("mousedown", eventInit));
  element.dispatchEvent(new MouseEvent("mouseup", eventInit));
  element.dispatchEvent(new MouseEvent("click", eventInit));
}
function dispatchArrowDown(element) {
  element.dispatchEvent(new KeyboardEvent("keydown", {
    key: "ArrowDown",
    code: "ArrowDown",
    bubbles: true,
    cancelable: true
  }));
  element.dispatchEvent(new KeyboardEvent("keyup", {
    key: "ArrowDown",
    code: "ArrowDown",
    bubbles: true,
    cancelable: true
  }));
}
function dispatchEscape(target) {
  if (target && typeof target.dispatchEvent === "function") {
    target.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Escape",
      code: "Escape",
      bubbles: true,
      cancelable: true
    }));
    target.dispatchEvent(new KeyboardEvent("keyup", {
      key: "Escape",
      code: "Escape",
      bubbles: true,
      cancelable: true
    }));
  }
}
function clickDocumentBody() {
  const body = document.body || document.documentElement;
  if (body) {
    body.dispatchEvent(new MouseEvent("mousedown", {
      bubbles: true,
      cancelable: true
    }));
    body.dispatchEvent(new MouseEvent("mouseup", {
      bubbles: true,
      cancelable: true
    }));
    body.dispatchEvent(new MouseEvent("click", {
      bubbles: true,
      cancelable: true
    }));
  }
}
async function dismissDatePicker(input) {
  try {
    input.blur();
  } catch {}
  const activeElement = document.activeElement as HTMLElement;
  try {
    activeElement?.blur?.();
  } catch {}
  dispatchEscape(input);
  dispatchEscape(activeElement);
  dispatchEscape(document);
  dispatchEscape(window);
  await delay(40);
  clickDocumentBody();
  await delay(40);
  dispatchEscape(document);
  dispatchEscape(window);
  await delay(60);
}
async function selectNativeOption(select, option, optionIndex) {
  select.focus();
  simulateMouseClick(select);
  dispatchArrowDown(select);
  if (optionIndex >= 0) select.selectedIndex = optionIndex;
  select.value = option.value;
  option.selected = true;
  select.dispatchEvent(new Event("input", {
    bubbles: true,
    composed: true
  }));
  select.dispatchEvent(new Event("change", {
    bubbles: true,
    composed: true
  }));
  select.dispatchEvent(new Event("blur", {
    bubbles: true,
    composed: true
  }));
  clickDocumentBody();
  await delay(40);
}
function isHiddenElement(element) {
  return element instanceof HTMLElement && element.classList.contains("hidden");
}
function isLoadingOverlayHidden() {
  const overlay = document.querySelector(".overlaybg");
  const loader = document.querySelector(".widget-loader");
  return !overlay && !loader || isHiddenElement(overlay) && isHiddenElement(loader);
}
function getPhoneCodeSelect() {
  return document.getElementById("phoneWidget.countryPhoneCode");
}
function isPhoneCodeSelectReady() {
  const phoneCodeSelect = getPhoneCodeSelect() as HTMLSelectElement;
  return !phoneCodeSelect || phoneCodeSelect.options.length > 1;
}
async function waitForLoadingOverlayShown(timeoutMs = 900) {
  const overlay = document.querySelector(".overlaybg");
  const loader = document.querySelector(".widget-loader");
  return !!(overlay instanceof HTMLElement || loader instanceof HTMLElement) && (!isLoadingOverlayHidden() || (await new Promise(resolve => {
    let isSettled = false;
    const settle = wasShown => {
      if (!isSettled) {
        isSettled = true;
        observer.disconnect();
        clearTimeout(timeoutId);
        clearInterval(intervalId);
        resolve(wasShown);
      }
    };
    const checkOverlay = () => {
      if (!isLoadingOverlayHidden()) settle(true);
    };
    const observer = new MutationObserver(checkOverlay);
    if (overlay instanceof HTMLElement) observer.observe(overlay, {
      attributes: true,
      attributeFilter: ["class"]
    });
    if (loader instanceof HTMLElement) observer.observe(loader, {
      attributes: true,
      attributeFilter: ["class"]
    });
    const intervalId = window.setInterval(checkOverlay, 25);
    const timeoutId = window.setTimeout(() => settle(false), timeoutMs);
    checkOverlay();
  })));
}
async function waitForLoadingOverlayCycle() {
  const wasOverlayShown = await waitForLoadingOverlayShown();
  if (wasOverlayShown) await new Promise(resolve => {
    let isSettled = false;
    const overlay = document.querySelector(".overlaybg");
    const loader = document.querySelector(".widget-loader");
    if (!(overlay instanceof HTMLElement) && !(loader instanceof HTMLElement)) {
      resolve();
      return;
    }
    const settle = () => {
      if (!isSettled) {
        isSettled = true;
        observer.disconnect();
        clearTimeout(timeoutId);
        clearInterval(intervalId);
        resolve();
      }
    };
    const checkOverlay = () => {
      if (isLoadingOverlayHidden()) settle();
    };
    const observer = new MutationObserver(checkOverlay);
    if (overlay instanceof HTMLElement) observer.observe(overlay, {
      attributes: true,
      attributeFilter: ["class"]
    });
    if (loader instanceof HTMLElement) observer.observe(loader, {
      attributes: true,
      attributeFilter: ["class"]
    });
    const intervalId = window.setInterval(checkOverlay, 25);
    const timeoutId = window.setTimeout(settle, 4000);
    checkOverlay();
  });
}
async function waitForCountryChangeSettled(select, expectedValue, expectedText) {
  const isSelected = await waitForCondition(() => {
    if (!select.isConnected) return false;
    const selectedText = select.selectedOptions?.[0]?.textContent?.trim() || "";
    return select.value === expectedValue || normalizeText(selectedText) === normalizeText(expectedText);
  }, {
    timeout: 4000,
    interval: 100,
    observeTarget: select
  });
  if (!isSelected) return;
  await waitForLoadingOverlayCycle();
  const phoneCodeSelect = getPhoneCodeSelect();
  await waitForCondition(() => isPhoneCodeSelectReady(), {
    timeout: 1800,
    interval: 100,
    observeTarget: phoneCodeSelect || undefined
  });
}
function setNativeValue(element, value) {
  const prototype = Object.getPrototypeOf(element);
  const valueDescriptor = Object.getOwnPropertyDescriptor(prototype, "value");
  valueDescriptor?.set?.call(element, value);
  if (!valueDescriptor?.set) element.value = value;
}
function normalizeLabelKey(text) {
  return String(text ?? "").replace(/[^a-zA-Z0-9\s]/g, "").replace(/\s+/g, " ").toLowerCase().trim();
}
function getFirstNonEmptyValue(value) {
  if (value == null) return;
  if (Array.isArray(value)) {
    for (const item of value) {
      const nestedValue = getFirstNonEmptyValue(item);
      if (nestedValue !== undefined) return nestedValue;
    }
    return;
  }
  const text = String(value).trim();
  return text || undefined;
}
function findAnswerValueByLabels(answer, labels) {
  const normalizedLabels = new Set(labels.map(normalizeLabelKey));
  const regularAnswers = answer?.regular && typeof answer.regular === "object" && !Array.isArray(answer.regular) ? answer.regular : null;
  if (regularAnswers) for (const [label, value] of Object.entries(regularAnswers)) {
    if (!normalizedLabels.has(normalizeLabelKey(label))) continue;
    const regularValue = getFirstNonEmptyValue(value);
    if (regularValue !== undefined) return regularValue;
  }
  const fillDataList = Array.isArray(answer?.fillDataList) ? answer.fillDataList : [];
  for (const fillData of fillDataList) {
    if (!normalizedLabels.has(normalizeLabelKey(fillData?.name))) continue;
    const fillDataValue = getFirstNonEmptyValue(fillData?.value);
    if (fillDataValue !== undefined) return fillDataValue;
  }
}
function findLegalNameMapping(label) {
  const normalizedLabel = normalizeLabelKey(label);
  return LEGAL_NAME_FIELD_MAPPINGS.find(mapping => mapping.ruleLabels.some(ruleLabel => normalizeLabelKey(ruleLabel) === normalizedLabel));
}
export async function preserveCiscoLegalNameFields(rules, answer, options: Record<string, any> = {}) {
  const targets = rules.map(rule => {
    if (rule.type !== FIELD_TYPE.TEXT) return null;
    const mapping = findLegalNameMapping(rule.label);
    if (!mapping) return null;
    const input = rule.$input;
    if (!input || typeof input.value !== "string") return null;
    const value = findAnswerValueByLabels(answer, mapping.answerLabels);
    return value === undefined ? null : {
      input,
      value
    };
  }).filter(target => target !== null);
  if (targets.length === 0) return;
  const maxChecks = Math.max(1, options.maxChecks ?? LEGAL_NAME_MAX_CHECKS);
  const intervalMs = options.intervalMs ?? LEGAL_NAME_CHECK_INTERVAL_MS;
  for (let i = 0; i < maxChecks; i += 1) {
    for (const target of targets) if (target.input.value !== target.value) await fillInputTextField(target.input, target.value);
    if (i < maxChecks - 1) await delay(intervalMs);
  }
}
function dispatchTypingInputEvents(input, nextValue, previousValue) {
  let data = "";
  let inputType = "insertReplacementText";
  if (nextValue.length > previousValue.length) {
    data = nextValue.slice(previousValue.length);
    inputType = "insertText";
  } else if (nextValue.length < previousValue.length) {
    data = previousValue.slice(nextValue.length);
    inputType = "deleteContentBackward";
  }
  try {
    input.dispatchEvent(new InputEvent("beforeinput", {
      bubbles: true,
      cancelable: true,
      data,
      inputType
    }));
  } catch {}
  try {
    input.dispatchEvent(new InputEvent("input", {
      bubbles: true,
      data,
      inputType
    }));
  } catch {
    input.dispatchEvent(new Event("input", {
      bubbles: true
    }));
  }
}
async function typeValueStep(input, nextValue) {
  const previousValue = input.value || "";
  if (nextValue === previousValue) return;
  const key = nextValue.length > previousValue.length ? nextValue.slice(-1) : "Backspace";
  input.dispatchEvent(new KeyboardEvent("keydown", {
    bubbles: true,
    cancelable: true,
    key
  }));
  setNativeValue(input, nextValue);
  dispatchTypingInputEvents(input, nextValue, previousValue);
  input.dispatchEvent(new KeyboardEvent("keyup", {
    bubbles: true,
    cancelable: true,
    key
  }));
  await delay(nextValue === "" ? 20 : 35);
}
async function typeText(input, text) {
  await typeValueStep(input, "");
  for (let i = 0; i < text.length; i += 1) await typeValueStep(input, text.slice(0, i + 1));
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
}
function normalizeText(text) {
  return String(text ?? "").replace(/\s+/g, " ").trim().toLowerCase();
}
function getOptionTexts(option) {
  return [option.getAttribute("aria-label"), option.textContent].map(text => normalizeText(text)).filter(text => text.length > 0);
}
function isCustomOption(option) {
  return option.classList.contains("rbt-menu-custom-option") || normalizeText(option.textContent).startsWith("add new:");
}
function stripAddNewPrefix(text) {
  return normalizeText(text).replace(/^add new:?\s*/, "").trim();
}
function getCustomOptionTexts(option) {
  return [option.getAttribute("aria-label"), option.textContent, stripAddNewPrefix(option.textContent)].map(text => normalizeText(text)).filter(text => text.length > 0);
}
function findCustomOption(options, value) {
  const normalizedValue = normalizeText(value);
  return normalizedValue ? options.filter(isCustomOption).find(option => getCustomOptionTexts(option).some(text => text === normalizedValue)) ?? null : null;
}
function findSearchOption(options, value) {
  const normalizedValue = normalizeText(value);
  if (!normalizedValue) return null;
  const regularOptions = options.filter(option => !isCustomOption(option));
  const exactOption = regularOptions.find(option => getOptionTexts(option).some(text => text === normalizedValue));
  if (exactOption) return exactOption;
  const customOption = findCustomOption(options, value);
  return customOption || findMatchOption(regularOptions, value) || null;
}
function normalizeCountryName(text) {
  const countryName = normalizeText(text).replace(/\s*\(\+\d+\)\s*/g, "").replace(/^the\s+/, "").trim();
  return countryName ? countryName === "united states" || countryName === "united states of america" || countryName === "usa" || countryName === "us" ? "united states" : countryName === "canada" || countryName === "ca" ? "canada" : countryName : "";
}
function getCountryCode(text) {
  const countryName = normalizeText(text);
  return countryName ? countryName === "united states" || countryName === "united states of america" || countryName === "usa" || countryName === "us" ? "USA" : countryName === "canada" || countryName === "ca" ? "CAN" : "" : "";
}
function getSelectedCountryCode() {
  const countrySelect = (document.querySelector("#country") || Array.from(document.querySelectorAll("select")).find(select => normalizeText(document.querySelector(`label[for="${CSS.escape(select.id)}"]`)?.textContent) === "country or region")) as HTMLSelectElement;
  return countrySelect?.value?.trim().toUpperCase() || "";
}
function getOptionCountryName(option) {
  const optionText = option.textContent || option.value || "";
  const countryText = optionText.split("(")[0]?.trim() || optionText;
  return normalizeCountryName(countryText);
}
function findCiscoSelectOption(options, answer, label) {
  const answerText = String(answer ?? "").trim();
  if (!answerText) return;
  const validOptions = options.filter(option => option.value !== "" || option.textContent?.trim().length);
  const normalizedAnswer = normalizeText(answerText);
  const normalizedLabel = normalizeText(label);
  const isPhoneCodeField = normalizedLabel.includes("phone code");
  const isCountryField = normalizedLabel === "country or region" || normalizedLabel === "country";
  const countryName = normalizeCountryName(answerText);
  const exactOption = validOptions.find(option => {
    const optionText = normalizeText(option.textContent);
    const optionValue = normalizeText(option.value);
    return optionText === normalizedAnswer || optionValue === normalizedAnswer;
  });
  if (exactOption) return exactOption;
  if (isPhoneCodeField) {
    const countryCode = getCountryCode(answerText) || getSelectedCountryCode();
    if (countryCode) {
      const countryCodeOption = validOptions.find(option => {
        const optionValue = option.value.trim().toUpperCase();
        return optionValue.startsWith(`${countryCode}_`);
      });
      if (countryCodeOption) return countryCodeOption;
    }
  }
  if ((isPhoneCodeField || isCountryField) && countryName) {
    const countryOption = validOptions.find(option => getOptionCountryName(option) === countryName);
    if (countryOption) return countryOption;
  }
  if (isPhoneCodeField) {
    const partialCountryOption = validOptions.find(option => {
      const optionCountryName = normalizeCountryName(option.textContent || option.value || "");
      return !!countryName && optionCountryName.includes(countryName);
    });
    if (partialCountryOption) return partialCountryOption;
    const dialCode = answerText.match(/\+\s*(\d{1,4})\b/)?.[1] ?? answerText.match(/\b(\d{1,4})\b/)?.[1] ?? (countryName === "canada" || countryName === "united states" ? "1" : null);
    if (dialCode) {
      const dialCodeText = `+${dialCode}`;
      const dialCodeOption = validOptions.find(option => {
        const optionText = option.textContent || "";
        const optionValue = option.value || "";
        return optionText.includes(dialCodeText) || optionText.includes(`(+${dialCode})`) || optionValue.endsWith(`_${dialCode}`) || optionValue.includes(`_${dialCode}`);
      });
      if (dialCodeOption) return dialCodeOption;
    }
  }
}
export async function preFillForm() {
  await waitForCondition(() => !!document.querySelector(FORM_SELECTOR), {
    timeout: 3000,
    interval: 100
  });
  await resetCompositeSections();
  await ensureCompositeSections();
  await uncheckCurrentlyWorkHere();
}
export function isInitialStep() {
  const {
    index: stepIndex,
    key: stepKey
  } = getStepInfo();
  return stepIndex <= 1 || stepKey === "personalinformation";
}
export function hasResumeInput() {
  return !!document.querySelector(RESUME_FILE_INPUT_SELECTOR);
}
function getAttachmentRows() {
  return Array.from(document.querySelectorAll(".row.form-group.additional-attachment-v2"));
}
function isCoverLetterRow(row) {
  return !!(row.querySelector('input[type="file"]') && row.querySelector("#cover-letter-files-div"));
}
function getCoverLetterRow() {
  const coverLetterRow = getAttachmentRows().find(isCoverLetterRow);
  if (coverLetterRow) return coverLetterRow;
  const filesDiv = getCoverLetterFilesDiv();
  let ancestor = filesDiv?.parentElement ?? null;
  while (ancestor && ancestor !== document.body) {
    if (ancestor.matches(".row.form-group.additional-attachment-v2") && ancestor.querySelector('input[type="file"]')) return ancestor;
    ancestor = ancestor.parentElement;
  }
  return null;
}
function getCoverLetterFilesDiv() {
  return document.querySelector("#cover-letter-files-div");
}
export function getCoverLetterFileInputSync() {
  const coverLetterRow = getCoverLetterRow();
  const fileInput = coverLetterRow?.querySelector<HTMLInputElement>('input[type="file"]');
  return fileInput?.isConnected && !fileInput.disabled ? fileInput : null;
}
export function hasCoverLetterInput() {
  return !!getCoverLetterFileInputSync();
}
function normalizeFileSignature(text) {
  return String(text ?? "").replace(/\.(pdf|docx?|rtf|txt)\b/gi, "").replace(/\s+/g, " ").trim().toLowerCase().replace(/[^a-z0-9]/g, "");
}
function getCoverLetterFilesText() {
  const filesDiv = getCoverLetterFilesDiv();
  const downloadLinks = Array.from(filesDiv?.querySelectorAll("a.download-link") ?? []);
  return [...downloadLinks.flatMap(link => [link.textContent, link.getAttribute("title"), link.getAttribute("aria-label")]), filesDiv?.textContent].filter(text => !!text && text.trim().length > 0).join(" ");
}
function getCoverLetterUploadState() {
  const filesDiv = getCoverLetterFilesDiv();
  const hasControls = !!(filesDiv && (filesDiv.querySelector("a.download-link") || filesDiv.querySelector(".delete-text, .icon-delete, .glyphicon-trash")));
  return {
    hasControls,
    signature: normalizeFileSignature(getCoverLetterFilesText())
  };
}
function isCoverLetterUploaded(fileName, previousState) {
  const currentState = getCoverLetterUploadState();
  if (!currentState.hasControls) return false;
  if (!previousState.hasControls) return true;
  const fileSignature = normalizeFileSignature(fileName);
  return !!(fileSignature && currentState.signature.includes(fileSignature)) || currentState.signature !== previousState.signature;
}
function getFirstFileName(fileSource) {
  const file = fileSource.files?.[0];
  return typeof file?.name === "string" ? file.name : "";
}
async function waitForCoverLetterInput() {
  return await waitForCondition(() => !!getCoverLetterFileInputSync(), {
    timeout: 4000,
    interval: 100,
    observeTarget: document.body
  });
}
function getRemoveButtons(container) {
  return Array.from(container.querySelectorAll(ARRAY_REMOVE_BUTTON_SELECTOR)).filter(button => button.isConnected !== false);
}
async function waitForSectionRemoved(container, previousCount, removeButton) {
  return await waitForCondition(() => countCompositeSections(container) < previousCount || removeButton.isConnected === false, {
    timeout: 2500,
    interval: 100,
    observeTarget: container
  });
}
async function removeAllCompositeSections(container) {
  for (let i = 0; i < 30; i += 1) {
    const sectionCount = countCompositeSections(container);
    if (sectionCount === 0) return;
    const removeButtons = getRemoveButtons(container);
    if (removeButtons.length === 0) return;
    const lastRemoveButton = removeButtons[removeButtons.length - 1];
    lastRemoveButton.click();
    const isRemoved = await waitForSectionRemoved(container, sectionCount, lastRemoveButton);
    await delay(100);
    if (!isRemoved && countCompositeSections(container) >= sectionCount) return;
  }
}
function clearFormControl(node) {
  const control = node;
  if (control.disabled) return;
  const tagName = control.tagName?.toLowerCase();
  const inputType = String(control.type || "").toLowerCase();
  if (!(tagName === "input" && NON_CLEARABLE_INPUT_TYPES.has(inputType))) {
    if (inputType === "checkbox" || inputType === "radio") {
      if (control.checked) {
        control.click?.();
        dispatchInputEvents(control);
      }
      return;
    }
    if (tagName === "select") {
      control.selectedIndex = 0;
      control.value = control.options?.[0]?.value ?? "";
      dispatchInputEvents(control);
      return;
    }
    if ("value" in control) {
      setNativeValue(control, "");
      dispatchInputEvents(control);
    }
  }
}
function clearCompositeFields(container) {
  for (const fieldset of getCompositeItemFieldsets(container)) {
    const controls = Array.from(fieldset.querySelectorAll(FORM_CONTROL_SELECTOR));
    controls.forEach(clearFormControl);
  }
}
function getSkillsInput() {
  const skillsInput = document.querySelector('#skillObject\\.skills, textarea[id="skillObject.skills"], input[id="skillObject.skills"]');
  return skillsInput || (typeof document.querySelectorAll !== "function" ? null : Array.from(document.querySelectorAll<HTMLTextAreaElement | HTMLInputElement>("textarea, input")).find(input => {
    const descriptor = normalizeText([input.id, input.name, input.getAttribute("aria-label"), input.closest(".form-group")?.textContent].join(" "));
    return descriptor.includes("skillobject skills") || descriptor.includes("separate each skill with a comma") || descriptor.includes("skills");
  }) ?? null);
}
function clearSkillsInput() {
  const skillsInput = getSkillsInput();
  if (skillsInput) {
    setNativeValue(skillsInput, "");
    dispatchInputEvents(skillsInput);
  }
}
async function resetCompositeSections() {
  const educationContainer = getArrayContainer(FIELD_TYPE.EDUCATION);
  if (educationContainer) {
    await removeAllCompositeSections(educationContainer);
    clearCompositeFields(educationContainer);
  }
  const employmentContainer = getArrayContainer(FIELD_TYPE.EMPLOYMENT);
  if (employmentContainer) {
    await removeAllCompositeSections(employmentContainer);
    clearCompositeFields(employmentContainer);
  }
  clearSkillsInput();
}
async function ensureCompositeSections() {
  const educationContainer = getArrayContainer(FIELD_TYPE.EDUCATION);
  if (educationContainer && countCompositeSections(educationContainer) === 0) await addCompositeSection(educationContainer);
  const employmentContainer = getArrayContainer(FIELD_TYPE.EMPLOYMENT);
  if (employmentContainer && countCompositeSections(employmentContainer) === 0) await addCompositeSection(employmentContainer);
}
async function uncheckCurrentlyWorkHere() {
  const currentlyWorkHereCheckbox = document.querySelector<HTMLInputElement>('#experienceData\\[0\\]\\.fromTo\\.currentlyWorkHere, input[type="checkbox"][id*="experienceData[0].fromTo.currentlyWorkHere"]');
  if (currentlyWorkHereCheckbox?.checked) {
    currentlyWorkHereCheckbox.click();
    currentlyWorkHereCheckbox.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await waitForCondition(() => {
      const endDateInput = document.querySelector("#experienceData\\[0\\]\\.fromTo\\.endDate");
      return !!endDateInput && !endDateInput.closest(".hidden,[hidden]");
    }, {
      timeout: 2000,
      interval: 100
    });
  }
}
export function getContinueButton() {
  const formRoot = getFormRoot();
  return formRoot?.querySelector(CONTINUE_BUTTON_SELECTOR) ?? null;
}
export function getAdvanceButtonType(button) {
  const buttonText = normalizeText(button?.textContent || button?.getAttribute("value") || "");
  return buttonText.includes("submit") || buttonText.includes("apply") ? "submit" : "continue";
}
export function getCiscoCoverLetterUploadPayload(payload) {
  return {
    ...payload,
    coverLetterName: CISCO_COVER_LETTER_NAME
  };
}
export async function fillInputTextField(input, value) {
  input.focus();
  setNativeValue(input, String(value ?? ""));
  dispatchInputEvents(input);
}
export async function fillSearchField(input, value) {
  input.focus();
  await typeText(input, value);
  simulateMouseClick(input);
  await delay(30);
  dispatchArrowDown(input);
  const listbox = await getTargetOrTimeout(() => {
    const listboxId = input.getAttribute("aria-owns");
    if (listboxId) {
      const ownedListbox = document.getElementById(listboxId);
      if (ownedListbox && ownedListbox.getAttribute("role") === "listbox") return ownedListbox;
    }
    const typeahead = input.closest(".rbt");
    if (typeahead) {
      const menu = typeahead.querySelector('[role="listbox"], .rbt-menu');
      if (menu) return menu;
    }
    return document.querySelector('[role="listbox"].show, .rbt-menu.dropdown-menu.show, [role="listbox"]');
  }, () => false, 25);
  if (!listbox) {
    input.blur();
    clickDocumentBody();
    return;
  }
  await delay(150);
  const options = Array.from(listbox.querySelectorAll('[role="option"], .dropdown-item')).filter(option => normalizeText(option.textContent).length > 0);
  if (options.length === 0) {
    input.blur();
    clickDocumentBody();
    return;
  }
  const matchedOption = findSearchOption(options, value);
  if (!matchedOption) {
    input.blur();
    clickDocumentBody();
    return;
  }
  matchedOption.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true,
    view: window
  }));
  await delay(30);
  matchedOption.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true,
    view: window
  }));
  matchedOption.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true,
    view: window
  }));
  await delay(150);
  input.blur();
}
function isMonthYearDateInput(input, formatHint) {
  const dateFormat = extractDateFormat(formatHint);
  return dateFormat === "MM/YYYY" || dateFormat !== "MM/DD/YYYY" && (!!input.id.match(/\.fromTo\.(startDate|endDate)$/i) || !!input.closest("#educationData, #experienceData"));
}
function extractDateFormat(description) {
  if (!description) return;
  const text = String(description).trim();
  const formatMatch = text.match(/\b(?:YYYY\/MM\/DD|MM\/DD\/YYYY|MM\/YYYY)\b/);
  return formatMatch?.[0];
}
function formatDateValue(value, description, input) {
  const text = String(value ?? "").trim();
  if (!text) return "";
  if (normalizeText(text) === "current") return "current";
  const dateFormat = extractDateFormat(description);
  const isMonthYear = input ? isMonthYearDateInput(input, dateFormat) : dateFormat === "MM/YYYY";
  const isYearFirst = dateFormat === "YYYY/MM/DD";
  const parsedDate = dayjs(text, ["YYYY/MM/DD", "YYYY/M/D", "MM/YYYY", "M/YYYY", "YYYY-MM", "YYYY-MM-DD", "YYYY/M", "YYYY/MM", "MM/DD/YYYY", "M/D/YYYY", "MMM YYYY", "MMMM YYYY", "YYYY"], true);
  return parsedDate.isValid() ? isMonthYear ? /^\d{4}$/.test(text) ? `01/${text}` : parsedDate.format("MM/YYYY") : isYearFirst ? /^\d{4}$/.test(text) ? `${text}/01/01` : /^\d{4}[-/]\d{1,2}$/.test(text) || dayjs(text, ["YYYY-MM", "YYYY/M", "YYYY/MM"], true).isValid() ? parsedDate.format("YYYY/MM/01") : parsedDate.format("YYYY/MM/DD") : /^\d{4}$/.test(text) ? `01/01/${text}` : /^\d{4}-\d{2}$/.test(text) ? parsedDate.format("MM/01/YYYY") : parsedDate.format("MM/DD/YYYY") : text;
}
function toIsoDate(value) {
  const text = String(value ?? "").trim();
  if (!text || normalizeText(text) === "current") return text;
  const parsedDate = dayjs(text, ["YYYY-MM-DD", "YYYY/MM/DD", "YYYY/M/D", "MM/DD/YYYY", "M/D/YYYY"], true);
  return parsedDate.isValid() ? parsedDate.format("YYYY-MM-DD") : text;
}
export async function fillDateField(input, value, description) {
  const formattedValue = formatDateValue(value, description, input);
  if (!formattedValue) return;
  const currentlyWorkHereCheckbox = input.closest("fieldset[id]")?.querySelector('input[type="checkbox"][id*="currentlyWorkHere"]');
  if (normalizeText(formattedValue) === "current") {
    if (currentlyWorkHereCheckbox && !currentlyWorkHereCheckbox.checked) {
      currentlyWorkHereCheckbox.click();
      currentlyWorkHereCheckbox.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      await delay(150);
    }
    await dismissDatePicker(input);
    return;
  }
  if (currentlyWorkHereCheckbox && currentlyWorkHereCheckbox.checked) {
    currentlyWorkHereCheckbox.click();
    currentlyWorkHereCheckbox.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(150);
  }
  const inputValue = input.type === "date" ? toIsoDate(formattedValue) : formattedValue;
  await fillInputTextField(input, inputValue);
  await dismissDatePicker(input);
}
export async function fillSelectField(rule, answer) {
  const select = rule.$input;
  if (!(select instanceof HTMLSelectElement)) return;
  const answerText = String(answer ?? "").trim();
  if (!answerText) return;
  const isCountryField = normalizeText(rule.label) === "country or region" || normalizeText(rule.label) === "country";
  const options = Array.from(select.options);
  const matchedOption = findCiscoSelectOption(options, answerText, rule.label) || findMatchOption(options.filter(option => !!option.value), answerText) || options.find(option => normalizeText(option.textContent) === normalizeText(answerText));
  const foundOption = matchedOption;
  if (!foundOption) return;
  const targetOption = foundOption;
  const targetIndex = options.findIndex(option => option === targetOption);
  const placeholderIndex = options.findIndex(option => !option.value);
  if (isCountryField && placeholderIndex >= 0) {
    const placeholderOption = options[placeholderIndex];
    await selectNativeOption(select, placeholderOption, placeholderIndex);
    await delay(150);
  }
  await selectNativeOption(select, targetOption, targetIndex);
  if (isCountryField) {
    await waitForCountryChangeSettled(select, targetOption.value, targetOption.textContent?.trim() || answerText);
    return;
  }
  await delay(100);
}
export async function fillRadioGroupField(rule, answer) {
  const answerText = normalizeText(Array.isArray(answer) ? answer[0] : answer);
  if (!answerText || !rule.$radioParent) return;
  const radios = Array.from(rule.$radioParent.querySelectorAll('input[type="radio"]'));
  const getRadioLabel = radio => {
    const label = radio.closest("label");
    const radioText = label?.querySelector("span.radio-text");
    return radioText?.textContent ? normalizeText(radioText.textContent) : normalizeText(label?.textContent) || normalizeText(radio.value) || normalizeText(radio.getAttribute("aria-label"));
  };
  const isRadioChecked = radio => {
    const hasCheckedAttr = radio.hasAttribute("aria-checked") || radio.hasAttribute("ischecked");
    return hasCheckedAttr ? radio.getAttribute("aria-checked") === "true" || radio.getAttribute("ischecked") === "true" : radio.checked;
  };
  const targetRadio = findExactChoice(radios, answerText, getRadioLabel, radio => radio.value);
  if (!targetRadio || isRadioChecked(targetRadio)) return;
  const labelElement = targetRadio.closest("label");
  const radioWrapper = targetRadio.closest(".radio");
  const clickTarget = labelElement?.querySelector("span.radio-text") || labelElement?.querySelector("span.checkmark") || labelElement;
  const waitForChecked = async () => {
    await waitForCondition(() => isRadioChecked(targetRadio), {
      timeout: 600,
      interval: 50
    });
  };
  radioWrapper?.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
  await delay(80);
  targetRadio.focus();
  if (labelElement) {
    labelElement.click();
    targetRadio.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    targetRadio.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await waitForChecked();
  }
  if (!isRadioChecked(targetRadio) && clickTarget) {
    simulateMouseClick(clickTarget);
    targetRadio.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    targetRadio.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await waitForChecked();
  }
  if (!isRadioChecked(targetRadio)) {
    targetRadio.click();
    targetRadio.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    targetRadio.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await waitForChecked();
  }
  if (!isRadioChecked(targetRadio)) {
    targetRadio.checked = true;
    targetRadio.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    targetRadio.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    targetRadio.dispatchEvent(new MouseEvent("click", {
      bubbles: true,
      cancelable: true,
      view: window
    }));
    await waitForChecked();
  }
  await delay(100);
}
export async function fillCheckboxField(rule, answer) {
  const checkboxes = (rule.$checkboxs || []).filter(checkbox => checkbox instanceof HTMLInputElement);
  if (checkboxes.length === 0) return;
  const answerTexts = (Array.isArray(answer) ? answer : [answer]).map(item => normalizeText(item)).filter(Boolean);
  if (checkboxes.length === 1) {
    const shouldCheck = answerTexts.some(answerText => ["yes", "true", "1", "agree", "accept", "send sms"].includes(answerText));
    if (checkboxes[0].checked !== shouldCheck) {
      checkboxes[0].click();
      checkboxes[0].dispatchEvent(new Event("change", {
        bubbles: true
      }));
      await delay(100);
    }
    return;
  }
  for (const checkbox of checkboxes) {
    const checkboxLabel = normalizeText(checkbox.closest("label")?.textContent || checkbox.value);
    const shouldCheck = answerTexts.some(answerText => isExactChoiceMatch(checkboxLabel, answerText));
    if (checkbox.checked !== shouldCheck) {
      checkbox.click();
      checkbox.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      await delay(100);
    }
  }
}
export function countCompositeSections(container) {
  return getCompositeItemFieldsets(container).length;
}
export async function addCompositeSection(container) {
  const addButton = container.querySelector(".more-actions .array-button-add");
  if (!addButton) return;
  const previousCount = countCompositeSections(container);
  addButton.click();
  let attempts = 0;
  while (attempts < 30) {
    await delay(100);
    const currentCount = countCompositeSections(container);
    if (currentCount > previousCount) break;
    attempts += 1;
  }
  await delay(200);
}
export async function processCompositeBlocks(blocks, fieldType, operationConfig, taskQueue, options) {
  const container = getArrayContainer(fieldType);
  if (!container || blocks.length === 0) return;
  const existingCount = countCompositeSections(container);
  const sectionsToAdd = Math.max(0, blocks.length - existingCount);
  for (let i = 0; i < sectionsToAdd; i += 1) await addCompositeSection(container);
  const compositeRules = await getCompositeRules(fieldType);
  if (compositeRules.length === 0) return;
  setSectionResultFocusRules(fieldType === FIELD_TYPE.EDUCATION ? "education" : "employment", compositeRules);
  const operations = fieldType === FIELD_TYPE.EDUCATION ? getEducationOperations(compositeRules, blocks, operationConfig, undefined, options) : getEmploymentOperations(compositeRules, blocks, operationConfig, undefined, options);
  for (const operation of operations) taskQueue.add(operation);
  await taskQueue.run();
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const resumeInput = document.querySelector<HTMLInputElement>(RESUME_FILE_INPUT_SELECTOR);
  if (!resumeInput || !updateFieldRequiredStatus || !updateFilledProgress) return false;
  const deleteButton = document.querySelector<HTMLButtonElement>(RESUME_DELETE_SELECTOR);
  if (deleteButton) {
    deleteButton.click();
    await getTargetOrTimeout(() => {
      const uploadedLink = document.querySelector(RESUME_UPLOADED_LINK_SELECTOR);
      return uploadedLink ? null : deleteButton;
    }, () => false, 20);
    await delay(200);
  }
  const resumeDataTransfer = await fetchPdfAsBlob(resumeInfo);
  if (!resumeInput.files) return false;
  updateFieldRequiredStatus({
    label: "Resume/CV",
    required: true
  });
  await suppressCiscoResumeSuccessAlert();
  resumeInput.files = resumeDataTransfer.files;
  resumeInput.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: false
  }));
  const uploadedLink = await getTargetOrTimeout(() => document.querySelector(RESUME_UPLOADED_LINK_SELECTOR), () => false, 40);
  return !!uploadedLink && (updateFilledProgress("Resume/CV"), await delay(200), true);
}
export async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  await waitForCoverLetterInput();
  const fileInput = getCoverLetterFileInputSync() as HTMLInputElement;
  if (!fileInput || !updateFieldRequiredStatus || !updateFilledProgress) return false;
  const previousState = getCoverLetterUploadState();
  const payload = getCiscoCoverLetterUploadPayload(coverLetter);
  const coverLetterDataTransfer = await fetchCoverLetterPdfAsBlob(payload);
  const fileName = getFirstFileName(coverLetterDataTransfer) || payload.coverLetterName;
  fileInput.focus();
  await suppressCiscoResumeSuccessAlert();
  await uploadFiles(fileInput, coverLetterDataTransfer, () => undefined, () => undefined, "Cover Letter");
  fileInput.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  fileInput.dispatchEvent(new Event("blur", {
    bubbles: true
  }));
  const isConfirmed = await waitForCondition(() => isCoverLetterUploaded(fileName, previousState), {
    timeout: 5000,
    interval: 100,
    observeTarget: document.body
  });
  const isUploaded = isConfirmed || isCoverLetterUploaded(fileName, previousState);
  return !!isUploaded && (updateFieldRequiredStatus({
    label: "Cover Letter",
    required: false,
    type: "file"
  }), updateFilledProgress("Cover Letter"), await delay(200), true);
}
export function submitHandler(autofillSnapshot, additionalAutofillData = {}, answer, rules, reportingFields) {
  const submitSnapshot = getFormSnapshot();
  const additionalSubmitData = getAdditionalFormSnapshotData();
  const falconData = buildCiscoFalconExtraData(buildFalconAutofillAnswerPairData(answer), autofillSnapshot, answer, rules);
  sendAutofillAnswerPairEvent({
    ...(reportingFields ? {
      fields: reportingFields
    } : {}),
    formUrl: useUrlStore.getState().currentTabUrl,
    autofillSnapshot,
    submitSnapshot,
    additionalAutofillData,
    additionalSubmitData,
    ...(falconData ? {
      extraData: {
        falcon: falconData
      }
    } : {}),
    source: "cisco"
  });
}

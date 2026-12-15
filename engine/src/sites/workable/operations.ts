import { isExactChoiceMatch } from "../../fill/methods/choice-match";
import dayjs from "dayjs";
import { sendToBackground } from "../../platform/messaging";
import { fetchPdfAsBlob } from "../../fill/methods/answer";
import { uploadFiles, triggerEvents } from "../../fill/methods/dom";
import { getTypingSteps, isWorkablePhoneInput, getWorkableSalaryFieldType } from "./rules";
import { isWorkableMonthInput, formatWorkableMonthInputValue } from "./date";
import { getWorkablePhoneCountryContainer, getWorkablePhoneCountryOptionElements, parseWorkablePhoneCountryOption, findWorkablePhoneCountryOption, formatWorkablePhoneCountryOption, getWorkablePhoneCountryDropdown, readWorkableSelectedPhoneCountry, formatWorkablePhoneValue } from "./phone-country-code";
import { FIELD_TYPE, MESSAGE_EVENTS } from "../../constants/core-enums";
import { getFirstOrderedNode, getFirstOrderedNodeSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { cleanObject } from "../../utils/string";
import { CHOICE_ALIASES } from "../../constants/fill/methods";
import { CHECKBOX_REQUEST_EVENT, CHECKBOX_RESPONSE_EVENT, MAIN_WORLD_INJECT_TIMEOUT_MS, CHECKBOX_RESPONSE_TIMEOUT_MS, PHONE_COUNTRY_SELECT_TIMEOUT_MS, PHONE_COUNTRY_POLL_INTERVAL_MS, SECTION_SAVE_SETTLE_DELAY_MS, FORM_SELECTOR } from "../../constants/sites/workable";
let isCheckboxMainWorldInjected = false;
let hasCheckboxMainWorldInjectionFailed = false;
export async function fillWorkablePhoneCountryCode(rule, countryCode) {
  const container = getWorkablePhoneCountryContainer(rule.$input);
  if (!container || !countryCode) return false;
  const optionElements = getWorkablePhoneCountryOptionElements(container);
  const parsedOptions = optionElements.map(parseWorkablePhoneCountryOption);
  const matchedOption = findWorkablePhoneCountryOption(countryCode, parsedOptions);
  if (!matchedOption) return false;
  const targetCountryLabel = formatWorkablePhoneCountryOption(matchedOption);
  const optionElement = optionElements[parsedOptions.indexOf(matchedOption)];
  const selectedCountryButton = container.querySelector("button.iti__selected-country, .iti__selected-flag[role='combobox']");
  if (!optionElement || !selectedCountryButton) return false;
  const simulateClick = element => {
    for (const eventType of ["mousedown", "mouseup", "click"]) element.dispatchEvent(new MouseEvent(eventType, {
      bubbles: true,
      cancelable: true,
      view: window
    }));
  };
  const ensureDropdownClosed = async () => {
    const dropdown = getWorkablePhoneCountryDropdown(container);
    const isDropdownClosed = () => selectedCountryButton.getAttribute("aria-expanded") !== "true" && (!dropdown || dropdown.classList.contains("iti__hide") || dropdown.hidden || dropdown.getAttribute("aria-hidden") === "true");
    if (isDropdownClosed()) return true;
    if (selectedCountryButton.getAttribute("aria-expanded") === "true") simulateClick(selectedCountryButton);
    for (let attempt = 0; attempt <= 5; attempt++) {
      if (isDropdownClosed()) return true;
      if (attempt < 5) await delay(PHONE_COUNTRY_POLL_INTERVAL_MS);
    }
    return false;
  };
  if (readWorkableSelectedPhoneCountry(container) === targetCountryLabel) return await ensureDropdownClosed();
  selectedCountryButton.focus();
  if (selectedCountryButton.getAttribute("aria-expanded") !== "true") simulateClick(selectedCountryButton);
  await delay(200);
  optionElement.scrollIntoView({
    block: "center"
  });
  await delay(100);
  simulateClick(optionElement);
  const maxAttempts = Math.ceil(PHONE_COUNTRY_SELECT_TIMEOUT_MS / PHONE_COUNTRY_POLL_INTERVAL_MS);
  for (let attempt = 0; attempt <= maxAttempts; attempt++) {
    if (readWorkableSelectedPhoneCountry(container) === targetCountryLabel) return await ensureDropdownClosed();
    if (attempt < maxAttempts) await delay(PHONE_COUNTRY_POLL_INTERVAL_MS);
  }
  return false;
}
function getAddSectionButton(sectionName) {
  const section = getFirstOrderedNode(`//*[@data-ui='${sectionName}']`) as HTMLElement;
  return section ? section.querySelector('[data-ui="add-section"]') : null;
}
export function resetWorkableCheckboxMainWorldInjectionForTests() {
  isCheckboxMainWorldInjected = false;
  hasCheckboxMainWorldInjectionFailed = false;
}
export async function preFillForm({
  timeoutMs = 10000
} = {}) {
  if (document.querySelector('[data-ui="cookie-consent-accept"]')) {
    document.querySelector<HTMLElement>('[data-ui="cookie-consent-accept"]')?.click();
    await delay(50);
  }
  if (document.querySelector(FORM_SELECTOR)) return true;
  const applicationFormTab = document.querySelector<HTMLElement>('[data-ui="application-form-tab"]');
  if (!applicationFormTab) return false;
  applicationFormTab.click();
  const deadline = Date.now() + Math.max(0, timeoutMs);
  while (!document.querySelector(FORM_SELECTOR) && Date.now() < deadline) await delay(Math.min(100, Math.max(0, deadline - Date.now())));
  return !!document.querySelector(FORM_SELECTOR);
}
export function getWorkableResumeUploadState() {
  const resumeInput = (getFirstOrderedNode('//input[@type="file" and @data-ui="resume"]') || document.querySelector('input[type="file"][data-ui="resume"]')) as HTMLInputElement;
  if (!resumeInput) return null;
  const labelText = Array.from(resumeInput.labels || []).map(label => label.textContent || "").join(" ");
  return {
    input: resumeInput,
    required: resumeInput.required || resumeInput.getAttribute("aria-required") === "true" || labelText.includes("*")
  };
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const uploadState = getWorkableResumeUploadState();
  if (uploadState) await uploadFiles(uploadState.input, await fetchPdfAsBlob(resumeInfo), updateFieldRequiredStatus, updateFilledProgress, "Resume/CV", uploadState.required);
}
export function cleanSalaryValue(value) {
  if (value == null || value === "") return null;
  let cleanedValue = String(value).trim();
  if (cleanedValue === "") return null;
  cleanedValue = (cleanedValue = (cleanedValue = cleanedValue.replace(/\$/g, "")).replace(/\b(USD|usd|dollars?)\b/gi, "")).replace(/(?<!\d)(\d{1,3}),(?=\d{3}(?:\D|$))/g, "$1");
  const dashRangeMatch = cleanedValue.match(/(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)/);
  if (dashRangeMatch) {
    const rangeStart = parseFloat(dashRangeMatch[1]);
    const rangeEnd = parseFloat(dashRangeMatch[2]);
    if (!isNaN(rangeStart) && !isNaN(rangeEnd)) return String(Math.max(rangeStart, rangeEnd));
  }
  const bracketMatch = cleanedValue.match(/\[([\d\s,.-]+)\]/);
  if (bracketMatch) {
    const bracketContent = bracketMatch[1];
    const bracketNumbers = bracketContent.match(/(\d+(?:\.\d+)?)/g);
    if (bracketNumbers && bracketNumbers.length >= 2) {
      const parsedNumbers = bracketNumbers.map(numberText => parseFloat(numberText)).filter(number => !isNaN(number));
      if (parsedNumbers.length >= 2) return String(Math.max(...parsedNumbers));
    } else if (bracketNumbers && bracketNumbers.length === 1) return bracketNumbers[0];
  }
  const tildeRangeMatch = cleanedValue.match(/(\d+(?:\.\d+)?)\s*~\s*(\d+(?:\.\d+)?)/);
  if (tildeRangeMatch) {
    const rangeStart = parseFloat(tildeRangeMatch[1]);
    const rangeEnd = parseFloat(tildeRangeMatch[2]);
    if (!isNaN(rangeStart) && !isNaN(rangeEnd)) return String(Math.max(rangeStart, rangeEnd));
  }
  const toRangeMatch = cleanedValue.match(/(\d+(?:\.\d+)?)\s+to\s+(\d+(?:\.\d+)?)/i);
  if (toRangeMatch) {
    const rangeStart = parseFloat(toRangeMatch[1]);
    const rangeEnd = parseFloat(toRangeMatch[2]);
    if (!isNaN(rangeStart) && !isNaN(rangeEnd)) return String(Math.max(rangeStart, rangeEnd));
  }
  const listMatch = cleanedValue.match(/(\d+(?:\.\d+)?)(?:\s*[,\s]\s*(\d+(?:\.\d+)?))+/);
  if (listMatch) {
    const listNumbers = cleanedValue.match(/(\d+(?:\.\d+)?)/g);
    if (listNumbers && listNumbers.length >= 2) {
      const parsedNumbers = listNumbers.map(numberText => parseFloat(numberText)).filter(number => !isNaN(number));
      if (parsedNumbers.length >= 2) return String(Math.max(...parsedNumbers));
    }
  }
  const numberMatch = cleanedValue.match(/(\d+(?:\.\d+)?)/);
  if (numberMatch) {
    const singleNumber = parseFloat(numberMatch[1]);
    if (!isNaN(singleNumber)) return String(Math.floor(singleNumber));
  }
  return null;
}
export function fillCountry() {
  const countryInput = getFirstOrderedNode("//strong[contains(text(), 'Country')]/ancestor::div[1]/div[1]//div//input") as HTMLInputElement;
  if (countryInput) {
    countryInput.click();
    const unitedStatesOption = getFirstOrderedNode("//strong[contains(text(), 'Country')]/ancestor::div[1]/div[1]//dialog//ul//span[contains(text(), 'United States')]") as HTMLElement;
    if (unitedStatesOption) unitedStatesOption.click();else setReactInputValue(countryInput, "United States");
  }
}
function setReactInputValue(input, value) {
  const previousValue = input.value;
  input.value = value;
  const inputEvent = new InputEvent("input", {
    bubbles: true
  });
  const valueTracker = input?._valueTracker;
  if (valueTracker) valueTracker.setValue(previousValue);
  input.dispatchEvent(inputEvent);
}
/**
 * 2026-12-11 (the owner's Workable report: Submit answered "You have unsaved changes. Please save them, in order to
 * proceed."): the sections whose editor this fill's own "+ Add" opened (`preclickAddButtons`, which opens them so the
 * rules read their fields), so the filler closes only an editor it opened, never one the person had open.
 */
const editorsOpenedByFill = new Set<string>();
export async function preclickAddButtons(options?) {
  const clearProfileButton = getFirstOrderedNode('.//a[@aria-label="Clear Profile" and (not(@aria-disabled) or @aria-disabled != "true")]') as HTMLAnchorElement;
  if (clearProfileButton) clearProfileButton.click();
  let areSectionsReady = true;
  editorsOpenedByFill.clear();
  for (const sectionName of ["education", "experience"]) {
    const section = getSection(sectionName);
    if (!section?.querySelector('[data-ui="add-section"], [data-ui="editor"]')) continue;
    const isOpenAlready = !!section.querySelector('[data-ui="editor"]');
    const isOpened = await openSectionEditor(sectionName, options);
    if (!isOpened) areSectionsReady = false;
    // 2026-12-14 (workable.ts closeEditorsLeftUnused): an editor its press opened though the wait for its fields ran
    // out is the fill's too, so the fill that ends without reading the form still closes it.
    if (!isOpenAlready && (isOpened || !!getSection(sectionName)?.querySelector('[data-ui="editor"]'))) editorsOpenedByFill.add(sectionName);
  }
  return areSectionsReady;
}
async function simulateTyping(input, text) {
  input.focus();
  setReactInputValue(input, "");
  await delay(30);
  const valueDescriptor = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value");
  const nativeValueSetter = valueDescriptor?.set;
  for (const {
    char,
    valueSoFar
  } of getTypingSteps(text)) {
    input.dispatchEvent(new KeyboardEvent("keydown", {
      key: char,
      bubbles: true,
      cancelable: true
    }));
    input.dispatchEvent(new InputEvent("beforeinput", {
      data: char,
      inputType: "insertText",
      bubbles: true,
      cancelable: true
    }));
    if (nativeValueSetter) nativeValueSetter.call(input, valueSoFar);else input.value = valueSoFar;
    const valueTracker = input._valueTracker;
    if (valueTracker) valueTracker.setValue(valueSoFar.slice(0, -1));
    input.dispatchEvent(new InputEvent("input", {
      data: char,
      inputType: "insertText",
      bubbles: true
    }));
    input.dispatchEvent(new KeyboardEvent("keyup", {
      key: char,
      bubbles: true,
      cancelable: true
    }));
    await delay(30);
  }
  input.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  }));
}
export async function fillReactInputField(input, value, label?, phoneCountryCode?) {
  if (!input?.isConnected || input.disabled || input.matches(":disabled") || input.readOnly) return false;
  const fieldLabel = label || "";
  const isPhoneInput = isWorkablePhoneInput(input);
  let targetValue = value;
  let isSalaryField = false;
  if (isWorkableMonthInput(input)) {
    const monthValue = formatWorkableMonthInputValue(input, value);
    if (monthValue === null) return false;
    targetValue = monthValue;
    if (input.type === "text") input.focus({
      preventScroll: true
    });
  } else if (isPhoneInput) targetValue = formatWorkablePhoneValue(value, phoneCountryCode);else if (getWorkableSalaryFieldType(fieldLabel) === FIELD_TYPE.NUMBER) {
    const salaryValue = cleanSalaryValue(value);
    if (salaryValue === null) return false;
    targetValue = salaryValue;
    isSalaryField = true;
  }
  pressBackspace(input);
  await delay(100);
  if (isSalaryField) await simulateTyping(input, targetValue);else setReactInputValue(input, targetValue);
  if (getFirstOrderedNodeSafe('//*[@data-ui="education"]')?.contains(input) && (input.attributes.getNamedItem("name")?.value === "end_date" || input.attributes.getNamedItem("name")?.value === "start_date")) await delay(300);
  if (getFirstOrderedNodeSafe('//*[@data-ui="experience"]')?.contains(input) && (input.attributes.getNamedItem("name")?.value === "end_date" || input.attributes.getNamedItem("name")?.value === "start_date")) await delay(300);
  document.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true,
    view: window
  }));
  await delay(100);
  const actualValue = isSalaryField ? input.value.replace(/,/g, "") : input.value;
  const normalizePhone = phone => phone.replace(/[\s().-]/g, "").replace(/^\+/, "");
  const expectedPhone = isPhoneInput ? normalizePhone(targetValue) : "";
  const isValueMatched = isPhoneInput ? /^\d+$/.test(expectedPhone) && normalizePhone(actualValue) === expectedPhone : actualValue === targetValue;
  return input.isConnected && !input.disabled && !input.matches(":disabled") && !input.readOnly && isValueMatched && input.checkValidity();
}
function normalizeText(text) {
  return String(text ?? "").toLowerCase().replace(/\*/g, "").replace(/\s+/g, " ").trim();
}
function isAffirmativeValue(value) {
  return ["true", "yes", "y", "1", "checked", "accept", "accepted"].includes(normalizeText(value));
}
export function isWorkableAgreementCheckbox(rule) {
  const combinedText = [rule.label, ...(rule.options || [])].map(normalizeText).join(" ");
  return ["agree", "agreement", "accept", "acknowledge", "authorize", "certify", "consent", "privacy", "terms", "notice", "read understand"].some(keyword => combinedText.includes(keyword));
}
function shouldCheckSingleCheckbox(rule, values) {
  if (isWorkableAgreementCheckbox(rule) || values.some(isAffirmativeValue)) return true;
  const ruleTexts = [rule.label, ...(rule.options || [])].map(normalizeText).filter(Boolean);
  return values.map(normalizeText).filter(Boolean).some(value => ruleTexts.some(ruleText => isExactChoiceMatch(ruleText, value)));
}
function readCheckedAttribute(element) {
  if (!element) return null;
  for (const attributeName of ["aria-checked", "data-checked"]) {
    const attributeValue = element.getAttribute(attributeName);
    if (attributeValue === "true") return true;
    if (attributeValue === "false") return false;
  }
  return null;
}
function findLabelForInput(input) {
  if (!input.id || typeof document === "undefined") return null;
  const escapedId = input.id.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  try {
    return document.querySelector(`label[for="${escapedId}"]`);
  } catch {
    return null;
  }
}
function isChecked(checkbox) {
  return checkbox.checked === true;
}
function getOptionCheckedState(radio) {
  return readCheckedAttribute(radio.closest("[role='radio'], [data-ui='option']"));
}
function isRadioGroupRule(rule, checkboxes) {
  return checkboxes.length > 1 && rule.$label?.getAttribute("role") === "radiogroup";
}
function findMatchingOptionIndex(rule, values) {
  const normalizedValues = values.map(normalizeText);
  return (rule.options || []).findIndex(option => {
    const normalizedOption = normalizeText(option);
    return normalizedValues.some(value => normalizedOption === value || value === "true" && normalizedOption === "yes" || value === "false" && normalizedOption === "no");
  });
}
async function fillRadioGroup(rule, values, radios) {
  const matchedIndex = findMatchingOptionIndex(rule, values);
  const targetRadio = radios[matchedIndex];
  if (!targetRadio) return false;
  await checkWorkableCheckbox(targetRadio, rule);
  const targetCheckedState = getOptionCheckedState(targetRadio);
  return !!targetRadio.checked && targetCheckedState !== false && radios.every((radio, index) => {
    if (index === matchedIndex) return true;
    const radioCheckedState = getOptionCheckedState(radio);
    return !radio.checked && radioCheckedState !== true;
  });
}
function pushUnique(list, item) {
  if (item && !list.includes(item)) list.push(item);
}
function getElementText(element) {
  return element ? normalizeText(element.innerText || element.textContent || "") : "";
}
function getCheckboxTextHints(rule) {
  const textHints = [rule.label, ...(rule.options || [])].map(normalizeText).filter(text => text && text !== "*" && text.length >= 4);
  if (isWorkableAgreementCheckbox(rule)) textHints.push("privacy notice", "consent to the processing", "processing of my data", "part of this application");
  return Array.from(new Set(textHints));
}
function matchesCheckboxText(element, textHints) {
  const elementText = getElementText(element);
  return !!elementText && textHints.some(hint => hint.length < 8 ? elementText === hint : elementText.includes(hint) || hint.includes(elementText) && elementText.length >= 16);
}
function findCheckboxTextElements(rule) {
  if (typeof document === "undefined") return [];
  const textHints = getCheckboxTextHints(rule);
  return textHints.length && typeof document.querySelectorAll === "function" ? Array.from(document.querySelectorAll("label, [role='checkbox'], [data-ui='option'], button, span, div")).filter(element => matchesCheckboxText(element, textHints)).sort((left, right) => getElementText(left).length - getElementText(right).length) : [];
}
function getCheckboxClickTargets(checkbox, rule) {
  const targets = [];
  const optionWrapper = checkbox.closest("[data-ui='option']");
  for (const textElement of (pushUnique(targets, checkbox.closest("label")), pushUnique(targets, findLabelForInput(checkbox)), pushUnique(targets, checkbox.closest("[role='checkbox']")), pushUnique(targets, optionWrapper), pushUnique(targets, rule.$label), findCheckboxTextElements(rule))) pushUnique(targets, textElement);
  pushUnique(targets, checkbox);
  return targets;
}
function createMouseEvent(eventType) {
  return typeof MouseEvent === "function" ? new MouseEvent(eventType, {
    bubbles: true,
    cancelable: true,
    view: typeof window !== "undefined" ? window : undefined
  }) : new Event(eventType, {
    bubbles: true,
    cancelable: true
  });
}
function dispatchInputAndChange(element) {
  element.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  }));
  element.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  }));
}
async function ensureCheckboxMainWorldInjected() {
  if (isCheckboxMainWorldInjected) return true;
  if (hasCheckboxMainWorldInjectionFailed) return false;
  try {
    const response = await new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        reject(Error("injectWorkableCheckbox timed out"));
      }, MAIN_WORLD_INJECT_TIMEOUT_MS);
      Promise.resolve(sendToBackground({
        name: "injectWorkableCheckbox"
      })).then(result => {
        clearTimeout(timeoutId);
        resolve(result ?? {});
      }, error => {
        clearTimeout(timeoutId);
        reject(error);
      });
    });
    if (response?.success !== true) throw Error("injectWorkableCheckbox did not return success=true");
    isCheckboxMainWorldInjected = true;
    return true;
  } catch (error) {
    hasCheckboxMainWorldInjectionFailed = true;
    console.warn("[WorkableCheckbox] failed to inject main world script:", error);
    return false;
  }
}
async function checkViaMainWorld(checkbox, rule) {
  if (typeof document === "undefined" || typeof document.addEventListener !== "function" || typeof document.dispatchEvent !== "function") return false;
  const isInjected = await ensureCheckboxMainWorldInjected();
  if (!isInjected) return false;
  const requestId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const checkboxId = `__ti_workable_checkbox_${requestId}`;
  checkbox.setAttribute("data-ti-workable-checkbox-id", checkboxId);
  const selector = `[data-ti-workable-checkbox-id="${checkboxId}"]`;
  return new Promise(resolve => {
    const timeoutId = setTimeout(() => {
      document.removeEventListener(CHECKBOX_RESPONSE_EVENT, handleResponse);
      resolve(false);
    }, CHECKBOX_RESPONSE_TIMEOUT_MS);
    function handleResponse(event) {
      const detail = event.detail;
      if (detail?.requestId === requestId) {
        document.removeEventListener(CHECKBOX_RESPONSE_EVENT, handleResponse);
        clearTimeout(timeoutId);
        resolve(detail?.success === true && isChecked(checkbox));
      }
    }
    document.addEventListener(CHECKBOX_RESPONSE_EVENT, handleResponse);
    document.dispatchEvent(new CustomEvent(CHECKBOX_REQUEST_EVENT, {
      detail: {
        requestId,
        selector,
        label: rule.label,
        options: rule.options || []
      }
    }));
  });
}
async function clickCheckboxTargetsWithLongerWait(checkbox, rule) {
  for (const target of getCheckboxClickTargets(checkbox, rule)) {
    target.scrollIntoView?.({
      block: "center",
      inline: "nearest"
    });
    target.focus?.();
    target.dispatchEvent(createMouseEvent("mousedown"));
    target.dispatchEvent(createMouseEvent("mouseup"));
    if (typeof target.click === "function") target.click();else target.dispatchEvent(createMouseEvent("click"));
    dispatchInputAndChange(checkbox);
    await delay(120);
    if (isChecked(checkbox)) return true;
  }
  return isChecked(checkbox);
}
async function checkWorkableCheckbox(checkbox, rule) {
  if (isChecked(checkbox) || (await checkViaMainWorld(checkbox, rule))) return true;
  for (const target of getCheckboxClickTargets(checkbox, rule)) {
    target.scrollIntoView?.({
      block: "center",
      inline: "nearest"
    });
    target.focus?.();
    target.dispatchEvent(createMouseEvent("mousedown"));
    target.dispatchEvent(createMouseEvent("mouseup"));
    if (typeof target.click === "function") target.click();else target.dispatchEvent(createMouseEvent("click"));
    dispatchInputAndChange(checkbox);
    await delay(50);
    if (isChecked(checkbox) && (await delay(150), isChecked(checkbox))) return true;
  }
  return await clickCheckboxTargetsWithLongerWait(checkbox, rule);
}
export async function fillWorkableCheckboxField(rule, value) {
  const values = Array.isArray(value) ? value : [value];
  const checkboxes = Array.from(rule.$checkboxs || []);
  if (!checkboxes.length) return false;
  const isSingleCheckbox = checkboxes.length === 1 && checkboxes[0]?.type === "checkbox";
  if (isSingleCheckbox) {
    const checkbox = checkboxes[0];
    if (!checkbox.isConnected || checkbox.disabled || checkbox.matches(":disabled")) return false;
    if (!shouldCheckSingleCheckbox(rule, values)) {
      const shouldUncheck = values.length === 1 && ["false", "no", "n", "0", "unchecked"].includes(normalizeText(values[0]));
      return !!shouldUncheck && (checkbox.checked && checkbox.click(), await delay(150), checkbox.isConnected && !checkbox.disabled && !checkbox.matches(":disabled") && !checkbox.checked);
    }
    return await checkWorkableCheckbox(checkbox, rule);
  }
  if (isRadioGroupRule(rule, checkboxes)) return await fillRadioGroup(rule, values, checkboxes);
  if ((rule.options || []).length !== checkboxes.length) return false;
  const selectedIndexes = new Set();
  for (const answerValue of values) {
    let matchedIndexes = (rule.options || []).flatMap((option, index) => isExactChoiceMatch(option, String(answerValue)) ? [index] : []);
    if (!matchedIndexes.length) {
      const alias = CHOICE_ALIASES[normalizeText(answerValue)];
      if (alias) matchedIndexes = (rule.options || []).flatMap((option, index) => isExactChoiceMatch(option, alias) ? [index] : []);
    }
    if (matchedIndexes.length !== 1) return false;
    selectedIndexes.add(matchedIndexes[0]);
  }
  if (!selectedIndexes.size || checkboxes.some(checkbox => !checkbox.isConnected || checkbox.disabled || checkbox.matches(":disabled"))) return false;
  for (const [index, checkbox] of checkboxes.entries()) if (checkbox.checked !== selectedIndexes.has(index)) checkbox.click();
  await delay(150);
  return checkboxes.every((checkbox, index) => checkbox.isConnected && !checkbox.disabled && !checkbox.matches(":disabled") && checkbox.checked === selectedIndexes.has(index));
}
function pressBackspace(input) {
  const backspaceEvent = new KeyboardEvent("keydown", {
    key: "Backspace",
    code: "Backspace",
    keyCode: 8,
    which: 8,
    bubbles: true,
    cancelable: true
  });
  input?.dispatchEvent(backspaceEvent);
}
export async function fillCustomSelectField(input, values) {
  try {
    const uniqueValues = Array.from(new Set(values.map(value => value.trim().toLowerCase()).filter(Boolean)));
    if (uniqueValues.length !== 1) return false;
    const targetValue = values.find(value => value.trim()).trim();
    if (!input || input.disabled || !targetValue?.trim()) return false;
    const wrapper = input.parentElement;
    if (!wrapper) throw Error("No wrapper element found");
    const isSelectionApplied = () => {
      if (input.isConnected === false || !input.value.trim()) return false;
      const combobox = wrapper.querySelector('input[role="combobox"]');
      return combobox ? combobox.value.trim().toLowerCase() === targetValue.trim().toLowerCase() && combobox.getAttribute("aria-expanded") !== "true" : input.value.trim().toLowerCase() === targetValue.trim().toLowerCase();
    };
    const label = wrapper.querySelector("label");
    if (!label) throw Error("No label element found");
    label.click();
    await delay(400);
    const dialog = wrapper.querySelector("dialog");
    if (!dialog) throw Error("No dialog element found");
    const searchInput = dialog.querySelector('input[type="search"]');
    if (searchInput) {
      setReactInputValue(searchInput, targetValue);
      await delay(200);
      const matchedOption = Array.from(dialog.querySelectorAll("ul>li")).find(option => option.getAttribute?.("aria-disabled") !== "true" && (option.innerText || option.textContent || "").trim().toLowerCase() === targetValue.trim().toLowerCase());
      if (!matchedOption) return false;
      matchedOption.click();
      await delay(100);
    } else {
      const options = Array.from(dialog.querySelectorAll("ul>li"));
      if (!options?.length) throw Error("No options found");
      for (const option of options) {
        const optionText = option.innerText.trim();
        if (optionText && option.getAttribute?.("aria-disabled") !== "true" && optionText.toLowerCase() === targetValue.toLowerCase()) {
          option.click();
          await delay(100);
          break;
        }
      }
    }
    return isSelectionApplied();
  } catch {
    return false;
  } finally {
    document.dispatchEvent(new MouseEvent("mouseup", {
      bubbles: true,
      cancelable: true,
      view: window
    }));
  }
}
function getSection(sectionName) {
  return document.querySelector(`[data-ui="${sectionName}"]`);
}
async function waitForCondition(condition, timeoutMs) {
  const deadline = Date.now() + Math.max(0, timeoutMs);
  while (!condition() && Date.now() < deadline) await delay(Math.min(50, Math.max(0, deadline - Date.now())));
  return condition();
}
function isElementDisabled(element) {
  return element.matches(":disabled") || element.getAttribute("aria-disabled") === "true";
}
async function openSectionEditor(sectionName, {
  timeoutMs = 3000
} = {}) {
  const section = getSection(sectionName);
  if (!section) return false;
  if (!section.querySelector('[data-ui="editor"]')) {
    const addButton = getAddSectionButton(sectionName) as HTMLButtonElement;
    if (!addButton || isElementDisabled(addButton)) return false;
    addButton.click();
  }
  return waitForCondition(() => {
    const editors = getSection(sectionName)?.querySelectorAll('[data-ui="editor"]');
    return editors?.length === 1 && !!editors[0].querySelector('input:not([type="hidden"]):not([type="file"]), textarea, select');
  }, timeoutMs);
}
async function saveSectionEditor(sectionName, {
  timeoutMs = 3000
} = {}) {
  const section = getSection(sectionName);
  const editors = section?.querySelectorAll('[data-ui="editor"]');
  if (!section || editors?.length !== 1) return false;
  const saveButton = editors[0].querySelector<HTMLButtonElement>('[data-ui="save-section"]');
  if (!saveButton || isElementDisabled(saveButton)) return false;
  const savedCountBefore = section.querySelectorAll('[data-ui="edit-section"]').length;
  saveButton.click();
  const isSaved = await waitForCondition(() => {
    const currentSection = getSection(sectionName);
    return !!currentSection && !currentSection.querySelector('[data-ui="editor"]') && currentSection.querySelectorAll('[data-ui="edit-section"]').length > savedCountBefore;
  }, timeoutMs);
  if (isSaved) await delay(SECTION_SAVE_SETTLE_DELAY_MS);
  return isSaved;
}
/**
 * 2026-12-11 (the owner's Workable report, `editorsOpenedByFill`): presses the Cancel of the `sectionName` editor this
 * fill's "+ Add" opened where the fill puts no entry in it (the answers hold none for the section), as Workable's Submit
 * refuses while an editor is open. Nothing was written to it, and an editor the person had open is never closed.
 * Answers whether the section is left with no editor open.
 */
async function closeUnusedSectionEditor(sectionName, {
  timeoutMs = 3000
} = {}) {
  const editors = getSection(sectionName)?.querySelectorAll('[data-ui="editor"]');
  if (!editors?.length) return true;
  if (!editorsOpenedByFill.has(sectionName) || editors.length !== 1) return false;
  const cancelButton = editors[0].querySelector<HTMLButtonElement>('[data-ui="cancel-section"]');
  if (!cancelButton || isElementDisabled(cancelButton)) return false;
  editorsOpenedByFill.delete(sectionName);
  cancelButton.click();
  return waitForCondition(() => !getSection(sectionName)?.querySelector('[data-ui="editor"]'), timeoutMs);
}
export async function closeUnusedEducationEditor(options?) {
  return closeUnusedSectionEditor("education", options);
}
export async function closeUnusedExperienceEditor(options?) {
  return closeUnusedSectionEditor("experience", options);
}
export async function saveEducation(options?) {
  return saveSectionEditor("education", options);
}
export async function saveExperience(options?) {
  return saveSectionEditor("experience", options);
}
/** Opens `sectionName`'s editor for an entry: from then on the editor holds the entry, never one to close unused. */
async function openEntryEditor(sectionName, options) {
  editorsOpenedByFill.delete(sectionName);
  return openSectionEditor(sectionName, options);
}
export async function addEducation(options?) {
  return openEntryEditor("education", options);
}
export async function addExperience(options?) {
  return openEntryEditor("experience", options);
}
export async function fillDateInDetailsSection() {
  await fillReactInputField(getFirstOrderedNode('//section[@data-ui="section"]//input[@placeholder="YYYY/MM/DD"]'), dayjs().format("YYYY/MM/DD"));
}
export function blurPage() {
  const mainContent = getFirstOrderedNode('//*[@id="mainContent"] | //main');
  if (mainContent) for (let i = 0; i < 3; i++) {
    triggerEvents(mainContent, ["click"]);
    triggerEvents(mainContent, ["mousedown"]);
    triggerEvents(mainContent, ["mouseup"]);
  }
}
export function submitObserver(submitButton) {
  if (submitButton) {
    submitButton.parentNode;
    const observer = new MutationObserver(mutations => {
      for (const mutation of mutations) for (const node of (mutation.addedNodes as Iterable<HTMLElement>)) if (node?.getAttribute?.("data-ui") === "successful-submit" || node?.querySelectorAll("[data-ui='successful-submit']").length > 0) {
        observer.disconnect();
        window.top?.postMessage(cleanObject({
          type: MESSAGE_EVENTS.agentSubmitClicked
        }), {
          targetOrigin: "*"
        });
      }
    });
    observer.observe(document.getElementById("app"), {
      childList: true,
      subtree: true
    });
  }
}

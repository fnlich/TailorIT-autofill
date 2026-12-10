import { findExactChoice } from "../../fill/methods/choice-match";
import { isMatched, fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { checkpoint } from "../../fill/methods/cancellation";
import { triggerEvents, uploadFiles } from "../../fill/methods/dom";
import { waitForCondition } from "../../fill/methods/observer";
import { resolveAutofillCountry } from "../../fill/shared/autofill-country";
import { resolvePhoneAnswerText, getCountryByIso2, findPhoneCountryOption } from "../../core/phone-country-code/index";
import { getOrderedNodesSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { isAdpCountryOptionMatch } from "../adp-shared/country";
import { isAdpWorkforceNowPhoneValueCommitted } from "./answer";
import { getAdpSalaryControls, readAdpSalaryCurrency } from "./salary";
import { getAdpDesiredSalaryGroups, allowsAdpSalaryUsdDefault, hasAdpSalaryCurrencySelection, isAdpSalaryCurrencyCommitted } from "./salary-controls";
import { isAdpWfnDropdown, fillAdpWfnDropdown, getAdpWfnDropdownOptionElements } from "./wfn-dropdown";
export { preclickAddButtons } from "../adp-shared/add-buttons";
function isElementVisible(element) {
  if (!element) return false;
  const hasCheckVisibility = typeof element.checkVisibility === "function";
  return hasCheckVisibility ? element.checkVisibility() ?? false : !!element.offsetParent;
}
export function getAdpWorkforceNowAdvanceButton() {
  const nextFooterButton = document.getElementById("ja_sv_cw_next_footer_btn");
  if (nextFooterButton && isElementVisible(nextFooterButton)) return nextFooterButton;
  const submitButton = Array.from(document.querySelectorAll('button, input[type="submit"]')).find(button => {
    const buttonText = (button.textContent || button.getAttribute("value") || button.getAttribute("aria-label") || "").trim().toLowerCase();
    return isElementVisible(button) && buttonText.includes("submit");
  });
  return submitButton ?? null;
}
function getButtonLabelText(button) {
  return button ? (button.textContent || button.getAttribute("button-title") || button.getAttribute("aria-label") || "").trim().toLowerCase() : "";
}
export function getResumeUploadDom() {
  const container = document.querySelector("#resumeUploadContainer, .resume-upload-container") || Array.from(document.querySelectorAll(".upload-resume-container")).find(uploadContainer => {
    const containerText = uploadContainer.textContent?.toLowerCase() || "";
    return !uploadContainer.closest(".additional-documents-container") && !!uploadContainer.querySelector('input[type="file"]') && (containerText.includes("upload resume") || containerText.includes("resume"));
  }) || null;
  const input = container?.querySelector('input[type="file"][name="file"], input[type="file"]');
  const uploadButton = container?.querySelector('sdf-button[id^="fileUpload-"][button-title*="Upload resume"], sdf-button[id^="fileUpload-"][aria-label*="Upload resume"], sdf-button[button-title*="Upload resume"], sdf-button[aria-label*="Upload resume"]') || Array.from(container?.querySelectorAll("sdf-button") || []).find(sdfButton => getButtonLabelText(sdfButton).includes("upload resume")) || null;
  return {
    container,
    input,
    uploadButton
  };
}
export function getCoverLetterUploadDom() {
  const container = Array.from(document.querySelectorAll(".additional-documents-container")).find(documentsContainer => {
    const headingText = documentsContainer.querySelector("h3")?.textContent?.toLowerCase() || "";
    const containerText = documentsContainer.textContent?.toLowerCase() || "";
    return headingText.includes("attachment") && containerText.includes("cover letter");
  }) || null;
  const input = container?.querySelector('input[type="file"][name="file"]');
  const uploadButton = container?.querySelector('sdf-button[id^="fileUpload-"], sdf-button[button-title*="Upload attachments"]');
  const uploadedValue = container?.querySelector(".additional-document-result, .additional-document-success");
  const uploadedFileName = container?.querySelector(".additional-document-result .fileDetails .fileName, .additional-document-result .fileName, [class*='fileName']");
  const deleteButton = container?.querySelector('button[id^="recruitment_afterAdditionalDocumentsUpload_remove_"], .additional-document-result button.removeIcon[aria-label^="Remove,"]');
  return {
    container,
    input,
    uploadButton,
    uploadedValue,
    uploadedFileName,
    deleteButton
  };
}
export function hasCoverLetterUploadSlot() {
  const coverLetterDom = getCoverLetterUploadDom();
  return !!coverLetterDom.container && !!coverLetterDom.input && !!coverLetterDom.uploadButton;
}
function isUploadContainerRequired(container) {
  if (container.querySelector('[aria-required="true"], [required], .required, .mdf-required-indicator, .required-indicator')) return true;
  const headingText = container.querySelector("h3")?.textContent?.trim() || "";
  return /\*\s*$/.test(headingText) || /\bRequired\b/.test(container.textContent || "");
}
export function getCoverLetterFieldStatus() {
  const {
    container
  } = getCoverLetterUploadDom();
  return hasCoverLetterUploadSlot() && container && isUploadContainerRequired(container) ? "required" : "";
}
export function bindCoverLetterAdvanceRecheckObserver(onRecheck) {
  let lastPageSignature = "";
  let hasInitialSignature = false;
  let recheckTimer = null;
  const getPageSignature = () => [window.location.pathname + window.location.search + window.location.hash, document.title?.trim() ?? "", document.querySelector("h1")?.textContent?.trim() ?? ""].join("\x1e");
  const scheduleRecheck = delayMs => {
    if (recheckTimer) clearTimeout(recheckTimer);
    recheckTimer = setTimeout(() => {
      recheckTimer = null;
      onRecheck();
    }, delayMs);
  };
  document.addEventListener("click", event => {
    const advanceButton = getAdvanceButtonFromEvent(event);
    if (advanceButton?.isConnected && advanceButton.innerText?.trim() !== "Submit") scheduleRecheck(1500);
  }, true);
  setInterval(() => {
    const currentSignature = getPageSignature();
    if (!hasInitialSignature) {
      lastPageSignature = currentSignature;
      hasInitialSignature = true;
      return;
    }
    if (currentSignature !== lastPageSignature) {
      lastPageSignature = currentSignature;
      scheduleRecheck(800);
    }
  }, 1000);
}
function getAdvanceButtonFromEvent(event) {
  for (const pathNode of event.composedPath()) {
    if (!(pathNode instanceof HTMLElement) || pathNode.id !== "ja_sv_cw_next_footer_btn") continue;
    if (pathNode instanceof HTMLButtonElement) return pathNode;
    const closestButton = pathNode.closest("button");
    return closestButton instanceof HTMLButtonElement ? closestButton : null;
  }
  return null;
}
function getUploadedCoverLetterFileName() {
  return getCoverLetterUploadDom().uploadedFileName?.textContent?.trim() || "";
}
function hasUploadedCoverLetter() {
  const {
    uploadedFileName,
    deleteButton
  } = getCoverLetterUploadDom();
  return !!uploadedFileName?.textContent?.trim() || !!deleteButton;
}
function getCurrentPhoneInput(input) {
  if (!input.id || typeof document.getElementById !== "function") return input.isConnected ? input : null;
  const currentElement = document.getElementById(input.id);
  return currentElement instanceof HTMLInputElement ? currentElement : null;
}
export function getCurrentAdpWorkforceNowTextInput(input) {
  if (!input.id || typeof document === "undefined" || typeof document.getElementById !== "function") return input.isConnected ? input : null;
  const currentElement = document.getElementById(input.id);
  return currentElement instanceof HTMLInputElement || typeof HTMLTextAreaElement !== "undefined" && currentElement instanceof HTMLTextAreaElement ? currentElement : null;
}
function getNativeValueSetter(element) {
  let prototype = Object.getPrototypeOf(element);
  while (prototype && prototype !== Object.prototype) {
    const valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
    if (valueSetter) return valueSetter;
    prototype = Object.getPrototypeOf(prototype);
  }
  return null;
}
function isEditableInput(input) {
  return isEnabledElement(input) && !input.readOnly && input.getAttribute("aria-readonly") !== "true";
}
function hasClearedQuestionValidationError(input) {
  const questionContainer = input.closest(".qMainDiv");
  const questionId = input.id.match(/^question_(\d+)$/)?.[1];
  const salaryControls = questionId && questionContainer ? getAdpSalaryControls(questionContainer) : null;
  const currencySelect = salaryControls?.amount === input && salaryControls.currency.id === `question_currency_type_${questionId}` && salaryControls.currency.closest(".qMainDiv, .additional-question") === questionContainer ? salaryControls.currency : null;
  if (!questionContainer?.closest(".quesitions-container, .qContainerRowsWhite") || !currencySelect && !input.matches("textarea.qTextArea, input.question__text[type='text'], input.question__number[type='text'], input.vdl-date-time-picker__input[type='text']") || !input.value.trim() || input.maxLength >= 0 && input.value.length > input.maxLength || input.minLength > 0 && input.value.length < input.minLength) return false;
  const questionLabels = questionContainer.querySelectorAll(".question-label-container label.qLabel");
  const questionControls = Array.from(questionContainer.querySelectorAll("input:not([type='hidden']), textarea, select"));
  const itemContainer = input.closest(".itemPadLeft");
  if (!input.id || questionLabels.length !== 1 || questionLabels[0].getAttribute("for") !== input.id || !questionControls.includes(input) || questionControls.some(control => control !== input && control !== currencySelect) || itemContainer?.closest(".qMainDiv") !== questionContainer || !itemContainer.querySelector(".vdl-validation-error")) return false;
  const errorElements = Array.from(questionContainer.querySelectorAll(".vdl-validation-error, [role='alert']"));
  for (const ariaAttribute of ["aria-errormessage", "aria-describedby"]) for (const referencedId of (input.getAttribute(ariaAttribute) || "").split(/\s+/).filter(Boolean)) {
    const referencedElement = document.getElementById(referencedId);
    if (ariaAttribute === "aria-errormessage" && !referencedElement) return false;
    if (referencedElement && (ariaAttribute === "aria-errormessage" || referencedElement.matches(".vdl-validation-error, [role='alert']"))) errorElements.push(referencedElement);
  }
  return errorElements.every(errorElement => !errorElement.textContent?.trim());
}
const isExactValueCommitted = (actualValue, expectedValue) => actualValue === expectedValue;
export const isAdpNumericValueCommitted = (actualValue, expectedValue) => {
  const parseNumericValue = text => {
    const numericText = text.replace(/[^\d.-]/g, "");
    return numericText ? Number(numericText) : Number.NaN;
  };
  const actualNumber = parseNumericValue(actualValue);
  return !Number.isNaN(actualNumber) && actualNumber === parseNumericValue(expectedValue);
};
export async function fillAdpWorkforceNowTextInput(input, value, label, options: Record<string, any> = {}) {
  return writeAdpTextInput(input, value, label, options.matchesCommittedValue ?? isExactValueCommitted, options.beforeWrite);
}
async function writeAdpTextInput(input, value, label, matchesCommittedValue, beforeWrite?) {
  let currentInput = getCurrentAdpWorkforceNowTextInput(input);
  if (!currentInput || !isEditableInput(currentInput)) {
    console.info("[AdpWorkforceNowInputDebug] write", JSON.stringify({
      label,
      valueLength: value.length,
      committed: false,
      reason: "input-not-connected-or-replaced"
    }));
    return false;
  }
  try {
    currentInput.focus();
  } catch {
    console.info("[AdpWorkforceNowInputDebug] write", JSON.stringify({
      label,
      valueLength: value.length,
      committed: false,
      reason: "focus-error"
    }));
    return false;
  }
  await delay(0);
  if (!(currentInput = getCurrentAdpWorkforceNowTextInput(currentInput)) || !isEditableInput(currentInput)) {
    console.info("[AdpWorkforceNowInputDebug] write", JSON.stringify({
      label,
      valueLength: value.length,
      committed: false,
      reason: "input-replaced-after-focus"
    }));
    return false;
  }
  if (beforeWrite && !beforeWrite(currentInput)) {
    if (currentInput === currentInput.ownerDocument.activeElement) currentInput.blur();
    return false;
  }
  const nativeSetter = getNativeValueSetter(currentInput);
  if (!nativeSetter) {
    console.info("[AdpWorkforceNowInputDebug] write", JSON.stringify({
      label,
      valueLength: value.length,
      committed: false,
      reason: "no-native-setter"
    }));
    return false;
  }
  const wasInvalid = currentInput.getAttribute("aria-invalid") === "true";
  try {
    nativeSetter.call(currentInput, value);
    currentInput.dispatchEvent(new Event("input", {
      bubbles: true,
      cancelable: true
    }));
    currentInput.dispatchEvent(new Event("change", {
      bubbles: true,
      cancelable: true
    }));
    currentInput.blur();
    await delay(50);
    const committedInput = getCurrentAdpWorkforceNowTextInput(currentInput);
    let isCommitted = !!committedInput && isEditableInput(committedInput) && committedInput.validity?.valid !== false && (committedInput.getAttribute("aria-invalid") !== "true" || wasInvalid && hasClearedQuestionValidationError(committedInput)) && matchesCommittedValue(committedInput.value, value);
    if (isCommitted && committedInput) {
      const salaryGroup = getAdpDesiredSalaryGroups().find(group => group.amount === committedInput && group.questionCurrency);
      if (salaryGroup && !getAdpSalaryControls(salaryGroup.container)) {
        if (allowsAdpSalaryUsdDefault(salaryGroup) && !hasAdpSalaryCurrencySelection(salaryGroup) && salaryGroup.currency && isEnabledElement(salaryGroup.currency)) await selectDropdownOption(salaryGroup.currency, "United States Dollar ( USD )");
        const refreshedInput = getCurrentAdpWorkforceNowTextInput(committedInput);
        const refreshedSalaryGroup = getAdpDesiredSalaryGroups().find(group => group.amount === refreshedInput && group.questionCurrency);
        isCommitted = refreshedInput?.isConnected === true && matchesCommittedValue(refreshedInput.value, value) && !!refreshedSalaryGroup && isAdpSalaryCurrencyCommitted(refreshedSalaryGroup);
      }
    }
    console.info("[AdpWorkforceNowInputDebug] write", JSON.stringify({
      label,
      valueLength: value.length,
      committed: isCommitted,
      events: "focus-input-change-blur"
    }));
    return isCommitted;
  } catch {
    console.info("[AdpWorkforceNowInputDebug] write", JSON.stringify({
      label,
      valueLength: value.length,
      committed: false,
      reason: "write-error"
    }));
    return false;
  }
}
export async function fillAdpWorkforceNowPhoneInput(input, answer, label) {
  const phoneText = resolvePhoneAnswerText(answer);
  const currentInput = getCurrentPhoneInput(input);
  if (!currentInput || !phoneText) return false;
  const isWritten = await writeAdpTextInput(currentInput, phoneText, label, isAdpWorkforceNowPhoneValueCommitted);
  if (!isWritten) return false;
  await delay(100);
  const committedInput = getCurrentPhoneInput(currentInput);
  const isCommitted = !!committedInput && isEditableInput(committedInput) && committedInput.validity?.valid !== false && committedInput.getAttribute("aria-invalid") !== "true" && isAdpWorkforceNowPhoneValueCommitted(committedInput.value, phoneText);
  console.info("[AdpWorkforceNowPhoneDebug] phone-write", JSON.stringify({
    label,
    expectedLength: phoneText.length,
    expectedDigitsLength: phoneText.replace(/\D/g, "").length,
    actualLength: committedInput?.value.length ?? 0,
    actualDigitsLength: committedInput?.value.replace(/\D/g, "").length ?? 0,
    committed: isCommitted
  }));
  return isCommitted;
}
export function fillAdpWorkforceNowPhoneCountryCode(select, answer, label) {
  const answerText = resolvePhoneAnswerText(answer);
  if (!answerText || !select?.isConnected) return false;
  const countryOptions = Array.from(select.options).map(option => {
    const iso2 = option.value.trim().toLowerCase();
    const country = getCountryByIso2(iso2);
    return {
      label: option.textContent?.trim() || "",
      countryName: country?.name || option.textContent?.trim() || "",
      dialCode: country?.dialCode || "",
      iso2,
      element: option
    };
  });
  const matchedOption = findPhoneCountryOption(answerText, countryOptions, {
    bareDialPolicy: "reject-shared"
  })?.element;
  if (!matchedOption) {
    console.info("[AdpWorkforceNowPhoneDebug] country-code-write", JSON.stringify({
      label,
      answerLength: answerText.length,
      optionCount: countryOptions.length,
      matched: false,
      committed: false
    }));
    return false;
  }
  select.value = matchedOption.value;
  matchedOption.selected = true;
  select.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  }));
  select.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  }));
  const isCommitted = select.value === matchedOption.value && matchedOption.selected;
  console.info("[AdpWorkforceNowPhoneDebug] country-code-write", JSON.stringify({
    label,
    answerLength: answerText.length,
    optionCount: countryOptions.length,
    matched: true,
    committed: isCommitted
  }));
  return isCommitted;
}
export async function fillCountry(countryElement, country) {
  if (!country?.trim()) return false;
  const matchesCountryOption = (optionText, optionValue) => isAdpCountryOptionMatch(country, optionText, optionValue);
  if (hasSelectedOptionMatch(countryElement, matchesCountryOption)) return true;
  const isSelected = await selectDropdownOption(countryElement, country, matchesCountryOption);
  return !!isSelected && waitForSelectedOption(countryElement, matchesCountryOption);
}
export async function prefillCountry(preferredCountry) {
  const country = resolveAutofillCountry(preferredCountry);
  let hasFilledCountry = false;
  for (const field of Array.from(document.querySelectorAll(".mdf-validated-field"))) {
    const labelElement = field.querySelector(".mdf-label label");
    const labelText = normalizeText(labelElement?.textContent?.replace(/\*+/g, ""));
    if (labelText !== "country") continue;
    const controlId = labelElement?.getAttribute("for");
    const countryControl = (controlId ? document.getElementById(controlId) : null) || field.querySelector('[role="combobox"], input.MDFSelectBox__input');
    if (countryControl?.isConnected) hasFilledCountry = (await fillCountry(countryControl, country)) || hasFilledCountry;
  }
  return hasFilledCountry;
}
/** The ISO codes an ADP currency option writes ("United States Dollar ( USD )"). */
function currencyCodesOf(text) {
  return new Set(String(text).match(/\b[A-Z]{3}\b/g) ?? []);
}
/** Whether a currency the page shows is the answer's: the same words, or the one ISO code the answer writes. */
function isSameAdpCurrency(shownCurrency, currencyAnswer) {
  if (isMatched(shownCurrency, currencyAnswer)) return true;
  const answerCodes = currencyCodesOf(currencyAnswer);
  return answerCodes.size === 1 && currencyCodesOf(shownCurrency).has([...answerCodes][0]);
}
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase();
}
async function waitForSelectedOption(element, matchesOption) {
  const observeTarget = element.closest(".mdf-validated-field, sdf-select-simple") || element;
  return waitForCondition(() => hasSelectedOptionMatch(element, matchesOption), {
    timeout: 3000,
    interval: 100,
    observeTarget
  });
}
export async function fillCustomSelectField(element, answer, labelSelector, beforeWrite) {
  if (element?.tagName === "SDF-SELECT-SIMPLE" && Array.isArray(answer) && new Set(answer.map(normalizeText).filter(Boolean)).size > 1) return false;
  if (getMultiSelectValueContainer(element)) return fillMultiSelectField(element, answer);
  const questionContainer = element?.closest(".additional-question, .qMainDiv");
  const salaryControls = questionContainer && getAdpSalaryControls(questionContainer);
  if (salaryControls?.currency === element) {
    const currencyAnswer = Array.isArray(answer) ? answer[0] : answer;
    const hasCurrencyAnswer = !!String(currencyAnswer || "").trim();
    // 2026-12-09 (TailorIT, engine/README.md "Changes since v4.0"; the owner: "currency type is not applied
    // automatically on adp ... fix it too"): a currency the page shows is kept only where it is the answer's (or there
    // is no answer); the reference kept any, so ADP's own USD stood beside a profile's EUR pay.
    const shownCurrency = readAdpSalaryCurrency(element);
    if (shownCurrency && (!hasCurrencyAnswer || isSameAdpCurrency(shownCurrency, String(currencyAnswer)))) return true;
    if (!isEnabledElement(element)) return false;
    return hasCurrencyAnswer && selectDropdownOption(element, currencyAnswer, (optionText, optionValue) => isMatched(optionText, currencyAnswer) || !!optionValue && isMatched(optionValue, currencyAnswer));
  }
  const answerText = Array.isArray(answer) ? answer[0] : answer;
  return isAdpWfnDropdown(element) ? fillAdpWfnDropdown(element, answerText, labelSelector, beforeWrite) : element?.tagName === "TABLE" ? fillDijitTableSelect(element, answerText, beforeWrite) : selectDropdownOption(element, answerText, undefined, beforeWrite);
}
function getMultiSelectValueContainer(element) {
  if (element?.getAttribute("role") !== "combobox") return null;
  const valueContainer = element.closest(".MDFSelectBox__value-container--is-multi");
  return valueContainer && valueContainer.closest(".MDFSelectBox__control") === element.closest(".MDFSelectBox__control") ? valueContainer : null;
}
function getMultiSelectValueLabels(element) {
  const valueContainer = getMultiSelectValueContainer(element);
  return valueContainer ? Array.from(valueContainer.querySelectorAll(".MDFSelectBox__multi-value__label")).map(labelElement => labelElement.textContent?.trim() || "").filter(Boolean) : [];
}
async function fillMultiSelectField(combobox, answer) {
  const answers = Array.isArray(answer) ? answer : [answer];
  if (!answers.length || answers.some(answerItem => typeof answerItem !== "string" || !answerItem.trim())) return false;
  const answersByNormalizedText = new Map(answers.map(answerText => [normalizeText(answerText), answerText]));
  const questionContainer = combobox.closest(".qMainDiv");
  const getCurrentCombobox = () => {
    const currentElement = combobox.id ? document.getElementById(combobox.id) : combobox;
    return currentElement && currentElement.closest(".qMainDiv") === questionContainer && getMultiSelectValueContainer(currentElement) && isEnabledElement(currentElement) && currentElement.getAttribute("aria-invalid") !== "true" ? currentElement : null;
  };
  const getSelectedTextSet = comboboxElement => new Set(getMultiSelectValueLabels(comboboxElement).map(normalizeText));
  for (const [normalizedAnswer, originalAnswer] of answersByNormalizedText) {
    const currentCombobox = getCurrentCombobox();
    if (!currentCombobox) return false;
    const selectedTexts = getSelectedTextSet(currentCombobox);
    if (Array.from(selectedTexts).some(selectedText => !answersByNormalizedText.has(selectedText)) || !selectedTexts.has(normalizedAnswer) && !(await selectDropdownOption(currentCombobox, originalAnswer))) return false;
  }
  const finalCombobox = getCurrentCombobox();
  if (!finalCombobox) return false;
  const finalSelectedTexts = getSelectedTextSet(finalCombobox);
  return finalSelectedTexts.size === answersByNormalizedText.size && Array.from(answersByNormalizedText.keys()).every(expectedText => finalSelectedTexts.has(expectedText));
}
async function fillDijitTableSelect(table, answer, beforeWrite) {
  if (!table) return null;
  const tableId = table.getAttribute("id");
  triggerEvents(table, ["mousedown"]);
  await delay(100);
  const optionLabels = getOrderedNodesSafe(`.//table[@aria-labelledby="${tableId}"]/tbody/tr/td[contains(@class, "dijitMenuItemLabel")]/span[@class="label"]`, document);
  for (const optionLabel of optionLabels) {
    const optionText = optionLabel.textContent?.trim();
    if (isMatched(optionText, answer)) {
      if (beforeWrite && !beforeWrite(table)) return false;
      triggerEvents(optionLabel, ["click"]);
      break;
    }
  }
}
async function selectDropdownOption(element, answer, customMatcher?, beforeWrite?) {
  const matchesOption = customMatcher ?? (optionText => isMatched(optionText, answer));
  try {
    if (element instanceof HTMLSelectElement) {
      if (beforeWrite && !beforeWrite(element)) return false;
      return selectNativeOption(element, customMatcher ?? ((optionText, optionValue) => isMatched(optionText, answer) || !!optionValue && isMatched(optionValue, answer)));
    }
    const sdfSelect = element.closest("sdf-select-simple");
    if (sdfSelect) return await selectSdfOption(sdfSelect, matchesOption, !!customMatcher, beforeWrite && (() => beforeWrite(element)));
    if (hasSelectedOptionMatch(element, matchesOption)) return true;
    const optionElements = await getSelectOptionsElement(element, false);
    if (!optionElements || optionElements.length === 0) return false;
    for (const optionElement of optionElements) {
      const optionText = optionElement.textContent?.trim();
      if (!optionText) continue;
      const optionValue = optionElement.getAttribute("value") || optionElement.getAttribute("aria-label") || "";
      if (matchesOption(optionText, optionValue) && optionElement.isConnected) {
        if (beforeWrite && !beforeWrite(element)) return false;
        try {
          optionElement.dispatchEvent(new MouseEvent("click", {
            bubbles: true,
            cancelable: true,
            view: window
          }));
          optionElement.click();
          await delay(200);
          return true;
        } catch (error) {
          continue;
        }
      }
    }
    return false;
  } catch (error) {
    return false;
  } finally {
    try {
      await closeDropdown(element);
    } catch (error) {}
  }
}
function hasSelectedOptionMatch(element, matchesOption) {
  if (element instanceof HTMLSelectElement) {
    const selectedOption = Array.from(element.options).find(option => option.selected) || element.options[element.selectedIndex];
    if (selectedOption) return matchesOption(selectedOption.textContent?.trim() || "", selectedOption.value?.trim() || "");
  }
  const committedTexts = [];
  for (const singleValueElement of (typeof HTMLInputElement !== "undefined" && element instanceof HTMLInputElement && committedTexts.push(element.value || ""), committedTexts.push(element.textContent || "", ...getMultiSelectValueLabels(element)), element.querySelectorAll(".MDFSelectBox__single-value, .single-value, [class*='SingleValue'], [class*='single-value']"))) committedTexts.push(singleValueElement.textContent || "");
  const ancestorContainers = [element.closest(".MDFSelectBox"), element.closest(".mdf-validated-field"), element.closest("[class*='MDFSelectBox__value-container'], [class*='MDFSelectBox__control']")].filter(ancestor => !!ancestor);
  for (const ancestorContainer of new Set(ancestorContainers)) for (const singleValueElement of ancestorContainer.querySelectorAll(".MDFSelectBox__single-value, .single-value, [class*='SingleValue'], [class*='single-value']")) committedTexts.push(singleValueElement.textContent || "");
  const sdfSelect = element.closest("sdf-select-simple");
  if (sdfSelect) for (const singleValueElement of (committedTexts.push(sdfSelect.textContent || ""), sdfSelect.querySelectorAll(".MDFSelectBox__single-value, .single-value, [class*='SingleValue'], [class*='single-value']"))) committedTexts.push(singleValueElement.textContent || "");
  return committedTexts.some(text => {
    const trimmedText = text.trim();
    return trimmedText.length > 0 && matchesOption(trimmedText);
  });
}
async function selectNativeOption(select, matchesOption) {
  if (!isEnabledElement(select)) return false;
  const matchingOptions = Array.from(select.options).filter(option => !option.disabled && !option.parentElement?.matches?.("optgroup:disabled") && matchesOption(option.textContent?.trim() || "", option.value?.trim() || ""));
  if (matchingOptions.length !== 1) return false;
  const matchedOption = matchingOptions[0];
  select.value = matchedOption.value;
  matchedOption.selected = true;
  select.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  }));
  select.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  }));
  await delay(100);
  return isEnabledElement(select) && select.validity?.valid !== false && select.getAttribute("aria-invalid") !== "true" && select.value === matchedOption.value && Array.from(select.options).includes(matchedOption) && matchedOption.selected && !matchedOption.disabled && !matchedOption.parentElement?.matches?.("optgroup:disabled");
}
async function selectSdfOption(sdfSelect, matchesOption, shouldMatchEachText = false, beforeWrite) {
  try {
    if (!isEnabledElement(sdfSelect)) return false;
    const shadowRoot = sdfSelect.shadowRoot;
    const isVisible = element => {
      if (!element || !element.isConnected || element.getAttribute("aria-hidden") === "true") return false;
      const computedStyle = window.getComputedStyle(element);
      if (computedStyle.display === "none" || computedStyle.visibility === "hidden") return false;
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    };
    const getOptionLabel = optionElement => (optionElement.getAttribute("aria-label") || optionElement.getAttribute("value") || optionElement.textContent || "").trim();
    const isOptionMatch = optionElement => {
      if (!shouldMatchEachText) return matchesOption(getOptionLabel(optionElement), optionElement.getAttribute("value") || undefined);
      const candidateTexts = [optionElement.textContent, optionElement.getAttribute("aria-label"), optionElement.getAttribute("value")];
      return candidateTexts.some(candidateText => {
        const trimmedText = candidateText?.trim() || "";
        return trimmedText.length > 0 && matchesOption(trimmedText);
      });
    };
    const getVisibleListboxes = () => Array.from(document.querySelectorAll('[role="listbox"]')).filter(isVisible);
    const trigger = shadowRoot?.querySelector('input[role="combobox"], [role="button"][aria-expanded], input, button') || sdfSelect.querySelector("input, button");
    if (!trigger || !isEnabledElement(trigger)) return false;
    const isSelectionCommitted = () => isEnabledElement(sdfSelect) && isEnabledElement(trigger) && sdfSelect.getAttribute("aria-invalid") !== "true" && trigger.getAttribute("aria-invalid") !== "true" && trigger.validity?.valid !== false && getAdpSdfCommittedTexts(sdfSelect).some(committedText => !!committedText && matchesOption(committedText));
    if (isSelectionCommitted()) return true;
    const existingListboxes = new Set(Array.from(document.querySelectorAll('[role="listbox"]')));
    await delay(100);
    if (trigger.isConnected) trigger.click();
    await delay(300);
    const listboxId = trigger.getAttribute("aria-controls");
    let listbox = null;
    for (let attempt = 0; attempt < 6 && !listbox; attempt++) {
      if (attempt > 0) await delay(100);
      if (listboxId) {
        const controlledListbox = shadowRoot?.querySelector(`[id="${listboxId}"]`) || document.getElementById(listboxId);
        if (isVisible(controlledListbox)) {
          listbox = controlledListbox;
          break;
        }
      }
      const shadowListboxes = Array.from(shadowRoot?.querySelectorAll('[role="listbox"]') || []).filter(isVisible);
      if (shadowListboxes.length > 0) {
        listbox = shadowListboxes[shadowListboxes.length - 1];
        break;
      }
      const visibleListboxes = getVisibleListboxes();
      const newListboxes = visibleListboxes.filter(listboxElement => !existingListboxes.has(listboxElement));
      if (newListboxes.length > 0) {
        listbox = newListboxes[newListboxes.length - 1];
        break;
      }
      if (visibleListboxes.length > 0) {
        listbox = visibleListboxes[visibleListboxes.length - 1];
        break;
      }
    }
    if (!listbox) {
      const menus = Array.from(document.querySelectorAll<HTMLElement>("menu[role='menu'], ul[role='menu']"));
      const visibleMenus = menus.filter(menu => menu.offsetParent !== null && menu.style.display !== "none");
      if (visibleMenus.length > 0) listbox = visibleMenus[visibleMenus.length - 1];
    }
    if (!listbox) return false;
    const optionElements = listbox.querySelectorAll("sdf-select-item, li[role='menuitem'], li[role='option'], [role='menuitem'], [role='option']");
    for (const item of optionElements) {
      const optionElement = item;
      if (isVisible(optionElement) && isEnabledElement(optionElement) && isOptionMatch(optionElement)) {
        await delay(50);
        if (beforeWrite && !beforeWrite() || !(isEnabledElement(sdfSelect) && isEnabledElement(trigger) && isEnabledElement(optionElement))) return false;
        optionElement.click();
        await delay(200);
        if ((!optionElement.isConnected || isEnabledElement(optionElement)) && isSelectionCommitted()) return true;
      }
    }
    return false;
  } catch (error) {
    return false;
  }
}
export function getAdpSdfCommittedTexts(sdfSelect) {
  const committedTexts = [];
  const pushValue = element => {
    const value = element?.value;
    if (typeof value === "string") committedTexts.push(value.trim());
  };
  pushValue(sdfSelect);
  const root = sdfSelect.shadowRoot || sdfSelect;
  const trigger = root.querySelector('input[role="combobox"], [role="button"][aria-expanded], input, button');
  pushValue(trigger);
  const listboxId = trigger?.getAttribute("aria-controls");
  const listbox = listboxId ? sdfSelect.shadowRoot?.getElementById(listboxId) || document.getElementById(listboxId) : null;
  const searchRoots = new Set([sdfSelect, root, ...(listbox ? [listbox] : [])]);
  for (const searchRoot of searchRoots) for (const selectedElement of searchRoot.querySelectorAll('[aria-selected="true"], .MDFSelectBox__single-value, .single-value')) {
    if (!isEnabledElement(selectedElement)) continue;
    committedTexts.push((selectedElement.textContent || "").trim());
    const valueAttribute = selectedElement.getAttribute("value");
    if (valueAttribute) committedTexts.push(valueAttribute.trim());
  }
  return committedTexts;
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  checkpoint();
  const {
    container,
    input
  } = getResumeUploadDom();
  if (!container) return false;
  if (!input) {
    const hasUploadedResume = !!container.querySelector('.fileDetails .fileName, button[id^="recruitment_afterResumeUpload_remove_"]');
    return !!hasUploadedResume && (updateFieldRequiredStatus({
      label: "Resume/CV",
      required: true
    }), updateFilledProgress("Resume/CV"), true);
  }
  const resumeBlob = await fetchPdfAsBlob(resumeInfo);
  checkpoint();
  await uploadFiles(input, resumeBlob, updateFieldRequiredStatus, updateFilledProgress, "Resume/CV");
  return true;
}
export async function uploadCoverLetter(coverLetterInfo, updateFieldRequiredStatus, updateFilledProgress) {
  checkpoint();
  const {
    container,
    input,
    deleteButton
  } = getCoverLetterUploadDom();
  if (!container || !input) return false;
  if (hasUploadedCoverLetter()) {
    if (!deleteButton) return false;
    (deleteButton as HTMLButtonElement).click();
    const isRemoved = await waitForCondition(() => !hasUploadedCoverLetter(), {
      timeout: 5000,
      interval: 100,
      observeTarget: container
    });
    if (!isRemoved) return false;
  }
  const coverLetterBlob = await fetchCoverLetterPdfAsBlob(coverLetterInfo);
  checkpoint();
  await uploadFiles(input, coverLetterBlob, updateFieldRequiredStatus, updateFilledProgress, "Cover Letter");
  const expectedFileName = `${coverLetterInfo.coverLetterName}.pdf`.toLowerCase();
  const isUploaded = await waitForCondition(() => {
    const uploadedFileName = getUploadedCoverLetterFileName().toLowerCase();
    if (uploadedFileName && (uploadedFileName.includes(coverLetterInfo.coverLetterName.toLowerCase()) || uploadedFileName.includes(expectedFileName))) return true;
    const {
      uploadedValue
    } = getCoverLetterUploadDom();
    const successAlert = uploadedValue?.querySelector('sdf-alert[status="success"]');
    return !!successAlert;
  }, {
    timeout: 8000,
    interval: 100,
    observeTarget: container
  });
  return isUploaded;
}
export async function fillDisabilityStatusIfPresent() {
  const disabilityCheckbox = document.querySelector<HTMLInputElement>('#disabilityStatusCheck input[type="checkbox"], input[name="disabilityStatusCheck"][type="checkbox"]');
  if (disabilityCheckbox && !disabilityCheckbox.checked) {
    disabilityCheckbox.checked = true;
    disabilityCheckbox.dispatchEvent(new Event("click", {
      bubbles: true,
      cancelable: true
    }));
    disabilityCheckbox.dispatchEvent(new Event("change", {
      bubbles: true,
      cancelable: true
    }));
    disabilityCheckbox.closest('[role="checkbox"], .vdl-checkbox')?.dispatchEvent(new Event("click", {
      bubbles: true,
      cancelable: true
    }));
    await delay(300);
    await selectDeclineDisabilityOption();
  }
}
async function selectDeclineDisabilityOption() {
  const statusQuestionBlock = await pollForElement(() => document.querySelector(".vsid-status-question-block"), 30);
  const radioGroup = await pollForElement(() => statusQuestionBlock?.querySelector("sdf-radio-group") ?? null, 30);
  if (!radioGroup) return;
  await delay(200);
  const radioButtons = Array.from(radioGroup.querySelectorAll("sdf-radio-button"));
  const declineRadio = radioButtons.find(radioButton => {
    const radioLabel = radioButton.getAttribute("label")?.toLowerCase() ?? "";
    const radioValue = radioButton.getAttribute("value") ?? "";
    return radioLabel.includes("don't wish") || radioLabel.includes("decline") || radioValue === "D";
  }) ?? null;
  if (declineRadio?.isConnected) {
    declineRadio.click();
    await delay(100);
  }
}
async function pollForElement(getElement, maxAttempts) {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const element = getElement();
    if (element) return element;
    await delay(100);
  }
  return null;
}
function isEnabledElement(element) {
  return !!element && element.isConnected !== false && !element.disabled && !element.matches?.(":disabled") && !element.closest?.('[disabled], [aria-disabled="true"]');
}
function isRadioChecked(radio) {
  if (radio instanceof HTMLInputElement) return radio.checked;
  const radioInput = radio.querySelector('input[type="radio"]');
  return radioInput ? radioInput.checked : radio.getAttribute("aria-checked") === "true" || radio.checked === true;
}
function getWfnInnerRadioButton(wfnRadioButton) {
  return wfnRadioButton.shadowRoot?.querySelector("sdf-radio-button") ?? null;
}
function isWfnRadioChecked(wfnRadioButton) {
  return getWfnInnerRadioButton(wfnRadioButton)?.getAttribute("aria-checked") === "true";
}
export function hasCommittedAdpRadioSelection(rule) {
  const radioParent = rule.$radioParent;
  if (!radioParent || !isEnabledElement(radioParent) || radioParent.getAttribute("aria-invalid") === "true") return false;
  const radios = rule.$radios;
  if (radios?.length) return radios.some(radio => radioParent.contains(radio) && isEnabledElement(radio) && radio.checked && radio.validity?.valid !== false && radio.getAttribute("aria-invalid") !== "true");
  const wfnRadioButtons = Array.from(radioParent.querySelectorAll("wfn-radio-button"));
  return wfnRadioButtons.length ? wfnRadioButtons.some(wfnRadioButton => {
    const innerRadioButton = getWfnInnerRadioButton(wfnRadioButton);
    return isEnabledElement(wfnRadioButton) && isEnabledElement(innerRadioButton) && wfnRadioButton.getAttribute("aria-invalid") !== "true" && innerRadioButton?.getAttribute("aria-invalid") !== "true" && isWfnRadioChecked(wfnRadioButton);
  }) : Array.from(radioParent.querySelectorAll("sdf-radio-button")).some(sdfRadioButton => {
    const radioInput = sdfRadioButton.querySelector('input[type="radio"]');
    return isEnabledElement(sdfRadioButton) && sdfRadioButton.getAttribute("aria-invalid") !== "true" && (!radioInput || isEnabledElement(radioInput) && radioInput.validity.valid && radioInput.getAttribute("aria-invalid") !== "true") && isRadioChecked(sdfRadioButton);
  });
}
async function fillWfnRadioButtons(wfnRadioButtons, answer) {
  const matchedRadio = findExactChoice(wfnRadioButtons.filter(isEnabledElement), answer, radioButton => radioButton.textContent, radioButton => radioButton.getAttribute("value"));
  const innerRadioButton = matchedRadio ? getWfnInnerRadioButton(matchedRadio) : null;
  return !!(matchedRadio && innerRadioButton && isEnabledElement(innerRadioButton)) && (isWfnRadioChecked(matchedRadio) || innerRadioButton.click(), await delay(100), matchedRadio.isConnected !== false && isWfnRadioChecked(matchedRadio));
}
export async function fillRadioGroupField(rule, answers) {
  const answer = answers?.[0];
  if (!answer) return false;
  const radioParent = rule.$radioParent || document;
  const radios = rule.$radios;
  if (radios?.length) {
    const matchedRadio = findExactChoice(radios.filter(isEnabledElement), answer, radio => radio.closest("label")?.textContent, radio => radio.value);
    return !!(matchedRadio && isEnabledElement(matchedRadio) && radioParent.contains(matchedRadio)) && (matchedRadio.checked || matchedRadio.click(), await delay(100), isEnabledElement(matchedRadio) && radioParent.contains(matchedRadio) && matchedRadio.checked && matchedRadio.validity?.valid !== false);
  }
  const wfnRadioButtons = Array.from(radioParent.querySelectorAll("wfn-radio-button"));
  if (wfnRadioButtons.length) return fillWfnRadioButtons(wfnRadioButtons, answer);
  const sdfRadioButtons = Array.from(radioParent.querySelectorAll("sdf-radio-button"));
  const matchedSdfRadio = findExactChoice(sdfRadioButtons.filter(isEnabledElement), answer, sdfRadioButton => sdfRadioButton.getAttribute("label"), sdfRadioButton => sdfRadioButton.getAttribute("value"));
  if (!matchedSdfRadio || !isEnabledElement(matchedSdfRadio)) return false;
  const radioInput = matchedSdfRadio.querySelector('input[type="radio"]');
  return (!radioInput || !!isEnabledElement(radioInput)) && (isRadioChecked(matchedSdfRadio) || matchedSdfRadio.click(), await delay(100), isEnabledElement(matchedSdfRadio) && radioParent.contains(matchedSdfRadio) && (!radioInput || isEnabledElement(radioInput)) && isRadioChecked(matchedSdfRadio));
}
function getSdfSelectHost(element) {
  if (element.tagName.toLowerCase() === "sdf-select-simple") return element;
  const closestSdfSelect = element.closest("sdf-select-simple");
  if (closestSdfSelect) return closestSdfSelect;
  const shadowHost = element.getRootNode?.()?.host;
  return shadowHost?.tagName.toLowerCase() === "sdf-select-simple" ? shadowHost : null;
}
export async function getSelectOptionsElement(element, shouldClose = true) {
  if (isAdpWfnDropdown(element)) return getAdpWfnDropdownOptionElements(element, shouldClose);
  const getOptionLabel = optionElement => (optionElement.getAttribute("aria-label") || optionElement.getAttribute("value") || optionElement.textContent?.trim() || "").trim();
  const sdfSelect = getSdfSelectHost(element);
  if (sdfSelect) {
    for (let attempt = 0; attempt < 4 && sdfSelect.isConnected; attempt++) {
      const sdfOptions = Array.from(sdfSelect.shadowRoot?.querySelectorAll("sdf-select-item, [role='option']") || []).filter(sdfOption => !!getOptionLabel(sdfOption));
      if (sdfOptions.length) return sdfOptions;
      if (attempt < 3) await delay(100);
    }
    return null;
  }
  try {
    const searchRoot = sdfSelect?.shadowRoot || sdfSelect || document;
    let hasOpened = false;
    const simulateClick = async target => {
      if (target && target.isConnected) try {
        await delay(50);
        const mouseEventInit = {
          bubbles: true,
          cancelable: true,
          view: window,
          buttons: 1
        };
        target.dispatchEvent(new MouseEvent("mousedown", mouseEventInit));
        await delay(50);
        target.dispatchEvent(new MouseEvent("mouseup", mouseEventInit));
        await delay(50);
        if (target.isConnected) {
          target.click();
          target.dispatchEvent(new MouseEvent("click", mouseEventInit));
        }
      } catch (error) {}
    };
    const vsidItem = element.closest(".vsid-item");
    if (vsidItem) {
      await simulateClick(vsidItem);
      const vsidSelectControl = vsidItem.querySelector(".MDFSelectBox__control");
      if (vsidSelectControl) await simulateClick(vsidSelectControl);
      hasOpened = true;
    }
    if (!hasOpened) {
      const inputContainer = element.closest(".vdl-dropdown-list__input-container");
      if (inputContainer) {
        const picker = inputContainer.querySelector(".vdl-dropdown-list__picker");
        if (picker) await simulateClick(picker);else await simulateClick(inputContainer);
        hasOpened = true;
      }
    }
    if (!hasOpened) {
      const selectControl = element.closest(".MDFSelectBox__control");
      if (selectControl) {
        const dropdownIndicator = selectControl.querySelector(".MDFSelectBox__dropdown-indicator");
        if (dropdownIndicator) await simulateClick(dropdownIndicator);else await simulateClick(selectControl);
        hasOpened = true;
      }
    }
    if (!hasOpened) await simulateClick(element);
    let ariaExpanded = element.getAttribute("aria-expanded");
    let waitCount = 0;
    const hasAriaExpanded = element.hasAttribute("aria-expanded");
    const maxWaitCount = hasAriaExpanded ? 20 : 4;
    while (ariaExpanded !== "true" && waitCount < maxWaitCount) {
      await delay(100);
      ariaExpanded = element.getAttribute("aria-expanded");
      waitCount++;
    }
    if (ariaExpanded === "false" || ariaExpanded === null) {
      const fallbackInputContainer = element.closest(".vdl-dropdown-list__input-container");
      if (fallbackInputContainer && fallbackInputContainer.isConnected) {
        await simulateClick(fallbackInputContainer);
        await delay(500);
        ariaExpanded = element.getAttribute("aria-expanded");
      } else {
        const fallbackSelectControl = element.closest(".MDFSelectBox__control") || element.parentElement?.closest(".MDFSelectBox__control");
        if (fallbackSelectControl && fallbackSelectControl.isConnected) {
          await simulateClick(fallbackSelectControl);
          await delay(500);
          ariaExpanded = element.getAttribute("aria-expanded");
        }
      }
    }
    let listboxId = element?.getAttribute("aria-controls");
    if (!listboxId) {
      const describedBy = element.getAttribute("aria-describedby");
      if (describedBy) {
        const instanceMatch = describedBy.match(/react-select-instance-(.*?)-placeholder/);
        if (instanceMatch && instanceMatch[1]) {
          const instanceId = instanceMatch[1];
          const candidateListboxId = `react-select-instance-${instanceId}-listbox`;
          if (searchRoot.querySelector(`[id="${candidateListboxId}"]`)) listboxId = candidateListboxId;
        }
      }
    }
    let optionElements = [];
    if (listboxId) optionElements = Array.from(searchRoot.querySelectorAll(`#${listboxId} .MDFSelectBox__option, #${listboxId} .vdl-list__option, #${listboxId} [role="option"]`));else if (element.getAttribute("role") !== "combobox" || !element.closest(".MDFSelectBox__control")) {
      const listboxes = Array.from(searchRoot.querySelectorAll(".MDFSelectBox__menu-list, [role='listbox']"));
      const visibleListbox = listboxes.find(listbox => {
        const rect = listbox.getBoundingClientRect();
        const computedStyle = window.getComputedStyle(listbox);
        const isVisible = rect.width > 0 && rect.height > 0 && computedStyle.display !== "none" && computedStyle.visibility !== "hidden";
        return isVisible;
      });
      if (visibleListbox) optionElements = Array.from(visibleListbox.querySelectorAll(".MDFSelectBox__option, .vdl-list__option, [role='option']"));
    }
    const labeledOptions = optionElements.filter(labeledOption => !!getOptionLabel(labeledOption));
    if (labeledOptions.length === 0) return null;
    return labeledOptions;
  } finally {
    if (shouldClose) await closeDropdown(element);
  }
}
async function closeDropdown(element) {
  try {
    if (!element || !element.isConnected) return;
    const sdfSelect = getSdfSelectHost(element);
    const sdfTrigger = sdfSelect?.shadowRoot?.querySelector('[role="button"][aria-expanded], input[role="combobox"]');
    if (sdfTrigger) element = sdfTrigger;
    const ariaExpanded = element.getAttribute("aria-expanded");
    if (ariaExpanded !== "true") return;
    const escapeEvent = new KeyboardEvent("keydown", {
      key: "Escape",
      code: "Escape",
      keyCode: 27,
      bubbles: true,
      cancelable: true,
      view: window
    });
    element.dispatchEvent(escapeEvent);
    await delay(50);
    const ariaExpandedAfterEscape = element.getAttribute("aria-expanded");
    if (ariaExpandedAfterEscape === "true") try {
      const focusOutEvent = new FocusEvent("focusout", {
        bubbles: true,
        cancelable: true,
        view: window
      });
      element.dispatchEvent(focusOutEvent);
      await delay(50);
    } catch (error) {}
  } catch (error) {}
}

import { isExactChoiceMatch } from "../../fill/methods/choice-match";
import { fillDefaultInputField } from "../../fill/crawler/utils/input";
import { fetchPdfAsBlob } from "../../fill/methods/answer";
import { uploadFiles } from "../../fill/methods/dom";
import { waitForCondition } from "../../fill/methods/observer";
import { FIELD_TYPE } from "../../constants/core-enums";
import { delay } from "../../utils/delay";
import { findRipplehirePhoneCountryOption, formatRipplehirePhoneValue, RIPPLEHIRE_PHONE_COUNTRY_CODE_LABEL, readRipplehirePhoneCountryCode } from "./phone-country-code";
import { OPEN_RESUME_SELECTOR, RESUME_FILE_INPUT_SELECTOR, RESUME_SUBMIT_SELECTOR, RESUME_MODAL_SELECTOR, ANALYZING_FILES_SELECTOR, FILE_PREVIEW_SELECTOR, FILE_READY_TIMEOUT_MS, FILE_READY_POLL_INTERVAL_MS, TRACKED_INPUT_TYPES, PARSING_STABLE_MS, PARSING_TIMEOUT_MS, PARSING_POLL_INTERVAL_MS } from "../../constants/sites/ripplehire";
export { findRipplehirePhoneCountryOption, formatRipplehirePhoneValue } from "./phone-country-code";
export function normalizeRipplehireOptionText(text) {
  return String(text || "").replace(/\s+/g, " ").trim().toLowerCase();
}
function getOptionText(option) {
  return option.textContent?.trim() || option.getAttribute("label")?.trim() || option.value?.trim() || "";
}
export function preselectExpectedSalaryCurrencyToUsd() {
  const currencySelect = document.querySelector<HTMLSelectElement>("select#currencySymbol, select[name='currencySymbol']");
  if (!currencySelect) return false;
  const usdOption = Array.from(currencySelect.options).find(option => normalizeRipplehireOptionText(getOptionText(option)) === "$ - usd");
  return !!usdOption && (currencySelect.value === usdOption.value || (Array.from(currencySelect.options).forEach(currentOption => {
    currentOption.selected = currentOption === usdOption;
  }), currencySelect.value = usdOption.value, currencySelect.dispatchEvent(new Event("change", {
    bubbles: true
  })), currencySelect.dispatchEvent(new Event("input", {
    bubbles: true
  })), true));
}
function isPlaceholderText(text) {
  const normalizedText = normalizeRipplehireOptionText(text);
  return !normalizedText || normalizedText.startsWith("enter ") || normalizedText.startsWith("type ") || normalizedText === "select";
}
function findMatchingAvailableValue(availableValues, candidates) {
  const normalizedCandidates = candidates.map(normalizeRipplehireOptionText);
  return availableValues.find(availableValue => normalizedCandidates.includes(normalizeRipplehireOptionText(availableValue))) || "";
}
export function getRipplehireMultiselectCandidateValues({
  value,
  availableValues = []
}) {
  const firstValue = Array.isArray(value) ? value[0] : value;
  const trimmedValue = String(firstValue || "").trim();
  if (!trimmedValue) return [];
  const candidates = [trimmedValue];
  const matchedAvailableValue = findMatchingAvailableValue(availableValues, candidates);
  if (matchedAvailableValue && !candidates.includes(matchedAvailableValue)) candidates.push(matchedAvailableValue);
  return candidates;
}
export function shouldKeepRipplehireCountryValue({
  currentCountry,
  country,
  availableValues = []
}) {
  if (!currentCountry) return false;
  const candidateValues = getRipplehireMultiselectCandidateValues({
    value: country || "",
    availableValues
  });
  return candidateValues.length === 0 || !!findMatchingAvailableValue([currentCountry], candidateValues);
}
function getAvailableSelectValues(container) {
  const select = container.querySelector("select");
  return select ? Array.from(select.options).map(getOptionText).filter(optionText => optionText && !isPlaceholderText(optionText)) : [];
}
function getFormGroupLabel(formGroup) {
  return formGroup.querySelector("label[for]")?.textContent?.replace(":", "").replace(/\s+/g, " ").trim() || "";
}
function getCurrentFieldValue(formGroup) {
  const select = formGroup.querySelector("select");
  if (select) {
    const selectedOption = Array.from(select.selectedOptions).find(option => !isPlaceholderText(getOptionText(option) || option.value));
    const selectedValue = selectedOption && getOptionText(selectedOption) || select.value || "";
    if (selectedValue && !isPlaceholderText(selectedValue)) return selectedValue;
  }
  const selectedText = formGroup.querySelector(".multiselect-selected-text")?.textContent?.trim();
  if (selectedText && !isPlaceholderText(selectedText)) return selectedText;
  const textInput = formGroup.querySelector("input:not([type='hidden']), textarea");
  const inputValue = textInput?.value?.trim() || "";
  return inputValue && !isPlaceholderText(inputValue) ? inputValue : "";
}
function syncMultiselectDisplay(container, value, displayText) {
  const select = container.querySelector("select");
  if (select) {
    const normalizedValue = normalizeRipplehireOptionText(value);
    const matchedOption = Array.from(select.options).find(option => normalizeRipplehireOptionText(option.value) === normalizedValue || normalizeRipplehireOptionText(getOptionText(option)) === normalizedValue);
    if (matchedOption) {
      select.value = matchedOption.value;
      matchedOption.selected = true;
      select.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      select.dispatchEvent(new Event("input", {
        bubbles: true
      }));
    }
  }
  const selectedTextElement = container.querySelector(".multiselect-selected-text");
  if (selectedTextElement) selectedTextElement.textContent = displayText;
  const toggleButton = container.querySelector(".multiselect.dropdown-toggle");
  toggleButton?.setAttribute("title", displayText);
  const helpBlock = container.querySelector(".help-block");
  if (helpBlock) helpBlock.style.display = "none";
}
function isMultiselectValueSelected(container, value, displayText = value) {
  const normalizedValue = normalizeRipplehireOptionText(value);
  const normalizedDisplayText = normalizeRipplehireOptionText(displayText);
  const selectedText = container.querySelector(".multiselect-selected-text")?.textContent?.trim();
  const normalizedSelectedText = normalizeRipplehireOptionText(selectedText);
  if (normalizedSelectedText === normalizedValue || normalizedSelectedText === normalizedDisplayText) return true;
  const select = container.querySelector("select");
  return !!select && Array.from(select.selectedOptions).some(option => {
    const optionTexts = [option.value, getOptionText(option)].map(normalizeRipplehireOptionText);
    return optionTexts.includes(normalizedValue) || optionTexts.includes(normalizedDisplayText);
  });
}
export async function fillAutocomplete(input, value) {
  input.focus();
  await delay(100);
  input.value = value;
  input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  let firstSuggestion = null;
  for (let attempt = 0; attempt < 40 && !(firstSuggestion = document.querySelector(".pac-container .pac-item")); attempt++) await delay(150);
  if (firstSuggestion) {
    input.dispatchEvent(new KeyboardEvent("keydown", {
      key: "ArrowDown",
      keyCode: 40,
      code: "ArrowDown",
      bubbles: true
    }));
    await delay(200);
    input.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Enter",
      keyCode: 13,
      code: "Enter",
      bubbles: true
    }));
    await delay(500);
    input.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    input.setAttribute("value", input.value || "");
    input.blur();
  }
}
export async function fillMultiselect(container, value) {
  const multiselect = container.querySelector("#multi-select") || container.querySelector(".multi-select");
  if (!multiselect) return false;
  const candidateValues = getRipplehireMultiselectCandidateValues({
    value,
    availableValues: getAvailableSelectValues(container)
  });
  if (candidateValues.length === 0) return false;
  const trySelectValue = async candidateValue => {
    const multiselectRoot = container.querySelector("#multi-select") || container.querySelector(".multi-select");
    if (!multiselectRoot) return false;
    const toggleButton = multiselectRoot.querySelector(".multiselect.dropdown-toggle");
    if (!toggleButton) return false;
    toggleButton.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
    await delay(150);
    if (toggleButton.getAttribute("aria-expanded") !== "true") {
      toggleButton.click();
      await delay(400);
    }
    const searchInput = multiselectRoot.querySelector(".singleselect-search");
    if (searchInput) {
      searchInput.value = candidateValue;
      searchInput.dispatchEvent(new Event("input", {
        bubbles: true
      }));
      searchInput.dispatchEvent(new Event("keyup", {
        bubbles: true
      }));
      await delay(500);
    }
    const optionItems = multiselectRoot.querySelectorAll(".multiselect-container li");
    let isSelected = false;
    for (const optionItem of optionItems) {
      const optionLabel = optionItem.querySelector("label.multiselect-option-text");
      const radioInput = optionItem.querySelector('input[type="radio"]');
      if (!optionLabel || !radioInput || radioInput.value === "") continue;
      const labelText = optionLabel.textContent?.replace(/\s+/g, " ").trim() || "";
      const optionTexts = [labelText, radioInput.value].map(normalizeRipplehireOptionText);
      if (optionTexts.includes(normalizeRipplehireOptionText(candidateValue))) {
        multiselectRoot.querySelectorAll(".multiselect-container li.active").forEach(activeItem => {
          activeItem.classList.remove("active");
        });
        optionItem.classList.add("active");
        radioInput.checked = true;
        radioInput.click();
        radioInput.dispatchEvent(new Event("change", {
          bubbles: true
        }));
        const optionLink = optionItem.querySelector("a");
        optionLink?.click();
        optionLabel.click();
        syncMultiselectDisplay(multiselectRoot, radioInput.value, labelText);
        isSelected = true;
        break;
      }
    }
    return !!isSelected && (await delay(200), isMultiselectValueSelected(multiselectRoot, candidateValue));
  };
  for (const candidate of candidateValues) {
    let isFilled = await trySelectValue(candidate);
    if (!isFilled) {
      await delay(300);
      isFilled = await trySelectValue(candidate);
    }
    if (isFilled) return true;
  }
  return false;
}
export async function fillCountryFromStateFallback(country) {
  const countryGroup = Array.from(document.querySelectorAll(".form-group:not(.hide)")).find(formGroup => normalizeRipplehireOptionText(getFormGroupLabel(formGroup)) === "country");
  if (!countryGroup) return false;
  const currentCountry = getCurrentFieldValue(countryGroup);
  return !!shouldKeepRipplehireCountryValue({
    currentCountry,
    country,
    availableValues: getAvailableSelectValues(countryGroup)
  }) || (await fillMultiselect(countryGroup, country || ""));
}
export async function fillInputTextField(field, answer, phoneCountryCode?) {
  const inputElement = field.$input;
  if (!inputElement) return;
  const multiselect = inputElement.querySelector("#multi-select");
  if (multiselect) return await fillMultiselect(inputElement, answer);
  if (!answer || answer.trim() === "") return;
  if (field.type === FIELD_TYPE.NUMBER && /notice\s*period/i.test(field.label) && !/^\d+$/.test(answer.trim())) return false;
  inputElement.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
  await delay(100);
  if (inputElement.classList.contains("pac-target-input") && inputElement instanceof HTMLInputElement) {
    await fillAutocomplete(inputElement, answer);
    return;
  }
  if (field.label.includes("City")) answer = answer.replace(/\s+/g, "");
  const selectedFlag = inputElement.closest?.(".intl-tel-input")?.querySelector(".selected-flag");
  if (selectedFlag) answer = formatRipplehirePhoneValue(answer, phoneCountryCode);
  const beforeLength = inputElement.value?.length || 0;
  await fillDefaultInputField(inputElement, answer);
  const contactFieldKind = inputElement.id === "emailAddr" || inputElement.getAttribute?.("name") === "emailAddr" ? "email" : inputElement.id === "phoneNo" || inputElement.getAttribute?.("name") === "phoneNo" ? "phone" : null;
  if (!contactFieldKind) return;
  const isCommitted = contactFieldKind === "phone" ? inputElement.value.replace(/\D/g, "") === answer.replace(/\D/g, "") : inputElement.value.trim() === answer.trim();
  console.debug(`[RippleHire][contact-field] ${JSON.stringify({
    field: contactFieldKind,
    answerPresent: answer.length > 0,
    answerLength: answer.length,
    beforeLength,
    afterLength: inputElement.value?.length || 0,
    committed: isCommitted
  })}`);
  return isCommitted;
}
export async function fillPhoneCountryCode(field, answer) {
  if (field.label !== RIPPLEHIRE_PHONE_COUNTRY_CODE_LABEL) return false;
  const firstAnswer = (Array.isArray(answer) ? answer : [answer]).find(value => String(value ?? "").trim());
  const countryQuery = String(firstAnswer ?? "").trim();
  if (!countryQuery) return false;
  const input = field.$input;
  const intlTelInput = input?.closest?.(".intl-tel-input");
  const selectedFlag = intlTelInput?.querySelector(".selected-flag");
  if (!intlTelInput || !selectedFlag) return false;
  const countryItems = Array.from(intlTelInput.querySelectorAll("li.country"));
  const countryOption = findRipplehirePhoneCountryOption(countryQuery, countryItems);
  if (!countryOption) return false;
  const isCountrySelected = () => {
    if (countryOption.classList?.contains("active")) return true;
    const currentCode = readRipplehirePhoneCountryCode(input);
    return !!currentCode && findRipplehirePhoneCountryOption(currentCode, [countryOption]) === countryOption;
  };
  if (isCountrySelected()) return true;
  const selectCountry = async () => {
    selectedFlag.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
    selectedFlag.dispatchEvent(new MouseEvent("mousedown", {
      bubbles: true,
      cancelable: true
    }));
    selectedFlag.click();
    await delay(100);
    countryOption.dispatchEvent(new MouseEvent("mousedown", {
      bubbles: true,
      cancelable: true
    }));
    countryOption.dispatchEvent(new MouseEvent("mouseup", {
      bubbles: true,
      cancelable: true
    }));
    countryOption.click();
    await delay(100);
    return isCountrySelected();
  };
  return !!(await selectCountry()) || (await selectCountry());
}
export async function fillSelectField(field, answers) {
  if (!answers || answers.length === 0) return;
  if (field.$input?.querySelector("#multi-select")) return fillMultiselect(field.$input, answers);
  const answer = answers[0];
  field.label;
  const select = field.$input;
  if (!select) return;
  select.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
  await delay(100);
  const options = Array.from(select.options);
  const matchedOption = options.find(option => option.textContent.trim().toLowerCase() === answer.toLowerCase() || option.value.toLowerCase() === answer.toLowerCase());
  if (matchedOption) {
    select.value = matchedOption.value;
    select.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    select.dispatchEvent(new Event("input", {
      bubbles: true
    }));
  }
}
export async function fillCheckboxField(field, answers) {
  field.label;
  const checkboxes = field.$checkboxs || [];
  field.options;
  if (checkboxes.length) for (const answer of (checkboxes[0] && (checkboxes[0].scrollIntoView({
    behavior: "smooth",
    block: "center"
  }), await delay(100)), answers)) {
    let isMatched = false;
    for (const checkbox of checkboxes) {
      const label = checkbox.closest("label");
      if (label) {
        const labelClone = label.cloneNode(true);
        const clonedCheckbox = labelClone.querySelector('input[type="checkbox"]');
        if (clonedCheckbox) clonedCheckbox.remove();
        const labelText = labelClone.textContent?.trim() || "";
        if (isExactChoiceMatch(labelText, answer)) {
          if (!checkbox.checked) checkbox.click();
          isMatched = true;
          break;
        }
      }
    }
  }
}
export async function fillRadioGroupField(field, answers) {
  const answer = answers?.[0];
  const radioParent = field.$radioParent;
  if (!answer || !radioParent) return false;
  const radios = Array.from(radioParent.querySelectorAll('input[type="radio"]'));
  const matchingRadios = radios.filter((radioInput, index) => isExactChoiceMatch(field.options?.[index] ?? radioInput.value, answer));
  if (matchingRadios.length !== 1) return false;
  const radio = matchingRadios[0];
  return !(!radio.isConnected || radio.matches(":disabled")) && (radioParent.scrollIntoView({
    behavior: "smooth",
    block: "center"
  }), await delay(100), radio.checked || radio.click(), await delay(50), radio.isConnected && !radio.matches(":disabled") && radio.checked);
}
export async function agreementCheckboxField() {
  const checkboxes = document.querySelectorAll<HTMLInputElement>('label.declaration input[type="checkbox"], input[type="checkbox"]#termscondition');
  for (const checkbox of checkboxes) if (!checkbox.checked) {
    checkbox.checked = true;
    checkbox.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    checkbox.dispatchEvent(new Event("click", {
      bubbles: true
    }));
    checkbox.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    await delay(50);
  }
}
function findResumeFileInput() {
  return document.querySelector(RESUME_FILE_INPUT_SELECTOR);
}
export async function openRipplehireResumeUploadInput({
  maxAttempts = 20,
  intervalMs = 100
} = {}) {
  const existingInput = findResumeFileInput();
  if (existingInput) return existingInput;
  const openButton = document.querySelector<HTMLButtonElement>(OPEN_RESUME_SELECTOR);
  if (!openButton) return null;
  openButton.click();
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const fileInput = findResumeFileInput();
    if (fileInput) return fileInput;
    await delay(intervalMs);
  }
  return null;
}
function detectUploadFlow(fileInput) {
  const modal = fileInput.closest?.(RESUME_MODAL_SELECTOR);
  return modal ? "modal-parser" : "inline-direct";
}
function isResumeFileReady() {
  const modal = document.querySelector(RESUME_MODAL_SELECTOR);
  return !modal || !modal.querySelector(ANALYZING_FILES_SELECTOR) && !!modal.querySelector(FILE_PREVIEW_SELECTOR);
}
export async function waitForRipplehireResumeFileReady({
  timeout = FILE_READY_TIMEOUT_MS,
  pollInterval = FILE_READY_POLL_INTERVAL_MS
} = {}) {
  const isReady = await waitForCondition(isResumeFileReady, {
    timeout,
    interval: pollInterval,
    observeTarget: document.body
  });
  if (!isReady) console.warn("[uploadResume] Timed out waiting for RippleHire resume file to finish analyzing");
  return isReady;
}
export function confirmRipplehireResumeUpload() {
  const submitButton = document.querySelector<HTMLButtonElement>(RESUME_SUBMIT_SELECTOR);
  return !!submitButton && (submitButton.click(), true);
}
function isTrackedFormField(element) {
  const tagName = element.tagName.toLowerCase();
  if (tagName === "textarea" || tagName === "select") return true;
  if (tagName !== "input") return false;
  const inputType = (element.getAttribute("type") || "text").toLowerCase();
  return TRACKED_INPUT_TYPES.includes(inputType);
}
function getFormFieldsSnapshot() {
  return Array.from(document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select")).filter(isTrackedFormField).map(field => [field.tagName, field.id, field.getAttribute("name") || "", field.value || ""].join(":")).join("\n");
}
export async function waitForRipplehireResumeParsingComplete({
  stableMs = PARSING_STABLE_MS,
  timeout = PARSING_TIMEOUT_MS,
  pollInterval = PARSING_POLL_INTERVAL_MS
} = {}) {
  let lastSnapshot = getFormFieldsSnapshot();
  let lastChangeAt = Date.now();
  let hasChanged = false;
  const isSettled = await waitForCondition(() => {
    const snapshot = getFormFieldsSnapshot();
    return snapshot !== lastSnapshot ? (lastSnapshot = snapshot, lastChangeAt = Date.now(), hasChanged = true, false) : hasChanged && Date.now() - lastChangeAt >= stableMs;
  }, {
    timeout,
    interval: pollInterval
  });
  if (!isSettled) console.warn("[uploadResume] Timed out waiting for RippleHire resume parsing to settle");
  return isSettled;
}
export async function uploadResume(resume, updateProgress, updateFilledProgress) {
  const fileInput = await openRipplehireResumeUploadInput();
  if (fileInput) {
    const flow = detectUploadFlow(fileInput);
    console.log("[RippleHire][resume-upload] flow-detected", {
      flow,
      inputId: fileInput.id || null
    });
    await uploadFiles(fileInput, await fetchPdfAsBlob(resume), updateProgress, updateFilledProgress, "Resume/CV");
    if (flow === "inline-direct") {
      console.log("[RippleHire][resume-upload] parser-wait-skipped", {
        flow,
        reason: "direct-upload-layout"
      });
      return;
    }
    const isFileReady = await waitForRipplehireResumeFileReady();
    const isConfirmed = confirmRipplehireResumeUpload();
    console.log("[RippleHire][resume-upload] modal-confirm", {
      flow,
      fileReady: isFileReady,
      confirmed: isConfirmed
    });
    if (!isConfirmed) {
      console.warn("[RippleHire][resume-upload] parser-wait-skipped", {
        flow,
        reason: "modal-submit-missing"
      });
      return;
    }
    const isParserSettled = await waitForRipplehireResumeParsingComplete();
    console.log("[RippleHire][resume-upload] parser-wait-complete", {
      flow,
      parserSettled: isParserSettled
    });
  }
}

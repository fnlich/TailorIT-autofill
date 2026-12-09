import { isExactChoiceMatch } from "../../fill/methods/choice-match";
import { fillDefaultInputField } from "../../fill/crawler/utils/input";
import { fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { FillError } from "../../fill/shared/filler";
import { getCountryByIso2, findPhoneCountryOption } from "../../core/phone-country-code/index";
import { getFirstOrderedNodeSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
import getTargetOrTimeout from "../../utils/get-target-or-timeout";
import { normalizeHiringThingPhoneValue, getHiringThingCheckboxLabel, isHiringThingUploadLabel, getHiringThingUploadKindFromLabel, getHiringThingUploadInputIndex, HIRINGTHING_RESUME_LABEL, HIRINGTHING_COVER_LETTER_LABEL } from "./rules";
import { US_STATE_ABBREVIATIONS } from "../../constants/sites/hiringthing";
export function hasHiringThingApplicationForm() {
  return !!document.querySelector("form#job-application-form");
}
function resetFileInput(fileInput) {
  try {
    fileInput.value = "";
    if (typeof DataTransfer !== "undefined") fileInput.files = new DataTransfer().files;
  } catch {
    fileInput.value = "";
  }
  fileInput.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  }));
  fileInput.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  }));
}
function removeDropzonePreviews(root) {
  const removeButtons = Array.from((root || document).querySelectorAll(".dz-remove[data-dz-remove]"));
  for (const removeButton of removeButtons) removeButton.click();
  return removeButtons.length;
}
async function waitForDropzonePreviewsCleared(root) {
  await getTargetOrTimeout(() => !(root || document).querySelector(".dz-preview"), () => false, 10);
  await delay(100);
}
export async function clearHiringThingFileInputByKind(kind) {
  const dropzone = getUploadDropzone(kind);
  if (!dropzone) return;
  const removedCount = removeDropzonePreviews(dropzone);
  const fileInput = getUploadFileInput(kind);
  if (fileInput) resetFileInput(fileInput);
  if (removedCount > 0) await waitForDropzonePreviewsCleared(dropzone);
}
export async function clearHiringThingFileInputs() {
  const removedCount = removeDropzonePreviews(null);
  for (const fileInput of Array.from(document.querySelectorAll('input[type="file"].dz-hidden-input'))) resetFileInput(fileInput);
  if (removedCount > 0) await waitForDropzonePreviewsCleared(null);
}
export async function preFillForm() {
  if (!hasHiringThingApplicationForm()) {
    const applyButton = getFirstOrderedNodeSafe('//button[contains(normalize-space(.), "Apply for this position")]', document.body) as HTMLButtonElement;
    if (applyButton) applyButton.click();
  }
  await getTargetOrTimeout(() => document.querySelector("form#job-application-form"), () => false, 80);
  await delay(800);
  await clearHiringThingFileInputs();
}
export async function fillInputTextField(input, value) {
  if (!input || typeof value !== "string" || !value.trim() || (input instanceof HTMLInputElement && (value = value.replace(/[\t ]*[\r\n]+[\t ]*/g, " ")), input.maxLength >= 0 && value.length > input.maxLength)) return false;
  const isEditable = () => input.isConnected && !input.matches(":disabled") && !input.readOnly;
  if (!isEditable()) return false;
  const probeInput = input.cloneNode();
  probeInput.value = value;
  return !!(probeInput.value === value && probeInput.checkValidity()) && (input.scrollIntoView({
    behavior: "smooth",
    block: "center"
  }), await delay(100), !!isEditable() && (await fillDefaultInputField(input, value), await delay(100), isEditable() && input.value === value && input.checkValidity()));
}
function setNativeInputValue(input, value) {
  const prototype = Object.getPrototypeOf(input);
  const valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  if (valueSetter) valueSetter.call(input, value);else input.value = value;
}
export async function fillDateTextField(input, dateValue) {
  const isEditable = () => !!(input?.isConnected && !input.matches(":disabled") && !input.readOnly && input.getAttribute("aria-disabled") !== "true");
  if (!input || !dateValue?.trim() || !isEditable()) return false;
  const probeInput = input.cloneNode();
  probeInput.value = dateValue;
  if (probeInput.value !== dateValue || !probeInput.validity.valid || (input.scrollIntoView({
    behavior: "smooth",
    block: "center"
  }), await delay(100), !isEditable())) return false;
  input.focus();
  setNativeInputValue(input, dateValue);
  input.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  }));
  input.dispatchEvent(new KeyboardEvent("keydown", {
    key: "Escape",
    code: "Escape",
    bubbles: true,
    cancelable: true
  }));
  input.dispatchEvent(new KeyboardEvent("keyup", {
    key: "Escape",
    code: "Escape",
    bubbles: true,
    cancelable: true
  }));
  input.blur();
  document.body?.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true
  }));
  await delay(100);
  const committed = isEditable() && input.value === dateValue && input.validity.valid && input.getAttribute("aria-invalid") !== "true";
  console.info("[HiringThing][Employment] date commit result", {
    field: /\.end_date$/.test(input.name || input.id) ? "end" : "start",
    committed
  });
  return committed;
}
function getPhoneCountrySelect() {
  return document.querySelector('select[name="user.phoneCountry"]');
}
function getPhoneCountryValue() {
  return (getPhoneCountrySelect() as HTMLSelectElement)?.value || "";
}
export async function fillPhoneField(input, phone) {
  if (!input || !phone?.trim()) return false;
  const phoneCountryBefore = getPhoneCountryValue();
  const normalizedPhone = normalizeHiringThingPhoneValue(phone, phoneCountryBefore);
  await fillInputTextField(input, normalizedPhone);
  let phoneCountryAfter = getPhoneCountryValue();
  if (phoneCountryAfter !== phoneCountryBefore) {
    const countryBefore = getCountryByIso2(phoneCountryBefore);
    const countryAfter = getCountryByIso2(phoneCountryAfter);
    const phoneCountrySelect = getPhoneCountrySelect();
    if (phoneCountrySelect && countryBefore && countryAfter && countryBefore.dialCode === countryAfter.dialCode) {
      await fillHiringThingPhoneCountryCodeField({
        $input: phoneCountrySelect
      }, phoneCountryBefore);
      phoneCountryAfter = getPhoneCountryValue();
    }
  }
  console.info("[HiringThing][Phone] text-fill-complete", {
    phoneCountryBefore,
    phoneCountryAfter,
    phoneCountryChanged: phoneCountryBefore !== phoneCountryAfter
  });
  const extractDigits = text => /^\+?[\d\s().-]+$/.test(text.trim()) ? text.replace(/\D/g, "") : "";
  const expectedDigits = extractDigits(normalizedPhone);
  if (expectedDigits.length < 7 || expectedDigits.length > 15) return false;
  const isPhoneCommitted = () => input.isConnected && !input.matches(":disabled") && !input.readOnly && input.getAttribute("aria-disabled") !== "true" && input.getAttribute("aria-invalid") !== "true" && input.validity.valid && getPhoneCountryValue() === phoneCountryBefore && extractDigits(input.value) === expectedDigits;
  return !!(phoneCountryAfter === phoneCountryBefore && isPhoneCommitted()) && (await delay(100), isPhoneCommitted());
}
function normalizeOptionText(value) {
  return String(value ?? "").replace(/[^a-z0-9+]+/gi, " ").replace(/\s+/g, " ").trim().toLowerCase();
}
function findUniqueSelectOption(select, values, allowPhoneCountryMatch = false) {
  let matchedOption;
  const valueList = Array.isArray(values) ? values : [values];
  if (valueList.length) {
    for (const value of valueList) {
      if (typeof value !== "string" || !value.trim()) return;
      const normalizedValue = normalizeOptionText(value);
      let matchingOptions = Array.from(select.options).filter(option => normalizeOptionText(option.value) === normalizedValue || normalizeOptionText(option.textContent) === normalizedValue);
      if (!matchingOptions.length && allowPhoneCountryMatch) {
        const phoneCountryOptions = Array.from(select.options).flatMap(option => {
          const country = getCountryByIso2(option.value);
          return country ? [{
            countryName: country.name,
            dialCode: country.dialCode,
            iso2: country.iso2,
            label: option.textContent || option.value
          }] : [];
        });
        const matchedIso2 = findPhoneCountryOption(value, phoneCountryOptions, {
          bareDialPolicy: "reject-shared"
        })?.iso2;
        if (!matchedIso2) return;
        matchingOptions = Array.from(select.options).filter(option => normalizeOptionText(option.value) === normalizeOptionText(matchedIso2));
      }
      if (matchingOptions.length !== 1 || matchedOption && matchedOption !== matchingOptions[0]) return;
      matchedOption = matchingOptions[0];
    }
    return matchedOption;
  }
}
export async function fillNativeSelectField(rule, value) {
  const select = rule.$input;
  if (!select || !isEnabledElement(select) || select.multiple) return false;
  const targetOption = findUniqueSelectOption(select, value);
  if (!targetOption) return false;
  const isOptionSelectable = () => targetOption.isConnected && !targetOption.disabled && !targetOption.closest("optgroup")?.disabled && Array.from(select.options).filter(option => option.value === targetOption.value).length === 1;
  return !!isOptionSelectable() && (select.value = targetOption.value, select.dispatchEvent(new Event("input", {
    bubbles: true
  })), select.dispatchEvent(new Event("change", {
    bubbles: true
  })), await delay(100), isEnabledElement(select) && isOptionSelectable() && targetOption.selected && select.value === targetOption.value && select.checkValidity());
}
export async function fillHiringThingPhoneCountryCodeField(rule, value) {
  const select = rule.$input;
  if (!select || select.multiple || !isEnabledElement(select)) return false;
  const targetOption = findUniqueSelectOption(select, value, true);
  return !!targetOption && fillNativeSelectField(rule, targetOption.value);
}
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase();
}
function getRadioLabel(radio) {
  return (radio.getAttribute("aria-label") || radio.value || radio.closest("label")?.textContent || "").trim();
}
function isRadioChoiceMatch(optionLabel, answer) {
  const normalizedLabel = normalizeText(optionLabel);
  const normalizedAnswer = normalizeText(answer);
  return normalizedLabel === normalizedAnswer || normalizedAnswer === "true" && normalizedLabel === "yes" || normalizedAnswer === "false" && normalizedLabel === "no";
}
function isEnabledElement(element) {
  return element.isConnected && !element.matches(":disabled");
}
export async function fillRadioGroupField(rule, values) {
  const answer = values?.[0];
  const radioParent = rule.$radioParent;
  if (!answer?.trim() || !radioParent?.isConnected) return false;
  const radios = Array.from(radioParent.querySelectorAll('input[type="radio"]'));
  const matchingRadios = radios.filter(radio => isRadioChoiceMatch(getRadioLabel(radio), answer));
  if (matchingRadios.length !== 1) return false;
  const targetRadio = matchingRadios[0];
  return !!isEnabledElement(targetRadio) && (targetRadio.checked || (targetRadio.scrollIntoView({
    behavior: "smooth",
    block: "center"
  }), targetRadio.click(), targetRadio.dispatchEvent(new Event("input", {
    bubbles: true
  })), targetRadio.dispatchEvent(new Event("change", {
    bubbles: true
  }))), await delay(100), radioParent.isConnected && radioParent.contains(targetRadio) && isEnabledElement(targetRadio) && targetRadio.checked && radios.every(radio => radio === targetRadio || !radio.checked));
}
export async function fillCheckboxField(rule, values) {
  const checkboxes = rule.$checkboxs || [];
  if (!checkboxes.length || !values?.length || checkboxes.some(checkbox => !isEnabledElement(checkbox))) return false;
  const checkboxesToCheck = new Set();
  const isSingleCheckbox = checkboxes.length === 1 && !checkboxes[0].closest(".checkbox-option-label");
  if (isSingleCheckbox && values.length === 1 && ["true", "yes", "false", "no"].includes(normalizeText(values[0]))) {
    if (["true", "yes"].includes(normalizeText(values[0]))) checkboxesToCheck.add(checkboxes[0]);
  } else for (const value of values) {
    const matchingCheckboxes = checkboxes.filter(checkbox => isExactChoiceMatch(getHiringThingCheckboxLabel(checkbox), value));
    if (matchingCheckboxes.length > 1) return false;
    if (matchingCheckboxes.length === 1) checkboxesToCheck.add(matchingCheckboxes[0]);
  }
  const shouldUncheck = isSingleCheckbox && values.length === 1 && ["false", "no"].includes(normalizeText(values[0]));
  if (!checkboxesToCheck.size && !shouldUncheck) return false;
  for (const checkbox of checkboxes) {
    if (!isEnabledElement(checkbox)) return false;
    if (checkbox.checked !== checkboxesToCheck.has(checkbox)) {
      checkbox.click();
      checkbox.dispatchEvent(new Event("change", {
        bubbles: true
      }));
    }
  }
  await delay(100);
  return checkboxes.every(checkbox => isEnabledElement(checkbox) && checkbox.checked === checkboxesToCheck.has(checkbox));
}
function getSelectContainer(input) {
  return input.closest(".Select");
}
function getVisibleSelectInput(selectContainer, input) {
  return (input.type === "hidden" || input.disabled) && Array.from(selectContainer.querySelectorAll("input")).find(candidate => candidate.type !== "hidden" && !candidate.disabled) || input;
}
function getSelectSearchCandidates(value, includeStateAbbreviation = true) {
  const normalizedValue = value.replace(/\s+/g, " ").trim();
  const candidates = [normalizedValue];
  const stateAbbreviation = US_STATE_ABBREVIATIONS[normalizedValue.toLowerCase()];
  if (includeStateAbbreviation && stateAbbreviation) candidates.push(stateAbbreviation);
  return Array.from(new Set(candidates.filter(Boolean)));
}
function isSelectOptionMatch(optionText, value, _isCountry = false) {
  return isExactChoiceMatch(optionText, value);
}
function isCountryLabel(label) {
  return normalizeText(label) === "country";
}
export function isHiringThingCountryRule(rule) {
  return isCountryLabel(rule.label);
}
export function isHiringThingStateProvinceRule(rule) {
  return normalizeText(rule.label).replace(/[^a-z]/g, "") === "stateprovince";
}
function clickSelectOption(option) {
  option.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true
  }));
  option.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true
  }));
  option.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true
  }));
  option.click();
}
function openSelectMenu(selectContainer) {
  const control = selectContainer.querySelector(".Select-control") || selectContainer;
  control.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true
  }));
  control.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true
  }));
  control.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true
  }));
  control.click();
}
function getSelectOptionTexts(input) {
  const listId = input.getAttribute("aria-owns");
  const listElement = listId ? document.getElementById(listId) : null;
  return listElement ? Array.from(listElement.querySelectorAll(".Select-option")).map(option => normalizeText(option.textContent)).filter(Boolean) : [];
}
function getOptionsSignature(optionTexts) {
  return optionTexts.map(normalizeText).filter(Boolean).join("|");
}
function pressEscape(input) {
  input.dispatchEvent(new KeyboardEvent("keydown", {
    key: "Escape",
    code: "Escape",
    bubbles: true,
    cancelable: true
  }));
}
export async function waitForHiringThingStateOptions(initialOptions, options: Record<string, any> = {}) {
  const initialSignature = getOptionsSignature(initialOptions);
  const maxAttempts = options.maxAttempts ?? 50;
  const delayMs = options.delayMs ?? 100;
  let lastOptionCount = 0;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const stateInput = document.querySelector("input#user\\.state");
    const selectContainer = stateInput && getSelectContainer(stateInput);
    if (!stateInput || !selectContainer) {
      if (attempt + 1 < maxAttempts) await delay(delayMs);
      continue;
    }
    const wasOpen = selectContainer.classList.contains("is-open");
    openSelectMenu(selectContainer);
    const currentOptions = getSelectOptionTexts(stateInput);
    lastOptionCount = currentOptions.length;
    const currentSignature = getOptionsSignature(currentOptions);
    if (!wasOpen) pressEscape(stateInput);
    if (currentSignature && (!initialSignature || currentSignature !== initialSignature)) {
      console.info("[HiringThing][State] dependent-region-ready", {
        attempt: attempt + 1,
        initialOptionCount: initialOptions.length,
        optionCount: currentOptions.length
      });
      return true;
    }
    if (attempt + 1 < maxAttempts) await delay(delayMs);
  }
  console.warn("[HiringThing][State] dependent-region-timeout", {
    initialOptionCount: initialOptions.length,
    optionCount: lastOptionCount
  });
  return false;
}
export function getHiringThingCountrySelectionValue() {
  const countryInput = document.querySelector("input#user\\.country");
  const selectContainer = countryInput && getSelectContainer(countryInput);
  const selectedLabel = selectContainer?.querySelector(".Select-value-label")?.textContent;
  const hiddenValue = selectContainer?.querySelector('input[name="user.country"]')?.value;
  return normalizeText(selectedLabel || hiddenValue);
}
async function waitForSelectOptions(input, selectContainer) {
  let visibleOptions = [];
  await getTargetOrTimeout(() => {
    const listId = input.getAttribute("aria-controls") || input.getAttribute("aria-owns");
    const optionsRoot = listId ? document.getElementById(listId) : selectContainer;
    return (visibleOptions = Array.from(optionsRoot?.querySelectorAll(".Select-option") || []).filter(option => option.isConnected && option.checkVisibility()))[0] || null;
  }, () => false, 20);
  return visibleOptions;
}
async function waitForSelectValue(selectContainer, value, isCountry = false) {
  let isMatched = false;
  await getTargetOrTimeout(() => {
    const valueLabel = selectContainer.querySelector(".Select-value-label");
    return (isMatched = isSelectOptionMatch(valueLabel?.textContent || "", value, isCountry)) ? valueLabel : null;
  }, () => false, 10);
  return isMatched;
}
function setInputValueAndNotify(input, value) {
  const prototype = Object.getPrototypeOf(input);
  const valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  if (valueSetter) valueSetter.call(input, value);else input.value = value;
  input.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  }));
}
function getExpectedSelectValue(label, value) {
  const normalizedValue = value.replace(/\s+/g, " ").trim();
  const stateAbbreviation = US_STATE_ABBREVIATIONS[normalizedValue.toLowerCase()];
  return stateAbbreviation || (/country/i.test(label) && /^united states$/i.test(normalizedValue) ? "US" : normalizedValue);
}
export async function fillReactSelectField(rule, values) {
  const answer = values?.[0];
  const input = rule.$input;
  const selectContainer = getSelectContainer(input);
  if (!answer || !input || !selectContainer) return false;
  const searchInput = getVisibleSelectInput(selectContainer, input);
  const isCountry = isCountryLabel(rule.label);
  const isEditable = () => input.isConnected && searchInput.isConnected && selectContainer.isConnected && !input.matches(":disabled") && !searchInput.matches(":disabled") && !searchInput.readOnly && searchInput.getAttribute("aria-disabled") !== "true" && selectContainer.getAttribute("aria-disabled") !== "true";
  if (!isEditable()) return false;
  for (const candidate of (selectContainer.scrollIntoView({
    behavior: "smooth",
    block: "center"
  }), await delay(100), getSelectSearchCandidates(String(answer), !isCountry))) {
    if (!isEditable()) break;
    openSelectMenu(selectContainer);
    await delay(100);
    searchInput.focus();
    setInputValueAndNotify(searchInput, candidate);
    searchInput.dispatchEvent(new KeyboardEvent("keydown", {
      key: "ArrowDown",
      bubbles: true,
      cancelable: true
    }));
    await delay(200);
    const options = await waitForSelectOptions(searchInput, selectContainer);
    const matchingOptions = options.filter(option => isSelectOptionMatch(option.textContent || "", candidate, isCountry));
    const targetOption = matchingOptions.length === 1 ? matchingOptions[0] : null;
    if (matchingOptions.length > 1 || targetOption?.getAttribute("aria-disabled") === "true" || targetOption?.classList.contains("is-disabled") || targetOption?.classList.contains("Select-option--is-disabled")) break;
    if (isCountry) console.info("[HiringThing][Country] candidate resolution", {
      optionCount: options.length,
      matchedExactOption: !!targetOption
    });
    if (targetOption) {
      if (!isEditable()) return false;
      clickSelectOption(targetOption);
      let isCommitted = await waitForSelectValue(selectContainer, candidate, isCountry);
      if (!isEditable() || (isCommitted || (searchInput.dispatchEvent(new KeyboardEvent("keydown", {
        key: "Enter",
        code: "Enter",
        bubbles: true,
        cancelable: true
      })), isCommitted = await waitForSelectValue(selectContainer, candidate, isCountry)), isCountry && console.info("[HiringThing][Country] commit result", {
        committedExactOption: isCommitted
      }), !isCommitted)) return false;
      searchInput.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      searchInput.blur();
      await delay(100);
      const selectedLabel = selectContainer.querySelector(".Select-value-label")?.textContent || "";
      const hiddenInputs = Array.from(selectContainer.querySelectorAll('input[type="hidden"][name]'));
      const inputName = input.name || input.id;
      const ownHiddenInputs = hiddenInputs.filter(hiddenInput => hiddenInput === input || hiddenInput.name === inputName);
      const valueInputs = ownHiddenInputs.length ? ownHiddenInputs : hiddenInputs;
      const expectedValue = targetOption.getAttribute("data-value") || targetOption.getAttribute("value") || getExpectedSelectValue(rule.label, candidate);
      const isHiddenValueCommitted = valueInputs.length === 0 || valueInputs.length === 1 && valueInputs[0].isConnected && !valueInputs[0].matches(":disabled") && isSelectOptionMatch(valueInputs[0].value, expectedValue);
      return isEditable() && isSelectOptionMatch(selectedLabel, candidate, isCountry) && isHiddenValueCommitted && input.getAttribute("aria-invalid") !== "true" && searchInput.getAttribute("aria-invalid") !== "true";
    }
  }
  return false;
}
function countStructuredRows(kind) {
  const fieldNamePattern = kind === "employment" ? /job_assessment\.question_\d+\.response\.(\d+)\.(?:name|position|duties|reason)$/ : /job_assessment\.question_\d+\.response\.(\d+)\.(?:institution|degree|completed)$/;
  const rowIndexes = new Set();
  for (const field of Array.from(document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea"))) {
    const fieldName = field.name || field.id || "";
    const match = fieldName.match(fieldNamePattern);
    if (match) rowIndexes.add(Number(match[1]));
  }
  return rowIndexes.size;
}
function findAddRowButton(kind) {
  const buttonText = kind === "employment" ? "Add Another Position" : "Add More Education History";
  return Array.from(document.querySelectorAll("button")).find(button => (button.getAttribute("aria-label") || button.textContent || "").replace(/\s+/g, " ").includes(buttonText)) || null;
}
export async function ensureHiringThingStructuredRows(kind, targetCount) {
  if (targetCount <= 1) return;
  let rowCount = countStructuredRows(kind);
  while (rowCount < targetCount) {
    const addButton = findAddRowButton(kind);
    if (!addButton) return;
    const expectedCount = rowCount + 1;
    addButton.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
    await delay(100);
    addButton.click();
    await getTargetOrTimeout(() => rowCount = countStructuredRows(kind), currentCount => currentCount >= expectedCount, 30);
    await delay(300);
    rowCount = countStructuredRows(kind);
  }
}
function findUploadLabel(dropzone) {
  let ancestor = dropzone;
  let depth = 0;
  while (ancestor && depth < 8) {
    const uploadLabel = Array.from(ancestor.querySelectorAll("label, h3, h4")).map(labelElement => labelElement.textContent || "").find(labelText => isHiringThingUploadLabel(labelText));
    if (uploadLabel) return uploadLabel;
    ancestor = ancestor.parentElement;
    depth += 1;
  }
  return "";
}
function getUploadKind(dropzone) {
  const fileField = dropzone.closest(".file-field-input");
  const fileFieldId = fileField?.id || "";
  return /files\.resume/i.test(fileFieldId) ? "resume" : /files\.coverletter/i.test(fileFieldId) ? "coverLetter" : /files\.other/i.test(fileFieldId) ? "additional" : getHiringThingUploadKindFromLabel(findUploadLabel(dropzone));
}
function getUploadFileInput(kind) {
  const dropzone = getUploadDropzone(kind) as any;
  if (!dropzone) return null;
  const hiddenFileInput = dropzone.dropzone?.hiddenFileInput;
  if (hiddenFileInput instanceof HTMLInputElement) return hiddenFileInput;
  const dropzones = Array.from(document.querySelectorAll(".filepicker.dropzone"));
  const fileInputs = Array.from(document.querySelectorAll<HTMLInputElement>('input[type="file"].dz-hidden-input'));
  if (kind === "additional") return fileInputs.find(fileInput => fileInput.multiple) || null;
  const singleFileInputs = fileInputs.filter(fileInput => !fileInput.multiple);
  const documentDropzones = dropzones.filter(candidateDropzone => {
    const uploadKind = getUploadKind(candidateDropzone);
    return uploadKind === "coverLetter" || uploadKind === "resume";
  });
  const dropzoneIndex = documentDropzones.indexOf(dropzone);
  const emptyDropzones = documentDropzones.filter(documentDropzone => !documentDropzone.querySelector(".dz-preview"));
  return emptyDropzones.length === 1 && emptyDropzones[0] === dropzone ? singleFileInputs[0] || null : emptyDropzones.length > 1 ? singleFileInputs[dropzoneIndex] || singleFileInputs[0] || null : singleFileInputs[singleFileInputs.length - 1] || null;
}
function getUploadDropzone(kind) {
  const dropzones = Array.from(document.querySelectorAll(".filepicker.dropzone"));
  const matchedDropzone = dropzones.find(dropzone => getUploadKind(dropzone) === kind);
  if (matchedDropzone) return matchedDropzone;
  const dropzoneIndex = getHiringThingUploadInputIndex(dropzones.map(findUploadLabel), kind);
  return dropzoneIndex >= 0 && dropzones[dropzoneIndex] || null;
}
function normalizeFileName(fileName) {
  return fileName.replace(/\s+/g, " ").trim().toLowerCase();
}
function getUploadStatus(dropzone, dataTransfer, existingPreviews) {
  if (!dropzone?.isConnected) return "failed";
  const fileNames = Array.from(dataTransfer.files).map(file => normalizeFileName(file.name));
  if (!fileNames.length || new Set(fileNames).size !== fileNames.length) return "failed";
  const newPreviews = Array.from(dropzone.querySelectorAll(".dz-preview")).filter(preview => !existingPreviews.has(preview));
  if (!newPreviews.length) return "not-received";
  if (newPreviews.length > fileNames.length || newPreviews.some(preview => preview.classList.contains("dz-error") || preview.querySelector("[data-dz-errormessage]")?.textContent?.trim())) return "failed";
  const previewsByFile = fileNames.map(fileName => newPreviews.filter(preview => Array.from(preview.querySelectorAll("[data-dz-name], .dz-filename")).some(nameElement => normalizeFileName(nameElement.textContent || "") === fileName)));
  return previewsByFile.some(previews => previews.length > 1) ? "failed" : previewsByFile.every(previews => previews.length === 1 && previews[0].classList.contains("dz-complete") && (previews[0].classList.contains("dz-success") || previews[0].classList.contains("dz-processing"))) ? "success" : "pending";
}
function dispatchFileDrop(dropzone, dataTransfer) {
  if (!dropzone || dataTransfer.files.length === 0) return false;
  try {
    for (const eventType of ["dragenter", "dragover", "drop"]) dropzone.dispatchEvent(new DragEvent(eventType, {
      bubbles: true,
      cancelable: true,
      dataTransfer
    }));
    return true;
  } catch {
    return false;
  }
}
async function uploadFileToDropzone(fallbackInput, dataTransfer, addFilledRule, addFilledLabel, label, kind, required) {
  const dropzone = getUploadDropzone(kind);
  if (!dropzone?.isConnected) return false;
  const existingPreviews = new Set(dropzone?.querySelectorAll(".dz-preview") || []);
  let hasReceivedFile = false;
  const getStatus = () => {
    if (getUploadDropzone(kind) !== dropzone) return "failed";
    const status = getUploadStatus(dropzone, dataTransfer, existingPreviews);
    if (status !== "not-received") hasReceivedFile = true;
    return status;
  };
  dispatchFileDrop(dropzone, dataTransfer);
  await getTargetOrTimeout(() => getStatus() !== "not-received", () => false, 15);
  if (getStatus() === "failed") return false;
  if (!hasReceivedFile) {
    const fileInput = getUploadFileInput(kind) || fallbackInput;
    if (!fileInput.isConnected || fileInput.disabled) return false;
    fileInput.files = dataTransfer.files;
    fileInput.dispatchEvent(new Event("change", {
      bubbles: true,
      cancelable: false
    }));
  }
  await getTargetOrTimeout(() => {
    const status = getStatus();
    return status === "success" || status === "failed";
  }, () => false, 150);
  return getStatus() === "success" && (addFilledRule({
    label,
    required,
    ...(label === "Cover Letter" ? {
      type: "file"
    } : {})
  }), addFilledLabel(label), true);
}
export function getHiringThingCoverLetterStatus() {
  return getUploadFileInput("coverLetter") ? "optional" : "";
}
export async function uploadResume(resumeUrl, addFilledRule, addFilledLabel) {
  const resumeDataTransfer = await fetchPdfAsBlob(resumeUrl);
  await clearHiringThingFileInputByKind("resume");
  const resumeInput = getUploadFileInput("resume");
  if (!resumeInput) throw new FillError("(Resume) Could not find HiringThing resume upload input");
  const isUploaded = await uploadFileToDropzone(resumeInput, resumeDataTransfer, addFilledRule, addFilledLabel, HIRINGTHING_RESUME_LABEL, "resume", false);
  if (!isUploaded) throw new FillError("(Resume) HiringThing resume upload did not complete");
}
export async function uploadCoverLetter(coverLetterUrl, addFilledRule, addFilledLabel) {
  try {
    const coverLetterDataTransfer = await fetchCoverLetterPdfAsBlob(coverLetterUrl);
    await clearHiringThingFileInputByKind("coverLetter");
    const coverLetterInput = getUploadFileInput("coverLetter");
    if (!coverLetterInput) return false;
    return uploadFileToDropzone(coverLetterInput, coverLetterDataTransfer, addFilledRule, addFilledLabel, HIRINGTHING_COVER_LETTER_LABEL, "coverLetter", false);
  } catch (error) {
    console.error("Error uploading HiringThing cover letter:", error);
    return false;
  }
}

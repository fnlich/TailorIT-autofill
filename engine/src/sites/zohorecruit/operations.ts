// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
import dayjs from "dayjs";
import { FillError } from "../../fill/shared/filler";
import { fetchPdfAsBlob, isMatched as isMatchedFromAnswer, findValueInRecord, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { cancellableDelay } from "../../fill/methods/cancellation";
import { normalizeChoiceText, findExactChoice } from "../../fill/methods/choice-match";
import { uploadFiles, postCoverLetterStatus } from "../../fill/methods/dom";
import { extractDialCode, findZohoPhoneCountryOption, formatZohoPhoneNumber, normalizePhoneCountry } from "./phone-country-code";
import { findExactZohoRecruitCityOption, isZohoRecruitCityValueCommitted } from "./location-operation";
import { LOWERCASE_MONTH_NAMES, WAIT_FOR_DOM_STABLE_MAX_ATTEMPTS } from "../../constants/sites/shared";
import { FILE_REMOVE_BUTTON_SELECTOR, RESUME_COMPONENT_SELECTOR, INTERVAL_MS } from "../../constants/sites/zohorecruit";
export async function clearAllPopups() {
  const mouseEventInit = {
    bubbles: true,
    cancelable: true,
    view: window,
    clientX: 1,
    clientY: 1
  };
  document.body.dispatchEvent(new MouseEvent("mousedown", mouseEventInit));
  document.body.dispatchEvent(new MouseEvent("mouseup", mouseEventInit));
  await new Promise(resolve => setTimeout(resolve, 100));
}
export async function preFillForm() {
  const addRowButtons = document.querySelectorAll<HTMLButtonElement>('button.tabular-group-add, button[id*="add-row"], .crux-tabular-component button');
  if (addRowButtons.length !== 0) {
    for (const addButton of Array.from(addRowButtons)) if (addButton.offsetWidth > 0 && addButton.offsetHeight > 0) {
      const formRow = addButton.closest(".crc-form-row") || document.body;
      if (formRow.querySelector(".tabular-delect-btn, .tabular-delete-btn")) continue;
      try {
        addButton.click();
        await new Promise(resolve => setTimeout(resolve, 800));
      } catch (error) {
        console.error("[Zoho-Ops] Failed to click the button:" /*zh*/, error);
      }
    }
  }
}
export async function uploadResume(resume, updateProgress, updateFilledProgress) {
  if (!resume) return;
  const getResumeInput = () => document.querySelector(RESUME_COMPONENT_SELECTOR)?.querySelector("input.fileuploadInput");
  const isInputUsable = input => !!(input?.isConnected && !input.disabled && !input.matches(":disabled"));
  if (!isInputUsable(getResumeInput())) throw new FillError("(ZohoRecruit) Resume input not available");
  const dataTransfer = await fetchPdfAsBlob(resume);
  if (!dataTransfer?.files?.length) throw new FillError("(ZohoRecruit) Resume download returned no files");
  if (!isInputUsable(getResumeInput())) throw new FillError("(ZohoRecruit) Resume input not available");
  const resumeComponent = document.querySelector(RESUME_COMPONENT_SELECTOR);
  const removeButtons = Array.from(resumeComponent?.querySelectorAll(FILE_REMOVE_BUTTON_SELECTOR) || []);
  if (removeButtons.length) {
    removeButtons.forEach((removeButton: HTMLButtonElement) => removeButton.click());
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  const resumeInput = getResumeInput();
  if (!isInputUsable(resumeInput)) throw new FillError("(ZohoRecruit) Resume input not available after removal");
  await uploadFiles(resumeInput, dataTransfer, updateProgress, updateFilledProgress, "Resume/CV");
}
export async function addEducationRow(rowIndex) {
  const educationSection = document.querySelector('.crc-form-row[aria-label="Educational Details"]');
  if (!educationSection) {
    console.error("[Zoho-Ops] Education history section container not found" /*zh*/);
    return;
  }
  if (typeof rowIndex === "number") {
    const existingRows = educationSection.querySelectorAll(".tabular-main-div");
    if (existingRows.length > rowIndex) return;
  }
  const addButton = educationSection.querySelector<HTMLButtonElement>("button.tabular-group-add");
  if (addButton) {
    addButton.click();
    await new Promise(resolve => setTimeout(resolve, 800));
  } else console.error("[Zoho-Ops] .tabular-group-add button not found in the education section" /*zh*/);
}
export async function fillZohoDropdownDirectly(rule, value) {
  const dropdown = rule.$input;
  const isDropdownEnabled = () => !!(dropdown?.isConnected && dropdown.getAttribute("aria-disabled") !== "true" && dropdown.getAttribute("lt-prop-disabled") !== "true" && !dropdown.hasAttribute("disabled"));
  if (!isDropdownEnabled() || typeof value !== "string" || !value.trim()) return false;
  await clearAllPopups();
  const targetValue = value.trim();
  const isMonthField = /^(?:(?:start|end|from|to)\s+)?month$/i.test(rule.label.trim());
  const parseMonth = monthText => {
    const normalizedMonth = monthText.trim().toLowerCase();
    if (/^(?:0?[1-9]|1[0-2])$/.test(normalizedMonth)) return Number(normalizedMonth);
    const monthIndex = LOWERCASE_MONTH_NAMES.findIndex(monthName => normalizedMonth === monthName || normalizedMonth === monthName.slice(0, 3));
    return monthIndex < 0 ? undefined : monthIndex + 1;
  };
  const targetMonth = isMonthField ? parseMonth(targetValue) : undefined;
  if (isMonthField && targetMonth === undefined) return false;
  const matchesTarget = optionText => isMonthField ? parseMonth(optionText) === targetMonth : optionText.toLowerCase() === targetValue.toLowerCase();
  const isPhoneCountryField = /^(phone country code|country phone code)$/i.test(rule.label);
  const isPhoneCountrySelected = () => {
    const flagCode = dropdown.querySelector(".flag-drop-code");
    const flagText = flagCode?.textContent?.trim() || "";
    const flagLabel = flagCode?.getAttribute("aria-label") || "";
    if (/^\+\d+$/.test(targetValue)) return extractDialCode(flagText || flagLabel) === extractDialCode(targetValue);
    const countryText = flagLabel || flagText;
    return /[a-z]/i.test(countryText) && !!findZohoPhoneCountryOption([{
      textContent: countryText
    }], targetValue);
  };
  if (isPhoneCountryField && isPhoneCountrySelected()) {
    console.info("[ZohoRecruit][section-field] phone-country-readback", {
      matched: true,
      phase: "existing"
    });
    return true;
  }
  const dropBodyId = dropdown.querySelector(".lyteDummyEventContainer")?.getAttribute("aria-controls");
  const dropBody = document.querySelector(`lyte-drop-body[id="${dropBodyId}"]`);
  const dropItems = Array.from(dropBody?.querySelectorAll("lyte-drop-item") || []);
  const matchingItems = dropItems.filter(dropItem => matchesTarget(dropItem.textContent?.trim() || ""));
  const targetItem = isPhoneCountryField ? findZohoPhoneCountryOption(dropItems, targetValue) : isMonthField && matchingItems.length !== 1 ? undefined : matchingItems[0];
  const isItemSelectable = item => item.isConnected && !item.matches(":disabled") && !item.hasAttribute("disabled") && item.getAttribute("aria-disabled") !== "true" && !item.classList.contains("cruxDisabled") && !item.classList.contains("lyteDropdownDisabled") && !item.classList.contains("lyteDropItemDisabled");
  if (isDropdownEnabled() && targetItem && isItemSelectable(targetItem)) {
    targetItem.dispatchEvent(new MouseEvent("mousedown", {
      bubbles: true,
      cancelable: true
    }));
    targetItem.dispatchEvent(new MouseEvent("mouseup", {
      bubbles: true,
      cancelable: true
    }));
    targetItem.dispatchEvent(new MouseEvent("click", {
      bubbles: true,
      cancelable: true
    }));
    await new Promise(resolve => setTimeout(resolve, 200));
    if (isPhoneCountryField) {
      const isMatched = isPhoneCountrySelected();
      console.info("[ZohoRecruit][section-field] phone-country-readback", {
        matched: isMatched,
        phase: "after-selection"
      });
      return isMatched;
    }
    const selectedText = dropdown.querySelector("lyte-drop-button")?.textContent?.replace(/\s+/g, " ").trim() || "";
    return !!(isDropdownEnabled() && matchesTarget(selectedText));
  }
  console.info("[ZohoRecruit][section-field] dropdown-option-missing", {
    label: rule.label
  });
  return false;
}
export async function addExperienceRow(rowIndex) {
  const experienceSection = document.querySelector('.crc-form-row[aria-label="Experience Details"]');
  if (!experienceSection) return;
  if (typeof rowIndex === "number") {
    const existingRows = experienceSection.querySelectorAll(".tabular-main-div");
    if (existingRows.length > rowIndex) return;
  }
  const addButton = experienceSection.querySelector<HTMLButtonElement>("button.tabular-group-add");
  if (addButton) {
    addButton.click();
    await new Promise(resolve => setTimeout(resolve, 800));
  }
}
export async function submitApplication() {
  const submitButton = document.querySelector<HTMLButtonElement>('button[data-zcqa="saveCandidate"], #saveCandidate, .crm-button-save');
  if (submitButton) {
    if (submitButton.disabled || submitButton.classList.contains("lyteDisabled")) {
      console.warn("[ZohoRecruit] Button is currently disabled, skipping click" /*zh*/);
      return;
    }
    submitButton.click();
  } else console.error("[ZohoRecruit] Could not find a valid submit button" /*zh*/);
}
export async function fillPhoneField(rule, phoneNumber, country, addressCountry) {
  const phoneDigits = String(phoneNumber ?? "").replace(/\D/g, "");
  const countryName = country || "";
  const countryDropdown = rule.$countryCode || rule.$input?.closest("crux-phone-component")?.querySelector("lyte-dropdown");
  const dropdownTrigger = countryDropdown?.querySelector(".lyteDummyEventContainer");
  let dialCode = "";
  let selectedCountryText = "";
  if (countryDropdown && dropdownTrigger) {
    toggleDropdown(dropdownTrigger);
    await new Promise(resolve => setTimeout(resolve, 500));
    const countryOptions = getCountryDropItems(countryDropdown);
    const countryOption = countryName ? findZohoPhoneCountryOption(countryOptions, countryName, addressCountry) : findZohoPhoneCountryOption(countryOptions, "United States");
    if (countryOption) {
      selectedCountryText = countryOption.textContent || "";
      dialCode = extractDialCode(selectedCountryText);
      clickDropItem(countryOption);
      await waitForCountrySelection(countryDropdown, dropdownTrigger, selectedCountryText, dialCode);
    }
    await closeCountryDropdown(countryDropdown, dropdownTrigger);
  }
  const phoneInput = rule.$input;
  if (phoneInput) {
    const formattedPhone = formatZohoPhoneNumber(phoneNumber, dialCode);
    await setNativeValue(phoneInput, formattedPhone || phoneDigits);
    phoneInput.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    phoneInput.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    phoneInput.dispatchEvent(new Event("blur", {
      bubbles: true
    }));
  }
  await waitForZohoPhoneFieldSettled(rule);
}
function toggleDropdown(trigger) {
  trigger.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true
  }));
  trigger.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true
  }));
  trigger.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true
  }));
}
function clickDropItem(dropItem) {
  dropItem.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true
  }));
  dropItem.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true
  }));
  dropItem.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true
  }));
}
function getCountryDropItems(dropdown) {
  const dropBodyId = dropdown.querySelector(".lyteDummyEventContainer")?.getAttribute("aria-controls");
  if (dropBodyId) {
    const dropBody = document.getElementById(dropBodyId);
    const dropItems = Array.from(dropBody?.querySelectorAll("lyte-drop-item") || []).filter(item => item instanceof HTMLElement && !!item.textContent?.trim());
    if (dropItems.length > 0) return dropItems;
  }
  return Array.from(document.querySelectorAll("lyte-drop-item")).filter(fallbackItem => fallbackItem instanceof HTMLElement && !!fallbackItem.textContent?.trim());
}
async function waitForCountrySelection(dropdown, trigger, countryText, dialCode) {
  const normalizedCountry = normalizePhoneCountry(countryText);
  for (let attempt = 0; attempt < 12; attempt++) {
    const flagLabel = dropdown.querySelector(".flag-drop-code")?.getAttribute("aria-label") || "";
    const flagText = dropdown.querySelector(".flag-drop-code")?.textContent || "";
    const isExpanded = trigger?.getAttribute("aria-expanded") === "true";
    const normalizedFlag = normalizePhoneCountry(`${flagLabel} ${flagText}`);
    const dialCodeMatches = !dialCode || normalizedFlag.includes(dialCode.toLowerCase());
    const countryMatches = !normalizedCountry || normalizedFlag.includes(normalizedCountry);
    if (!isExpanded && dialCodeMatches && countryMatches) return;
    await new Promise(resolve => setTimeout(resolve, 150));
  }
}
async function closeCountryDropdown(dropdown, trigger) {
  trigger?.dispatchEvent(new KeyboardEvent("keydown", {
    key: "Escape",
    bubbles: true,
    cancelable: true
  }));
  trigger?.dispatchEvent(new KeyboardEvent("keyup", {
    key: "Escape",
    bubbles: true,
    cancelable: true
  }));
  trigger?.blur();
  if (trigger?.getAttribute("aria-expanded") === "true") toggleDropdown(trigger);
  dropdown?.blur?.();
  await new Promise(resolve => setTimeout(resolve, 120));
  await clearAllPopups();
  await new Promise(resolveAfterClear => setTimeout(resolveAfterClear, 120));
}
export async function waitForZohoPhoneFieldSettled(rule) {
  const phoneInput = rule?.$input;
  const countryDropdown = rule?.$countryCode || phoneInput?.closest("crux-phone-component")?.querySelector("lyte-dropdown");
  const dropdownTrigger = countryDropdown?.querySelector(".lyteDummyEventContainer");
  const initialDigits = String(phoneInput?.value ?? "").replace(/\D/g, "");
  for (let attempt = 0; attempt < 10; attempt++) {
    const dropBodyId = dropdownTrigger?.getAttribute("aria-controls") || "";
    const dropBody = dropBodyId ? document.getElementById(dropBodyId) : null;
    const isExpanded = dropdownTrigger?.getAttribute("aria-expanded") === "true";
    const isDropBodyVisible = !!(dropBody && dropBody.childElementCount > 0 && dropBody.getBoundingClientRect().height > 0);
    const currentDigits = String(phoneInput?.value ?? "").replace(/\D/g, "");
    if (!isExpanded && !isDropBodyVisible && currentDigits === initialDigits) return;
    await new Promise(resolve => setTimeout(resolve, 150));
  }
}
export function isZohoNativeTextValueValid(input) {
  return input.isConnected && input.getAttribute("aria-invalid") !== "true" && (input.maxLength < 0 || input.value.length <= input.maxLength) && input.validity.valid;
}
function isInputEditable(input) {
  return input.isConnected && !input.disabled && !input.readOnly && !input.matches(":disabled") && input.getAttribute("aria-disabled") !== "true";
}
function canAcceptValue(input, value) {
  if (!isInputEditable(input) || !value.trim() || input.maxLength >= 0 && value.length > input.maxLength) return false;
  const probeInput = input.cloneNode(false);
  probeInput.value = value;
  return probeInput.validity.valid;
}
export async function fillAutocompleteField(rule, value) {
  const input = rule.$input;
  const textValue = String(value ?? "");
  if (!input || !canAcceptValue(input, textValue)) return false;
  await clearAllPopups();
  const isAutocomplete = input.closest("lyte-autocomplete") || rule.label.toLowerCase().includes("city") || rule.label.toLowerCase().includes("state") || rule.label.toLowerCase().includes("zip");
  if (!isAutocomplete) {
    await setNativeValue(input, textValue);
    input.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    input.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    input.dispatchEvent(new Event("blur", {
      bubbles: true
    }));
    await new Promise(resolve => setTimeout(resolve, 100));
    return isInputEditable(input) && isZohoNativeTextValueValid(input) && input.value === textValue;
  }
  {
    const isSelected = await selectZohoAutocompleteOption(rule, textValue);
    if (!isSelected) throw new FillError(`No matching autocomplete option for label: ${rule.label}`);
  }
  return isInputEditable(input) && isZohoNativeTextValueValid(input) && !!input.value.trim();
}
export function formatZohoDateValue(dateValue) {
  const parsedDate = dayjs(dateValue);
  if (!parsedDate.isValid()) return null;
  const isoMatch = dateValue.match(/^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/);
  const usMatch = dateValue.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  const dateParts = isoMatch ? [Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3])] : usMatch ? [Number(usMatch[3]), Number(usMatch[1]), Number(usMatch[2])] : null;
  return dateParts && (parsedDate.year() !== dateParts[0] || parsedDate.month() + 1 !== dateParts[1] || parsedDate.date() !== dateParts[2]) ? null : parsedDate.format("MM/DD/YYYY");
}
export async function fillZohoDateField(rule, value) {
  const input = rule?.$input;
  if (!input || typeof value !== "string" || !value.trim()) return false;
  const formattedDate = formatZohoDateValue(value.trim());
  return !!(formattedDate && canAcceptValue(input, formattedDate)) && (input.focus(), !!canAcceptValue(input, formattedDate) && (await setNativeValue(input, formattedDate), input.dispatchEvent(new Event("input", {
    bubbles: true
  })), input.dispatchEvent(new Event("change", {
    bubbles: true
  })), input.dispatchEvent(new Event("blur", {
    bubbles: true
  })), await new Promise(resolve => setTimeout(resolve, 100)), isInputEditable(input) && isZohoNativeTextValueValid(input) && input.value === formattedDate));
}
export async function selectZohoAutocompleteOption(rule, value, qualifiers = [], options: Record<string, any> = {}) {
  const input = rule?.$input;
  if (!input || !canAcceptValue(input, String(value ?? ""))) return false;
  input.focus();
  input.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true
  }));
  input.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true
  }));
  input.dispatchEvent(new MouseEvent("click", {
    bubbles: true
  }));
  await setNativeValue(input, value);
  input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  await new Promise(resolve => setTimeout(resolve, 250));
  const optionItems = await waitForAutocompleteOptions(input, options.exactOnly);
  const targetOption = options.exactOnly ? findExactZohoRecruitCityOption(optionItems, value) : findUniqueZohoAutocompleteOptionItem(optionItems, value, qualifiers);
  if (!targetOption) {
    await clearZohoAutocompleteForInput(input);
    return false;
  }
  const optionId = targetOption.getAttribute("data-value") || "";
  targetOption.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true
  }));
  targetOption.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true
  }));
  targetOption.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true
  }));
  await new Promise(resolveAfterSelect => setTimeout(resolveAfterSelect, 250));
  await dismissAutocomplete(input);
  const isCommitted = isInputEditable(input) && isZohoNativeTextValueValid(input) && !!input.value.trim() && (!options.exactOnly || isCityValueCommitted(input, value, optionId));
  return isCommitted;
}
async function setNativeValue(input, value) {
  const elementPrototype = input instanceof HTMLTextAreaElement ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
  const valueSetter = Object.getOwnPropertyDescriptor(elementPrototype, "value")?.set;
  if (valueSetter) valueSetter.call(input, value);else input.value = value;
  try {
    const valueTracker = input?._valueTracker;
    if (valueTracker?.setValue) valueTracker.setValue("");
  } catch (error) {
    console.warn("[ZohoAutocomplete] value tracker sync skipped", error);
  }
}
async function waitForAutocompleteOptions(input, exactOnly = false) {
  const autocomplete = input.closest("lyte-autocomplete");
  const dropdown = autocomplete?.querySelector("lyte-dropdown") || input.closest("lyte-dropdown");
  const dropBodyId = dropdown?.querySelector(".lyteDummyEventContainer")?.getAttribute("aria-controls") || "";
  for (let attempt = 0; attempt < 8; attempt++) {
    let items = [];
    if (dropBodyId) {
      const dropBody = document.getElementById(dropBodyId);
      items = Array.from(dropBody?.querySelectorAll("lyte-drop-item") || []).filter(item => item instanceof HTMLElement && !!item.textContent?.trim());
    }
    if (items.length === 0 && autocomplete && !exactOnly) items = Array.from(autocomplete.querySelectorAll("lyte-drop-item")).filter(localItem => localItem instanceof HTMLElement && !!localItem.textContent?.trim());
    if (items.length > 0) return items;
    await new Promise(resolve => setTimeout(resolve, 120));
  }
  return [];
}
function normalizeText(text) {
  return String(text ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
}
function getOptionLabel(option) {
  return option.querySelector(".cxLookupDropboxLabel")?.textContent?.trim() || option.textContent?.trim() || "";
}
function getLocationAliases(value) {
  const aliasMap = {
    il: ["illinois"],
    mi: ["michigan"],
    ny: ["new york"],
    on: ["ontario"],
    qc: ["quebec"],
    us: ["united states"],
    usa: ["united states"],
    "united states of america": ["united states"]
  };
  const normalizedValue = normalizeText(value);
  return [normalizedValue, ...(aliasMap[normalizedValue] || [])];
}
function splitLocationParts(text) {
  return String(text ?? "").split(/[,-]/).map(part => normalizeText(part)).filter(Boolean);
}
function hasLocationPart(optionLabel, term) {
  const parts = splitLocationParts(optionLabel);
  return getLocationAliases(term).some(alias => parts.includes(alias));
}
export function findUniqueZohoAutocompleteOptionItem(items, value, qualifiers = []) {
  const normalizedValue = normalizeText(value);
  if (!normalizedValue) return null;
  const normalizedQualifiers = qualifiers.map(qualifier => normalizeText(qualifier)).filter(Boolean);
  const candidates = items.filter(item => {
    const optionLabel = getOptionLabel(item);
    const normalizedLabel = normalizeText(optionLabel);
    return normalizedLabel === normalizedValue || !!hasLocationPart(optionLabel, normalizedValue) && normalizedQualifiers.every(normalizedQualifier => hasLocationPart(optionLabel, normalizedQualifier));
  });
  return candidates.length === 1 ? candidates[0] : null;
}
function isCityValueCommitted(input, expectedValue, expectedOptionId) {
  if (!input.isConnected) return false;
  const textComponent = input.closest("crux-text-component");
  const dropdown = input.closest("lyte-dropdown");
  return isZohoRecruitCityValueCommitted({
    inputValue: input.value,
    expectedValue,
    expectedOptionId,
    selectedOptionId: dropdown?.getAttribute("lt-prop-selected") || "",
    componentSelectedValue: textComponent?.getAttribute("selected-value") || ""
  });
}
export async function clearZohoAutocompleteForInput(input) {
  await setNativeValue(input, "");
  input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  await dismissAutocomplete(input);
}
async function dismissAutocomplete(input) {
  input.dispatchEvent(new KeyboardEvent("keydown", {
    key: "Escape",
    bubbles: true,
    cancelable: true
  }));
  input.dispatchEvent(new KeyboardEvent("keyup", {
    key: "Escape",
    bubbles: true,
    cancelable: true
  }));
  input.blur();
  await new Promise(resolve => setTimeout(resolve, 120));
  await clearAllPopups();
  await new Promise(resolveAfterClear => setTimeout(resolveAfterClear, 120));
}
function getCheckboxLabel(checkbox) {
  const lyteCheckbox = checkbox.closest("lyte-checkbox");
  const checkboxInputs = lyteCheckbox?.querySelectorAll('input[type="checkbox"]');
  if (checkboxInputs && (checkboxInputs.length !== 1 || checkboxInputs[0] !== checkbox)) return "";
  const labels = Array.from(checkbox.labels || []);
  if (labels.length > 1) return "";
  const labelElement = labels[0] || checkbox.closest("label");
  const labelClone = labelElement?.cloneNode(true);
  labelClone?.querySelectorAll("input").forEach(nestedInput => nestedInput.remove());
  return lyteCheckbox?.getAttribute("lt-prop-label")?.trim() || checkbox.getAttribute("data-label")?.trim() || labelClone?.textContent?.trim() || "";
}
function isAgreementCheckbox(checkbox) {
  const checkboxLabel = checkbox.closest("label.lyteCheckbox.lyteDefault");
  if (!checkboxLabel || checkbox.closest(".tabular-main-div, .crc-form-tabularrow")) return false;
  const checkboxInputs = checkboxLabel.querySelectorAll('input[type="checkbox"]');
  return checkboxInputs.length === 1 && checkboxInputs[0] === checkbox && /^(?:(?:by\s+(?:checking|selecting|ticking)\s+(?:this|the)\s+(?:box|checkbox)[,.]?\s*)|(?:yes[,.:]?\s+))?(?:i|we)\s+(?:hereby\s+)?(?:(?:agree|accept|consent|acknowledge|certify|authorize)\b|(?:have\s+)?(?:read|reviewed)\b.{0,160}\b(?:agree|accept|consent|acknowledge)\b)/i.test(getCheckboxLabel(checkbox).replace(/^\s*\*\s*/, ""));
}
function isCheckboxInteractive(checkbox) {
  return checkbox.isConnected && !checkbox.matches(":disabled") && !checkbox.closest('[hidden], [aria-hidden="true"], [aria-disabled="true"]');
}
function resolveCheckboxSelection(checkboxes, answer) {
  const answerValues = Array.isArray(answer) ? answer : [answer];
  if (!answerValues.length || answerValues.some(answerValue => !["string", "boolean", "number"].includes(typeof answerValue) || !String(answerValue).trim())) return null;
  const selectedCheckboxes = new Set();
  for (const answerItem of answerValues) {
    const normalizedAnswer = normalizeChoiceText(String(answerItem));
    const matchedCheckbox = checkboxes.length === 1 && isAgreementCheckbox(checkboxes[0]) && ["true", "yes", "1"].includes(normalizedAnswer) ? checkboxes[0] : findExactChoice(checkboxes, String(answerItem), getCheckboxLabel);
    if (!matchedCheckbox) return null;
    selectedCheckboxes.add(matchedCheckbox);
  }
  return selectedCheckboxes;
}
export async function fillAgreementCheckbox(rules = [], answers = {}, onFilled) {
  const agreementCheckboxes = Array.from(document.querySelectorAll('label.lyteCheckbox.lyteDefault input[type="checkbox"]')).filter(isAgreementCheckbox);
  let allSucceeded = true;
  const reportedLabels = new Set();
  for (const checkbox of agreementCheckboxes) {
    const matchingRules = rules.filter(candidateRule => candidateRule.$checkboxs?.includes(checkbox));
    if (matchingRules.length > 1) {
      allSucceeded = false;
      continue;
    }
    const rule = matchingRules[0];
    const label = rule?.label || getCheckboxLabel(checkbox);
    const hasAnswer = Object.prototype.hasOwnProperty.call(answers, label) || Object.keys(answers).some(answerKey => isMatchedFromAnswer(label, answerKey));
    let selection = null;
    if (hasAnswer) try {
      selection = resolveCheckboxSelection(rule?.$checkboxs || [checkbox], findValueInRecord(label, answers));
      if (!selection?.has(checkbox)) {
        allSucceeded = false;
        continue;
      }
    } catch {
      allSucceeded = false;
      continue;
    }
    if (!(await fillMultiCheckbox({
      $checkboxs: [checkbox]
    }, [getCheckboxLabel(checkbox)]))) {
      allSucceeded = false;
      continue;
    }
    const ruleCheckboxes = rule?.$checkboxs || [];
    if (rule && !reportedLabels.has(rule.label) && ruleCheckboxes.length > 0 && (!hasAnswer || selection?.size === ruleCheckboxes.length) && ruleCheckboxes.every(ruleCheckbox => isAgreementCheckbox(ruleCheckbox) && isCheckboxInteractive(ruleCheckbox) && ruleCheckbox.checked && ruleCheckbox.validity.valid)) {
      onFilled?.(rule.label);
      reportedLabels.add(rule.label);
    }
  }
  return allSucceeded;
}
export async function fillMultiCheckbox(rule, answer) {
  const checkboxes = Array.from(rule.$checkboxs || []);
  if (!checkboxes.length || new Set(checkboxes).size !== checkboxes.length || checkboxes.some(checkbox => checkbox.type !== "checkbox" || !isCheckboxInteractive(checkbox))) return false;
  const targetCheckboxes = resolveCheckboxSelection(checkboxes, answer);
  if (!targetCheckboxes) return false;
  for (const checkedBox of checkboxes) if (checkedBox.checked && isAgreementCheckbox(checkedBox)) targetCheckboxes.add(checkedBox);
  const orderedCheckboxes = [...targetCheckboxes, ...checkboxes.filter(remainingCheckbox => !targetCheckboxes.has(remainingCheckbox))];
  for (const orderedCheckbox of orderedCheckboxes) if (!isCheckboxInteractive(orderedCheckbox) || orderedCheckbox.checked !== targetCheckboxes.has(orderedCheckbox) && (orderedCheckbox.click(), await new Promise(resolve => setTimeout(resolve, 100)), !isCheckboxInteractive(orderedCheckbox) || orderedCheckbox.checked !== targetCheckboxes.has(orderedCheckbox))) return false;
  return checkboxes.every(finalCheckbox => isCheckboxInteractive(finalCheckbox) && finalCheckbox.checked === targetCheckboxes.has(finalCheckbox) && (!finalCheckbox.checked || finalCheckbox.validity.valid));
}
export async function fillZohoSkillSetField(rule, skills) {
  const skillInput = rule?.$input;
  if (!skillInput || !Array.isArray(skills) || skills.length === 0) return false;
  const seenSkills = new Set();
  const uniqueSkills = skills.filter(skill => {
    if (typeof skill !== "string" || !skill.trim()) return false;
    const normalizedSkill = normalizeText(skill);
    return !seenSkills.has(normalizedSkill) && (seenSkills.add(normalizedSkill), true);
  }).map(uniqueSkill => uniqueSkill.trim());
  if (!uniqueSkills.length || !isInputEditable(skillInput)) return false;
  let addedCount = 0;
  for (const skillName of uniqueSkills) {
    if (!isInputEditable(skillInput)) return false;
    if (isSkillSelected(skillInput, skillName)) continue;
    if (addedCount >= 20) break;
    addedCount++;
    await setNativeValue(skillInput, skillName);
    skillInput.focus();
    skillInput.dispatchEvent(new MouseEvent("mousedown", {
      bubbles: true
    }));
    skillInput.dispatchEvent(new MouseEvent("mouseup", {
      bubbles: true
    }));
    skillInput.dispatchEvent(new MouseEvent("click", {
      bubbles: true
    }));
    skillInput.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    const skillOption = await waitForSkillOption(skillInput, skillName);
    if (!skillOption) {
      skillInput.dispatchEvent(new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        cancelable: true
      }));
      continue;
    }
    skillOption.dispatchEvent(new MouseEvent("mousedown", {
      bubbles: true,
      cancelable: true
    }));
    skillOption.dispatchEvent(new MouseEvent("mouseup", {
      bubbles: true,
      cancelable: true
    }));
    skillOption.dispatchEvent(new MouseEvent("click", {
      bubbles: true,
      cancelable: true
    }));
    await cancellableDelay(250);
  }
  return !!isInputEditable(skillInput) && (await setNativeValue(skillInput, ""), skillInput.dispatchEvent(new Event("input", {
    bubbles: true
  })), await clearAllPopups(), isInputEditable(skillInput) && uniqueSkills.every(expectedSkill => isSkillSelected(skillInput, expectedSkill)));
}
async function waitForSkillOption(input, skillName) {
  const normalizedSkill = normalizeText(skillName);
  for (let attempt = 0; attempt < 10; attempt++) {
    const visibleOptions = Array.from(document.querySelectorAll('li[aria-label^="Ajouter une compétence"], li[aria-label^="Add skill"], li[role="button"]')).filter(option => {
      const rect = option.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    });
    const matchingOption = visibleOptions.find(candidateOption => {
      const optionLabel = getSkillOptionLabel(candidateOption);
      return normalizeText(optionLabel) === normalizedSkill;
    });
    if (matchingOption) return matchingOption;
    await cancellableDelay(150);
  }
  return null;
}
function getSkillOptionLabel(option) {
  const ariaLabel = option.getAttribute("aria-label") || "";
  return ariaLabel.replace(/^Ajouter une comp\u00e9tence\s*[:\uff1a]\s*/i, "") // \uff1a = full-width :
  .replace(/^Add skill\s*[:\uff1a]\s*/i,
  // \uff1a = full-width :
  "").trim() || option.textContent?.trim() || "";
}
function isSkillSelected(input, skillName) {
  const skillsContainer = input.closest("skills-tag, rec-skills-component") || document;
  const normalizedSkill = normalizeText(skillName);
  return Array.from(skillsContainer.querySelectorAll(".skl-selected-skill-li")).some(skillItem => {
    const skillLabel = skillItem.querySelector("span")?.getAttribute("aria-label") || skillItem.querySelector("span")?.getAttribute("lt-prop-title") || skillItem.textContent || "";
    return normalizeText(skillLabel) === normalizedSkill;
  });
}
function getCoverLetterUploadElements() {
  const container = document.querySelector('rec-file-upload-component[cx-prop-zcqa="manual_COVERLETTER"]') ?? document.querySelector('rec-file-upload-component[cx-prop-zcqa="manual_OTHERS"]');
  if (!container) return {
    container: null,
    input: null,
    uploadedFile: null,
    deleteButton: null
  };
  const fileInput = container.querySelector("input.fileuploadInput");
  const uploadedFile = container.querySelector(".lyteFileUpdListFile");
  const deleteButton = container.querySelector(FILE_REMOVE_BUTTON_SELECTOR);
  return {
    container,
    input: fileInput,
    uploadedFile,
    deleteButton
  };
}
export async function checkCoverLetter() {
  for (let attempt = 0; attempt < WAIT_FOR_DOM_STABLE_MAX_ATTEMPTS; attempt++) {
    const {
      container,
      input: fileInput
    } = getCoverLetterUploadElements();
    if (container && fileInput) {
      postCoverLetterStatus("required");
      return;
    }
    await new Promise(resolve => setTimeout(resolve, INTERVAL_MS));
  }
  postCoverLetterStatus("");
}
export async function uploadCoverLetter(coverLetter, updateProgress, updateFilledProgress) {
  const {
    container,
    input: fileInput,
    uploadedFile,
    deleteButton
  } = getCoverLetterUploadElements();
  if (fileInput) {
    if (uploadedFile && deleteButton) {
      const removeButtons = Array.from(container?.querySelectorAll?.(FILE_REMOVE_BUTTON_SELECTOR) ?? [deleteButton]);
      removeButtons.forEach((removeButton: HTMLButtonElement) => removeButton.click());
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    await uploadFiles(fileInput, await fetchCoverLetterPdfAsBlob(coverLetter), updateProgress, updateFilledProgress, "Cover Letter");
  }
}

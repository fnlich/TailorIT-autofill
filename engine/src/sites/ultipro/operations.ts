// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
import { isExactChoiceMatch } from "../../fill/methods/choice-match";
import { resolveAutofillCountry } from "../../fill/shared/autofill-country";
import { fetchPdfAsBlob } from "../../fill/methods/answer";
import { fillChoicesNow, fillsWhen } from "../../fill/methods/fill-when";
import { isSameSkill } from "../../fill/methods/same-skill";
import { uploadFiles } from "../../fill/methods/dom";
import { waitForCondition } from "../../fill/methods/observer";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNode, getOrderedNodes } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { formatFieldLabelForDisplay } from "../../utils/field-label";
import { isElementHidden } from "./rules";
import getTargetOrTimeout from "../../utils/get-target-or-timeout";
import { MONTH_NAME_TO_NUMBER } from "../../constants/sites/shared";
import { CONTACT_PREFILL_FIELDS, RESUME_PARSING_TIMEOUT_MS, RESUME_PARSER_START_TIMEOUT_MS, RESUME_PARSER_NO_CHANGE_TIMEOUT_MS, RESUME_PARSER_STABLE_MS, RESUME_PARSER_POLL_INTERVAL_MS, CONTACT_EDITOR_TIMEOUT_MS, COUNTRY_CONTROL_TIMEOUT_MS, DEPENDENT_FIELDS_CHANGE_TIMEOUT_MS, DEPENDENT_FIELDS_SETTLE_MS, CONTROL_POLL_INTERVAL_MS, STATE_OPTIONS_TIMEOUT_MS, TYPEAHEAD_CANDIDATES_TIMEOUT_MS, SAVED_EXPERIENCE_ROWS_SELECTOR, RESUME_UPLOAD_INPUT_SELECTOR, ROW_SELECTOR, FILL_CERTIFICATIONS_SECTION_SELECTOR, FILL_CERTIFICATIONS_SECTION_NAME, FILL_CERTIFICATIONS_COLUMN_X_PATH, FILL_LICENSES_SECTION_SELECTOR, FILL_LICENSES_SECTION_NAME, FILL_LICENSES_COLUMN_X_PATH } from "../../constants/sites/ultipro";
function normalizeTypeaheadText(text) {
  return text.trim().replace(/\s+/g, " ").toLocaleLowerCase();
}
function getTypeaheadSearchText(value) {
  const trimmedValue = value.trim();
  return trimmedValue.length > 1 ? trimmedValue.slice(0, -1) : trimmedValue;
}
function getVisibleTypeaheadCandidates(input) {
  const listbox = input.closest(".twitter-typeahead")?.querySelector("[role='listbox']");
  return listbox ? Array.from(listbox.querySelectorAll(".tt-suggestion, [role='option']")).filter(candidate => {
    const rect = candidate.getBoundingClientRect?.();
    return !rect || rect.width > 0 && rect.height > 0;
  }) : [];
}
export async function fillUltiproTypeaheadField(input, value) {
  if (!input || !value.trim() || !isControlInteractable(input) || (input.focus(), input.click(), !isControlInteractable(input))) return false;
  const searchText = getTypeaheadSearchText(value);
  const inputPrototype = Object.getPrototypeOf(input);
  const valueSetter = Object.getOwnPropertyDescriptor(inputPrototype, "value")?.set;
  valueSetter?.call(input, searchText);
  input.value = searchText;
  const eventInit = {
    bubbles: true,
    cancelable: true
  };
  input.dispatchEvent(new KeyboardEvent("keydown", eventInit));
  input.dispatchEvent(new KeyboardEvent("keyup", eventInit));
  input.dispatchEvent(new Event("input", eventInit));
  const hasCandidates = await waitForCondition(() => getVisibleTypeaheadCandidates(input).length > 0, {
    timeout: TYPEAHEAD_CANDIDATES_TIMEOUT_MS,
    observeTarget: input.closest(".twitter-typeahead") ?? undefined
  });
  if (!hasCandidates) {
    console.warn("[Ultipro][DegreeTypeahead] no visible candidates after input");
    return false;
  }
  const normalizedValue = normalizeTypeaheadText(value);
  const exactCandidates = getVisibleTypeaheadCandidates(input).filter(candidate => normalizeTypeaheadText(candidate.textContent || "") === normalizedValue);
  if (exactCandidates.length !== 1) {
    console.warn("[Ultipro][DegreeTypeahead] exact candidate was not unique", {
      matchCount: exactCandidates.length
    });
    return false;
  }
  if (!isControlInteractable(input)) return false;
  exactCandidates[0].click();
  await delay(50);
  const committed = isControlInteractable(input) && normalizeTypeaheadText(input.value) === normalizedValue;
  console.info("[Ultipro][DegreeTypeahead] selection result", {
    committed
  });
  return committed;
}
function isControlInteractable(control) {
  return control.isConnected !== false && !control.disabled && !("readOnly" in control && control.readOnly) && !control.matches?.(":disabled");
}
export async function fillInputTextField(element, value) {
  if (!element || !value) return false;
  if (element.tagName === "UKG-DATE-INPUT-TEXT") return await fillUkgDateInput(element, value);
  const input = element;
  if (!isControlInteractable(input) || (input.focus(), input.click(), await delay(50), !isControlInteractable(input))) return false;
  const inputPrototype = Object.getPrototypeOf(input);
  const valueSetter = Object.getOwnPropertyDescriptor(inputPrototype, "value")?.set;
  valueSetter?.call(input, value);
  input.value = value;
  const eventInit = {
    bubbles: true,
    cancelable: true
  };
  input.dispatchEvent(new KeyboardEvent("keydown", eventInit));
  input.dispatchEvent(new KeyboardEvent("keyup", eventInit));
  input.dispatchEvent(new Event("input", eventInit));
  input.dispatchEvent(new Event("change", eventInit));
  input.dispatchEvent(new Event("blur", eventInit));
  await delay(50);
  return isControlInteractable(input) && input.value.trim() === value.trim() && (typeof input.checkValidity !== "function" || input.checkValidity()) && input.getAttribute("aria-invalid") !== "true";
}
export async function fillDateField(element, value) {
  return !!element && !!value && (await fillUkgDateInput(element, value));
}
async function fillUkgDateInput(dateInput, value) {
  const normalizedDate = normalizeDateToMonthDayYear(value);
  if (!normalizedDate) {
    console.warn("Invalid date format:", value);
    return false;
  }
  const [month, day, year] = normalizedDate.split("/");
  const isoDate = `${year}-${month}-${day}`;
  const findSubInput = ariaLabel => dateInput.querySelector(`input[aria-label="${ariaLabel}"]`) || dateInput.shadowRoot?.querySelector(`input[aria-label="${ariaLabel}"]`);
  const monthInput = findSubInput("Month");
  const dayInput = findSubInput("Day");
  const yearInput = findSubInput("Year");
  const subInputEntries = [[monthInput, month], [dayInput, day], [yearInput, year]];
  for (const [subInput, subValue] of subInputEntries) {
    if (!subInput) continue;
    if (!isControlInteractable(subInput)) return false;
    const probeInput = subInput.cloneNode(false);
    probeInput.value = subValue;
    if (probeInput.value !== subValue || !probeInput.checkValidity()) return false;
  }
  const datepickerHost = dateInput.closest('[data-automation="ukg-datepicker-input"]') || dateInput.closest("ukg-input");
  return (datepickerHost && (datepickerHost.value = isoDate, datepickerHost.setAttribute("value", isoDate)), dateInput.value = isoDate, dateInput.setAttribute("value", isoDate), await delay(100), monthInput && dayInput && yearInput) ? (await typeIntoDateSubInput(monthInput, month), await delay(100), await typeIntoDateSubInput(dayInput, day), await delay(100), await typeIntoDateSubInput(yearInput, year), await delay(100), subInputEntries.every(([entryInput]) => !!entryInput && isControlInteractable(entryInput) && entryInput.checkValidity() && entryInput.getAttribute("aria-invalid") !== "true") && monthInput.value === month && dayInput.value === day && yearInput.value === year) : (console.warn("ukg-date-input-text: sub-inputs not found, value set via component property only"), true);
}
async function typeIntoDateSubInput(input, value) {
  if (!isControlInteractable(input) || (input.focus(), input.click(), await delay(50), !isControlInteractable(input))) return;
  const nativeValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
  if (nativeValueSetter) nativeValueSetter.call(input, "");else input.value = "";
  input.dispatchEvent(new Event("input", {
    bubbles: true,
    composed: true
  }));
  await delay(30);
  if (nativeValueSetter) nativeValueSetter.call(input, value);else input.value = value;
  input.dispatchEvent(new KeyboardEvent("keydown", {
    bubbles: true,
    composed: true
  }));
  input.dispatchEvent(new Event("input", {
    bubbles: true,
    composed: true
  }));
  input.dispatchEvent(new KeyboardEvent("keyup", {
    bubbles: true,
    composed: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true,
    composed: true
  }));
  input.dispatchEvent(new FocusEvent("blur", {
    bubbles: true,
    composed: true
  }));
  await delay(80);
}
function normalizeDateToMonthDayYear(value) {
  if (!value) return null;
  const trimmedValue = value.trim();
  const isoMatch = trimmedValue.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    const [, isoYear, isoMonth, isoDay] = isoMatch;
    return `${isoMonth}/${isoDay}/${isoYear}`;
  }
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(trimmedValue)) return trimmedValue;
  const monthYearMatch = trimmedValue.match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (monthYearMatch) {
    const [, monthName, yearText] = monthYearMatch;
    const monthNumber = MONTH_NAME_TO_NUMBER[monthName.toLowerCase()];
    if (monthNumber) return `${monthNumber}/01/${yearText}`;
  }
  return null;
}
export async function fillSelectField(select, value) {
  return !!select && !!value && (!!(await selectExactOption(select, value)) || (await delay(600), !!(await selectExactOption(select, value)) || (await delay(600), await selectExactOption(select, value))));
}
async function selectExactOption(select, value) {
  if (!select || !value || !isControlInteractable(select)) return false;
  const selectOption = async option => {
    const optionIndex = Array.from(select.options).indexOf(option);
    select.selectedIndex = optionIndex;
    const selectedIndexSetter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "selectedIndex")?.set;
    selectedIndexSetter?.call(select, optionIndex);
    select.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    select.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(100);
    return isControlInteractable(select) && option.isConnected !== false && select.options[select.selectedIndex] === option && (typeof select.checkValidity !== "function" || select.checkValidity());
  };
  const findAndSelectExactOption = async () => {
    const normalizedValue = value.trim().toLowerCase();
    const allOptions = Array.from(select.options);
    const selectableOptions = allOptions.filter(candidateOption => !candidateOption.disabled && !candidateOption.closest?.("optgroup[disabled]") && candidateOption.text.trim() !== "" && !/^choose|please select/i.test(candidateOption.text.trim()));
    const matchingOptions = selectableOptions.filter(selectableOption => {
      const optionText = selectableOption.text?.trim().toLowerCase();
      const optionTitle = selectableOption.title?.trim().toLowerCase();
      const optionValue = selectableOption.value?.trim().toLowerCase();
      return optionText === normalizedValue || optionTitle === normalizedValue || optionValue === normalizedValue;
    });
    return matchingOptions.length === 1 && (await selectOption(matchingOptions[0]));
  };
  return await findAndSelectExactOption();
}
export async function fillUltiproStateProvinceField(stateSelect, value, {
  timeoutMs = STATE_OPTIONS_TIMEOUT_MS,
  intervalMs = CONTROL_POLL_INTERVAL_MS,
  settleMs = DEPENDENT_FIELDS_SETTLE_MS
} = {}) {
  if (!stateSelect || !value) return false;
  let matchingSelect = getVisibleStateSelects().find(select => hasMatchingStateOption(select, value));
  if (!matchingSelect) {
    console.info("[Ultipro][State / Province] waiting for Country-dependent live options", {
      initialOptionCount: stateSelect.options.length
    });
    const observeTarget = document.querySelector("#OpportunityApply") ?? document.documentElement;
    const optionsReady = await waitForCondition(() => !!(matchingSelect = getVisibleStateSelects().find(candidateSelect => hasMatchingStateOption(candidateSelect, value))), {
      timeout: timeoutMs,
      interval: intervalMs,
      observeTarget
    });
    if (!optionsReady || !matchingSelect) {
      console.warn("[Ultipro][State / Province] fill skipped; reason=dependent-options-not-ready", {
        timeoutMs
      });
      return false;
    }
  }
  await selectExactOption(matchingSelect, value);
  if (settleMs > 0) await delay(settleMs);
  const settledSelect = getVisibleStateSelects().find(liveSelect => hasMatchingStateOption(liveSelect, value));
  if (!settledSelect) {
    console.warn("[Ultipro][State / Province] fill skipped; reason=settled-control-not-ready");
    return false;
  }
  const shouldReattempt = !isMatchingOptionSelected(settledSelect, value);
  const fillSucceeded = !shouldReattempt || (await selectExactOption(settledSelect, value));
  const committed = fillSucceeded && isMatchingOptionSelected(settledSelect, value);
  console.info("[Ultipro][State / Province] live fill result", {
    replacedControl: settledSelect !== stateSelect,
    reattempted: shouldReattempt,
    committed
  });
  return committed;
}
function getVisibleStateSelects() {
  return Array.from(document.querySelectorAll("select#State")).filter(isElementVisible);
}
function hasMatchingStateOption(select, value) {
  return Array.from(select.options).some(option => isOptionMatchingValue(option, value));
}
function isMatchingOptionSelected(select, value) {
  return isOptionMatchingValue(select.options[select.selectedIndex], value);
}
function isOptionMatchingValue(option, value) {
  const normalizedValue = value.trim().toLowerCase();
  if (!option || !normalizedValue || option.disabled || !option.text.trim() || /^choose|please select/i.test(option.text.trim())) return false;
  const optionText = option.text.trim().toLowerCase();
  const optionTitle = option.title.trim().toLowerCase();
  const optionValue = option.value.trim().toLowerCase();
  return isExactChoiceMatch(optionText, normalizedValue) || isExactChoiceMatch(optionTitle, normalizedValue) || isExactChoiceMatch(optionValue, normalizedValue);
}
function getContactInformationPanel() {
  const panelTitle = Array.from(document.querySelectorAll('[data-automation="panel-title"]')).find(titleElement => titleElement.textContent?.trim() === "Contact Information");
  return panelTitle?.closest("single-edit-panel") ?? null;
}
export async function openUltiproContactInformationEditor() {
  const panel = getContactInformationPanel();
  if (!panel) {
    console.warn("[Ultipro][Contact Information] open failed; reason=panel-not-found");
    return false;
  }
  if (getVisibleCountrySelects().length === 1) return true;
  const editButton = panel.querySelector<HTMLButtonElement>('button[data-automation="primary-action-button"][aria-label="Edit Contact Information"]');
  if (!editButton || !isElementVisible(editButton) || editButton.disabled) {
    console.warn("[Ultipro][Contact Information] open failed; reason=edit-button-not-ready");
    return false;
  }
  editButton.click();
  const opened = await waitForCondition(() => getVisibleCountrySelects().length === 1, {
    timeout: CONTACT_EDITOR_TIMEOUT_MS,
    interval: CONTROL_POLL_INTERVAL_MS,
    observeTarget: panel
  });
  console.info(`[Ultipro][Contact Information] open result; opened=${opened}`);
  return opened;
}
export async function cancelUltiproContactInformationEditor() {
  const panel = getContactInformationPanel();
  if (!panel) return false;
  if (getVisibleCountrySelects().length === 0) return true;
  const cancelButton = panel.querySelector<HTMLButtonElement>('button[data-automation="cancel-button"]');
  if (!cancelButton || !isElementVisible(cancelButton)) {
    console.warn("[Ultipro][Contact Information] cancel failed; reason=cancel-button-not-ready");
    return false;
  }
  cancelButton.click();
  const cancelled = await waitForCondition(() => getVisibleCountrySelects().length === 0, {
    timeout: CONTACT_EDITOR_TIMEOUT_MS,
    interval: CONTROL_POLL_INTERVAL_MS,
    observeTarget: panel
  });
  console.info(`[Ultipro][Contact Information] cancel result; cancelled=${cancelled}`);
  return cancelled;
}
export async function prefillUltiproCountry(country) {
  const resolvedCountry = resolveAutofillCountry(country);
  let countrySelects = getVisibleCountrySelects();
  if (countrySelects.length !== 1) {
    console.info(`[Ultipro][Country] waiting for visible control; candidateCount=${countrySelects.length}`);
    await waitForCondition(() => getVisibleCountrySelects().length === 1, {
      timeout: COUNTRY_CONTROL_TIMEOUT_MS,
      interval: CONTROL_POLL_INTERVAL_MS,
      observeTarget: document.documentElement
    });
    countrySelects = getVisibleCountrySelects();
  }
  if (countrySelects.length !== 1) {
    console.warn(`[Ultipro][Country] prefill skipped; reason=visible-country-control-count; candidateCount=${countrySelects.length}`);
    return false;
  }
  const countrySelect = countrySelects[0];
  const requestedCountry = resolvedCountry;
  const previousCountry = getControlDisplayValue(countrySelect);
  const isAlreadySelected = previousCountry.toLowerCase() === requestedCountry.toLowerCase();
  const dependentFieldsSignature = getCountryDependentFieldsSignature();
  const fillSucceeded = isAlreadySelected || (await fillSelectField(countrySelect, requestedCountry));
  const committedCountry = getControlDisplayValue(countrySelect);
  const committed = fillSucceeded && committedCountry.toLowerCase() === requestedCountry.toLowerCase();
  if (!committed) {
    console.warn("[Ultipro][Country] prefill failed", {
      requestedCountry,
      previousCountry,
      committedCountry
    });
    return false;
  }
  const dependentFieldsChanged = await waitForCountryDependentFieldsToSettle(dependentFieldsSignature, !isAlreadySelected);
  console.info("[Ultipro][Country] prefill committed", {
    requestedCountry,
    previousCountry,
    dependentFieldsChanged
  });
  return true;
}
function getVisibleCountrySelects() {
  return Array.from(document.querySelectorAll("select#Country")).filter(isElementVisible);
}
function getCountryDependentFieldsSignature() {
  const dependentElements = Array.from(document.querySelectorAll("#CountryQuestions input,#CountryQuestions select,#CountryQuestions textarea,#ApplicationQuestions input,#ApplicationQuestions select,#ApplicationQuestions textarea,#Questions input,#Questions select,#Questions textarea,select#State option"));
  return dependentElements.map(element => element instanceof HTMLOptionElement ? `option:${element.value}:${element.textContent?.trim() ?? ""}` : [element.tagName, element.id, element.getAttribute("name") ?? "", element.getAttribute("type") ?? "", element.getAttribute("data-automation") ?? ""].join(":")).join("|");
}
async function waitForCountryDependentFieldsToSettle(initialSignature, expectChange) {
  const observeTarget = document.querySelector("#OpportunityApply") ?? document.documentElement;
  let changed = getCountryDependentFieldsSignature() !== initialSignature;
  if (expectChange && !changed) changed = await waitForCondition(() => getCountryDependentFieldsSignature() !== initialSignature, {
    timeout: DEPENDENT_FIELDS_CHANGE_TIMEOUT_MS,
    interval: CONTROL_POLL_INTERVAL_MS,
    observeTarget
  });
  let lastSignature = getCountryDependentFieldsSignature();
  let lastChangeAt = Date.now();
  await waitForCondition(() => {
    const currentSignature = getCountryDependentFieldsSignature();
    return currentSignature !== lastSignature ? (changed = true, lastSignature = currentSignature, lastChangeAt = Date.now(), false) : Date.now() - lastChangeAt >= DEPENDENT_FIELDS_SETTLE_MS;
  }, {
    timeout: DEPENDENT_FIELDS_CHANGE_TIMEOUT_MS + DEPENDENT_FIELDS_SETTLE_MS,
    interval: CONTROL_POLL_INTERVAL_MS,
    observeTarget
  });
  return changed;
}
export async function fillVisibleContactFieldsFromHiddenPrefill() {
  const filledLabels = [];
  for (const contactField of CONTACT_PREFILL_FIELDS) {
    const controls = Array.from(document.querySelectorAll(`#${CSS.escape(contactField.id)}`));
    const visibleControl = controls.find(isElementVisible);
    if (!visibleControl || hasMeaningfulControlValue(visibleControl)) continue;
    const hiddenValue = controls.filter(control => control !== visibleControl && !isElementVisible(control)).map(getControlDisplayValue).find(candidateValue => isMeaningfulValue(candidateValue));
    if (!hiddenValue) continue;
    const filled = visibleControl instanceof HTMLSelectElement ? await fillSelectField(visibleControl, hiddenValue) : await fillInputTextField(visibleControl, hiddenValue);
    if (filled) filledLabels.push(contactField.label);
  }
  return filledLabels;
}
function isElementVisible(element) {
  const computedStyle = window.getComputedStyle(element);
  const rect = element.getBoundingClientRect();
  return computedStyle.display !== "none" && computedStyle.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
}
export function hasMeaningfulControlValue(control) {
  return isMeaningfulValue(getControlDisplayValue(control));
}
function getControlDisplayValue(control) {
  if (control instanceof HTMLSelectElement) {
    const select = control;
    return select.options[select.selectedIndex]?.textContent?.trim() || "";
  }
  return (control.value || "").trim();
}
function isMeaningfulValue(value) {
  return !!value && !/^choose|please select/i.test(value.trim());
}
function isTrackableFormField(field) {
  if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement) || field.disabled) return false;
  if (field instanceof HTMLInputElement) {
    const inputType = (field.type || "text").toLowerCase();
    return ["text", "email", "tel", "search", "url", "number", "date"].includes(inputType);
  }
  return true;
}
export function getUltiproSavedExperienceRowsSignature() {
  return Array.from(document.querySelectorAll(SAVED_EXPERIENCE_ROWS_SELECTOR)).map((row, index) => ["row", index, row.querySelector("strong")?.textContent?.trim() || Array.from(row.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select")).map(rowField => rowField.value?.trim() || "").filter(Boolean).join("|") || row.textContent?.trim() || ""].join(":")).join("\n");
}
function hasVisibleParsedExperienceItems() {
  return Array.from(document.querySelectorAll("#ResumeParsingUploader [data-automation='work-experience-item'], #ResumeParsingUploader [data-automation='education-panel']")).some(item => !isElementHidden(item));
}
export function getUltiproResumeParserStateSignature() {
  const fieldSignatures = Array.from(document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select")).filter(isTrackableFormField).map(field => ["field", field.tagName, field.id, field.getAttribute("name") || "", field.value || ""].join(":"));
  const savedRowsSignature = getUltiproSavedExperienceRowsSignature();
  return [...fieldSignatures, savedRowsSignature].filter(Boolean).join("\n");
}
function getResumeParsingIndicator() {
  const parsingBindings = Array.from(document.querySelectorAll("[data-bind]")).filter(element => {
    const dataBind = element.getAttribute("data-bind") || "";
    return dataBind.includes("isParsingResume") && dataBind.includes("visible");
  });
  return parsingBindings.find(binding => !!binding.querySelector("#EducationSection") || !!binding.querySelector("#WorkExperienceSection")) ?? null;
}
export function isUltiproResumeParsing() {
  const parsingIndicator = getResumeParsingIndicator();
  return !(!parsingIndicator || hasVisibleParsedExperienceItems()) && isElementHidden(parsingIndicator);
}
export async function waitForUltiproResumeParsingToFinish(options: Record<string, any> = {}) {
  let startReason;
  const timeoutMs = options.timeoutMs ?? RESUME_PARSING_TIMEOUT_MS;
  const parsingIndicator = getResumeParsingIndicator();
  const observeTarget = document.documentElement ?? parsingIndicator ?? undefined;
  const intervalMs = options.intervalMs ?? RESUME_PARSER_POLL_INTERVAL_MS;
  const hasInitialSignature = options.initialSignature !== undefined;
  if (!hasInitialSignature && !parsingIndicator) return true;
  if (hasInitialSignature) {
    const started = await waitForCondition(() => {
      const currentIndicator = getResumeParsingIndicator();
      return currentIndicator && isElementHidden(currentIndicator) ? (startReason = "parsing-state", true) : options.initialSavedRowsSignature !== undefined && getUltiproSavedExperienceRowsSignature() !== options.initialSavedRowsSignature && (startReason = "saved-rows", true);
    }, {
      timeout: options.startTimeoutMs ?? RESUME_PARSER_START_TIMEOUT_MS,
      interval: intervalMs,
      observeTarget
    });
    if (!started) {
      console.warn("[Ultipro] resume parser did not start before timeout; structured experience fill will be skipped", {
        hasParsingBinding: !!parsingIndicator
      });
      return false;
    }
    console.log("[Ultipro] resume parser cycle started", {
      reason: startReason,
      hasParsingBinding: !!parsingIndicator
    });
  }
  const isParsingFinished = () => {
    if (hasVisibleParsedExperienceItems()) return true;
    const latestIndicator = getResumeParsingIndicator();
    return !parsingIndicator || !!latestIndicator && !isElementHidden(latestIndicator);
  };
  const finished = !!isParsingFinished() || (await waitForCondition(isParsingFinished, {
    timeout: timeoutMs,
    interval: intervalMs,
    observeTarget
  }));
  if (!finished) {
    console.warn("[uploadResume] Timed out waiting for UKG isParsingResume() to clear");
    return false;
  }
  if (hasInitialSignature) {
    const settled = await waitForUltiproResumeParserFieldsToSettle(options.initialSignature, {
      stableMs: options.stableMs,
      intervalMs
    });
    if (!settled) return false;
    console.log("[Ultipro] resume parser cycle completed", {
      reason: startReason,
      hasParsingBinding: !!parsingIndicator
    });
  }
  return true;
}
export async function waitForUltiproResumeParserFieldsToSettle(initialSignature, options: Record<string, any> = {}) {
  const changeTimeoutMs = options.changeTimeoutMs ?? RESUME_PARSER_START_TIMEOUT_MS;
  const stableMs = options.stableMs ?? RESUME_PARSER_STABLE_MS;
  const intervalMs = options.intervalMs ?? RESUME_PARSER_POLL_INTERVAL_MS;
  const noChangeTimeoutMs = options.noChangeTimeoutMs ?? RESUME_PARSER_NO_CHANGE_TIMEOUT_MS;
  const startedAt = Date.now();
  let lastSignature = initialSignature;
  let lastChangeAt = Date.now();
  let hasChanged = false;
  while (Date.now() - startedAt < changeTimeoutMs) {
    const currentSignature = getUltiproResumeParserStateSignature();
    const isParsing = isUltiproResumeParsing();
    if (currentSignature !== lastSignature) {
      lastSignature = currentSignature;
      lastChangeAt = Date.now();
      hasChanged = true;
    } else if (hasChanged && !isParsing && Date.now() - lastChangeAt >= stableMs) return true;else if (!hasChanged && !isParsing && Date.now() - startedAt >= noChangeTimeoutMs) return true;
    await delay(intervalMs);
  }
  console.warn("[uploadResume] Timed out waiting for Ultipro parser field rewrite");
  return false;
}
export async function fillCheckboxField(field, value) {
  const rawValue = Array.isArray(value) ? value[0] : value;
  const normalizedValue = String(rawValue).trim().toLowerCase();
  const checkboxes = field.$checkboxs || [];
  if (checkboxes.length === 0) {
    const checkboxInput = field.$input;
    if (checkboxInput && checkboxInput.type === "checkbox") {
      let shouldCheck;
      if (Array.isArray(value) && value.length !== 1 || !["string", "boolean", "number"].includes(typeof rawValue)) return false;
      if (["true", "yes", "1", "false", "no", "0"].includes(normalizedValue)) shouldCheck = ["true", "yes", "1"].includes(normalizedValue);else {
        const nonEmptyOptions = (field.options ?? []).filter(option => option.trim());
        const optionLabel = nonEmptyOptions.length === 1 ? nonEmptyOptions[0] : nonEmptyOptions.length === 0 ? formatFieldLabelForDisplay(field.label) : undefined;
        if (!isExactChoiceMatch(optionLabel, rawValue)) return false;
        shouldCheck = true;
      }
      const originalOwnerDocument = checkboxInput.ownerDocument;
      const originalParent = checkboxInput.parentElement;
      const originalForm = checkboxInput.form;
      const originalId = checkboxInput.id;
      const originalName = checkboxInput.name;
      const isSameCheckbox = () => isControlInteractable(checkboxInput) && checkboxInput.ownerDocument === originalOwnerDocument && checkboxInput.parentElement === originalParent && checkboxInput.form === originalForm && checkboxInput.id === originalId && checkboxInput.name === originalName && checkboxInput.type === "checkbox" && !checkboxInput.closest("[inert], [aria-disabled='true']");
      return !!isSameCheckbox() && (await fillCheckbox(checkboxInput, shouldCheck), isSameCheckbox() && checkboxInput.checked === shouldCheck && checkboxInput.checkValidity?.() !== false && checkboxInput.getAttribute?.("aria-invalid") !== "true");
    }
    return false;
  }
  for (const checkbox of checkboxes) {
    const checkboxValue = checkbox.value?.toLowerCase() || "";
    const checkboxLabel = checkbox.nextElementSibling?.textContent?.trim().toLowerCase() || "";
    if (checkboxValue === normalizedValue || checkboxLabel === normalizedValue) {
      if (checkbox.disabled || checkbox.isConnected === false) return false;
      if (!checkbox.checked) checkbox.click();
      await delay(100);
      return checkbox.isConnected !== false && !checkbox.disabled && checkbox.checked === true;
    }
  }
  return false;
}
export async function fillCheckbox(checkbox, shouldCheck) {
  if (checkbox.checked !== shouldCheck) {
    checkbox.click();
    await delay(100);
  }
}
export async function fillMultiSelectField(field, value) {
  const select = field.$input;
  if (!select) return;
  const firstValue = Array.isArray(value) ? value[0] : value;
  await fillSelectField(select, firstValue);
  await delay(200);
  const checkboxLabel = select.parentElement?.querySelector("div.checkbox label");
  const labelSpan = checkboxLabel?.querySelector("span:not(.sr-only)");
  const labelText = labelSpan?.textContent?.trim() || "";
  if (!labelText) return;
  const checkbox = select.parentElement?.querySelector("div.checkbox input[type='checkbox']");
  if (!checkbox) return;
  const selectedText = select.options[select.selectedIndex]?.text?.trim().toLowerCase() || "";
  const values = Array.isArray(value) ? value : [value];
  const isSelectedRequested = values.some(requestedValue => selectedText === String(requestedValue).trim().toLowerCase());
  if (!isSelectedRequested) {
    await fillCheckbox(checkbox, true);
    await delay(200);
  }
}
export function getResumeUploadInput() {
  return document.querySelector(RESUME_UPLOAD_INPUT_SELECTOR) || getFirstOrderedNode("//*[@id='ResumeParsingUploader' or @data-automation='resumeparsinguploader-container' or @id='section-header-resumeParsingUploader']//input[@type='file']");
}
export function hasResumeUploadInput() {
  return !!getResumeUploadInput();
}
export function hasSelectedUltiproResumeFile() {
  const input = getResumeUploadInput() as HTMLInputElement;
  return !!(input?.files?.length || input?.value);
}
export async function uploadResume(resume, updateProgress, updateFilledProgress) {
  const input = getResumeUploadInput();
  if (!input) {
    console.warn("Resume input not found");
    return false;
  }
  const initialSignature = getUltiproResumeParserStateSignature();
  const initialSavedRowsSignature = getUltiproSavedExperienceRowsSignature();
  const resumeDataTransfer = await fetchPdfAsBlob(resume);
  await uploadFiles(input, resumeDataTransfer, updateProgress, updateFilledProgress, "Resume/CV");
  await getTargetOrTimeout(() => document.querySelector(".upload-complete"), () => false, 5);
  return await waitForUltiproResumeParsingToFinish({
    initialSignature,
    initialSavedRowsSignature
  });
}
/**
 * TailorIT (2026-12-16, docs/SPEC-AMENDMENTS.md §64; fill-when.ts): whether the Skills panel is written now, under the
 * person's Advanced settings: by whether it lists a skill already (its read view's or its editor's selected items,
 * fixtures/ultipro/jr7-ultipro1-apply-10.html's <div data-automation="selected-item">) and whether its heading marks it
 * required.
 */
function skillsPanelWritable(skillsSection): boolean {
  const when = fillChoicesNow().skills;
  if (when === "always") return true;
  const holds = skillsSection.querySelector('[data-automation="selected-item"]') !== null;
  const heading = skillsSection.querySelector(".panel-heading");
  const required = heading !== null && (/\*/.test(heading.querySelector(".panel-title")?.textContent ?? "") || heading.querySelector('.required, [aria-required="true"]') !== null);
  return fillsWhen(when, holds, required);
}

/** TailorIT (2026-12-16, §64: "always(if exists, refilled)"): in the open editor, each listed skill that is none of the
 *  resume's (same-skill.ts) removed by its own remove button (jr7-ultipro1-apply-10.html's <button
 *  data-automation="remove-button">), so the panel ends with the resume's skills alone, as Workday's box does. */
async function removeSkillsNotIn(skillsSection, keep) {
  for (let pass = 0; pass < 100; pass += 1) {
    const stray = Array.from<Element>(skillsSection.querySelectorAll('div[data-automation="selected-item"]')).find(item => {
      const name = item.querySelector('strong[data-automation="skill-label"]')?.textContent ?? "";
      return name.trim() !== "" && !keep.some(skill => isSameSkill(name, skill));
    });
    const remove = stray?.querySelector<HTMLButtonElement>('button[data-automation="remove-button"]') ?? null;
    if (!remove) return;
    remove.click();
    await delay(100);
    if (stray.isConnected) return;
  }
}

export async function fillSkills(skills, markFilled) {
  const requestedSkills = skills.map(skill => String(skill ?? "").trim()).filter(trimmedSkill => trimmedSkill.length > 0);
  if (!requestedSkills.length) return false;
  const skillsSection = document.querySelector("#CandidateSkills");
  if (!skillsSection) return false;
  if (!skillsPanelWritable(skillsSection)) {
    console.info("[Ultipro][Skills] left as the Advanced settings say", {
      when: fillChoicesNow().skills
    });
    return false;
  }
  const editButton = skillsSection.querySelector<HTMLButtonElement>('button[data-automation="primary-action-button"]');
  if (!editButton) return false;
  editButton.click();
  await delay(300);
  if (fillChoicesNow().skills === "always") await removeSkillsNotIn(skillsSection, requestedSkills);
  const getCommittedSkills = () => new Set(Array.from(skillsSection.querySelectorAll('div[data-automation="selected-item"] strong[data-automation="skill-label"]')).map(skillLabel => skillLabel.textContent?.trim().toLowerCase() || "").filter(Boolean));
  let committedSkills = getCommittedSkills();
  const skillInput = skillsSection.querySelector("input[type='text'][aria-label='Skills']");
  if (!skillInput) {
    console.warn("[Ultipro][Skills] scoped input unavailable", {
      requestedCount: requestedSkills.length
    });
    return false;
  }
  for (const requestedSkill of (console.info("[Ultipro][Skills] fill started", {
    requestedCount: requestedSkills.length,
    existingCount: committedSkills.size,
    scopedInput: true
  }), requestedSkills)) {
    const normalizedSkill = requestedSkill.toLowerCase();
    if (committedSkills.has(normalizedSkill)) continue;
    await fillInputTextField(skillInput, requestedSkill);
    await delay(100);
    const addButton = skillInput.closest("div.form-inline")?.querySelector("button");
    addButton?.click();
    await delay(100);
    committedSkills = getCommittedSkills();
  }
  const missingCount = requestedSkills.filter(pendingSkill => !committedSkills.has(pendingSkill.toLowerCase())).length;
  if (missingCount > 0) {
    console.warn("[Ultipro][Skills] tag commit incomplete", {
      requestedCount: requestedSkills.length,
      committedCount: requestedSkills.length - missingCount,
      missingCount
    });
    return false;
  }
  await delay(200);
  const saveButton = skillsSection.querySelector<HTMLButtonElement>('button[data-automation="save-button"]');
  return saveButton ? (saveButton.click(), markFilled("Skills"), console.info("[Ultipro][Skills] fill completed", {
    requestedCount: requestedSkills.length,
    committedCount: requestedSkills.length
  }), await delay(600), true) : (console.warn("[Ultipro][Skills] save button unavailable", {
    requestedCount: requestedSkills.length
  }), false);
}
export async function fillBehaviorsAndMotivations(field, values) {
  const requestedItems = normalizeChoiceLabels(values);
  if (!requestedItems || requestedItems.length === 0) return;
  const container = field.$input;
  if (!container) return;
  const getSelectedItems = () => {
    const itemElements = container.querySelectorAll('ul.listtype > li[data-automation="selected-item"]');
    return Array.from(itemElements).map(itemElement => (itemElement.querySelector("strong")?.textContent || itemElement.textContent || "").trim().toLowerCase()).filter(Boolean);
  };
  const selectedItems = getSelectedItems();
  const normalizedRequested = requestedItems.map(requestedItem => requestedItem.trim().toLowerCase());
  const isAlreadySelected = selectedItems.length === normalizedRequested.length && normalizedRequested.every(normalizedItem => selectedItems.includes(normalizedItem));
  if (isAlreadySelected) return;
  const editButton = container.querySelector('button[data-automation="primary-action-button"]');
  if (!editButton) {
    console.warn(`Edit button not found for ${field.label}`);
    return;
  }
  editButton.click();
  await delay(300);
  const existingItems = Array.from(container.querySelectorAll('ul.listtype > li[data-automation="selected-item"]'));
  for (const existingItem of existingItems) {
    const removeButton = existingItem.querySelector('button[data-automation="item-remove-button"], button[aria-label*="emove" i], button.close, button[type="button"].btn-link');
    if (removeButton) {
      removeButton.click();
      await delay(200);
    }
  }
  const select = container.querySelector("select");
  if (!select) {
    console.warn(`Select element not found for ${field.label}`);
    return;
  }
  for (const itemLabel of requestedItems) {
    await fillSelectField(select, itemLabel);
    await delay(200);
    const selectedText = select.options[select.selectedIndex]?.text?.trim() || "";
    const isMatched = isExactChoiceMatch(selectedText, itemLabel);
    if (!isMatched) {
      console.warn(`[${field.label}] match failed, skipping "${itemLabel}" (currently selected "${selectedText}")` /*zh*/);
      continue;
    }
    const addButton = container.querySelector('button[data-automation="item-add-button"]');
    if (addButton) {
      addButton.click();
      await delay(400);
    } else console.warn(`Add button not found for ${field.label}`);
  }
  const saveButton = container.querySelector('button[data-automation="save-button"]');
  if (saveButton) saveButton.click();else console.warn(`Save button not found for ${field.label}`);
  await delay(300);
}
function normalizeChoiceLabels(values) {
  if (!values?.length) return [];
  let labels = [];
  return (labels = typeof values[0] === "object" && values[0] !== null && "label" in values[0] ? values.map(option => option.label) : values).filter(label => label && label.trim() !== "");
}
function isSectionEmpty(section, _sectionSelector) {
  const rows = section.querySelectorAll(ROW_SELECTOR);
  return (rows?.length ?? 0) === 0;
}
function getProfileValueForLabel(profileData, label) {
  if (label == null || typeof label !== "string") return "";
  const labelWithoutLicense = label.replace(/^license/i, "");
  const labelWithoutLink = label.replace(/^link/i, "");
  return profileData[label] ?? profileData[labelWithoutLicense] ?? profileData[labelWithoutLink] ?? (labelWithoutLink === "Link Title" ? profileData.LinkTitle : undefined) ?? "";
}
function hasAllRequiredTextData(fields, profileData, sectionName) {
  const requiredTextFields = fields.filter(field => field.type === FIELD_TYPE.TEXT && field.required);
  if (requiredTextFields.length === 0) return true;
  for (const requiredField of requiredTextFields) {
    const label = requiredField.label;
    const rawValue = getProfileValueForLabel(profileData, label);
    const trimmedValue = rawValue != null ? String(rawValue).trim() : "";
    if (!trimmedValue) {
      console.warn(`${sectionName}: missing required data "${label}", not opening the dialog (it is opened only when all required items are present)` /*zh*/);
      return false;
    }
  }
  return true;
}
function getLabeledInputFromColumn(column) {
  const formGroup = column.querySelector("div.form-group") ?? column;
  const labelElement = formGroup.querySelector("label");
  let labelText = labelElement?.textContent?.trim() ?? "";
  if (!labelText) {
    const control = formGroup.querySelector("input, select, textarea, ukg-date-input-text");
    const ariaLabel = control?.getAttribute("aria-label")?.trim();
    if (ariaLabel) labelText = ariaLabel;
  }
  if (!labelText) return null;
  const labelFor = labelElement?.getAttribute("for") ?? "";
  let input = null;
  return (labelFor && (input = formGroup.querySelector(`input#${CSS.escape(labelFor)}, textarea#${CSS.escape(labelFor)}`)), input || (input = formGroup.querySelector("ukg-date-input-text")), input || (input = formGroup.querySelector("input[type='text'], textarea")), input) ? {
    labelText,
    input
  } : null;
}
function forEachTextFieldLabel(fields, handleLabel) {
  for (const field of fields) if (field.type === FIELD_TYPE.TEXT && field.label) handleLabel(field.label);
}
export async function fillCertifications(fields, profileData, markFilled, markUnfilled) {
  if (!fields || fields.length === 0) return;
  if (!profileData) {
    forEachTextFieldLabel(fields, markUnfilled);
    return;
  }
  const section = document.querySelector(FILL_CERTIFICATIONS_SECTION_SELECTOR);
  if (!section) {
    console.warn(`${FILL_CERTIFICATIONS_SECTION_NAME} section not found: ${FILL_CERTIFICATIONS_SECTION_SELECTOR}`);
    forEachTextFieldLabel(fields, markUnfilled);
    return;
  }
  const isEmpty = isSectionEmpty(section, FILL_CERTIFICATIONS_SECTION_SELECTOR);
  if (!isEmpty) {
    forEachTextFieldLabel(fields, markFilled);
    return;
  }
  const hasRequiredData = hasAllRequiredTextData(fields, profileData, FILL_CERTIFICATIONS_SECTION_NAME);
  if (!hasRequiredData) {
    forEachTextFieldLabel(fields, markUnfilled);
    return;
  }
  let addButton: any = section.querySelector('button[data-automation="primary-action-button"]');
  if (!addButton) {
    const rawSectionId = FILL_CERTIFICATIONS_SECTION_SELECTOR.replace("#", "");
    addButton = getFirstOrderedNode(`//*[@id='${rawSectionId}']//button[@data-automation='primary-action-button']`);
  }
  if (!addButton) {
    console.warn(`Add button not found for ${FILL_CERTIFICATIONS_SECTION_NAME}\uff0csectionId=${FILL_CERTIFICATIONS_SECTION_SELECTOR}`);
    // \uff0c = full-width ,
    forEachTextFieldLabel(fields, markUnfilled);
    return;
  }
  addButton.click();
  await delay(300);
  const inputsByLabel = new Map();
  const sectionId = FILL_CERTIFICATIONS_SECTION_SELECTOR.replace("#", "");
  const columns = getOrderedNodes(FILL_CERTIFICATIONS_COLUMN_X_PATH);
  for (const column of columns) {
    const collapsePanel = column.closest("div.collapse");
    if (collapsePanel && !collapsePanel.classList.contains("in")) continue;
    const labeledInput = getLabeledInputFromColumn(column);
    if (!labeledInput) continue;
    const {
      labelText,
      input
    } = labeledInput;
    inputsByLabel.set(labelText, input);
    if (!labelText.toLowerCase().includes("license")) inputsByLabel.set("license" + labelText, input);
  }
  const filledLabels = new Set();
  for (const field of fields) {
    if (field.type !== FIELD_TYPE.TEXT) continue;
    const label = field.label;
    const rawValue = getProfileValueForLabel(profileData, label);
    const trimmedValue = rawValue != null ? String(rawValue).trim() : "";
    if (!trimmedValue) continue;
    const targetInput = inputsByLabel.get(label);
    if (targetInput) {
      const filled = await fillInputTextField(targetInput, trimmedValue);
      if (filled) filledLabels.add(label);
      await delay(100);
    }
  }
  let saveButton: any = section.querySelector('button[data-automation="save-button"]');
  if (!saveButton) saveButton = getFirstOrderedNode(`//*[@id='${sectionId}']//button[@data-automation='save-button']`);
  if (!saveButton || saveButton.disabled || saveButton.matches?.(":disabled")) {
    console.warn(`${FILL_CERTIFICATIONS_SECTION_NAME}: save button not found, data-automation='save-button'` /*zh*/);
    forEachTextFieldLabel(fields, markUnfilled);
  } else {
    saveButton.click();
    await delay(300);
    const remainingSaveButton = section.querySelector('button[data-automation="save-button"]');
    const saveSucceeded = (!remainingSaveButton || isElementHidden(remainingSaveButton)) && !isSectionEmpty(section, FILL_CERTIFICATIONS_SECTION_SELECTOR);
    forEachTextFieldLabel(fields, fieldLabel => saveSucceeded && filledLabels.has(fieldLabel) ? markFilled(fieldLabel) : markUnfilled(fieldLabel));
  }
}
export async function fillLicenses(fields, profileData, markFilled, markUnfilled) {
  if (!fields || fields.length === 0) return;
  if (!profileData) {
    forEachTextFieldLabel(fields, markUnfilled);
    return;
  }
  const section = document.querySelector(FILL_LICENSES_SECTION_SELECTOR);
  if (!section) {
    console.warn(`${FILL_LICENSES_SECTION_NAME} section not found: ${FILL_LICENSES_SECTION_SELECTOR}`);
    forEachTextFieldLabel(fields, markUnfilled);
    return;
  }
  const isEmpty = isSectionEmpty(section, FILL_LICENSES_SECTION_SELECTOR);
  if (!isEmpty) {
    forEachTextFieldLabel(fields, markFilled);
    return;
  }
  const hasRequiredData = hasAllRequiredTextData(fields, profileData, FILL_LICENSES_SECTION_NAME);
  if (!hasRequiredData) {
    forEachTextFieldLabel(fields, markUnfilled);
    return;
  }
  const addButton = getFirstOrderedNode("//*[@id='CandidateLinkEdit']//button[@data-automation='primary-action-button' and not(contains(@style, 'display: none'))]") as HTMLButtonElement;
  if (!addButton) {
    console.warn(`Add button not found for ${FILL_LICENSES_SECTION_NAME}`);
    forEachTextFieldLabel(fields, markUnfilled);
    return;
  }
  addButton.click();
  await delay(300);
  const inputsByLabel = new Map();
  const sectionId = FILL_LICENSES_SECTION_SELECTOR.replace("#", "");
  const columns = getOrderedNodes(FILL_LICENSES_COLUMN_X_PATH);
  for (const column of columns) {
    const labeledInput = getLabeledInputFromColumn(column);
    if (!labeledInput) continue;
    const {
      labelText,
      input
    } = labeledInput;
    inputsByLabel.set(labelText, input);
    if (!labelText.toLowerCase().includes("link")) inputsByLabel.set("link" + labelText, input);
  }
  const filledLabels = new Set();
  for (const field of fields) {
    if (field.type !== FIELD_TYPE.TEXT) continue;
    const label = field.label;
    const rawValue = getProfileValueForLabel(profileData, label);
    const trimmedValue = rawValue != null ? String(rawValue).trim() : "";
    if (!trimmedValue) continue;
    const targetInput = inputsByLabel.get(label);
    if (targetInput) {
      const filled = await fillInputTextField(targetInput, trimmedValue);
      if (filled) filledLabels.add(label);
      await delay(100);
    }
  }
  let saveButton: any = section.querySelector('button[data-automation="save-button"]');
  if (!saveButton) saveButton = getFirstOrderedNode(`//*[@id='${sectionId}']//button[@data-automation='save-button']`);
  if (!saveButton || saveButton.disabled || saveButton.matches?.(":disabled")) {
    console.warn(`${FILL_LICENSES_SECTION_NAME}: save button not found, data-automation='save-button'` /*zh*/);
    forEachTextFieldLabel(fields, markUnfilled);
  } else {
    saveButton.click();
    await delay(300);
    const remainingSaveButton = section.querySelector('button[data-automation="save-button"]');
    const saveSucceeded = (!remainingSaveButton || isElementHidden(remainingSaveButton)) && !isSectionEmpty(section, FILL_LICENSES_SECTION_SELECTOR);
    forEachTextFieldLabel(fields, fieldLabel => saveSucceeded && filledLabels.has(fieldLabel) ? markFilled(fieldLabel) : markUnfilled(fieldLabel));
  }
}
export async function fillRace(race) {
  const raceSelect = document.querySelector('select#Race[name="Race"]');
  if (raceSelect && race) {
    await fillSelectField(raceSelect, race);
    await delay(200);
  }
}
export async function addEducationSection(count) {
  const section = document.querySelector("#EducationSection");
  if (!section) return;
  const addButton = section.querySelector<HTMLButtonElement>('collapsible-panel-button > button[data-automation="primary-action-button"]');
  if (addButton) for (let i = 0; i < count; i++) {
    addButton.click();
    await delay(300);
    const cancelButton = section.querySelector<HTMLButtonElement>('button[data-automation="cancel-button"]');
    cancelButton?.click();
    await delay(200);
  }
}
export async function addEmploymentSection(count) {
  const section = document.querySelector("#WorkExperienceSection");
  if (!section) return;
  const addButton = section.querySelector<HTMLButtonElement>('collapsible-panel-button > button[data-automation="primary-action-button"]');
  if (addButton) for (let i = 0; i < count; i++) {
    addButton.click();
    await delay(300);
    const cancelButton = section.querySelector<HTMLButtonElement>('button[data-automation="cancel-button"]');
    cancelButton?.click();
    await delay(200);
  }
}

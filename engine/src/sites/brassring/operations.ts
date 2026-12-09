import { isExactChoiceMatch } from "../../fill/methods/choice-match";
import dayjs from "dayjs";
import { sendToBackground } from "../../platform/messaging";
import { FillError } from "../../fill/shared/filler";
import { isMatched, fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { CancelledError, SkippedError } from "../../fill/methods/cancellation";
import { triggerEvents } from "../../fill/methods/dom";
import { waitForCondition } from "../../fill/methods/observer";
import { delay } from "../../utils/delay";
import { IMMERSIVE_TRANSLATE_SELECTOR, FIELD_CONTAINER_SELECTOR, ATTACHMENT_CATEGORY_SELECTOR, LETTER_OF_RECOMMENDATION_CATEGORY, COMPOSITE_SECTION_CONFIG, DEGREE_OPTION_RULES, BRASSRING_RESUME_LABEL, RESUME_PARSER_STATUS_SELECTOR, RESUME_PARSER_TIMEOUT_MS, RESUME_PARSER_INTERVAL_MS, RESUME_PARSER_QUIET_MS, RESUME_PARSER_NO_PARSER_GRACE_MS, SCALAR_INPUT_TYPES, CHUNK_SIZE } from "../../constants/sites/brassring";
import { RESUME_LABEL, LOWERCASE_MONTH_ABBREVIATIONS } from "../../constants/sites/shared";
function normalizeText(text) {
  return text.replace(/\s+/g, " ").replace(/[^\p{L}\p{N}\s+#.-]/gu, "").trim().toLowerCase();
}
function getCleanText(element) {
  if (!element) return "";
  const clone = element.cloneNode(true);
  clone.querySelectorAll(IMMERSIVE_TRANSLATE_SELECTOR).forEach(node => node.remove());
  return (clone.textContent || "").replace(/\s+/g, " ").trim();
}
function toAnswerList(value) {
  const values = Array.isArray(value) ? value : [value];
  return values.flatMap(item => Array.isArray(value) ? [String(item ?? "")] : String(item ?? "").split(/[\n,;]/)).map(part => part.trim()).filter(Boolean);
}
function normalizeDegreeText(value) {
  return normalizeText(String(value ?? "")).replace(/[./_-]+/g, " ").replace(/\s+/g, " ").trim();
}
function isDegreeField(field) {
  return normalizeText(String(field?.label ?? "")) === "degree";
}
function getFieldOptionLabels(field) {
  return Array.isArray(field.options) ? field.options.map(option => typeof option === "string" ? option : option && typeof option === "object" && "label" in option && typeof option.label === "string" ? option.label : "").map(label => label.trim()).filter(Boolean) : [];
}
function findMatchingOptionLabel(field, optionLabels) {
  const fieldOptionLabels = getFieldOptionLabels(field);
  if (fieldOptionLabels.length === 0) return null;
  for (const optionLabel of optionLabels) {
    const normalizedLabel = normalizeDegreeText(optionLabel);
    const matchedLabel = fieldOptionLabels.find(fieldOptionLabel => normalizeDegreeText(fieldOptionLabel) === normalizedLabel);
    if (matchedLabel) return matchedLabel;
  }
  return null;
}
function getDegreeOptionLabels(value) {
  const normalizedValue = normalizeDegreeText(value);
  if (!normalizedValue) return [];
  const matchedRule = DEGREE_OPTION_RULES.find(({
    pattern
  }) => pattern.test(normalizedValue));
  return matchedRule?.optionLabels || [];
}
function pushUniqueCandidate(candidates, candidate) {
  const normalizedCandidate = normalizeDegreeText(candidate);
  if (normalizedCandidate) if (!candidates.some(existingCandidate => normalizeDegreeText(existingCandidate) === normalizedCandidate)) candidates.push(candidate);
}
export function buildBrassringFieldFillCandidates(field, value) {
  const answers = toAnswerList(value);
  if (!isDegreeField(field)) return answers;
  const candidates = [];
  for (const answer of answers) {
    const degreeLabels = getDegreeOptionLabels(answer);
    if (degreeLabels.length !== 0) pushUniqueCandidate(candidates, findMatchingOptionLabel(field, degreeLabels) || degreeLabels[0]);
  }
  for (const rawAnswer of answers) pushUniqueCandidate(candidates, rawAnswer);
  return candidates;
}
function setNativeInputValue(input, value) {
  const prototype = input instanceof HTMLTextAreaElement ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
  const valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  if (valueSetter) valueSetter.call(input, value);else input.value = value;
}
function parseDateParts(value) {
  const trimmedValue = value.trim();
  const parseMonthName = monthName => {
    const abbreviation = monthName.toLowerCase().replace(/\.$/, "").slice(0, 3);
    const monthIndex = LOWERCASE_MONTH_ABBREVIATIONS.indexOf(abbreviation);
    return monthIndex >= 0 ? monthIndex + 1 : 0;
  };
  const yearFirstMatch = trimmedValue.match(/^((?:19|20)\d{2})[-/.](\d{1,2})(?:[-/.](\d{1,2}))?$/);
  if (yearFirstMatch) return {
    year: Number(yearFirstMatch[1]),
    month: Number(yearFirstMatch[2]),
    day: Number(yearFirstMatch[3] || 1)
  };
  const monthFirstMatch = trimmedValue.match(/^(\d{1,2})[-/.](?:(\d{1,2})[-/.])?((?:19|20)\d{2})$/);
  if (monthFirstMatch) return {
    year: Number(monthFirstMatch[3]),
    month: Number(monthFirstMatch[1]),
    day: Number(monthFirstMatch[2] || 1)
  };
  const monthNameMatch = trimmedValue.match(/^([A-Za-z]+)\.?\s+(?:(0?[1-9]|[12]\d|3[01]),?\s+)?((?:19|20)\d{2})$/);
  if (monthNameMatch) {
    const month = parseMonthName(monthNameMatch[1]);
    if (month > 0) return {
      year: Number(monthNameMatch[3]),
      month,
      day: Number(monthNameMatch[2] || 1)
    };
  }
  return null;
}
export function normalizeBrassringDateValueForInput(input, value) {
  if (!(input instanceof HTMLInputElement)) return value;
  const text = String(value ?? "").trim();
  if (!text) return text;
  const normalizeDateFormat = format => format.trim().replace(/m+/gi, monthToken => "M".repeat(monthToken.length)).replace(/d+/gi, dayToken => "D".repeat(dayToken.length)).replace(/y+/gi, yearToken => yearToken.length === 2 ? "YY" : "YYYY");
  const placeholder = input.placeholder?.trim() || "";
  const dateFormat = normalizeDateFormat(placeholder);
  const isFullDateFormat = !!dateFormat && dateFormat.includes("M") && dateFormat.includes("D") && dateFormat.includes("Y");
  const isMonthYearFormat = !!dateFormat && /^[MY\s./-]+$/.test(dateFormat) && dateFormat.includes("M") && dateFormat.includes("Y");
  const isMonthYearInput = input.classList.contains("monthyear") || input.classList.contains("monthYear") || input.classList.contains("endmonthYear") || input.classList.contains("startmonthYear") || input.hasAttribute("custom-month-picker") || /year\/month|month\/year/i.test(input.getAttribute("aria-label") || input.getAttribute("name") || input.id || "") || isMonthYearFormat;
  if (isFullDateFormat || isMonthYearInput || input.type === "date") {
    const dateParts = parseDateParts(text);
    if (dateParts) {
      const date = new Date(0);
      date.setUTCFullYear(dateParts.year, dateParts.month - 1, dateParts.day);
      if (date.getUTCFullYear() !== dateParts.year || date.getUTCMonth() !== dateParts.month - 1 || date.getUTCDate() !== dateParts.day) throw new FillError("Invalid calendar date answer");
    }
  }
  if (isFullDateFormat) {
    const parsedParts = parseDateParts(text);
    return parsedParts ? dayjs(`${parsedParts.year}-${String(parsedParts.month).padStart(2, "0")}-${String(parsedParts.day).padStart(2, "0")}`).format(dateFormat) : text;
  }
  if (!isMonthYearInput) return text;
  const parsedDate = dayjs(text, [dateFormat, "YYYY-MM-DD", "YYYY-M-D", "YYYY/M/D", "YYYY/MM/DD", "YYYY-MM", "YYYY-M", "YYYY/MM", "YYYY/M", "M/YYYY", "MM/YYYY", "M-YYYY", "MM-YYYY", "M.YYYY", "MM.YYYY", "MMM-YYYY", "MMMM-YYYY", "MMM YYYY", "MMMM YYYY", "MMM/YYYY", "MMMM/YYYY"].filter(Boolean), true);
  return parsedDate.isValid() ? dateFormat ? parsedDate.format(dateFormat) : /[A-Za-z]/.test(text) ? parsedDate.format("MMM-YYYY") : parsedDate.format("M/YYYY") : text;
}
function getBackingSelect(input) {
  const selectId = input.id?.endsWith("-input") ? input.id.slice(0, -6) : "";
  return selectId ? document.getElementById(selectId) : null;
}
function getOptionText(option) {
  return getCleanText(option) || option.label || option.value;
}
function isSelectableOption(option) {
  const optionText = getOptionText(option).trim().toLowerCase();
  return !!(!option.disabled && !option.closest?.("optgroup[disabled]") && optionText && option.value.trim() && !["choose...", "select", "select one", "- select -", "-- select --"].includes(optionText));
}
function stripNumericPrefix(text) {
  return text.replace(/^\d+(?:\.\d+)?\.?\s+/, "").trim();
}
function isChoiceMatch(optionText, candidate) {
  return isExactChoiceMatch(optionText, candidate) || isExactChoiceMatch(stripNumericPrefix(optionText), stripNumericPrefix(candidate));
}
function optionMatchesCandidates(option, candidates) {
  const normalizedCandidates = candidates.map(normalizeText).filter(Boolean);
  const optionText = normalizeText(getOptionText(option));
  const optionValue = normalizeText(option.value);
  return normalizedCandidates.some(candidate => !!candidate && (isChoiceMatch(optionText, candidate) || isChoiceMatch(optionValue, candidate)));
}
function findUniqueMatchingOption(select, candidates) {
  const matchedOptions = Array.from(select.options).filter(option => isSelectableOption(option) && optionMatchesCandidates(option, candidates));
  return matchedOptions.length === 1 ? matchedOptions[0] : null;
}
function isControlEnabled(control) {
  return control.isConnected !== false && !control.disabled && !control.matches?.(":disabled") && !control.closest?.('[aria-disabled="true"]');
}
function isOptionCommitted(select, option) {
  return isControlEnabled(select) && isSelectableOption(option) && Array.from(select.options).includes(option) && option.selected && select.value === option.value && select.validity?.valid !== false;
}
function findOptionByText(select, text) {
  const normalizedText = normalizeText(text);
  return normalizedText && Array.from(select.options).find(option => normalizeText(getOptionText(option)) === normalizedText) || null;
}
function isYesNoSelect(select) {
  const optionTexts = Array.from(select.options).filter(isSelectableOption).map(option => normalizeText(getOptionText(option)));
  return optionTexts.length === 2 && optionTexts.includes("yes") && optionTexts.includes("no");
}
function resolveLiveSelect(select) {
  if (select.id) {
    const elementById = document.getElementById(select.id);
    if (elementById instanceof HTMLSelectElement) return elementById;
  }
  if (select.name && typeof document.getElementsByName === "function") {
    const selectByName = Array.from(document.getElementsByName(select.name)).find(element => element instanceof HTMLSelectElement);
    if (selectByName) return selectByName;
  }
  return select;
}
function getSelectSnapshot(select) {
  const liveSelect = resolveLiveSelect(select);
  const selectedOption = Array.from(liveSelect.options).find(option => option.selected);
  return {
    id: liveSelect.id,
    name: liveSelect.name,
    value: liveSelect.value,
    isConnected: liveSelect.isConnected,
    selectedText: selectedOption ? getOptionText(selectedOption) : "",
    buttonText: liveSelect.id ? getCleanText(document.getElementById(`${liveSelect.id}-button_text`)) : ""
  };
}
function logBrassring(stage, details) {
  console.info(`[BrassRingAutofill] ${stage} ${JSON.stringify(details)}`);
}
async function waitForMatchingOption(select, candidates, timeout = 1500) {
  const matchedOption = findUniqueMatchingOption(select, candidates);
  if (matchedOption) return matchedOption;
  try {
    await waitForCondition(() => {
      const option = findUniqueMatchingOption(select, candidates);
      return !!(option && !select.disabled);
    }, {
      timeout,
      interval: 100,
      observeTarget: document.body
    });
  } catch {
    return null;
  }
  return findUniqueMatchingOption(select, candidates);
}
function getOnlySelectableOption(select) {
  const selectableOptions = Array.from(select.options).filter(isSelectableOption);
  return selectableOptions.length === 1 ? selectableOptions[0] : null;
}
function isCountryField(field) {
  return /^country(?:\/region)?$/i.test(field.label.replace(/\s+/g, " ").trim());
}
function isStateProvinceLabel(label) {
  const normalizedLabel = label.replace(/\s+/g, " ").trim().toLowerCase();
  return normalizedLabel === "state" || normalizedLabel === "province" || normalizedLabel === "state/province" || normalizedLabel === "state province" || normalizedLabel === "state/region/province" || normalizedLabel === "state region province" || normalizedLabel === "state/region/province/county" || normalizedLabel === "state region province county" || normalizedLabel === "current state" || normalizedLabel === "current province" || normalizedLabel === "current state/province" || normalizedLabel === "current state province";
}
function shouldSelectOnlyCountryOption(field, select) {
  return field.required && isCountryField(field) && !!getOnlySelectableOption(select);
}
function getJQuery() {
  return window.jQuery || window.$;
}
function getFieldContainerLabel(container) {
  return getCleanText(container.querySelector("label.ListView, label[id$='-label'], label"));
}
function findStateProvinceFields() {
  return Array.from(document.querySelectorAll(FIELD_CONTAINER_SELECTOR)).filter(container => isElementVisible(container)).filter(container => isStateProvinceLabel(getFieldContainerLabel(container)));
}
function getFieldControl(container) {
  const searchInput = container.querySelector("input.ui-search-widget, input.ui-autocomplete-input, input[name^='visible-input-']");
  return searchInput || container.querySelector("select");
}
function normalizeFieldKey(identifier) {
  return identifier.replace(/^visible-input-/i, "").replace(/(^|[_-])(current|country|region|state|province)(?=([_-]|$))/gi, "$1").replace(/[_-]{2,}/g, "_").replace(/^[_-]+|[_-]+$/g, "").toLowerCase();
}
function getFieldKeys(container) {
  const control = getFieldControl(container);
  const select = control instanceof HTMLInputElement ? getBackingSelect(control) : control instanceof HTMLSelectElement ? control : null;
  const identifiers = [control?.id, control?.getAttribute("name") || "", select?.id || "", select?.getAttribute("name") || ""].filter(Boolean);
  return Array.from(new Set(identifiers.map(normalizeFieldKey).filter(key => key.length > 0)));
}
export function findDependentStateProvinceField(countryContainer) {
  const stateFields = findStateProvinceFields();
  if (stateFields.length === 0) return null;
  const countryKeys = getFieldKeys(countryContainer);
  if (countryKeys.length > 0) {
    const matchedStateField = stateFields.find(stateField => {
      const stateKeys = getFieldKeys(stateField);
      return stateKeys.some(key => countryKeys.includes(key));
    });
    if (matchedStateField) return matchedStateField;
  }
  const visibleContainers = Array.from(document.querySelectorAll(FIELD_CONTAINER_SELECTOR)).filter(container => isElementVisible(container));
  const countryIndex = visibleContainers.indexOf(countryContainer);
  if (countryIndex >= 0) {
    const nextStateField = visibleContainers.slice(countryIndex + 1).find(container => isStateProvinceLabel(getFieldContainerLabel(container)));
    if (nextStateField) return nextStateField;
  }
  return stateFields[0] || null;
}
function getFieldContainer(field) {
  const input = field.$input;
  return input instanceof HTMLElement ? input.closest(FIELD_CONTAINER_SELECTOR) : null;
}
async function waitForDependentStateProvinceField(field) {
  if (!isCountryField(field)) return;
  const countryContainer = getFieldContainer(field);
  try {
    await waitForCondition(() => {
      const stateField = countryContainer ? findDependentStateProvinceField(countryContainer) : findStateProvinceFields()[0] || null;
      if (!stateField) return true;
      const control = getFieldControl(stateField);
      if (!control || control.disabled) return false;
      // The reference calls getSelectOptions here without importing it (sites/brassring/rules.ts has its own): this
      // line throws a ReferenceError when it runs, as it did in the reference; kept as it was.
      // @ts-expect-error -- getSelectOptions is not defined in this module
      if (control instanceof HTMLSelectElement) return getSelectOptions(control).length > 0;
      const backingSelect = getBackingSelect(control) as HTMLSelectElement;
      // The reference calls getSelectOptions here without importing it (sites/brassring/rules.ts has its own): this
      // line throws a ReferenceError when it runs, as it did in the reference; kept as it was.
      // @ts-expect-error -- getSelectOptions is not defined in this module
      return backingSelect ? !backingSelect.disabled && getSelectOptions(backingSelect).length > 0 : !control.disabled;
    }, {
      timeout: 2000,
      interval: 100,
      observeTarget: document.body
    });
  } catch {}
  await delay(200);
}
function triggerInputChange(element) {
  triggerEvents(element, ["input", "change"]);
}
function clickElement(element) {
  element.scrollIntoView({
    block: "center",
    inline: "nearest"
  });
  triggerEvents(element, ["mousedown", "mouseup", "click"]);
}
function isElementVisible(element) {
  if (!(element instanceof HTMLElement)) return false;
  let current = element;
  while (current && current !== document.body) {
    const style = window.getComputedStyle(current);
    if (style.display === "none" || style.visibility === "hidden" || current.getAttribute("aria-hidden") === "true") return false;
    current = current.parentElement;
  }
  return true;
}
export function getAutocompleteListboxId(input) {
  return input.getAttribute("aria-owns") || input.getAttribute("aria-controls") || (input.id ? `${input.id}_listbox` : "");
}
function getAutocompleteListbox(input) {
  const listboxId = getAutocompleteListboxId(input);
  if (listboxId) {
    const listbox = document.getElementById(listboxId);
    if (listbox) return listbox;
  }
  return document.querySelector(".ui-autocomplete.ui-front, ul.ui-autocomplete, [role='listbox']");
}
function getAutocompleteOptions(input) {
  const listbox = getAutocompleteListbox(input);
  if (!listbox) return [];
  const items = Array.from(listbox.querySelectorAll("li.ui-menu-item, .ui-menu-item-wrapper, [role='option'], li"));
  const seen = new Set();
  const options = [];
  for (const item of items) {
    const optionElement = item.querySelector(".ui-menu-item-wrapper") || item;
    const optionText = getCleanText(optionElement);
    if (!(!optionText || seen.has(optionElement))) {
      seen.add(optionElement);
      options.push(optionElement);
    }
  }
  return options;
}
export function findAutocompleteToggle(input) {
  return input.closest(FIELD_CONTAINER_SELECTOR)?.querySelector(".ui-icon-triangle-1-s, [ng-click*='blanketSearch']") || null;
}
async function waitForAutocompleteOptions(input, timeout, candidates = []) {
  const normalizedCandidates = candidates.map(normalizeText).filter(Boolean);
  try {
    await waitForCondition(() => {
      const options = getAutocompleteOptions(input);
      return options.length !== 0 && (normalizedCandidates.length === 0 || options.some(option => {
        const optionText = normalizeText(getCleanText(option));
        return normalizedCandidates.some(candidate => isChoiceMatch(optionText, candidate) || isExactChoiceMatch(optionText, candidate) || isExactChoiceMatch(candidate, optionText));
      }));
    }, {
      timeout,
      interval: 100,
      observeTarget: document.body
    });
    return true;
  } catch {
    return false;
  }
}
async function waitForAutocompleteListboxVisible(input, timeout) {
  try {
    await waitForCondition(() => {
      const listbox = getAutocompleteListbox(input);
      return !!(listbox && isElementVisible(listbox));
    }, {
      timeout,
      interval: 100,
      observeTarget: document.body
    });
    return true;
  } catch {
    return false;
  }
}
function typeSearchText(input, text) {
  input.focus();
  setNativeInputValue(input, "");
  triggerInputChange(input);
  setNativeInputValue(input, text);
  input.dispatchEvent(new Event("input", {
    bubbles: true,
    composed: true
  }));
  input.dispatchEvent(new KeyboardEvent("keydown", {
    key: text.slice(-1) || "ArrowDown",
    bubbles: true
  }));
  input.dispatchEvent(new KeyboardEvent("keyup", {
    key: text.slice(-1) || "ArrowDown",
    bubbles: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true,
    composed: true
  }));
}
async function openAutocompleteWithQuery(input, query) {
  input.focus();
  input.dispatchEvent(new FocusEvent("focusin", {
    bubbles: true
  }));
  await delay(50);
  typeSearchText(input, query);
  await delay(50);
  const jquery = window.jQuery || window.$;
  const backingSelect = getBackingSelect(input);
  try {
    if (jquery?.fn?.autocomplete) jquery(input).autocomplete("search", query);
  } catch {}
  if (backingSelect) await waitForMatchingOption(backingSelect, [query], 1200);
  await waitForAutocompleteListboxVisible(input, 1200);
  if (await waitForAutocompleteOptions(input, 2500, [query])) return true;
  const toggle = findAutocompleteToggle(input);
  if (!toggle) return false;
  clickElement(toggle);
  await delay(150);
  input.focus();
  typeSearchText(input, query);
  await delay(50);
  try {
    if (jquery?.fn?.autocomplete) jquery(input).autocomplete("search", query);
  } catch {}
  if (backingSelect) await waitForMatchingOption(backingSelect, [query], 1200);
  await waitForAutocompleteListboxVisible(input, 1200);
  if (await waitForAutocompleteOptions(input, 1500, [query])) return true;
  try {
    if (jquery?.fn?.autocomplete) jquery(input).autocomplete("search", "");
  } catch {}
  await waitForAutocompleteListboxVisible(input, 1200);
  return await waitForAutocompleteOptions(input, 1500, [query]);
}
async function selectAutocompleteOption(input, candidates, options = {}) {
  const {
    allowFirstFallback = true,
    allowSubstringMatch = true
  } = (options as any);
  for (const candidate of candidates) {
    const hasOptions = await openAutocompleteWithQuery(input, candidate);
    if (!hasOptions) continue;
    const autocompleteOptions = getAutocompleteOptions(input);
    if (autocompleteOptions.length === 0) continue;
    const normalizedCandidate = normalizeText(candidate);
    const matchedOption = autocompleteOptions.find(option => normalizeText(getCleanText(option)) === normalizedCandidate) || (allowSubstringMatch ? autocompleteOptions.find(option => {
      const optionText = normalizeText(getCleanText(option));
      return isExactChoiceMatch(optionText, normalizedCandidate);
    }) : null) || (allowFirstFallback ? autocompleteOptions[0] : null);
    if (!matchedOption) {
      closeAutocomplete(input);
      continue;
    }
    clickElement(matchedOption);
    await delay(250);
    return true;
  }
  input.dispatchEvent(new KeyboardEvent("keydown", {
    key: "Escape",
    bubbles: true
  }));
  input.blur();
  return false;
}
function closeAutocomplete(input) {
  const jquery = getJQuery();
  try {
    if (jquery?.fn?.autocomplete) jquery(input).autocomplete("close");
  } catch {}
  input.dispatchEvent(new KeyboardEvent("keydown", {
    key: "Escape",
    bubbles: true
  }));
  input.dispatchEvent(new KeyboardEvent("keyup", {
    key: "Escape",
    bubbles: true
  }));
  input.blur();
}
function getSelectMenuButton(select) {
  return select.id ? document.getElementById(`${select.id}-button`) : null;
}
function getSelectMenu(select) {
  const button = getSelectMenuButton(select);
  const menuId = button?.getAttribute("aria-owns") || button?.getAttribute("aria-controls") || (select.id ? `${select.id}-menu` : "");
  return menuId ? document.getElementById(menuId) : null;
}
function getSelectMenuItems(select) {
  const menu = getSelectMenu(select);
  if (!menu) return [];
  const items = Array.from(menu.querySelectorAll("li.ui-menu-item, .ui-menu-item-wrapper, [role='option'], li"));
  const seen = new Set();
  const menuItems = [];
  for (const item of items) {
    const itemElement = item.querySelector(".ui-menu-item-wrapper") || item;
    const itemText = getCleanText(itemElement);
    if (!(!itemText || seen.has(itemElement))) {
      seen.add(itemElement);
      menuItems.push(itemElement);
    }
  }
  return menuItems;
}
function menuItemMatchesOption(menuItem, option, candidates) {
  const optionValue = option.value;
  const ariaLabel = option.getAttribute("aria-label") || "";
  const matchTexts = [getOptionText(option), optionValue, ariaLabel, ...candidates].map(normalizeText).filter(Boolean);
  const menuItemText = normalizeText(getCleanText(menuItem));
  return matchTexts.some(matchText => menuItemText === matchText);
}
function refreshSelectMenu(select) {
  const jquery = getJQuery();
  try {
    if (jquery?.fn?.selectmenu) jquery(select).selectmenu("refresh");
  } catch {}
}
function setNativeSelectOption(select, option) {
  select.focus();
  option.selected = true;
  select.value = option.value;
  triggerInputChange(select);
  const jquery = getJQuery();
  try {
    jquery?.(select).trigger?.("change");
  } catch {}
  refreshSelectMenu(select);
  select.blur();
}
function closeSelectMenu(select) {
  const button = getSelectMenuButton(select);
  const jquery = getJQuery();
  try {
    if (jquery?.fn?.selectmenu) jquery(select).selectmenu("close");
  } catch {}
  button?.dispatchEvent(new KeyboardEvent("keydown", {
    key: "Escape",
    bubbles: true
  }));
  button?.dispatchEvent(new KeyboardEvent("keyup", {
    key: "Escape",
    bubbles: true
  }));
  button?.blur();
}
async function clickSelectMenuOption(select, option, candidates) {
  const button = getSelectMenuButton(select);
  if (!button) return false;
  const isBinarySelect = isYesNoSelect(select) && candidates.some(candidate => /^(yes|no)$/i.test(candidate));
  clickElement(button);
  await waitForCondition(() => getSelectMenuItems(select).length > 0, {
    timeout: 1500,
    interval: 100,
    observeTarget: document.body
  });
  const targetItem = getSelectMenuItems(select).find(menuItem => menuItemMatchesOption(menuItem, option, candidates));
  return targetItem ? (clickElement(targetItem), await delay(250), isBinarySelect && logBrassring("binary-select-menu-click-readback", {
    select: getSelectSnapshot(select),
    match: {
      value: option.value,
      text: getOptionText(option)
    },
    targetConnected: targetItem.isConnected
  }), select.value !== option.value ? setNativeSelectOption(select, option) : refreshSelectMenu(select), closeSelectMenu(select), isBinarySelect && logBrassring("binary-select-native-readback", {
    select: getSelectSnapshot(select),
    match: {
      value: option.value,
      text: getOptionText(option)
    }
  }), true) : (isBinarySelect && logBrassring("binary-select-menu-target-missing", {
    select: getSelectSnapshot(select),
    match: {
      value: option.value,
      text: getOptionText(option)
    },
    menuOptions: getSelectMenuItems(select).map(getCleanText)
  }), closeSelectMenu(select), false);
}
async function selectOptionByCandidates(select, candidates) {
  if (!isControlEnabled(select)) return false;
  const matchedOption = findUniqueMatchingOption(select, candidates);
  if (!matchedOption) return false;
  const didClickMenuOption = await clickSelectMenuOption(select, matchedOption, candidates);
  return didClickMenuOption ? (await delay(150), isOptionCommitted(select, matchedOption)) : !!(isControlEnabled(select) && isSelectableOption(matchedOption)) && (setNativeSelectOption(select, matchedOption), await delay(150), isOptionCommitted(select, matchedOption));
}
function getFieldSelect(field) {
  return field.$input instanceof HTMLSelectElement ? field.$input : field.$input instanceof HTMLInputElement ? getBackingSelect(field.$input) : null;
}
function findLiveSelectByLabel(field) {
  const normalizedLabel = normalizeText(String(field.label || ""));
  if (!normalizedLabel || typeof document.querySelectorAll !== "function") return null;
  const selects = Array.from(document.querySelectorAll(FIELD_CONTAINER_SELECTOR)).filter(container => normalizeText(getFieldContainerLabel(container)) === normalizedLabel).flatMap(container => Array.from(container.querySelectorAll("select")).filter(select => !select.disabled));
  return selects.length === 1 ? selects[0] : null;
}
function resolveFieldSelect(field) {
  const selectByLabel = findLiveSelectByLabel(field);
  if (selectByLabel) return selectByLabel;
  const fieldSelect = getFieldSelect(field);
  return fieldSelect ? resolveLiveSelect(fieldSelect) : null;
}
function fieldHasMatchingOption(field, candidates) {
  return !!Array.isArray(field.options) && field.options.some(option => candidates.some(candidate => isChoiceMatch(String(option || ""), candidate)));
}
function hasYesNoCandidate(candidates) {
  return candidates.some(candidate => /^(yes|no)$/i.test(candidate.trim()));
}
function isYesNoField(field) {
  if (!Array.isArray(field.options)) return false;
  const optionLabels = field.options.map(option => normalizeText(String(option || ""))).filter(Boolean);
  return optionLabels.length === 2 && optionLabels.includes("yes") && optionLabels.includes("no");
}
async function waitForFieldSelect(field, candidates, timeout = 1500) {
  let select = resolveFieldSelect(field);
  const isBinary = hasYesNoCandidate(candidates) || isYesNoField(field);
  if (isBinary) {
    const ruleInput = field.$input;
    logBrassring("binary-select-live-resolve", {
      label: field.label,
      candidates,
      extractedOptions: Array.isArray(field.options) ? field.options : [],
      ruleInput: ruleInput instanceof HTMLElement ? {
        tagName: ruleInput.tagName,
        id: ruleInput.id,
        name: ruleInput.getAttribute("name") || "",
        isConnected: ruleInput.isConnected
      } : null,
      resolved: select ? getSelectSnapshot(select) : null
    });
  }
  if (!(select && findUniqueMatchingOption(select, candidates) || !fieldHasMatchingOption(field, candidates) && !hasYesNoCandidate(candidates))) await waitForCondition(() => {
    const liveSelect = resolveFieldSelect(field);
    return !!liveSelect && (select = liveSelect, !!(!liveSelect.disabled && findUniqueMatchingOption(liveSelect, candidates)));
  }, {
    timeout,
    interval: 50,
    observeTarget: document.body
  });
  return select;
}
function commitSelectOptionToInput(input, select, candidates) {
  const matchedOption = findUniqueMatchingOption(select, candidates);
  return !!matchedOption && (setNativeSelectOption(select, matchedOption), setNativeInputValue(input, getOptionText(matchedOption)), triggerInputChange(input), true);
}
function inputMatchesOption(input, option, candidates) {
  const inputText = normalizeText(input.value);
  const optionText = normalizeText(getOptionText(option));
  const matchTexts = [getOptionText(option), option.value, ...candidates].map(normalizeText).filter(Boolean);
  return !!inputText && matchTexts.some(matchText => isChoiceMatch(inputText, matchText) || isChoiceMatch(matchText, inputText) || isExactChoiceMatch(inputText, matchText) || isExactChoiceMatch(matchText, inputText) || inputText === optionText);
}
function getCommittedAutocompleteOption(input, select, candidates) {
  const matchedOption = findUniqueMatchingOption(select, candidates);
  return matchedOption && select.value === matchedOption.value && inputMatchesOption(input, matchedOption, candidates) ? matchedOption : null;
}
export function hasCommittedAutocompleteSelection(input, select, candidates) {
  return !!getCommittedAutocompleteOption(input, select, candidates);
}
async function waitForCommittedAutocompleteOption(input, select, candidates, timeout = 800) {
  const committedOption = getCommittedAutocompleteOption(input, select, candidates);
  if (committedOption) return committedOption;
  try {
    await waitForCondition(() => !!getCommittedAutocompleteOption(input, select, candidates), {
      timeout,
      interval: 50,
      observeTarget: document.body
    });
  } catch {
    return null;
  }
  return getCommittedAutocompleteOption(input, select, candidates);
}
function setInputValueAndNotify(input, value) {
  setNativeInputValue(input, value);
  triggerInputChange(input);
  input.dispatchEvent(new Event("change", {
    bubbles: true,
    composed: true
  }));
}
async function selectBackingOptionForInput(input, select, candidates, timeout = 2000) {
  const matchedOption = await waitForMatchingOption(select, candidates, timeout);
  return !!matchedOption && (setNativeSelectOption(select, matchedOption), input.focus(), setInputValueAndNotify(input, getOptionText(matchedOption)), input.blur(), true);
}
export async function fillInputTextField(input, value) {
  const isEditable = () => !!input && input.isConnected && !input.disabled && !input.matches(":disabled") && !input.readOnly && input.getAttribute("aria-disabled") !== "true";
  if (!isEditable()) return false;
  const normalizedValue = normalizeBrassringDateValueForInput(input, value);
  const probeInput = input.cloneNode(false);
  setNativeInputValue(probeInput, normalizedValue);
  return (normalizedValue === "" || probeInput.value === normalizedValue && !!probeInput.validity.valid && (!(probeInput.maxLength >= 0) || !(normalizedValue.length > probeInput.maxLength))) && (input.focus(), input.dispatchEvent(new FocusEvent("focusin", {
    bubbles: true
  })), await delay(50), !!isEditable() && (setNativeInputValue(input, ""), triggerInputChange(input), await delay(50), !!isEditable() && (setNativeInputValue(input, normalizedValue), input.dispatchEvent(new Event("input", {
    bubbles: true,
    composed: true
  })), input.dispatchEvent(new Event("change", {
    bubbles: true,
    composed: true
  })), await delay(100), input.dispatchEvent(new FocusEvent("focusout", {
    bubbles: true
  })), input.blur(), await delay(100), isEditable() && input.getAttribute("aria-invalid") !== "true" && input.validity?.valid !== false && input.value === normalizedValue)));
}
export async function fillSelectField(field, value) {
  const candidates = buildBrassringFieldFillCandidates(field, value);
  if (candidates.length === 0) return;
  const input = field.$input;
  const select = await waitForFieldSelect(field, candidates);
  const isBinarySelect = !!(select && isYesNoSelect(select) && (candidates.some(candidate => /^(yes|no)$/i.test(candidate)) || isYesNoField(field)));
  if (isBinarySelect && select) {
    const matchedOption = findUniqueMatchingOption(select, candidates);
    logBrassring("binary-select-fill-start", {
      label: field.label,
      candidates,
      match: matchedOption ? {
        value: matchedOption.value,
        text: getOptionText(matchedOption)
      } : null,
      select: getSelectSnapshot(select)
    });
  }
  if (input instanceof HTMLInputElement) {
    const didSelectAutocomplete = await selectAutocompleteOption(input, candidates, {
      allowFirstFallback: false
    });
    if (didSelectAutocomplete) {
      if (select) {
        let committedOption = await waitForCommittedAutocompleteOption(input, select, candidates);
        if (!committedOption && commitSelectOptionToInput(input, select, candidates)) committedOption = await waitForCommittedAutocompleteOption(input, select, candidates);
        if (!committedOption) {
          const didSelectNative = await selectOptionByCandidates(select, candidates);
          if (didSelectNative) {
            const nativeOption = findUniqueMatchingOption(select, candidates);
            if (nativeOption) {
              setNativeInputValue(input, getOptionText(nativeOption));
              triggerInputChange(input);
              committedOption = await waitForCommittedAutocompleteOption(input, select, candidates);
            }
          }
        }
        if (!committedOption) throw new FillError(`(Select) Option click did not commit for "${field.label}"`);
      }
      closeAutocomplete(input);
      await waitForDependentStateProvinceField(field);
      return;
    }
    if (select) {
      const didSelectFallback = await selectOptionByCandidates(select, candidates);
      if (didSelectFallback) {
        const fallbackOption = findUniqueMatchingOption(select, candidates);
        if (fallbackOption) {
          setNativeInputValue(input, getOptionText(fallbackOption));
          triggerInputChange(input);
        }
        closeAutocomplete(input);
        await waitForDependentStateProvinceField(field);
        return;
      }
    }
  }
  if (select) {
    const didSelect = await selectOptionByCandidates(select, candidates);
    if (didSelect) {
      if (isBinarySelect) logBrassring("binary-select-fill-readback", {
        label: field.label,
        candidates,
        select: getSelectSnapshot(select)
      });
      await waitForDependentStateProvinceField(field);
      return;
    }
  }
  if (isBinarySelect && select) logBrassring("binary-select-fill-no-match", {
    label: field.label,
    candidates,
    select: getSelectSnapshot(select)
  });
  if (select && shouldSelectOnlyCountryOption(field, select)) {
    const onlyOption = getOnlySelectableOption(select);
    if (onlyOption && (await selectOptionByCandidates(select, [getOptionText(onlyOption)]))) {
      if (input instanceof HTMLInputElement) {
        setNativeInputValue(input, candidates[0] || getOptionText(onlyOption));
        triggerInputChange(input);
      }
      await waitForDependentStateProvinceField(field);
      return;
    }
  }
  throw new FillError(`(Select) Option not found for "${field.label}"`);
}
export async function fillSearchField(field, value) {
  const candidates = buildBrassringFieldFillCandidates(field, value);
  if (candidates.length === 0) return;
  const input = field.$input;
  const backingSelect = getBackingSelect(input);
  const didSelectAutocomplete = await selectAutocompleteOption(input, candidates, {
    allowFirstFallback: false
  });
  if (didSelectAutocomplete) {
    if (!backingSelect) throw new FillError(`(Search) Missing backing select for "${field.label}"`);
    let committedOption = await waitForCommittedAutocompleteOption(input, backingSelect, candidates);
    if (!committedOption && commitSelectOptionToInput(input, backingSelect, candidates)) committedOption = await waitForCommittedAutocompleteOption(input, backingSelect, candidates);
    if (!committedOption) {
      const didSelectBacking = await selectBackingOptionForInput(input, backingSelect, candidates);
      if (didSelectBacking) committedOption = await waitForCommittedAutocompleteOption(input, backingSelect, candidates);
    }
    if (!committedOption) throw new FillError(`(Search) Option click did not commit for "${field.label}"`);
    closeAutocomplete(input);
    await waitForDependentStateProvinceField(field);
    return;
  }
  if (backingSelect) {
    const didSelectFallback = await selectBackingOptionForInput(input, backingSelect, candidates);
    if (didSelectFallback) {
      const fallbackCommittedOption = await waitForCommittedAutocompleteOption(input, backingSelect, candidates);
      if (!fallbackCommittedOption) throw new FillError(`(Search) Select fallback did not commit for "${field.label}"`);
      closeAutocomplete(input);
      await waitForDependentStateProvinceField(field);
      return;
    }
  }
  throw new FillError(`(Search) Option not found for "${field.label}"`);
}
function getMultiselectSelections(container) {
  return Array.from(container.querySelectorAll(".selectionList li, [id$='_selection-list'] li")).map(getCleanText).filter(Boolean);
}
function findAddButton(input) {
  return input.closest(FIELD_CONTAINER_SELECTOR)?.querySelector("a.addbutton, button.addbutton, [ng-click*='addButtonClickHandler']") || null;
}
async function addMultiselectOption(input, select, option, addButton, container) {
  const optionText = getOptionText(option);
  input.focus();
  setNativeInputValue(input, optionText);
  triggerInputChange(input);
  option.selected = true;
  select.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  const jquery = getJQuery();
  try {
    jquery?.(select).trigger?.("change");
  } catch {}
  if (!addButton) return true;
  clickElement(addButton);
  if (!container) {
    await delay(100);
    return true;
  }
  try {
    await waitForCondition(() => getMultiselectSelections(container).some(selectedText => isMatched(selectedText, optionText)), {
      timeout: 600,
      interval: 50,
      observeTarget: container
    });
  } catch {
    return false;
  }
  return true;
}
export async function fillMultiselectField(field, value) {
  const candidates = toAnswerList(value).slice(0, 20);
  if (candidates.length === 0) return;
  const input = field.$input;
  const backingSelect = getFieldSelect(field);
  if (input instanceof HTMLSelectElement) {
    const normalizedCandidates = candidates.map(normalizeText);
    const candidateSet = new Set(normalizedCandidates);
    for (const option of Array.from(input.options)) option.selected = candidateSet.has(normalizeText(getOptionText(option)));
    console.info(`[BrassRingAutofill] skills-native-select ${JSON.stringify({
      candidateCount: candidates.length,
      selectedCount: Array.from(input.options).filter(option => option.selected).length
    })}`);
    triggerInputChange(input);
    await delay(150);
    return;
  }
  if (!(input instanceof HTMLInputElement)) return;
  const container = input.closest(FIELD_CONTAINER_SELECTOR);
  const addButton = findAddButton(input);
  for (const candidate of candidates) {
    const isAlreadySelected = !!container && getMultiselectSelections(container).some(selectedText => isMatched(selectedText, candidate));
    if (isAlreadySelected) continue;
    const matchedOption = backingSelect ? findOptionByText(backingSelect, candidate) : null;
    if (matchedOption) {
      const didAdd = await addMultiselectOption(input, backingSelect, matchedOption, addButton, container);
      if (didAdd) continue;
    }
    const didSelectAutocomplete = await selectAutocompleteOption(input, [candidate], {
      allowFirstFallback: false,
      allowSubstringMatch: false
    });
    if (!didSelectAutocomplete && matchedOption) {
      setNativeInputValue(input, getOptionText(matchedOption));
      triggerInputChange(input);
      matchedOption.selected = true;
      backingSelect?.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      await delay(100);
    }
    if (!(didSelectAutocomplete || matchedOption)) {
      setNativeInputValue(input, candidate);
      triggerInputChange(input);
    }
    if (addButton) {
      clickElement(addButton);
      await delay(300);
    }
    console.info(`[BrassRingAutofill] skills-candidate-result ${JSON.stringify({
      candidate,
      result: didSelectAutocomplete || matchedOption ? "exact-match-add" : "raw-add",
      addButtonFound: !!addButton
    })}`);
  }
  closeAutocomplete(input);
}
function getChoiceLabel(input) {
  const label = input.id ? document.querySelector(`label[for="${input.id}"]`) : null;
  return getCleanText(label) || getCleanText(input.closest("label")) || getCleanText(input.nextElementSibling) || input.value;
}
function isAffirmativeAnswer(answer) {
  const normalizedAnswer = normalizeText(answer);
  return ["yes", "true", "checked", "agree", "i agree"].some(keyword => isExactChoiceMatch(normalizedAnswer, keyword));
}
function isNegativeAnswer(answer) {
  const normalizedAnswer = normalizeText(answer);
  return ["no", "false", "unchecked", "not checked"].some(keyword => isExactChoiceMatch(normalizedAnswer, keyword));
}
function findChoiceByLabel(inputs, label) {
  return inputs.find(input => [getChoiceLabel(input), input.value].some(text => isChoiceMatch(text, label)));
}
function resolveYesNoRadio(radios, candidates) {
  const yesRadio = findChoiceByLabel(radios, "Yes");
  const noRadio = findChoiceByLabel(radios, "No");
  if (!yesRadio || !noRadio) return;
  const wantsYes = candidates.some(candidate => ["yes", "true", "y", "1"].some(keyword => isExactChoiceMatch(candidate, keyword)));
  const wantsNo = candidates.some(candidate => ["no", "false", "n", "0"].some(keyword => isExactChoiceMatch(candidate, keyword)));
  if (wantsYes !== wantsNo) return wantsYes ? yesRadio : noRadio;
}
function getCheckboxClickTargets(checkbox) {
  const targets = [checkbox];
  const addTarget = target => {
    if (target instanceof HTMLElement && !targets.includes(target)) targets.push(target);
  };
  const labelFor = checkbox.id ? document.querySelector(`label[for="${checkbox.id}"]`) : null;
  const wrappingLabel = checkbox.closest("label");
  const wrapper = checkbox.closest(".ui-checkbox, .checkbox, li");
  const pseudoCheckbox = wrapper?.querySelector(".pseudocheckbox, [role='checkbox']") || checkbox.parentElement?.querySelector(".pseudocheckbox, [role='checkbox']");
  const nextSibling = checkbox.nextElementSibling;
  const previousSibling = checkbox.previousElementSibling;
  const fieldLabel = checkbox.closest(".fieldcontain")?.querySelector("label");
  [labelFor, wrappingLabel, pseudoCheckbox, nextSibling, previousSibling, fieldLabel].forEach(addTarget);
  return targets;
}
function getRadioClickTargets(radio) {
  const targets = [];
  const addTarget = target => {
    if (target instanceof HTMLElement && !targets.includes(target)) targets.push(target);
  };
  const radioWrapper = radio.closest(".ui-radio");
  const pseudoRadio = radioWrapper?.querySelector(".pseudoradio, [role='radio']") || radio.parentElement?.querySelector(".pseudoradio, [role='radio']");
  const labelFor = radio.id ? document.querySelector(`label[for="${radio.id}"]`) : null;
  const labels = Array.from(radio.labels || []);
  labels.forEach(addTarget);
  addTarget(labelFor);
  addTarget(radioWrapper?.querySelector("label"));
  addTarget(pseudoRadio);
  addTarget(radio.nextElementSibling);
  addTarget(radioWrapper);
  addTarget(radio);
  return targets;
}
async function checkRadio(radio) {
  if (isControlEnabled(radio) && !radio.checked) for (const target of (radio.scrollIntoView({
    block: "center",
    inline: "nearest"
  }), radio.focus(), getRadioClickTargets(radio))) {
    if (!isControlEnabled(radio)) return;
    clickElement(target);
    target.click();
    await delay(150);
    if (radio.checked) {
      triggerInputChange(radio);
      return;
    }
  }
}
async function setCheckboxChecked(checkbox, shouldCheck) {
  if (isControlEnabled(checkbox) && checkbox.checked !== shouldCheck) {
    for (const target of (checkbox.scrollIntoView({
      block: "center",
      inline: "nearest"
    }), checkbox.focus(), getCheckboxClickTargets(checkbox))) {
      if (!isControlEnabled(checkbox)) return;
      target.click();
      await delay(150);
      if (checkbox.checked === shouldCheck) {
        triggerInputChange(checkbox);
        return;
      }
    }
    if (isControlEnabled(checkbox)) {
      checkbox.checked = shouldCheck;
      checkbox.dispatchEvent(new Event("input", {
        bubbles: true,
        composed: true
      }));
      checkbox.dispatchEvent(new Event("change", {
        bubbles: true,
        composed: true
      }));
      await delay(100);
    }
  }
}
export async function fillRadioGroupField(field, value) {
  const candidates = toAnswerList(value);
  if (candidates.length === 0) return false;
  const radios = Array.from(field.$radioParent.querySelectorAll("input[type='radio']"));
  if (radios.length === 0) return false;
  const matchedRadios = radios.filter(radio => {
    const radioLabel = getChoiceLabel(radio);
    const radioValue = radio.value;
    return candidates.some(candidate => isChoiceMatch(radioLabel, candidate) || isChoiceMatch(radioValue, candidate));
  });
  if (matchedRadios.length > 1) return false;
  const targetRadio = matchedRadios[0] || resolveYesNoRadio(radios, candidates);
  return !!(targetRadio && isControlEnabled(targetRadio)) && (targetRadio.checked || (await checkRadio(targetRadio)), await delay(100), isControlEnabled(targetRadio) && targetRadio.checked);
}
export async function fillCheckboxField(field, value) {
  const candidates = toAnswerList(value);
  if (candidates.length === 0) return false;
  const checkboxes = field.$checkboxs;
  if (checkboxes.length === 0) return false;
  if (checkboxes.length === 1) {
    if (!isControlEnabled(checkboxes[0])) return false;
    const shouldCheck = candidates.some(candidate => isAffirmativeAnswer(candidate) || isMatched(field.label, candidate) || isExactChoiceMatch(normalizeText(candidate), normalizeText(field.label)));
    const shouldUncheck = candidates.some(isNegativeAnswer);
    return (!shouldCheck || !shouldUncheck) && (!!shouldCheck || !!shouldUncheck) && (await setCheckboxChecked(checkboxes[0], shouldCheck), isControlEnabled(checkboxes[0]) && checkboxes[0].checked === shouldCheck);
  }
  const targetCheckboxes = new Set();
  for (const candidate of candidates) {
    const matchedCheckboxes = checkboxes.filter(checkbox => isControlEnabled(checkbox) && isChoiceMatch(getChoiceLabel(checkbox), candidate));
    if (matchedCheckboxes.length !== 1) return false;
    targetCheckboxes.add(matchedCheckboxes[0]);
  }
  if (checkboxes.some(checkbox => checkbox.checked !== targetCheckboxes.has(checkbox) && !isControlEnabled(checkbox))) return false;
  let hasTarget = false;
  for (const checkbox of checkboxes) {
    const shouldBeChecked = targetCheckboxes.has(checkbox);
    if (shouldBeChecked) hasTarget = true;
    if (checkbox.checked !== shouldBeChecked) await setCheckboxChecked(checkbox, shouldBeChecked);
  }
  await delay(100);
  return hasTarget && Array.from(targetCheckboxes).every(checkbox => isControlEnabled(checkbox) && checkbox.checked) && checkboxes.every(checkbox => checkbox.isConnected !== false && checkbox.checked === targetCheckboxes.has(checkbox));
}
export { BRASSRING_RESUME_LABEL };
const elementRuntimeIds = new WeakMap();
let runtimeIdCounter = 0;
function hashString(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${text.length}:${(hash >>> 0).toString(16)}`;
}
function getElementSignatureKey(element, index) {
  const stableId = [element.id, element.getAttribute("data-record-id"), element.getAttribute("data-id")].filter(Boolean).join("|");
  if (stableId) return `${element.tagName}:${stableId}`;
  let runtimeId = elementRuntimeIds.get(element);
  if (!runtimeId) {
    runtimeId = ++runtimeIdCounter;
    elementRuntimeIds.set(element, runtimeId);
  }
  return `${element.tagName}:runtime-${runtimeId}:index-${index}`;
}
function isScalarControl(element) {
  if (!isElementVisible(element) || element.hidden) return false;
  const tagName = element.tagName.toLowerCase();
  if (tagName === "textarea" || tagName === "select") return true;
  if (tagName !== "input") return false;
  const inputType = (element.type || "text").toLowerCase();
  return SCALAR_INPUT_TYPES.has(inputType);
}
function captureScalarControlSnapshot() {
  const controls = Array.from(document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select")).filter(isScalarControl);
  const entries = controls.map((control, index) => {
    const controlValue = (control.tagName.toLowerCase(), control.value);
    return `${getElementSignatureKey(control, index)}=${String(controlValue ?? "")}`;
  });
  return {
    signature: hashString(entries.join("\n")),
    count: controls.length
  };
}
function captureStructuredRowSnapshot() {
  const rows = ["education", "experience"].flatMap(kind => getSectionRows(kind).filter(row => !isSectionRowEditable(row)).map(row => ({
    kind,
    row
  })));
  const entries = rows.map(({
    kind,
    row
  }, index) => `${kind}:${getElementSignatureKey(row, index)}`);
  return {
    signature: hashString(entries.join("\n")),
    count: rows.length
  };
}
function captureParserSurfaceSnapshot() {
  const surfaces = Array.from(document.querySelectorAll(RESUME_PARSER_STATUS_SELECTOR)).filter(isElementVisible);
  let overallStatus = "none";
  const entries = surfaces.map((surface, index) => {
    const surfaceKey = getElementSignatureKey(surface, index);
    const statusText = normalizeUploadText([surface.getAttribute("data-resume-parser-status"), surface.getAttribute("data-parser-status"), surface.getAttribute("aria-label"), surface.textContent].filter(Boolean).join(" "));
    const surfaceStatus = /(?:success|complete|completed|ready|imported|processed)/i.test(statusText) ? "success" : /(?:parsing|processing|extracting|reading|importing|building)[\s\S]*(?:resume|cv|profile)|(?:resume|cv|profile)[\s\S]*(?:parsing|processing|extracting|reading|importing|building)/i.test(statusText) ? "active" : "none";
    if (surfaceStatus === "active") overallStatus = "active";else if (surfaceStatus === "success" && overallStatus === "none") overallStatus = "success";
    return `${surfaceKey}:${surfaceStatus}`;
  });
  return {
    signature: hashString(entries.join("\n")),
    count: surfaces.length,
    status: overallStatus
  };
}
export function captureBrassringResumeParserBaseline() {
  const scalarSnapshot = captureScalarControlSnapshot();
  const structuredSnapshot = captureStructuredRowSnapshot();
  const parserSnapshot = captureParserSurfaceSnapshot();
  return {
    scalarSignature: scalarSnapshot.signature,
    scalarControlCount: scalarSnapshot.count,
    structuredSignature: structuredSnapshot.signature,
    structuredRowCount: structuredSnapshot.count,
    parserSurfaceSignature: parserSnapshot.signature,
    parserSurfaceCount: parserSnapshot.count,
    parserStatus: parserSnapshot.status,
    capturedAt: Date.now()
  };
}
function logResumeParserResult(result) {
  console.info(`[BrassRingAutofill] resume-parser ${JSON.stringify({
    stage: "resume-parser-wait-complete",
    parserDetected: result.parserDetected,
    parserReady: result.parserReady,
    elapsedMs: result.elapsedMs,
    scalarControlCount: result.scalarControlCount,
    structuredRowCount: result.structuredRowCount,
    reason: result.reason
  })}`);
}
export async function waitForBrassringResumeParsingComplete(baseline, options: Record<string, any> = {}) {
  const timeoutMs = options.timeoutMs ?? RESUME_PARSER_TIMEOUT_MS;
  const intervalMs = options.intervalMs ?? RESUME_PARSER_INTERVAL_MS;
  const quietMs = options.quietMs ?? RESUME_PARSER_QUIET_MS;
  const noParserGraceMs = options.noParserGraceMs ?? RESUME_PARSER_NO_PARSER_GRACE_MS;
  const startedAt = Date.now();
  let previousSnapshot = baseline;
  let parserDetected = baseline.parserStatus !== "none";
  let hasParserActivity = false;
  let lastChangeAt = startedAt;
  while (Date.now() - startedAt < timeoutMs) {
    const snapshot = captureBrassringResumeParserBaseline();
    const now = Date.now();
    const scalarChanged = snapshot.scalarSignature !== previousSnapshot.scalarSignature;
    const structuredChanged = snapshot.structuredSignature !== previousSnapshot.structuredSignature;
    const parserSurfaceChanged = snapshot.parserSurfaceSignature !== previousSnapshot.parserSurfaceSignature || snapshot.parserStatus !== previousSnapshot.parserStatus;
    const formChangedFromBaseline = snapshot.scalarSignature !== baseline.scalarSignature || snapshot.structuredSignature !== baseline.structuredSignature;
    const hasParserStatus = snapshot.parserStatus !== "none";
    const surfaceChangedFromBaseline = hasParserStatus && snapshot.parserSurfaceCount > 0 && snapshot.parserSurfaceSignature !== baseline.parserSurfaceSignature;
    const statusChangedFromBaseline = hasParserStatus && (snapshot.parserStatus !== baseline.parserStatus || baseline.parserSurfaceCount === 0 && snapshot.parserSurfaceCount > 0 || surfaceChangedFromBaseline);
    if (hasParserStatus) parserDetected = true;
    if (formChangedFromBaseline || surfaceChangedFromBaseline || statusChangedFromBaseline) {
      hasParserActivity = true;
      parserDetected = true;
    }
    if (scalarChanged || structuredChanged || parserSurfaceChanged) lastChangeAt = now;
    if (hasParserActivity && snapshot.parserStatus !== "active" && now - lastChangeAt >= quietMs) {
      const quietResult = {
        parserDetected: true,
        parserReady: true,
        elapsedMs: now - startedAt,
        reason: "parser-quiet",
        scalarControlCount: snapshot.scalarControlCount,
        structuredRowCount: snapshot.structuredRowCount
      };
      logResumeParserResult(quietResult);
      return quietResult;
    }
    if (!parserDetected && !hasParserActivity && now - startedAt >= noParserGraceMs) {
      const noParserResult = {
        parserDetected: false,
        parserReady: true,
        elapsedMs: now - startedAt,
        reason: "no-parser-surface",
        scalarControlCount: snapshot.scalarControlCount,
        structuredRowCount: snapshot.structuredRowCount
      };
      logResumeParserResult(noParserResult);
      return noParserResult;
    }
    previousSnapshot = snapshot;
    await delay(Math.max(1, intervalMs));
  }
  const finalSnapshot = captureBrassringResumeParserBaseline();
  const timeoutResult = {
    parserDetected,
    parserReady: false,
    elapsedMs: Date.now() - startedAt,
    reason: "parser-timeout",
    scalarControlCount: finalSnapshot.scalarControlCount,
    structuredRowCount: finalSnapshot.structuredRowCount
  };
  logResumeParserResult(timeoutResult);
  return timeoutResult;
}
function normalizeUploadText(text) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().toLowerCase();
}
function getFileInputs(root) {
  return Array.from(root.querySelectorAll("input[type='file']"));
}
function getAllFileInputs() {
  const fileInputs = getFileInputs(document);
  for (const iframe of Array.from(document.querySelectorAll("iframe"))) try {
    const iframeDocument = iframe.contentDocument || iframe.contentWindow?.document;
    if (!iframeDocument) continue;
    fileInputs.push(...getFileInputs(iframeDocument));
  } catch {}
  return fileInputs;
}
function getProfileBuilderCalledFrom(uploadType) {
  return uploadType === "resume" ? "resume" : "coverletter";
}
function isProfileBuilderIframe(iframe, uploadType) {
  const src = iframe.src || iframe.getAttribute("src") || "";
  if (!src) return false;
  try {
    const url = new URL(src, window.location.href);
    return /\/TGNewUI\/Profile\/Home\/ProfileBuilder$/i.test(url.pathname) && (url.searchParams.get("calledFrom") || "").toLowerCase() === getProfileBuilderCalledFrom(uploadType);
  } catch {
    return false;
  }
}
function findProfileBuilderIframe(uploadType) {
  return Array.from(document.querySelectorAll("iframe")).find(iframe => isElementVisible(iframe) && isProfileBuilderIframe(iframe, uploadType)) || null;
}
async function waitForProfileBuilderIframe(uploadType) {
  const iframe = findProfileBuilderIframe(uploadType);
  if (iframe) return iframe;
  try {
    await waitForCondition(() => !!findProfileBuilderIframe(uploadType), {
      timeout: 3000,
      interval: 100,
      observeTarget: document.body
    });
  } catch {
    return null;
  }
  return findProfileBuilderIframe(uploadType);
}
function getFileInputDescriptor(input) {
  return normalizeUploadText([input.id, input.name, input.getAttribute("aria-label"), input.getAttribute("title")].filter(Boolean).join(" "));
}
function getFileInputContextText(input) {
  return normalizeUploadText(getCleanText(input.closest(".fieldcontain, .question, .upload, div")));
}
function isResumeText(text) {
  return (text.includes("resume") || text.includes("cv")) && !text.includes("cover letter");
}
function isCoverLetterText(text) {
  return text.includes("cover letter");
}
function getUploadDialogTitle(dialog) {
  return normalizeUploadText([dialog.getAttribute("aria-label"), getCleanText(dialog.querySelector("h1, h2, h3, h4, h5, h6"))].filter(Boolean).join(" "));
}
function isUploadDialogForType(dialog, uploadType) {
  const title = getUploadDialogTitle(dialog);
  return uploadType === "resume" ? isResumeText(title) : isCoverLetterText(title);
}
function getVisibleUploadDialogs() {
  return Array.from(document.querySelectorAll(".ImportProfile[role='main'], .ImportProfile.encompassingDiv, [role='main'][aria-label]")).filter(isElementVisible);
}
export function findVisibleUploadDialogInput(uploadType) {
  for (const dialog of getVisibleUploadDialogs()) {
    if (!isUploadDialogForType(dialog, uploadType)) continue;
    const fileInput = Array.from(dialog.querySelectorAll<HTMLInputElement>("input[type='file']")).find(input => !input.disabled);
    if (fileInput) return fileInput;
  }
  return null;
}
function isFileInputForType(input, uploadType) {
  const descriptor = getFileInputDescriptor(input);
  const contextText = getFileInputContextText(input);
  const combinedText = `${descriptor} ${contextText}`;
  return uploadType === "resume" ? isResumeText(combinedText) : isCoverLetterText(combinedText);
}
function getResumeWidget() {
  return document.querySelector("#resumewidget.resumesection");
}
function getCoverLetterWidget() {
  return document.querySelector("#clwidget.coverlettersection");
}
function getAttachmentWidget() {
  return document.querySelector("#attachmentWidget.attachmentsWidget");
}
function getAttachmentCategorySelect() {
  return document.querySelector(ATTACHMENT_CATEGORY_SELECTOR);
}
function getAttachmentSection() {
  return getAttachmentCategorySelect()?.closest("#attachmentWidget") || getAttachmentWidget();
}
function getLetterOfRecommendationWidget() {
  const attachmentSection = getAttachmentSection();
  if (!attachmentSection) return null;
  const widgets = Array.from(attachmentSection.querySelectorAll(".ui-widget"));
  return widgets.find(widget => {
    const heading = widget.querySelector("h1, h2, h3, h4, h5, h6");
    return normalizeText(getCleanText(heading)) === normalizeText(LETTER_OF_RECOMMENDATION_CATEGORY);
  }) || null;
}
function findLetterOfRecommendationOption(select) {
  return Array.from(select.options).find(option => optionMatchesCandidates(option, [LETTER_OF_RECOMMENDATION_CATEGORY])) || null;
}
function hasLetterOfRecommendationCategory() {
  const categorySelect = getAttachmentCategorySelect();
  return !!(categorySelect && findLetterOfRecommendationOption(categorySelect));
}
async function selectLetterOfRecommendationCategory() {
  const categorySelect = getAttachmentCategorySelect();
  if (!categorySelect) return false;
  const didSelect = await selectOptionByCandidates(categorySelect, [LETTER_OF_RECOMMENDATION_CATEGORY]);
  if (!didSelect) return false;
  await delay(100);
  const selectedOption = findLetterOfRecommendationOption(categorySelect);
  return !!(selectedOption && isOptionCommitted(categorySelect, selectedOption));
}
function getUploadTrigger(uploadType) {
  if (uploadType === "resume") {
    const addResumeLink = getResumeWidget()?.querySelector("#AddResumeLink");
    return addResumeLink && isElementVisible(addResumeLink) ? addResumeLink : null;
  }
  if (uploadType === "coverLetter") {
    const addCoverLetterLink = getCoverLetterWidget()?.querySelector("#AddCLLink");
    return addCoverLetterLink || (hasLetterOfRecommendationCategory() ? document.getElementById("AttachementCatagory-button") : null);
  }
  return null;
}
function getUploadSection(uploadType) {
  return uploadType === "resume" ? getResumeWidget() : uploadType === "coverLetter" ? hasLetterOfRecommendationCategory() && getAttachmentSection() || getCoverLetterWidget() : null;
}
function findUploadFileInput(uploadType) {
  const dialogInput = findVisibleUploadDialogInput(uploadType);
  if (dialogInput) return dialogInput;
  const section = getUploadSection(uploadType);
  const sectionInputs = Array.from(section?.querySelectorAll("input[type='file']") || []);
  const sectionInput = sectionInputs.find(input => isFileInputForType(input, uploadType)) || sectionInputs[0];
  if (sectionInput) return sectionInput;
  const allFileInputs = getAllFileInputs();
  const soleResumeInput = uploadType === "resume" && allFileInputs.length === 1 && allFileInputs[0]?.ownerDocument === document ? allFileInputs[0] : null;
  return allFileInputs.find(input => isFileInputForType(input, uploadType)) || soleResumeInput;
}
async function revealUploadFileInput(uploadType) {
  const existingInputs = new Set(getAllFileInputs());
  if (uploadType === "coverLetter" && hasLetterOfRecommendationCategory()) {
    const didSelectCategory = await selectLetterOfRecommendationCategory();
    if (!didSelectCategory) return null;
    if (didSelectCategory) try {
      await waitForCondition(() => getAllFileInputs().some(input => !existingInputs.has(input)), {
        timeout: 2500,
        interval: 100,
        observeTarget: document.body
      });
      const newInput = getAllFileInputs().find(input => !existingInputs.has(input)) || null;
      if (newInput) return newInput;
    } catch {}
  }
  if (findProfileBuilderIframe(uploadType)) return null;
  const trigger = getUploadTrigger(uploadType);
  if (!trigger) return null;
  const blockNativeFilePicker = event => {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.type === "file") event.preventDefault();
  };
  document.addEventListener("click", blockNativeFilePicker, true);
  try {
    clickElement(trigger);
    await waitForCondition(() => !!findVisibleUploadDialogInput(uploadType) || getAllFileInputs().some(input => !existingInputs.has(input) || isFileInputForType(input, uploadType)), {
      timeout: 2000,
      interval: 100,
      observeTarget: document.body
    });
  } finally {
    document.removeEventListener("click", blockNativeFilePicker, true);
  }
  return findVisibleUploadDialogInput(uploadType) || getAllFileInputs().find(input => !existingInputs.has(input) || isFileInputForType(input, uploadType)) || null;
}
async function resolveUploadFileInput(uploadType) {
  return findUploadFileInput(uploadType) || (await revealUploadFileInput(uploadType));
}
export function hasCoverLetterUploadSlot() {
  return !!(getCoverLetterWidget()?.querySelector("#CoverLetterHeading") && getUploadTrigger("coverLetter") || hasLetterOfRecommendationCategory());
}
function hasResumeSection() {
  return !!getResumeWidget()?.querySelector("#ResumeHeading");
}
export function getResumeUploadState() {
  const hasSection = hasResumeSection();
  const canUpload = !!getUploadTrigger("resume");
  const uploaded = isFileUploaded("resume");
  return {
    hasSection,
    canUpload,
    uploaded
  };
}
export function hasResumeUploadSlot() {
  const state = getResumeUploadState();
  return state.hasSection && (state.canUpload || state.uploaded);
}
export function isCoverLetterRequired() {
  return hasCoverLetterUploadSlot();
}
function compactText(text) {
  return normalizeUploadText(text).replace(/\s+/g, "");
}
function isUploadedFileText(text, fileName?) {
  const compactedText = compactText(text);
  return !(!compactedText || /no(resume\/cv|coverletter)selected/.test(compactedText)) && (fileName ? compactedText.includes(compactText(fileName)) : /\.(pdf|docx?|txt|rtf|html?|mhtml?)\b/i.test(text));
}
function extractFileName(text) {
  return text.match(/[^<>:"|?*\\/]+?\.(?:pdf|docx?|txt|rtf|html?|mhtml?)\b/i)?.[0] || "";
}
function getAriaLabelledByText(element) {
  return (element.getAttribute("aria-labelledby") || "").split(/\s+/).map(id => element.ownerDocument.getElementById(id)).map(getCleanText).filter(Boolean).join(" ");
}
function findDeleteButton(container) {
  const buttons = Array.from(container.querySelectorAll("button, a, [role='button'], input[type='button']"));
  return buttons.find(button => {
    if (!isElementVisible(button)) return false;
    const buttonText = normalizeUploadText([getCleanText(button), getAriaLabelledByText(button), button.getAttribute("aria-label"), button.getAttribute("aria-labelledby"), button.getAttribute("title"), button.getAttribute("ng-click"), button.getAttribute("data-ng-click"), button.id, button.className].filter(Boolean).join(" "));
    return buttonText.includes("delete") || buttonText.includes("remove") || buttonText.includes("trash") || buttonText.includes("dettachresumecoverletter");
  }) || null;
}
function getLetterOfRecommendationUploadInfo(fileName?) {
  const widget = getLetterOfRecommendationWidget();
  if (!widget) return {
    uploadedValue: null,
    fileName: "",
    deleteButton: null
  };
  const fileHolders = Array.from(widget.querySelectorAll(".fileHolder"));
  for (const fileHolder of fileHolders) {
    const textHolder = fileHolder.querySelector(".textHolder") || null;
    const fileNameText = getCleanText(textHolder);
    const deleteButton = findDeleteButton(fileHolder);
    if (isUploadedFileText(fileNameText, fileName) && deleteButton) return {
      uploadedValue: textHolder,
      fileName: fileNameText,
      deleteButton
    };
  }
  return {
    uploadedValue: null,
    fileName: "",
    deleteButton: null
  };
}
function getUploadInfo(uploadType, fileName?) {
  if (uploadType === "coverLetter" && hasLetterOfRecommendationCategory()) return getLetterOfRecommendationUploadInfo(fileName);
  const section = getUploadSection(uploadType);
  if (!section) return {
    uploadedValue: null,
    fileName: "",
    deleteButton: null
  };
  const visibleNodes = [section, ...Array.from(section.querySelectorAll("span, div, a, p, li, td"))].filter(isElementVisible);
  const uploadedValue = visibleNodes.find(node => isUploadedFileText(getCleanText(node), fileName)) || null;
  const uploadedFileName = uploadedValue ? getCleanText(uploadedValue) : "";
  const deleteButton = findDeleteButton(section);
  return {
    uploadedValue,
    fileName: uploadedFileName,
    deleteButton
  };
}
function isFileUploaded(uploadType, fileName?) {
  const uploadInfo = getUploadInfo(uploadType, fileName);
  return !!(uploadInfo.uploadedValue && uploadInfo.fileName && uploadInfo.deleteButton);
}
function getUploadedFileName(uploadType) {
  if (uploadType === "coverLetter" && hasLetterOfRecommendationCategory()) {
    const uploadInfo = getLetterOfRecommendationUploadInfo();
    return uploadInfo.fileName ? extractFileName(uploadInfo.fileName) || uploadInfo.fileName : "";
  }
  const section = getUploadSection(uploadType);
  if (!section) return "";
  const nameNodes = Array.from(section.querySelectorAll(".fileHolder .textHolder, .fileHolder span, span.textHolder, [class*='fileName'], [class*='filename'], span, a")).filter(isElementVisible);
  const fileNameNode = nameNodes.find(node => isUploadedFileText(getCleanText(node)));
  return fileNameNode ? extractFileName(getCleanText(fileNameNode)) || getCleanText(fileNameNode) : "";
}
export function getUploadSnapshotValues() {
  const values = {};
  if (isFileUploaded("resume")) values[RESUME_LABEL] = getUploadedFileName("resume");
  if (isFileUploaded("coverLetter")) values["Cover Letter"] = getUploadedFileName("coverLetter");
  return values;
}
async function removeUploadedFile(uploadType) {
  const uploadInfo = getUploadInfo(uploadType);
  if (uploadInfo.uploadedValue && uploadInfo.deleteButton) {
    clickElement(uploadInfo.deleteButton);
    await waitForCondition(() => !isFileUploaded(uploadType), {
      timeout: 2500,
      interval: 100,
      observeTarget: document.body
    });
  }
}
function dispatchFileInputEvents(input) {
  const ownerWindow = input.ownerDocument.defaultView || window;
  input.dispatchEvent(new ownerWindow.Event("input", {
    bubbles: true,
    cancelable: false
  }));
  input.dispatchEvent(new ownerWindow.Event("change", {
    bubbles: true,
    cancelable: false
  }));
}
function bytesToBase64(bytes) {
  const nodeBuffer = globalThis.Buffer;
  if (nodeBuffer?.from) return nodeBuffer.from(bytes).toString("base64");
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += CHUNK_SIZE) {
    const chunk = bytes.subarray(offset, offset + CHUNK_SIZE);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}
async function serializeFileForBackground(kind, file) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  return {
    kind,
    fileName: file.name,
    fileType: file.type,
    lastModified: file.lastModified,
    base64: bytesToBase64(bytes)
  };
}
function logUploadException(stage) {
  console.error(`[BrassRingAutofill] upload-result ${JSON.stringify({
    stage,
    uploaded: false,
    reason: "exception"
  })}`);
}
function createFailedResumeUploadResult() {
  return {
    uploaded: false,
    parserDetected: false,
    parserReady: false
  };
}
async function uploadViaProfileBuilder(uploadType, file, registerField, markFieldFilled, label, required = true) {
  try {
    if (!file || !(await waitForProfileBuilderIframe(uploadType))) return false;
    const response = await sendToBackground({
      name: "uploadBrassringProfileBuilderFile",
      body: await serializeFileForBackground(uploadType, file)
    });
    if (!response?.success) return false;
    const isUploaded = await waitForCondition(() => isFileUploaded(uploadType, file.name), {
      timeout: 8000,
      interval: 150,
      observeTarget: document.body
    });
    if (!isUploaded) return false;
    registerField({
      label,
      required,
      ...(label === "Cover Letter" ? {
        type: "file"
      } : {})
    });
    markFieldFilled(label);
    await delay(500);
    return true;
  } catch {
    logUploadException(`upload-${uploadType}-profile-builder`);
    return false;
  }
}
async function uploadViaFileInput(uploadType, fileInput, dataTransfer, registerField, markFieldFilled, label, required = true) {
  try {
    if (!fileInput.files) return false;
    const fileName = dataTransfer.files[0]?.name || "";
    fileInput.files = dataTransfer.files;
    dispatchFileInputEvents(fileInput);
    const isUploaded = await waitForCondition(() => isFileUploaded(uploadType, fileName), {
      timeout: 6000,
      interval: 150,
      observeTarget: document.body
    });
    if (!isUploaded) return false;
    registerField({
      label,
      required,
      ...(label === "Cover Letter" ? {
        type: "file"
      } : {})
    });
    markFieldFilled(label);
    await delay(500);
    return true;
  } catch {
    logUploadException(`upload-${uploadType}-direct`);
    return false;
  }
}
export async function uploadResume(resumeUrl, registerField, markFieldFilled) {
  try {
    await removeUploadedFile("resume");
    if (!resumeUrl) return createFailedResumeUploadResult();
    const dataTransfer = await fetchPdfAsBlob(resumeUrl);
    const resumeFile = dataTransfer.files[0];
    const fileInput = await resolveUploadFileInput("resume");
    const parserBaseline = captureBrassringResumeParserBaseline();
    const didUpload = fileInput ? await uploadViaFileInput("resume", fileInput, dataTransfer, registerField, markFieldFilled, BRASSRING_RESUME_LABEL) : await uploadViaProfileBuilder("resume", resumeFile, registerField, markFieldFilled, BRASSRING_RESUME_LABEL);
    if (!didUpload) return createFailedResumeUploadResult();
    const parserResult = await waitForBrassringResumeParsingComplete(parserBaseline);
    return {
      uploaded: true,
      parserDetected: parserResult.parserDetected,
      parserReady: parserResult.parserReady
    };
  } catch (error) {
    if (error instanceof CancelledError || error instanceof SkippedError) throw error;
    logUploadException("upload-resume-orchestration");
    return createFailedResumeUploadResult();
  }
}
export async function uploadCoverLetter(coverLetterParams, registerField, markFieldFilled) {
  await removeUploadedFile("coverLetter");
  if (!coverLetterParams?.coverLetterId) return false;
  const dataTransfer = await fetchCoverLetterPdfAsBlob(coverLetterParams);
  const coverLetterFile = dataTransfer.files[0];
  const fileInput = await resolveUploadFileInput("coverLetter");
  return fileInput ? await uploadViaFileInput("coverLetter", fileInput, dataTransfer, registerField, markFieldFilled, "Cover Letter", isCoverLetterRequired()) : await uploadViaProfileBuilder("coverLetter", coverLetterFile, registerField, markFieldFilled, "Cover Letter", isCoverLetterRequired());
}
function getSectionRows(kind) {
  return Array.from(document.querySelectorAll(COMPOSITE_SECTION_CONFIG[kind].listSelector));
}
function getAddSectionButton(kind) {
  return document.querySelector(COMPOSITE_SECTION_CONFIG[kind].addSelector);
}
function getRemoveSectionButtons(kind) {
  const removeClickToken = COMPOSITE_SECTION_CONFIG[kind].removeClickToken;
  return Array.from(document.querySelectorAll(`a[ng-click*='${removeClickToken}'][ng-click*='remove'], button[ng-click*='${removeClickToken}'][ng-click*='remove']`));
}
function isSectionRowEditable(row) {
  return Array.from(row.querySelectorAll("input:not([type='hidden']):not([type='button']):not([type='submit']), textarea, select")).some(control => !!isElementVisible(control) && !control.disabled && !!control.closest(FIELD_CONTAINER_SELECTOR));
}
function findSectionUpdateButton(kind, index) {
  const row = getSectionRows(kind)[index];
  if (!row) return null;
  const updateClickToken = COMPOSITE_SECTION_CONFIG[kind].updateClickToken;
  const widgetContainer = row.closest(".widgetinner") || row.parentElement;
  const buttons = Array.from((widgetContainer || document).querySelectorAll("a, button"));
  return buttons.find(button => {
    if (!isElementVisible(button)) return false;
    const buttonText = normalizeText([getCleanText(button), button.id, button.getAttribute("aria-label"), button.getAttribute("ng-click"), button.getAttribute("data-ng-click")].filter(Boolean).join(" "));
    return buttonText.includes("update") && buttonText.includes(updateClickToken.toLowerCase());
  }) || buttons.find(button => {
    if (!isElementVisible(button)) return false;
    const buttonText = normalizeText([getCleanText(button), button.id, button.getAttribute("aria-label"), button.getAttribute("ng-click"), button.getAttribute("data-ng-click")].filter(Boolean).join(" "));
    return buttonText.startsWith("update") || buttonText.includes(updateClickToken.toLowerCase());
  }) || null;
}
function findRemoveConfirmButton() {
  const dialogs = Array.from(document.querySelectorAll(".ngdialog-content, .profileWarningDialog")).filter(isElementVisible);
  for (const dialog of dialogs) {
    const dialogText = normalizeText(getCleanText(dialog));
    if (!dialogText.includes("are you sure") || !dialogText.includes("remove")) continue;
    const confirmButton = Array.from(dialog.querySelectorAll("button, a, [role='button']")).find(button => {
      if (!isElementVisible(button)) return false;
      const buttonText = normalizeText([getCleanText(button), button.getAttribute("aria-label"), button.getAttribute("ng-click"), button.getAttribute("data-ng-click")].filter(Boolean).join(" "));
      return buttonText.includes("yes remove it") || buttonText.includes("removeprofiledata");
    });
    if (confirmButton) return confirmButton;
  }
  return null;
}
function confirmRemoveDialog() {
  const confirmButton = findRemoveConfirmButton();
  return !!confirmButton && (clickElement(confirmButton), true);
}
async function waitForSectionRemoved(kind, previousCount) {
  let lastConfirmAt = 0;
  return await waitForCondition(() => {
    if (getSectionRows(kind).length < previousCount) return true;
    const now = Date.now();
    if (now - lastConfirmAt > 150 && confirmRemoveDialog()) lastConfirmAt = now;
    return false;
  }, {
    timeout: 3500,
    interval: 50,
    observeTarget: document.body
  });
}
async function addSection(kind) {
  const addButton = getAddSectionButton(kind);
  if (!addButton) return false;
  const previousCount = getSectionRows(kind).length;
  clickElement(addButton);
  await waitForCondition(() => getSectionRows(kind).length > previousCount, {
    timeout: 2500,
    interval: 100,
    observeTarget: document.body
  });
  await delay(300);
  return getSectionRows(kind).length > previousCount;
}
async function removeLastSection(kind) {
  const removeButtons = getRemoveSectionButtons(kind);
  const lastRemoveButton = removeButtons[removeButtons.length - 1];
  if (!lastRemoveButton) return false;
  const previousCount = getSectionRows(kind).length;
  clickElement(lastRemoveButton);
  await waitForSectionRemoved(kind, previousCount);
  await delay(300);
  return getSectionRows(kind).length < previousCount;
}
export async function openSectionForEdit(kind, index) {
  const row = getSectionRows(kind)[index];
  if (!row) return false;
  if (isSectionRowEditable(row)) return true;
  const updateButton = findSectionUpdateButton(kind, index);
  if (!updateButton) return false;
  clickElement(updateButton);
  await waitForCondition(() => {
    const liveRow = getSectionRows(kind)[index];
    return !!(liveRow && isSectionRowEditable(liveRow));
  }, {
    timeout: 2500,
    interval: 100,
    observeTarget: document.body
  });
  await delay(200);
  const currentRow = getSectionRows(kind)[index];
  return !!(currentRow && isSectionRowEditable(currentRow));
}
export async function ensureSectionCount(kind, targetCount) {
  const clampedCount = Math.max(0, Math.min(targetCount, COMPOSITE_SECTION_CONFIG[kind].maxCount));
  while (getSectionRows(kind).length > clampedCount) {
    const removed = await removeLastSection(kind);
    if (!removed) break;
  }
  while (getSectionRows(kind).length < clampedCount) {
    const added = await addSection(kind);
    if (!added) break;
  }
  return getSectionRows(kind).length;
}
export async function waitForCompositeSectionRows(profileCounts, timeout = 5000) {
  const getRowCounts = () => ({
    educationCount: getSectionRows("education").length,
    employmentCount: getSectionRows("experience").length
  });
  const initialCounts = getRowCounts();
  const isWaitingForEducation = profileCounts.educationCount > 0 && initialCounts.educationCount === 0;
  const isWaitingForEmployment = profileCounts.employmentCount > 0 && initialCounts.employmentCount === 0;
  if (isWaitingForEducation || isWaitingForEmployment) await waitForCondition(() => {
    const currentCounts = getRowCounts();
    return (!isWaitingForEducation || currentCounts.educationCount > 0) && (!isWaitingForEmployment || currentCounts.employmentCount > 0);
  }, {
    timeout,
    interval: 100,
    observeTarget: document.body,
    observerInit: {
      childList: true,
      subtree: true
    }
  });
  const finalCounts = getRowCounts();
  console.info("[BrassRingAutofill] composite-hydration", {
    profileEducationCount: profileCounts.educationCount,
    profileEmploymentCount: profileCounts.employmentCount,
    initialEducationCount: initialCounts.educationCount,
    initialEmploymentCount: initialCounts.employmentCount,
    finalEducationCount: finalCounts.educationCount,
    finalEmploymentCount: finalCounts.employmentCount
  });
  return finalCounts;
}
export async function seedEmptyCompositeSections(profileCounts) {
  let hasSeeded = false;
  for (const [kind, sourceCount] of [["education", profileCounts.educationCount], ["experience", profileCounts.employmentCount]]) {
    const beforeCount = getSectionRows(kind).length;
    if (sourceCount <= 0 || beforeCount > 0) continue;
    const added = await addSection(kind);
    console.info("[BrassRingAutofill] composite-seed", {
      kind,
      sourceCount,
      beforeCount,
      afterCount: getSectionRows(kind).length,
      added
    });
    hasSeeded = hasSeeded || added;
  }
  return hasSeeded;
}
function findSectionDoneButton(kind, index) {
  const config = COMPOSITE_SECTION_CONFIG[kind];
  const doneContainers = Array.from(document.querySelectorAll(config.doneContainerSelector));
  const doneButton = doneContainers[index]?.querySelector("button.primaryButton, button[ng-click*='save'], input[type='button']");
  if (doneButton) return doneButton;
  const rows = getSectionRows(kind);
  const row = rows[index];
  const siblingDoneButton = row?.parentElement?.querySelector("button.primaryButton, button[ng-click*='save'], input[type='button']");
  return siblingDoneButton || Array.from(document.querySelectorAll<HTMLButtonElement | HTMLInputElement>("button, input[type='button']")).filter(button => /done/i.test(getCleanText(button) || button.value || ""))[index] || null;
}
export async function saveSection(kind, index) {
  const doneButton = findSectionDoneButton(kind, index);
  if (doneButton) {
    clickElement(doneButton);
    await delay(500);
  }
}
export async function preFillForm() {
  await waitForCondition(() => document.querySelectorAll(FIELD_CONTAINER_SELECTOR).length > 0, {
    timeout: 3000,
    interval: 100,
    observeTarget: document.body
  });
}
function findSubmitButton() {
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>("button, input[type='button'], input[type='submit'], a"));
  return buttons.find(button => {
    const buttonText = getCleanText(button) || button.value || "";
    return /^(submit|submit application|apply|continue|next|save and continue)$/i.test(buttonText.trim());
  }) || null;
}
export function submitApplication() {
  const submitButton = findSubmitButton();
  if (submitButton) clickElement(submitButton);
}

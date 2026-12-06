var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "buildBrassringFieldFillCandidates",
    () => buildBrassringFieldFillCandidates
  ),
  parcelHelpers.export(
    exports,
    "normalizeBrassringDateValueForInput",
    () => normalizeBrassringDateValueForInput
  ),
  parcelHelpers.export(
    exports,
    "findDependentStateProvinceField",
    () => findDependentStateProvinceField
  ),
  parcelHelpers.export(exports, "getAutocompleteListboxId", () => getAutocompleteListboxId),
  parcelHelpers.export(exports, "findAutocompleteToggle", () => findAutocompleteToggle),
  parcelHelpers.export(
    exports,
    "hasCommittedAutocompleteSelection",
    () => hasCommittedAutocompleteSelection
  ),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillSearchField", () => fillSearchField),
  parcelHelpers.export(exports, "fillMultiselectField", () => fillMultiselectField),
  parcelHelpers.export(exports, "fillRadioGroupField", () => fillRadioGroupField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "BRASSRING_RESUME_LABEL", () => BRASSRING_RESUME_LABEL),
  parcelHelpers.export(
    exports,
    "captureBrassringResumeParserBaseline",
    () => captureBrassringResumeParserBaseline
  ),
  parcelHelpers.export(
    exports,
    "waitForBrassringResumeParsingComplete",
    () => waitForBrassringResumeParsingComplete
  ),
  parcelHelpers.export(
    exports,
    "findVisibleUploadDialogInput",
    () => findVisibleUploadDialogInput
  ),
  parcelHelpers.export(exports, "hasCoverLetterUploadSlot", () => hasCoverLetterUploadSlot),
  parcelHelpers.export(exports, "getResumeUploadState", () => getResumeUploadState),
  parcelHelpers.export(exports, "hasResumeUploadSlot", () => hasResumeUploadSlot),
  parcelHelpers.export(exports, "isCoverLetterRequired", () => isCoverLetterRequired),
  parcelHelpers.export(exports, "getUploadSnapshotValues", () => getUploadSnapshotValues),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter),
  parcelHelpers.export(exports, "openSectionForEdit", () => openSectionForEdit),
  parcelHelpers.export(exports, "ensureSectionCount", () => ensureSectionCount),
  parcelHelpers.export(
    exports,
    "waitForCompositeSectionRows",
    () => waitForCompositeSectionRows
  ),
  parcelHelpers.export(exports, "seedEmptyCompositeSections", () => seedEmptyCompositeSections),
  parcelHelpers.export(exports, "saveSection", () => saveSection),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm),
  parcelHelpers.export(exports, "submitApplication", () => submitApplication);
var _choiceMatch = require("~contents/methods/choice-match"),
  _dayjs = require("dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs),
  _messaging = require("@plasmohq/messaging"),
  _filler = require("~contents/shared/filler"),
  _answer = require("~contents/methods/answer"),
  _cancellation = require("~contents/methods/cancellation"),
  _dom = require("~contents/methods/dom"),
  _observer = require("~contents/methods/observer"),
  _delay = require("~utils/delay");
let IMMERSIVE_TRANSLATE_SELECTOR = ".immersive-translate-target-wrapper, [data-immersive-translate-translation-element-mark]",
  FIELD_CONTAINER_SELECTOR = ".fieldcontain",
  ATTACHMENT_CATEGORY_SELECTOR = "#AttachementCatagory",
  LETTER_OF_RECOMMENDATION_CATEGORY = "Letter of Recommendation",
  COMPOSITE_SECTION_CONFIG = {
    education: {
      addSelector: "#addEdu, a[aria-label*='Education history']",
      listSelector: "ul.educationList, ul[class*='educationList'], ul[aria-label^='Education history']",
      removeClickToken: "addRemoveEducation",
      updateClickToken: "updateEducation",
      doneContainerSelector: ".eduButtonContainer",
      maxCount: 3
    },
    experience: {
      addSelector: "#addExp, a[aria-label*='Work experience']",
      listSelector: "ul.experienceList, ul[class*='experienceList'], ul[aria-label^='Work experience'], ul[aria-label^='Experience']",
      removeClickToken: "addRemoveExperience",
      updateClickToken: "updateExperience",
      doneContainerSelector: ".expButtonContainer, .experienceButtonContainer",
      maxCount: 7
    }
  };
function normalizeText(text) {
  return text.replace(/\s+/g, " ").replace(/[^\p{L}\p{N}\s+#.-]/gu, "").trim().toLowerCase()
}
function getCleanText(element) {
  if (!element) return "";
  let clone = element.cloneNode(true);
  return clone.querySelectorAll(IMMERSIVE_TRANSLATE_SELECTOR).forEach(node => node.remove()),
    (clone.textContent || "").replace(/\s+/g, " ").trim()
}
function toAnswerList(value) {
  let values = Array.isArray(value) ? value : [value];
  return values
    .flatMap(item => Array.isArray(value) ? [String(item ?? "")] : String(item ?? "").split(/[\n,;]/))
    .map(part => part.trim())
    .filter(Boolean)
}
let DEGREE_OPTION_RULES = [
  { pattern: /\b(juris\s+doctor|j\s*d)\b/, optionLabels: ["Juris Doctor"] },
  {
    pattern: /\bprofessional\s+doctorate\b/,
    optionLabels: ["Professional Doctorate"]
  },
  {
    pattern: /\b(ph\s*d|phd|doctorate|doctoral|doctor)\b/,
    optionLabels: ["Doctorate awarded"]
  },
  {
    pattern: /\b(masters?|m\s*s|m\s*sc|msc|m\s*a|mba|m\s*b\s*a|m\s*eng|meng|m\s*se|mse)\b/,
    optionLabels: ["Master's degree"]
  },
  {
    pattern: /\b(bachelors?|b\s*s|b\s*a|b\s*sc|bsc|b\s*eng|beng)\b/,
    optionLabels: ["Bachelor's degree"]
  },
  {
    pattern: /\b(associates?|a\s*s|a\s*a)\b/,
    optionLabels: ["Associate's degree"]
  },
  { pattern: /\bhigh\s+school\b/, optionLabels: ["High School"] },
  {
    pattern: /\bpost\s+graduate\s+certificate\b/,
    optionLabels: ["Post Graduate Certificate"]
  },
  {
    pattern: /\b(no\s+degree|none|no\s+final\s+certificate)\b/,
    optionLabels: ["No final certificate"]
  },
  {
    pattern: /\b(certificate|certification|cert)\b/,
    optionLabels: ["Certificate"]
  },
  { pattern: /\bdiploma\b/, optionLabels: ["Diploma"] }
];
function normalizeDegreeText(value) {
  return normalizeText(String(value ?? "")).replace(/[./_-]+/g, " ").replace(/\s+/g, " ").trim()
}
function isDegreeField(field) {
  return "degree" === normalizeText(String(field?.label ?? ""))
}
function getFieldOptionLabels(field) {
  return Array.isArray(field.options)
    ? field.options
      .map(option => "string" == typeof option
        ? option
        : option && "object" == typeof option && "label" in option && "string" == typeof option.label ? option.label : "")
      .map(label => label.trim())
      .filter(Boolean)
    : []
}
function findMatchingOptionLabel(field, optionLabels) {
  let fieldOptionLabels = getFieldOptionLabels(field);
  if (0 === fieldOptionLabels.length) return null;
  for (let optionLabel of optionLabels) {
    let normalizedLabel = normalizeDegreeText(optionLabel),
      matchedLabel = fieldOptionLabels.find(fieldOptionLabel => normalizeDegreeText(fieldOptionLabel) === normalizedLabel);
    if (matchedLabel) return matchedLabel
  }
  return null
}
function getDegreeOptionLabels(value) {
  let normalizedValue = normalizeDegreeText(value);
  if (!normalizedValue) return [];
  let matchedRule = DEGREE_OPTION_RULES.find(({ pattern: pattern }) => pattern.test(normalizedValue));
  return matchedRule?.optionLabels || []
}
function pushUniqueCandidate(candidates, candidate) {
  let normalizedCandidate = normalizeDegreeText(candidate);
  normalizedCandidate
    && (candidates.some(existingCandidate => normalizeDegreeText(existingCandidate) === normalizedCandidate)
      || candidates.push(candidate))
}
function buildBrassringFieldFillCandidates(field, value) {
  let answers = toAnswerList(value);
  if (!isDegreeField(field)) return answers;
  let candidates = [];
  for (let answer of answers) {
    let degreeLabels = getDegreeOptionLabels(answer);
    0 !== degreeLabels.length
      && pushUniqueCandidate(
        candidates,
        findMatchingOptionLabel(field, degreeLabels) || degreeLabels[0]
      )
  }
  for (let rawAnswer of answers) pushUniqueCandidate(candidates, rawAnswer);
  return candidates
}
function setNativeInputValue(input, value) {
  let prototype = input instanceof HTMLTextAreaElement ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype,
    valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  valueSetter ? valueSetter.call(input, value) : input.value = value
}
function parseDateParts(value) {
  let trimmedValue = value.trim(),
    monthAbbreviations = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"],
    parseMonthName = monthName => {
      let abbreviation = monthName.toLowerCase().replace(/\.$/, "").slice(0, 3),
        monthIndex = monthAbbreviations.indexOf(abbreviation);
      return monthIndex >= 0 ? monthIndex + 1 : 0
    },
    yearFirstMatch = trimmedValue.match(/^((?:19|20)\d{2})[-/.](\d{1,2})(?:[-/.](\d{1,2}))?$/);
  if (yearFirstMatch) return {
    year: Number(yearFirstMatch[1]),
    month: Number(yearFirstMatch[2]),
    day: Number(yearFirstMatch[3] || 1)
  };
  let monthFirstMatch = trimmedValue.match(/^(\d{1,2})[-/.](?:(\d{1,2})[-/.])?((?:19|20)\d{2})$/);
  if (monthFirstMatch) return {
    year: Number(monthFirstMatch[3]),
    month: Number(monthFirstMatch[1]),
    day: Number(monthFirstMatch[2] || 1)
  };
  let monthNameMatch = trimmedValue.match(/^([A-Za-z]+)\.?\s+(?:(0?[1-9]|[12]\d|3[01]),?\s+)?((?:19|20)\d{2})$/);
  if (monthNameMatch) {
    let month = parseMonthName(monthNameMatch[1]);
    if (month > 0) return {
      year: Number(monthNameMatch[3]),
      month: month,
      day: Number(monthNameMatch[2] || 1)
    }
  }
  return null
}
function normalizeBrassringDateValueForInput(input, value) {
  if (!(input instanceof HTMLInputElement)) return value;
  let text = String(value ?? "").trim();
  if (!text) return text;
  let normalizeDateFormat = format => format
      .trim()
      .replace(/m+/gi, monthToken => "M".repeat(monthToken.length))
      .replace(
        /d+/gi,
        dayToken => "D".repeat(dayToken.length)
      )
      .replace(
        /y+/gi,
        yearToken => 2 === yearToken.length ? "YY" : "YYYY"
      ),
    placeholder = input.placeholder?.trim() || "",
    dateFormat = normalizeDateFormat(placeholder),
    isFullDateFormat = !!dateFormat && dateFormat.includes("M") && dateFormat.includes("D") && dateFormat.includes("Y"),
    isMonthYearFormat = !!dateFormat && /^[MY\s./-]+$/.test(dateFormat) && dateFormat.includes("M") && dateFormat.includes("Y"),
    isMonthYearInput = input.classList.contains("monthyear")
      || input.classList.contains("monthYear")
      || input.classList.contains("endmonthYear")
      || input.classList.contains("startmonthYear")
      || input.hasAttribute("custom-month-picker")
      || /year\/month|month\/year/i.test(input.getAttribute("aria-label") || input.getAttribute("name") || input.id || "")
      || isMonthYearFormat;
  if (isFullDateFormat || isMonthYearInput || "date" === input.type) {
    let dateParts = parseDateParts(text);
    if (dateParts) {
      let date = new Date(0);
      if (date.setUTCFullYear(dateParts.year, dateParts.month - 1, dateParts.day),
        date.getUTCFullYear() !== dateParts.year
          || date.getUTCMonth() !== dateParts.month - 1
          || date.getUTCDate() !== dateParts.day)
        throw new _filler.FillError("Invalid calendar date answer")
    }
  }
  if (isFullDateFormat) {
    let parsedParts = parseDateParts(text);
    return parsedParts
      ? (0, _dayjsDefault.default)(`${parsedParts.year}-${String(parsedParts.month).padStart(2, "0")}-${String(parsedParts.day).padStart(2, "0")}`)
        .format(dateFormat)
      : text
  }
  if (!isMonthYearInput) return text;
  let parsedDate = (0, _dayjsDefault.default)(
    text,
    [
      dateFormat, "YYYY-MM-DD", "YYYY-M-D", "YYYY/M/D", "YYYY/MM/DD", "YYYY-MM", "YYYY-M", "YYYY/MM",
      "YYYY/M", "M/YYYY", "MM/YYYY", "M-YYYY", "MM-YYYY", "M.YYYY", "MM.YYYY", "MMM-YYYY", "MMMM-YYYY",
      "MMM YYYY", "MMMM YYYY", "MMM/YYYY", "MMMM/YYYY"
    ].filter(Boolean),
    true
  );
  return parsedDate.isValid()
    ? dateFormat
      ? parsedDate.format(dateFormat)
      : /[A-Za-z]/.test(text) ? parsedDate.format("MMM-YYYY") : parsedDate.format("M/YYYY")
    : text
}
function getBackingSelect(input) {
  let selectId = input.id?.endsWith("-input") ? input.id.slice(0, -6) : "";
  return selectId ? document.getElementById(selectId) : null
}
function getOptionText(option) {
  return getCleanText(option) || option.label || option.value
}
function isSelectableOption(option) {
  let optionText = getOptionText(option).trim().toLowerCase();
  return !!(!option.disabled
    && !option.closest?.("optgroup[disabled]")
    && optionText
    && option.value.trim()
    && !["choose...", "select", "select one", "- select -", "-- select --"].includes(optionText))
}
function stripNumericPrefix(text) {
  return text.replace(/^\d+(?:\.\d+)?\.?\s+/, "").trim()
}
function isChoiceMatch(optionText, candidate) {
  return (0, _choiceMatch.isExactChoiceMatch)(optionText, candidate)
    || (0, _choiceMatch.isExactChoiceMatch)(
      stripNumericPrefix(optionText),
      stripNumericPrefix(candidate)
    )
}
function optionMatchesCandidates(option, candidates) {
  let normalizedCandidates = candidates.map(normalizeText).filter(Boolean),
    optionText = normalizeText(getOptionText(option)),
    optionValue = normalizeText(option.value);
  return normalizedCandidates.some(candidate => !!candidate && (isChoiceMatch(optionText, candidate) || isChoiceMatch(optionValue, candidate)))
}
function findUniqueMatchingOption(select, candidates) {
  let matchedOptions = Array.from(select.options)
    .filter(option => isSelectableOption(option) && optionMatchesCandidates(option, candidates));
  return 1 === matchedOptions.length ? matchedOptions[0] : null
}
function isControlEnabled(control) {
  return false !== control.isConnected
    && !control.disabled
    && !control.matches?.(":disabled")
    && !control.closest?.('[aria-disabled="true"]')
}
function isOptionCommitted(select, option) {
  return isControlEnabled(select)
    && isSelectableOption(option)
    && Array.from(select.options).includes(option)
    && option.selected
    && select.value === option.value
    && select.validity?.valid !== false
}
function findOptionByText(select, text) {
  let normalizedText = normalizeText(text);
  return normalizedText && Array.from(select.options).find(option => normalizeText(getOptionText(option)) === normalizedText)
    || null
}
function isYesNoSelect(select) {
  let optionTexts = Array
    .from(select.options)
    .filter(isSelectableOption)
    .map(option => normalizeText(getOptionText(option)));
  return 2 === optionTexts.length && optionTexts.includes("yes") && optionTexts.includes("no")
}
function resolveLiveSelect(select) {
  if (select.id) {
    let elementById = document.getElementById(select.id);
    if (elementById instanceof HTMLSelectElement) return elementById
  }
  if (select.name && "function" == typeof document.getElementsByName) {
    let selectByName = Array.from(document.getElementsByName(select.name))
      .find(element => element instanceof HTMLSelectElement);
    if (selectByName) return selectByName
  }
  return select
}
function getSelectSnapshot(select) {
  let liveSelect = resolveLiveSelect(select),
    selectedOption = Array.from(liveSelect.options).find(option => option.selected);
  return {
    id: liveSelect.id,
    name: liveSelect.name,
    value: liveSelect.value,
    isConnected: liveSelect.isConnected,
    selectedText: selectedOption ? getOptionText(selectedOption) : "",
    buttonText: liveSelect.id ? getCleanText(document.getElementById(`${liveSelect.id}-button_text`)) : ""
  }
}
function logBrassring(stage, details) {
  console.info(`[BrassRingAutofill] ${stage} ${JSON.stringify(details)}`)
}
async function waitForMatchingOption(select, candidates, timeout = 1500) {
  let matchedOption = findUniqueMatchingOption(select, candidates);
  if (matchedOption) return matchedOption;
  try {
    await (0, _observer.waitForCondition)(
      () => {
        let option = findUniqueMatchingOption(select, candidates);
        return !!(option && !select.disabled)
      },
      { timeout: timeout, interval: 100, observeTarget: document.body }
    )
  } catch {
    return null
  }
  return findUniqueMatchingOption(select, candidates)
}
function getOnlySelectableOption(select) {
  let selectableOptions = Array.from(select.options).filter(isSelectableOption);
  return 1 === selectableOptions.length ? selectableOptions[0] : null
}
function isCountryField(field) {
  return /^country(?:\/region)?$/i.test(field.label.replace(/\s+/g, " ").trim())
}
function isStateProvinceLabel(label) {
  let normalizedLabel = label.replace(/\s+/g, " ").trim().toLowerCase();
  return "state" === normalizedLabel
    || "province" === normalizedLabel
    || "state/province" === normalizedLabel
    || "state province" === normalizedLabel
    || "state/region/province" === normalizedLabel
    || "state region province" === normalizedLabel
    || "state/region/province/county" === normalizedLabel
    || "state region province county" === normalizedLabel
    || "current state" === normalizedLabel
    || "current province" === normalizedLabel
    || "current state/province" === normalizedLabel
    || "current state province" === normalizedLabel
}
function shouldSelectOnlyCountryOption(field, select) {
  return field.required && isCountryField(field) && !!getOnlySelectableOption(select)
}
function getJQuery() {
  return window.jQuery || window.$
}
function getFieldContainerLabel(container) {
  return getCleanText(container.querySelector("label.ListView, label[id$='-label'], label"))
}
function findStateProvinceFields() {
  return Array
    .from(document.querySelectorAll(FIELD_CONTAINER_SELECTOR))
    .filter(container => isElementVisible(container))
    .filter(container => isStateProvinceLabel(getFieldContainerLabel(container)))
}
function getFieldControl(container) {
  let searchInput = container.querySelector("input.ui-search-widget, input.ui-autocomplete-input, input[name^='visible-input-']");
  return searchInput || container.querySelector("select")
}
function normalizeFieldKey(identifier) {
  return identifier
    .replace(/^visible-input-/i, "")
    .replace(
      /(^|[_-])(current|country|region|state|province)(?=([_-]|$))/gi,
      "$1"
    )
    .replace(
      /[_-]{2,}/g,
      "_"
    )
    .replace(
      /^[_-]+|[_-]+$/g,
      ""
    )
    .toLowerCase()
}
function getFieldKeys(container) {
  let control = getFieldControl(container),
    select = control instanceof HTMLInputElement
      ? getBackingSelect(control)
      : control instanceof HTMLSelectElement ? control : null,
    identifiers = [control?.id, control?.getAttribute("name") || "", select?.id || "", select?.getAttribute("name") || ""].filter(Boolean);
  return Array.from(new Set(identifiers.map(normalizeFieldKey).filter(key => key.length > 0)))
}
function findDependentStateProvinceField(countryContainer) {
  let stateFields = findStateProvinceFields();
  if (0 === stateFields.length) return null;
  let countryKeys = getFieldKeys(countryContainer);
  if (countryKeys.length > 0) {
    let matchedStateField = stateFields.find(stateField => {
      let stateKeys = getFieldKeys(stateField);
      return stateKeys.some(key => countryKeys.includes(key))
    });
    if (matchedStateField) return matchedStateField
  }
  let visibleContainers = Array.from(document.querySelectorAll(FIELD_CONTAINER_SELECTOR))
      .filter(container => isElementVisible(container)),
    countryIndex = visibleContainers.indexOf(countryContainer);
  if (countryIndex >= 0) {
    let nextStateField = visibleContainers.slice(countryIndex + 1)
      .find(container => isStateProvinceLabel(getFieldContainerLabel(container)));
    if (nextStateField) return nextStateField
  }
  return stateFields[0] || null
}
function getFieldContainer(field) {
  let input = field.$input;
  return input instanceof HTMLElement ? input.closest(FIELD_CONTAINER_SELECTOR) : null
}
async function waitForDependentStateProvinceField(field) {
  if (!isCountryField(field)) return;
  let countryContainer = getFieldContainer(field);
  try {
    await (0, _observer.waitForCondition)(
      () => {
        let stateField = countryContainer ? findDependentStateProvinceField(countryContainer) : findStateProvinceFields()[0] || null;
        if (!stateField) return true;
        let control = getFieldControl(stateField);
        if (!control || control.disabled) return false;
        if (control instanceof HTMLSelectElement) return getSelectOptions(control).length > 0;
        let backingSelect = getBackingSelect(control);
        return backingSelect ? !backingSelect.disabled && getSelectOptions(backingSelect).length > 0 : !control.disabled
      },
      { timeout: 2e3, interval: 100, observeTarget: document.body }
    )
  } catch {}
  await (0, _delay.delay)(200)
}
function triggerInputChange(element) {
  (0, _dom.triggerEvents)(element, ["input", "change"])
}
function clickElement(element) {
  element.scrollIntoView({ block: "center", inline: "nearest" }),
    (0, _dom.triggerEvents)(element, ["mousedown", "mouseup", "click"])
}
function isElementVisible(element) {
  if (!(element instanceof HTMLElement)) return false;
  let current = element;
  for (; current && current !== document.body;) {
    let style = window.getComputedStyle(current);
    if ("none" === style.display || "hidden" === style.visibility || "true" === current.getAttribute("aria-hidden"))
      return false;
    current = current.parentElement
  }
  return true
}
function getAutocompleteListboxId(input) {
  return input.getAttribute("aria-owns") || input.getAttribute("aria-controls") || (input.id ? `${input.id}_listbox` : "")
}
function getAutocompleteListbox(input) {
  let listboxId = getAutocompleteListboxId(input);
  if (listboxId) {
    let listbox = document.getElementById(listboxId);
    if (listbox) return listbox
  }
  return document.querySelector(".ui-autocomplete.ui-front, ul.ui-autocomplete, [role='listbox']")
}
function getAutocompleteOptions(input) {
  let listbox = getAutocompleteListbox(input);
  if (!listbox) return [];
  let items = Array.from(listbox.querySelectorAll("li.ui-menu-item, .ui-menu-item-wrapper, [role='option'], li")),
    seen = new Set,
    options = [];
  for (let item of items) {
    let optionElement = item.querySelector(".ui-menu-item-wrapper") || item,
      optionText = getCleanText(optionElement);
    !optionText || seen.has(optionElement) || (seen.add(optionElement), options.push(optionElement))
  }
  return options
}
function findAutocompleteToggle(input) {
  return input.closest(FIELD_CONTAINER_SELECTOR)
      ?.querySelector(".ui-icon-triangle-1-s, [ng-click*='blanketSearch']")
    || null
}
async function waitForAutocompleteOptions(input, timeout, candidates = []) {
  let normalizedCandidates = candidates.map(normalizeText).filter(Boolean);
  try {
    return await (0, _observer.waitForCondition)(
      () => {
        let options = getAutocompleteOptions(input);
        return 0 !== options.length
          && (0 === normalizedCandidates.length
            || options.some(option => {
              let optionText = normalizeText(getCleanText(option));
              return normalizedCandidates.some(candidate => isChoiceMatch(optionText, candidate)
                || (0, _choiceMatch.isExactChoiceMatch)(optionText, candidate)
                || (0, _choiceMatch.isExactChoiceMatch)(candidate, optionText))
            }))
      },
      { timeout: timeout, interval: 100, observeTarget: document.body }
    ),
      true
  } catch {
    return false
  }
}
async function waitForAutocompleteListboxVisible(input, timeout) {
  try {
    return await (0, _observer.waitForCondition)(
      () => {
        let listbox = getAutocompleteListbox(input);
        return !!(listbox && isElementVisible(listbox))
      },
      { timeout: timeout, interval: 100, observeTarget: document.body }
    ),
      true
  } catch {
    return false
  }
}
function typeSearchText(input, text) {
  input.focus(),
    setNativeInputValue(input, ""),
    triggerInputChange(input),
    setNativeInputValue(input, text),
    input.dispatchEvent(new Event("input", { bubbles: true, composed: true })),
    input.dispatchEvent(new KeyboardEvent("keydown", { key: text.slice(-1) || "ArrowDown", bubbles: true })),
    input.dispatchEvent(new KeyboardEvent("keyup", { key: text.slice(-1) || "ArrowDown", bubbles: true })),
    input.dispatchEvent(new Event("change", { bubbles: true, composed: true }))
}
async function openAutocompleteWithQuery(input, query) {
  input.focus(),
    input.dispatchEvent(new FocusEvent("focusin", { bubbles: true })),
    await (0, _delay.delay)(50),
    typeSearchText(input, query),
    await (0, _delay.delay)(50);
  let jquery = window.jQuery || window.$,
    backingSelect = getBackingSelect(input);
  try {
    jquery?.fn?.autocomplete && jquery(input).autocomplete("search", query)
  } catch {}
  if (backingSelect && await waitForMatchingOption(backingSelect, [query], 1200),
    await waitForAutocompleteListboxVisible(input, 1200),
    await waitForAutocompleteOptions(input, 2500, [query])) return true;
  let toggle = findAutocompleteToggle(input);
  if (!toggle) return false;
  clickElement(toggle),
    await (0, _delay.delay)(150),
    input.focus(),
    typeSearchText(input, query),
    await (0, _delay.delay)(50);
  try {
    jquery?.fn?.autocomplete && jquery(input).autocomplete("search", query)
  } catch {}
  if (backingSelect && await waitForMatchingOption(backingSelect, [query], 1200),
    await waitForAutocompleteListboxVisible(input, 1200),
    await waitForAutocompleteOptions(input, 1500, [query])) return true;
  try {
    jquery?.fn?.autocomplete && jquery(input).autocomplete("search", "")
  } catch {}
  return await waitForAutocompleteListboxVisible(input, 1200),
    await waitForAutocompleteOptions(input, 1500, [query])
}
async function selectAutocompleteOption(input, candidates, options = {}) {
  let{ allowFirstFallback: allowFirstFallback = true, allowSubstringMatch: allowSubstringMatch = true } = options;
  for (let candidate of candidates) {
    let hasOptions = await openAutocompleteWithQuery(input, candidate);
    if (!hasOptions) continue;
    let autocompleteOptions = getAutocompleteOptions(input);
    if (0 === autocompleteOptions.length) continue;
    let normalizedCandidate = normalizeText(candidate),
      matchedOption = autocompleteOptions.find(option => normalizeText(getCleanText(option)) === normalizedCandidate)
        || (allowSubstringMatch
          ? autocompleteOptions.find(option => {
            let optionText = normalizeText(getCleanText(option));
            return (0, _choiceMatch.isExactChoiceMatch)(optionText, normalizedCandidate)
          })
          : null)
        || (allowFirstFallback ? autocompleteOptions[0] : null);
    if (!matchedOption) {
      closeAutocomplete(input);
      continue
    }
    return clickElement(matchedOption), await (0, _delay.delay)(250), true
  }
  return input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
    input.blur(),
    false
}
function closeAutocomplete(input) {
  let jquery = getJQuery();
  try {
    jquery?.fn?.autocomplete && jquery(input).autocomplete("close")
  } catch {}
  input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
    input.dispatchEvent(new KeyboardEvent("keyup", { key: "Escape", bubbles: true })),
    input.blur()
}
function getSelectMenuButton(select) {
  return select.id ? document.getElementById(`${select.id}-button`) : null
}
function getSelectMenu(select) {
  let button = getSelectMenuButton(select),
    menuId = button?.getAttribute("aria-owns") || button?.getAttribute("aria-controls") || (select.id ? `${select.id}-menu` : "");
  return menuId ? document.getElementById(menuId) : null
}
function getSelectMenuItems(select) {
  let menu = getSelectMenu(select);
  if (!menu) return [];
  let items = Array.from(menu.querySelectorAll("li.ui-menu-item, .ui-menu-item-wrapper, [role='option'], li")),
    seen = new Set,
    menuItems = [];
  for (let item of items) {
    let itemElement = item.querySelector(".ui-menu-item-wrapper") || item,
      itemText = getCleanText(itemElement);
    !itemText || seen.has(itemElement) || (seen.add(itemElement), menuItems.push(itemElement))
  }
  return menuItems
}
function menuItemMatchesOption(menuItem, option, candidates) {
  let optionValue = option.value,
    ariaLabel = option.getAttribute("aria-label") || "",
    matchTexts = [getOptionText(option), optionValue, ariaLabel, ...candidates].map(normalizeText).filter(Boolean),
    menuItemText = normalizeText(getCleanText(menuItem));
  return matchTexts.some(matchText => menuItemText === matchText)
}
function refreshSelectMenu(select) {
  let jquery = getJQuery();
  try {
    jquery?.fn?.selectmenu && jquery(select).selectmenu("refresh")
  } catch {}
}
function setNativeSelectOption(select, option) {
  select.focus(),
    option.selected = true,
    select.value = option.value,
    triggerInputChange(select);
  let jquery = getJQuery();
  try {
    jquery?.(select).trigger?.("change")
  } catch {}
  refreshSelectMenu(select), select.blur()
}
function closeSelectMenu(select) {
  let button = getSelectMenuButton(select), jquery = getJQuery();
  try {
    jquery?.fn?.selectmenu && jquery(select).selectmenu("close")
  } catch {}
  button?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
    button?.dispatchEvent(new KeyboardEvent("keyup", { key: "Escape", bubbles: true })),
    button?.blur()
}
async function clickSelectMenuOption(select, option, candidates) {
  let button = getSelectMenuButton(select);
  if (!button) return false;
  let isBinarySelect = isYesNoSelect(select) && candidates.some(candidate => /^(yes|no)$/i.test(candidate));
  clickElement(button),
    await (0, _observer.waitForCondition)(
      () => getSelectMenuItems(select).length > 0,
      { timeout: 1500, interval: 100, observeTarget: document.body }
    );
  let targetItem = getSelectMenuItems(select).find(menuItem => menuItemMatchesOption(menuItem, option, candidates));
  return targetItem
    ? (clickElement(targetItem),
      await (0, _delay.delay)(250),
      isBinarySelect
        && logBrassring("binary-select-menu-click-readback", {
          select: getSelectSnapshot(select),
          match: { value: option.value, text: getOptionText(option) },
          targetConnected: targetItem.isConnected
        }),
      select.value !== option.value ? setNativeSelectOption(select, option) : refreshSelectMenu(select),
      closeSelectMenu(select),
      isBinarySelect
        && logBrassring("binary-select-native-readback", {
          select: getSelectSnapshot(select),
          match: { value: option.value, text: getOptionText(option) }
        }),
      true)
    : (isBinarySelect
      && logBrassring("binary-select-menu-target-missing", {
        select: getSelectSnapshot(select),
        match: { value: option.value, text: getOptionText(option) },
        menuOptions: getSelectMenuItems(select).map(getCleanText)
      }),
      closeSelectMenu(select),
      false)
}
async function selectOptionByCandidates(select, candidates) {
  if (!isControlEnabled(select)) return false;
  let matchedOption = findUniqueMatchingOption(select, candidates);
  if (!matchedOption) return false;
  let didClickMenuOption = await clickSelectMenuOption(select, matchedOption, candidates);
  return didClickMenuOption
    ? (await (0, _delay.delay)(150),
      isOptionCommitted(select, matchedOption))
    : !!(isControlEnabled(select) && isSelectableOption(matchedOption))
      && (setNativeSelectOption(select, matchedOption),
        await (0, _delay.delay)(150),
        isOptionCommitted(select, matchedOption))
}
function getFieldSelect(field) {
  return field.$input instanceof HTMLSelectElement
    ? field.$input
    : field.$input instanceof HTMLInputElement ? getBackingSelect(field.$input) : null
}
function findLiveSelectByLabel(field) {
  let normalizedLabel = normalizeText(String(field.label || ""));
  if (!normalizedLabel || "function" != typeof document.querySelectorAll) return null;
  let selects = Array
    .from(document.querySelectorAll(FIELD_CONTAINER_SELECTOR))
    .filter(container => normalizeText(getFieldContainerLabel(container)) === normalizedLabel)
    .flatMap(container => Array.from(container.querySelectorAll("select")).filter(select => !select.disabled));
  return 1 === selects.length ? selects[0] : null
}
function resolveFieldSelect(field) {
  let selectByLabel = findLiveSelectByLabel(field);
  if (selectByLabel) return selectByLabel;
  let fieldSelect = getFieldSelect(field);
  return fieldSelect ? resolveLiveSelect(fieldSelect) : null
}
function fieldHasMatchingOption(field, candidates) {
  return !!Array.isArray(field.options)
    && field.options.some(option => candidates.some(candidate => isChoiceMatch(String(option || ""), candidate)))
}
function hasYesNoCandidate(candidates) {
  return candidates.some(candidate => /^(yes|no)$/i.test(candidate.trim()))
}
function isYesNoField(field) {
  if (!Array.isArray(field.options)) return false;
  let optionLabels = field.options.map(option => normalizeText(String(option || ""))).filter(Boolean);
  return 2 === optionLabels.length && optionLabels.includes("yes") && optionLabels.includes("no")
}
async function waitForFieldSelect(field, candidates, timeout = 1500) {
  let select = resolveFieldSelect(field),
    isBinary = hasYesNoCandidate(candidates) || isYesNoField(field);
  if (isBinary) {
    let ruleInput = field.$input;
    logBrassring("binary-select-live-resolve", {
      label: field.label,
      candidates: candidates,
      extractedOptions: Array.isArray(field.options) ? field.options : [],
      ruleInput: ruleInput instanceof HTMLElement
        ? {
          tagName: ruleInput.tagName,
          id: ruleInput.id,
          name: ruleInput.getAttribute("name") || "",
          isConnected: ruleInput.isConnected
        }
        : null,
      resolved: select ? getSelectSnapshot(select) : null
    })
  }
  return select && findUniqueMatchingOption(select, candidates)
    || !fieldHasMatchingOption(field, candidates) && !hasYesNoCandidate(candidates)
    || await (0, _observer.waitForCondition)(
      () => {
        let liveSelect = resolveFieldSelect(field);
        return !!liveSelect && (select = liveSelect,
          !!(!liveSelect.disabled && findUniqueMatchingOption(liveSelect, candidates)))
      },
      { timeout: timeout, interval: 50, observeTarget: document.body }
    ),
    select
}
function commitSelectOptionToInput(input, select, candidates) {
  let matchedOption = findUniqueMatchingOption(select, candidates);
  return !!matchedOption
    && (setNativeSelectOption(select, matchedOption),
      setNativeInputValue(input, getOptionText(matchedOption)),
      triggerInputChange(input),
      true)
}
function inputMatchesOption(input, option, candidates) {
  let inputText = normalizeText(input.value),
    optionText = normalizeText(getOptionText(option)),
    matchTexts = [getOptionText(option), option.value, ...candidates].map(normalizeText).filter(Boolean);
  return !!inputText
    && matchTexts.some(matchText => isChoiceMatch(inputText, matchText)
      || isChoiceMatch(matchText, inputText)
      || (0, _choiceMatch.isExactChoiceMatch)(inputText, matchText)
      || (0, _choiceMatch.isExactChoiceMatch)(matchText, inputText)
      || inputText === optionText)
}
function getCommittedAutocompleteOption(input, select, candidates) {
  let matchedOption = findUniqueMatchingOption(select, candidates);
  return matchedOption && select.value === matchedOption.value && inputMatchesOption(input, matchedOption, candidates)
    ? matchedOption
    : null
}
function hasCommittedAutocompleteSelection(input, select, candidates) {
  return !!getCommittedAutocompleteOption(input, select, candidates)
}
async function waitForCommittedAutocompleteOption(input, select, candidates, timeout = 800) {
  let committedOption = getCommittedAutocompleteOption(input, select, candidates);
  if (committedOption) return committedOption;
  try {
    await (0, _observer.waitForCondition)(
      () => !!getCommittedAutocompleteOption(input, select, candidates),
      { timeout: timeout, interval: 50, observeTarget: document.body }
    )
  } catch {
    return null
  }
  return getCommittedAutocompleteOption(input, select, candidates)
}
function setInputValueAndNotify(input, value) {
  setNativeInputValue(input, value),
    triggerInputChange(input),
    input.dispatchEvent(new Event("change", { bubbles: true, composed: true }))
}
async function selectBackingOptionForInput(input, select, candidates, timeout = 2e3) {
  let matchedOption = await waitForMatchingOption(select, candidates, timeout);
  return !!matchedOption
    && (setNativeSelectOption(select, matchedOption),
      input.focus(),
      setInputValueAndNotify(input, getOptionText(matchedOption)),
      input.blur(),
      true)
}
async function fillInputTextField(input, value) {
  let isEditable = () => !!input
    && input.isConnected
    && !input.disabled
    && !input.matches(":disabled")
    && !input.readOnly
    && "true" !== input.getAttribute("aria-disabled");
  if (!isEditable()) return false;
  let normalizedValue = normalizeBrassringDateValueForInput(input, value),
    probeInput = input.cloneNode(false);
  return setNativeInputValue(probeInput, normalizedValue),
    ("" === normalizedValue
        || probeInput.value === normalizedValue
          && !!probeInput.validity.valid
          && (!(probeInput.maxLength >= 0) || !(normalizedValue.length > probeInput.maxLength)))
      && (input.focus(),
        input.dispatchEvent(new FocusEvent("focusin", { bubbles: true })),
        await (0, _delay.delay)(50),
        !!isEditable()
          && (setNativeInputValue(input, ""),
            triggerInputChange(input),
            await (0, _delay.delay)(50),
            !!isEditable()
              && (setNativeInputValue(input, normalizedValue),
                input.dispatchEvent(new Event("input", { bubbles: true, composed: true })),
                input.dispatchEvent(new Event("change", { bubbles: true, composed: true })),
                await (0, _delay.delay)(100),
                input.dispatchEvent(new FocusEvent("focusout", { bubbles: true })),
                input.blur(),
                await (0, _delay.delay)(100),
                isEditable()
                  && "true" !== input.getAttribute("aria-invalid")
                  && input.validity?.valid !== false
                  && input.value === normalizedValue)))
}
async function fillSelectField(field, value) {
  let candidates = buildBrassringFieldFillCandidates(field, value);
  if (0 === candidates.length) return;
  let input = field.$input,
    select = await waitForFieldSelect(field, candidates),
    isBinarySelect = !!(select
      && isYesNoSelect(select)
      && (candidates.some(candidate => /^(yes|no)$/i.test(candidate)) || isYesNoField(field)));
  if (isBinarySelect && select) {
    let matchedOption = findUniqueMatchingOption(select, candidates);
    logBrassring("binary-select-fill-start", {
      label: field.label,
      candidates: candidates,
      match: matchedOption ? { value: matchedOption.value, text: getOptionText(matchedOption) } : null,
      select: getSelectSnapshot(select)
    })
  }
  if (input instanceof HTMLInputElement) {
    let didSelectAutocomplete = await selectAutocompleteOption(input, candidates, { allowFirstFallback: false });
    if (didSelectAutocomplete) {
      if (select) {
        let committedOption = await waitForCommittedAutocompleteOption(input, select, candidates);
        if (!committedOption
          && commitSelectOptionToInput(input, select, candidates)
          && (committedOption = await waitForCommittedAutocompleteOption(input, select, candidates)),
          !committedOption) {
          let didSelectNative = await selectOptionByCandidates(select, candidates);
          if (didSelectNative) {
            let nativeOption = findUniqueMatchingOption(select, candidates);
            nativeOption
              && (setNativeInputValue(input, getOptionText(nativeOption)),
                triggerInputChange(input),
                committedOption = await waitForCommittedAutocompleteOption(input, select, candidates))
          }
        }
        if (!committedOption) throw new _filler.FillError(`(Select) Option click did not commit for "${field.label}"`)
      }
      closeAutocomplete(input),
        await waitForDependentStateProvinceField(field);
      return
    }
    if (select) {
      let didSelectFallback = await selectOptionByCandidates(select, candidates);
      if (didSelectFallback) {
        let fallbackOption = findUniqueMatchingOption(select, candidates);
        fallbackOption && (setNativeInputValue(input, getOptionText(fallbackOption)),
          triggerInputChange(input)),
          closeAutocomplete(input),
          await waitForDependentStateProvinceField(field);
        return
      }
    }
  }
  if (select) {
    let didSelect = await selectOptionByCandidates(select, candidates);
    if (didSelect) {
      isBinarySelect
        && logBrassring("binary-select-fill-readback", {
          label: field.label,
          candidates: candidates,
          select: getSelectSnapshot(select)
        }),
        await waitForDependentStateProvinceField(field);
      return
    }
  }
  if (isBinarySelect
    && select
    && logBrassring("binary-select-fill-no-match", {
      label: field.label,
      candidates: candidates,
      select: getSelectSnapshot(select)
    }),
    select && shouldSelectOnlyCountryOption(field, select)) {
    let onlyOption = getOnlySelectableOption(select);
    if (onlyOption && await selectOptionByCandidates(select, [getOptionText(onlyOption)])) {
      input instanceof HTMLInputElement
        && (setNativeInputValue(input, candidates[0] || getOptionText(onlyOption)),
          triggerInputChange(input)),
        await waitForDependentStateProvinceField(field);
      return
    }
  }
  throw new _filler.FillError(`(Select) Option not found for "${field.label}"`)
}
async function fillSearchField(field, value) {
  let candidates = buildBrassringFieldFillCandidates(field, value);
  if (0 === candidates.length) return;
  let input = field.$input,
    backingSelect = getBackingSelect(input),
    didSelectAutocomplete = await selectAutocompleteOption(input, candidates, { allowFirstFallback: false });
  if (didSelectAutocomplete) {
    if (!backingSelect) throw new _filler.FillError(`(Search) Missing backing select for "${field.label}"`);
    let committedOption = await waitForCommittedAutocompleteOption(input, backingSelect, candidates);
    if (!committedOption
      && commitSelectOptionToInput(input, backingSelect, candidates)
      && (committedOption = await waitForCommittedAutocompleteOption(input, backingSelect, candidates)),
      !committedOption) {
      let didSelectBacking = await selectBackingOptionForInput(input, backingSelect, candidates);
      didSelectBacking && (committedOption = await waitForCommittedAutocompleteOption(input, backingSelect, candidates))
    }
    if (!committedOption) throw new _filler.FillError(`(Search) Option click did not commit for "${field.label}"`);
    closeAutocomplete(input),
      await waitForDependentStateProvinceField(field);
    return
  }
  if (backingSelect) {
    let didSelectFallback = await selectBackingOptionForInput(input, backingSelect, candidates);
    if (didSelectFallback) {
      let fallbackCommittedOption = await waitForCommittedAutocompleteOption(input, backingSelect, candidates);
      if (!fallbackCommittedOption) throw new _filler.FillError(`(Search) Select fallback did not commit for "${field.label}"`);
      closeAutocomplete(input),
        await waitForDependentStateProvinceField(field);
      return
    }
  }
  throw new _filler.FillError(`(Search) Option not found for "${field.label}"`)
}
function getMultiselectSelections(container) {
  return Array
    .from(container.querySelectorAll(".selectionList li, [id$='_selection-list'] li"))
    .map(getCleanText)
    .filter(Boolean)
}
function findAddButton(input) {
  return input.closest(FIELD_CONTAINER_SELECTOR)
      ?.querySelector("a.addbutton, button.addbutton, [ng-click*='addButtonClickHandler']")
    || null
}
async function addMultiselectOption(input, select, option, addButton, container) {
  let optionText = getOptionText(option);
  input.focus(),
    setNativeInputValue(input, optionText),
    triggerInputChange(input),
    option.selected = true,
    select.dispatchEvent(new Event("change", { bubbles: true }));
  let jquery = getJQuery();
  try {
    jquery?.(select).trigger?.("change")
  } catch {}
  if (!addButton) return true;
  if (clickElement(addButton), !container) return await (0, _delay.delay)(100), true;
  try {
    await (0, _observer.waitForCondition)(
      () => getMultiselectSelections(container)
        .some(selectedText => (0, _answer.isMatched)(selectedText, optionText)),
      { timeout: 600, interval: 50, observeTarget: container }
    )
  } catch {
    return false
  }
  return true
}
async function fillMultiselectField(field, value) {
  let candidates = toAnswerList(value).slice(0, 20);
  if (0 === candidates.length) return;
  let input = field.$input, backingSelect = getFieldSelect(field);
  if (input instanceof HTMLSelectElement) {
    let normalizedCandidates = candidates.map(normalizeText),
      candidateSet = new Set(normalizedCandidates);
    for (let option of Array.from(input.options))
      option.selected = candidateSet.has(normalizeText(getOptionText(option)));
    console.info(`[BrassRingAutofill] skills-native-select ${JSON.stringify({
      candidateCount: candidates.length,
      selectedCount: Array.from(input.options).filter(option => option.selected).length
    })}`),
      triggerInputChange(input),
      await (0, _delay.delay)(150);
    return
  }
  if (!(input instanceof HTMLInputElement)) return;
  let container = input.closest(FIELD_CONTAINER_SELECTOR),
    addButton = findAddButton(input);
  for (let candidate of candidates) {
    let isAlreadySelected = !!container
      && getMultiselectSelections(container)
        .some(selectedText => (0, _answer.isMatched)(selectedText, candidate));
    if (isAlreadySelected) continue;
    let matchedOption = backingSelect ? findOptionByText(backingSelect, candidate) : null;
    if (matchedOption) {
      let didAdd = await addMultiselectOption(input, backingSelect, matchedOption, addButton, container);
      if (didAdd) continue
    }
    let didSelectAutocomplete = await selectAutocompleteOption(
      input,
      [candidate],
      { allowFirstFallback: false, allowSubstringMatch: false }
    );
    !didSelectAutocomplete
      && matchedOption
      && (setNativeInputValue(input, getOptionText(matchedOption)),
        triggerInputChange(input),
        matchedOption.selected = true,
        backingSelect?.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(100)),
      didSelectAutocomplete || matchedOption || (setNativeInputValue(input, candidate),
        triggerInputChange(input)),
      addButton && (clickElement(addButton), await (0, _delay.delay)(300)),
      console.info(`[BrassRingAutofill] skills-candidate-result ${JSON.stringify({
        candidate: candidate,
        result: didSelectAutocomplete || matchedOption ? "exact-match-add" : "raw-add",
        addButtonFound: !!addButton
      })}`)
  }
  closeAutocomplete(input)
}
function getChoiceLabel(input) {
  let label = input.id ? document.querySelector(`label[for="${input.id}"]`) : null;
  return getCleanText(label) || getCleanText(input.closest("label")) || getCleanText(input.nextElementSibling) || input.value
}
function isAffirmativeAnswer(answer) {
  let normalizedAnswer = normalizeText(answer);
  return ["yes", "true", "checked", "agree", "i agree"].some(keyword => (0, _choiceMatch.isExactChoiceMatch)(normalizedAnswer, keyword))
}
function isNegativeAnswer(answer) {
  let normalizedAnswer = normalizeText(answer);
  return ["no", "false", "unchecked", "not checked"].some(keyword => (0, _choiceMatch.isExactChoiceMatch)(normalizedAnswer, keyword))
}
function findChoiceByLabel(inputs, label) {
  return inputs.find(input => [getChoiceLabel(input), input.value].some(text => isChoiceMatch(text, label)))
}
function resolveYesNoRadio(radios, candidates) {
  let yesRadio = findChoiceByLabel(radios, "Yes"),
    noRadio = findChoiceByLabel(radios, "No");
  if (!yesRadio || !noRadio) return;
  let wantsYes = candidates.some(candidate => ["yes", "true", "y", "1"].some(keyword => (0, _choiceMatch.isExactChoiceMatch)(candidate, keyword))),
    wantsNo = candidates.some(candidate => ["no", "false", "n", "0"].some(keyword => (0, _choiceMatch.isExactChoiceMatch)(candidate, keyword)));
  if (wantsYes !== wantsNo) return wantsYes ? yesRadio : noRadio
}
function getCheckboxClickTargets(checkbox) {
  let targets = [checkbox],
    addTarget = target => {
      target instanceof HTMLElement && !targets.includes(target) && targets.push(target)
    },
    labelFor = checkbox.id ? document.querySelector(`label[for="${checkbox.id}"]`) : null,
    wrappingLabel = checkbox.closest("label"),
    wrapper = checkbox.closest(".ui-checkbox, .checkbox, li"),
    pseudoCheckbox = wrapper?.querySelector(".pseudocheckbox, [role='checkbox']")
      || checkbox.parentElement?.querySelector(".pseudocheckbox, [role='checkbox']"),
    nextSibling = checkbox.nextElementSibling,
    previousSibling = checkbox.previousElementSibling,
    fieldLabel = checkbox.closest(".fieldcontain")?.querySelector("label");
  return [labelFor, wrappingLabel, pseudoCheckbox, nextSibling, previousSibling, fieldLabel].forEach(addTarget),
    targets
}
function getRadioClickTargets(radio) {
  let targets = [],
    addTarget = target => {
      target instanceof HTMLElement && !targets.includes(target) && targets.push(target)
    },
    radioWrapper = radio.closest(".ui-radio"),
    pseudoRadio = radioWrapper?.querySelector(".pseudoradio, [role='radio']")
      || radio.parentElement?.querySelector(".pseudoradio, [role='radio']"),
    labelFor = radio.id ? document.querySelector(`label[for="${radio.id}"]`) : null,
    labels = Array.from(radio.labels || []);
  return labels.forEach(addTarget),
    addTarget(labelFor),
    addTarget(radioWrapper?.querySelector("label")),
    addTarget(pseudoRadio),
    addTarget(radio.nextElementSibling),
    addTarget(radioWrapper),
    addTarget(radio),
    targets
}
async function checkRadio(radio) {
  if (isControlEnabled(radio) && !radio.checked)
    for (let target of (radio.scrollIntoView({ block: "center", inline: "nearest" }),
      radio.focus(),
      getRadioClickTargets(radio))) {
      if (!isControlEnabled(radio)) return;
      if (clickElement(target),
        target.click(),
        await (0, _delay.delay)(150),
        radio.checked) {
        triggerInputChange(radio);
        return
      }
    }
}
async function setCheckboxChecked(checkbox, shouldCheck) {
  if (isControlEnabled(checkbox) && checkbox.checked !== shouldCheck) {
    for (let target of (checkbox.scrollIntoView({ block: "center", inline: "nearest" }),
      checkbox.focus(),
      getCheckboxClickTargets(checkbox))) {
      if (!isControlEnabled(checkbox)) return;
      if (target.click(),
        await (0, _delay.delay)(150),
        checkbox.checked === shouldCheck) {
        triggerInputChange(checkbox);
        return
      }
    }
    isControlEnabled(checkbox)
      && (checkbox.checked = shouldCheck,
        checkbox.dispatchEvent(new Event("input", { bubbles: true, composed: true })),
        checkbox.dispatchEvent(new Event("change", { bubbles: true, composed: true })),
        await (0, _delay.delay)(100))
  }
}
async function fillRadioGroupField(field, value) {
  let candidates = toAnswerList(value);
  if (0 === candidates.length) return false;
  let radios = Array.from(field.$radioParent.querySelectorAll("input[type='radio']"));
  if (0 === radios.length) return false;
  let matchedRadios = radios.filter(radio => {
    let radioLabel = getChoiceLabel(radio), radioValue = radio.value;
    return candidates.some(candidate => isChoiceMatch(radioLabel, candidate) || isChoiceMatch(radioValue, candidate))
  });
  if (matchedRadios.length > 1) return false;
  let targetRadio = matchedRadios[0] || resolveYesNoRadio(radios, candidates);
  return !!(targetRadio && isControlEnabled(targetRadio))
    && (targetRadio.checked || await checkRadio(targetRadio),
      await (0, _delay.delay)(100),
      isControlEnabled(targetRadio) && targetRadio.checked)
}
async function fillCheckboxField(field, value) {
  let candidates = toAnswerList(value);
  if (0 === candidates.length) return false;
  let checkboxes = field.$checkboxs;
  if (0 === checkboxes.length) return false;
  if (1 === checkboxes.length) {
    if (!isControlEnabled(checkboxes[0])) return false;
    let shouldCheck = candidates.some(candidate => isAffirmativeAnswer(candidate)
        || (0, _answer.isMatched)(field.label, candidate)
        || (0, _choiceMatch.isExactChoiceMatch)(normalizeText(candidate), normalizeText(field.label))),
      shouldUncheck = candidates.some(isNegativeAnswer);
    return (!shouldCheck || !shouldUncheck)
      && (!!shouldCheck || !!shouldUncheck)
      && (await setCheckboxChecked(checkboxes[0], shouldCheck),
        isControlEnabled(checkboxes[0]) && checkboxes[0].checked === shouldCheck)
  }
  let targetCheckboxes = new Set;
  for (let candidate of candidates) {
    let matchedCheckboxes = checkboxes.filter(checkbox => isControlEnabled(checkbox) && isChoiceMatch(getChoiceLabel(checkbox), candidate));
    if (1 !== matchedCheckboxes.length) return false;
    targetCheckboxes.add(matchedCheckboxes[0])
  }
  if (checkboxes.some(checkbox => checkbox.checked !== targetCheckboxes.has(checkbox) && !isControlEnabled(checkbox))) return false;
  let hasTarget = false;
  for (let checkbox of checkboxes) {
    let shouldBeChecked = targetCheckboxes.has(checkbox);
    shouldBeChecked && (hasTarget = true),
      checkbox.checked !== shouldBeChecked && await setCheckboxChecked(checkbox, shouldBeChecked)
  }
  return await (0, _delay.delay)(100),
    hasTarget
      && Array.from(targetCheckboxes).every(checkbox => isControlEnabled(checkbox) && checkbox.checked)
      && checkboxes.every(checkbox => false !== checkbox.isConnected && checkbox.checked === targetCheckboxes.has(checkbox))
}
let BRASSRING_RESUME_LABEL = "Résumé/CV",
  BRASSRING_RESUME_LABEL_ASCII = "Resume/CV",
  RESUME_PARSER_STATUS_SELECTOR = "[data-resume-parser-status], [data-parser-status], #resumewidget [role='status'], #resumewidget [aria-live], [id*='resume'][id*='pars'], [class*='resume'][class*='pars'], .ImportProfile [role='status'], .ImportProfile [aria-live]",
  RESUME_PARSER_TIMEOUT_MS = 12e3,
  RESUME_PARSER_INTERVAL_MS = 100,
  RESUME_PARSER_QUIET_MS = 800,
  RESUME_PARSER_NO_PARSER_GRACE_MS = 750,
  SCALAR_INPUT_TYPES = new Set(["text", "email", "tel", "search", "url", "number", "date"]),
  elementRuntimeIds = new WeakMap,
  runtimeIdCounter = 0;
function hashString(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash ^= text.charCodeAt(i), hash = Math.imul(hash, 16777619);
  return`${text.length}:${(hash >>> 0).toString(16)}`
}
function getElementSignatureKey(element, index) {
  let stableId = [element.id, element.getAttribute("data-record-id"), element.getAttribute("data-id")].filter(Boolean)
    .join("|");
  if (stableId) return`${element.tagName}:${stableId}`;
  let runtimeId = elementRuntimeIds.get(element);
  return runtimeId || (runtimeId = ++runtimeIdCounter,
    elementRuntimeIds.set(element, runtimeId)),
    `${element.tagName}:runtime-${runtimeId}:index-${index}`
}
function isScalarControl(element) {
  if (!isElementVisible(element) || element.hidden) return false;
  let tagName = element.tagName.toLowerCase();
  if ("textarea" === tagName || "select" === tagName) return true;
  if ("input" !== tagName) return false;
  let inputType = (element.type || "text").toLowerCase();
  return SCALAR_INPUT_TYPES.has(inputType)
}
function captureScalarControlSnapshot() {
  let controls = Array.from(document.querySelectorAll("input, textarea, select")).filter(isScalarControl),
    entries = controls.map((control, index) => {
      let controlValue = (control.tagName.toLowerCase(), control.value);
      return`${getElementSignatureKey(control, index)}=${String(controlValue ?? "")}`
    });
  return { signature: hashString(entries.join("\n")), count: controls.length }
}
function captureStructuredRowSnapshot() {
  let rows = ["education", "experience"].flatMap(kind => getSectionRows(kind).filter(row => !isSectionRowEditable(row)).map(row => ({ kind: kind, row: row }))),
    entries = rows.map(({ kind: kind, row: row }, index) => `${kind}:${getElementSignatureKey(row, index)}`);
  return { signature: hashString(entries.join("\n")), count: rows.length }
}
function captureParserSurfaceSnapshot() {
  let surfaces = Array.from(document.querySelectorAll(RESUME_PARSER_STATUS_SELECTOR)).filter(isElementVisible),
    overallStatus = "none",
    entries = surfaces.map((surface, index) => {
      let surfaceKey = getElementSignatureKey(surface, index),
        statusText = normalizeUploadText([
            surface.getAttribute("data-resume-parser-status"),
            surface.getAttribute("data-parser-status"),
            surface.getAttribute("aria-label"),
            surface.textContent
          ].filter(Boolean)
          .join(" ")),
        surfaceStatus = /(?:success|complete|completed|ready|imported|processed)/i.test(statusText)
          ? "success"
          : /(?:parsing|processing|extracting|reading|importing|building)[\s\S]*(?:resume|cv|profile)|(?:resume|cv|profile)[\s\S]*(?:parsing|processing|extracting|reading|importing|building)/i.test(statusText)
            ? "active"
            : "none";
      return "active" === surfaceStatus
        ? overallStatus = "active"
        : "success" === surfaceStatus && "none" === overallStatus && (overallStatus = "success"),
        `${surfaceKey}:${surfaceStatus}`
    });
  return {
    signature: hashString(entries.join("\n")),
    count: surfaces.length,
    status: overallStatus
  }
}
function captureBrassringResumeParserBaseline() {
  let scalarSnapshot = captureScalarControlSnapshot(),
    structuredSnapshot = captureStructuredRowSnapshot(),
    parserSnapshot = captureParserSurfaceSnapshot();
  return {
    scalarSignature: scalarSnapshot.signature,
    scalarControlCount: scalarSnapshot.count,
    structuredSignature: structuredSnapshot.signature,
    structuredRowCount: structuredSnapshot.count,
    parserSurfaceSignature: parserSnapshot.signature,
    parserSurfaceCount: parserSnapshot.count,
    parserStatus: parserSnapshot.status,
    capturedAt: Date.now()
  }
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
  })}`)
}
async function waitForBrassringResumeParsingComplete(baseline, options = {}) {
  let timeoutMs = options.timeoutMs ?? RESUME_PARSER_TIMEOUT_MS,
    intervalMs = options.intervalMs ?? RESUME_PARSER_INTERVAL_MS,
    quietMs = options.quietMs ?? RESUME_PARSER_QUIET_MS,
    noParserGraceMs = options.noParserGraceMs ?? RESUME_PARSER_NO_PARSER_GRACE_MS,
    startedAt = Date.now(),
    previousSnapshot = baseline,
    parserDetected = "none" !== baseline.parserStatus,
    hasParserActivity = false,
    lastChangeAt = startedAt;
  for (; Date.now() - startedAt < timeoutMs;) {
    let snapshot = captureBrassringResumeParserBaseline(),
      now = Date.now(),
      scalarChanged = snapshot.scalarSignature !== previousSnapshot.scalarSignature,
      structuredChanged = snapshot.structuredSignature !== previousSnapshot.structuredSignature,
      parserSurfaceChanged = snapshot.parserSurfaceSignature !== previousSnapshot.parserSurfaceSignature
        || snapshot.parserStatus !== previousSnapshot.parserStatus,
      formChangedFromBaseline = snapshot.scalarSignature !== baseline.scalarSignature
        || snapshot.structuredSignature !== baseline.structuredSignature,
      hasParserStatus = "none" !== snapshot.parserStatus,
      surfaceChangedFromBaseline = hasParserStatus
        && snapshot.parserSurfaceCount > 0
        && snapshot.parserSurfaceSignature !== baseline.parserSurfaceSignature,
      statusChangedFromBaseline = hasParserStatus
        && (snapshot.parserStatus !== baseline.parserStatus
          || 0 === baseline.parserSurfaceCount && snapshot.parserSurfaceCount > 0
          || surfaceChangedFromBaseline);
    if (hasParserStatus && (parserDetected = true),
      (formChangedFromBaseline || surfaceChangedFromBaseline || statusChangedFromBaseline)
        && (hasParserActivity = true, parserDetected = true),
      (scalarChanged || structuredChanged || parserSurfaceChanged) && (lastChangeAt = now),
      hasParserActivity && "active" !== snapshot.parserStatus && now - lastChangeAt >= quietMs) {
      let quietResult = {
        parserDetected: true,
        parserReady: true,
        elapsedMs: now - startedAt,
        reason: "parser-quiet",
        scalarControlCount: snapshot.scalarControlCount,
        structuredRowCount: snapshot.structuredRowCount
      };
      return logResumeParserResult(quietResult), quietResult
    }
    if (!parserDetected && !hasParserActivity && now - startedAt >= noParserGraceMs) {
      let noParserResult = {
        parserDetected: false,
        parserReady: true,
        elapsedMs: now - startedAt,
        reason: "no-parser-surface",
        scalarControlCount: snapshot.scalarControlCount,
        structuredRowCount: snapshot.structuredRowCount
      };
      return logResumeParserResult(noParserResult), noParserResult
    }
    previousSnapshot = snapshot,
      await (0, _delay.delay)(Math.max(1, intervalMs))
  }
  let finalSnapshot = captureBrassringResumeParserBaseline(),
    timeoutResult = {
      parserDetected: parserDetected,
      parserReady: false,
      elapsedMs: Date.now() - startedAt,
      reason: "parser-timeout",
      scalarControlCount: finalSnapshot.scalarControlCount,
      structuredRowCount: finalSnapshot.structuredRowCount
    };
  return logResumeParserResult(timeoutResult), timeoutResult
}
function normalizeUploadText(text) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim().toLowerCase()
}
function getFileInputs(root) {
  return Array.from(root.querySelectorAll("input[type='file']"))
}
function getAllFileInputs() {
  let fileInputs = getFileInputs(document);
  for (let iframe of Array.from(document.querySelectorAll("iframe")))
    try {
      let iframeDocument = iframe.contentDocument || iframe.contentWindow?.document;
      if (!iframeDocument) continue;
      fileInputs.push(...getFileInputs(iframeDocument))
    } catch {}
  return fileInputs
}
function getProfileBuilderCalledFrom(uploadType) {
  return "resume" === uploadType ? "resume" : "coverletter"
}
function isProfileBuilderIframe(iframe, uploadType) {
  let src = iframe.src || iframe.getAttribute("src") || "";
  if (!src) return false;
  try {
    let url = new URL(src, window.location.href);
    return /\/TGNewUI\/Profile\/Home\/ProfileBuilder$/i.test(url.pathname)
      && (url.searchParams.get("calledFrom") || "").toLowerCase() === getProfileBuilderCalledFrom(uploadType)
  } catch {
    return false
  }
}
function findProfileBuilderIframe(uploadType) {
  return Array.from(document.querySelectorAll("iframe"))
      .find(iframe => isElementVisible(iframe) && isProfileBuilderIframe(iframe, uploadType))
    || null
}
async function waitForProfileBuilderIframe(uploadType) {
  let iframe = findProfileBuilderIframe(uploadType);
  if (iframe) return iframe;
  try {
    await (0, _observer.waitForCondition)(
      () => !!findProfileBuilderIframe(uploadType),
      { timeout: 3e3, interval: 100, observeTarget: document.body }
    )
  } catch {
    return null
  }
  return findProfileBuilderIframe(uploadType)
}
function getFileInputDescriptor(input) {
  return normalizeUploadText([input.id, input.name, input.getAttribute("aria-label"), input.getAttribute("title")].filter(Boolean)
    .join(" "))
}
function getFileInputContextText(input) {
  return normalizeUploadText(getCleanText(input.closest(".fieldcontain, .question, .upload, div")))
}
function isResumeText(text) {
  return (text.includes("resume") || text.includes("cv")) && !text.includes("cover letter")
}
function isCoverLetterText(text) {
  return text.includes("cover letter")
}
function getUploadDialogTitle(dialog) {
  return normalizeUploadText([dialog.getAttribute("aria-label"), getCleanText(dialog.querySelector("h1, h2, h3, h4, h5, h6"))].filter(Boolean)
    .join(" "))
}
function isUploadDialogForType(dialog, uploadType) {
  let title = getUploadDialogTitle(dialog);
  return "resume" === uploadType ? isResumeText(title) : isCoverLetterText(title)
}
function getVisibleUploadDialogs() {
  return Array.from(document.querySelectorAll(".ImportProfile[role='main'], .ImportProfile.encompassingDiv, [role='main'][aria-label]"))
    .filter(isElementVisible)
}
function findVisibleUploadDialogInput(uploadType) {
  for (let dialog of getVisibleUploadDialogs()) {
    if (!isUploadDialogForType(dialog, uploadType)) continue;
    let fileInput = Array.from(dialog.querySelectorAll("input[type='file']")).find(input => !input.disabled);
    if (fileInput) return fileInput
  }
  return null
}
function isFileInputForType(input, uploadType) {
  let descriptor = getFileInputDescriptor(input),
    contextText = getFileInputContextText(input),
    combinedText = `${descriptor} ${contextText}`;
  return "resume" === uploadType ? isResumeText(combinedText) : isCoverLetterText(combinedText)
}
function getResumeWidget() {
  return document.querySelector("#resumewidget.resumesection")
}
function getCoverLetterWidget() {
  return document.querySelector("#clwidget.coverlettersection")
}
function getAttachmentWidget() {
  return document.querySelector("#attachmentWidget.attachmentsWidget")
}
function getAttachmentCategorySelect() {
  return document.querySelector(ATTACHMENT_CATEGORY_SELECTOR)
}
function getAttachmentSection() {
  return getAttachmentCategorySelect()?.closest("#attachmentWidget") || getAttachmentWidget()
}
function getLetterOfRecommendationWidget() {
  let attachmentSection = getAttachmentSection();
  if (!attachmentSection) return null;
  let widgets = Array.from(attachmentSection.querySelectorAll(".ui-widget"));
  return widgets.find(widget => {
      let heading = widget.querySelector("h1, h2, h3, h4, h5, h6");
      return normalizeText(getCleanText(heading)) === normalizeText(LETTER_OF_RECOMMENDATION_CATEGORY)
    })
    || null
}
function findLetterOfRecommendationOption(select) {
  return Array.from(select.options)
      .find(option => optionMatchesCandidates(option, [LETTER_OF_RECOMMENDATION_CATEGORY]))
    || null
}
function hasLetterOfRecommendationCategory() {
  let categorySelect = getAttachmentCategorySelect();
  return !!(categorySelect && findLetterOfRecommendationOption(categorySelect))
}
async function selectLetterOfRecommendationCategory() {
  let categorySelect = getAttachmentCategorySelect();
  if (!categorySelect) return false;
  let didSelect = await selectOptionByCandidates(categorySelect, [LETTER_OF_RECOMMENDATION_CATEGORY]);
  if (!didSelect) return false;
  await (0, _delay.delay)(100);
  let selectedOption = findLetterOfRecommendationOption(categorySelect);
  return !!(selectedOption && isOptionCommitted(categorySelect, selectedOption))
}
function getUploadTrigger(uploadType) {
  if ("resume" === uploadType) {
    let addResumeLink = getResumeWidget()?.querySelector("#AddResumeLink");
    return addResumeLink && isElementVisible(addResumeLink) ? addResumeLink : null
  }
  if ("coverLetter" === uploadType) {
    let addCoverLetterLink = getCoverLetterWidget()?.querySelector("#AddCLLink");
    return addCoverLetterLink
      || (hasLetterOfRecommendationCategory() ? document.getElementById("AttachementCatagory-button") : null)
  }
  return null
}
function getUploadSection(uploadType) {
  return "resume" === uploadType
    ? getResumeWidget()
    : "coverLetter" === uploadType
      ? hasLetterOfRecommendationCategory() && getAttachmentSection() || getCoverLetterWidget()
      : null
}
function findUploadFileInput(uploadType) {
  let dialogInput = findVisibleUploadDialogInput(uploadType);
  if (dialogInput) return dialogInput;
  let section = getUploadSection(uploadType),
    sectionInputs = Array.from(section?.querySelectorAll("input[type='file']") || []),
    sectionInput = sectionInputs.find(input => isFileInputForType(input, uploadType)) || sectionInputs[0];
  if (sectionInput) return sectionInput;
  let allFileInputs = getAllFileInputs(),
    soleResumeInput = "resume" === uploadType && 1 === allFileInputs.length && allFileInputs[0]?.ownerDocument === document
      ? allFileInputs[0]
      : null;
  return allFileInputs.find(input => isFileInputForType(input, uploadType)) || soleResumeInput
}
async function revealUploadFileInput(uploadType) {
  let existingInputs = new Set(getAllFileInputs());
  if ("coverLetter" === uploadType && hasLetterOfRecommendationCategory()) {
    let didSelectCategory = await selectLetterOfRecommendationCategory();
    if (!didSelectCategory) return null;
    if (didSelectCategory)
      try {
        await (0, _observer.waitForCondition)(
          () => getAllFileInputs().some(input => !existingInputs.has(input)),
          { timeout: 2500, interval: 100, observeTarget: document.body }
        );
        let newInput = getAllFileInputs().find(input => !existingInputs.has(input)) || null;
        if (newInput) return newInput
      } catch {}
  }
  if (findProfileBuilderIframe(uploadType)) return null;
  let trigger = getUploadTrigger(uploadType);
  if (!trigger) return null;
  let blockNativeFilePicker = event => {
    let target = event.target;
    target instanceof HTMLInputElement && "file" === target.type && event.preventDefault()
  };
  document.addEventListener("click", blockNativeFilePicker, true);
  try {
    clickElement(trigger),
      await (0, _observer.waitForCondition)(
        () => !!findVisibleUploadDialogInput(uploadType)
          || getAllFileInputs().some(input => !existingInputs.has(input) || isFileInputForType(input, uploadType)),
        { timeout: 2e3, interval: 100, observeTarget: document.body }
      )
  } finally {
    document.removeEventListener("click", blockNativeFilePicker, true)
  }
  return findVisibleUploadDialogInput(uploadType)
    || getAllFileInputs().find(input => !existingInputs.has(input) || isFileInputForType(input, uploadType))
    || null
}
async function resolveUploadFileInput(uploadType) {
  return findUploadFileInput(uploadType) || await revealUploadFileInput(uploadType)
}
function hasCoverLetterUploadSlot() {
  return !!(getCoverLetterWidget()?.querySelector("#CoverLetterHeading") && getUploadTrigger("coverLetter")
    || hasLetterOfRecommendationCategory())
}
function hasResumeSection() {
  return !!getResumeWidget()?.querySelector("#ResumeHeading")
}
function getResumeUploadState() {
  let hasSection = hasResumeSection(),
    canUpload = !!getUploadTrigger("resume"),
    uploaded = isFileUploaded("resume");
  return { hasSection: hasSection, canUpload: canUpload, uploaded: uploaded }
}
function hasResumeUploadSlot() {
  let state = getResumeUploadState();
  return state.hasSection && (state.canUpload || state.uploaded)
}
function isCoverLetterRequired() {
  return hasCoverLetterUploadSlot()
}
function compactText(text) {
  return normalizeUploadText(text).replace(/\s+/g, "")
}
function isUploadedFileText(text, fileName) {
  let compactedText = compactText(text);
  return !(!compactedText || /no(resume\/cv|coverletter)selected/.test(compactedText))
    && (fileName ? compactedText.includes(compactText(fileName)) : /\.(pdf|docx?|txt|rtf|html?|mhtml?)\b/i.test(text))
}
function extractFileName(text) {
  return text.match(/[^<>:"|?*\\/]+?\.(?:pdf|docx?|txt|rtf|html?|mhtml?)\b/i)?.[0] || ""
}
function getAriaLabelledByText(element) {
  return (element.getAttribute("aria-labelledby") || "")
    .split(/\s+/)
    .map(id => element.ownerDocument.getElementById(id))
    .map(getCleanText)
    .filter(Boolean)
    .join(" ")
}
function findDeleteButton(container) {
  let buttons = Array.from(container.querySelectorAll("button, a, [role='button'], input[type='button']"));
  return buttons.find(button => {
      if (!isElementVisible(button)) return false;
      let buttonText = normalizeUploadText([
          getCleanText(button),
          getAriaLabelledByText(button),
          button.getAttribute("aria-label"),
          button.getAttribute("aria-labelledby"),
          button.getAttribute("title"),
          button.getAttribute("ng-click"),
          button.getAttribute("data-ng-click"),
          button.id,
          button.className
        ].filter(Boolean)
        .join(" "));
      return buttonText.includes("delete")
        || buttonText.includes("remove")
        || buttonText.includes("trash")
        || buttonText.includes("dettachresumecoverletter")
    })
    || null
}
function getLetterOfRecommendationUploadInfo(fileName) {
  let widget = getLetterOfRecommendationWidget();
  if (!widget) return { uploadedValue: null, fileName: "", deleteButton: null };
  let fileHolders = Array.from(widget.querySelectorAll(".fileHolder"));
  for (let fileHolder of fileHolders) {
    let textHolder = fileHolder.querySelector(".textHolder") || null,
      fileNameText = getCleanText(textHolder),
      deleteButton = findDeleteButton(fileHolder);
    if (isUploadedFileText(fileNameText, fileName) && deleteButton) return {
      uploadedValue: textHolder,
      fileName: fileNameText,
      deleteButton: deleteButton
    }
  }
  return { uploadedValue: null, fileName: "", deleteButton: null }
}
function getUploadInfo(uploadType, fileName) {
  if ("coverLetter" === uploadType && hasLetterOfRecommendationCategory()) return getLetterOfRecommendationUploadInfo(fileName);
  let section = getUploadSection(uploadType);
  if (!section) return { uploadedValue: null, fileName: "", deleteButton: null };
  let visibleNodes = [section, ...Array.from(section.querySelectorAll("span, div, a, p, li, td"))].filter(isElementVisible),
    uploadedValue = visibleNodes.find(node => isUploadedFileText(getCleanText(node), fileName)) || null,
    uploadedFileName = uploadedValue ? getCleanText(uploadedValue) : "",
    deleteButton = findDeleteButton(section);
  return {
    uploadedValue: uploadedValue,
    fileName: uploadedFileName,
    deleteButton: deleteButton
  }
}
function isFileUploaded(uploadType, fileName) {
  let uploadInfo = getUploadInfo(uploadType, fileName);
  return !!(uploadInfo.uploadedValue && uploadInfo.fileName && uploadInfo.deleteButton)
}
function getUploadedFileName(uploadType) {
  if ("coverLetter" === uploadType && hasLetterOfRecommendationCategory()) {
    let uploadInfo = getLetterOfRecommendationUploadInfo();
    return uploadInfo.fileName ? extractFileName(uploadInfo.fileName) || uploadInfo.fileName : ""
  }
  let section = getUploadSection(uploadType);
  if (!section) return "";
  let nameNodes = Array.from(section.querySelectorAll(".fileHolder .textHolder, .fileHolder span, span.textHolder, [class*='fileName'], [class*='filename'], span, a"))
      .filter(isElementVisible),
    fileNameNode = nameNodes.find(node => isUploadedFileText(getCleanText(node)));
  return fileNameNode ? extractFileName(getCleanText(fileNameNode)) || getCleanText(fileNameNode) : ""
}
function getUploadSnapshotValues() {
  let values = {};
  return isFileUploaded("resume") && (values[BRASSRING_RESUME_LABEL_ASCII] = getUploadedFileName("resume")),
    isFileUploaded("coverLetter") && (values["Cover Letter"] = getUploadedFileName("coverLetter")),
    values
}
async function removeUploadedFile(uploadType) {
  let uploadInfo = getUploadInfo(uploadType);
  uploadInfo.uploadedValue
    && uploadInfo.deleteButton
    && (clickElement(uploadInfo.deleteButton),
      await (0, _observer.waitForCondition)(
        () => !isFileUploaded(uploadType),
        { timeout: 2500, interval: 100, observeTarget: document.body }
      ))
}
function dispatchFileInputEvents(input) {
  let ownerWindow = input.ownerDocument.defaultView || window;
  input.dispatchEvent(new ownerWindow.Event("input", { bubbles: true, cancelable: false })),
    input.dispatchEvent(new ownerWindow.Event("change", { bubbles: true, cancelable: false }))
}
function bytesToBase64(bytes) {
  let nodeBuffer = globalThis.Buffer;
  if (nodeBuffer?.from) return nodeBuffer.from(bytes).toString("base64");
  let binary = "", chunkSize = 32768;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    let chunk = bytes.subarray(offset, offset + chunkSize);
    binary += String.fromCharCode(...chunk)
  }
  return btoa(binary)
}
async function serializeFileForBackground(kind, file) {
  let bytes = new Uint8Array(await file.arrayBuffer());
  return {
    kind: kind,
    fileName: file.name,
    fileType: file.type,
    lastModified: file.lastModified,
    base64: bytesToBase64(bytes)
  }
}
function logUploadException(stage) {
  console.error(`[BrassRingAutofill] upload-result ${JSON.stringify({ stage: stage, uploaded: false, reason: "exception" })}`)
}
function createFailedResumeUploadResult() {
  return { uploaded: false, parserDetected: false, parserReady: false }
}
async function uploadViaProfileBuilder(uploadType, file, registerField, markFieldFilled, label, required = true) {
  try {
    if (!file || !await waitForProfileBuilderIframe(uploadType)) return false;
    let response = await (0, _messaging.sendToBackground)({
      name: "uploadBrassringProfileBuilderFile",
      body: await serializeFileForBackground(uploadType, file)
    });
    if (!response?.success) return false;
    let isUploaded = await (0, _observer.waitForCondition)(
      () => isFileUploaded(uploadType, file.name),
      { timeout: 8e3, interval: 150, observeTarget: document.body }
    );
    if (!isUploaded) return false;
    return registerField({
      label: label,
      required: required,
      ..."Cover Letter" === label ? { type: "file" } : {}
    }),
      markFieldFilled(label),
      await (0, _delay.delay)(500),
      true
  } catch {
    return logUploadException(`upload-${uploadType}-profile-builder`),
      false
  }
}
async function uploadViaFileInput(uploadType, fileInput, dataTransfer, registerField, markFieldFilled, label, required = true) {
  try {
    if (!fileInput.files) return false;
    let fileName = dataTransfer.files[0]?.name || "";
    fileInput.files = dataTransfer.files,
      dispatchFileInputEvents(fileInput);
    let isUploaded = await (0, _observer.waitForCondition)(
      () => isFileUploaded(uploadType, fileName),
      { timeout: 6e3, interval: 150, observeTarget: document.body }
    );
    if (!isUploaded) return false;
    return registerField({
      label: label,
      required: required,
      ..."Cover Letter" === label ? { type: "file" } : {}
    }),
      markFieldFilled(label),
      await (0, _delay.delay)(500),
      true
  } catch {
    return logUploadException(`upload-${uploadType}-direct`), false
  }
}
async function uploadResume(resumeUrl, registerField, markFieldFilled) {
  try {
    if (await removeUploadedFile("resume"), !resumeUrl) return createFailedResumeUploadResult();
    let dataTransfer = await (0, _answer.fetchPdfAsBlob)(resumeUrl),
      resumeFile = dataTransfer.files[0],
      fileInput = await resolveUploadFileInput("resume"),
      parserBaseline = captureBrassringResumeParserBaseline(),
      didUpload = fileInput
        ? await uploadViaFileInput(
          "resume",
          fileInput,
          dataTransfer,
          registerField,
          markFieldFilled,
          BRASSRING_RESUME_LABEL
        )
        : await uploadViaProfileBuilder(
          "resume",
          resumeFile,
          registerField,
          markFieldFilled,
          BRASSRING_RESUME_LABEL
        );
    if (!didUpload) return createFailedResumeUploadResult();
    let parserResult = await waitForBrassringResumeParsingComplete(parserBaseline);
    return {
      uploaded: true,
      parserDetected: parserResult.parserDetected,
      parserReady: parserResult.parserReady
    }
  } catch (error) {
    if (error instanceof _cancellation.CancelledError || error instanceof _cancellation.SkippedError) throw error;
    return logUploadException("upload-resume-orchestration"),
      createFailedResumeUploadResult()
  }
}
async function uploadCoverLetter(coverLetterParams, registerField, markFieldFilled) {
  if (await removeUploadedFile("coverLetter"),
    !coverLetterParams?.coverLetterId) return false;
  let dataTransfer = await (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetterParams),
    coverLetterFile = dataTransfer.files[0],
    fileInput = await resolveUploadFileInput("coverLetter");
  return fileInput
    ? await uploadViaFileInput(
      "coverLetter",
      fileInput,
      dataTransfer,
      registerField,
      markFieldFilled,
      "Cover Letter",
      isCoverLetterRequired()
    )
    : await uploadViaProfileBuilder(
      "coverLetter",
      coverLetterFile,
      registerField,
      markFieldFilled,
      "Cover Letter",
      isCoverLetterRequired()
    )
}
function getSectionRows(kind) {
  return Array.from(document.querySelectorAll(COMPOSITE_SECTION_CONFIG[kind].listSelector))
}
function getAddSectionButton(kind) {
  return document.querySelector(COMPOSITE_SECTION_CONFIG[kind].addSelector)
}
function getRemoveSectionButtons(kind) {
  let removeClickToken = COMPOSITE_SECTION_CONFIG[kind].removeClickToken;
  return Array.from(document.querySelectorAll(`a[ng-click*='${removeClickToken}'][ng-click*='remove'], button[ng-click*='${removeClickToken}'][ng-click*='remove']`))
}
function isSectionRowEditable(row) {
  return Array.from(row.querySelectorAll("input:not([type='hidden']):not([type='button']):not([type='submit']), textarea, select"))
    .some(control => !!isElementVisible(control) && !control.disabled && !!control.closest(FIELD_CONTAINER_SELECTOR))
}
function findSectionUpdateButton(kind, index) {
  let row = getSectionRows(kind)[index];
  if (!row) return null;
  let updateClickToken = COMPOSITE_SECTION_CONFIG[kind].updateClickToken,
    widgetContainer = row.closest(".widgetinner") || row.parentElement,
    buttons = Array.from((widgetContainer || document).querySelectorAll("a, button"));
  return buttons.find(button => {
      if (!isElementVisible(button)) return false;
      let buttonText = normalizeText([
          getCleanText(button),
          button.id,
          button.getAttribute("aria-label"),
          button.getAttribute("ng-click"),
          button.getAttribute("data-ng-click")
        ].filter(Boolean)
        .join(" "));
      return buttonText.includes("update") && buttonText.includes(updateClickToken.toLowerCase())
    })
    || buttons.find(button => {
      if (!isElementVisible(button)) return false;
      let buttonText = normalizeText([
          getCleanText(button),
          button.id,
          button.getAttribute("aria-label"),
          button.getAttribute("ng-click"),
          button.getAttribute("data-ng-click")
        ].filter(Boolean)
        .join(" "));
      return buttonText.startsWith("update") || buttonText.includes(updateClickToken.toLowerCase())
    })
    || null
}
function findRemoveConfirmButton() {
  let dialogs = Array.from(document.querySelectorAll(".ngdialog-content, .profileWarningDialog"))
    .filter(isElementVisible);
  for (let dialog of dialogs) {
    let dialogText = normalizeText(getCleanText(dialog));
    if (!dialogText.includes("are you sure") || !dialogText.includes("remove")) continue;
    let confirmButton = Array.from(dialog.querySelectorAll("button, a, [role='button']"))
      .find(button => {
        if (!isElementVisible(button)) return false;
        let buttonText = normalizeText([
            getCleanText(button),
            button.getAttribute("aria-label"),
            button.getAttribute("ng-click"),
            button.getAttribute("data-ng-click")
          ].filter(Boolean)
          .join(" "));
        return buttonText.includes("yes remove it") || buttonText.includes("removeprofiledata")
      });
    if (confirmButton) return confirmButton
  }
  return null
}
function confirmRemoveDialog() {
  let confirmButton = findRemoveConfirmButton();
  return !!confirmButton && (clickElement(confirmButton), true)
}
async function waitForSectionRemoved(kind, previousCount) {
  let lastConfirmAt = 0;
  return await (0, _observer.waitForCondition)(
    () => {
      if (getSectionRows(kind).length < previousCount) return true;
      let now = Date.now();
      return now - lastConfirmAt > 150 && confirmRemoveDialog() && (lastConfirmAt = now),
        false
    },
    { timeout: 3500, interval: 50, observeTarget: document.body }
  )
}
async function addSection(kind) {
  let addButton = getAddSectionButton(kind);
  if (!addButton) return false;
  let previousCount = getSectionRows(kind).length;
  return clickElement(addButton),
    await (0, _observer.waitForCondition)(
      () => getSectionRows(kind).length > previousCount,
      { timeout: 2500, interval: 100, observeTarget: document.body }
    ),
    await (0, _delay.delay)(300),
    getSectionRows(kind).length > previousCount
}
async function removeLastSection(kind) {
  let removeButtons = getRemoveSectionButtons(kind),
    lastRemoveButton = removeButtons[removeButtons.length - 1];
  if (!lastRemoveButton) return false;
  let previousCount = getSectionRows(kind).length;
  return clickElement(lastRemoveButton),
    await waitForSectionRemoved(kind, previousCount),
    await (0, _delay.delay)(300),
    getSectionRows(kind).length < previousCount
}
async function openSectionForEdit(kind, index) {
  let row = getSectionRows(kind)[index];
  if (!row) return false;
  if (isSectionRowEditable(row)) return true;
  let updateButton = findSectionUpdateButton(kind, index);
  if (!updateButton) return false;
  clickElement(updateButton),
    await (0, _observer.waitForCondition)(
      () => {
        let liveRow = getSectionRows(kind)[index];
        return !!(liveRow && isSectionRowEditable(liveRow))
      },
      { timeout: 2500, interval: 100, observeTarget: document.body }
    ),
    await (0, _delay.delay)(200);
  let currentRow = getSectionRows(kind)[index];
  return !!(currentRow && isSectionRowEditable(currentRow))
}
async function ensureSectionCount(kind, targetCount) {
  let clampedCount = Math.max(0, Math.min(targetCount, COMPOSITE_SECTION_CONFIG[kind].maxCount));
  for (; getSectionRows(kind).length > clampedCount;) {
    let removed = await removeLastSection(kind);
    if (!removed) break
  }
  for (; getSectionRows(kind).length < clampedCount;) {
    let added = await addSection(kind);
    if (!added) break
  }
  return getSectionRows(kind).length
}
async function waitForCompositeSectionRows(profileCounts, timeout = 5e3) {
  let getRowCounts = () => ({
      educationCount: getSectionRows("education").length,
      employmentCount: getSectionRows("experience").length
    }),
    initialCounts = getRowCounts(),
    isWaitingForEducation = profileCounts.educationCount > 0 && 0 === initialCounts.educationCount,
    isWaitingForEmployment = profileCounts.employmentCount > 0 && 0 === initialCounts.employmentCount;
  (isWaitingForEducation || isWaitingForEmployment)
    && await (0, _observer.waitForCondition)(
      () => {
        let currentCounts = getRowCounts();
        return (!isWaitingForEducation || currentCounts.educationCount > 0)
          && (!isWaitingForEmployment || currentCounts.employmentCount > 0)
      },
      {
        timeout: timeout,
        interval: 100,
        observeTarget: document.body,
        observerInit: { childList: true, subtree: true }
      }
    );
  let finalCounts = getRowCounts();
  return console.info("[BrassRingAutofill] composite-hydration", {
    profileEducationCount: profileCounts.educationCount,
    profileEmploymentCount: profileCounts.employmentCount,
    initialEducationCount: initialCounts.educationCount,
    initialEmploymentCount: initialCounts.employmentCount,
    finalEducationCount: finalCounts.educationCount,
    finalEmploymentCount: finalCounts.employmentCount
  }),
    finalCounts
}
async function seedEmptyCompositeSections(profileCounts) {
  let hasSeeded = false;
  for (let[kind, sourceCount]of [["education", profileCounts.educationCount], ["experience", profileCounts.employmentCount]]) {
    let beforeCount = getSectionRows(kind).length;
    if (sourceCount <= 0 || beforeCount > 0) continue;
    let added = await addSection(kind);
    console.info("[BrassRingAutofill] composite-seed", {
      kind: kind,
      sourceCount: sourceCount,
      beforeCount: beforeCount,
      afterCount: getSectionRows(kind).length,
      added: added
    }),
      hasSeeded = hasSeeded || added
  }
  return hasSeeded
}
function findSectionDoneButton(kind, index) {
  let config = COMPOSITE_SECTION_CONFIG[kind],
    doneContainers = Array.from(document.querySelectorAll(config.doneContainerSelector)),
    doneButton = doneContainers[index]?.querySelector("button.primaryButton, button[ng-click*='save'], input[type='button']");
  if (doneButton) return doneButton;
  let rows = getSectionRows(kind),
    row = rows[index],
    siblingDoneButton = row?.parentElement?.querySelector("button.primaryButton, button[ng-click*='save'], input[type='button']");
  return siblingDoneButton
    || Array.from(document.querySelectorAll("button, input[type='button']")).filter(button => /done/i.test(getCleanText(button) || button.value || ""))[index]
    || null
}
async function saveSection(kind, index) {
  let doneButton = findSectionDoneButton(kind, index);
  doneButton && (clickElement(doneButton), await (0, _delay.delay)(500))
}
async function preFillForm() {
  await (0, _observer.waitForCondition)(
    () => document.querySelectorAll(FIELD_CONTAINER_SELECTOR).length > 0,
    { timeout: 3e3, interval: 100, observeTarget: document.body }
  )
}
function findSubmitButton() {
  let buttons = Array.from(document.querySelectorAll("button, input[type='button'], input[type='submit'], a"));
  return buttons.find(button => {
      let buttonText = getCleanText(button) || button.value || "";
      return /^(submit|submit application|apply|continue|next|save and continue)$/i.test(buttonText.trim())
    })
    || null
}
function submitApplication() {
  let submitButton = findSubmitButton();
  submitButton && clickElement(submitButton)
}

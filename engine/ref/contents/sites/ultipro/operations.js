// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "fillUltiproTypeaheadField", () => fillUltiproTypeaheadField),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillDateField", () => fillDateField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(
    exports,
    "fillUltiproStateProvinceField",
    () => fillUltiproStateProvinceField
  ),
  parcelHelpers.export(
    exports,
    "openUltiproContactInformationEditor",
    () => openUltiproContactInformationEditor
  ),
  parcelHelpers.export(
    exports,
    "cancelUltiproContactInformationEditor",
    () => cancelUltiproContactInformationEditor
  ),
  parcelHelpers.export(exports, "prefillUltiproCountry", () => prefillUltiproCountry),
  parcelHelpers.export(
    exports,
    "fillVisibleContactFieldsFromHiddenPrefill",
    () => fillVisibleContactFieldsFromHiddenPrefill
  ),
  parcelHelpers.export(exports, "hasMeaningfulControlValue", () => hasMeaningfulControlValue),
  parcelHelpers.export(
    exports,
    "getUltiproSavedExperienceRowsSignature",
    () => getUltiproSavedExperienceRowsSignature
  ),
  parcelHelpers.export(
    exports,
    "getUltiproResumeParserStateSignature",
    () => getUltiproResumeParserStateSignature
  ),
  parcelHelpers.export(exports, "isUltiproResumeParsing", () => isUltiproResumeParsing),
  parcelHelpers.export(
    exports,
    "waitForUltiproResumeParsingToFinish",
    () => waitForUltiproResumeParsingToFinish
  ),
  parcelHelpers.export(
    exports,
    "waitForUltiproResumeParserFieldsToSettle",
    () => waitForUltiproResumeParserFieldsToSettle
  ),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillCheckbox", () => fillCheckbox),
  parcelHelpers.export(exports, "fillMultiSelectField", () => fillMultiSelectField),
  parcelHelpers.export(exports, "getResumeUploadInput", () => getResumeUploadInput),
  parcelHelpers.export(exports, "hasResumeUploadInput", () => hasResumeUploadInput),
  parcelHelpers.export(
    exports,
    "hasSelectedUltiproResumeFile",
    () => hasSelectedUltiproResumeFile
  ),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "fillSkills", () => fillSkills),
  parcelHelpers.export(
    exports,
    "fillBehaviorsAndMotivations",
    () => fillBehaviorsAndMotivations
  ),
  parcelHelpers.export(exports, "fillCertifications", () => fillCertifications),
  parcelHelpers.export(exports, "fillLicenses", () => fillLicenses),
  parcelHelpers.export(exports, "fillRace", () => fillRace),
  parcelHelpers.export(exports, "addEducationSection", () => addEducationSection),
  parcelHelpers.export(exports, "addEmploymentSection", () => addEmploymentSection);
var _choiceMatch = require("../../methods/choice-match"),
  _autofillCountry = require("~contents/shared/autofill-country"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _observer = require("~contents/methods/observer"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _fieldLabel = require("~utils/fieldLabel"),
  _rules = require("./rules"),
  _getTargetOrTimeout = require("~utils/getTargetOrTimeout"),
  _getTargetOrTimeoutDefault = parcelHelpers.interopDefault(_getTargetOrTimeout);
let CONTACT_PREFILL_FIELDS = [
    { id: "Country", label: "Country" },
    { id: "AddressLine1", label: "Address 1" },
    { id: "AddressLine2", label: "Address 2" },
    { id: "City", label: "City" },
    { id: "State", label: "State / Province" },
    { id: "PostalCode", label: "Zip / Postal Code" }
  ],
  RESUME_PARSING_TIMEOUT_MS = 6e4,
  RESUME_PARSER_START_TIMEOUT_MS = 12e3,
  RESUME_PARSER_NO_CHANGE_TIMEOUT_MS = 5e3,
  RESUME_PARSER_STABLE_MS = 800,
  RESUME_PARSER_POLL_INTERVAL_MS = 100,
  CONTACT_EDITOR_TIMEOUT_MS = 5e3,
  COUNTRY_CONTROL_TIMEOUT_MS = 5e3,
  DEPENDENT_FIELDS_CHANGE_TIMEOUT_MS = 3e3,
  DEPENDENT_FIELDS_SETTLE_MS = 500,
  CONTROL_POLL_INTERVAL_MS = 100,
  STATE_OPTIONS_TIMEOUT_MS = 5e3,
  TYPEAHEAD_CANDIDATES_TIMEOUT_MS = 1e3;
function normalizeTypeaheadText(text) {
  return text.trim().replace(/\s+/g, " ").toLocaleLowerCase()
}
function getTypeaheadSearchText(value) {
  let trimmedValue = value.trim();
  return trimmedValue.length > 1 ? trimmedValue.slice(0, -1) : trimmedValue
}
function getVisibleTypeaheadCandidates(input) {
  let listbox = input.closest(".twitter-typeahead")?.querySelector("[role='listbox']");
  return listbox
    ? Array.from(listbox.querySelectorAll(".tt-suggestion, [role='option']"))
      .filter(candidate => {
        let rect = candidate.getBoundingClientRect?.();
        return !rect || rect.width > 0 && rect.height > 0
      })
    : []
}
async function fillUltiproTypeaheadField(input, value) {
  if (!input
    || !value.trim()
    || !isControlInteractable(input)
    || (input.focus(), input.click(), !isControlInteractable(input))) return false;
  let searchText = getTypeaheadSearchText(value),
    inputPrototype = Object.getPrototypeOf(input),
    valueSetter = Object.getOwnPropertyDescriptor(inputPrototype, "value")?.set;
  valueSetter?.call(input, searchText), input.value = searchText;
  let eventInit = { bubbles: true, cancelable: true };
  input.dispatchEvent(new KeyboardEvent("keydown", eventInit)),
    input.dispatchEvent(new KeyboardEvent("keyup", eventInit)),
    input.dispatchEvent(new Event("input", eventInit));
  let hasCandidates = await (0, _observer.waitForCondition)(() => getVisibleTypeaheadCandidates(input).length > 0, {
    timeout: TYPEAHEAD_CANDIDATES_TIMEOUT_MS,
    observeTarget: input.closest(".twitter-typeahead") ?? undefined
  });
  if (!hasCandidates)
    return console.warn("[Ultipro][DegreeTypeahead] no visible candidates after input"),
      false;
  let normalizedValue = normalizeTypeaheadText(value),
    exactCandidates = getVisibleTypeaheadCandidates(input)
      .filter(candidate => normalizeTypeaheadText(candidate.textContent || "") === normalizedValue);
  if (1 !== exactCandidates.length)
    return console.warn(
      "[Ultipro][DegreeTypeahead] exact candidate was not unique",
      { matchCount: exactCandidates.length }
    ),
      false;
  if (!isControlInteractable(input)) return false;
  exactCandidates[0].click(), await (0, _delay.delay)(50);
  let committed = isControlInteractable(input) && normalizeTypeaheadText(input.value) === normalizedValue;
  return console.info("[Ultipro][DegreeTypeahead] selection result", { committed: committed }),
    committed
}
function isControlInteractable(control) {
  return false !== control.isConnected
    && !control.disabled
    && !("readOnly" in control && control.readOnly)
    && !control.matches?.(":disabled")
}
async function fillInputTextField(element, value) {
  if (!element || !value) return false;
  if ("UKG-DATE-INPUT-TEXT" === element.tagName) return await fillUkgDateInput(element, value);
  let input = element;
  if (!isControlInteractable(input)
    || (input.focus(),
      input.click(),
      await (0, _delay.delay)(50),
      !isControlInteractable(input))) return false;
  let inputPrototype = Object.getPrototypeOf(input),
    valueSetter = Object.getOwnPropertyDescriptor(inputPrototype, "value")?.set;
  valueSetter?.call(input, value), input.value = value;
  let eventInit = { bubbles: true, cancelable: true };
  return input.dispatchEvent(new KeyboardEvent("keydown", eventInit)),
    input.dispatchEvent(new KeyboardEvent("keyup", eventInit)),
    input.dispatchEvent(new Event("input", eventInit)),
    input.dispatchEvent(new Event("change", eventInit)),
    input.dispatchEvent(new Event("blur", eventInit)),
    await (0, _delay.delay)(50),
    isControlInteractable(input)
      && input.value.trim() === value.trim()
      && ("function" != typeof input.checkValidity || input.checkValidity())
      && "true" !== input.getAttribute("aria-invalid")
}
async function fillDateField(element, value) {
  return !!element && !!value && await fillUkgDateInput(element, value)
}
async function fillUkgDateInput(dateInput, value) {
  let normalizedDate = normalizeDateToMonthDayYear(value);
  if (!normalizedDate) return console.warn("Invalid date format:", value), false;
  let[month, day, year] = normalizedDate.split("/"),
    isoDate = `${year}-${month}-${day}`,
    findSubInput = ariaLabel => dateInput.querySelector(`input[aria-label="${ariaLabel}"]`)
      || dateInput.shadowRoot?.querySelector(`input[aria-label="${ariaLabel}"]`),
    monthInput = findSubInput("Month"),
    dayInput = findSubInput("Day"),
    yearInput = findSubInput("Year"),
    subInputEntries = [[monthInput, month], [dayInput, day], [yearInput, year]];
  for (let[subInput, subValue]of subInputEntries) {
    if (!subInput) continue;
    if (!isControlInteractable(subInput)) return false;
    let probeInput = subInput.cloneNode(false);
    if (probeInput.value = subValue,
      probeInput.value !== subValue || !probeInput.checkValidity()) return false
  }
  let datepickerHost = dateInput.closest('[data-automation="ukg-datepicker-input"]') || dateInput.closest("ukg-input");
  return (datepickerHost && (datepickerHost.value = isoDate,
    datepickerHost.setAttribute("value", isoDate)),
    dateInput.value = isoDate,
    dateInput.setAttribute("value", isoDate),
    await (0, _delay.delay)(100),
    monthInput && dayInput && yearInput)
    ? (await typeIntoDateSubInput(monthInput, month),
      await (0, _delay.delay)(100),
      await typeIntoDateSubInput(dayInput, day),
      await (0, _delay.delay)(100),
      await typeIntoDateSubInput(yearInput, year),
      await (0, _delay.delay)(100),
      subInputEntries.every(([entryInput]) => !!entryInput
          && isControlInteractable(entryInput)
          && entryInput.checkValidity()
          && "true" !== entryInput.getAttribute("aria-invalid"))
        && monthInput.value === month
        && dayInput.value === day
        && yearInput.value === year)
    : (console.warn("ukg-date-input-text: sub-inputs not found, value set via component property only"),
      true)
}
async function typeIntoDateSubInput(input, value) {
  if (!isControlInteractable(input)
    || (input.focus(),
      input.click(),
      await (0, _delay.delay)(50),
      !isControlInteractable(input))) return;
  let nativeValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
  nativeValueSetter ? nativeValueSetter.call(input, "") : input.value = "",
    input.dispatchEvent(new Event("input", { bubbles: true, composed: true })),
    await (0, _delay.delay)(30),
    nativeValueSetter ? nativeValueSetter.call(input, value) : input.value = value,
    input.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, composed: true })),
    input.dispatchEvent(new Event("input", { bubbles: true, composed: true })),
    input.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true, composed: true })),
    input.dispatchEvent(new Event("change", { bubbles: true, composed: true })),
    input.dispatchEvent(new FocusEvent("blur", { bubbles: true, composed: true })),
    await (0, _delay.delay)(80)
}
function normalizeDateToMonthDayYear(value) {
  if (!value) return null;
  let trimmedValue = value.trim(),
    monthNumbers = {
      jan: "01",
      january: "01",
      feb: "02",
      february: "02",
      mar: "03",
      march: "03",
      apr: "04",
      april: "04",
      may: "05",
      jun: "06",
      june: "06",
      jul: "07",
      july: "07",
      aug: "08",
      august: "08",
      sep: "09",
      sept: "09",
      september: "09",
      oct: "10",
      october: "10",
      nov: "11",
      november: "11",
      dec: "12",
      december: "12"
    },
    isoMatch = trimmedValue.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    let[, isoYear, isoMonth, isoDay] = isoMatch;
    return`${isoMonth}/${isoDay}/${isoYear}`
  }
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(trimmedValue)) return trimmedValue;
  let monthYearMatch = trimmedValue.match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (monthYearMatch) {
    let[, monthName, yearText] = monthYearMatch,
      monthNumber = monthNumbers[monthName.toLowerCase()];
    if (monthNumber) return`${monthNumber}/01/${yearText}`
  }
  return null
}
async function fillSelectField(select, value) {
  return !!select
    && !!value
    && (!!await selectExactOption(select, value)
      || (await (0, _delay.delay)(600),
        !!await selectExactOption(select, value) || (await (0, _delay.delay)(600),
          await selectExactOption(select, value))))
}
async function selectExactOption(select, value) {
  if (!select || !value || !isControlInteractable(select)) return false;
  let selectOption = async option => {
      let optionIndex = Array.from(select.options).indexOf(option);
      select.selectedIndex = optionIndex;
      let selectedIndexSetter = Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "selectedIndex")?.set;
      return selectedIndexSetter?.call(select, optionIndex),
        select.dispatchEvent(new Event("input", { bubbles: true })),
        select.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(100),
        isControlInteractable(select)
          && false !== option.isConnected
          && select.options[select.selectedIndex] === option
          && ("function" != typeof select.checkValidity || select.checkValidity())
    },
    findAndSelectExactOption = async() => {
      let normalizedValue = value.trim().toLowerCase(),
        allOptions = Array.from(select.options),
        selectableOptions = allOptions.filter(candidateOption => !candidateOption.disabled
          && !candidateOption.closest?.("optgroup[disabled]")
          && "" !== candidateOption.text.trim()
          && !/^choose|please select/i.test(candidateOption.text.trim())),
        matchingOptions = selectableOptions.filter(selectableOption => {
          let optionText = selectableOption.text?.trim().toLowerCase(),
            optionTitle = selectableOption.title?.trim().toLowerCase(),
            optionValue = selectableOption.value?.trim().toLowerCase();
          return optionText === normalizedValue || optionTitle === normalizedValue || optionValue === normalizedValue
        });
      return 1 === matchingOptions.length && await selectOption(matchingOptions[0])
    };
  return await findAndSelectExactOption()
}
async function fillUltiproStateProvinceField(stateSelect, value, {
  timeoutMs: timeoutMs = STATE_OPTIONS_TIMEOUT_MS,
  intervalMs: intervalMs = CONTROL_POLL_INTERVAL_MS,
  settleMs: settleMs = DEPENDENT_FIELDS_SETTLE_MS
} = {}) {
  if (!stateSelect || !value) return false;
  let matchingSelect = getVisibleStateSelects().find(select => hasMatchingStateOption(select, value));
  if (!matchingSelect) {
    console.info(
      "[Ultipro][State / Province] waiting for Country-dependent live options",
      { initialOptionCount: stateSelect.options.length }
    );
    let observeTarget = document.querySelector("#OpportunityApply") ?? document.documentElement,
      optionsReady = await (0, _observer.waitForCondition)(
        () => !!(matchingSelect = getVisibleStateSelects().find(candidateSelect => hasMatchingStateOption(candidateSelect, value))),
        { timeout: timeoutMs, interval: intervalMs, observeTarget: observeTarget }
      );
    if (!optionsReady || !matchingSelect)
      return console.warn(
        "[Ultipro][State / Province] fill skipped; reason=dependent-options-not-ready",
        { timeoutMs: timeoutMs }
      ),
        false
  }
  await selectExactOption(matchingSelect, value),
    settleMs > 0 && await (0, _delay.delay)(settleMs);
  let settledSelect = getVisibleStateSelects().find(liveSelect => hasMatchingStateOption(liveSelect, value));
  if (!settledSelect)
    return console.warn("[Ultipro][State / Province] fill skipped; reason=settled-control-not-ready"),
      false;
  let shouldReattempt = !isMatchingOptionSelected(settledSelect, value),
    fillSucceeded = !shouldReattempt || await selectExactOption(settledSelect, value),
    committed = fillSucceeded && isMatchingOptionSelected(settledSelect, value);
  return console.info("[Ultipro][State / Province] live fill result", {
    replacedControl: settledSelect !== stateSelect,
    reattempted: shouldReattempt,
    committed: committed
  }),
    committed
}
function getVisibleStateSelects() {
  return Array.from(document.querySelectorAll("select#State")).filter(isElementVisible)
}
function hasMatchingStateOption(select, value) {
  return Array.from(select.options).some(option => isOptionMatchingValue(option, value))
}
function isMatchingOptionSelected(select, value) {
  return isOptionMatchingValue(select.options[select.selectedIndex], value)
}
function isOptionMatchingValue(option, value) {
  let normalizedValue = value.trim().toLowerCase();
  if (!option
    || !normalizedValue
    || option.disabled
    || !option.text.trim()
    || /^choose|please select/i.test(option.text.trim()))
    return false;
  let optionText = option.text.trim().toLowerCase(),
    optionTitle = option.title.trim().toLowerCase(),
    optionValue = option.value.trim().toLowerCase();
  return (0, _choiceMatch.isExactChoiceMatch)(optionText, normalizedValue)
    || (0, _choiceMatch.isExactChoiceMatch)(optionTitle, normalizedValue)
    || (0, _choiceMatch.isExactChoiceMatch)(optionValue, normalizedValue)
}
function getContactInformationPanel() {
  let panelTitle = Array.from(document.querySelectorAll('[data-automation="panel-title"]'))
    .find(titleElement => titleElement.textContent?.trim() === "Contact Information");
  return panelTitle?.closest("single-edit-panel") ?? null
}
async function openUltiproContactInformationEditor() {
  let panel = getContactInformationPanel();
  if (!panel)
    return console.warn("[Ultipro][Contact Information] open failed; reason=panel-not-found"),
      false;
  if (1 === getVisibleCountrySelects().length) return true;
  let editButton = panel.querySelector('button[data-automation="primary-action-button"][aria-label="Edit Contact Information"]');
  if (!editButton || !isElementVisible(editButton) || editButton.disabled)
    return console.warn("[Ultipro][Contact Information] open failed; reason=edit-button-not-ready"),
      false;
  editButton.click();
  let opened = await (0, _observer.waitForCondition)(() => 1 === getVisibleCountrySelects().length, {
    timeout: CONTACT_EDITOR_TIMEOUT_MS,
    interval: CONTROL_POLL_INTERVAL_MS,
    observeTarget: panel
  });
  return console.info(`[Ultipro][Contact Information] open result; opened=${opened}`),
    opened
}
async function cancelUltiproContactInformationEditor() {
  let panel = getContactInformationPanel();
  if (!panel) return false;
  if (0 === getVisibleCountrySelects().length) return true;
  let cancelButton = panel.querySelector('button[data-automation="cancel-button"]');
  if (!cancelButton || !isElementVisible(cancelButton))
    return console.warn("[Ultipro][Contact Information] cancel failed; reason=cancel-button-not-ready"),
      false;
  cancelButton.click();
  let cancelled = await (0, _observer.waitForCondition)(() => 0 === getVisibleCountrySelects().length, {
    timeout: CONTACT_EDITOR_TIMEOUT_MS,
    interval: CONTROL_POLL_INTERVAL_MS,
    observeTarget: panel
  });
  return console.info(`[Ultipro][Contact Information] cancel result; cancelled=${cancelled}`),
    cancelled
}
async function prefillUltiproCountry(country) {
  let resolvedCountry = (0, _autofillCountry.resolveAutofillCountry)(country),
    countrySelects = getVisibleCountrySelects();
  if (1 !== countrySelects.length
    && (console.info(`[Ultipro][Country] waiting for visible control; candidateCount=${countrySelects.length}`),
      await (0, _observer.waitForCondition)(() => 1 === getVisibleCountrySelects().length, {
        timeout: COUNTRY_CONTROL_TIMEOUT_MS,
        interval: CONTROL_POLL_INTERVAL_MS,
        observeTarget: document.documentElement
      }),
      countrySelects = getVisibleCountrySelects()),
    1 !== countrySelects.length)
    return console.warn(`[Ultipro][Country] prefill skipped; reason=visible-country-control-count; candidateCount=${countrySelects.length}`),
      false;
  let countrySelect = countrySelects[0],
    requestedCountry = resolvedCountry,
    previousCountry = getControlDisplayValue(countrySelect),
    isAlreadySelected = previousCountry.toLowerCase() === requestedCountry.toLowerCase(),
    dependentFieldsSignature = getCountryDependentFieldsSignature(),
    fillSucceeded = isAlreadySelected || await fillSelectField(countrySelect, requestedCountry),
    committedCountry = getControlDisplayValue(countrySelect),
    committed = fillSucceeded && committedCountry.toLowerCase() === requestedCountry.toLowerCase();
  if (!committed)
    return console.warn("[Ultipro][Country] prefill failed", {
      requestedCountry: requestedCountry,
      previousCountry: previousCountry,
      committedCountry: committedCountry
    }),
      false;
  let dependentFieldsChanged = await waitForCountryDependentFieldsToSettle(dependentFieldsSignature, !isAlreadySelected);
  return console.info("[Ultipro][Country] prefill committed", {
    requestedCountry: requestedCountry,
    previousCountry: previousCountry,
    dependentFieldsChanged: dependentFieldsChanged
  }),
    true
}
function getVisibleCountrySelects() {
  return Array.from(document.querySelectorAll("select#Country")).filter(isElementVisible)
}
function getCountryDependentFieldsSignature() {
  let dependentElements = Array.from(document.querySelectorAll("#CountryQuestions input,#CountryQuestions select,#CountryQuestions textarea,#ApplicationQuestions input,#ApplicationQuestions select,#ApplicationQuestions textarea,#Questions input,#Questions select,#Questions textarea,select#State option"));
  return dependentElements.map(element => element instanceof HTMLOptionElement
      ? `option:${element.value}:${element.textContent?.trim() ?? ""}`
      : [
        element.tagName,
        element.id,
        element.getAttribute("name") ?? "",
        element.getAttribute("type") ?? "",
        element.getAttribute("data-automation") ?? ""
      ].join(":"))
    .join("|")
}
async function waitForCountryDependentFieldsToSettle(initialSignature, expectChange) {
  let observeTarget = document.querySelector("#OpportunityApply") ?? document.documentElement,
    changed = getCountryDependentFieldsSignature() !== initialSignature;
  expectChange
    && !changed
    && (changed = await (0, _observer.waitForCondition)(() => getCountryDependentFieldsSignature() !== initialSignature, {
      timeout: DEPENDENT_FIELDS_CHANGE_TIMEOUT_MS,
      interval: CONTROL_POLL_INTERVAL_MS,
      observeTarget: observeTarget
    }));
  let lastSignature = getCountryDependentFieldsSignature(),
    lastChangeAt = Date.now();
  return await (0, _observer.waitForCondition)(
    () => {
      let currentSignature = getCountryDependentFieldsSignature();
      return currentSignature !== lastSignature
        ? (changed = true,
          lastSignature = currentSignature,
          lastChangeAt = Date.now(),
          false)
        : Date.now() - lastChangeAt >= DEPENDENT_FIELDS_SETTLE_MS
    },
    {
      timeout: DEPENDENT_FIELDS_CHANGE_TIMEOUT_MS + DEPENDENT_FIELDS_SETTLE_MS,
      interval: CONTROL_POLL_INTERVAL_MS,
      observeTarget: observeTarget
    }
  ),
    changed
}
async function fillVisibleContactFieldsFromHiddenPrefill() {
  let filledLabels = [];
  for (let contactField of CONTACT_PREFILL_FIELDS) {
    let controls = Array.from(document.querySelectorAll(`#${CSS.escape(contactField.id)}`)),
      visibleControl = controls.find(isElementVisible);
    if (!visibleControl || hasMeaningfulControlValue(visibleControl)) continue;
    let hiddenValue = controls
      .filter(control => control !== visibleControl && !isElementVisible(control))
      .map(getControlDisplayValue)
      .find(candidateValue => isMeaningfulValue(candidateValue));
    if (!hiddenValue) continue;
    let filled = visibleControl instanceof HTMLSelectElement
      ? await fillSelectField(visibleControl, hiddenValue)
      : await fillInputTextField(visibleControl, hiddenValue);
    filled && filledLabels.push(contactField.label)
  }
  return filledLabels
}
function isElementVisible(element) {
  let computedStyle = window.getComputedStyle(element),
    rect = element.getBoundingClientRect();
  return "none" !== computedStyle.display && "hidden" !== computedStyle.visibility && rect.width > 0 && rect.height > 0
}
function hasMeaningfulControlValue(control) {
  return isMeaningfulValue(getControlDisplayValue(control))
}
function getControlDisplayValue(control) {
  if (control instanceof HTMLSelectElement) {
    let select = control;
    return select.options[select.selectedIndex]?.textContent?.trim() || ""
  }
  return (control.value || "").trim()
}
function isMeaningfulValue(value) {
  return !!value && !/^choose|please select/i.test(value.trim())
}
function isTrackableFormField(field) {
  if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)
    || field.disabled)
    return false;
  if (field instanceof HTMLInputElement) {
    let inputType = (field.type || "text").toLowerCase();
    return ["text", "email", "tel", "search", "url", "number", "date"].includes(inputType)
  }
  return true
}
let SAVED_EXPERIENCE_ROWS_SELECTOR = "#WorkExperienceSection ul.listtype > li.row, #WorkExperienceSection ul.listtype > li[data-automation='panel-list-item'], #EducationSection ul.listtype > li.row, #EducationSection ul.listtype > li[data-automation='panel-list-item'], #ResumeParsingUploader [data-automation='work-experience-item'], #ResumeParsingUploader [data-automation='education-panel']";
function getUltiproSavedExperienceRowsSignature() {
  return Array
    .from(document.querySelectorAll(SAVED_EXPERIENCE_ROWS_SELECTOR))
    .map((row, index) => [
      "row",
      index,
      row.querySelector("strong")?.textContent?.trim()
        || Array
          .from(row.querySelectorAll("input, textarea, select"))
          .map(rowField => rowField.value?.trim() || "")
          .filter(Boolean)
          .join("|")
        || row.textContent?.trim()
        || ""
    ].join(":"))
    .join("\n")
}
function hasVisibleParsedExperienceItems() {
  return Array.from(document.querySelectorAll("#ResumeParsingUploader [data-automation='work-experience-item'], #ResumeParsingUploader [data-automation='education-panel']"))
    .some(item => !(0, _rules.isElementHidden)(item))
}
function getUltiproResumeParserStateSignature() {
  let fieldSignatures = Array
      .from(document.querySelectorAll("input, textarea, select"))
      .filter(isTrackableFormField)
      .map(field => ["field", field.tagName, field.id, field.getAttribute("name") || "", field.value || ""].join(":")),
    savedRowsSignature = getUltiproSavedExperienceRowsSignature();
  return [...fieldSignatures, savedRowsSignature].filter(Boolean).join("\n")
}
function getResumeParsingIndicator() {
  let parsingBindings = Array.from(document.querySelectorAll("[data-bind]"))
    .filter(element => {
      let dataBind = element.getAttribute("data-bind") || "";
      return dataBind.includes("isParsingResume") && dataBind.includes("visible")
    });
  return parsingBindings.find(binding => !!binding.querySelector("#EducationSection") || !!binding.querySelector("#WorkExperienceSection"))
    ?? null
}
function isUltiproResumeParsing() {
  let parsingIndicator = getResumeParsingIndicator();
  return !(!parsingIndicator || hasVisibleParsedExperienceItems()) && (0, _rules.isElementHidden)(parsingIndicator)
}
async function waitForUltiproResumeParsingToFinish(options = {}) {
  let startReason;
  let timeoutMs = options.timeoutMs ?? RESUME_PARSING_TIMEOUT_MS,
    parsingIndicator = getResumeParsingIndicator(),
    observeTarget = document.documentElement ?? parsingIndicator ?? undefined,
    intervalMs = options.intervalMs ?? RESUME_PARSER_POLL_INTERVAL_MS,
    hasInitialSignature = undefined !== options.initialSignature;
  if (!hasInitialSignature && !parsingIndicator) return true;
  if (hasInitialSignature) {
    let started = await (0, _observer.waitForCondition)(
      () => {
        let currentIndicator = getResumeParsingIndicator();
        return currentIndicator && (0, _rules.isElementHidden)(currentIndicator)
          ? (startReason = "parsing-state", true)
          : undefined !== options.initialSavedRowsSignature
            && getUltiproSavedExperienceRowsSignature() !== options.initialSavedRowsSignature
            && (startReason = "saved-rows", true)
      },
      {
        timeout: options.startTimeoutMs ?? RESUME_PARSER_START_TIMEOUT_MS,
        interval: intervalMs,
        observeTarget: observeTarget
      }
    );
    if (!started)
      return console.warn(
        "[Ultipro] resume parser did not start before timeout; structured experience fill will be skipped",
        { hasParsingBinding: !!parsingIndicator }
      ),
        false;
    console.log(
      "[Ultipro] resume parser cycle started",
      { reason: startReason, hasParsingBinding: !!parsingIndicator }
    )
  }
  let isParsingFinished = () => {
      if (hasVisibleParsedExperienceItems()) return true;
      let latestIndicator = getResumeParsingIndicator();
      return !parsingIndicator || !!latestIndicator && !(0, _rules.isElementHidden)(latestIndicator)
    },
    finished = !!isParsingFinished()
      || await (0, _observer.waitForCondition)(
        isParsingFinished,
        { timeout: timeoutMs, interval: intervalMs, observeTarget: observeTarget }
      );
  if (!finished)
    return console.warn("[uploadResume] Timed out waiting for UKG isParsingResume() to clear"),
      false;
  if (hasInitialSignature) {
    let settled = await waitForUltiproResumeParserFieldsToSettle(
      options.initialSignature,
      { stableMs: options.stableMs, intervalMs: intervalMs }
    );
    if (!settled) return false;
    console.log(
      "[Ultipro] resume parser cycle completed",
      { reason: startReason, hasParsingBinding: !!parsingIndicator }
    )
  }
  return true
}
async function waitForUltiproResumeParserFieldsToSettle(initialSignature, options = {}) {
  let changeTimeoutMs = options.changeTimeoutMs ?? RESUME_PARSER_START_TIMEOUT_MS,
    stableMs = options.stableMs ?? RESUME_PARSER_STABLE_MS,
    intervalMs = options.intervalMs ?? RESUME_PARSER_POLL_INTERVAL_MS,
    noChangeTimeoutMs = options.noChangeTimeoutMs ?? RESUME_PARSER_NO_CHANGE_TIMEOUT_MS,
    startedAt = Date.now(),
    lastSignature = initialSignature,
    lastChangeAt = Date.now(),
    hasChanged = false;
  for (; Date.now() - startedAt < changeTimeoutMs;) {
    let currentSignature = getUltiproResumeParserStateSignature(),
      isParsing = isUltiproResumeParsing();
    if (currentSignature !== lastSignature) lastSignature = currentSignature,
      lastChangeAt = Date.now(),
      hasChanged = true;
    else if (hasChanged && !isParsing && Date.now() - lastChangeAt >= stableMs) return true;
    else if (!hasChanged && !isParsing && Date.now() - startedAt >= noChangeTimeoutMs) return true;
    await (0, _delay.delay)(intervalMs)
  }
  return console.warn("[uploadResume] Timed out waiting for Ultipro parser field rewrite"),
    false
}
async function fillCheckboxField(field, value) {
  let rawValue = Array.isArray(value) ? value[0] : value,
    normalizedValue = String(rawValue).trim().toLowerCase(),
    checkboxes = field.$checkboxs || [];
  if (0 === checkboxes.length) {
    let checkboxInput = field.$input;
    if (checkboxInput && "checkbox" === checkboxInput.type) {
      let shouldCheck;
      if (Array.isArray(value) && 1 !== value.length || !["string", "boolean", "number"].includes(typeof rawValue))
        return false;
      if (["true", "yes", "1", "false", "no", "0"].includes(normalizedValue)) shouldCheck = ["true", "yes", "1"].includes(normalizedValue);
      else {
        let nonEmptyOptions = (field.options ?? []).filter(option => option.trim()),
          optionLabel = 1 === nonEmptyOptions.length
            ? nonEmptyOptions[0]
            : 0 === nonEmptyOptions.length ? (0, _fieldLabel.formatFieldLabelForDisplay)(field.label) : undefined;
        if (!(0, _choiceMatch.isExactChoiceMatch)(optionLabel, rawValue)) return false;
        shouldCheck = true
      }
      let originalOwnerDocument = checkboxInput.ownerDocument,
        originalParent = checkboxInput.parentElement,
        originalForm = checkboxInput.form,
        originalId = checkboxInput.id,
        originalName = checkboxInput.name,
        isSameCheckbox = () => isControlInteractable(checkboxInput)
          && checkboxInput.ownerDocument === originalOwnerDocument
          && checkboxInput.parentElement === originalParent
          && checkboxInput.form === originalForm
          && checkboxInput.id === originalId
          && checkboxInput.name === originalName
          && "checkbox" === checkboxInput.type
          && !checkboxInput.closest("[inert], [aria-disabled='true']");
      return !!isSameCheckbox()
        && (await fillCheckbox(checkboxInput, shouldCheck),
          isSameCheckbox()
            && checkboxInput.checked === shouldCheck
            && checkboxInput.checkValidity?.() !== false
            && checkboxInput.getAttribute?.("aria-invalid") !== "true")
    }
    return false
  }
  for (let checkbox of checkboxes) {
    let checkboxValue = checkbox.value?.toLowerCase() || "",
      checkboxLabel = checkbox.nextElementSibling?.textContent?.trim().toLowerCase() || "";
    if (checkboxValue === normalizedValue || checkboxLabel === normalizedValue) {
      if (checkbox.disabled || false === checkbox.isConnected) return false;
      return checkbox.checked || checkbox.click(),
        await (0, _delay.delay)(100),
        false !== checkbox.isConnected && !checkbox.disabled && true === checkbox.checked
    }
  }
  return false
}
async function fillCheckbox(checkbox, shouldCheck) {
  checkbox.checked !== shouldCheck && (checkbox.click(), await (0, _delay.delay)(100))
}
async function fillMultiSelectField(field, value) {
  let select = field.$input;
  if (!select) return;
  let firstValue = Array.isArray(value) ? value[0] : value;
  await fillSelectField(select, firstValue),
    await (0, _delay.delay)(200);
  let checkboxLabel = select.parentElement?.querySelector("div.checkbox label"),
    labelSpan = checkboxLabel?.querySelector("span:not(.sr-only)"),
    labelText = labelSpan?.textContent?.trim() || "";
  if (!labelText) return;
  let checkbox = select.parentElement?.querySelector("div.checkbox input[type='checkbox']");
  if (!checkbox) return;
  let selectedText = select.options[select.selectedIndex]?.text?.trim().toLowerCase() || "",
    values = Array.isArray(value) ? value : [value],
    isSelectedRequested = values.some(requestedValue => selectedText === String(requestedValue).trim().toLowerCase());
  isSelectedRequested || (await fillCheckbox(checkbox, true),
    await (0, _delay.delay)(200))
}
let RESUME_UPLOAD_INPUT_SELECTOR = "#ResumeParsingUploader input[type='file'], #section-header-resumeParsingUploader input[type='file'], [data-automation='resumeparsinguploader-container'] input[type='file']";
function getResumeUploadInput() {
  return document.querySelector(RESUME_UPLOAD_INPUT_SELECTOR)
    || (0, _xpath.getFirstOrderedNode)("//*[@id='ResumeParsingUploader' or @data-automation='resumeparsinguploader-container' or @id='section-header-resumeParsingUploader']//input[@type='file']")
}
function hasResumeUploadInput() {
  return !!getResumeUploadInput()
}
function hasSelectedUltiproResumeFile() {
  let input = getResumeUploadInput();
  return !!(input?.files?.length || input?.value)
}
async function uploadResume(resume, updateProgress, updateFilledProgress) {
  let input = getResumeUploadInput();
  if (!input) return console.warn("Resume input not found"), false;
  let initialSignature = getUltiproResumeParserStateSignature(),
    initialSavedRowsSignature = getUltiproSavedExperienceRowsSignature(),
    resumeDataTransfer = await (0, _answer.fetchPdfAsBlob)(resume);
  return await (0, _dom.uploadFiles)(
    input,
    resumeDataTransfer,
    updateProgress,
    updateFilledProgress,
    "Resume/CV"
  ),
    await (0, _getTargetOrTimeoutDefault.default)(
      () => document.querySelector(".upload-complete"),
      () => false,
      5
    ),
    await waitForUltiproResumeParsingToFinish({
      initialSignature: initialSignature,
      initialSavedRowsSignature: initialSavedRowsSignature
    })
}
async function fillSkills(skills, markFilled) {
  let requestedSkills = skills.map(skill => String(skill ?? "").trim()).filter(trimmedSkill => trimmedSkill.length > 0);
  if (!requestedSkills.length) return false;
  let skillsSection = document.querySelector("#CandidateSkills");
  if (!skillsSection) return false;
  let editButton = skillsSection.querySelector('button[data-automation="primary-action-button"]');
  if (!editButton) return false;
  editButton.click(), await (0, _delay.delay)(300);
  let getCommittedSkills = () => new Set(Array
      .from(skillsSection.querySelectorAll('div[data-automation="selected-item"] strong[data-automation="skill-label"]'))
      .map(skillLabel => skillLabel.textContent?.trim().toLowerCase() || "")
      .filter(Boolean)),
    committedSkills = getCommittedSkills(),
    skillInput = skillsSection.querySelector("input[type='text'][aria-label='Skills']");
  if (!skillInput)
    return console.warn(
      "[Ultipro][Skills] scoped input unavailable",
      { requestedCount: requestedSkills.length }
    ),
      false;
  for (let requestedSkill of (console.info("[Ultipro][Skills] fill started", {
    requestedCount: requestedSkills.length,
    existingCount: committedSkills.size,
    scopedInput: true
  }),
    requestedSkills)) {
    let normalizedSkill = requestedSkill.toLowerCase();
    if (committedSkills.has(normalizedSkill)) continue;
    await fillInputTextField(skillInput, requestedSkill),
      await (0, _delay.delay)(100);
    let addButton = skillInput.closest("div.form-inline")?.querySelector("button");
    addButton?.click(),
      await (0, _delay.delay)(100),
      committedSkills = getCommittedSkills()
  }
  let missingCount = requestedSkills.filter(pendingSkill => !committedSkills.has(pendingSkill.toLowerCase())).length;
  if (missingCount > 0)
    return console.warn("[Ultipro][Skills] tag commit incomplete", {
      requestedCount: requestedSkills.length,
      committedCount: requestedSkills.length - missingCount,
      missingCount: missingCount
    }),
      false;
  await (0, _delay.delay)(200);
  let saveButton = skillsSection.querySelector('button[data-automation="save-button"]');
  return saveButton
    ? (saveButton.click(),
      markFilled("Skills"),
      console.info("[Ultipro][Skills] fill completed", {
        requestedCount: requestedSkills.length,
        committedCount: requestedSkills.length
      }),
      await (0, _delay.delay)(600),
      true)
    : (console.warn(
      "[Ultipro][Skills] save button unavailable",
      { requestedCount: requestedSkills.length }
    ),
      false)
}
async function fillBehaviorsAndMotivations(field, values) {
  let requestedItems = normalizeChoiceLabels(values);
  if (!requestedItems || 0 === requestedItems.length) return;
  let container = field.$input;
  if (!container) return;
  let getSelectedItems = () => {
      let itemElements = container.querySelectorAll('ul.listtype > li[data-automation="selected-item"]');
      return Array
        .from(itemElements)
        .map(itemElement => (itemElement.querySelector("strong")?.textContent || itemElement.textContent || "").trim().toLowerCase())
        .filter(Boolean)
    },
    selectedItems = getSelectedItems(),
    normalizedRequested = requestedItems.map(requestedItem => requestedItem.trim().toLowerCase()),
    isAlreadySelected = selectedItems.length === normalizedRequested.length
      && normalizedRequested.every(normalizedItem => selectedItems.includes(normalizedItem));
  if (isAlreadySelected) return;
  let editButton = container.querySelector('button[data-automation="primary-action-button"]');
  if (!editButton) {
    console.warn(`Edit button not found for ${field.label}`);
    return
  }
  editButton.click(), await (0, _delay.delay)(300);
  let existingItems = Array.from(container.querySelectorAll('ul.listtype > li[data-automation="selected-item"]'));
  for (let existingItem of existingItems) {
    let removeButton = existingItem.querySelector('button[data-automation="item-remove-button"], button[aria-label*="emove" i], button.close, button[type="button"].btn-link');
    removeButton && (removeButton.click(), await (0, _delay.delay)(200))
  }
  let select = container.querySelector("select");
  if (!select) {
    console.warn(`Select element not found for ${field.label}`);
    return
  }
  for (let itemLabel of requestedItems) {
    await fillSelectField(select, itemLabel),
      await (0, _delay.delay)(200);
    let selectedText = select.options[select.selectedIndex]?.text?.trim() || "",
      isMatched = (0, _choiceMatch.isExactChoiceMatch)(selectedText, itemLabel);
    if (!isMatched) {
      console.warn(`[${field.label}] match failed, skipping "${itemLabel}" (currently selected "${selectedText}")` /*zh*/);
      continue
    }
    let addButton = container.querySelector('button[data-automation="item-add-button"]');
    addButton
      ? (addButton.click(), await (0, _delay.delay)(400))
      : console.warn(`Add button not found for ${field.label}`)
  }
  let saveButton = container.querySelector('button[data-automation="save-button"]');
  saveButton ? saveButton.click() : console.warn(`Save button not found for ${field.label}`),
    await (0, _delay.delay)(300)
}
function normalizeChoiceLabels(values) {
  if (!values?.length) return [];
  let labels = [];
  return (labels = "object" == typeof values[0] && null !== values[0] && "label" in values[0] ? values.map(option => option.label) : values).filter(label => label && "" !== label.trim())
}
function isSectionEmpty(section, _sectionSelector) {
  let rowSelector = 'ul.listtype > li[data-automation="selected-item"], ul.listtype > li[data-automation="panel-list-item"], ul.listtype > li.row',
    rows = section.querySelectorAll(rowSelector);
  return (rows?.length ?? 0) === 0
}
function getProfileValueForLabel(profileData, label) {
  if (null == label || "string" != typeof label) return "";
  let labelWithoutLicense = label.replace(/^license/i, ""),
    labelWithoutLink = label.replace(/^link/i, "");
  return profileData[label]
    ?? profileData[labelWithoutLicense]
    ?? profileData[labelWithoutLink]
    ?? ("Link Title" === labelWithoutLink ? profileData.LinkTitle : undefined)
    ?? ""
}
function hasAllRequiredTextData(fields, profileData, sectionName) {
  let requiredTextFields = fields.filter(field => field.type === _enums.FIELD_TYPE.TEXT && field.required);
  if (0 === requiredTextFields.length) return true;
  for (let requiredField of requiredTextFields) {
    let label = requiredField.label,
      rawValue = getProfileValueForLabel(profileData, label),
      trimmedValue = null != rawValue ? String(rawValue).trim() : "";
    if (!trimmedValue)
      return console.warn(`${sectionName}: missing required data "${label}", not opening the dialog (it is opened only when all required items are present)` /*zh*/),
        false
  }
  return true
}
function getLabeledInputFromColumn(column) {
  let formGroup = column.querySelector("div.form-group") ?? column,
    labelElement = formGroup.querySelector("label"),
    labelText = labelElement?.textContent?.trim() ?? "";
  if (!labelText) {
    let control = formGroup.querySelector("input, select, textarea, ukg-date-input-text"),
      ariaLabel = control?.getAttribute("aria-label")?.trim();
    ariaLabel && (labelText = ariaLabel)
  }
  if (!labelText) return null;
  let labelFor = labelElement?.getAttribute("for") ?? "",
    input = null;
  return (labelFor && (input = formGroup.querySelector(`input#${CSS.escape(labelFor)}, textarea#${CSS.escape(labelFor)}`)),
    input || (input = formGroup.querySelector("ukg-date-input-text")),
    input || (input = formGroup.querySelector("input[type='text'], textarea")),
    input)
    ? { labelText: labelText, input: input }
    : null
}
function forEachTextFieldLabel(fields, handleLabel) {
  for (let field of fields)
    field.type === _enums.FIELD_TYPE.TEXT && field.label && handleLabel(field.label)
}
async function fillCertifications(fields, profileData, markFilled, markUnfilled) {
  let sectionSelector = "#LicensesAndCertificationsSection",
    sectionName = "Certifications";
  if (!fields || 0 === fields.length) return;
  if (!profileData) {
    forEachTextFieldLabel(fields, markUnfilled);
    return
  }
  let section = document.querySelector(sectionSelector);
  if (!section) {
    console.warn(`${sectionName} section not found: ${sectionSelector}`),
      forEachTextFieldLabel(fields, markUnfilled);
    return
  }
  let isEmpty = isSectionEmpty(section, sectionSelector);
  if (!isEmpty) {
    forEachTextFieldLabel(fields, markFilled);
    return
  }
  let hasRequiredData = hasAllRequiredTextData(fields, profileData, sectionName);
  if (!hasRequiredData) {
    forEachTextFieldLabel(fields, markUnfilled);
    return
  }
  let addButton = section.querySelector('button[data-automation="primary-action-button"]');
  if (!addButton) {
    let rawSectionId = sectionSelector.replace("#", "");
    addButton = (0, _xpath.getFirstOrderedNode)(`//*[@id='${rawSectionId}']//button[@data-automation='primary-action-button']`)
  }
  if (!addButton) {
    console.warn(`Add button not found for ${sectionName}\uff0csectionId=${sectionSelector}`),  // \uff0c = full-width ,
      forEachTextFieldLabel(fields, markUnfilled);
    return
  }
  addButton.click(), await (0, _delay.delay)(300);
  let inputsByLabel = new Map,
    sectionId = sectionSelector.replace("#", ""),
    columnXPath = "//*[@id='LicensesAndCertificationsSection']//div[contains(@class, 'col-md-16') or contains(@class, 'col-md-8')]",
    columns = (0, _xpath.getOrderedNodes)(columnXPath);
  for (let column of columns) {
    let collapsePanel = column.closest("div.collapse");
    if (collapsePanel && !collapsePanel.classList.contains("in")) continue;
    let labeledInput = getLabeledInputFromColumn(column);
    if (!labeledInput) continue;
    let{ labelText: labelText, input: input } = labeledInput;
    inputsByLabel.set(labelText, input),
      labelText.toLowerCase().includes("license") || inputsByLabel.set("license" + labelText, input)
  }
  let filledLabels = new Set;
  for (let field of fields) {
    if (field.type !== _enums.FIELD_TYPE.TEXT) continue;
    let label = field.label,
      rawValue = getProfileValueForLabel(profileData, label),
      trimmedValue = null != rawValue ? String(rawValue).trim() : "";
    if (!trimmedValue) continue;
    let targetInput = inputsByLabel.get(label);
    if (targetInput) {
      let filled = await fillInputTextField(targetInput, trimmedValue);
      filled && filledLabels.add(label), await (0, _delay.delay)(100)
    }
  }
  let saveButton = section.querySelector('button[data-automation="save-button"]');
  if (saveButton
    || (saveButton = (0, _xpath.getFirstOrderedNode)(`//*[@id='${sectionId}']//button[@data-automation='save-button']`)),
    !saveButton || saveButton.disabled || saveButton.matches?.(":disabled"))
    console.warn(`${sectionName}: save button not found, data-automation='save-button'` /*zh*/),
      forEachTextFieldLabel(fields, markUnfilled);
  else {
    saveButton.click(), await (0, _delay.delay)(300);
    let remainingSaveButton = section.querySelector('button[data-automation="save-button"]'),
      saveSucceeded = (!remainingSaveButton || (0, _rules.isElementHidden)(remainingSaveButton))
        && !isSectionEmpty(section, sectionSelector);
    forEachTextFieldLabel(
      fields,
      fieldLabel => saveSucceeded && filledLabels.has(fieldLabel) ? markFilled(fieldLabel) : markUnfilled(fieldLabel)
    )
  }
}
async function fillLicenses(fields, profileData, markFilled, markUnfilled) {
  let sectionSelector = "#CandidateLinkEdit",
    sectionName = "Links";
  if (!fields || 0 === fields.length) return;
  if (!profileData) {
    forEachTextFieldLabel(fields, markUnfilled);
    return
  }
  let section = document.querySelector(sectionSelector);
  if (!section) {
    console.warn(`${sectionName} section not found: ${sectionSelector}`),
      forEachTextFieldLabel(fields, markUnfilled);
    return
  }
  let isEmpty = isSectionEmpty(section, sectionSelector);
  if (!isEmpty) {
    forEachTextFieldLabel(fields, markFilled);
    return
  }
  let hasRequiredData = hasAllRequiredTextData(fields, profileData, sectionName);
  if (!hasRequiredData) {
    forEachTextFieldLabel(fields, markUnfilled);
    return
  }
  let addButton = (0, _xpath.getFirstOrderedNode)("//*[@id='CandidateLinkEdit']//button[@data-automation='primary-action-button' and not(contains(@style, 'display: none'))]");
  if (!addButton) {
    console.warn(`Add button not found for ${sectionName}`),
      forEachTextFieldLabel(fields, markUnfilled);
    return
  }
  addButton.click(), await (0, _delay.delay)(300);
  let inputsByLabel = new Map,
    sectionId = sectionSelector.replace("#", ""),
    columnXPath = "//*[@id='CandidateLinkEdit']//div[contains(@class, 'col-sm-14') or contains(@class, 'col-sm-10')]",
    columns = (0, _xpath.getOrderedNodes)(columnXPath);
  for (let column of columns) {
    let labeledInput = getLabeledInputFromColumn(column);
    if (!labeledInput) continue;
    let{ labelText: labelText, input: input } = labeledInput;
    inputsByLabel.set(labelText, input),
      labelText.toLowerCase().includes("link") || inputsByLabel.set("link" + labelText, input)
  }
  let filledLabels = new Set;
  for (let field of fields) {
    if (field.type !== _enums.FIELD_TYPE.TEXT) continue;
    let label = field.label,
      rawValue = getProfileValueForLabel(profileData, label),
      trimmedValue = null != rawValue ? String(rawValue).trim() : "";
    if (!trimmedValue) continue;
    let targetInput = inputsByLabel.get(label);
    if (targetInput) {
      let filled = await fillInputTextField(targetInput, trimmedValue);
      filled && filledLabels.add(label), await (0, _delay.delay)(100)
    }
  }
  let saveButton = section.querySelector('button[data-automation="save-button"]');
  if (saveButton
    || (saveButton = (0, _xpath.getFirstOrderedNode)(`//*[@id='${sectionId}']//button[@data-automation='save-button']`)),
    !saveButton || saveButton.disabled || saveButton.matches?.(":disabled"))
    console.warn(`${sectionName}: save button not found, data-automation='save-button'` /*zh*/),
      forEachTextFieldLabel(fields, markUnfilled);
  else {
    saveButton.click(), await (0, _delay.delay)(300);
    let remainingSaveButton = section.querySelector('button[data-automation="save-button"]'),
      saveSucceeded = (!remainingSaveButton || (0, _rules.isElementHidden)(remainingSaveButton))
        && !isSectionEmpty(section, sectionSelector);
    forEachTextFieldLabel(
      fields,
      fieldLabel => saveSucceeded && filledLabels.has(fieldLabel) ? markFilled(fieldLabel) : markUnfilled(fieldLabel)
    )
  }
}
async function fillRace(race) {
  let raceSelect = document.querySelector('select#Race[name="Race"]');
  raceSelect && race && (await fillSelectField(raceSelect, race),
    await (0, _delay.delay)(200))
}
async function addEducationSection(count) {
  let section = document.querySelector("#EducationSection");
  if (!section) return;
  let addButton = section.querySelector('collapsible-panel-button > button[data-automation="primary-action-button"]');
  if (addButton)
    for (let i = 0; i < count; i++) {
      addButton.click(), await (0, _delay.delay)(300);
      let cancelButton = section.querySelector('button[data-automation="cancel-button"]');
      cancelButton?.click(), await (0, _delay.delay)(200)
    }
}
async function addEmploymentSection(count) {
  let section = document.querySelector("#WorkExperienceSection");
  if (!section) return;
  let addButton = section.querySelector('collapsible-panel-button > button[data-automation="primary-action-button"]');
  if (addButton)
    for (let i = 0; i < count; i++) {
      addButton.click(), await (0, _delay.delay)(300);
      let cancelButton = section.querySelector('button[data-automation="cancel-button"]');
      cancelButton?.click(), await (0, _delay.delay)(200)
    }
}

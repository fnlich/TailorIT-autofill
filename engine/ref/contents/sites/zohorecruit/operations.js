// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "clearAllPopups", () => clearAllPopups),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "addEducationRow", () => addEducationRow),
  parcelHelpers.export(exports, "fillZohoDropdownDirectly", () => fillZohoDropdownDirectly),
  parcelHelpers.export(exports, "addExperienceRow", () => addExperienceRow),
  parcelHelpers.export(exports, "submitApplication", () => submitApplication),
  parcelHelpers.export(exports, "fillPhoneField", () => fillPhoneField),
  parcelHelpers.export(
    exports,
    "waitForZohoPhoneFieldSettled",
    () => waitForZohoPhoneFieldSettled
  ),
  parcelHelpers.export(exports, "isZohoNativeTextValueValid", () => isZohoNativeTextValueValid),
  parcelHelpers.export(exports, "fillAutocompleteField", () => fillAutocompleteField),
  parcelHelpers.export(exports, "formatZohoDateValue", () => formatZohoDateValue),
  parcelHelpers.export(exports, "fillZohoDateField", () => fillZohoDateField),
  parcelHelpers.export(
    exports,
    "selectZohoAutocompleteOption",
    () => selectZohoAutocompleteOption
  ),
  parcelHelpers.export(
    exports,
    "findUniqueZohoAutocompleteOptionItem",
    () => findUniqueZohoAutocompleteOptionItem
  ),
  parcelHelpers.export(
    exports,
    "clearZohoAutocompleteForInput",
    () => clearZohoAutocompleteForInput
  ),
  parcelHelpers.export(exports, "fillAgreementCheckbox", () => fillAgreementCheckbox),
  parcelHelpers.export(exports, "fillMultiCheckbox", () => fillMultiCheckbox),
  parcelHelpers.export(exports, "fillZohoSkillSetField", () => fillZohoSkillSetField),
  parcelHelpers.export(exports, "checkCoverLetter", () => checkCoverLetter),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter);
var _dayjs = require("dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs),
  _filler = require("~contents/shared/filler"),
  _answer = require("~contents/methods/answer"),
  _cancellation = require("~contents/methods/cancellation"),
  _choiceMatch = require("~contents/methods/choice-match"),
  _dom = require("~contents/methods/dom"),
  _phoneCountryCode = require("./phone-country-code"),
  _locationOperation = require("./location-operation");
let FILE_REMOVE_BUTTON_SELECTOR = ".lyteFileUpdClose, .lyteFileUpdRemove, .lyteFileUpdDelete, lyte-file-close";
async function clearAllPopups() {
  let mouseEventInit = { bubbles: true, cancelable: true, view: window, clientX: 1, clientY: 1 };
  document.body.dispatchEvent(new MouseEvent("mousedown", mouseEventInit)),
    document.body.dispatchEvent(new MouseEvent("mouseup", mouseEventInit)),
    await new Promise(resolve => setTimeout(resolve, 100))
}
async function preFillForm() {
  let addRowButtons = document.querySelectorAll('button.tabular-group-add, button[id*="add-row"], .crux-tabular-component button');
  if (0 !== addRowButtons.length) {
    for (let addButton of Array.from(addRowButtons))
      if (addButton.offsetWidth > 0 && addButton.offsetHeight > 0) {
        let formRow = addButton.closest(".crc-form-row") || document.body;
        if (formRow.querySelector(".tabular-delect-btn, .tabular-delete-btn")) continue;
        try {
          addButton.click(),
            await new Promise(resolve => setTimeout(resolve, 800))
        } catch (error) {
          console.error("[Zoho-Ops] Failed to click the button:" /*zh*/, error)
        }
      }
  }
}
async function uploadResume(resume, updateProgress, updateFilledProgress) {
  if (!resume) return;
  let resumeComponentSelector = 'rec-file-upload-component[cx-prop-zcqa="manual_RESUME"]',
    getResumeInput = () => document.querySelector(resumeComponentSelector)?.querySelector("input.fileuploadInput"),
    isInputUsable = input => !!(input?.isConnected && !input.disabled && !input.matches(":disabled"));
  if (!isInputUsable(getResumeInput())) throw new _filler.FillError("(ZohoRecruit) Resume input not available");
  let dataTransfer = await (0, _answer.fetchPdfAsBlob)(resume);
  if (!dataTransfer?.files?.length)
    throw new _filler.FillError("(ZohoRecruit) Resume download returned no files");
  if (!isInputUsable(getResumeInput())) throw new _filler.FillError("(ZohoRecruit) Resume input not available");
  let resumeComponent = document.querySelector(resumeComponentSelector),
    removeButtons = Array.from(resumeComponent?.querySelectorAll(FILE_REMOVE_BUTTON_SELECTOR) || []);
  removeButtons.length
    && (removeButtons.forEach(removeButton => removeButton.click()),
      await new Promise(resolve => setTimeout(resolve, 1e3)));
  let resumeInput = getResumeInput();
  if (!isInputUsable(resumeInput)) throw new _filler.FillError("(ZohoRecruit) Resume input not available after removal");
  await (0, _dom.uploadFiles)(
    resumeInput,
    dataTransfer,
    updateProgress,
    updateFilledProgress,
    "Resume/CV"
  )
}
async function addEducationRow(rowIndex) {
  let educationSection = document.querySelector('.crc-form-row[aria-label="Educational Details"]');
  if (!educationSection) {
    console.error("[Zoho-Ops] Education history section container not found" /*zh*/);
    return
  }
  if ("number" == typeof rowIndex) {
    let existingRows = educationSection.querySelectorAll(".tabular-main-div");
    if (existingRows.length > rowIndex) return
  }
  let addButton = educationSection.querySelector("button.tabular-group-add");
  addButton
    ? (addButton.click(),
      await new Promise(resolve => setTimeout(resolve, 800)))
    : console.error("[Zoho-Ops] .tabular-group-add button not found in the education section" /*zh*/)
}
async function fillZohoDropdownDirectly(rule, value) {
  let dropdown = rule.$input,
    isDropdownEnabled = () => !!(dropdown?.isConnected
      && "true" !== dropdown.getAttribute("aria-disabled")
      && "true" !== dropdown.getAttribute("lt-prop-disabled")
      && !dropdown.hasAttribute("disabled"));
  if (!isDropdownEnabled() || "string" != typeof value || !value.trim()) return false;
  await clearAllPopups();
  let targetValue = value.trim(),
    isMonthField = /^(?:(?:start|end|from|to)\s+)?month$/i.test(rule.label.trim()),
    monthNames = [
      "january", "february", "march", "april", "may", "june", "july", "august", "september", "october",
      "november", "december"
    ],
    parseMonth = monthText => {
      let normalizedMonth = monthText.trim().toLowerCase();
      if (/^(?:0?[1-9]|1[0-2])$/.test(normalizedMonth)) return Number(normalizedMonth);
      let monthIndex = monthNames.findIndex(monthName => normalizedMonth === monthName || normalizedMonth === monthName.slice(0, 3));
      return monthIndex < 0 ? undefined : monthIndex + 1
    },
    targetMonth = isMonthField ? parseMonth(targetValue) : undefined;
  if (isMonthField && undefined === targetMonth) return false;
  let matchesTarget = optionText => isMonthField ? parseMonth(optionText) === targetMonth : optionText.toLowerCase() === targetValue.toLowerCase(),
    isPhoneCountryField = /^(phone country code|country phone code)$/i.test(rule.label),
    isPhoneCountrySelected = () => {
      let flagCode = dropdown.querySelector(".flag-drop-code"),
        flagText = flagCode?.textContent?.trim() || "",
        flagLabel = flagCode?.getAttribute("aria-label") || "";
      if (/^\+\d+$/.test(targetValue)) return (0, _phoneCountryCode.extractDialCode)(flagText || flagLabel) === (0, _phoneCountryCode.extractDialCode)(targetValue);
      let countryText = flagLabel || flagText;
      return /[a-z]/i.test(countryText)
        && !!(0, _phoneCountryCode.findZohoPhoneCountryOption)([{ textContent: countryText }], targetValue)
    };
  if (isPhoneCountryField && isPhoneCountrySelected())
    return console.info(
      "[ZohoRecruit][section-field] phone-country-readback",
      { matched: true, phase: "existing" }
    ),
      true;
  let dropBodyId = dropdown.querySelector(".lyteDummyEventContainer")?.getAttribute("aria-controls"),
    dropBody = document.querySelector(`lyte-drop-body[id="${dropBodyId}"]`),
    dropItems = Array.from(dropBody?.querySelectorAll("lyte-drop-item") || []),
    matchingItems = dropItems.filter(dropItem => matchesTarget(dropItem.textContent?.trim() || "")),
    targetItem = isPhoneCountryField
      ? (0, _phoneCountryCode.findZohoPhoneCountryOption)(dropItems, targetValue)
      : isMonthField && 1 !== matchingItems.length ? undefined : matchingItems[0],
    isItemSelectable = item => item.isConnected
      && !item.matches(":disabled")
      && !item.hasAttribute("disabled")
      && "true" !== item.getAttribute("aria-disabled")
      && !item.classList.contains("cruxDisabled")
      && !item.classList.contains("lyteDropdownDisabled")
      && !item.classList.contains("lyteDropItemDisabled");
  if (isDropdownEnabled() && targetItem && isItemSelectable(targetItem)) {
    if (targetItem.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
      targetItem.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
      targetItem.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })),
      await new Promise(resolve => setTimeout(resolve, 200)),
      isPhoneCountryField) {
      let isMatched = isPhoneCountrySelected();
      return console.info(
        "[ZohoRecruit][section-field] phone-country-readback",
        { matched: isMatched, phase: "after-selection" }
      ),
        isMatched
    }
    let selectedText = dropdown.querySelector("lyte-drop-button")?.textContent?.replace(/\s+/g, " ").trim() || "";
    return !!(isDropdownEnabled() && matchesTarget(selectedText))
  }
  return console.info("[ZohoRecruit][section-field] dropdown-option-missing", { label: rule.label }),
    false
}
async function addExperienceRow(rowIndex) {
  let experienceSection = document.querySelector('.crc-form-row[aria-label="Experience Details"]');
  if (!experienceSection) return;
  if ("number" == typeof rowIndex) {
    let existingRows = experienceSection.querySelectorAll(".tabular-main-div");
    if (existingRows.length > rowIndex) return
  }
  let addButton = experienceSection.querySelector("button.tabular-group-add");
  addButton && (addButton.click(),
    await new Promise(resolve => setTimeout(resolve, 800)))
}
async function submitApplication() {
  let submitButton = document.querySelector('button[data-zcqa="saveCandidate"], #saveCandidate, .crm-button-save');
  if (submitButton) {
    if (submitButton.disabled || submitButton.classList.contains("lyteDisabled")) {
      console.warn("[ZohoRecruit] Button is currently disabled, skipping click" /*zh*/);
      return
    }
    submitButton.click()
  } else
    console.error("[ZohoRecruit] Could not find a valid submit button" /*zh*/)
}
async function fillPhoneField(rule, phoneNumber, country, addressCountry) {
  let phoneDigits = String(phoneNumber ?? "").replace(/\D/g, ""),
    countryName = country || "",
    countryDropdown = rule.$countryCode || rule.$input?.closest("crux-phone-component")?.querySelector("lyte-dropdown"),
    dropdownTrigger = countryDropdown?.querySelector(".lyteDummyEventContainer"),
    dialCode = "",
    selectedCountryText = "";
  if (countryDropdown && dropdownTrigger) {
    toggleDropdown(dropdownTrigger),
      await new Promise(resolve => setTimeout(resolve, 500));
    let countryOptions = getCountryDropItems(countryDropdown),
      countryOption = countryName
        ? (0, _phoneCountryCode.findZohoPhoneCountryOption)(
          countryOptions,
          countryName,
          addressCountry
        )
        : (0, _phoneCountryCode.findZohoPhoneCountryOption)(countryOptions, "United States");
    countryOption
      && (selectedCountryText = countryOption.textContent || "",
        dialCode = (0, _phoneCountryCode.extractDialCode)(selectedCountryText),
        clickDropItem(countryOption),
        await waitForCountrySelection(countryDropdown, dropdownTrigger, selectedCountryText, dialCode)),
      await closeCountryDropdown(countryDropdown, dropdownTrigger)
  }
  let phoneInput = rule.$input;
  if (phoneInput) {
    let formattedPhone = (0, _phoneCountryCode.formatZohoPhoneNumber)(phoneNumber, dialCode);
    await setNativeValue(phoneInput, formattedPhone || phoneDigits),
      phoneInput.dispatchEvent(new Event("input", { bubbles: true })),
      phoneInput.dispatchEvent(new Event("change", { bubbles: true })),
      phoneInput.dispatchEvent(new Event("blur", { bubbles: true }))
  }
  await waitForZohoPhoneFieldSettled(rule)
}
function toggleDropdown(trigger) {
  trigger.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
    trigger.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
    trigger.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }))
}
function clickDropItem(dropItem) {
  dropItem.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
    dropItem.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
    dropItem.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }))
}
function getCountryDropItems(dropdown) {
  let dropBodyId = dropdown.querySelector(".lyteDummyEventContainer")?.getAttribute("aria-controls");
  if (dropBodyId) {
    let dropBody = document.getElementById(dropBodyId),
      dropItems = Array.from(dropBody?.querySelectorAll("lyte-drop-item") || [])
        .filter(item => item instanceof HTMLElement && !!item.textContent?.trim());
    if (dropItems.length > 0) return dropItems
  }
  return Array.from(document.querySelectorAll("lyte-drop-item"))
    .filter(fallbackItem => fallbackItem instanceof HTMLElement && !!fallbackItem.textContent?.trim())
}
async function waitForCountrySelection(dropdown, trigger, countryText, dialCode) {
  let normalizedCountry = (0, _phoneCountryCode.normalizePhoneCountry)(countryText);
  for (let attempt = 0; attempt < 12; attempt++) {
    let flagLabel = dropdown.querySelector(".flag-drop-code")?.getAttribute("aria-label") || "",
      flagText = dropdown.querySelector(".flag-drop-code")?.textContent || "",
      isExpanded = trigger?.getAttribute("aria-expanded") === "true",
      normalizedFlag = (0, _phoneCountryCode.normalizePhoneCountry)(`${flagLabel} ${flagText}`),
      dialCodeMatches = !dialCode || normalizedFlag.includes(dialCode.toLowerCase()),
      countryMatches = !normalizedCountry || normalizedFlag.includes(normalizedCountry);
    if (!isExpanded && dialCodeMatches && countryMatches) return;
    await new Promise(resolve => setTimeout(resolve, 150))
  }
}
async function closeCountryDropdown(dropdown, trigger) {
  trigger?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })),
    trigger?.dispatchEvent(new KeyboardEvent("keyup", { key: "Escape", bubbles: true, cancelable: true })),
    trigger?.blur(),
    trigger?.getAttribute("aria-expanded") === "true" && toggleDropdown(trigger),
    dropdown?.blur?.(),
    await new Promise(resolve => setTimeout(resolve, 120)),
    await clearAllPopups(),
    await new Promise(resolveAfterClear => setTimeout(resolveAfterClear, 120))
}
async function waitForZohoPhoneFieldSettled(rule) {
  let phoneInput = rule?.$input,
    countryDropdown = rule?.$countryCode || phoneInput?.closest("crux-phone-component")?.querySelector("lyte-dropdown"),
    dropdownTrigger = countryDropdown?.querySelector(".lyteDummyEventContainer"),
    initialDigits = String(phoneInput?.value ?? "").replace(/\D/g, "");
  for (let attempt = 0; attempt < 10; attempt++) {
    let dropBodyId = dropdownTrigger?.getAttribute("aria-controls") || "",
      dropBody = dropBodyId ? document.getElementById(dropBodyId) : null,
      isExpanded = dropdownTrigger?.getAttribute("aria-expanded") === "true",
      isDropBodyVisible = !!(dropBody && dropBody.childElementCount > 0 && dropBody.getBoundingClientRect().height > 0),
      currentDigits = String(phoneInput?.value ?? "").replace(/\D/g, "");
    if (!isExpanded && !isDropBodyVisible && currentDigits === initialDigits) return;
    await new Promise(resolve => setTimeout(resolve, 150))
  }
}
function isZohoNativeTextValueValid(input) {
  return input.isConnected
    && "true" !== input.getAttribute("aria-invalid")
    && (input.maxLength < 0 || input.value.length <= input.maxLength)
    && input.validity.valid
}
function isInputEditable(input) {
  return input.isConnected
    && !input.disabled
    && !input.readOnly
    && !input.matches(":disabled")
    && "true" !== input.getAttribute("aria-disabled")
}
function canAcceptValue(input, value) {
  if (!isInputEditable(input) || !value.trim() || input.maxLength >= 0 && value.length > input.maxLength) return false;
  let probeInput = input.cloneNode(false);
  return probeInput.value = value, probeInput.validity.valid
}
async function fillAutocompleteField(rule, value) {
  let input = rule.$input, textValue = String(value ?? "");
  if (!input || !canAcceptValue(input, textValue)) return false;
  await clearAllPopups();
  let isAutocomplete = input.closest("lyte-autocomplete")
    || rule.label.toLowerCase().includes("city")
    || rule.label.toLowerCase().includes("state")
    || rule.label.toLowerCase().includes("zip");
  if (!isAutocomplete)
    return await setNativeValue(input, textValue),
      input.dispatchEvent(new Event("input", { bubbles: true })),
      input.dispatchEvent(new Event("change", { bubbles: true })),
      input.dispatchEvent(new Event("blur", { bubbles: true })),
      await new Promise(resolve => setTimeout(resolve, 100)),
      isInputEditable(input) && isZohoNativeTextValueValid(input) && input.value === textValue;
  {
    let isSelected = await selectZohoAutocompleteOption(rule, textValue);
    if (!isSelected) throw new _filler.FillError(`No matching autocomplete option for label: ${rule.label}`)
  }
  return isInputEditable(input) && isZohoNativeTextValueValid(input) && !!input.value.trim()
}
function formatZohoDateValue(dateValue) {
  let parsedDate = (0, _dayjsDefault.default)(dateValue);
  if (!parsedDate.isValid()) return null;
  let isoMatch = dateValue.match(/^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/),
    usMatch = dateValue.match(/^(\d{2})\/(\d{2})\/(\d{4})$/),
    dateParts = isoMatch
      ? [Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3])]
      : usMatch ? [Number(usMatch[3]), Number(usMatch[1]), Number(usMatch[2])] : null;
  return dateParts
    && (parsedDate.year() !== dateParts[0] || parsedDate.month() + 1 !== dateParts[1] || parsedDate.date() !== dateParts[2])
    ? null
    : parsedDate.format("MM/DD/YYYY")
}
async function fillZohoDateField(rule, value) {
  let input = rule?.$input;
  if (!input || "string" != typeof value || !value.trim()) return false;
  let formattedDate = formatZohoDateValue(value.trim());
  return !!(formattedDate && canAcceptValue(input, formattedDate))
    && (input.focus(),
      !!canAcceptValue(input, formattedDate)
        && (await setNativeValue(input, formattedDate),
          input.dispatchEvent(new Event("input", { bubbles: true })),
          input.dispatchEvent(new Event("change", { bubbles: true })),
          input.dispatchEvent(new Event("blur", { bubbles: true })),
          await new Promise(resolve => setTimeout(resolve, 100)),
          isInputEditable(input) && isZohoNativeTextValueValid(input) && input.value === formattedDate))
}
async function selectZohoAutocompleteOption(rule, value, qualifiers = [], options = {}) {
  let input = rule?.$input;
  if (!input || !canAcceptValue(input, String(value ?? ""))) return false;
  input.focus(),
    input.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })),
    input.dispatchEvent(new MouseEvent("mouseup", { bubbles: true })),
    input.dispatchEvent(new MouseEvent("click", { bubbles: true })),
    await setNativeValue(input, value),
    input.dispatchEvent(new Event("input", { bubbles: true })),
    await new Promise(resolve => setTimeout(resolve, 250));
  let optionItems = await waitForAutocompleteOptions(input, options.exactOnly),
    targetOption = options.exactOnly
      ? (0, _locationOperation.findExactZohoRecruitCityOption)(optionItems, value)
      : findUniqueZohoAutocompleteOptionItem(optionItems, value, qualifiers);
  if (!targetOption) return await clearZohoAutocompleteForInput(input), false;
  let optionId = targetOption.getAttribute("data-value") || "";
  targetOption.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
    targetOption.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
    targetOption.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })),
    await new Promise(resolveAfterSelect => setTimeout(resolveAfterSelect, 250)),
    await dismissAutocomplete(input);
  let isCommitted = isInputEditable(input)
    && isZohoNativeTextValueValid(input)
    && !!input.value.trim()
    && (!options.exactOnly || isCityValueCommitted(input, value, optionId));
  return isCommitted
}
async function setNativeValue(input, value) {
  let elementPrototype = input instanceof HTMLTextAreaElement ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype,
    valueSetter = Object.getOwnPropertyDescriptor(elementPrototype, "value")?.set;
  valueSetter ? valueSetter.call(input, value) : input.value = value;
  try {
    let valueTracker = input?._valueTracker;
    valueTracker?.setValue && valueTracker.setValue("")
  } catch (error) {
    console.warn("[ZohoAutocomplete] value tracker sync skipped", error)
  }
}
async function waitForAutocompleteOptions(input, exactOnly = false) {
  let autocomplete = input.closest("lyte-autocomplete"),
    dropdown = autocomplete?.querySelector("lyte-dropdown") || input.closest("lyte-dropdown"),
    dropBodyId = dropdown?.querySelector(".lyteDummyEventContainer")?.getAttribute("aria-controls") || "";
  for (let attempt = 0; attempt < 8; attempt++) {
    let items = [];
    if (dropBodyId) {
      let dropBody = document.getElementById(dropBodyId);
      items = Array.from(dropBody?.querySelectorAll("lyte-drop-item") || [])
        .filter(item => item instanceof HTMLElement && !!item.textContent?.trim())
    }
    if (0 === items.length
      && autocomplete
      && !exactOnly
      && (items = Array.from(autocomplete.querySelectorAll("lyte-drop-item"))
        .filter(localItem => localItem instanceof HTMLElement && !!localItem.textContent?.trim())),
      items.length > 0)
      return items;
    await new Promise(resolve => setTimeout(resolve, 120))
  }
  return []
}
function normalizeText(text) {
  return String(text ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
}
function getOptionLabel(option) {
  return option.querySelector(".cxLookupDropboxLabel")?.textContent?.trim() || option.textContent?.trim() || ""
}
function getLocationAliases(value) {
  let aliasMap = {
      il: ["illinois"],
      mi: ["michigan"],
      ny: ["new york"],
      on: ["ontario"],
      qc: ["quebec"],
      us: ["united states"],
      usa: ["united states"],
      "united states of america": ["united states"]
    },
    normalizedValue = normalizeText(value);
  return [normalizedValue, ...aliasMap[normalizedValue] || []]
}
function splitLocationParts(text) {
  return String(text ?? "").split(/[,-]/).map(part => normalizeText(part)).filter(Boolean)
}
function hasLocationPart(optionLabel, term) {
  let parts = splitLocationParts(optionLabel);
  return getLocationAliases(term).some(alias => parts.includes(alias))
}
function findUniqueZohoAutocompleteOptionItem(items, value, qualifiers = []) {
  let normalizedValue = normalizeText(value);
  if (!normalizedValue) return null;
  let normalizedQualifiers = qualifiers.map(qualifier => normalizeText(qualifier)).filter(Boolean),
    candidates = items.filter(item => {
      let optionLabel = getOptionLabel(item),
        normalizedLabel = normalizeText(optionLabel);
      return normalizedLabel === normalizedValue
        || !!hasLocationPart(optionLabel, normalizedValue)
          && normalizedQualifiers.every(normalizedQualifier => hasLocationPart(optionLabel, normalizedQualifier))
    });
  return 1 === candidates.length ? candidates[0] : null
}
function isCityValueCommitted(input, expectedValue, expectedOptionId) {
  if (!input.isConnected) return false;
  let textComponent = input.closest("crux-text-component"),
    dropdown = input.closest("lyte-dropdown");
  return (0, _locationOperation.isZohoRecruitCityValueCommitted)({
    inputValue: input.value,
    expectedValue: expectedValue,
    expectedOptionId: expectedOptionId,
    selectedOptionId: dropdown?.getAttribute("lt-prop-selected") || "",
    componentSelectedValue: textComponent?.getAttribute("selected-value") || ""
  })
}
async function clearZohoAutocompleteForInput(input) {
  await setNativeValue(input, ""),
    input.dispatchEvent(new Event("input", { bubbles: true })),
    await dismissAutocomplete(input)
}
async function dismissAutocomplete(input) {
  input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })),
    input.dispatchEvent(new KeyboardEvent("keyup", { key: "Escape", bubbles: true, cancelable: true })),
    input.blur(),
    await new Promise(resolve => setTimeout(resolve, 120)),
    await clearAllPopups(),
    await new Promise(resolveAfterClear => setTimeout(resolveAfterClear, 120))
}
function getCheckboxLabel(checkbox) {
  let lyteCheckbox = checkbox.closest("lyte-checkbox"),
    checkboxInputs = lyteCheckbox?.querySelectorAll('input[type="checkbox"]');
  if (checkboxInputs && (1 !== checkboxInputs.length || checkboxInputs[0] !== checkbox)) return "";
  let labels = Array.from(checkbox.labels || []);
  if (labels.length > 1) return "";
  let labelElement = labels[0] || checkbox.closest("label"),
    labelClone = labelElement?.cloneNode(true);
  return labelClone?.querySelectorAll("input").forEach(nestedInput => nestedInput.remove()),
    lyteCheckbox?.getAttribute("lt-prop-label")?.trim()
      || checkbox.getAttribute("data-label")?.trim()
      || labelClone?.textContent?.trim()
      || ""
}
function isAgreementCheckbox(checkbox) {
  let checkboxLabel = checkbox.closest("label.lyteCheckbox.lyteDefault");
  if (!checkboxLabel || checkbox.closest(".tabular-main-div, .crc-form-tabularrow")) return false;
  let checkboxInputs = checkboxLabel.querySelectorAll('input[type="checkbox"]');
  return 1 === checkboxInputs.length
    && checkboxInputs[0] === checkbox
    && /^(?:(?:by\s+(?:checking|selecting|ticking)\s+(?:this|the)\s+(?:box|checkbox)[,.]?\s*)|(?:yes[,.:]?\s+))?(?:i|we)\s+(?:hereby\s+)?(?:(?:agree|accept|consent|acknowledge|certify|authorize)\b|(?:have\s+)?(?:read|reviewed)\b.{0,160}\b(?:agree|accept|consent|acknowledge)\b)/i.test(getCheckboxLabel(checkbox).replace(/^\s*\*\s*/, ""))
}
function isCheckboxInteractive(checkbox) {
  return checkbox.isConnected
    && !checkbox.matches(":disabled")
    && !checkbox.closest('[hidden], [aria-hidden="true"], [aria-disabled="true"]')
}
function resolveCheckboxSelection(checkboxes, answer) {
  let answerValues = Array.isArray(answer) ? answer : [answer];
  if (!answerValues.length
    || answerValues.some(answerValue => !["string", "boolean", "number"].includes(typeof answerValue) || !String(answerValue).trim()))
    return null;
  let selectedCheckboxes = new Set;
  for (let answerItem of answerValues) {
    let normalizedAnswer = (0, _choiceMatch.normalizeChoiceText)(String(answerItem)),
      matchedCheckbox = 1 === checkboxes.length && isAgreementCheckbox(checkboxes[0]) && ["true", "yes", "1"].includes(normalizedAnswer)
        ? checkboxes[0]
        : (0, _choiceMatch.findExactChoice)(checkboxes, String(answerItem), getCheckboxLabel);
    if (!matchedCheckbox) return null;
    selectedCheckboxes.add(matchedCheckbox)
  }
  return selectedCheckboxes
}
async function fillAgreementCheckbox(rules = [], answers = {}, onFilled) {
  let agreementCheckboxes = Array.from(document.querySelectorAll('label.lyteCheckbox.lyteDefault input[type="checkbox"]'))
      .filter(isAgreementCheckbox),
    allSucceeded = true,
    reportedLabels = new Set;
  for (let checkbox of agreementCheckboxes) {
    let matchingRules = rules.filter(candidateRule => candidateRule.$checkboxs?.includes(checkbox));
    if (matchingRules.length > 1) {
      allSucceeded = false;
      continue
    }
    let rule = matchingRules[0],
      label = rule?.label || getCheckboxLabel(checkbox),
      hasAnswer = Object.prototype.hasOwnProperty.call(answers, label)
        || Object.keys(answers).some(answerKey => (0, _answer.isMatched)(label, answerKey)),
      selection = null;
    if (hasAnswer)
      try {
        if (selection = resolveCheckboxSelection(
          rule?.$checkboxs || [checkbox],
          (0, _answer.findValueInRecord)(label, answers)
        ),
          !selection?.has(checkbox)) {
          allSucceeded = false;
          continue
        }
      } catch {
        allSucceeded = false;
        continue
      }
    if (!await fillMultiCheckbox({ $checkboxs: [checkbox] }, [getCheckboxLabel(checkbox)])) {
      allSucceeded = false;
      continue
    }
    let ruleCheckboxes = rule?.$checkboxs || [];
    rule
      && !reportedLabels.has(rule.label)
      && ruleCheckboxes.length > 0
      && (!hasAnswer || selection?.size === ruleCheckboxes.length)
      && ruleCheckboxes.every(ruleCheckbox => isAgreementCheckbox(ruleCheckbox)
        && isCheckboxInteractive(ruleCheckbox)
        && ruleCheckbox.checked
        && ruleCheckbox.validity.valid)
      && (onFilled?.(rule.label), reportedLabels.add(rule.label))
  }
  return allSucceeded
}
async function fillMultiCheckbox(rule, answer) {
  let checkboxes = Array.from(rule.$checkboxs || []);
  if (!checkboxes.length
    || new Set(checkboxes).size !== checkboxes.length
    || checkboxes.some(checkbox => "checkbox" !== checkbox.type || !isCheckboxInteractive(checkbox))) return false;
  let targetCheckboxes = resolveCheckboxSelection(checkboxes, answer);
  if (!targetCheckboxes) return false;
  for (let checkedBox of checkboxes)
    checkedBox.checked && isAgreementCheckbox(checkedBox) && targetCheckboxes.add(checkedBox);
  let orderedCheckboxes = [
    ...targetCheckboxes,
    ...checkboxes.filter(remainingCheckbox => !targetCheckboxes.has(remainingCheckbox))
  ];
  for (let orderedCheckbox of orderedCheckboxes)
    if (!isCheckboxInteractive(orderedCheckbox)
      || orderedCheckbox.checked !== targetCheckboxes.has(orderedCheckbox)
        && (orderedCheckbox.click(),
          await new Promise(resolve => setTimeout(resolve, 100)),
          !isCheckboxInteractive(orderedCheckbox) || orderedCheckbox.checked !== targetCheckboxes.has(orderedCheckbox)))
      return false;
  return checkboxes.every(finalCheckbox => isCheckboxInteractive(finalCheckbox)
    && finalCheckbox.checked === targetCheckboxes.has(finalCheckbox)
    && (!finalCheckbox.checked || finalCheckbox.validity.valid))
}
async function fillZohoSkillSetField(rule, skills) {
  let skillInput = rule?.$input;
  if (!skillInput || !Array.isArray(skills) || 0 === skills.length) return false;
  let seenSkills = new Set,
    uniqueSkills = skills.filter(skill => {
        if ("string" != typeof skill || !skill.trim()) return false;
        let normalizedSkill = normalizeText(skill);
        return !seenSkills.has(normalizedSkill) && (seenSkills.add(normalizedSkill), true)
      })
      .map(uniqueSkill => uniqueSkill.trim());
  if (!uniqueSkills.length || !isInputEditable(skillInput)) return false;
  let addedCount = 0;
  for (let skillName of uniqueSkills) {
    if (!isInputEditable(skillInput)) return false;
    if (isSkillSelected(skillInput, skillName)) continue;
    if (addedCount >= 20) break;
    addedCount++,
      await setNativeValue(skillInput, skillName),
      skillInput.focus(),
      skillInput.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })),
      skillInput.dispatchEvent(new MouseEvent("mouseup", { bubbles: true })),
      skillInput.dispatchEvent(new MouseEvent("click", { bubbles: true })),
      skillInput.dispatchEvent(new Event("input", { bubbles: true }));
    let skillOption = await waitForSkillOption(skillInput, skillName);
    if (!skillOption) {
      skillInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
      continue
    }
    skillOption.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
      skillOption.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
      skillOption.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })),
      await (0, _cancellation.cancellableDelay)(250)
  }
  return !!isInputEditable(skillInput)
    && (await setNativeValue(skillInput, ""),
      skillInput.dispatchEvent(new Event("input", { bubbles: true })),
      await clearAllPopups(),
      isInputEditable(skillInput) && uniqueSkills.every(expectedSkill => isSkillSelected(skillInput, expectedSkill)))
}
async function waitForSkillOption(input, skillName) {
  let normalizedSkill = normalizeText(skillName);
  for (let attempt = 0; attempt < 10; attempt++) {
    let visibleOptions = Array.from(document.querySelectorAll('li[aria-label^="Ajouter une compétence"], li[aria-label^="Add skill"], li[role="button"]'))
        .filter(option => {
          let rect = option.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0
        }),
      matchingOption = visibleOptions.find(candidateOption => {
        let optionLabel = getSkillOptionLabel(candidateOption);
        return normalizeText(optionLabel) === normalizedSkill
      });
    if (matchingOption) return matchingOption;
    await (0, _cancellation.cancellableDelay)(150)
  }
  return null
}
function getSkillOptionLabel(option) {
  let ariaLabel = option.getAttribute("aria-label") || "";
  return ariaLabel
      .replace(/^Ajouter une comp\u00e9tence\s*[:\uff1a]\s*/i, "")  // \uff1a = full-width :
      .replace(
        /^Add skill\s*[:\uff1a]\s*/i,  // \uff1a = full-width :
        ""
      )
      .trim()
    || option.textContent?.trim()
    || ""
}
function isSkillSelected(input, skillName) {
  let skillsContainer = input.closest("skills-tag, rec-skills-component") || document,
    normalizedSkill = normalizeText(skillName);
  return Array.from(skillsContainer.querySelectorAll(".skl-selected-skill-li"))
    .some(skillItem => {
      let skillLabel = skillItem.querySelector("span")?.getAttribute("aria-label")
        || skillItem.querySelector("span")?.getAttribute("lt-prop-title")
        || skillItem.textContent
        || "";
      return normalizeText(skillLabel) === normalizedSkill
    })
}
function getCoverLetterUploadElements() {
  let container = document.querySelector('rec-file-upload-component[cx-prop-zcqa="manual_COVERLETTER"]')
    ?? document.querySelector('rec-file-upload-component[cx-prop-zcqa="manual_OTHERS"]');
  if (!container) return { container: null, input: null, uploadedFile: null, deleteButton: null };
  let fileInput = container.querySelector("input.fileuploadInput"),
    uploadedFile = container.querySelector(".lyteFileUpdListFile"),
    deleteButton = container.querySelector(FILE_REMOVE_BUTTON_SELECTOR);
  return {
    container: container,
    input: fileInput,
    uploadedFile: uploadedFile,
    deleteButton: deleteButton
  }
}
async function checkCoverLetter() {
  let maxAttempts = 30, intervalMs = 500;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    let{ container: container, input: fileInput } = getCoverLetterUploadElements();
    if (container && fileInput) {
      (0, _dom.postCoverLetterStatus)("required");
      return
    }
    await new Promise(resolve => setTimeout(resolve, intervalMs))
  }
  (0, _dom.postCoverLetterStatus)("")
}
async function uploadCoverLetter(coverLetter, updateProgress, updateFilledProgress) {
  let{ container: container, input: fileInput, uploadedFile: uploadedFile, deleteButton: deleteButton } = getCoverLetterUploadElements();
  if (fileInput) {
    if (uploadedFile && deleteButton) {
      let removeButtons = Array.from(container?.querySelectorAll?.(FILE_REMOVE_BUTTON_SELECTOR) ?? [deleteButton]);
      removeButtons.forEach(removeButton => removeButton.click()),
        await new Promise(resolve => setTimeout(resolve, 1e3))
    }
    await (0, _dom.uploadFiles)(
      fileInput,
      await (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetter),
      updateProgress,
      updateFilledProgress,
      "Cover Letter"
    )
  }
}

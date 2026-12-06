var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "findRipplehirePhoneCountryOption",
    () => _phoneCountryCode.findRipplehirePhoneCountryOption
  ),
  parcelHelpers.export(
    exports,
    "formatRipplehirePhoneValue",
    () => _phoneCountryCode.formatRipplehirePhoneValue
  ),
  parcelHelpers.export(
    exports,
    "normalizeRipplehireOptionText",
    () => normalizeRipplehireOptionText
  ),
  parcelHelpers.export(
    exports,
    "preselectExpectedSalaryCurrencyToUsd",
    () => preselectExpectedSalaryCurrencyToUsd
  ),
  parcelHelpers.export(
    exports,
    "getRipplehireMultiselectCandidateValues",
    () => getRipplehireMultiselectCandidateValues
  ),
  parcelHelpers.export(
    exports,
    "shouldKeepRipplehireCountryValue",
    () => shouldKeepRipplehireCountryValue
  ),
  parcelHelpers.export(exports, "fillAutocomplete", () => fillAutocomplete),
  parcelHelpers.export(exports, "fillMultiselect", () => fillMultiselect),
  parcelHelpers.export(
    exports,
    "fillCountryFromStateFallback",
    () => fillCountryFromStateFallback
  ),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillPhoneCountryCode", () => fillPhoneCountryCode),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioGroupField", () => fillRadioGroupField),
  parcelHelpers.export(exports, "agreementCheckboxField", () => agreementCheckboxField),
  parcelHelpers.export(
    exports,
    "openRipplehireResumeUploadInput",
    () => openRipplehireResumeUploadInput
  ),
  parcelHelpers.export(
    exports,
    "waitForRipplehireResumeFileReady",
    () => waitForRipplehireResumeFileReady
  ),
  parcelHelpers.export(
    exports,
    "confirmRipplehireResumeUpload",
    () => confirmRipplehireResumeUpload
  ),
  parcelHelpers.export(
    exports,
    "waitForRipplehireResumeParsingComplete",
    () => waitForRipplehireResumeParsingComplete
  ),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume);
var _choiceMatch = require("../../methods/choice-match"),
  _input = require("~contents/crawler/utils/input"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _observer = require("~contents/methods/observer"),
  _enums = require("~core/enums"),
  _delay = require("~utils/delay"),
  _phoneCountryCode = require("./phone-country-code");
function normalizeRipplehireOptionText(text) {
  return String(text || "").replace(/\s+/g, " ").trim().toLowerCase()
}
function getOptionText(option) {
  return option.textContent?.trim() || option.getAttribute("label")?.trim() || option.value?.trim() || ""
}
function preselectExpectedSalaryCurrencyToUsd() {
  let currencySelect = document.querySelector("select#currencySymbol, select[name='currencySymbol']");
  if (!currencySelect) return false;
  let usdOption = Array.from(currencySelect.options)
    .find(option => "$ - usd" === normalizeRipplehireOptionText(getOptionText(option)));
  return !!usdOption
    && (currencySelect.value === usdOption.value
      || (Array.from(currencySelect.options)
        .forEach(currentOption => {
          currentOption.selected = currentOption === usdOption
        }),
        currencySelect.value = usdOption.value,
        currencySelect.dispatchEvent(new Event("change", { bubbles: true })),
        currencySelect.dispatchEvent(new Event("input", { bubbles: true })),
        true))
}
function isPlaceholderText(text) {
  let normalizedText = normalizeRipplehireOptionText(text);
  return !normalizedText
    || normalizedText.startsWith("enter ")
    || normalizedText.startsWith("type ")
    || "select" === normalizedText
}
function findMatchingAvailableValue(availableValues, candidates) {
  let normalizedCandidates = candidates.map(normalizeRipplehireOptionText);
  return availableValues.find(availableValue => normalizedCandidates.includes(normalizeRipplehireOptionText(availableValue)))
    || ""
}
function getRipplehireMultiselectCandidateValues({ value: value, availableValues: availableValues = [] }) {
  let firstValue = Array.isArray(value) ? value[0] : value,
    trimmedValue = String(firstValue || "").trim();
  if (!trimmedValue) return [];
  let candidates = [trimmedValue],
    matchedAvailableValue = findMatchingAvailableValue(availableValues, candidates);
  return matchedAvailableValue && !candidates.includes(matchedAvailableValue) && candidates.push(matchedAvailableValue),
    candidates
}
function shouldKeepRipplehireCountryValue({ currentCountry: currentCountry, country: country, availableValues: availableValues = [] }) {
  if (!currentCountry) return false;
  let candidateValues = getRipplehireMultiselectCandidateValues({ value: country || "", availableValues: availableValues });
  return 0 === candidateValues.length || !!findMatchingAvailableValue([currentCountry], candidateValues)
}
function getAvailableSelectValues(container) {
  let select = container.querySelector("select");
  return select
    ? Array
      .from(select.options)
      .map(getOptionText)
      .filter(optionText => optionText && !isPlaceholderText(optionText))
    : []
}
function getFormGroupLabel(formGroup) {
  return formGroup.querySelector("label[for]")?.textContent?.replace(":", "").replace(/\s+/g, " ").trim() || ""
}
function getCurrentFieldValue(formGroup) {
  let select = formGroup.querySelector("select");
  if (select) {
    let selectedOption = Array.from(select.selectedOptions)
        .find(option => !isPlaceholderText(getOptionText(option) || option.value)),
      selectedValue = selectedOption && getOptionText(selectedOption) || select.value || "";
    if (selectedValue && !isPlaceholderText(selectedValue)) return selectedValue
  }
  let selectedText = formGroup.querySelector(".multiselect-selected-text")?.textContent?.trim();
  if (selectedText && !isPlaceholderText(selectedText)) return selectedText;
  let textInput = formGroup.querySelector("input:not([type='hidden']), textarea"),
    inputValue = textInput?.value?.trim() || "";
  return inputValue && !isPlaceholderText(inputValue) ? inputValue : ""
}
function syncMultiselectDisplay(container, value, displayText) {
  let select = container.querySelector("select");
  if (select) {
    let normalizedValue = normalizeRipplehireOptionText(value),
      matchedOption = Array.from(select.options)
        .find(option => normalizeRipplehireOptionText(option.value) === normalizedValue
          || normalizeRipplehireOptionText(getOptionText(option)) === normalizedValue);
    matchedOption
      && (select.value = matchedOption.value,
        matchedOption.selected = true,
        select.dispatchEvent(new Event("change", { bubbles: true })),
        select.dispatchEvent(new Event("input", { bubbles: true })))
  }
  let selectedTextElement = container.querySelector(".multiselect-selected-text");
  selectedTextElement && (selectedTextElement.textContent = displayText);
  let toggleButton = container.querySelector(".multiselect.dropdown-toggle");
  toggleButton?.setAttribute("title", displayText);
  let helpBlock = container.querySelector(".help-block");
  helpBlock && (helpBlock.style.display = "none")
}
function isMultiselectValueSelected(container, value, displayText = value) {
  let normalizedValue = normalizeRipplehireOptionText(value),
    normalizedDisplayText = normalizeRipplehireOptionText(displayText),
    selectedText = container.querySelector(".multiselect-selected-text")?.textContent?.trim(),
    normalizedSelectedText = normalizeRipplehireOptionText(selectedText);
  if (normalizedSelectedText === normalizedValue || normalizedSelectedText === normalizedDisplayText) return true;
  let select = container.querySelector("select");
  return !!select
    && Array.from(select.selectedOptions)
      .some(option => {
        let optionTexts = [option.value, getOptionText(option)].map(normalizeRipplehireOptionText);
        return optionTexts.includes(normalizedValue) || optionTexts.includes(normalizedDisplayText)
      })
}
async function fillAutocomplete(input, value) {
  input.focus(),
    await (0, _delay.delay)(100),
    input.value = value,
    input.dispatchEvent(new Event("input", { bubbles: true }));
  let firstSuggestion = null;
  for (let attempt = 0; attempt < 40 && !(firstSuggestion = document.querySelector(".pac-container .pac-item")); attempt++)
    await (0, _delay.delay)(150);
  firstSuggestion
    && (input.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", keyCode: 40, code: "ArrowDown", bubbles: true })),
      await (0, _delay.delay)(200),
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", keyCode: 13, code: "Enter", bubbles: true })),
      await (0, _delay.delay)(500),
      input.dispatchEvent(new Event("change", { bubbles: true })),
      input.setAttribute("value", input.value || ""),
      input.blur())
}
async function fillMultiselect(container, value) {
  let multiselect = container.querySelector("#multi-select") || container.querySelector(".multi-select");
  if (!multiselect) return false;
  let candidateValues = getRipplehireMultiselectCandidateValues({ value: value, availableValues: getAvailableSelectValues(container) });
  if (0 === candidateValues.length) return false;
  let trySelectValue = async candidateValue => {
    let multiselectRoot = container.querySelector("#multi-select") || container.querySelector(".multi-select");
    if (!multiselectRoot) return false;
    let toggleButton = multiselectRoot.querySelector(".multiselect.dropdown-toggle");
    if (!toggleButton) return false;
    toggleButton.scrollIntoView({ behavior: "smooth", block: "center" }),
      await (0, _delay.delay)(150),
      "true" !== toggleButton.getAttribute("aria-expanded") && (toggleButton.click(), await (0, _delay.delay)(400));
    let searchInput = multiselectRoot.querySelector(".singleselect-search");
    searchInput
      && (searchInput.value = candidateValue,
        searchInput.dispatchEvent(new Event("input", { bubbles: true })),
        searchInput.dispatchEvent(new Event("keyup", { bubbles: true })),
        await (0, _delay.delay)(500));
    let optionItems = multiselectRoot.querySelectorAll(".multiselect-container li"),
      isSelected = false;
    for (let optionItem of optionItems) {
      let optionLabel = optionItem.querySelector("label.multiselect-option-text"),
        radioInput = optionItem.querySelector('input[type="radio"]');
      if (!optionLabel || !radioInput || "" === radioInput.value) continue;
      let labelText = optionLabel.textContent?.replace(/\s+/g, " ").trim() || "",
        optionTexts = [labelText, radioInput.value].map(normalizeRipplehireOptionText);
      if (optionTexts.includes(normalizeRipplehireOptionText(candidateValue))) {
        multiselectRoot.querySelectorAll(".multiselect-container li.active")
          .forEach(activeItem => {
            activeItem.classList.remove("active")
          }),
          optionItem.classList.add("active"),
          radioInput.checked = true,
          radioInput.click(),
          radioInput.dispatchEvent(new Event("change", { bubbles: true }));
        let optionLink = optionItem.querySelector("a");
        optionLink?.click(),
          optionLabel.click(),
          syncMultiselectDisplay(multiselectRoot, radioInput.value, labelText),
          isSelected = true;
        break
      }
    }
    return !!isSelected && (await (0, _delay.delay)(200),
      isMultiselectValueSelected(multiselectRoot, candidateValue))
  };
  for (let candidate of candidateValues) {
    let isFilled = await trySelectValue(candidate);
    if (isFilled || (await (0, _delay.delay)(300),
      isFilled = await trySelectValue(candidate)),
      isFilled) return true
  }
  return false
}
async function fillCountryFromStateFallback(country) {
  let countryGroup = Array.from(document.querySelectorAll(".form-group:not(.hide)"))
    .find(formGroup => "country" === normalizeRipplehireOptionText(getFormGroupLabel(formGroup)));
  if (!countryGroup) return false;
  let currentCountry = getCurrentFieldValue(countryGroup);
  return !!shouldKeepRipplehireCountryValue({
      currentCountry: currentCountry,
      country: country,
      availableValues: getAvailableSelectValues(countryGroup)
    })
    || await fillMultiselect(countryGroup, country || "")
}
async function fillInputTextField(field, answer, phoneCountryCode) {
  let inputElement = field.$input;
  if (!inputElement) return;
  let multiselect = inputElement.querySelector("#multi-select");
  if (multiselect) return await fillMultiselect(inputElement, answer);
  if (!answer || "" === answer.trim()) return;
  if (field.type === _enums.FIELD_TYPE.NUMBER && /notice\s*period/i.test(field.label) && !/^\d+$/.test(answer.trim()))
    return false;
  if (inputElement.scrollIntoView({ behavior: "smooth", block: "center" }),
    await (0, _delay.delay)(100),
    inputElement.classList.contains("pac-target-input") && inputElement instanceof HTMLInputElement) {
    await fillAutocomplete(inputElement, answer);
    return
  }
  field.label.includes("City") && (answer = answer.replace(/\s+/g, ""));
  let selectedFlag = inputElement.closest?.(".intl-tel-input")?.querySelector(".selected-flag");
  selectedFlag && (answer = (0, _phoneCountryCode.formatRipplehirePhoneValue)(answer, phoneCountryCode));
  let beforeLength = inputElement.value?.length || 0;
  await (0, _input.fillDefaultInputField)(inputElement, answer);
  let contactFieldKind = "emailAddr" === inputElement.id || inputElement.getAttribute?.("name") === "emailAddr"
    ? "email"
    : "phoneNo" === inputElement.id || inputElement.getAttribute?.("name") === "phoneNo" ? "phone" : null;
  if (!contactFieldKind) return;
  let isCommitted = "phone" === contactFieldKind
    ? inputElement.value.replace(/\D/g, "") === answer.replace(/\D/g, "")
    : inputElement.value.trim() === answer.trim();
  return console.debug(`[RippleHire][contact-field] ${JSON.stringify({
    field: contactFieldKind,
    answerPresent: answer.length > 0,
    answerLength: answer.length,
    beforeLength: beforeLength,
    afterLength: inputElement.value?.length || 0,
    committed: isCommitted
  })}`),
    isCommitted
}
async function fillPhoneCountryCode(field, answer) {
  if (field.label !== _phoneCountryCode.RIPPLEHIRE_PHONE_COUNTRY_CODE_LABEL) return false;
  let firstAnswer = (Array.isArray(answer) ? answer : [answer]).find(value => String(value ?? "").trim()),
    countryQuery = String(firstAnswer ?? "").trim();
  if (!countryQuery) return false;
  let input = field.$input,
    intlTelInput = input?.closest?.(".intl-tel-input"),
    selectedFlag = intlTelInput?.querySelector(".selected-flag");
  if (!intlTelInput || !selectedFlag) return false;
  let countryItems = Array.from(intlTelInput.querySelectorAll("li.country")),
    countryOption = (0, _phoneCountryCode.findRipplehirePhoneCountryOption)(countryQuery, countryItems);
  if (!countryOption) return false;
  let isCountrySelected = () => {
    if (countryOption.classList?.contains("active")) return true;
    let currentCode = (0, _phoneCountryCode.readRipplehirePhoneCountryCode)(input);
    return !!currentCode
      && (0, _phoneCountryCode.findRipplehirePhoneCountryOption)(currentCode, [countryOption]) === countryOption
  };
  if (isCountrySelected()) return true;
  let selectCountry = async() => (selectedFlag.scrollIntoView({ behavior: "smooth", block: "center" }),
    selectedFlag.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
    selectedFlag.click(),
    await (0, _delay.delay)(100),
    countryOption.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
    countryOption.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
    countryOption.click(),
    await (0, _delay.delay)(100),
    isCountrySelected());
  return !!await selectCountry() || await selectCountry()
}
async function fillSelectField(field, answers) {
  if (!answers || 0 === answers.length) return;
  if (field.$input?.querySelector("#multi-select")) return fillMultiselect(field.$input, answers);
  let answer = answers[0];
  field.label;
  let select = field.$input;
  if (!select) return;
  select.scrollIntoView({ behavior: "smooth", block: "center" }),
    await (0, _delay.delay)(100);
  let options = Array.from(select.options),
    matchedOption = options.find(option => option.textContent.trim().toLowerCase() === answer.toLowerCase()
      || option.value.toLowerCase() === answer.toLowerCase());
  matchedOption
    && (select.value = matchedOption.value,
      select.dispatchEvent(new Event("change", { bubbles: true })),
      select.dispatchEvent(new Event("input", { bubbles: true })))
}
async function fillCheckboxField(field, answers) {
  field.label;
  let checkboxes = field.$checkboxs || [];
  if (field.options, checkboxes.length)
    for (let answer of (checkboxes[0] && (checkboxes[0].scrollIntoView({ behavior: "smooth", block: "center" }),
      await (0, _delay.delay)(100)),
      answers)) {
      let isMatched = false;
      for (let checkbox of checkboxes) {
        let label = checkbox.closest("label");
        if (label) {
          let labelClone = label.cloneNode(true),
            clonedCheckbox = labelClone.querySelector('input[type="checkbox"]');
          clonedCheckbox && clonedCheckbox.remove();
          let labelText = labelClone.textContent?.trim() || "";
          if ((0, _choiceMatch.isExactChoiceMatch)(labelText, answer)) {
            checkbox.checked || checkbox.click(), isMatched = true;
            break
          }
        }
      }
    }
}
async function fillRadioGroupField(field, answers) {
  let answer = answers?.[0], radioParent = field.$radioParent;
  if (!answer || !radioParent) return false;
  let radios = Array.from(radioParent.querySelectorAll('input[type="radio"]')),
    matchingRadios = radios.filter((radioInput, index) => (0, _choiceMatch.isExactChoiceMatch)(field.options?.[index] ?? radioInput.value, answer));
  if (1 !== matchingRadios.length) return false;
  let radio = matchingRadios[0];
  return !(!radio.isConnected || radio.matches(":disabled"))
    && (radioParent.scrollIntoView({ behavior: "smooth", block: "center" }),
      await (0, _delay.delay)(100),
      radio.checked || radio.click(),
      await (0, _delay.delay)(50),
      radio.isConnected && !radio.matches(":disabled") && radio.checked)
}
async function agreementCheckboxField() {
  let checkboxes = document.querySelectorAll('label.declaration input[type="checkbox"], input[type="checkbox"]#termscondition');
  for (let checkbox of checkboxes)
    checkbox.checked
      || (checkbox.checked = true,
        checkbox.dispatchEvent(new Event("change", { bubbles: true })),
        checkbox.dispatchEvent(new Event("click", { bubbles: true })),
        checkbox.dispatchEvent(new Event("input", { bubbles: true })),
        await (0, _delay.delay)(50))
}
let OPEN_RESUME_SELECTOR = "#openResume, .openResume",
  RESUME_FILE_INPUT_SELECTOR = '#resumeDrag, #myModal input[type="file"], input[type="file"][name="resume"]',
  RESUME_SUBMIT_SELECTOR = "#resumeSumbmit";
function findResumeFileInput() {
  return document.querySelector(RESUME_FILE_INPUT_SELECTOR)
}
async function openRipplehireResumeUploadInput({ maxAttempts: maxAttempts = 20, intervalMs: intervalMs = 100 } = {}) {
  let existingInput = findResumeFileInput();
  if (existingInput) return existingInput;
  let openButton = document.querySelector(OPEN_RESUME_SELECTOR);
  if (!openButton) return null;
  openButton.click();
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    let fileInput = findResumeFileInput();
    if (fileInput) return fileInput;
    await (0, _delay.delay)(intervalMs)
  }
  return null
}
let RESUME_MODAL_SELECTOR = "#myModal",
  ANALYZING_FILES_SELECTOR = ".analyzing-files",
  FILE_PREVIEW_SELECTOR = ".file-preview, .change-files",
  FILE_READY_TIMEOUT_MS = 1e4,
  FILE_READY_POLL_INTERVAL_MS = 150;
function detectUploadFlow(fileInput) {
  let modal = fileInput.closest?.(RESUME_MODAL_SELECTOR);
  return modal ? "modal-parser" : "inline-direct"
}
function isResumeFileReady() {
  let modal = document.querySelector(RESUME_MODAL_SELECTOR);
  return !modal || !modal.querySelector(ANALYZING_FILES_SELECTOR) && !!modal.querySelector(FILE_PREVIEW_SELECTOR)
}
async function waitForRipplehireResumeFileReady({
  timeout: timeout = FILE_READY_TIMEOUT_MS,
  pollInterval: pollInterval = FILE_READY_POLL_INTERVAL_MS
} = {}) {
  let isReady = await (0, _observer.waitForCondition)(
    isResumeFileReady,
    { timeout: timeout, interval: pollInterval, observeTarget: document.body }
  );
  return isReady || console.warn("[uploadResume] Timed out waiting for RippleHire resume file to finish analyzing"),
    isReady
}
function confirmRipplehireResumeUpload() {
  let submitButton = document.querySelector(RESUME_SUBMIT_SELECTOR);
  return !!submitButton && (submitButton.click(), true)
}
let TRACKED_INPUT_TYPES = ["text", "email", "tel", "search", "url", "number", "date"],
  PARSING_STABLE_MS = 800,
  PARSING_TIMEOUT_MS = 15e3,
  PARSING_POLL_INTERVAL_MS = 200;
function isTrackedFormField(element) {
  let tagName = element.tagName.toLowerCase();
  if ("textarea" === tagName || "select" === tagName) return true;
  if ("input" !== tagName) return false;
  let inputType = (element.getAttribute("type") || "text").toLowerCase();
  return TRACKED_INPUT_TYPES.includes(inputType)
}
function getFormFieldsSnapshot() {
  return Array
    .from(document.querySelectorAll("input, textarea, select"))
    .filter(isTrackedFormField)
    .map(field => [field.tagName, field.id, field.getAttribute("name") || "", field.value || ""].join(":"))
    .join("\n")
}
async function waitForRipplehireResumeParsingComplete({
  stableMs: stableMs = PARSING_STABLE_MS,
  timeout: timeout = PARSING_TIMEOUT_MS,
  pollInterval: pollInterval = PARSING_POLL_INTERVAL_MS
} = {}) {
  let lastSnapshot = getFormFieldsSnapshot(),
    lastChangeAt = Date.now(),
    hasChanged = false,
    isSettled = await (0, _observer.waitForCondition)(
      () => {
        let snapshot = getFormFieldsSnapshot();
        return snapshot !== lastSnapshot
          ? (lastSnapshot = snapshot,
            lastChangeAt = Date.now(),
            hasChanged = true,
            false)
          : hasChanged && Date.now() - lastChangeAt >= stableMs
      },
      { timeout: timeout, interval: pollInterval }
    );
  return isSettled || console.warn("[uploadResume] Timed out waiting for RippleHire resume parsing to settle"),
    isSettled
}
async function uploadResume(resume, updateProgress, updateFilledProgress) {
  let fileInput = await openRipplehireResumeUploadInput();
  if (fileInput) {
    let flow = detectUploadFlow(fileInput);
    if (console.log(
      "[RippleHire][resume-upload] flow-detected",
      { flow: flow, inputId: fileInput.id || null }
    ),
      await (0, _dom.uploadFiles)(
        fileInput,
        await (0, _answer.fetchPdfAsBlob)(resume),
        updateProgress,
        updateFilledProgress,
        "Resume/CV"
      ),
      "inline-direct" === flow) {
      console.log(
        "[RippleHire][resume-upload] parser-wait-skipped",
        { flow: flow, reason: "direct-upload-layout" }
      );
      return
    }
    let isFileReady = await waitForRipplehireResumeFileReady(),
      isConfirmed = confirmRipplehireResumeUpload();
    if (console.log(
      "[RippleHire][resume-upload] modal-confirm",
      { flow: flow, fileReady: isFileReady, confirmed: isConfirmed }
    ),
      !isConfirmed) {
      console.warn(
        "[RippleHire][resume-upload] parser-wait-skipped",
        { flow: flow, reason: "modal-submit-missing" }
      );
      return
    }
    let isParserSettled = await waitForRipplehireResumeParsingComplete();
    console.log(
      "[RippleHire][resume-upload] parser-wait-complete",
      { flow: flow, parserSettled: isParserSettled }
    )
  }
}

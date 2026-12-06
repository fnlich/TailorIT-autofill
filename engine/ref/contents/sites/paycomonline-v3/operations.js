var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getPaycomAgreementState",
    () => _agreement.getPaycomAgreementState
  ),
  parcelHelpers.export(
    exports,
    "isPaycomAgreementCheckbox",
    () => _agreement.isPaycomAgreementCheckbox
  ),
  parcelHelpers.export(
    exports,
    "readPaycomAgreementState",
    () => _agreement.readPaycomAgreementState
  ),
  parcelHelpers.export(exports, "fillCheckBoxesField", () => _dom.fillCheckBoxesField),
  parcelHelpers.export(exports, "fillSelectField", () => _dom.fillSelectField),
  parcelHelpers.export(exports, "getPaycomCoverLetterStatus", () => getPaycomCoverLetterStatus),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillPaycomDateGroup", () => fillPaycomDateGroup),
  parcelHelpers.export(exports, "fillPaycomListbox", () => fillPaycomListbox),
  parcelHelpers.export(
    exports,
    "isPaycomPhoneCountryCodeButton",
    () => isPaycomPhoneCountryCodeButton
  ),
  parcelHelpers.export(exports, "fillPaycomPhoneCountryCode", () => fillPaycomPhoneCountryCode),
  parcelHelpers.export(exports, "clickCheckboxOuterIDButton", () => clickCheckboxOuterIDButton),
  parcelHelpers.export(exports, "fillPaycomRadioGroup", () => fillPaycomRadioGroup),
  parcelHelpers.export(exports, "fillPaycomSelect", () => fillPaycomSelect),
  parcelHelpers.export(
    exports,
    "fillPaycomGeographicCountry",
    () => fillPaycomGeographicCountry
  ),
  parcelHelpers.export(exports, "waitForDOMStable", () => waitForDOMStable),
  parcelHelpers.export(exports, "expandForm", () => expandForm),
  parcelHelpers.export(exports, "fillEducation", () => fillEducation),
  parcelHelpers.export(exports, "fillAgreementCheckbox", () => fillAgreementCheckbox),
  parcelHelpers.export(
    exports,
    "fillStableAgreementCheckbox",
    () => fillStableAgreementCheckbox
  ),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter);
var _choiceMatch = require("~contents/methods/choice-match"),
  _dayjs = require("dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs),
  _checkbox = require("~contents/crawler/utils/checkbox"),
  _input = require("~contents/crawler/utils/input"),
  _select = require("~contents/crawler/utils/select"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _enums = require("~core/enums"),
  _dom2 = require("~core/dom"),
  _cancellation = require("~contents/methods/cancellation"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _geographicCountry = require("./geographic-country"),
  _phoneCountry = require("./phone-country"),
  _fileUpload = require("./file-upload"),
  _startApplicationDialog = require("./start-application-dialog"),
  _agreement = require("./agreement");
function getPaycomCoverLetterStatus() {
  return (0, _fileUpload.getPaycomFileUploadInput)("coverLetter") ? "optional" : ""
}
function isInputValueMatch(input, expectedValue) {
  if (input.value === expectedValue) return true;
  if ("INPUT" !== input.tagName
    || !input.closest(".uiLibIntPhone")
    || !input.getAttribute("data-testid")?.endsWith("internationalphonenumbers"))
    return false;
  let normalizePhone = text => text.replace(/[\s()+.\-]/g, ""),
    normalizedExpected = normalizePhone(expectedValue);
  return /^\d+$/.test(normalizedExpected) && normalizePhone(input.value) === normalizedExpected
}
async function fillInputTextField(element, value) {
  if (!element || "string" != typeof value || !value.trim()) return false;
  if ("IFRAME" === element.tagName) {
    try {
      let iframe = element,
        iframeDocument = iframe.contentDocument || iframe.contentWindow?.document,
        isEditorEditable = () => iframe.isConnected
          && !iframe.closest('[aria-disabled="true"], fieldset[disabled]')
          && !!iframeDocument?.body
          && !iframeDocument.body.closest('[aria-disabled="true"]')
          && ("on" === iframeDocument.designMode || iframeDocument.body.isContentEditable);
      if (!isEditorEditable()) return false;
      if (iframeDocument && iframeDocument.body) {
        if (await (0, _delay.delay)(50), !isEditorEditable()) return false;
        return iframe.contentWindow?.focus(),
          iframeDocument.body.focus(),
          iframeDocument.body.innerHTML = "",
          "on" === iframeDocument.designMode || "true" === iframeDocument.body.contentEditable
            ? iframeDocument.execCommand("insertText", false, value)
            : iframeDocument.body.innerText = value,
          iframeDocument.body.dispatchEvent(new Event("input", { bubbles: true })),
          iframeDocument.body.dispatchEvent(new Event("change", { bubbles: true })),
          iframeDocument.body.dispatchEvent(new Event("blur", { bubbles: true })),
          await (0, _delay.delay)(50),
          isEditorEditable() && iframeDocument.body.textContent === value
      }
    } catch (error) {
      console.error("Failed to fill iframe editor:", error)
    }
    return false
  }
  let input = element,
    isEditable = () => input.isConnected && !input.matches(":disabled") && !input.readOnly && "true" !== input.getAttribute("aria-disabled"),
    isValueAcceptable = () => {
      let probeInput = input.cloneNode(false);
      return probeInput.value = value,
        probeInput.value === value && probeInput.checkValidity() && (input.maxLength < 0 || value.length <= input.maxLength)
    };
  return !!(isEditable() && isValueAcceptable())
    && (await (0, _delay.delay)(50),
      !!(isEditable() && isValueAcceptable())
        && ((0, _dom.triggerEvents)(element, ["focus", "click"]),
          await (0, _delay.delay)(50),
          !!(isEditable() && isValueAcceptable())
            && (await (0, _input.fillDefaultInputField)(element, value),
              element.dispatchEvent(new Event("input", { bubbles: true })),
              element.dispatchEvent(new Event("change", { bubbles: true })),
              element.dispatchEvent(new Event("blur", { bubbles: true })),
              await (0, _delay.delay)(50),
              isEditable()
                && isInputValueMatch(input, value)
                && input.checkValidity()
                && "true" !== input.getAttribute("aria-invalid"))))
}
function isValidCalendarDate(dateString) {
  let trimmedDate = dateString.trim(),
    isoMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:$|T)/.exec(trimmedDate),
    usMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmedDate);
  if (!isoMatch && !usMatch) return true;
  let[year, month, day] = isoMatch ? isoMatch.slice(1).map(Number) : [Number(usMatch[3]), Number(usMatch[1]), Number(usMatch[2])],
    date = new Date(0);
  return date.setUTCFullYear(year, month - 1, day),
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}
async function fillPaycomDateGroup(rule, value) {
  let container = rule.$input;
  if (!container || !value || !isValidCalendarDate(value)) return false;
  let date = (0, _dayjsDefault.default)(value);
  if (!date.isValid()) return;
  let dateInputs = (0, _xpath.getOrderedNodesSafe)(".//input | .//select", container),
    monthInput = null,
    dayInput = null,
    yearInput = null,
    hasHint = (element, keyword) => {
      let hintText = (element.getAttribute("placeholder") || element.getAttribute("aria-label") || element.getAttribute("name") || "").toLowerCase();
      return hintText.includes(keyword)
    };
  for (let input of dateInputs)
    hasHint(input, "month")
      ? monthInput = input
      : hasHint(input, "day") ? dayInput = input : hasHint(input, "year") && (yearInput = input);
  monthInput && dayInput && yearInput
    || (3 === dateInputs.length
      ? (monthInput || (monthInput = dateInputs[0]),
        dayInput || (dayInput = dateInputs[1]),
        yearInput || (yearInput = dateInputs[2]))
      : 2 === dateInputs.length
        ? (monthInput || (monthInput = dateInputs[0]),
          yearInput || (yearInput = dateInputs[1]))
        : 1 !== dateInputs.length || yearInput || (yearInput = dateInputs[0]));
  let isEditable = element => element.isConnected
      && !element.matches(":disabled")
      && !element.closest('[aria-disabled="true"]')
      && !(element instanceof HTMLInputElement && element.readOnly),
    partInputs = [monthInput, dayInput, yearInput].filter(Boolean);
  if (!yearInput || !partInputs.every(isEditable)) return false;
  if (monthInput) {
    if (!partInputs.every(isEditable)) return false;
    await fillDatePart(monthInput, date.format("MM"))
  }
  if (dayInput) {
    if (!partInputs.every(isEditable)) return false;
    await fillDatePart(dayInput, date.format("DD"))
  }
  if (yearInput) {
    if (!partInputs.every(isEditable)) return false;
    await fillDatePart(yearInput, date.format("YYYY"))
  }
  let isPartValueMatch = (element, expectedValue, allowMonthName = false) => {
    if (!element) return false;
    let currentValue = element.value?.trim() || "",
      selectedText = "SELECT" === element.tagName && element.options[element.selectedIndex]?.text?.trim() || "";
    return currentValue === expectedValue
      || /^\d+$/.test(currentValue) && Number(currentValue) === Number(expectedValue)
      || allowMonthName && selectedText.toLowerCase() === date.format("MMMM").toLowerCase()
  };
  return partInputs.every(isEditable)
    && (!monthInput || isPartValueMatch(monthInput, date.format("MM"), true))
    && isPartValueMatch(yearInput, date.format("YYYY"))
    && (!dayInput || isPartValueMatch(dayInput, date.format("DD")))
}
async function fillDatePart(element, value) {
  if ("SELECT" === element.tagName) {
    let options = element.options, isMatched = false;
    for (let i = 0; i < options.length; i++) {
      let option = options[i];
      if (option.value === value
        || (0, _choiceMatch.isExactChoiceMatch)(option.text, value)
        || value.startsWith("0") && option.value === value.replace(/^0/, "")) {
        element.value = option.value, isMatched = true;
        break
      }
    }
    isMatched || (element.value = value),
      element.dispatchEvent(new Event("change", { bubbles: true }))
  } else await (0, _input.fillDefaultInputField)(element, value)
}
async function fillPaycomListbox(rule, value) {
  let listboxButton = rule.$input;
  if (!listboxButton) return;
  (0, _dom.triggerEvents)(listboxButton, ["mousedown", "mouseup", "click"]),
    await (0, _delay.delay)(300);
  let listboxId = listboxButton.getAttribute("aria-controls"),
    listbox = null;
  for (let attempt = 0; attempt < 3
    && (!(listbox = listboxId
        ? document.getElementById(listboxId)
        : (0, _xpath.getFirstOrderedNodeSafe)("//ul[@role='listbox'] | //div[@role='listbox']"))
      || null === listbox.offsetParent); attempt++)
    await (0, _delay.delay)(200);
  if (listbox) {
    let options = (0, _xpath.getOrderedNodesSafe)(".//li[@role='option'] | .//div[@role='option']", listbox),
      matchedOption = (0, _select.findMatchOption)(options, value);
    matchedOption && (0, _dom.triggerEvents)(matchedOption, ["mousedown", "mouseup", "click"])
  }
  await (0, _delay.delay)(100)
}
function isPaycomPhoneCountryCodeButton(element) {
  return element instanceof HTMLButtonElement && "international-phone-button" === element.getAttribute("data-testid")
}
function isElementVisible(element) {
  let rect = element.getBoundingClientRect(),
    style = window.getComputedStyle(element);
  return rect.width > 0 && rect.height > 0 && "none" !== style.display && "hidden" !== style.visibility
}
function getVisibleCountryListItems() {
  return Array.from(document.querySelectorAll('li[data-testid^="country-list-item-"]'))
    .filter(isElementVisible)
}
let SEARCH_INPUT_TIMEOUT_MS = 2e3,
  SEARCH_INPUT_POLL_INTERVAL_MS = 50;
function findVisibleSearchInput() {
  return Array.from(document.querySelectorAll('input[data-testid="searchsearchinput"], input[placeholder="Search"]'))
      .find(isElementVisible)
    || null
}
async function waitForSearchInput() {
  let deadline = Date.now() + SEARCH_INPUT_TIMEOUT_MS;
  for (;;) {
    let searchInput = findVisibleSearchInput();
    if (searchInput) return searchInput;
    let remainingMs = deadline - Date.now();
    if (remainingMs <= 0) return null;
    await (0, _delay.delay)(Math.min(SEARCH_INPUT_POLL_INTERVAL_MS, remainingMs))
  }
}
async function fillPaycomPhoneCountryCode(rule, value, profileCountry) {
  let countryCodeButton = rule.$input;
  if (!isPaycomPhoneCountryCodeButton(countryCodeButton) || !value) return false;
  let searchCandidates = (0, _phoneCountry.getPaycomPhoneCountryCodeSearchCandidates)(value, profileCountry);
  if (0 === searchCandidates.length) return false;
  let dialCode = (0, _phoneCountry.getPaycomPhoneCountryDialCode)(value);
  if ((0, _phoneCountry.isPaycomPhoneCountrySelectionMatch)(
    countryCodeButton,
    value,
    profileCountry
  )) return true;
  (0, _dom.triggerEvents)(countryCodeButton, ["mousedown", "mouseup", "click"]);
  let initialSearchInput = await waitForSearchInput();
  for (let candidate of (console.info("[Paycom-v3][phone-country] opened selector", {
    candidateCount: searchCandidates.length,
    dialCode: dialCode,
    searchReady: !!initialSearchInput
  }),
    searchCandidates)) {
    let searchInput = initialSearchInput ? await waitForSearchInput() : null;
    searchInput && await fillInputTextField(searchInput, candidate);
    let option = await (0, _phoneCountry.waitForPaycomPhoneCountryOption)({
      getOptions: getVisibleCountryListItems,
      value: value,
      profileCountry: profileCountry,
      timeoutMs: searchInput ? undefined : 0
    });
    if (option) {
      (0, _dom.triggerEvents)(option, ["mousedown", "mouseup", "click"]),
        await (0, _delay.delay)(300);
      let isSelected = !dialCode || (0, _phoneCountry.isPaycomPhoneCountrySelectionMatch)(
        countryCodeButton,
        value,
        profileCountry
      );
      return console.info(
        "[Paycom-v3][phone-country] selection result",
        { candidate: candidate, dialCode: dialCode, selected: isSelected }
      ),
        isSelected
    }
    console.warn(
      "[Paycom-v3][phone-country] exact option not ready",
      { candidate: candidate, dialCode: dialCode, searchReady: !!searchInput }
    )
  }
  return false
}
async function clickCheckboxOuterIDButton(button) {
  button && ((0, _dom.triggerEvents)(button, ["mousedown", "mouseup", "click"]),
    await (0, _delay.delay)(100))
}
async function fillPaycomRadioGroup(rule, value) {
  let radioParent = rule.$radioParent;
  if (!radioParent?.isConnected || "string" != typeof value || !value.trim()) return false;
  let radios = (0, _xpath.getOrderedNodesSafe)(".//input[@type='radio']", radioParent);
  if (!radios.length) return false;
  let isSelectable = radio => radio.isConnected
      && radioParent.contains(radio)
      && !radio.matches(":disabled")
      && "true" !== radio.getAttribute("aria-disabled"),
    matchedRadio = (0, _choiceMatch.findExactChoice)(
      radios.filter(isSelectable),
      value,
      radio => {
        let labels = Array.from(radio.labels || []).filter(label => radioParent.contains(label));
        return labels.map(labelElement => labelElement.textContent || "").join(" ") || radio.value
      },
      radio => radio.value
    );
  return !(!matchedRadio && rule.label.toLowerCase().includes("acknowledge"))
    && !!matchedRadio
    && (await (0, _delay.delay)(50),
      !!isSelectable(matchedRadio)
        && (matchedRadio.checked || matchedRadio.click(),
          matchedRadio.blur(),
          await (0, _delay.delay)(100),
          isSelectable(matchedRadio)
            && matchedRadio.checked
            && matchedRadio.checkValidity()
            && "true" !== matchedRadio.getAttribute("aria-invalid")
            && !radios.some(radio => radio !== matchedRadio && radio.checked)))
}
async function fillPaycomSelect(rule, value) {
  let select = rule.$input;
  if (!select || "string" != typeof value || !value.trim()) return false;
  let isSelectEnabled = () => select.isConnected && !select.matches(":disabled") && "true" !== select.getAttribute("aria-disabled"),
    isOptionSelectable = option => option.isConnected
      && option.parentElement?.closest("select") === select
      && !option.disabled
      && !(option.parentElement instanceof HTMLOptGroupElement && option.parentElement.disabled);
  if (!isSelectEnabled()
    || (await (0, _delay.delay)(50), !isSelectEnabled())
    || ((0, _dom.triggerEvents)(select, ["focus", "click"]),
      await (0, _delay.delay)(50),
      !isSelectEnabled()))
    return false;
  let options = Array.from(select.options),
    matchedOptions = options.filter(option => (0, _choiceMatch.isExactChoiceMatch)(option.value, value)
      || (0, _choiceMatch.isExactChoiceMatch)(option.text, value));
  if (matchedOptions.length > 1) return false;
  let matchedOption = matchedOptions[0];
  if (!matchedOption && /^\d+$/.test(value.trim()) && (matchedOption = options[Number(value)]),
    !matchedOption || !isOptionSelectable(matchedOption)) return false;
  let nativeValueSetter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")?.set;
  return !!nativeValueSetter
    && (nativeValueSetter.call(select, matchedOption.value),
      (0, _dom.triggerEvents)(select, ["change", "input", "blur"]),
      await (0, _delay.delay)(100),
      isSelectEnabled()
        && isOptionSelectable(matchedOption)
        && matchedOption.selected
        && select.value === matchedOption.value
        && select.checkValidity()
        && "true" !== select.getAttribute("aria-invalid"))
}
function getMainGeographicCountryButton() {
  let buttons = Array.from(document.querySelectorAll('button[aria-label*="Country combo box"]'))
    .filter(_geographicCountry.isPaycomMainGeographicCountryButton);
  return 1 === buttons.length ? buttons[0] : null
}
function findGeographicCountrySearchInput() {
  return Array.from(document.querySelectorAll('input[data-testid="searchsearchinput"], input[placeholder="Search"]'))
      .find(isElementVisible)
    ?? null
}
function getGeographicCountryOptions() {
  return Array.from(document.querySelectorAll('li[data-testid^="country-list-item-"]'))
    .filter(isElementVisible)
}
function closeGeographicCountryDropdown(button) {
  (0, _dom.triggerEvents)(button, ["mousedown", "mouseup", "click"])
}
async function restoreGeographicCountry(button, previousCountry) {
  if (!previousCountry) return false;
  (0, _dom.triggerEvents)(button, ["mousedown", "mouseup", "click"]),
    await (0, _delay.delay)(300);
  let searchInput = findGeographicCountrySearchInput();
  if (!searchInput) return false;
  await fillInputTextField(searchInput, previousCountry),
    await (0, _delay.delay)(300);
  let option = (0, _geographicCountry.findPaycomGeographicCountryOption)(
    getGeographicCountryOptions(),
    previousCountry
  );
  if (!option) return false;
  (0, _dom.triggerEvents)(option, ["mousedown", "mouseup", "click"]),
    await (0, _delay.delay)(400);
  let countryButton = getMainGeographicCountryButton();
  return !!(countryButton && (0, _geographicCountry.isPaycomGeographicCountrySelectionMatch)(
    countryButton,
    previousCountry
  ))
}
async function fillPaycomGeographicCountry(country) {
  let searchText = (0, _geographicCountry.formatPaycomGeographicCountrySearch)(country);
  if (!searchText)
    return console.info("[Paycom-v3] Geographic Country prefill skipped", { reason: "country-empty" }),
      false;
  let countryButton = getMainGeographicCountryButton();
  if (!countryButton)
    return console.warn(
      "[Paycom-v3] Geographic Country prefill skipped",
      { reason: "control-missing-or-ambiguous" }
    ),
      false;
  if ((0, _geographicCountry.isPaycomGeographicCountrySelectionMatch)(countryButton, country)) return true;
  let previousCountryText = countryButton.textContent?.trim() || "";
  (0, _dom.triggerEvents)(countryButton, ["mousedown", "mouseup", "click"]),
    await (0, _delay.delay)(300);
  let searchInput = findGeographicCountrySearchInput();
  if (!searchInput)
    return closeGeographicCountryDropdown(countryButton),
      console.warn(
        "[Paycom-v3] Geographic Country prefill failed",
        { reason: "search-unavailable" }
      ),
      false;
  await fillInputTextField(searchInput, searchText),
    await (0, _delay.delay)(300);
  let option = (0, _geographicCountry.findPaycomGeographicCountryOption)(
    getGeographicCountryOptions(),
    country
  );
  if (!option)
    return closeGeographicCountryDropdown(countryButton),
      console.warn(
        "[Paycom-v3] Geographic Country prefill failed",
        { reason: "option-unmatched-or-ambiguous" }
      ),
      false;
  (0, _dom.triggerEvents)(option, ["mousedown", "mouseup", "click"]),
    await (0, _delay.delay)(400);
  let updatedButton = getMainGeographicCountryButton(),
    isSelected = !!(updatedButton && (0, _geographicCountry.isPaycomGeographicCountrySelectionMatch)(updatedButton, country));
  if (!isSelected) {
    let isRestored = await restoreGeographicCountry(updatedButton || countryButton, previousCountryText);
    console.warn("[Paycom-v3] Geographic Country prefill failed", {
      reason: isRestored ? "commit-readback-mismatch-restored" : "commit-readback-mismatch-rollback-failed"
    })
  }
  return isSelected
}
async function waitForDOMStable() {
  let maxAttempts = 30, intervalMs = 200;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    await (0, _delay.delay)(intervalMs);
    let employmentCityInput = document.getElementById("employment-city-field-1"),
      isCityReady = employmentCityInput
        && "INPUT" === employmentCityInput.tagName
        && "text" === employmentCityInput.type
        && !employmentCityInput.disabled,
      employmentStateSelect = document.getElementById("employment-state-field-1");
    employmentStateSelect
      && "SELECT" !== employmentStateSelect.tagName
      && (employmentStateSelect = employmentStateSelect.querySelector("select"));
    let isStateReady = employmentStateSelect
      && "SELECT" === employmentStateSelect.tagName
      && employmentStateSelect.options
      && employmentStateSelect.options.length > 10
      && !employmentStateSelect.disabled;
    if (isCityReady && isStateReady) return true;
    if ((!employmentCityInput || !employmentStateSelect) && attempt > 10) {
      let educationCityInput = document.getElementById("education-city-field-1"),
        educationStateSelect = document.getElementById("education-state-field-1");
      educationStateSelect
        && "SELECT" !== educationStateSelect.tagName
        && (educationStateSelect = educationStateSelect.querySelector("select"));
      let isEducationCityReady = educationCityInput && "INPUT" === educationCityInput.tagName && !educationCityInput.disabled,
        isEducationStateReady = educationStateSelect
          && "SELECT" === educationStateSelect.tagName
          && educationStateSelect.options
          && educationStateSelect.options.length > 10
          && !educationStateSelect.disabled;
      if (isEducationCityReady && isEducationStateReady) return true
    }
  }
  return false
}
async function expandForm(answer) {
  if (answer.education && answer.education.length > 0) {
    let existingEducationCount = countEducationEntries(),
      educationCount = answer.education.length;
    if (educationCount > existingEducationCount) for (let i = 0; i < educationCount - existingEducationCount; i++)
      await addEducationEntry(), await (0, _delay.delay)(300)
  }
  if (answer.workExperience && answer.workExperience.length > 0) {
    let existingEmploymentCount = countEmploymentEntries(),
      employmentCount = answer.workExperience.length;
    if (employmentCount > existingEmploymentCount) for (let j = 0; j < employmentCount - existingEmploymentCount; j++)
      await addEmploymentEntry(), await (0, _delay.delay)(300)
  }
  await (0, _delay.delay)(500)
}
function countEducationEntries() {
  let section = document.getElementById("education-section");
  if (!section) return 0;
  let headings = (0, _xpath.getOrderedNodesSafe)(".//h3[contains(text(), 'Institution #')]", section);
  if (0 === headings.length) {
    let firstInput = (0, _xpath.getFirstOrderedNodeSafe)(".//input", section);
    return firstInput ? 1 : 0
  }
  return headings.length
}
function countEmploymentEntries() {
  let section = document.getElementById("employment-section");
  if (!section) return 0;
  let headings = (0, _xpath.getOrderedNodesSafe)(".//h3[contains(text(), 'Employer #')]", section);
  if (0 === headings.length) {
    let firstInput = (0, _xpath.getFirstOrderedNodeSafe)(".//input", section);
    return firstInput ? 1 : 0
  }
  return headings.length
}
async function addEducationEntry() {
  let section = document.getElementById("education-section");
  if (!section) return;
  let addButton = (0, _xpath.getFirstOrderedNodeSafe)(
    ".//button[.//h4[contains(text(), 'Add Institution')]] | .//button[contains(., 'Add Institution')]",
    section
  );
  addButton && (0, _dom.triggerEvents)(addButton, ["mousedown", "mouseup", "click"])
}
async function addEmploymentEntry() {
  let section = document.getElementById("employment-section");
  if (!section) return;
  let addButton = (0, _xpath.getFirstOrderedNodeSafe)(
    ".//button[.//h4[contains(text(), 'Add Employer')]] | .//button[contains(., 'Add Employer')]",
    section
  );
  addButton && (0, _dom.triggerEvents)(addButton, ["mousedown", "mouseup", "click"])
}
async function fillEducation(answer, callbacks) {
  if (!answer.education || 0 === answer.education.length) return;
  let sectionReporter = callbacks ? (0, _answer.createSectionResultReporter)("education", callbacks) : undefined;
  sectionReporter?.setLabel("Education");
  let educationRules = [];
  for (let index = 0; index < answer.education.length; index++) {
    let institutionTypeResult, degreeResult;
    let educationEntry = answer.education[index],
      entryNumber = index + 1,
      sectionRow = sectionReporter?.ensureRow(index, educationEntry),
      childRules = [];
    educationRules[index] = { type: _enums.FIELD_TYPE.EDUCATION, label: "Education", children: childRules },
      sectionReporter && (0, _dom2.setSectionResultFocusRules)("education", educationRules);
    let reportField = (label, element, expectedValue, fillResult) => {
      if (!sectionReporter || !sectionRow) return;
      let existingRule = childRules.find(rule => rule.label === label);
      existingRule
        ? existingRule.$input = element
        : childRules.push({ label: label, type: _enums.FIELD_TYPE.TEXT, $input: element });
      let expectedText = String(Array.isArray(expectedValue) ? expectedValue[0] ?? "" : expectedValue ?? "").trim(),
        inputElement = element,
        selectedOption = element?.tagName === "SELECT" ? element.options[element.selectedIndex] : undefined,
        actualValue = element?.getAttribute("type") === "radio"
          ? element.checked ? element.value : ""
          : String(selectedOption?.text || inputElement?.value || "").trim(),
        isValueMatched = actualValue.toLowerCase() === expectedText.toLowerCase() || selectedOption?.value === expectedText;
      sectionReporter.updateField(
        sectionRow,
        label,
        actualValue || (true === fillResult ? expectedText : undefined),
        element && expectedText && false !== fillResult && (true === fillResult || isValueMatched) ? "filled" : "missed"
      ),
        sectionReporter.emit()
    };
    sectionReporter?.emit();
    let runFieldFill = async(label, element, value, fill) => {
        try {
          return await fill()
        } catch (error) {
          throw reportField(label, element, value, false),
            sectionReporter
              && sectionRow
              && error instanceof _cancellation.SkippedError
              && (sectionReporter.updateField(
                sectionRow,
                label,
                sectionRow.fields.find(field => field.label === label)?.value,
                "skipped"
              ),
                sectionReporter.emit()),
            error
        }
      },
      institutionNameInput = document.getElementById(`education-institution-name-field-${entryNumber}`);
    institutionNameInput
      && educationEntry["Institution Name"]
      && await runFieldFill(
        "Institution Name",
        institutionNameInput,
        educationEntry["Institution Name"],
        () => fillInputTextField(institutionNameInput, educationEntry["Institution Name"])
      ),
      reportField("Institution Name", institutionNameInput, educationEntry["Institution Name"]);
    let institutionTypeSelect = document.getElementById(`education-institution-type-field-${entryNumber}`),
      institutionType = educationEntry["Institution Information"] || educationEntry["Institution Type"];
    institutionTypeSelect
      && institutionType
      && (institutionTypeResult = await runFieldFill(
        "Institution Type",
        institutionTypeSelect,
        institutionType,
        () => fillPaycomSelect(
          { $input: institutionTypeSelect },
          Array.isArray(institutionType) ? institutionType[0] : institutionType
        )
      )),
      reportField(
        "Institution Type",
        institutionTypeSelect,
        institutionType,
        institutionTypeResult
      );
    let degreeSelect = document.getElementById(`education-degree-field-${entryNumber}`),
      degree = educationEntry.Degree;
    degreeSelect
      && degree
      && (degreeResult = await runFieldFill(
        "Degree",
        degreeSelect,
        degree,
        () => fillPaycomSelect({ $input: degreeSelect }, Array.isArray(degree) ? degree[0] : degree)
      )),
      reportField("Degree", degreeSelect, degree, degreeResult);
    let majorInput = document.getElementById(`education-major-field-${entryNumber}`),
      major = educationEntry.Major;
    await runFieldFill("Major", majorInput, major, () => fillInputTextField(majorInput, major)),
      reportField("Major", majorInput, major);
    let graduated = educationEntry.Graduated, graduatedInput = null;
    if (graduated) {
      let graduatedValue = Array.isArray(graduated) ? graduated[0] : graduated,
        graduatedRadio = (0, _xpath.getFirstOrderedNodeSafe)(`//input[@name='education-graduated-field-${entryNumber}' and @value='${graduatedValue}']`);
      graduatedInput = graduatedRadio,
        graduatedRadio
          && await runFieldFill(
            "Graduated",
            graduatedRadio,
            graduated,
            () => (0, _checkbox.fillCheckbox)(graduatedRadio, true)
          )
    }
    reportField("Graduated", graduatedInput, graduated);
    let dateGroups = (0, _xpath.getOrderedNodesSafe)(
      `//div[contains(@id, 'education-') and contains(@id, '-field-${entryNumber}') and @data-floating-error-notice-type='date']`,
      document.body
    );
    for (let dateGroup of dateGroups) {
      let dateFillResult;
      let groupId = dateGroup.id?.toLowerCase() || "",
        groupText = dateGroup.textContent?.toLowerCase() || "",
        dateValue = null;
      groupId.includes("start") || groupText.includes("start")
        ? dateValue = educationEntry["Start Date"]
        : (groupId.includes("end") || groupText.includes("end") || groupText.includes("graduated"))
          && (dateValue = educationEntry["End Date"] || educationEntry["Graduation Date"]),
        dateValue
          && (dateFillResult = await runFieldFill(
            groupId.includes("start") || groupText.includes("start") ? "Start Date" : "End Date",
            dateGroup,
            dateValue,
            () => fillPaycomDateGroup({ $input: dateGroup }, dateValue)
          )),
        reportField(
          groupId.includes("start") || groupText.includes("start") ? "Start Date" : "End Date",
          dateGroup,
          dateValue,
          dateFillResult
        )
    }
  }
}
async function fillAgreementCheckbox(checkbox) {
  let agreementState = (0, _agreement.readPaycomAgreementState)(checkbox);
  if (!agreementState?.canActivate) return false;
  if (agreementState.checked) return true;
  (0, _dom.triggerEvents)(agreementState.button, ["mousedown", "mouseup"]),
    await (0, _delay.delay)(200);
  let updatedState = (0, _agreement.readPaycomAgreementState)();
  return updatedState?.canActivate === true && updatedState.checked
}
async function fillStableAgreementCheckbox() {
  let agreementState = (0, _agreement.readPaycomAgreementState)();
  if (!agreementState?.canActivate) return false;
  let abortController = new AbortController,
    hasUserInteraction = false,
    isProgrammaticFill = false,
    handleUserInteraction = event => {
      event.isTrusted && !isProgrammaticFill && (hasUserInteraction = true)
    },
    documents = new Set([document]);
  for (let iframe of document.querySelectorAll("iframe"))
    try {
      iframe.contentDocument && documents.add(iframe.contentDocument)
    } catch {}
  for (let targetDocument of documents)
    for (let eventType of ["pointerdown", "keydown", "input", "change"])
      targetDocument.addEventListener(
        eventType,
        handleUserInteraction,
        { capture: true, signal: abortController.signal }
      );
  try {
    agreementState.button.focus({ preventScroll: true });
    let deadline = Date.now() + 8e3,
      checkedSince = null,
      fillAttempts = 0;
    for (; Date.now() < deadline;) {
      if ((0, _cancellation.checkpoint)(), hasUserInteraction) {
        let finalState = (0, _agreement.readPaycomAgreementState)();
        return finalState?.canActivate === true && finalState.checked
      }
      let currentState = (0, _agreement.readPaycomAgreementState)();
      if (!currentState?.canActivate) break;
      if (currentState.checked) {
        if (checkedSince ??= Date.now(), Date.now() - checkedSince >= 1e3) return true
      } else {
        let fillPromise, isCheckedNow;
        if (checkedSince = null, ++fillAttempts > 8) return false;
        isProgrammaticFill = true;
        try {
          fillPromise = fillAgreementCheckbox(),
            isCheckedNow = _agreement.readPaycomAgreementState()?.checked === true
        } finally {
          isProgrammaticFill = false
        }
        if (!await fillPromise && !isCheckedNow) break
      }
      await (0, _delay.delay)(50)
    }
    return false
  } finally {
    abortController.abort()
  }
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let resumeInput = (0, _fileUpload.getPaycomFileUploadInput)("resume");
  if (console.info(
    "[PaycomFileUpload] resume slot resolved",
    { found: !!resumeInput, id: resumeInput?.id || "", name: resumeInput?.name || "" }
  ),
    resumeInput) {
    await (0, _dom.uploadFiles)(
      resumeInput,
      await (0, _answer.fetchPdfAsBlob)(resumeInfo),
      updateFieldRequiredStatus,
      updateFilledProgress,
      "Resume/CV"
    );
    let parserDialogResult = await (0, _startApplicationDialog.dismissPaycomResumeParserDialog)(document, {
      activateButton: button => (0, _dom.triggerEvents)(button, ["mousedown", "mouseup", "click"])
    });
    "button-missing" === parserDialogResult || "still-open" === parserDialogResult || "blocked" === parserDialogResult
      ? console.warn(
        "[Paycom-v3][resume-parser-dialog] upload result",
        { result: parserDialogResult, action: "attach-only" }
      )
      : console.info(
        "[Paycom-v3][resume-parser-dialog] upload result",
        { result: parserDialogResult, action: "attach-only" }
      )
  }
}
async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  let coverLetterInput = (0, _fileUpload.getPaycomFileUploadInput)("coverLetter");
  return console.info("[PaycomFileUpload] cover letter slot resolved", {
    found: !!coverLetterInput,
    id: coverLetterInput?.id || "",
    name: coverLetterInput?.name || ""
  }),
    !!coverLetterInput
      && (await (0, _dom.uploadFiles)(
        coverLetterInput,
        await (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetter),
        updateFieldRequiredStatus,
        updateFilledProgress,
        "Cover Letter",
        false
      ),
        true)
}

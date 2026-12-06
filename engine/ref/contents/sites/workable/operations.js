var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "fillWorkablePhoneCountryCode",
    () => fillWorkablePhoneCountryCode
  ),
  parcelHelpers.export(
    exports,
    "resetWorkableCheckboxMainWorldInjectionForTests",
    () => resetWorkableCheckboxMainWorldInjectionForTests
  ),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm),
  parcelHelpers.export(
    exports,
    "getWorkableResumeUploadState",
    () => getWorkableResumeUploadState
  ),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "cleanSalaryValue", () => cleanSalaryValue),
  parcelHelpers.export(exports, "fillCountry", () => fillCountry),
  parcelHelpers.export(exports, "preclickAddButtons", () => preclickAddButtons),
  parcelHelpers.export(exports, "fillReactInputField", () => fillReactInputField),
  parcelHelpers.export(
    exports,
    "isWorkableAgreementCheckbox",
    () => isWorkableAgreementCheckbox
  ),
  parcelHelpers.export(exports, "fillWorkableCheckboxField", () => fillWorkableCheckboxField),
  parcelHelpers.export(exports, "fillCustomSelectField", () => fillCustomSelectField),
  parcelHelpers.export(exports, "saveEducation", () => saveEducation),
  parcelHelpers.export(exports, "saveExperience", () => saveExperience),
  parcelHelpers.export(exports, "addEducation", () => addEducation),
  parcelHelpers.export(exports, "addExperience", () => addExperience),
  parcelHelpers.export(exports, "fillDateInDetailsSection", () => fillDateInDetailsSection),
  parcelHelpers.export(exports, "blurPage", () => blurPage),
  parcelHelpers.export(exports, "submitObserver", () => submitObserver);
var _choiceMatch = require("../../methods/choice-match"),
  _dayjs = require("dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs),
  _messaging = require("@plasmohq/messaging"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _rules = require("~contents/sites/workable/rules"),
  _date = require("~contents/sites/workable/date"),
  _phoneCountryCode = require("~contents/sites/workable/phone-country-code"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _string = require("~utils/string");
let CHECKBOX_REQUEST_EVENT = "__ti_workable_checkbox_request",
  CHECKBOX_RESPONSE_EVENT = "__ti_workable_checkbox_response",
  MAIN_WORLD_INJECT_TIMEOUT_MS = 1e3,
  CHECKBOX_RESPONSE_TIMEOUT_MS = 1500,
  PHONE_COUNTRY_SELECT_TIMEOUT_MS = 750,
  PHONE_COUNTRY_POLL_INTERVAL_MS = 50,
  SECTION_SAVE_SETTLE_DELAY_MS = 250,
  isCheckboxMainWorldInjected = false,
  hasCheckboxMainWorldInjectionFailed = false;
async function fillWorkablePhoneCountryCode(rule, countryCode) {
  let container = (0, _phoneCountryCode.getWorkablePhoneCountryContainer)(rule.$input);
  if (!container || !countryCode) return false;
  let optionElements = (0, _phoneCountryCode.getWorkablePhoneCountryOptionElements)(container),
    parsedOptions = optionElements.map(_phoneCountryCode.parseWorkablePhoneCountryOption),
    matchedOption = (0, _phoneCountryCode.findWorkablePhoneCountryOption)(countryCode, parsedOptions);
  if (!matchedOption) return false;
  let targetCountryLabel = (0, _phoneCountryCode.formatWorkablePhoneCountryOption)(matchedOption),
    optionElement = optionElements[parsedOptions.indexOf(matchedOption)],
    selectedCountryButton = container.querySelector("button.iti__selected-country, .iti__selected-flag[role='combobox']");
  if (!optionElement || !selectedCountryButton) return false;
  let simulateClick = element => {
      for (let eventType of ["mousedown", "mouseup", "click"])
        element.dispatchEvent(new MouseEvent(eventType, { bubbles: true, cancelable: true, view: window }))
    },
    ensureDropdownClosed = async() => {
      let dropdown = (0, _phoneCountryCode.getWorkablePhoneCountryDropdown)(container),
        isDropdownClosed = () => "true" !== selectedCountryButton.getAttribute("aria-expanded")
          && (!dropdown
            || dropdown.classList.contains("iti__hide")
            || dropdown.hidden
            || "true" === dropdown.getAttribute("aria-hidden"));
      if (isDropdownClosed()) return true;
      "true" === selectedCountryButton.getAttribute("aria-expanded") && simulateClick(selectedCountryButton);
      for (let attempt = 0; attempt <= 5; attempt++) {
        if (isDropdownClosed()) return true;
        attempt < 5 && await (0, _delay.delay)(PHONE_COUNTRY_POLL_INTERVAL_MS)
      }
      return false
    };
  if ((0, _phoneCountryCode.readWorkableSelectedPhoneCountry)(container) === targetCountryLabel) return await ensureDropdownClosed();
  selectedCountryButton.focus(),
    "true" !== selectedCountryButton.getAttribute("aria-expanded") && simulateClick(selectedCountryButton),
    await (0, _delay.delay)(200),
    optionElement.scrollIntoView({ block: "center" }),
    await (0, _delay.delay)(100),
    simulateClick(optionElement);
  let maxAttempts = Math.ceil(PHONE_COUNTRY_SELECT_TIMEOUT_MS / PHONE_COUNTRY_POLL_INTERVAL_MS);
  for (let attempt = 0; attempt <= maxAttempts; attempt++) {
    if ((0, _phoneCountryCode.readWorkableSelectedPhoneCountry)(container) === targetCountryLabel) return await ensureDropdownClosed();
    attempt < maxAttempts && await (0, _delay.delay)(PHONE_COUNTRY_POLL_INTERVAL_MS)
  }
  return false
}
function getAddSectionButton(sectionName) {
  let section = (0, _xpath.getFirstOrderedNode)(`//*[@data-ui='${sectionName}']`);
  return section ? section.querySelector('[data-ui="add-section"]') : null
}
function resetWorkableCheckboxMainWorldInjectionForTests() {
  isCheckboxMainWorldInjected = false,
    hasCheckboxMainWorldInjectionFailed = false
}
async function preFillForm({ timeoutMs: timeoutMs = 1e4 } = {}) {
  document.querySelector('[data-ui="cookie-consent-accept"]')
    && (document.querySelector('[data-ui="cookie-consent-accept"]')?.click(),
      await (0, _delay.delay)(50));
  let formSelector = '[data-ui="application-form"]';
  if (document.querySelector(formSelector)) return true;
  let applicationFormTab = document.querySelector('[data-ui="application-form-tab"]');
  if (!applicationFormTab) return false;
  applicationFormTab.click();
  let deadline = Date.now() + Math.max(0, timeoutMs);
  for (; !document.querySelector(formSelector) && Date.now() < deadline;)
    await (0, _delay.delay)(Math.min(100, Math.max(0, deadline - Date.now())));
  return !!document.querySelector(formSelector)
}
function getWorkableResumeUploadState() {
  let resumeInput = (0, _xpath.getFirstOrderedNode)('//input[@type="file" and @data-ui="resume"]')
    || document.querySelector('input[type="file"][data-ui="resume"]');
  if (!resumeInput) return null;
  let labelText = Array.from(resumeInput.labels || []).map(label => label.textContent || "").join(" ");
  return {
    input: resumeInput,
    required: resumeInput.required || "true" === resumeInput.getAttribute("aria-required") || labelText.includes("*")
  }
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let uploadState = getWorkableResumeUploadState();
  uploadState
    && await (0, _dom.uploadFiles)(
      uploadState.input,
      await (0, _answer.fetchPdfAsBlob)(resumeInfo),
      updateFieldRequiredStatus,
      updateFilledProgress,
      "Resume/CV",
      uploadState.required
    )
}
function cleanSalaryValue(value) {
  if (null == value || "" === value) return null;
  let cleanedValue = String(value).trim();
  if ("" === cleanedValue) return null;
  cleanedValue = (cleanedValue = (cleanedValue = cleanedValue.replace(/\$/g, "")).replace(/\b(USD|usd|dollars?)\b/gi, "")).replace(
    /(?<!\d)(\d{1,3}),(?=\d{3}(?:\D|$))/g,
    "$1"
  );
  let dashRangeMatch = cleanedValue.match(/(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)/);
  if (dashRangeMatch) {
    let rangeStart = parseFloat(dashRangeMatch[1]),
      rangeEnd = parseFloat(dashRangeMatch[2]);
    if (!isNaN(rangeStart) && !isNaN(rangeEnd)) return String(Math.max(rangeStart, rangeEnd))
  }
  let bracketMatch = cleanedValue.match(/\[([\d\s,.-]+)\]/);
  if (bracketMatch) {
    let bracketContent = bracketMatch[1],
      bracketNumbers = bracketContent.match(/(\d+(?:\.\d+)?)/g);
    if (bracketNumbers && bracketNumbers.length >= 2) {
      let parsedNumbers = bracketNumbers.map(numberText => parseFloat(numberText)).filter(number => !isNaN(number));
      if (parsedNumbers.length >= 2) return String(Math.max(...parsedNumbers))
    } else if (bracketNumbers && 1 === bracketNumbers.length) return bracketNumbers[0]
  }
  let tildeRangeMatch = cleanedValue.match(/(\d+(?:\.\d+)?)\s*~\s*(\d+(?:\.\d+)?)/);
  if (tildeRangeMatch) {
    let rangeStart = parseFloat(tildeRangeMatch[1]),
      rangeEnd = parseFloat(tildeRangeMatch[2]);
    if (!isNaN(rangeStart) && !isNaN(rangeEnd)) return String(Math.max(rangeStart, rangeEnd))
  }
  let toRangeMatch = cleanedValue.match(/(\d+(?:\.\d+)?)\s+to\s+(\d+(?:\.\d+)?)/i);
  if (toRangeMatch) {
    let rangeStart = parseFloat(toRangeMatch[1]),
      rangeEnd = parseFloat(toRangeMatch[2]);
    if (!isNaN(rangeStart) && !isNaN(rangeEnd)) return String(Math.max(rangeStart, rangeEnd))
  }
  let listMatch = cleanedValue.match(/(\d+(?:\.\d+)?)(?:\s*[,\s]\s*(\d+(?:\.\d+)?))+/);
  if (listMatch) {
    let listNumbers = cleanedValue.match(/(\d+(?:\.\d+)?)/g);
    if (listNumbers && listNumbers.length >= 2) {
      let parsedNumbers = listNumbers.map(numberText => parseFloat(numberText)).filter(number => !isNaN(number));
      if (parsedNumbers.length >= 2) return String(Math.max(...parsedNumbers))
    }
  }
  let numberMatch = cleanedValue.match(/(\d+(?:\.\d+)?)/);
  if (numberMatch) {
    let singleNumber = parseFloat(numberMatch[1]);
    if (!isNaN(singleNumber)) return String(Math.floor(singleNumber))
  }
  return null
}
function fillCountry() {
  let countryInput = (0, _xpath.getFirstOrderedNode)("//strong[contains(text(), 'Country')]/ancestor::div[1]/div[1]//div//input");
  if (countryInput) {
    countryInput.click();
    let unitedStatesOption = (0, _xpath.getFirstOrderedNode)("//strong[contains(text(), 'Country')]/ancestor::div[1]/div[1]//dialog//ul//span[contains(text(), 'United States')]");
    unitedStatesOption ? unitedStatesOption.click() : setReactInputValue(countryInput, "United States")
  }
}
function setReactInputValue(input, value) {
  let previousValue = input.value;
  input.value = value;
  let inputEvent = new InputEvent("input", { bubbles: true }),
    valueTracker = input?._valueTracker;
  valueTracker && valueTracker.setValue(previousValue),
    input.dispatchEvent(inputEvent)
}
async function preclickAddButtons(options) {
  let clearProfileButton = (0, _xpath.getFirstOrderedNode)('.//a[@aria-label="Clear Profile" and (not(@aria-disabled) or @aria-disabled != "true")]');
  clearProfileButton && clearProfileButton.click();
  let areSectionsReady = true;
  for (let sectionName of ["education", "experience"]) {
    let section = getSection(sectionName);
    section?.querySelector('[data-ui="add-section"], [data-ui="editor"]')
      && !await openSectionEditor(sectionName, options)
      && (areSectionsReady = false)
  }
  return areSectionsReady
}
async function simulateTyping(input, text) {
  input.focus(),
    setReactInputValue(input, ""),
    await (0, _delay.delay)(30);
  let valueDescriptor = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), "value"),
    nativeValueSetter = valueDescriptor?.set;
  for (let{ char: char, valueSoFar: valueSoFar }of (0, _rules.getTypingSteps)(text)) {
    input.dispatchEvent(new KeyboardEvent("keydown", { key: char, bubbles: true, cancelable: true })),
      input.dispatchEvent(new InputEvent(
        "beforeinput",
        { data: char, inputType: "insertText", bubbles: true, cancelable: true }
      )),
      nativeValueSetter ? nativeValueSetter.call(input, valueSoFar) : input.value = valueSoFar;
    let valueTracker = input._valueTracker;
    valueTracker && valueTracker.setValue(valueSoFar.slice(0, -1)),
      input.dispatchEvent(new InputEvent("input", { data: char, inputType: "insertText", bubbles: true })),
      input.dispatchEvent(new KeyboardEvent("keyup", { key: char, bubbles: true, cancelable: true })),
      await (0, _delay.delay)(30)
  }
  input.dispatchEvent(new Event("change", { bubbles: true, cancelable: true }))
}
async function fillReactInputField(input, value, label, phoneCountryCode) {
  if (!input?.isConnected || input.disabled || input.matches(":disabled") || input.readOnly) return false;
  let fieldLabel = label || "",
    isPhoneInput = (0, _rules.isWorkablePhoneInput)(input),
    targetValue = value,
    isSalaryField = false;
  if ((0, _date.isWorkableMonthInput)(input)) {
    let monthValue = (0, _date.formatWorkableMonthInputValue)(input, value);
    if (null === monthValue) return false;
    targetValue = monthValue,
      "text" === input.type && input.focus({ preventScroll: true })
  } else if (isPhoneInput) targetValue = (0, _phoneCountryCode.formatWorkablePhoneValue)(value, phoneCountryCode);
  else if ((0, _rules.getWorkableSalaryFieldType)(fieldLabel) === _enums.FIELD_TYPE.NUMBER) {
    let salaryValue = cleanSalaryValue(value);
    if (null === salaryValue) return false;
    targetValue = salaryValue, isSalaryField = true
  }
  pressBackspace(input),
    await (0, _delay.delay)(100),
    isSalaryField ? await simulateTyping(input, targetValue) : setReactInputValue(input, targetValue),
    _xpath.getFirstOrderedNodeSafe('//*[@data-ui="education"]')?.contains(input)
      && (input.attributes.getNamedItem("name")?.value === "end_date"
        || input.attributes.getNamedItem("name")?.value === "start_date")
      && await (0, _delay.delay)(300),
    _xpath.getFirstOrderedNodeSafe('//*[@data-ui="experience"]')?.contains(input)
      && (input.attributes.getNamedItem("name")?.value === "end_date"
        || input.attributes.getNamedItem("name")?.value === "start_date")
      && await (0, _delay.delay)(300),
    document.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, view: window })),
    await (0, _delay.delay)(100);
  let actualValue = isSalaryField ? input.value.replace(/,/g, "") : input.value,
    normalizePhone = phone => phone.replace(/[\s().-]/g, "").replace(/^\+/, ""),
    expectedPhone = isPhoneInput ? normalizePhone(targetValue) : "",
    isValueMatched = isPhoneInput
      ? /^\d+$/.test(expectedPhone) && normalizePhone(actualValue) === expectedPhone
      : actualValue === targetValue;
  return input.isConnected
    && !input.disabled
    && !input.matches(":disabled")
    && !input.readOnly
    && isValueMatched
    && input.checkValidity()
}
function normalizeText(text) {
  return String(text ?? "").toLowerCase().replace(/\*/g, "").replace(/\s+/g, " ").trim()
}
function isAffirmativeValue(value) {
  return ["true", "yes", "y", "1", "checked", "accept", "accepted"].includes(normalizeText(value))
}
function isWorkableAgreementCheckbox(rule) {
  let combinedText = [rule.label, ...rule.options || []].map(normalizeText).join(" ");
  return [
    "agree", "agreement", "accept", "acknowledge", "authorize", "certify", "consent", "privacy",
    "terms", "notice", "read understand"
  ].some(keyword => combinedText.includes(keyword))
}
function shouldCheckSingleCheckbox(rule, values) {
  if (isWorkableAgreementCheckbox(rule) || values.some(isAffirmativeValue)) return true;
  let ruleTexts = [rule.label, ...rule.options || []].map(normalizeText).filter(Boolean);
  return values
    .map(normalizeText)
    .filter(Boolean)
    .some(value => ruleTexts.some(ruleText => (0, _choiceMatch.isExactChoiceMatch)(ruleText, value)))
}
function readCheckedAttribute(element) {
  if (!element) return null;
  for (let attributeName of ["aria-checked", "data-checked"]) {
    let attributeValue = element.getAttribute(attributeName);
    if ("true" === attributeValue) return true;
    if ("false" === attributeValue) return false
  }
  return null
}
function findLabelForInput(input) {
  if (!input.id || "undefined" == typeof document) return null;
  let escapedId = input.id.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  try {
    return document.querySelector(`label[for="${escapedId}"]`)
  } catch {
    return null
  }
}
function isChecked(checkbox) {
  return true === checkbox.checked
}
function getOptionCheckedState(radio) {
  return readCheckedAttribute(radio.closest("[role='radio'], [data-ui='option']"))
}
function isRadioGroupRule(rule, checkboxes) {
  return checkboxes.length > 1 && rule.$label?.getAttribute("role") === "radiogroup"
}
function findMatchingOptionIndex(rule, values) {
  let normalizedValues = values.map(normalizeText);
  return (rule.options || []).findIndex(option => {
    let normalizedOption = normalizeText(option);
    return normalizedValues.some(value => normalizedOption === value || "true" === value && "yes" === normalizedOption || "false" === value && "no" === normalizedOption)
  })
}
async function fillRadioGroup(rule, values, radios) {
  let matchedIndex = findMatchingOptionIndex(rule, values),
    targetRadio = radios[matchedIndex];
  if (!targetRadio) return false;
  await checkWorkableCheckbox(targetRadio, rule);
  let targetCheckedState = getOptionCheckedState(targetRadio);
  return !!targetRadio.checked
    && false !== targetCheckedState
    && radios.every((radio, index) => {
      if (index === matchedIndex) return true;
      let radioCheckedState = getOptionCheckedState(radio);
      return !radio.checked && true !== radioCheckedState
    })
}
function pushUnique(list, item) {
  item && !list.includes(item) && list.push(item)
}
function getElementText(element) {
  return element ? normalizeText(element.innerText || element.textContent || "") : ""
}
function getCheckboxTextHints(rule) {
  let textHints = [rule.label, ...rule.options || []].map(normalizeText).filter(text => text && "*" !== text && text.length >= 4);
  return isWorkableAgreementCheckbox(rule)
    && textHints.push(
      "privacy notice",
      "consent to the processing",
      "processing of my data",
      "part of this application"
    ),
    Array.from(new Set(textHints))
}
function matchesCheckboxText(element, textHints) {
  let elementText = getElementText(element);
  return !!elementText
    && textHints.some(hint => hint.length < 8
      ? elementText === hint
      : elementText.includes(hint) || hint.includes(elementText) && elementText.length >= 16)
}
function findCheckboxTextElements(rule) {
  if ("undefined" == typeof document) return [];
  let textHints = getCheckboxTextHints(rule);
  return textHints.length && "function" == typeof document.querySelectorAll
    ? Array
      .from(document.querySelectorAll("label, [role='checkbox'], [data-ui='option'], button, span, div"))
      .filter(element => matchesCheckboxText(element, textHints))
      .sort((left, right) => getElementText(left).length - getElementText(right).length)
    : []
}
function getCheckboxClickTargets(checkbox, rule) {
  let targets = [],
    optionWrapper = checkbox.closest("[data-ui='option']");
  for (let textElement of (pushUnique(targets, checkbox.closest("label")),
    pushUnique(targets, findLabelForInput(checkbox)),
    pushUnique(targets, checkbox.closest("[role='checkbox']")),
    pushUnique(targets, optionWrapper),
    pushUnique(targets, rule.$label),
    findCheckboxTextElements(rule)))
    pushUnique(targets, textElement);
  return pushUnique(targets, checkbox), targets
}
function createMouseEvent(eventType) {
  return "function" == typeof MouseEvent
    ? new MouseEvent(eventType, {
      bubbles: true,
      cancelable: true,
      view: "undefined" != typeof window ? window : undefined
    })
    : new Event(eventType, { bubbles: true, cancelable: true })
}
function dispatchInputAndChange(element) {
  element.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
    element.dispatchEvent(new Event("change", { bubbles: true, cancelable: true }))
}
async function ensureCheckboxMainWorldInjected() {
  if (isCheckboxMainWorldInjected) return true;
  if (hasCheckboxMainWorldInjectionFailed) return false;
  try {
    let response = await new Promise((resolve, reject) => {
      let timeoutId = setTimeout(
        () => {
          reject(Error("injectWorkableCheckbox timed out"))
        },
        MAIN_WORLD_INJECT_TIMEOUT_MS
      );
      Promise.resolve((0, _messaging.sendToBackground)({ name: "injectWorkableCheckbox" }))
        .then(
          result => {
            clearTimeout(timeoutId), resolve(result ?? {})
          },
          error => {
            clearTimeout(timeoutId), reject(error)
          }
        )
    });
    if (response?.success !== true) throw Error("injectWorkableCheckbox did not return success=true");
    return isCheckboxMainWorldInjected = true, true
  } catch (error) {
    return hasCheckboxMainWorldInjectionFailed = true,
      console.warn("[WorkableCheckbox] failed to inject main world script:", error),
      false
  }
}
async function checkViaMainWorld(checkbox, rule) {
  if ("undefined" == typeof document
    || "function" != typeof document.addEventListener
    || "function" != typeof document.dispatchEvent)
    return false;
  let isInjected = await ensureCheckboxMainWorldInjected();
  if (!isInjected) return false;
  let requestId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    checkboxId = `__ti_workable_checkbox_${requestId}`;
  checkbox.setAttribute("data-ti-workable-checkbox-id", checkboxId);
  let selector = `[data-ti-workable-checkbox-id="${checkboxId}"]`;
  return new Promise(resolve => {
    let timeoutId = setTimeout(
      () => {
        document.removeEventListener(CHECKBOX_RESPONSE_EVENT, handleResponse),
          resolve(false)
      },
      CHECKBOX_RESPONSE_TIMEOUT_MS
    );
    function handleResponse(event) {
      let detail = event.detail;
      detail?.requestId === requestId
        && (document.removeEventListener(CHECKBOX_RESPONSE_EVENT, handleResponse),
          clearTimeout(timeoutId),
          resolve(detail?.success === true && isChecked(checkbox)))
    }
    document.addEventListener(CHECKBOX_RESPONSE_EVENT, handleResponse),
      document.dispatchEvent(new CustomEvent(CHECKBOX_REQUEST_EVENT, {
        detail: {
          requestId: requestId,
          selector: selector,
          label: rule.label,
          options: rule.options || []
        }
      }))
  })
}
async function clickCheckboxTargetsWithLongerWait(checkbox, rule) {
  for (let target of getCheckboxClickTargets(checkbox, rule))
    if (target.scrollIntoView?.({ block: "center", inline: "nearest" }),
      target.focus?.(),
      target.dispatchEvent(createMouseEvent("mousedown")),
      target.dispatchEvent(createMouseEvent("mouseup")),
      "function" == typeof target.click ? target.click() : target.dispatchEvent(createMouseEvent("click")),
      dispatchInputAndChange(checkbox),
      await (0, _delay.delay)(120),
      isChecked(checkbox))
      return true;
  return isChecked(checkbox)
}
async function checkWorkableCheckbox(checkbox, rule) {
  if (isChecked(checkbox) || await checkViaMainWorld(checkbox, rule)) return true;
  for (let target of getCheckboxClickTargets(checkbox, rule))
    if (target.scrollIntoView?.({ block: "center", inline: "nearest" }),
      target.focus?.(),
      target.dispatchEvent(createMouseEvent("mousedown")),
      target.dispatchEvent(createMouseEvent("mouseup")),
      "function" == typeof target.click ? target.click() : target.dispatchEvent(createMouseEvent("click")),
      dispatchInputAndChange(checkbox),
      await (0, _delay.delay)(50),
      isChecked(checkbox) && (await (0, _delay.delay)(150), isChecked(checkbox)))
      return true;
  return await clickCheckboxTargetsWithLongerWait(checkbox, rule)
}
async function fillWorkableCheckboxField(rule, value) {
  let values = Array.isArray(value) ? value : [value],
    checkboxes = Array.from(rule.$checkboxs || []);
  if (!checkboxes.length) return false;
  let isSingleCheckbox = 1 === checkboxes.length && checkboxes[0]?.type === "checkbox";
  if (isSingleCheckbox) {
    let checkbox = checkboxes[0];
    if (!checkbox.isConnected || checkbox.disabled || checkbox.matches(":disabled")) return false;
    if (!shouldCheckSingleCheckbox(rule, values)) {
      let shouldUncheck = 1 === values.length && ["false", "no", "n", "0", "unchecked"].includes(normalizeText(values[0]));
      return !!shouldUncheck
        && (checkbox.checked && checkbox.click(),
          await (0, _delay.delay)(150),
          checkbox.isConnected && !checkbox.disabled && !checkbox.matches(":disabled") && !checkbox.checked)
    }
    return await checkWorkableCheckbox(checkbox, rule)
  }
  if (isRadioGroupRule(rule, checkboxes)) return await fillRadioGroup(rule, values, checkboxes);
  if ((rule.options || []).length !== checkboxes.length) return false;
  let selectedIndexes = new Set;
  for (let answerValue of values) {
    let matchedIndexes = (rule.options || []).flatMap((option, index) => (0, _choiceMatch.isExactChoiceMatch)(option, String(answerValue)) ? [index] : []);
    if (!matchedIndexes.length) {
      let valueAliases = { true: "yes", false: "no", linkedin: "linkedin.com", indeed: "indeed.com" },
        alias = valueAliases[normalizeText(answerValue)];
      alias
        && (matchedIndexes = (rule.options || []).flatMap((option, index) => (0, _choiceMatch.isExactChoiceMatch)(option, alias) ? [index] : []))
    }
    if (1 !== matchedIndexes.length) return false;
    selectedIndexes.add(matchedIndexes[0])
  }
  if (!selectedIndexes.size
    || checkboxes.some(checkbox => !checkbox.isConnected || checkbox.disabled || checkbox.matches(":disabled"))) return false;
  for (let[index, checkbox]of checkboxes.entries())
    checkbox.checked !== selectedIndexes.has(index) && checkbox.click();
  return await (0, _delay.delay)(150),
    checkboxes.every((checkbox, index) => checkbox.isConnected
      && !checkbox.disabled
      && !checkbox.matches(":disabled")
      && checkbox.checked === selectedIndexes.has(index))
}
function pressBackspace(input) {
  let backspaceEvent = new KeyboardEvent("keydown", {
    key: "Backspace",
    code: "Backspace",
    keyCode: 8,
    which: 8,
    bubbles: true,
    cancelable: true
  });
  input?.dispatchEvent(backspaceEvent)
}
async function fillCustomSelectField(input, values) {
  try {
    let uniqueValues = Array.from(new Set(values.map(value => value.trim().toLowerCase()).filter(Boolean)));
    if (1 !== uniqueValues.length) return false;
    let targetValue = values.find(value => value.trim()).trim();
    if (!input || input.disabled || !targetValue?.trim()) return false;
    let wrapper = input.parentElement;
    if (!wrapper) throw Error("No wrapper element found");
    let isSelectionApplied = () => {
        if (false === input.isConnected || !input.value.trim()) return false;
        let combobox = wrapper.querySelector('input[role="combobox"]');
        return combobox
          ? combobox.value.trim().toLowerCase() === targetValue.trim().toLowerCase()
            && "true" !== combobox.getAttribute("aria-expanded")
          : input.value.trim().toLowerCase() === targetValue.trim().toLowerCase()
      },
      label = wrapper.querySelector("label");
    if (!label) throw Error("No label element found");
    label.click(), await (0, _delay.delay)(400);
    let dialog = wrapper.querySelector("dialog");
    if (!dialog) throw Error("No dialog element found");
    let searchInput = dialog.querySelector('input[type="search"]');
    if (searchInput) {
      setReactInputValue(searchInput, targetValue),
        await (0, _delay.delay)(200);
      let matchedOption = Array.from(dialog.querySelectorAll("ul>li"))
        .find(option => option.getAttribute?.("aria-disabled") !== "true"
          && (option.innerText || option.textContent || "").trim().toLowerCase() === targetValue.trim().toLowerCase());
      if (!matchedOption) return false;
      matchedOption.click(), await (0, _delay.delay)(100)
    } else {
      let options = Array.from(dialog.querySelectorAll("ul>li"));
      if (!options?.length) throw Error("No options found");
      for (let option of options) {
        let optionText = option.innerText.trim();
        if (optionText
          && option.getAttribute?.("aria-disabled") !== "true"
          && optionText.toLowerCase() === targetValue.toLowerCase()) {
          option.click(), await (0, _delay.delay)(100);
          break
        }
      }
    }
    return isSelectionApplied()
  } catch {
    return false
  } finally {
    document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true, view: window }))
  }
}
function getSection(sectionName) {
  return document.querySelector(`[data-ui="${sectionName}"]`)
}
async function waitForCondition(condition, timeoutMs) {
  let deadline = Date.now() + Math.max(0, timeoutMs);
  for (; !condition() && Date.now() < deadline;)
    await (0, _delay.delay)(Math.min(50, Math.max(0, deadline - Date.now())));
  return condition()
}
function isElementDisabled(element) {
  return element.matches(":disabled") || "true" === element.getAttribute("aria-disabled")
}
async function openSectionEditor(sectionName, { timeoutMs: timeoutMs = 3e3 } = {}) {
  let section = getSection(sectionName);
  if (!section) return false;
  if (!section.querySelector('[data-ui="editor"]')) {
    let addButton = getAddSectionButton(sectionName);
    if (!addButton || isElementDisabled(addButton)) return false;
    addButton.click()
  }
  return waitForCondition(
    () => {
      let editors = getSection(sectionName)?.querySelectorAll('[data-ui="editor"]');
      return editors?.length === 1
        && !!editors[0].querySelector('input:not([type="hidden"]):not([type="file"]), textarea, select')
    },
    timeoutMs
  )
}
async function saveSectionEditor(sectionName, { timeoutMs: timeoutMs = 3e3 } = {}) {
  let section = getSection(sectionName),
    editors = section?.querySelectorAll('[data-ui="editor"]');
  if (!section || editors?.length !== 1) return false;
  let saveButton = editors[0].querySelector('[data-ui="save-section"]');
  if (!saveButton || isElementDisabled(saveButton)) return false;
  let savedCountBefore = section.querySelectorAll('[data-ui="edit-section"]').length;
  saveButton.click();
  let isSaved = await waitForCondition(
    () => {
      let currentSection = getSection(sectionName);
      return !!currentSection
        && !currentSection.querySelector('[data-ui="editor"]')
        && currentSection.querySelectorAll('[data-ui="edit-section"]').length > savedCountBefore
    },
    timeoutMs
  );
  return isSaved && await (0, _delay.delay)(SECTION_SAVE_SETTLE_DELAY_MS),
    isSaved
}
async function saveEducation(options) {
  return saveSectionEditor("education", options)
}
async function saveExperience(options) {
  return saveSectionEditor("experience", options)
}
async function addEducation(options) {
  return openSectionEditor("education", options)
}
async function addExperience(options) {
  return openSectionEditor("experience", options)
}
async function fillDateInDetailsSection() {
  await fillReactInputField(
    (0, _xpath.getFirstOrderedNode)('//section[@data-ui="section"]//input[@placeholder="YYYY/MM/DD"]'),
    (0, _dayjsDefault.default)().format("YYYY/MM/DD")
  )
}
function blurPage() {
  let mainContent = (0, _xpath.getFirstOrderedNode)('//*[@id="mainContent"] | //main');
  if (mainContent)
    for (let i = 0; i < 3; i++)
      (0, _dom.triggerEvents)(mainContent, ["click"]),
        (0, _dom.triggerEvents)(mainContent, ["mousedown"]),
        (0, _dom.triggerEvents)(mainContent, ["mouseup"])
}
function submitObserver(submitButton) {
  if (submitButton) {
    submitButton.parentNode;
    let observer = new MutationObserver(mutations => {
      for (let mutation of mutations)
        for (let node of mutation.addedNodes)
          (node?.getAttribute?.("data-ui") === "successful-submit"
              || node?.querySelectorAll("[data-ui='successful-submit']").length > 0)
            && (observer.disconnect(),
              window.top?.postMessage(
                _string.cleanObject({ type: _enums.MESSAGE_EVENTS.agentSubmitClicked }),
                { targetOrigin: "*" }
              ))
    });
    observer.observe(document.getElementById("app"), { childList: true, subtree: true })
  }
}

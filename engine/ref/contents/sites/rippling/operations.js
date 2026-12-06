var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "hasRipplingResumeParsingSucceeded",
    () => hasRipplingResumeParsingSucceeded
  ),
  parcelHelpers.export(
    exports,
    "waitForRipplingResumeParsingComplete",
    () => waitForRipplingResumeParsingComplete
  ),
  parcelHelpers.export(exports, "addEducationSection", () => addEducationSection),
  parcelHelpers.export(exports, "addEmploymentSection", () => addEmploymentSection),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm),
  parcelHelpers.export(
    exports,
    "findExactRipplingLocationOption",
    () => findExactRipplingLocationOption
  ),
  parcelHelpers.export(
    exports,
    "readRipplingPhoneCodeDisplayText",
    () => readRipplingPhoneCodeDisplayText
  ),
  parcelHelpers.export(exports, "selectPhoneCountryCode", () => selectPhoneCountryCode),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(
    exports,
    "getRipplingCoverLetterUploadDom",
    () => getRipplingCoverLetterUploadDom
  ),
  parcelHelpers.export(exports, "hasRipplingCoverLetterSlot", () => hasRipplingCoverLetterSlot),
  parcelHelpers.export(
    exports,
    "waitForRipplingCoverLetterSlot",
    () => waitForRipplingCoverLetterSlot
  ),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter),
  parcelHelpers.export(exports, "removeResume", () => removeResume),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillRadioGroupFiled", () => fillRadioGroupFiled),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillResolvedLocationInput", () => fillResolvedLocationInput);
var _dateValue = require("./date-value"),
  _choiceMatch = require("../../methods/choice-match"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _observer = require("~contents/methods/observer"),
  _filler = require("~contents/shared/filler"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _getTargetOrTimeout = require("~utils/getTargetOrTimeout"),
  _getTargetOrTimeoutDefault = parcelHelpers.interopDefault(_getTargetOrTimeout),
  _phoneCountryCode = require("./phone-country-code");
let RESUME_PARSING_SUCCESS_PATTERN = /r(?:\u00e9|e)sum(?:\u00e9|e)\s+parsing\s+was\s+successful/i,
  LOCATION_OPTION_TIMEOUT_MS = 1e4,
  FIELD_STABLE_DURATION_MS = 500,
  FIELD_SETTLE_TIMEOUT_MS = 3e3,
  PARSER_REWRITE_TIMEOUT_MS = 15e3,
  RESUME_PARSING_IN_PROGRESS_PATTERNS = [
    /r(?:\u00e9|e)sum(?:\u00e9|e)\s+parsing\s+(?:is\s+)?in\s+progress/i,
    /r(?:\u00e9|e)sum(?:\u00e9|e)\s+will\s+be\s+parsed/i,
    /parsing\s+(?:your\s+)?r(?:\u00e9|e)sum(?:\u00e9|e)/i,
    /r(?:\u00e9|e)sum(?:\u00e9|e)\s+is\s+being\s+parsed/i
  ];
function getPageText() {
  return [document.body?.innerText, document.body?.textContent].filter(Boolean).join(" ").replace(
    /\s+/g,
    " "
  )
}
function hasRipplingResumeParsingSucceeded() {
  return RESUME_PARSING_SUCCESS_PATTERN.test(getPageText())
}
function isResumeParsingInProgress() {
  let pageText = getPageText();
  return RESUME_PARSING_IN_PROGRESS_PATTERNS.some(pattern => pattern.test(pageText))
}
function isRipplingAtsResumeForm() {
  return "ats.rippling.com" === window.location.hostname && !!document.querySelector('label[data-testid="resume"]')
}
function isFillableTextControl(control) {
  let tagName = control.tagName.toLowerCase();
  if ("textarea" === tagName || "select" === tagName) return true;
  if ("input" !== tagName) return false;
  let inputType = (control.getAttribute("type") || "text").toLowerCase();
  return ["text", "email", "tel", "search", "url", "number", "date"].includes(inputType)
}
function hasFillableControls() {
  return Array.from(document.querySelectorAll("input, textarea, select")).some(isFillableTextControl)
}
function getFieldValuesSignature() {
  return Array
    .from(document.querySelectorAll("input, textarea, select"))
    .filter(isFillableTextControl)
    .map(control => [control.tagName, control.id, control.getAttribute("name") || "", control.value || ""].join(":"))
    .join("\n")
}
async function waitForFieldsToSettle(options = {}) {
  let lastSignature = options.initialSignature ?? getFieldValuesSignature(),
    lastChangeAt = Date.now(),
    canSettle = !options.requireChange;
  return (0, _observer.waitForCondition)(
    () => {
      let currentSignature = getFieldValuesSignature();
      return currentSignature !== lastSignature
        ? (lastSignature = currentSignature,
          lastChangeAt = Date.now(),
          canSettle = true,
          false)
        : canSettle && Date.now() - lastChangeAt >= FIELD_STABLE_DURATION_MS
    },
    {
      timeout: options.timeout ?? FIELD_SETTLE_TIMEOUT_MS,
      interval: 100,
      observeTarget: document.body
    }
  )
}
async function waitForRipplingResumeParsingComplete(options = {}) {
  let initialSignature = getFieldValuesSignature();
  if (hasRipplingResumeParsingSucceeded() && !options.afterUpload) return await waitForFieldsToSettle(), true;
  let pageBody = document.body,
    parsingDetected = await (0, _observer.waitForCondition)(
      () => isResumeParsingInProgress() || hasRipplingResumeParsingSucceeded(),
      { timeout: 1500, interval: 100, observeTarget: pageBody }
    );
  if (!parsingDetected && !options.force && !isRipplingAtsResumeForm()) return true;
  let lastSignature = initialSignature,
    lastChangeAt = Date.now(),
    hasFieldsChanged = false,
    parsingCompleted = await (0, _observer.waitForCondition)(
      () => {
        if (hasRipplingResumeParsingSucceeded()) return true;
        let currentSignature = getFieldValuesSignature();
        return currentSignature !== lastSignature
          ? (lastSignature = currentSignature,
            lastChangeAt = Date.now(),
            hasFieldsChanged = true,
            false)
          : hasFieldsChanged && Date.now() - lastChangeAt >= FIELD_STABLE_DURATION_MS
      },
      { timeout: 3e4, interval: 250, observeTarget: pageBody }
    );
  parsingCompleted || console.warn("[uploadResume] Timed out waiting for Rippling resume parsing to finish");
  let shouldRequireRewrite = !!options.afterUpload && !hasFieldsChanged && hasFillableControls(),
    fieldsSettled = await waitForFieldsToSettle({
      initialSignature: lastSignature,
      requireChange: shouldRequireRewrite,
      timeout: shouldRequireRewrite ? PARSER_REWRITE_TIMEOUT_MS : undefined
    });
  return !fieldsSettled
    && shouldRequireRewrite
    && console.warn("[uploadResume] Timed out waiting for Rippling parser field rewrite"),
    parsingCompleted
}
async function fillDatePickerField(input, dateValue) {
  try {
    let datepickerWrapper = input.closest(".react-datepicker-wrapper");
    if (datepickerWrapper) {
      let wrapperDateText = dateValue,
        wrapperDate = (0, _dateValue.parseRipplingCalendarDate)(dateValue);
      if (!wrapperDate) return false;
      if (wrapperDate && !isNaN(wrapperDate.getTime())) {
        let pickerMonth = String(wrapperDate.getMonth() + 1).padStart(2, "0"),
          pickerDay = String(wrapperDate.getDate()).padStart(2, "0"),
          pickerYear = wrapperDate.getFullYear();
        wrapperDateText = `${pickerMonth}/${pickerDay}/${pickerYear}`
      }
      if (input.value === wrapperDateText) return input.blur(),
        document.body.click(),
        await (0, _delay.delay)(100),
        true;
      let openPopper = document.querySelector(".react-datepicker-popper, .react-datepicker__portal");
      if (openPopper) {
        input.blur();
        let escapeEvent = new KeyboardEvent(
          "keydown",
          { key: "Escape", code: "Escape", keyCode: 27, bubbles: true, cancelable: true }
        );
        input.dispatchEvent(escapeEvent), await (0, _delay.delay)(200)
      }
      input.focus(), await (0, _delay.delay)(50);
      let previousValue = input.value;
      input.value = "",
        await (0, _delay.delay)(50),
        input.value = wrapperDateText;
      let inputPrototype = Object.getPrototypeOf(input),
        valueSetter = Object.getOwnPropertyDescriptor(inputPrototype, "value")?.set;
      valueSetter && valueSetter.call(input, wrapperDateText);
      let valueTracker = input?._valueTracker;
      valueTracker && valueTracker.setValue(previousValue);
      let inputEvent = new InputEvent("input", {
        bubbles: true,
        cancelable: true,
        data: wrapperDateText,
        inputType: "insertText"
      });
      if (input.dispatchEvent(inputEvent),
        await (0, _delay.delay)(50),
        input.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
        await (0, _delay.delay)(100),
        input.dispatchEvent(new Event("blur", { bubbles: true, cancelable: true })),
        await (0, _delay.delay)(100),
        input.value === wrapperDateText || input.value.includes(wrapperDateText.split("/")[0]))
        return input.blur(),
          document.body.click(),
          await (0, _delay.delay)(100),
          true
    }
    let formattedDate = dateValue,
      parsedDate = (0, _dateValue.parseRipplingCalendarDate)(dateValue);
    if (!parsedDate) return false;
    if (parsedDate && !isNaN(parsedDate.getTime())) {
      let monthPart = String(parsedDate.getMonth() + 1).padStart(2, "0"),
        dayPart = String(parsedDate.getDate()).padStart(2, "0"),
        yearPart = parsedDate.getFullYear();
      formattedDate = `${monthPart}/${dayPart}/${yearPart}`
    }
    try {
      input.focus(), await (0, _delay.delay)(50);
      let previousValue = input.value;
      input.value = formattedDate;
      let inputPrototype = Object.getPrototypeOf(input),
        valueSetter = Object.getOwnPropertyDescriptor(inputPrototype, "value")?.set;
      valueSetter && valueSetter.call(input, formattedDate);
      let valueTracker = input?._valueTracker;
      valueTracker && valueTracker.setValue(previousValue);
      let inputEvent = new InputEvent(
        "input",
        { bubbles: true, cancelable: true, data: formattedDate, inputType: "insertText" }
      );
      if (input.dispatchEvent(inputEvent),
        await (0, _delay.delay)(50),
        input.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
        await (0, _delay.delay)(100),
        input.dispatchEvent(new Event("blur", { bubbles: true, cancelable: true })),
        await (0, _delay.delay)(100),
        input.value === formattedDate || input.value.includes(formattedDate.split("/")[0]))
        return input.blur(),
          document.body.click(),
          await (0, _delay.delay)(100),
          true
    } catch {}
    let targetYear = parsedDate.getFullYear(),
      targetMonth = parsedDate.getMonth() + 1,
      targetDay = parsedDate.getDate();
    input.focus(), input.click(), await (0, _delay.delay)(500);
    let datepickerPopper = null;
    for (let attempt = 0; attempt < 3 && !(datepickerPopper = document.querySelector(".react-datepicker-popper, .react-datepicker__portal")); attempt++)
      await (0, _delay.delay)(200);
    if (!datepickerPopper) return false;
    let yearReadView = datepickerPopper.querySelector(".react-datepicker__year-read-view--selected-year");
    if (yearReadView && yearReadView.textContent?.trim() !== targetYear.toString()) {
      yearReadView.click(), await (0, _delay.delay)(200);
      let yearDropdown = datepickerPopper.querySelector(".react-datepicker__year-dropdown");
      if (yearDropdown) {
        let yearOption = Array.from(yearDropdown.querySelectorAll(".react-datepicker__year-option"))
          .find(option => option.textContent?.trim() === targetYear.toString());
        yearOption && (yearOption.click(), await (0, _delay.delay)(200))
      }
    }
    let monthReadView = datepickerPopper.querySelector(".react-datepicker__month-read-view--selected-month");
    if (monthReadView) {
      let currentMonthName = monthReadView.textContent?.trim() || "",
        monthNames = [
          "January", "February", "March", "April", "May", "June", "July", "August", "September", "October",
          "November", "December"
        ],
        targetMonthName = monthNames[targetMonth - 1];
      if (currentMonthName !== targetMonthName) {
        monthReadView.click(), await (0, _delay.delay)(200);
        let monthDropdown = datepickerPopper.querySelector(".react-datepicker__month-dropdown");
        if (monthDropdown) {
          let monthOption = Array.from(monthDropdown.querySelectorAll(".react-datepicker__month-option"))
            .find(option => option.textContent?.trim() === targetMonthName);
          monthOption && (monthOption.click(), await (0, _delay.delay)(200))
        }
      }
    }
    let dayClassName = `react-datepicker__day--${String(targetDay).padStart(3, "0")}`,
      dayElement = datepickerPopper.querySelector(`.${dayClassName}:not(.react-datepicker__day--outside-month)`);
    if (dayElement) {
      let dayAriaLabel = dayElement.getAttribute("aria-label") || "",
        expectedDateText = `${targetMonth}/${targetDay}/${targetYear}`;
      if (dayAriaLabel.includes(expectedDateText) || !dayAriaLabel)
        return dayElement.click(),
          await (0, _delay.delay)(200),
          input.blur(),
          document.body.click(),
          await (0, _delay.delay)(100),
          true
    }
    let dayElements = datepickerPopper.querySelectorAll(".react-datepicker__day:not(.react-datepicker__day--outside-month)");
    for (let dayCell of dayElements) {
      let ariaLabel = dayCell.getAttribute("aria-label") || "";
      if (ariaLabel.includes(`${targetMonth}/${targetDay}/${targetYear}`)
        || ariaLabel.includes(`${targetDay}th, ${targetYear}`))
        return dayCell.click(),
          await (0, _delay.delay)(200),
          input.blur(),
          document.body.click(),
          await (0, _delay.delay)(100),
          true
    }
    return false
  } catch (error) {
    return console.error("[fillDatePickerField] Error:", error), false
  }
}
async function addEducationSection(targetCount) {
  if (targetCount <= 0) return;
  let headings = Array.from(document.querySelectorAll("h3")),
    educationHeading = headings.find(heading => heading.textContent?.trim() === "Education");
  if (!educationHeading) return;
  let addMoreButton = Array.from(document.querySelectorAll("button"))
    .find(button => {
      let buttonText = button.textContent?.trim() || "",
        ariaLabel = button.getAttribute("aria-label") || "";
      return buttonText.includes("Add More Education History") || ariaLabel.includes("Add More Education History")
    });
  if (!addMoreButton) return;
  let institutionFields = Array.from(document.querySelectorAll('input[id*="institution"], input[name*="institution"], label[for*="institution"]'))
      .filter(element => {
        let institutionInput = "LABEL" === element.tagName ? document.getElementById(element.getAttribute("for") || "") : element;
        if (!institutionInput) return false;
        let headingPosition = educationHeading.compareDocumentPosition(institutionInput),
          isAfterHeading = (headingPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0,
          buttonPosition = institutionInput.compareDocumentPosition(addMoreButton),
          isBeforeButton = (buttonPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
        return isAfterHeading && isBeforeButton
      }),
    responseFields = Array.from(document.querySelectorAll("input, textarea, select"))
      .filter(field => {
        let headingPosition = educationHeading.compareDocumentPosition(field),
          isAfterHeading = (headingPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0,
          buttonPosition = field.compareDocumentPosition(addMoreButton),
          isBeforeButton = (buttonPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
        if (!isAfterHeading || !isBeforeButton) return false;
        let fieldId = field.id || "", fieldName = field.name || "";
        return /\.response\.\d+\./.test(fieldId + fieldName)
      }),
    responseIndexes = new Set;
  responseFields.forEach(field => {
    let fieldId = field.id || "",
      fieldName = field.name || "",
      indexMatch = (fieldId + fieldName).match(/\.response\.(\d+)\./);
    indexMatch && responseIndexes.add(parseInt(indexMatch[1], 10))
  });
  let existingCount = 0;
  if (responseIndexes.size > 0) existingCount = Math.max(...Array.from(responseIndexes)) + 1;
  else if (institutionFields.length > 0) existingCount = institutionFields.length;
  else {
    let sectionFields = Array.from(document.querySelectorAll("input, textarea, select"))
      .filter(field => {
        let headingPosition = educationHeading.compareDocumentPosition(field),
          isAfterHeading = (headingPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0,
          buttonPosition = field.compareDocumentPosition(addMoreButton),
          isBeforeButton = (buttonPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
        return isAfterHeading && isBeforeButton
      });
    existingCount = sectionFields.length > 0 ? 1 : 0
  }
  let missingCount = targetCount - existingCount;
  if (!(missingCount <= 0)) for (let i = 0; i < missingCount; i++) addMoreButton.click(), await (0, _delay.delay)(300)
}
async function addEmploymentSection(targetCount) {
  if (targetCount <= 0) return;
  let headings = Array.from(document.querySelectorAll("h3")),
    employmentHeading = headings.find(heading => heading.textContent?.trim() === "Employment History");
  if (!employmentHeading) return;
  let addPositionButton = Array.from(document.querySelectorAll("button"))
    .find(button => {
      let buttonText = button.textContent?.trim() || "";
      return buttonText.includes("Add Another Position")
    });
  if (!addPositionButton) return;
  let companyFields = Array.from(document.querySelectorAll('input[id*="company"], input[name*="company"], label[for*="company"]'))
      .filter(element => {
        let companyInput = "LABEL" === element.tagName ? document.getElementById(element.getAttribute("for") || "") : element;
        if (!companyInput) return false;
        let headingPosition = employmentHeading.compareDocumentPosition(companyInput),
          isAfterHeading = (headingPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0,
          buttonPosition = companyInput.compareDocumentPosition(addPositionButton),
          isBeforeButton = (buttonPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
        return isAfterHeading && isBeforeButton
      }),
    responseFields = Array.from(document.querySelectorAll("input, textarea, select"))
      .filter(field => {
        let headingPosition = employmentHeading.compareDocumentPosition(field),
          isAfterHeading = (headingPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0,
          buttonPosition = field.compareDocumentPosition(addPositionButton),
          isBeforeButton = (buttonPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
        if (!isAfterHeading || !isBeforeButton) return false;
        let fieldId = field.id || "", fieldName = field.name || "";
        return /\.response\.\d+\./.test(fieldId + fieldName)
      }),
    responseIndexes = new Set;
  responseFields.forEach(field => {
    let fieldId = field.id || "",
      fieldName = field.name || "",
      indexMatch = (fieldId + fieldName).match(/\.response\.(\d+)\./);
    indexMatch && responseIndexes.add(parseInt(indexMatch[1], 10))
  });
  let existingCount = Math.max(companyFields.length, responseIndexes.size),
    missingCount = targetCount - existingCount;
  if (!(missingCount <= 0)) for (let i = 0; i < missingCount; i++) addPositionButton.click(), await (0, _delay.delay)(300)
}
async function preFillForm() {
  await (0, _delay.delay)(500)
}
async function typeTextCharByChar(input, text) {
  let nativeValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
  for (let i = 0; i < text.length; i++) {
    let partialText = text.slice(0, i + 1);
    nativeValueSetter ? nativeValueSetter.call(input, partialText) : input.value = partialText,
      input.dispatchEvent(new InputEvent("input", { bubbles: true, cancelable: true, data: text[i], inputType: "insertText" })),
      await (0, _delay.delay)(40)
  }
}
function setNativeInputValue(input, value) {
  let previousValue = input.value;
  input.value = value;
  let inputPrototype = Object.getPrototypeOf(input),
    valueSetter = Object.getOwnPropertyDescriptor(inputPrototype, "value")?.set;
  valueSetter && valueSetter.call(input, value);
  let valueTracker = input._valueTracker;
  valueTracker && valueTracker.setValue(previousValue)
}
function normalizeOptionText(text) {
  return String(text ?? "").normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim()
}
function findExactRipplingLocationOption(locationValue, options) {
  let normalizedValue = normalizeOptionText(locationValue);
  return normalizedValue && options.find(option => normalizeOptionText(option.textContent || "") === normalizedValue) || null
}
function getControlledListbox(input) {
  let listboxId = input.getAttribute("aria-controls");
  return listboxId ? document.getElementById(listboxId) : null
}
function clearLocationInput(input) {
  setNativeInputValue(input, ""),
    input.dispatchEvent(new InputEvent("input", { bubbles: true })),
    input.dispatchEvent(new Event("change", { bubbles: true })),
    input.blur()
}
function findPlaceIdInput(input) {
  let fieldContainer = input.closest('[data-testid="field"]');
  return fieldContainer?.querySelector('input[data-input="externalPlaceId"]')
    ?? fieldContainer?.parentElement?.querySelector('input[data-input="externalPlaceId"]')
    ?? input.closest('[data-testid="location"]')?.querySelector('input[data-input="externalPlaceId"]')
    ?? null
}
function getSelectDisplayText(selectController, phoneCodeField) {
  let searchInput = findSelectSearchInput(selectController),
    searchValue = searchInput instanceof HTMLInputElement ? searchInput.value : "";
  return [selectController.textContent, phoneCodeField.textContent, searchValue].filter(Boolean).join(" ")
}
function readRipplingPhoneCodeDisplayText() {
  let phoneCodeField = document.querySelector('[data-testid="phone_number-code"]'),
    selectController = phoneCodeField?.querySelector('[data-testid="select-controller"]');
  return phoneCodeField && selectController ? getSelectDisplayText(selectController, phoneCodeField) : ""
}
function isPhoneCodeMatch(displayText, phoneTarget) {
  return (0, _phoneCountryCode.getRipplingPhoneCodeOptionScore)(displayText, phoneTarget) >= 400
}
function pressEnterKey(element) {
  element.dispatchEvent(new KeyboardEvent("keydown", {
    key: "Enter",
    code: "Enter",
    keyCode: 13,
    which: 13,
    bubbles: true,
    cancelable: true
  })),
    element.dispatchEvent(new KeyboardEvent("keyup", {
      key: "Enter",
      code: "Enter",
      keyCode: 13,
      which: 13,
      bubbles: true,
      cancelable: true
    }))
}
function pressArrowDownKey(element) {
  element.dispatchEvent(new KeyboardEvent("keydown", {
    key: "ArrowDown",
    code: "ArrowDown",
    keyCode: 40,
    which: 40,
    bubbles: true,
    cancelable: true
  })),
    element.dispatchEvent(new KeyboardEvent("keyup", {
      key: "ArrowDown",
      code: "ArrowDown",
      keyCode: 40,
      which: 40,
      bubbles: true,
      cancelable: true
    }))
}
function findSelectSearchInput(container) {
  return container.querySelector('input[data-testid="input-select-search-input"], input[role="combobox"], [role="combobox"]')
}
function isElementVisible(element) {
  let computedStyle = window.getComputedStyle(element);
  return "none" !== computedStyle.display && "hidden" !== computedStyle.visibility && element.getClientRects().length > 0
}
function findPhoneCodeListbox(combobox, phoneTarget) {
  let controlledId = combobox.getAttribute("aria-controls");
  if (controlledId) {
    let controlledList = document.getElementById(controlledId);
    if (controlledList) return controlledList
  }
  if (combobox.id) {
    let idBasedList = document.getElementById(`${combobox.id}-list`);
    if (idBasedList) return idBasedList
  }
  let activeDescendantId = combobox.getAttribute("aria-activedescendant");
  if (activeDescendantId) {
    let derivedListId = activeDescendantId.replace(/--option-\d+$/, "--list"),
      derivedList = document.getElementById(derivedListId);
    if (derivedList) return derivedList
  }
  let listboxes = Array.from(document.querySelectorAll('[data-testid="popper"] ul[role="listbox"], ul[role="listbox"]'))
      .filter(element => element instanceof HTMLElement),
    visibleListboxes = listboxes.filter(isElementVisible);
  if (0 === visibleListboxes.length) return null;
  if (1 === visibleListboxes.length || !phoneTarget) return visibleListboxes[0];
  let bestListbox = null, bestScore = -1;
  for (let listbox of visibleListboxes) {
    let optionMatch = findBestPhoneCodeOption(listbox, phoneTarget);
    optionMatch && optionMatch.score > bestScore && (bestScore = optionMatch.score, bestListbox = listbox)
  }
  return bestListbox
}
async function simulateMouseClick(element) {
  element.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true, cancelable: true })),
    await (0, _delay.delay)(20),
    element.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, cancelable: true })),
    await (0, _delay.delay)(20),
    element.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
    await (0, _delay.delay)(20),
    element.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
    await (0, _delay.delay)(20),
    element.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }))
}
function findBestPhoneCodeOption(listbox, phoneTarget) {
  let options = Array.from(listbox.querySelectorAll('li[role="option"]')),
    bestOption = null,
    bestScore = -1;
  for (let option of options) {
    let score = (0, _phoneCountryCode.getRipplingPhoneCodeOptionScore)(option.textContent || "", phoneTarget);
    if (500 === score) return { option: option, score: score };
    score > bestScore && (bestOption = option, bestScore = score)
  }
  return bestOption && bestScore >= 0 ? { option: bestOption, score: bestScore } : null
}
async function attemptPhoneCodeSelection(selectController, phoneCodeField, phoneTarget) {
  let isPhoneCodeSelected = () => isPhoneCodeMatch(readRipplingPhoneCodeDisplayText(), phoneTarget),
    searchInput = findSelectSearchInput(selectController);
  if (!searchInput) return false;
  searchInput.focus(),
    await (0, _delay.delay)(30),
    await simulateMouseClick(searchInput),
    await (0, _observer.waitForCondition)(
      () => "true" === searchInput.getAttribute("aria-expanded") || !!findPhoneCodeListbox(searchInput, phoneTarget),
      { timeout: 1200, interval: 50, observeTarget: document.body }
    ),
    searchInput instanceof HTMLInputElement
      && (await typeTextCharByChar(searchInput, phoneTarget.search),
        await (0, _delay.delay)(400));
  let listbox = await (0, _getTargetOrTimeoutDefault.default)(
    () => findPhoneCodeListbox(searchInput, phoneTarget),
    () => false,
    20
  );
  if (listbox) {
    await (0, _observer.waitForCondition)(
      () => listbox.querySelectorAll('li[role="option"]').length > 0,
      { timeout: 1e3, interval: 50, observeTarget: listbox }
    );
    let bestMatch = findBestPhoneCodeOption(listbox, phoneTarget);
    if (bestMatch
      && (bestMatch.option.scrollIntoView({ block: "center", behavior: "auto" }),
        await (0, _delay.delay)(100),
        await simulateMouseClick(bestMatch.option),
        await (0, _delay.delay)(150),
        await (0, _observer.waitForCondition)(
            isPhoneCodeSelected,
            { timeout: 800, interval: 50, observeTarget: phoneCodeField }
          )
          || (pressArrowDownKey(searchInput),
            await (0, _delay.delay)(100),
            pressEnterKey(searchInput),
            await (0, _delay.delay)(150),
            await (0, _observer.waitForCondition)(
              isPhoneCodeSelected,
              { timeout: 1e3, interval: 50, observeTarget: phoneCodeField }
            ))))
      return true
  }
  let activeDescendantId = searchInput.getAttribute("aria-activedescendant");
  if (activeDescendantId) {
    let activeOption = document.getElementById(activeDescendantId);
    if (activeOption
      && isPhoneCodeMatch(activeOption.textContent || "", phoneTarget)
      && (await simulateMouseClick(activeOption),
        await (0, _delay.delay)(150),
        await (0, _observer.waitForCondition)(
          isPhoneCodeSelected,
          { timeout: 800, interval: 50, observeTarget: phoneCodeField }
        )))
      return true
  }
  return "true" === searchInput.getAttribute("aria-expanded") && (document.body.click(), await (0, _delay.delay)(100)),
    isPhoneCodeSelected()
}
async function selectPhoneCountryCode(phoneCountry, options = {}) {
  try {
    let phoneTarget = (0, _phoneCountryCode.resolveRipplingPhoneCountryTarget)(phoneCountry, options);
    if (!phoneTarget) return false;
    let phoneCodeField = await (0, _getTargetOrTimeoutDefault.default)(
      () => document.querySelector('[data-testid="phone_number-code"]'),
      () => false,
      30
    );
    if (!phoneCodeField) return false;
    let selectController = await (0, _getTargetOrTimeoutDefault.default)(
      () => phoneCodeField.querySelector('[data-testid="select-controller"]'),
      () => false,
      20
    );
    if (!selectController) return false;
    let isPhoneCodeSelected = () => isPhoneCodeMatch(readRipplingPhoneCodeDisplayText(), phoneTarget);
    if (isPhoneCodeSelected()) return true;
    for (let attempt = 0; attempt < 3; attempt++)
      if (await attemptPhoneCodeSelection(selectController, phoneCodeField, phoneTarget)) return true
  } catch (error) {
    console.error("[selectPhoneCountryCode] Error:", error)
  }
  return false
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let hostname = window.location.hostname;
  if (hostname.includes("rippling-ats")) {
    let resumeField = document.getElementById("files.Resume");
    if (resumeField) {
      let hiddenFileInputs = Array.from(document.querySelectorAll('input.dz-hidden-input[type="file"]')),
        fileInput = null,
        dropzone = resumeField.querySelector(".dropzone");
      if (dropzone) {
        let resumeInputs = hiddenFileInputs.filter(input => "application/pdf, .doc, .docx, text/plain" === input.accept);
        resumeInputs.length >= 2 ? fileInput = resumeInputs[1] : 1 === resumeInputs.length && (fileInput = resumeInputs[0])
      }
      if (!fileInput && dropzone) {
        dropzone.click(), await (0, _delay.delay)(100);
        let refreshedInputs = Array.from(document.querySelectorAll('input.dz-hidden-input[type="file"]')),
          refreshedResumeInputs = refreshedInputs.filter(input => "application/pdf, .doc, .docx, text/plain" === input.accept);
        refreshedResumeInputs.length >= 2
          ? fileInput = refreshedResumeInputs[1]
          : 1 === refreshedResumeInputs.length && (fileInput = refreshedResumeInputs[0])
      }
      fileInput
        && (await (0, _dom.uploadFiles)(
          fileInput,
          await (0, _answer.fetchPdfAsBlob)(resumeInfo),
          updateFieldRequiredStatus,
          updateFilledProgress,
          "Resume/CV"
        ),
          await waitForRipplingResumeParsingComplete({ afterUpload: true }))
    }
  } else {
    let resumeLabel = document.querySelector('label[data-testid="resume"]');
    if (resumeLabel) {
      let resumeFileInput = resumeLabel.querySelector('input[type="file"]');
      resumeFileInput
        && (await (0, _dom.uploadFiles)(
          resumeFileInput,
          await (0, _answer.fetchPdfAsBlob)(resumeInfo),
          updateFieldRequiredStatus,
          updateFilledProgress,
          "Resume/CV"
        ),
          await waitForRipplingResumeParsingComplete({ force: "ats.rippling.com" === window.location.hostname, afterUpload: true }))
    }
  }
}
function normalizeLabelText(text) {
  return text?.replace(/\s+/g, " ").trim().toLowerCase() || ""
}
function isCoverLetterLabel(label) {
  let labelText = normalizeLabelText(label?.textContent);
  return labelText.includes("cover letter")
}
function findCoverLetterLabel() {
  return document.querySelector('label[data-testid="cover_letter"]')
    || document.getElementById("files.CoverLetter.file_label")
    || document.querySelector('label[id*="CoverLetter"]')
    || Array.from(document.querySelectorAll("label")).find(label => isCoverLetterLabel(label))
    || null
}
function findCoverLetterContainer(label) {
  let formGroup = label?.closest(".form-group, .ob.form-group, [class*='form-group']");
  return document.getElementById("files.CoverLetter")
    || formGroup?.querySelector('[id="files.CoverLetter"], [id*="CoverLetter"], .file-field-input')
    || null
}
function findCoverLetterFileInput(container) {
  return document.querySelector('label[data-testid="cover_letter"] input[type="file"]')
    || container?.querySelector('input[type="file"]')
    || document.querySelector('input[type="file"][name*="CoverLetter" i], input[type="file"][id*="CoverLetter" i], input[type="file"][name*="cover_letter" i], input[type="file"][id*="cover_letter" i]')
}
function getDropzoneHiddenInputs() {
  return Array.from(document.querySelectorAll('input.dz-hidden-input[type="file"]'))
}
function getRipplingCoverLetterUploadDom() {
  let label = findCoverLetterLabel(),
    container = findCoverLetterContainer(label),
    formGroup = label?.closest(".form-group, .ob.form-group, [class*='form-group']"),
    dropzone = container?.querySelector(".dropzone")
      || container?.querySelector(".filepicker")
      || formGroup?.querySelector(".dropzone")
      || formGroup?.querySelector(".filepicker"),
    fileInput = findCoverLetterFileInput(container),
    hiddenInputs = getDropzoneHiddenInputs(),
    hasSlot = !!(label || container || dropzone);
  return {
    label: label,
    container: container,
    dropzone: dropzone,
    input: fileInput || (hasSlot ? hiddenInputs[0] ?? null : null),
    hiddenInputs: hiddenInputs
  }
}
function hasRipplingCoverLetterSlot() {
  let uploadDom = getRipplingCoverLetterUploadDom();
  return !!(uploadDom.label || uploadDom.container || uploadDom.dropzone || uploadDom.input)
}
async function waitForRipplingCoverLetterSlot() {
  return await (0, _observer.waitForCondition)(
    () => hasRipplingCoverLetterSlot(),
    { timeout: 3e3, interval: 100, observeTarget: document.body }
  )
}
async function resolveCoverLetterFileInput() {
  let uploadDom = getRipplingCoverLetterUploadDom();
  if (uploadDom.input) return uploadDom.input;
  if (!uploadDom.dropzone) return null;
  let existingHiddenInputs = new Set(uploadDom.hiddenInputs);
  uploadDom.dropzone.click();
  let inputAppeared = await (0, _observer.waitForCondition)(
    () => {
      let currentDom = getRipplingCoverLetterUploadDom(),
        newHiddenInput = currentDom.hiddenInputs.find(input => !existingHiddenInputs.has(input));
      return !!(currentDom.input || newHiddenInput)
    },
    { timeout: 1500, interval: 50, observeTarget: document.body }
  );
  if (!inputAppeared) return null;
  let latestDom = getRipplingCoverLetterUploadDom(),
    newHiddenInput = latestDom.hiddenInputs.find(input => !existingHiddenInputs.has(input));
  return latestDom.input || newHiddenInput || latestDom.hiddenInputs[0] || null
}
async function uploadCoverLetter(coverLetterInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let fileInput = await resolveCoverLetterFileInput();
  fileInput
    && await (0, _dom.uploadFiles)(
      fileInput,
      await (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetterInfo),
      updateFieldRequiredStatus,
      updateFilledProgress,
      "Cover Letter"
    )
}
async function removeResume() {
  let resumeLabel = document.querySelector('label[data-testid="resume"]');
  if (resumeLabel) {
    let resumeChip = resumeLabel.querySelector('[data-testid="chip"]');
    if (resumeChip) {
      let removeButton = resumeChip.querySelector('div[role="button"][aria-labelledby*="prefix"]');
      if (removeButton) {
        removeButton.click(), await (0, _delay.delay)(200);
        return
      }
    }
  }
  let resumeFieldLabel = document.querySelector('label[id*="Resume"]');
  if (resumeFieldLabel) {
    let formGroup = resumeFieldLabel.closest(".form-group, .ob.form-group, [class*='form-group']");
    if (formGroup) {
      let removeLink = formGroup.querySelector("a.dz-remove[data-dz-remove]");
      if (removeLink) {
        removeLink.click(), await (0, _delay.delay)(200);
        return
      }
    }
  }
  let dropzoneRemoveLink = document.querySelector("a.dz-remove[data-dz-remove]");
  if (dropzoneRemoveLink) {
    let resumeContainer = dropzoneRemoveLink.closest('div[id*="Resume"], div[class*="file"], div[class*="dropzone"]');
    if (resumeContainer) {
      dropzoneRemoveLink.click(), await (0, _delay.delay)(200);
      return
    }
  }
  console.warn("[removeResume] Resume remove button not found in any structure")
}
async function fillInputTextField(input, value) {
  if (!input) return;
  let isDateInput = "date" === input.type
      || input.classList.contains("react-datepicker-ignore-onclickoutside")
      || null !== input.closest(".react-datepicker-wrapper"),
    inputName = input.name || "",
    inputId = input.id || "",
    placeholder = input.getAttribute("placeholder") || "",
    ariaLabel = input.getAttribute("aria-label") || "",
    hasDateHint = placeholder.toLowerCase().includes("date")
      || ariaLabel.toLowerCase().includes("date")
      || inputName.toLowerCase().includes("date")
      || inputId.toLowerCase().includes("date")
      || inputName.toLowerCase().includes("st_date")
      || inputName.toLowerCase().includes("end_date")
      || inputName.toLowerCase().includes("start_date")
      || inputId.toLowerCase().includes("st_date")
      || inputId.toLowerCase().includes("end_date")
      || inputId.toLowerCase().includes("start_date"),
    isStartEndDateField = false,
    labelElement = input.getAttribute("aria-labelledby") && document.getElementById(input.getAttribute("aria-labelledby") || "")
      || input.id && document.querySelector(`label[for="${input.id}"]`)
      || input.closest("label");
  if (labelElement) {
    let labelText = (labelElement.textContent || "").toLowerCase().trim();
    if (labelText.includes("start") || labelText.includes("end")) {
      let matchesDateFormat = value.match(/^\d{4}-\d{2}-\d{2}$/) || value.match(/^\d{4}-\d{2}$/) || value.match(/^\d{2}\/\d{2}\/\d{4}$/),
        isInsideDatepicker = null !== input.closest(".react-datepicker-wrapper");
      (matchesDateFormat || isInsideDatepicker) && (isStartEndDateField = true)
    }
  }
  let isDateFormatValue = value.match(/^\d{4}-\d{2}-\d{2}$/) || value.match(/^\d{4}-\d{2}$/) || value.match(/^\d{2}\/\d{2}\/\d{4}$/),
    isInDatepicker = null !== input.closest(".react-datepicker-wrapper"),
    isDateNamedField = (inputName.toLowerCase().includes("date")
        || inputId.toLowerCase().includes("date")
        || inputName.toLowerCase().includes("st_date")
        || inputName.toLowerCase().includes("end_date")
        || inputName.toLowerCase().includes("start_date"))
      && isDateFormatValue,
    shouldUseDatePicker = isDateInput || hasDateHint || isStartEndDateField || isDateNamedField || isInDatepicker && isDateFormatValue;
  if (shouldUseDatePicker || isInDatepicker && isDateFormatValue) {
    let dateFilled = await fillDatePickerField(input, value);
    if (dateFilled) return;
    return false
  }
  input.focus(), await (0, _delay.delay)(20);
  let previousValue = input.value;
  input.value = value;
  let inputPrototype = Object.getPrototypeOf(input),
    valueSetter = Object.getOwnPropertyDescriptor(inputPrototype, "value")?.set;
  valueSetter && valueSetter.call(input, value);
  let valueTracker = input?._valueTracker;
  valueTracker && valueTracker.setValue(previousValue);
  let inputEvent = new InputEvent("input", { bubbles: true, cancelable: true, data: value, inputType: "insertText" });
  input.dispatchEvent(inputEvent),
    await (0, _delay.delay)(20),
    input.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
    await (0, _delay.delay)(50);
  let retryTimer = null, retryCount = 0, maxRetries = 2;
  retryTimer = setInterval(
    () => {
      retryCount++,
        input.value !== value
          && (input.value = value,
            valueSetter && valueSetter.call(input, value),
            valueTracker && valueTracker.setValue(previousValue),
            input.dispatchEvent(inputEvent),
            input.dispatchEvent(new Event("change", { bubbles: true, cancelable: true }))),
        retryCount >= maxRetries && retryTimer && clearInterval(retryTimer)
    },
    50
  ),
    await (0, _delay.delay)(100),
    retryTimer && clearInterval(retryTimer)
}
async function fillSelectField(field, answer) {
  let label = field.label;
  if (Array.isArray(answer) && 1 !== answer.length) throw new _filler.FillError("(Select) Expected one answer");
  let answerValue = Array.isArray(answer) ? answer[0] : answer;
  if (!String(answerValue ?? "").trim()) throw new _filler.FillError("(Select) Answer is empty");
  if (!field.$input)
    throw new _filler.FillError(`(Select) Could not find select element for label: "${label}"`);
  if (field.$input instanceof HTMLSelectElement) {
    if (!field.$input.isConnected
      || field.$input.matches(":disabled")
      || field.$input.multiple
      || field.$input.closest('[aria-disabled="true"], [inert]'))
      throw new _filler.FillError("(Select) Control is unavailable");
    let availableOptions = Array.from(field.$input.options)
        .filter(option => !option.disabled && !option.closest("optgroup[disabled]")),
      optionTexts = availableOptions.map(option => option.text.trim() || option.value),
      matchedOption = (0, _choiceMatch.findExactChoice)(
        availableOptions,
        answerValue,
        option => option.text,
        option => option.value
      );
    if (matchedOption) {
      field.$input.focus(),
        await (0, _delay.delay)(50),
        field.$input.value = matchedOption.value;
      let selectPrototype = Object.getPrototypeOf(field.$input),
        valueSetter = Object.getOwnPropertyDescriptor(selectPrototype, "value")?.set;
      if (valueSetter && valueSetter.call(field.$input, matchedOption.value),
        field.$input.dispatchEvent(new Event("input", { bubbles: true })),
        await (0, _delay.delay)(50),
        field.$input.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(50),
        field.$input.dispatchEvent(new Event("blur", { bubbles: true })),
        await (0, _delay.delay)(200),
        !field.$input.isConnected
          || field.$input.matches(":disabled")
          || !matchedOption.isConnected
          || matchedOption.disabled
          || matchedOption.closest("optgroup[disabled]")
          || !matchedOption.selected
          || field.$input.value !== matchedOption.value
          || field.$input.closest('[aria-disabled="true"], [inert]')
          || !field.$input.checkValidity())
        throw new _filler.FillError("(Select) Selection did not commit");
      return
    }
    throw new _filler.FillError(`(Select) No option "${answerValue}" found for label: "${label}". Available options: ${optionTexts.join(", ")}`)
  }
  let selectContainer = field.$input,
    isReactSelect = selectContainer.classList.contains("Select");
  if (isReactSelect)
    try {
      let searchInput = selectContainer.querySelector('input[role="combobox"], .Select-input input, input');
      if (!searchInput)
        throw new _filler.FillError(`(Select) Could not find input in React Select for label: "${label}"`);
      searchInput.focus(),
        await (0, _delay.delay)(50),
        searchInput.value = "";
      let inputPrototype = Object.getPrototypeOf(searchInput),
        inputValueSetter = Object.getOwnPropertyDescriptor(inputPrototype, "value")?.set;
      inputValueSetter && inputValueSetter.call(searchInput, ""),
        searchInput.dispatchEvent(new InputEvent("input", { bubbles: true, cancelable: true, inputType: "deleteContentBackward" })),
        await (0, _delay.delay)(100),
        inputValueSetter ? inputValueSetter.call(searchInput, answerValue) : searchInput.value = answerValue,
        searchInput.dispatchEvent(new InputEvent(
          "input",
          { bubbles: true, cancelable: true, data: answerValue, inputType: "insertText" }
        )),
        await (0, _delay.delay)(50),
        searchInput.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(150);
      let menu = null;
      for (let attempt = 0; attempt < 10 && !(menu = document.querySelector(".Select-menu, .Select-menu-outer")); attempt++)
        await (0, _delay.delay)(50);
      if (!menu) throw new _filler.FillError(`(Select) Dropdown menu did not appear for label: "${label}"`);
      await (0, _delay.delay)(100);
      let menuOptions = Array.from(menu.querySelectorAll(".Select-option"));
      if (0 === menuOptions.length)
        throw new _filler.FillError(`(Select) No options found in dropdown for label: "${label}"`);
      let matchedOption = null;
      if (!(matchedOption = (0, _choiceMatch.findExactChoice)(menuOptions, answerValue, option => option.textContent) || null))
        throw new _filler.FillError(`(Select) No exact option found for "${answerValue}"`);
      matchedOption.scrollIntoView({ block: "nearest", behavior: "auto" }),
        await (0, _delay.delay)(50),
        matchedOption.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true, cancelable: true })),
        await (0, _delay.delay)(20),
        matchedOption.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, cancelable: true })),
        await (0, _delay.delay)(20),
        matchedOption.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
        await (0, _delay.delay)(20),
        matchedOption.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
        await (0, _delay.delay)(20),
        matchedOption.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })),
        await (0, _delay.delay)(150);
      let openMenu = document.querySelector(".Select-menu, .Select-menu-outer");
      openMenu && console.warn("[fillSelectField] Menu is still open after clicking option"),
        selectContainer.querySelector(".Select-value"),
        selectContainer.querySelector(".Select-placeholder");
      return
    } catch (error) {
      throw console.error("[fillSelectField] React Select error:", error),
        error
    }
  let combobox = selectContainer.querySelector('[role="combobox"]');
  if (!combobox) throw new _filler.FillError(`(Select) Could not find combobox for label: "${label}"`);
  try {
    let matchedOption;
    let comboboxInput = combobox;
    if (comboboxInput.focus(),
      await (0, _delay.delay)(50),
      "INPUT" === comboboxInput.tagName) {
      comboboxInput.value = "";
      let inputPrototype = Object.getPrototypeOf(comboboxInput),
        inputValueSetter = Object.getOwnPropertyDescriptor(inputPrototype, "value")?.set;
      inputValueSetter && inputValueSetter.call(comboboxInput, ""),
        comboboxInput.dispatchEvent(new InputEvent("input", { bubbles: true, cancelable: true, inputType: "deleteContentBackward" })),
        await (0, _delay.delay)(50),
        inputValueSetter ? inputValueSetter.call(comboboxInput, answerValue) : comboboxInput.value = answerValue,
        comboboxInput.dispatchEvent(new InputEvent(
          "input",
          { bubbles: true, cancelable: true, data: answerValue, inputType: "insertText" }
        )),
        await (0, _delay.delay)(50),
        comboboxInput.dispatchEvent(new Event("change", { bubbles: true })),
        await (0, _delay.delay)(100),
        comboboxInput.dispatchEvent(new KeyboardEvent("keydown", {
          key: "ArrowDown",
          code: "ArrowDown",
          keyCode: 40,
          bubbles: true,
          cancelable: true
        })),
        await (0, _delay.delay)(50)
    }
    let listbox = null;
    for (let attempt = 0; attempt < 10; attempt++) {
      let listboxId = combobox.getAttribute("aria-controls");
      if (listboxId && (listbox = document.getElementById(listboxId)),
        listbox || (listbox = document.querySelector('ul[role="listbox"]')),
        listbox)
        break;
      await (0, _delay.delay)(50)
    }
    if (!listbox) {
      combobox.click(), await (0, _delay.delay)(100);
      for (let attempt = 0; attempt < 5; attempt++) {
        let listboxId = combobox.getAttribute("aria-controls");
        if (listboxId && (listbox = document.getElementById(listboxId)),
          listbox || (listbox = document.querySelector('ul[role="listbox"]')),
          listbox)
          break;
        await (0, _delay.delay)(50)
      }
    }
    if (!listbox) {
      let selectController = selectContainer.querySelector('[data-testid="select-controller"]');
      if (selectController) {
        selectController.click(), await (0, _delay.delay)(100);
        for (let attempt = 0; attempt < 5; attempt++) {
          let listboxId = combobox.getAttribute("aria-controls");
          if (listboxId && (listbox = document.getElementById(listboxId)),
            listbox || (listbox = document.querySelector('ul[role="listbox"]')),
            listbox)
            break;
          await (0, _delay.delay)(50)
        }
      }
    }
    if (!listbox)
      throw console.error("[fillSelectField] Failed to open dropdown menu", {
        label: label,
        value: answerValue,
        comboboxId: combobox.id,
        ariaControls: combobox.getAttribute("aria-controls"),
        ariaExpanded: combobox.getAttribute("aria-expanded")
      }),
        new _filler.FillError(`(Select) Dropdown menu did not appear for label: "${label}"`);
    await (0, _delay.delay)(100);
    let listboxOptions = Array.from(listbox.querySelectorAll('li[role="option"]'));
    if (0 === listboxOptions.length)
      throw new _filler.FillError(`(Select) No options found in dropdown for label: "${label}"`);
    if (!(matchedOption = (0, _choiceMatch.findExactChoice)(listboxOptions, answerValue, option => option.textContent) || null))
      throw new _filler.FillError(`(Select) No exact option found for "${answerValue}"`);
    matchedOption.scrollIntoView({ block: "nearest", behavior: "auto" }),
      await (0, _delay.delay)(50),
      matchedOption.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true, cancelable: true })),
      await (0, _delay.delay)(20),
      matchedOption.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, cancelable: true })),
      await (0, _delay.delay)(20),
      matchedOption.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
      await (0, _delay.delay)(20),
      matchedOption.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
      await (0, _delay.delay)(20),
      matchedOption.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })),
      await (0, _delay.delay)(150);
    let isStillExpanded = "true" === combobox.getAttribute("aria-expanded");
    isStillExpanded && console.warn("[fillSelectField] Combobox is still expanded after clicking option"),
      combobox.value
  } catch (error) {
    console.error("[fillSelectField] Combobox select error:", error);
    try {
      document.body.click(), await (0, _delay.delay)(100)
    } catch (closeError) {}
    throw error
  }
}
function getChoiceInputLabel(input) {
  let label = input.labels?.[0] || input.closest("label");
  return label?.textContent?.trim() || input.nextElementSibling?.textContent?.trim() || ""
}
async function fillRadioGroupFiled(field, answers) {
  let label = field.label;
  if (!Array.isArray(answers) || 1 !== answers.length) throw new _filler.FillError("(Radio) Expected one answer");
  let answer = answers[0];
  if (!String(answer ?? "").trim()) throw new _filler.FillError("(Radio) Answer is empty");
  let radioContainer = null;
  if (field.$radioParent && (radioContainer = field.$radioParent),
    !radioContainer) {
    let containerXPath = `//*[contains(text(), ${(0, _xpath.escapeXPath)(label)})]/parent::div/parent::div | //*[contains(text(), ${(0, _xpath.escapeXPath)(label)})]/parent::div/parent::li`;
    radioContainer = (0, _xpath.getFirstOrderedNodeSafe)(containerXPath)
  }
  if (!radioContainer) throw new _filler.FillError(`(Radio) Could not find container for label: "${label}"`);
  let matchedRadio = (0, _choiceMatch.findExactChoice)(
    (0, _xpath.getOrderedNodesSafe)(".//input[@type='radio']", radioContainer),
    answer,
    getChoiceInputLabel,
    radio => radio.value
  );
  if (matchedRadio) {
    if (!matchedRadio.isConnected
      || matchedRadio.matches(":disabled")
      || "true" === matchedRadio.getAttribute("aria-disabled"))
      throw new _filler.FillError("(Radio) Option is unavailable");
    if (matchedRadio.checked || (matchedRadio.click(), await (0, _delay.delay)(500)),
      !matchedRadio.isConnected || matchedRadio.matches(":disabled") || !matchedRadio.checked)
      throw new _filler.FillError("(Radio) Selection did not commit");
    return
  }
  let roleRadioXPath = `
    .//*[@role='radio'][
      @aria-label=${(0, _xpath.escapeXPath)(answer)} or
      @data-value=${(0, _xpath.escapeXPath)(answer)} or
      normalize-space()=${(0, _xpath.escapeXPath)(answer)} or
      .//*[normalize-space()=${(0, _xpath.escapeXPath)(answer)}]
    ]
  `,
    roleRadio = (0, _xpath.getFirstOrderedNodeSafe)(roleRadioXPath, radioContainer);
  if (roleRadio) {
    if (!roleRadio.isConnected || "true" === roleRadio.getAttribute("aria-disabled"))
      throw new _filler.FillError("(Radio) Option is unavailable");
    if ("true" !== roleRadio.getAttribute("aria-checked") && (roleRadio.click(), await (0, _delay.delay)(500)),
      !roleRadio.isConnected
        || "true" === roleRadio.getAttribute("aria-disabled")
        || "true" !== roleRadio.getAttribute("aria-checked"))
      throw new _filler.FillError("(Radio) Selection did not commit");
    return
  }
  throw new _filler.FillError(`(Radio) No option "${answer}" found for label: "${label}"`)
}
async function fillCheckboxField(field, answers) {
  if (!Array.isArray(answers) || 0 === answers.length || answers.some(answer => !String(answer ?? "").trim()))
    throw new _filler.FillError("(Checkbox) Answer is empty");
  let checkboxes = field.$checkboxs;
  if (!checkboxes?.length) {
    let container = field.$radioParent
      || (0, _xpath.getFirstOrderedNodeSafe)(`//*[contains(text(), ${(0, _xpath.escapeXPath)(field.label)})]/parent::div/parent::div | //*[contains(text(), ${(0, _xpath.escapeXPath)(field.label)})]/parent::div/parent::li`);
    if (!container) throw new _filler.FillError("(Checkbox) Container is unavailable");
    checkboxes = (0, _xpath.getOrderedNodesSafe)(".//input[@type='checkbox']", container)
  }
  let selections = [...new Set(answers)].map(answer => {
    let checkboxInput = (0, _choiceMatch.findExactChoice)(
        checkboxes,
        answer,
        checkbox => {
          let roleCheckbox = checkbox.closest('[role="checkbox"]');
          return roleCheckbox?.getAttribute("data-value")
            || roleCheckbox?.querySelector('[id*="label-"]')?.textContent
            || getChoiceInputLabel(checkbox)
        },
        checkbox => checkbox.value
      ),
      wrapper = checkboxInput?.closest('[role="checkbox"]');
    if (!checkboxInput
      || !checkboxInput.isConnected
      || checkboxInput.matches(":disabled")
      || checkboxInput.closest('[aria-disabled="true"], [inert]'))
      throw new _filler.FillError("(Checkbox) Option is unavailable or ambiguous");
    return { input: checkboxInput, wrapper: wrapper }
  });
  for (let{ input: input, wrapper: wrapper }of selections)
    if (input.checked
      || ((wrapper || input).click(),
        await (0, _delay.delay)(200),
        !input.checked
          && wrapper
          && input.isConnected
          && !input.matches(":disabled")
          && (input.click(), await (0, _delay.delay)(200))),
      !input.isConnected
        || input.matches(":disabled")
        || input.closest('[aria-disabled="true"], [inert]')
        || !input.checked
        || !input.checkValidity())
      throw new _filler.FillError("(Checkbox) Selection did not commit")
}
async function fillResolvedLocationInput(field, answer) {
  let fieldInput = field.$input,
    locationText = String(answer ?? "").trim();
  if (!locationText) throw new _filler.FillError("(Search) Location value is empty");
  if (!(fieldInput instanceof HTMLInputElement)) return fillInputTextField(fieldInput, locationText);
  let locationContainer = fieldInput.closest('[data-testid="location"]') ?? fieldInput.closest('[data-testid="field"]'),
    getLiveInput = () => {
      if (locationContainer?.isConnected === false) return null;
      let currentInput = locationContainer?.querySelector('input[data-qa="location-input"]')
        ?? locationContainer?.querySelector('input:not([type="hidden"])')
        ?? fieldInput;
      return currentInput instanceof HTMLInputElement && currentInput.isConnected ? currentInput : null
    },
    clearLiveInput = () => {
      let liveInput = getLiveInput();
      liveInput && clearLocationInput(liveInput)
    },
    locationInput = getLiveInput();
  if (!locationInput) throw new _filler.FillError("(Search) Location input is unavailable");
  let hadPlaceIdInput = !!findPlaceIdInput(locationInput),
    isLocationCommitted = () => {
      let liveInput = getLiveInput();
      if (!liveInput) return false;
      let placeIdInput = findPlaceIdInput(liveInput);
      return normalizeOptionText(liveInput.value) === normalizeOptionText(locationText)
        && (placeIdInput ? !!placeIdInput.value.trim() : !hadPlaceIdInput)
        && !getControlledListbox(liveInput)
    };
  try {
    locationInput.focus({ preventScroll: true })
  } catch {
    locationInput.focus()
  }
  await (0, _delay.delay)(30),
    await simulateMouseClick(locationInput),
    await typeTextCharByChar(locationInput, locationText),
    await (0, _delay.delay)(300);
  let matchedOption = null,
    findMatchedOption = () => {
      let liveInput = getLiveInput(),
        listbox = liveInput ? getControlledListbox(liveInput) : null,
        options = listbox ? Array.from(listbox.querySelectorAll('li[role="option"]')) : [];
      return !!(matchedOption = findExactRipplingLocationOption(locationText, options))
    };
  if (findMatchedOption()
    || await (0, _observer.waitForCondition)(findMatchedOption, {
      timeout: LOCATION_OPTION_TIMEOUT_MS,
      interval: 80,
      observeTarget: document.body
    }),
    !matchedOption)
    throw clearLiveInput(),
      new _filler.FillError(`(Search) Could not find exact Location option for "${locationText}"`);
  for (let eventType of (matchedOption.scrollIntoView({ block: "nearest", behavior: "auto" }),
    await (0, _delay.delay)(50),
    ["mouseenter", "mouseover", "mousedown", "mouseup", "click"])) {
    if (!findMatchedOption()) {
      let liveInput = getLiveInput();
      if (liveInput && !getControlledListbox(liveInput)) break;
      throw clearLiveInput(),
        new _filler.FillError(`(Search) Exact Location option is no longer available for "${locationText}"`)
    }
    matchedOption.dispatchEvent(new MouseEvent(eventType, { bubbles: true, cancelable: true })),
      "click" !== eventType && await (0, _delay.delay)(20)
  }
  await (0, _delay.delay)(200);
  let committed = await (0, _observer.waitForCondition)(
    isLocationCommitted,
    { timeout: 1200, interval: 50, observeTarget: document.body }
  );
  if (!committed) throw clearLiveInput(),
    new _filler.FillError(`(Search) Location option did not commit for "${locationText}"`)
}

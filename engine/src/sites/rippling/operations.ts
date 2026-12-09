import { parseRipplingCalendarDate } from "./date-value";
import { findExactChoice } from "../../fill/methods/choice-match";
import { fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { uploadFiles } from "../../fill/methods/dom";
import { waitForCondition } from "../../fill/methods/observer";
import { FillError } from "../../fill/shared/filler";
import { escapeXPath, getFirstOrderedNodeSafe, getOrderedNodesSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
import getTargetOrTimeout from "../../utils/get-target-or-timeout";
import { getRipplingPhoneCodeOptionScore, resolveRipplingPhoneCountryTarget } from "./phone-country-code";
import { RESUME_PARSING_SUCCESS_PATTERN, LOCATION_OPTION_TIMEOUT_MS, FIELD_STABLE_DURATION_MS, FIELD_SETTLE_TIMEOUT_MS, PARSER_REWRITE_TIMEOUT_MS, RESUME_PARSING_IN_PROGRESS_PATTERNS, MAX_RETRIES } from "../../constants/sites/rippling";
import { MONTH_NAMES } from "../../constants/sites/shared";
function getPageText() {
  return [document.body?.innerText, document.body?.textContent].filter(Boolean).join(" ").replace(/\s+/g, " ");
}
export function hasRipplingResumeParsingSucceeded() {
  return RESUME_PARSING_SUCCESS_PATTERN.test(getPageText());
}
function isResumeParsingInProgress() {
  const pageText = getPageText();
  return RESUME_PARSING_IN_PROGRESS_PATTERNS.some(pattern => pattern.test(pageText));
}
function isRipplingAtsResumeForm() {
  return window.location.hostname === "ats.rippling.com" && !!document.querySelector('label[data-testid="resume"]');
}
function isFillableTextControl(control) {
  const tagName = control.tagName.toLowerCase();
  if (tagName === "textarea" || tagName === "select") return true;
  if (tagName !== "input") return false;
  const inputType = (control.getAttribute("type") || "text").toLowerCase();
  return ["text", "email", "tel", "search", "url", "number", "date"].includes(inputType);
}
function hasFillableControls() {
  return Array.from(document.querySelectorAll("input, textarea, select")).some(isFillableTextControl);
}
function getFieldValuesSignature() {
  return Array.from(document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select")).filter(isFillableTextControl).map(control => [control.tagName, control.id, control.getAttribute("name") || "", control.value || ""].join(":")).join("\n");
}
async function waitForFieldsToSettle(options: Record<string, any> = {}) {
  let lastSignature = options.initialSignature ?? getFieldValuesSignature();
  let lastChangeAt = Date.now();
  let canSettle = !options.requireChange;
  return waitForCondition(() => {
    const currentSignature = getFieldValuesSignature();
    return currentSignature !== lastSignature ? (lastSignature = currentSignature, lastChangeAt = Date.now(), canSettle = true, false) : canSettle && Date.now() - lastChangeAt >= FIELD_STABLE_DURATION_MS;
  }, {
    timeout: options.timeout ?? FIELD_SETTLE_TIMEOUT_MS,
    interval: 100,
    observeTarget: document.body
  });
}
export async function waitForRipplingResumeParsingComplete(options: Record<string, any> = {}) {
  const initialSignature = getFieldValuesSignature();
  if (hasRipplingResumeParsingSucceeded() && !options.afterUpload) {
    await waitForFieldsToSettle();
    return true;
  }
  const pageBody = document.body;
  const parsingDetected = await waitForCondition(() => isResumeParsingInProgress() || hasRipplingResumeParsingSucceeded(), {
    timeout: 1500,
    interval: 100,
    observeTarget: pageBody
  });
  if (!parsingDetected && !options.force && !isRipplingAtsResumeForm()) return true;
  let lastSignature = initialSignature;
  let lastChangeAt = Date.now();
  let hasFieldsChanged = false;
  const parsingCompleted = await waitForCondition(() => {
    if (hasRipplingResumeParsingSucceeded()) return true;
    const currentSignature = getFieldValuesSignature();
    return currentSignature !== lastSignature ? (lastSignature = currentSignature, lastChangeAt = Date.now(), hasFieldsChanged = true, false) : hasFieldsChanged && Date.now() - lastChangeAt >= FIELD_STABLE_DURATION_MS;
  }, {
    timeout: 30000,
    interval: 250,
    observeTarget: pageBody
  });
  if (!parsingCompleted) console.warn("[uploadResume] Timed out waiting for Rippling resume parsing to finish");
  const shouldRequireRewrite = !!options.afterUpload && !hasFieldsChanged && hasFillableControls();
  const fieldsSettled = await waitForFieldsToSettle({
    initialSignature: lastSignature,
    requireChange: shouldRequireRewrite,
    timeout: shouldRequireRewrite ? PARSER_REWRITE_TIMEOUT_MS : undefined
  });
  if (!fieldsSettled && shouldRequireRewrite) console.warn("[uploadResume] Timed out waiting for Rippling parser field rewrite");
  return parsingCompleted;
}
async function fillDatePickerField(input, dateValue) {
  try {
    const datepickerWrapper = input.closest(".react-datepicker-wrapper");
    if (datepickerWrapper) {
      let wrapperDateText = dateValue;
      const wrapperDate = parseRipplingCalendarDate(dateValue);
      if (!wrapperDate) return false;
      if (wrapperDate && !isNaN(wrapperDate.getTime())) {
        const pickerMonth = String(wrapperDate.getMonth() + 1).padStart(2, "0");
        const pickerDay = String(wrapperDate.getDate()).padStart(2, "0");
        const pickerYear = wrapperDate.getFullYear();
        wrapperDateText = `${pickerMonth}/${pickerDay}/${pickerYear}`;
      }
      if (input.value === wrapperDateText) {
        input.blur();
        document.body.click();
        await delay(100);
        return true;
      }
      const openPopper = document.querySelector(".react-datepicker-popper, .react-datepicker__portal");
      if (openPopper) {
        input.blur();
        const escapeEvent = new KeyboardEvent("keydown", {
          key: "Escape",
          code: "Escape",
          keyCode: 27,
          bubbles: true,
          cancelable: true
        });
        input.dispatchEvent(escapeEvent);
        await delay(200);
      }
      input.focus();
      await delay(50);
      const previousValue = input.value;
      input.value = "";
      await delay(50);
      input.value = wrapperDateText;
      const inputPrototype = Object.getPrototypeOf(input);
      const valueSetter = Object.getOwnPropertyDescriptor(inputPrototype, "value")?.set;
      if (valueSetter) valueSetter.call(input, wrapperDateText);
      const valueTracker = input?._valueTracker;
      if (valueTracker) valueTracker.setValue(previousValue);
      const inputEvent = new InputEvent("input", {
        bubbles: true,
        cancelable: true,
        data: wrapperDateText,
        inputType: "insertText"
      });
      input.dispatchEvent(inputEvent);
      await delay(50);
      input.dispatchEvent(new Event("change", {
        bubbles: true,
        cancelable: true
      }));
      await delay(100);
      input.dispatchEvent(new Event("blur", {
        bubbles: true,
        cancelable: true
      }));
      await delay(100);
      if (input.value === wrapperDateText || input.value.includes(wrapperDateText.split("/")[0])) {
        input.blur();
        document.body.click();
        await delay(100);
        return true;
      }
    }
    let formattedDate = dateValue;
    const parsedDate = parseRipplingCalendarDate(dateValue);
    if (!parsedDate) return false;
    if (parsedDate && !isNaN(parsedDate.getTime())) {
      const monthPart = String(parsedDate.getMonth() + 1).padStart(2, "0");
      const dayPart = String(parsedDate.getDate()).padStart(2, "0");
      const yearPart = parsedDate.getFullYear();
      formattedDate = `${monthPart}/${dayPart}/${yearPart}`;
    }
    try {
      input.focus();
      await delay(50);
      const previousValue = input.value;
      input.value = formattedDate;
      const inputPrototype = Object.getPrototypeOf(input);
      const valueSetter = Object.getOwnPropertyDescriptor(inputPrototype, "value")?.set;
      if (valueSetter) valueSetter.call(input, formattedDate);
      const valueTracker = input?._valueTracker;
      if (valueTracker) valueTracker.setValue(previousValue);
      const inputEvent = new InputEvent("input", {
        bubbles: true,
        cancelable: true,
        data: formattedDate,
        inputType: "insertText"
      });
      input.dispatchEvent(inputEvent);
      await delay(50);
      input.dispatchEvent(new Event("change", {
        bubbles: true,
        cancelable: true
      }));
      await delay(100);
      input.dispatchEvent(new Event("blur", {
        bubbles: true,
        cancelable: true
      }));
      await delay(100);
      if (input.value === formattedDate || input.value.includes(formattedDate.split("/")[0])) {
        input.blur();
        document.body.click();
        await delay(100);
        return true;
      }
    } catch {}
    const targetYear = parsedDate.getFullYear();
    const targetMonth = parsedDate.getMonth() + 1;
    const targetDay = parsedDate.getDate();
    input.focus();
    input.click();
    await delay(500);
    let datepickerPopper = null;
    for (let attempt = 0; attempt < 3 && !(datepickerPopper = document.querySelector(".react-datepicker-popper, .react-datepicker__portal")); attempt++) await delay(200);
    if (!datepickerPopper) return false;
    const yearReadView = datepickerPopper.querySelector(".react-datepicker__year-read-view--selected-year");
    if (yearReadView && yearReadView.textContent?.trim() !== targetYear.toString()) {
      yearReadView.click();
      await delay(200);
      const yearDropdown = datepickerPopper.querySelector(".react-datepicker__year-dropdown");
      if (yearDropdown) {
        const yearOption = Array.from(yearDropdown.querySelectorAll(".react-datepicker__year-option")).find(option => option.textContent?.trim() === targetYear.toString());
        if (yearOption) {
          yearOption.click();
          await delay(200);
        }
      }
    }
    const monthReadView = datepickerPopper.querySelector(".react-datepicker__month-read-view--selected-month");
    if (monthReadView) {
      const currentMonthName = monthReadView.textContent?.trim() || "";
      const targetMonthName = MONTH_NAMES[targetMonth - 1];
      if (currentMonthName !== targetMonthName) {
        monthReadView.click();
        await delay(200);
        const monthDropdown = datepickerPopper.querySelector(".react-datepicker__month-dropdown");
        if (monthDropdown) {
          const monthOption = Array.from(monthDropdown.querySelectorAll(".react-datepicker__month-option")).find(option => option.textContent?.trim() === targetMonthName);
          if (monthOption) {
            monthOption.click();
            await delay(200);
          }
        }
      }
    }
    const dayClassName = `react-datepicker__day--${String(targetDay).padStart(3, "0")}`;
    const dayElement = datepickerPopper.querySelector(`.${dayClassName}:not(.react-datepicker__day--outside-month)`);
    if (dayElement) {
      const dayAriaLabel = dayElement.getAttribute("aria-label") || "";
      const expectedDateText = `${targetMonth}/${targetDay}/${targetYear}`;
      if (dayAriaLabel.includes(expectedDateText) || !dayAriaLabel) {
        dayElement.click();
        await delay(200);
        input.blur();
        document.body.click();
        await delay(100);
        return true;
      }
    }
    const dayElements = datepickerPopper.querySelectorAll(".react-datepicker__day:not(.react-datepicker__day--outside-month)");
    for (const dayCell of dayElements) {
      const ariaLabel = dayCell.getAttribute("aria-label") || "";
      if (ariaLabel.includes(`${targetMonth}/${targetDay}/${targetYear}`) || ariaLabel.includes(`${targetDay}th, ${targetYear}`)) {
        dayCell.click();
        await delay(200);
        input.blur();
        document.body.click();
        await delay(100);
        return true;
      }
    }
    return false;
  } catch (error) {
    console.error("[fillDatePickerField] Error:", error);
    return false;
  }
}
export async function addEducationSection(targetCount) {
  if (targetCount <= 0) return;
  const headings = Array.from(document.querySelectorAll("h3"));
  const educationHeading = headings.find(heading => heading.textContent?.trim() === "Education");
  if (!educationHeading) return;
  const addMoreButton = Array.from(document.querySelectorAll("button")).find(button => {
    const buttonText = button.textContent?.trim() || "";
    const ariaLabel = button.getAttribute("aria-label") || "";
    return buttonText.includes("Add More Education History") || ariaLabel.includes("Add More Education History");
  });
  if (!addMoreButton) return;
  const institutionFields = Array.from(document.querySelectorAll('input[id*="institution"], input[name*="institution"], label[for*="institution"]')).filter(element => {
    const institutionInput = element.tagName === "LABEL" ? document.getElementById(element.getAttribute("for") || "") : element;
    if (!institutionInput) return false;
    const headingPosition = educationHeading.compareDocumentPosition(institutionInput);
    const isAfterHeading = (headingPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
    const buttonPosition = institutionInput.compareDocumentPosition(addMoreButton);
    const isBeforeButton = (buttonPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
    return isAfterHeading && isBeforeButton;
  });
  const responseFields = Array.from(document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select")).filter(field => {
    const headingPosition = educationHeading.compareDocumentPosition(field);
    const isAfterHeading = (headingPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
    const buttonPosition = field.compareDocumentPosition(addMoreButton);
    const isBeforeButton = (buttonPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
    if (!isAfterHeading || !isBeforeButton) return false;
    const fieldId = field.id || "";
    const fieldName = field.name || "";
    return /\.response\.\d+\./.test(fieldId + fieldName);
  });
  const responseIndexes = new Set();
  responseFields.forEach(field => {
    const fieldId = field.id || "";
    const fieldName = field.name || "";
    const indexMatch = (fieldId + fieldName).match(/\.response\.(\d+)\./);
    if (indexMatch) responseIndexes.add(parseInt(indexMatch[1], 10));
  });
  let existingCount = 0;
  if (responseIndexes.size > 0) existingCount = Math.max(...Array.from(responseIndexes)) + 1;else if (institutionFields.length > 0) existingCount = institutionFields.length;else {
    const sectionFields = Array.from(document.querySelectorAll("input, textarea, select")).filter(field => {
      const headingPosition = educationHeading.compareDocumentPosition(field);
      const isAfterHeading = (headingPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
      const buttonPosition = field.compareDocumentPosition(addMoreButton);
      const isBeforeButton = (buttonPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
      return isAfterHeading && isBeforeButton;
    });
    existingCount = sectionFields.length > 0 ? 1 : 0;
  }
  const missingCount = targetCount - existingCount;
  if (!(missingCount <= 0)) for (let i = 0; i < missingCount; i++) {
    addMoreButton.click();
    await delay(300);
  }
}
export async function addEmploymentSection(targetCount) {
  if (targetCount <= 0) return;
  const headings = Array.from(document.querySelectorAll("h3"));
  const employmentHeading = headings.find(heading => heading.textContent?.trim() === "Employment History");
  if (!employmentHeading) return;
  const addPositionButton = Array.from(document.querySelectorAll("button")).find(button => {
    const buttonText = button.textContent?.trim() || "";
    return buttonText.includes("Add Another Position");
  });
  if (!addPositionButton) return;
  const companyFields = Array.from(document.querySelectorAll('input[id*="company"], input[name*="company"], label[for*="company"]')).filter(element => {
    const companyInput = element.tagName === "LABEL" ? document.getElementById(element.getAttribute("for") || "") : element;
    if (!companyInput) return false;
    const headingPosition = employmentHeading.compareDocumentPosition(companyInput);
    const isAfterHeading = (headingPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
    const buttonPosition = companyInput.compareDocumentPosition(addPositionButton);
    const isBeforeButton = (buttonPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
    return isAfterHeading && isBeforeButton;
  });
  const responseFields = Array.from(document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select")).filter(field => {
    const headingPosition = employmentHeading.compareDocumentPosition(field);
    const isAfterHeading = (headingPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
    const buttonPosition = field.compareDocumentPosition(addPositionButton);
    const isBeforeButton = (buttonPosition & Node.DOCUMENT_POSITION_FOLLOWING) != 0;
    if (!isAfterHeading || !isBeforeButton) return false;
    const fieldId = field.id || "";
    const fieldName = field.name || "";
    return /\.response\.\d+\./.test(fieldId + fieldName);
  });
  const responseIndexes = new Set();
  responseFields.forEach(field => {
    const fieldId = field.id || "";
    const fieldName = field.name || "";
    const indexMatch = (fieldId + fieldName).match(/\.response\.(\d+)\./);
    if (indexMatch) responseIndexes.add(parseInt(indexMatch[1], 10));
  });
  const existingCount = Math.max(companyFields.length, responseIndexes.size);
  const missingCount = targetCount - existingCount;
  if (!(missingCount <= 0)) for (let i = 0; i < missingCount; i++) {
    addPositionButton.click();
    await delay(300);
  }
}
export async function preFillForm() {
  await delay(500);
}
async function typeTextCharByChar(input, text) {
  const nativeValueSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
  for (let i = 0; i < text.length; i++) {
    const partialText = text.slice(0, i + 1);
    if (nativeValueSetter) nativeValueSetter.call(input, partialText);else input.value = partialText;
    input.dispatchEvent(new InputEvent("input", {
      bubbles: true,
      cancelable: true,
      data: text[i],
      inputType: "insertText"
    }));
    await delay(40);
  }
}
function setNativeInputValue(input, value) {
  const previousValue = input.value;
  input.value = value;
  const inputPrototype = Object.getPrototypeOf(input);
  const valueSetter = Object.getOwnPropertyDescriptor(inputPrototype, "value")?.set;
  if (valueSetter) valueSetter.call(input, value);
  const valueTracker = input._valueTracker;
  if (valueTracker) valueTracker.setValue(previousValue);
}
function normalizeOptionText(text) {
  return String(text ?? "").normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
}
export function findExactRipplingLocationOption(locationValue, options) {
  const normalizedValue = normalizeOptionText(locationValue);
  return normalizedValue && options.find(option => normalizeOptionText(option.textContent || "") === normalizedValue) || null;
}
function getControlledListbox(input) {
  const listboxId = input.getAttribute("aria-controls");
  return listboxId ? document.getElementById(listboxId) : null;
}
function clearLocationInput(input) {
  setNativeInputValue(input, "");
  input.dispatchEvent(new InputEvent("input", {
    bubbles: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  input.blur();
}
function findPlaceIdInput(input) {
  const fieldContainer = input.closest('[data-testid="field"]');
  return fieldContainer?.querySelector('input[data-input="externalPlaceId"]') ?? fieldContainer?.parentElement?.querySelector('input[data-input="externalPlaceId"]') ?? input.closest('[data-testid="location"]')?.querySelector('input[data-input="externalPlaceId"]') ?? null;
}
function getSelectDisplayText(selectController, phoneCodeField) {
  const searchInput = findSelectSearchInput(selectController);
  const searchValue = searchInput instanceof HTMLInputElement ? searchInput.value : "";
  return [selectController.textContent, phoneCodeField.textContent, searchValue].filter(Boolean).join(" ");
}
export function readRipplingPhoneCodeDisplayText() {
  const phoneCodeField = document.querySelector('[data-testid="phone_number-code"]');
  const selectController = phoneCodeField?.querySelector('[data-testid="select-controller"]');
  return phoneCodeField && selectController ? getSelectDisplayText(selectController, phoneCodeField) : "";
}
function isPhoneCodeMatch(displayText, phoneTarget) {
  return getRipplingPhoneCodeOptionScore(displayText, phoneTarget) >= 400;
}
function pressEnterKey(element) {
  element.dispatchEvent(new KeyboardEvent("keydown", {
    key: "Enter",
    code: "Enter",
    keyCode: 13,
    which: 13,
    bubbles: true,
    cancelable: true
  }));
  element.dispatchEvent(new KeyboardEvent("keyup", {
    key: "Enter",
    code: "Enter",
    keyCode: 13,
    which: 13,
    bubbles: true,
    cancelable: true
  }));
}
function pressArrowDownKey(element) {
  element.dispatchEvent(new KeyboardEvent("keydown", {
    key: "ArrowDown",
    code: "ArrowDown",
    keyCode: 40,
    which: 40,
    bubbles: true,
    cancelable: true
  }));
  element.dispatchEvent(new KeyboardEvent("keyup", {
    key: "ArrowDown",
    code: "ArrowDown",
    keyCode: 40,
    which: 40,
    bubbles: true,
    cancelable: true
  }));
}
function findSelectSearchInput(container) {
  return container.querySelector('input[data-testid="input-select-search-input"], input[role="combobox"], [role="combobox"]');
}
function isElementVisible(element) {
  const computedStyle = window.getComputedStyle(element);
  return computedStyle.display !== "none" && computedStyle.visibility !== "hidden" && element.getClientRects().length > 0;
}
function findPhoneCodeListbox(combobox, phoneTarget) {
  const controlledId = combobox.getAttribute("aria-controls");
  if (controlledId) {
    const controlledList = document.getElementById(controlledId);
    if (controlledList) return controlledList;
  }
  if (combobox.id) {
    const idBasedList = document.getElementById(`${combobox.id}-list`);
    if (idBasedList) return idBasedList;
  }
  const activeDescendantId = combobox.getAttribute("aria-activedescendant");
  if (activeDescendantId) {
    const derivedListId = activeDescendantId.replace(/--option-\d+$/, "--list");
    const derivedList = document.getElementById(derivedListId);
    if (derivedList) return derivedList;
  }
  const listboxes = Array.from(document.querySelectorAll('[data-testid="popper"] ul[role="listbox"], ul[role="listbox"]')).filter(element => element instanceof HTMLElement);
  const visibleListboxes = listboxes.filter(isElementVisible);
  if (visibleListboxes.length === 0) return null;
  if (visibleListboxes.length === 1 || !phoneTarget) return visibleListboxes[0];
  let bestListbox = null;
  let bestScore = -1;
  for (const listbox of visibleListboxes) {
    const optionMatch = findBestPhoneCodeOption(listbox, phoneTarget);
    if (optionMatch && optionMatch.score > bestScore) {
      bestScore = optionMatch.score;
      bestListbox = listbox;
    }
  }
  return bestListbox;
}
async function simulateMouseClick(element) {
  element.dispatchEvent(new MouseEvent("mouseenter", {
    bubbles: true,
    cancelable: true
  }));
  await delay(20);
  element.dispatchEvent(new MouseEvent("mouseover", {
    bubbles: true,
    cancelable: true
  }));
  await delay(20);
  element.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true
  }));
  await delay(20);
  element.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true
  }));
  await delay(20);
  element.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true
  }));
}
function findBestPhoneCodeOption(listbox, phoneTarget) {
  const options = Array.from(listbox.querySelectorAll('li[role="option"]'));
  let bestOption = null;
  let bestScore = -1;
  for (const option of options) {
    const score = getRipplingPhoneCodeOptionScore(option.textContent || "", phoneTarget);
    if (score === 500) return {
      option,
      score
    };
    if (score > bestScore) {
      bestOption = option;
      bestScore = score;
    }
  }
  return bestOption && bestScore >= 0 ? {
    option: bestOption,
    score: bestScore
  } : null;
}
async function attemptPhoneCodeSelection(selectController, phoneCodeField, phoneTarget) {
  const isPhoneCodeSelected = () => isPhoneCodeMatch(readRipplingPhoneCodeDisplayText(), phoneTarget);
  const searchInput = findSelectSearchInput(selectController);
  if (!searchInput) return false;
  searchInput.focus();
  await delay(30);
  await simulateMouseClick(searchInput);
  await waitForCondition(() => searchInput.getAttribute("aria-expanded") === "true" || !!findPhoneCodeListbox(searchInput, phoneTarget), {
    timeout: 1200,
    interval: 50,
    observeTarget: document.body
  });
  if (searchInput instanceof HTMLInputElement) {
    await typeTextCharByChar(searchInput, phoneTarget.search);
    await delay(400);
  }
  const listbox = await getTargetOrTimeout(() => findPhoneCodeListbox(searchInput, phoneTarget), () => false, 20);
  if (listbox) {
    await waitForCondition(() => listbox.querySelectorAll('li[role="option"]').length > 0, {
      timeout: 1000,
      interval: 50,
      observeTarget: listbox
    });
    const bestMatch = findBestPhoneCodeOption(listbox, phoneTarget);
    if (bestMatch && (bestMatch.option.scrollIntoView({
      block: "center",
      behavior: "auto"
    }), await delay(100), await simulateMouseClick(bestMatch.option), await delay(150), (await waitForCondition(isPhoneCodeSelected, {
      timeout: 800,
      interval: 50,
      observeTarget: phoneCodeField
    })) || (pressArrowDownKey(searchInput), await delay(100), pressEnterKey(searchInput), await delay(150), await waitForCondition(isPhoneCodeSelected, {
      timeout: 1000,
      interval: 50,
      observeTarget: phoneCodeField
    })))) return true;
  }
  const activeDescendantId = searchInput.getAttribute("aria-activedescendant");
  if (activeDescendantId) {
    const activeOption = document.getElementById(activeDescendantId);
    if (activeOption && isPhoneCodeMatch(activeOption.textContent || "", phoneTarget) && (await simulateMouseClick(activeOption), await delay(150), await waitForCondition(isPhoneCodeSelected, {
      timeout: 800,
      interval: 50,
      observeTarget: phoneCodeField
    }))) return true;
  }
  if (searchInput.getAttribute("aria-expanded") === "true") {
    document.body.click();
    await delay(100);
  }
  return isPhoneCodeSelected();
}
export async function selectPhoneCountryCode(phoneCountry, options = {}) {
  try {
    const phoneTarget = resolveRipplingPhoneCountryTarget(phoneCountry, options);
    if (!phoneTarget) return false;
    const phoneCodeField = await getTargetOrTimeout(() => document.querySelector('[data-testid="phone_number-code"]'), () => false, 30);
    if (!phoneCodeField) return false;
    const selectController = await getTargetOrTimeout(() => phoneCodeField.querySelector('[data-testid="select-controller"]'), () => false, 20);
    if (!selectController) return false;
    const isPhoneCodeSelected = () => isPhoneCodeMatch(readRipplingPhoneCodeDisplayText(), phoneTarget);
    if (isPhoneCodeSelected()) return true;
    for (let attempt = 0; attempt < 3; attempt++) if (await attemptPhoneCodeSelection(selectController, phoneCodeField, phoneTarget)) return true;
  } catch (error) {
    console.error("[selectPhoneCountryCode] Error:", error);
  }
  return false;
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const hostname = window.location.hostname;
  if (hostname.includes("rippling-ats")) {
    const resumeField = document.getElementById("files.Resume");
    if (resumeField) {
      const hiddenFileInputs = Array.from(document.querySelectorAll<HTMLInputElement>('input.dz-hidden-input[type="file"]'));
      let fileInput = null;
      const dropzone = resumeField.querySelector<HTMLElement>(".dropzone");
      if (dropzone) {
        const resumeInputs = hiddenFileInputs.filter(input => input.accept === "application/pdf, .doc, .docx, text/plain");
        if (resumeInputs.length >= 2) fileInput = resumeInputs[1];else if (resumeInputs.length === 1) fileInput = resumeInputs[0];
      }
      if (!fileInput && dropzone) {
        dropzone.click();
        await delay(100);
        const refreshedInputs = Array.from(document.querySelectorAll<HTMLInputElement>('input.dz-hidden-input[type="file"]'));
        const refreshedResumeInputs = refreshedInputs.filter(input => input.accept === "application/pdf, .doc, .docx, text/plain");
        if (refreshedResumeInputs.length >= 2) fileInput = refreshedResumeInputs[1];else if (refreshedResumeInputs.length === 1) fileInput = refreshedResumeInputs[0];
      }
      if (fileInput) {
        await uploadFiles(fileInput, await fetchPdfAsBlob(resumeInfo), updateFieldRequiredStatus, updateFilledProgress, "Resume/CV");
        await waitForRipplingResumeParsingComplete({
          afterUpload: true
        });
      }
    }
  } else {
    const resumeLabel = document.querySelector('label[data-testid="resume"]');
    if (resumeLabel) {
      const resumeFileInput = resumeLabel.querySelector('input[type="file"]');
      if (resumeFileInput) {
        await uploadFiles(resumeFileInput, await fetchPdfAsBlob(resumeInfo), updateFieldRequiredStatus, updateFilledProgress, "Resume/CV");
        await waitForRipplingResumeParsingComplete({
          force: window.location.hostname === "ats.rippling.com",
          afterUpload: true
        });
      }
    }
  }
}
function normalizeLabelText(text) {
  return text?.replace(/\s+/g, " ").trim().toLowerCase() || "";
}
function isCoverLetterLabel(label) {
  const labelText = normalizeLabelText(label?.textContent);
  return labelText.includes("cover letter");
}
function findCoverLetterLabel() {
  return document.querySelector('label[data-testid="cover_letter"]') || document.getElementById("files.CoverLetter.file_label") || document.querySelector('label[id*="CoverLetter"]') || Array.from(document.querySelectorAll("label")).find(label => isCoverLetterLabel(label)) || null;
}
function findCoverLetterContainer(label) {
  const formGroup = label?.closest(".form-group, .ob.form-group, [class*='form-group']");
  return document.getElementById("files.CoverLetter") || formGroup?.querySelector('[id="files.CoverLetter"], [id*="CoverLetter"], .file-field-input') || null;
}
function findCoverLetterFileInput(container) {
  return document.querySelector('label[data-testid="cover_letter"] input[type="file"]') || container?.querySelector('input[type="file"]') || document.querySelector('input[type="file"][name*="CoverLetter" i], input[type="file"][id*="CoverLetter" i], input[type="file"][name*="cover_letter" i], input[type="file"][id*="cover_letter" i]');
}
function getDropzoneHiddenInputs() {
  return Array.from(document.querySelectorAll('input.dz-hidden-input[type="file"]'));
}
export function getRipplingCoverLetterUploadDom() {
  const label = findCoverLetterLabel();
  const container = findCoverLetterContainer(label);
  const formGroup = label?.closest(".form-group, .ob.form-group, [class*='form-group']");
  const dropzone = container?.querySelector(".dropzone") || container?.querySelector(".filepicker") || formGroup?.querySelector(".dropzone") || formGroup?.querySelector(".filepicker");
  const fileInput = findCoverLetterFileInput(container);
  const hiddenInputs = getDropzoneHiddenInputs();
  const hasSlot = !!(label || container || dropzone);
  return {
    label,
    container,
    dropzone,
    input: fileInput || (hasSlot ? hiddenInputs[0] ?? null : null),
    hiddenInputs
  };
}
export function hasRipplingCoverLetterSlot() {
  const uploadDom = getRipplingCoverLetterUploadDom();
  return !!(uploadDom.label || uploadDom.container || uploadDom.dropzone || uploadDom.input);
}
export async function waitForRipplingCoverLetterSlot() {
  return await waitForCondition(() => hasRipplingCoverLetterSlot(), {
    timeout: 3000,
    interval: 100,
    observeTarget: document.body
  });
}
async function resolveCoverLetterFileInput() {
  const uploadDom = getRipplingCoverLetterUploadDom();
  if (uploadDom.input) return uploadDom.input;
  if (!uploadDom.dropzone) return null;
  const existingHiddenInputs = new Set(uploadDom.hiddenInputs);
  uploadDom.dropzone.click();
  const inputAppeared = await waitForCondition(() => {
    const currentDom = getRipplingCoverLetterUploadDom();
    const newHiddenInput = currentDom.hiddenInputs.find(input => !existingHiddenInputs.has(input));
    return !!(currentDom.input || newHiddenInput);
  }, {
    timeout: 1500,
    interval: 50,
    observeTarget: document.body
  });
  if (!inputAppeared) return null;
  const latestDom = getRipplingCoverLetterUploadDom();
  const newHiddenInput = latestDom.hiddenInputs.find(input => !existingHiddenInputs.has(input));
  return latestDom.input || newHiddenInput || latestDom.hiddenInputs[0] || null;
}
export async function uploadCoverLetter(coverLetterInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const fileInput = await resolveCoverLetterFileInput();
  if (fileInput) await uploadFiles(fileInput, await fetchCoverLetterPdfAsBlob(coverLetterInfo), updateFieldRequiredStatus, updateFilledProgress, "Cover Letter");
}
export async function removeResume() {
  const resumeLabel = document.querySelector('label[data-testid="resume"]');
  if (resumeLabel) {
    const resumeChip = resumeLabel.querySelector('[data-testid="chip"]');
    if (resumeChip) {
      const removeButton = resumeChip.querySelector<HTMLElement>('div[role="button"][aria-labelledby*="prefix"]');
      if (removeButton) {
        removeButton.click();
        await delay(200);
        return;
      }
    }
  }
  const resumeFieldLabel = document.querySelector('label[id*="Resume"]');
  if (resumeFieldLabel) {
    const formGroup = resumeFieldLabel.closest(".form-group, .ob.form-group, [class*='form-group']");
    if (formGroup) {
      const removeLink = formGroup.querySelector<HTMLAnchorElement>("a.dz-remove[data-dz-remove]");
      if (removeLink) {
        removeLink.click();
        await delay(200);
        return;
      }
    }
  }
  const dropzoneRemoveLink = document.querySelector<HTMLAnchorElement>("a.dz-remove[data-dz-remove]");
  if (dropzoneRemoveLink) {
    const resumeContainer = dropzoneRemoveLink.closest('div[id*="Resume"], div[class*="file"], div[class*="dropzone"]');
    if (resumeContainer) {
      dropzoneRemoveLink.click();
      await delay(200);
      return;
    }
  }
  console.warn("[removeResume] Resume remove button not found in any structure");
}
export async function fillInputTextField(input, value) {
  if (!input) return;
  const isDateInput = input.type === "date" || input.classList.contains("react-datepicker-ignore-onclickoutside") || input.closest(".react-datepicker-wrapper") !== null;
  const inputName = input.name || "";
  const inputId = input.id || "";
  const placeholder = input.getAttribute("placeholder") || "";
  const ariaLabel = input.getAttribute("aria-label") || "";
  const hasDateHint = placeholder.toLowerCase().includes("date") || ariaLabel.toLowerCase().includes("date") || inputName.toLowerCase().includes("date") || inputId.toLowerCase().includes("date") || inputName.toLowerCase().includes("st_date") || inputName.toLowerCase().includes("end_date") || inputName.toLowerCase().includes("start_date") || inputId.toLowerCase().includes("st_date") || inputId.toLowerCase().includes("end_date") || inputId.toLowerCase().includes("start_date");
  let isStartEndDateField = false;
  const labelElement = input.getAttribute("aria-labelledby") && document.getElementById(input.getAttribute("aria-labelledby") || "") || input.id && document.querySelector(`label[for="${input.id}"]`) || input.closest("label");
  if (labelElement) {
    const labelText = (labelElement.textContent || "").toLowerCase().trim();
    if (labelText.includes("start") || labelText.includes("end")) {
      const matchesDateFormat = value.match(/^\d{4}-\d{2}-\d{2}$/) || value.match(/^\d{4}-\d{2}$/) || value.match(/^\d{2}\/\d{2}\/\d{4}$/);
      const isInsideDatepicker = input.closest(".react-datepicker-wrapper") !== null;
      if (matchesDateFormat || isInsideDatepicker) isStartEndDateField = true;
    }
  }
  const isDateFormatValue = value.match(/^\d{4}-\d{2}-\d{2}$/) || value.match(/^\d{4}-\d{2}$/) || value.match(/^\d{2}\/\d{2}\/\d{4}$/);
  const isInDatepicker = input.closest(".react-datepicker-wrapper") !== null;
  const isDateNamedField = (inputName.toLowerCase().includes("date") || inputId.toLowerCase().includes("date") || inputName.toLowerCase().includes("st_date") || inputName.toLowerCase().includes("end_date") || inputName.toLowerCase().includes("start_date")) && isDateFormatValue;
  const shouldUseDatePicker = isDateInput || hasDateHint || isStartEndDateField || isDateNamedField || isInDatepicker && isDateFormatValue;
  if (shouldUseDatePicker || isInDatepicker && isDateFormatValue) {
    const dateFilled = await fillDatePickerField(input, value);
    if (dateFilled) return;
    return false;
  }
  input.focus();
  await delay(20);
  const previousValue = input.value;
  input.value = value;
  const inputPrototype = Object.getPrototypeOf(input);
  const valueSetter = Object.getOwnPropertyDescriptor(inputPrototype, "value")?.set;
  if (valueSetter) valueSetter.call(input, value);
  const valueTracker = input?._valueTracker;
  if (valueTracker) valueTracker.setValue(previousValue);
  const inputEvent = new InputEvent("input", {
    bubbles: true,
    cancelable: true,
    data: value,
    inputType: "insertText"
  });
  input.dispatchEvent(inputEvent);
  await delay(20);
  input.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  }));
  await delay(50);
  let retryTimer = null;
  let retryCount = 0;
  retryTimer = setInterval(() => {
    retryCount++;
    if (input.value !== value) {
      input.value = value;
      if (valueSetter) valueSetter.call(input, value);
      if (valueTracker) valueTracker.setValue(previousValue);
      input.dispatchEvent(inputEvent);
      input.dispatchEvent(new Event("change", {
        bubbles: true,
        cancelable: true
      }));
    }
    if (retryCount >= MAX_RETRIES && retryTimer) clearInterval(retryTimer);
  }, 50);
  await delay(100);
  if (retryTimer) clearInterval(retryTimer);
}
export async function fillSelectField(field, answer) {
  const label = field.label;
  if (Array.isArray(answer) && answer.length !== 1) throw new FillError("(Select) Expected one answer");
  const answerValue = Array.isArray(answer) ? answer[0] : answer;
  if (!String(answerValue ?? "").trim()) throw new FillError("(Select) Answer is empty");
  if (!field.$input) throw new FillError(`(Select) Could not find select element for label: "${label}"`);
  if (field.$input instanceof HTMLSelectElement) {
    if (!field.$input.isConnected || field.$input.matches(":disabled") || field.$input.multiple || field.$input.closest('[aria-disabled="true"], [inert]')) throw new FillError("(Select) Control is unavailable");
    const availableOptions = Array.from(field.$input.options).filter(option => !option.disabled && !option.closest("optgroup[disabled]"));
    const optionTexts = availableOptions.map(option => option.text.trim() || option.value);
    const matchedOption = findExactChoice(availableOptions, answerValue, option => option.text, option => option.value);
    if (matchedOption) {
      field.$input.focus();
      await delay(50);
      field.$input.value = matchedOption.value;
      const selectPrototype = Object.getPrototypeOf(field.$input);
      const valueSetter = Object.getOwnPropertyDescriptor(selectPrototype, "value")?.set;
      if (valueSetter) valueSetter.call(field.$input, matchedOption.value);
      field.$input.dispatchEvent(new Event("input", {
        bubbles: true
      }));
      await delay(50);
      field.$input.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      await delay(50);
      field.$input.dispatchEvent(new Event("blur", {
        bubbles: true
      }));
      await delay(200);
      if (!field.$input.isConnected || field.$input.matches(":disabled") || !matchedOption.isConnected || matchedOption.disabled || matchedOption.closest("optgroup[disabled]") || !matchedOption.selected || field.$input.value !== matchedOption.value || field.$input.closest('[aria-disabled="true"], [inert]') || !field.$input.checkValidity()) throw new FillError("(Select) Selection did not commit");
      return;
    }
    throw new FillError(`(Select) No option "${answerValue}" found for label: "${label}". Available options: ${optionTexts.join(", ")}`);
  }
  const selectContainer = field.$input;
  const isReactSelect = selectContainer.classList.contains("Select");
  if (isReactSelect) try {
    const searchInput = selectContainer.querySelector('input[role="combobox"], .Select-input input, input');
    if (!searchInput) throw new FillError(`(Select) Could not find input in React Select for label: "${label}"`);
    searchInput.focus();
    await delay(50);
    searchInput.value = "";
    const inputPrototype = Object.getPrototypeOf(searchInput);
    const inputValueSetter = Object.getOwnPropertyDescriptor(inputPrototype, "value")?.set;
    if (inputValueSetter) inputValueSetter.call(searchInput, "");
    searchInput.dispatchEvent(new InputEvent("input", {
      bubbles: true,
      cancelable: true,
      inputType: "deleteContentBackward"
    }));
    await delay(100);
    if (inputValueSetter) inputValueSetter.call(searchInput, answerValue);else searchInput.value = answerValue;
    searchInput.dispatchEvent(new InputEvent("input", {
      bubbles: true,
      cancelable: true,
      data: answerValue,
      inputType: "insertText"
    }));
    await delay(50);
    searchInput.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(150);
    let menu = null;
    for (let attempt = 0; attempt < 10 && !(menu = document.querySelector(".Select-menu, .Select-menu-outer")); attempt++) await delay(50);
    if (!menu) throw new FillError(`(Select) Dropdown menu did not appear for label: "${label}"`);
    await delay(100);
    const menuOptions = Array.from(menu.querySelectorAll(".Select-option"));
    if (menuOptions.length === 0) throw new FillError(`(Select) No options found in dropdown for label: "${label}"`);
    let matchedOption = null;
    if (!(matchedOption = findExactChoice(menuOptions, answerValue, option => option.textContent) || null)) throw new FillError(`(Select) No exact option found for "${answerValue}"`);
    matchedOption.scrollIntoView({
      block: "nearest",
      behavior: "auto"
    });
    await delay(50);
    matchedOption.dispatchEvent(new MouseEvent("mouseenter", {
      bubbles: true,
      cancelable: true
    }));
    await delay(20);
    matchedOption.dispatchEvent(new MouseEvent("mouseover", {
      bubbles: true,
      cancelable: true
    }));
    await delay(20);
    matchedOption.dispatchEvent(new MouseEvent("mousedown", {
      bubbles: true,
      cancelable: true
    }));
    await delay(20);
    matchedOption.dispatchEvent(new MouseEvent("mouseup", {
      bubbles: true,
      cancelable: true
    }));
    await delay(20);
    matchedOption.dispatchEvent(new MouseEvent("click", {
      bubbles: true,
      cancelable: true
    }));
    await delay(150);
    const openMenu = document.querySelector(".Select-menu, .Select-menu-outer");
    if (openMenu) console.warn("[fillSelectField] Menu is still open after clicking option");
    selectContainer.querySelector(".Select-value");
    selectContainer.querySelector(".Select-placeholder");
    return;
  } catch (error) {
    console.error("[fillSelectField] React Select error:", error);
    throw error;
  }
  const combobox = selectContainer.querySelector('[role="combobox"]');
  if (!combobox) throw new FillError(`(Select) Could not find combobox for label: "${label}"`);
  try {
    let matchedOption;
    const comboboxInput = combobox;
    comboboxInput.focus();
    await delay(50);
    if (comboboxInput.tagName === "INPUT") {
      comboboxInput.value = "";
      const inputPrototype = Object.getPrototypeOf(comboboxInput);
      const inputValueSetter = Object.getOwnPropertyDescriptor(inputPrototype, "value")?.set;
      if (inputValueSetter) inputValueSetter.call(comboboxInput, "");
      comboboxInput.dispatchEvent(new InputEvent("input", {
        bubbles: true,
        cancelable: true,
        inputType: "deleteContentBackward"
      }));
      await delay(50);
      if (inputValueSetter) inputValueSetter.call(comboboxInput, answerValue);else comboboxInput.value = answerValue;
      comboboxInput.dispatchEvent(new InputEvent("input", {
        bubbles: true,
        cancelable: true,
        data: answerValue,
        inputType: "insertText"
      }));
      await delay(50);
      comboboxInput.dispatchEvent(new Event("change", {
        bubbles: true
      }));
      await delay(100);
      comboboxInput.dispatchEvent(new KeyboardEvent("keydown", {
        key: "ArrowDown",
        code: "ArrowDown",
        keyCode: 40,
        bubbles: true,
        cancelable: true
      }));
      await delay(50);
    }
    let listbox = null;
    for (let attempt = 0; attempt < 10; attempt++) {
      const listboxId = combobox.getAttribute("aria-controls");
      if (listboxId) listbox = document.getElementById(listboxId);
      if (!listbox) listbox = document.querySelector('ul[role="listbox"]');
      if (listbox) break;
      await delay(50);
    }
    if (!listbox) {
      combobox.click();
      await delay(100);
      for (let attempt = 0; attempt < 5; attempt++) {
        const listboxId = combobox.getAttribute("aria-controls");
        if (listboxId) listbox = document.getElementById(listboxId);
        if (!listbox) listbox = document.querySelector('ul[role="listbox"]');
        if (listbox) break;
        await delay(50);
      }
    }
    if (!listbox) {
      const selectController = selectContainer.querySelector('[data-testid="select-controller"]');
      if (selectController) {
        selectController.click();
        await delay(100);
        for (let attempt = 0; attempt < 5; attempt++) {
          const listboxId = combobox.getAttribute("aria-controls");
          if (listboxId) listbox = document.getElementById(listboxId);
          if (!listbox) listbox = document.querySelector('ul[role="listbox"]');
          if (listbox) break;
          await delay(50);
        }
      }
    }
    if (!listbox) {
      console.error("[fillSelectField] Failed to open dropdown menu", {
        label,
        value: answerValue,
        comboboxId: combobox.id,
        ariaControls: combobox.getAttribute("aria-controls"),
        ariaExpanded: combobox.getAttribute("aria-expanded")
      });
      throw new FillError(`(Select) Dropdown menu did not appear for label: "${label}"`);
    }
    await delay(100);
    const listboxOptions = Array.from(listbox.querySelectorAll('li[role="option"]'));
    if (listboxOptions.length === 0) throw new FillError(`(Select) No options found in dropdown for label: "${label}"`);
    if (!(matchedOption = findExactChoice(listboxOptions, answerValue, option => option.textContent) || null)) throw new FillError(`(Select) No exact option found for "${answerValue}"`);
    matchedOption.scrollIntoView({
      block: "nearest",
      behavior: "auto"
    });
    await delay(50);
    matchedOption.dispatchEvent(new MouseEvent("mouseenter", {
      bubbles: true,
      cancelable: true
    }));
    await delay(20);
    matchedOption.dispatchEvent(new MouseEvent("mouseover", {
      bubbles: true,
      cancelable: true
    }));
    await delay(20);
    matchedOption.dispatchEvent(new MouseEvent("mousedown", {
      bubbles: true,
      cancelable: true
    }));
    await delay(20);
    matchedOption.dispatchEvent(new MouseEvent("mouseup", {
      bubbles: true,
      cancelable: true
    }));
    await delay(20);
    matchedOption.dispatchEvent(new MouseEvent("click", {
      bubbles: true,
      cancelable: true
    }));
    await delay(150);
    const isStillExpanded = combobox.getAttribute("aria-expanded") === "true";
    if (isStillExpanded) console.warn("[fillSelectField] Combobox is still expanded after clicking option");
    combobox.value;
  } catch (error) {
    console.error("[fillSelectField] Combobox select error:", error);
    try {
      document.body.click();
      await delay(100);
    } catch (closeError) {}
    throw error;
  }
}
function getChoiceInputLabel(input) {
  const label = input.labels?.[0] || input.closest("label");
  return label?.textContent?.trim() || input.nextElementSibling?.textContent?.trim() || "";
}
export async function fillRadioGroupFiled(field, answers) {
  const label = field.label;
  if (!Array.isArray(answers) || answers.length !== 1) throw new FillError("(Radio) Expected one answer");
  const answer = answers[0];
  if (!String(answer ?? "").trim()) throw new FillError("(Radio) Answer is empty");
  let radioContainer = null;
  if (field.$radioParent) radioContainer = field.$radioParent;
  if (!radioContainer) {
    const containerXPath = `//*[contains(text(), ${escapeXPath(label)})]/parent::div/parent::div | //*[contains(text(), ${escapeXPath(label)})]/parent::div/parent::li`;
    radioContainer = getFirstOrderedNodeSafe(containerXPath);
  }
  if (!radioContainer) throw new FillError(`(Radio) Could not find container for label: "${label}"`);
  const matchedRadio = findExactChoice(getOrderedNodesSafe(".//input[@type='radio']", radioContainer), answer, getChoiceInputLabel, radio => radio.value);
  if (matchedRadio) {
    if (!matchedRadio.isConnected || matchedRadio.matches(":disabled") || matchedRadio.getAttribute("aria-disabled") === "true") throw new FillError("(Radio) Option is unavailable");
    if (!matchedRadio.checked) {
      matchedRadio.click();
      await delay(500);
    }
    if (!matchedRadio.isConnected || matchedRadio.matches(":disabled") || !matchedRadio.checked) throw new FillError("(Radio) Selection did not commit");
    return;
  }
  const roleRadioXPath = `
    .//*[@role='radio'][
      @aria-label=${escapeXPath(answer)} or
      @data-value=${escapeXPath(answer)} or
      normalize-space()=${escapeXPath(answer)} or
      .//*[normalize-space()=${escapeXPath(answer)}]
    ]
  `;
  const roleRadio = getFirstOrderedNodeSafe(roleRadioXPath, radioContainer) as HTMLInputElement;
  if (roleRadio) {
    if (!roleRadio.isConnected || roleRadio.getAttribute("aria-disabled") === "true") throw new FillError("(Radio) Option is unavailable");
    if (roleRadio.getAttribute("aria-checked") !== "true") {
      roleRadio.click();
      await delay(500);
    }
    if (!roleRadio.isConnected || roleRadio.getAttribute("aria-disabled") === "true" || roleRadio.getAttribute("aria-checked") !== "true") throw new FillError("(Radio) Selection did not commit");
    return;
  }
  throw new FillError(`(Radio) No option "${answer}" found for label: "${label}"`);
}
export async function fillCheckboxField(field, answers) {
  if (!Array.isArray(answers) || answers.length === 0 || answers.some(answer => !String(answer ?? "").trim())) throw new FillError("(Checkbox) Answer is empty");
  let checkboxes = field.$checkboxs;
  if (!checkboxes?.length) {
    const container = field.$radioParent || getFirstOrderedNodeSafe(`//*[contains(text(), ${escapeXPath(field.label)})]/parent::div/parent::div | //*[contains(text(), ${escapeXPath(field.label)})]/parent::div/parent::li`);
    if (!container) throw new FillError("(Checkbox) Container is unavailable");
    checkboxes = getOrderedNodesSafe(".//input[@type='checkbox']", container);
  }
  const selections = [...new Set(answers)].map(answer => {
    const checkboxInput = findExactChoice(checkboxes, answer, checkbox => {
      const roleCheckbox = checkbox.closest('[role="checkbox"]');
      return roleCheckbox?.getAttribute("data-value") || roleCheckbox?.querySelector('[id*="label-"]')?.textContent || getChoiceInputLabel(checkbox);
    }, checkbox => checkbox.value);
    const wrapper = checkboxInput?.closest('[role="checkbox"]');
    if (!checkboxInput || !checkboxInput.isConnected || checkboxInput.matches(":disabled") || checkboxInput.closest('[aria-disabled="true"], [inert]')) throw new FillError("(Checkbox) Option is unavailable or ambiguous");
    return {
      input: checkboxInput,
      wrapper
    };
  });
  for (const {
    input,
    wrapper
  } of selections) {
    if (!input.checked) {
      (wrapper || input).click();
      await delay(200);
      if (!input.checked && wrapper && input.isConnected && !input.matches(":disabled")) {
        input.click();
        await delay(200);
      }
    }
    if (!input.isConnected || input.matches(":disabled") || input.closest('[aria-disabled="true"], [inert]') || !input.checked || !input.checkValidity()) throw new FillError("(Checkbox) Selection did not commit");
  }
}
export async function fillResolvedLocationInput(field, answer) {
  const fieldInput = field.$input;
  const locationText = String(answer ?? "").trim();
  if (!locationText) throw new FillError("(Search) Location value is empty");
  if (!(fieldInput instanceof HTMLInputElement)) return fillInputTextField(fieldInput, locationText);
  const locationContainer = fieldInput.closest('[data-testid="location"]') ?? fieldInput.closest('[data-testid="field"]');
  const getLiveInput = () => {
    if (locationContainer?.isConnected === false) return null;
    const currentInput = locationContainer?.querySelector('input[data-qa="location-input"]') ?? locationContainer?.querySelector('input:not([type="hidden"])') ?? fieldInput;
    return currentInput instanceof HTMLInputElement && currentInput.isConnected ? currentInput : null;
  };
  const clearLiveInput = () => {
    const liveInput = getLiveInput();
    if (liveInput) clearLocationInput(liveInput);
  };
  const locationInput = getLiveInput();
  if (!locationInput) throw new FillError("(Search) Location input is unavailable");
  const hadPlaceIdInput = !!findPlaceIdInput(locationInput);
  const isLocationCommitted = () => {
    const liveInput = getLiveInput();
    if (!liveInput) return false;
    const placeIdInput = findPlaceIdInput(liveInput);
    return normalizeOptionText(liveInput.value) === normalizeOptionText(locationText) && (placeIdInput ? !!placeIdInput.value.trim() : !hadPlaceIdInput) && !getControlledListbox(liveInput);
  };
  try {
    locationInput.focus({
      preventScroll: true
    });
  } catch {
    locationInput.focus();
  }
  await delay(30);
  await simulateMouseClick(locationInput);
  await typeTextCharByChar(locationInput, locationText);
  await delay(300);
  let matchedOption = null;
  const findMatchedOption = () => {
    const liveInput = getLiveInput();
    const listbox = liveInput ? getControlledListbox(liveInput) : null;
    const options = listbox ? Array.from(listbox.querySelectorAll('li[role="option"]')) : [];
    return !!(matchedOption = findExactRipplingLocationOption(locationText, options));
  };
  if (!findMatchedOption()) await waitForCondition(findMatchedOption, {
    timeout: LOCATION_OPTION_TIMEOUT_MS,
    interval: 80,
    observeTarget: document.body
  });
  if (!matchedOption) {
    clearLiveInput();
    throw new FillError(`(Search) Could not find exact Location option for "${locationText}"`);
  }
  for (const eventType of (matchedOption.scrollIntoView({
    block: "nearest",
    behavior: "auto"
  }), await delay(50), ["mouseenter", "mouseover", "mousedown", "mouseup", "click"])) {
    if (!findMatchedOption()) {
      const liveInput = getLiveInput();
      if (liveInput && !getControlledListbox(liveInput)) break;
      clearLiveInput();
      throw new FillError(`(Search) Exact Location option is no longer available for "${locationText}"`);
    }
    matchedOption.dispatchEvent(new MouseEvent(eventType, {
      bubbles: true,
      cancelable: true
    }));
    if (eventType !== "click") await delay(20);
  }
  await delay(200);
  const committed = await waitForCondition(isLocationCommitted, {
    timeout: 1200,
    interval: 50,
    observeTarget: document.body
  });
  if (!committed) {
    clearLiveInput();
    throw new FillError(`(Search) Location option did not commit for "${locationText}"`);
  }
}

var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm),
  parcelHelpers.export(exports, "ensurePrivacyPolicyChecked", () => ensurePrivacyPolicyChecked),
  parcelHelpers.export(exports, "clickAddExperienceSection", () => clickAddExperienceSection),
  parcelHelpers.export(exports, "clickAddAllFormSections", () => clickAddAllFormSections),
  parcelHelpers.export(exports, "countEducationSections", () => countEducationSections),
  parcelHelpers.export(exports, "countEmploymentSections", () => countEmploymentSections),
  parcelHelpers.export(exports, "addEducationSection", () => addEducationSection),
  parcelHelpers.export(exports, "addEmploymentSection", () => addEmploymentSection),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(
    exports,
    "shouldScrollElementIntoView",
    () => shouldScrollElementIntoView
  ),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioGroupFiled", () => fillRadioGroupFiled),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "removeResume", () => removeResume);
var _choiceMatch = require("~contents/methods/choice-match"),
  _input = require("~contents/crawler/utils/input"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _observer = require("~contents/methods/observer"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _rules = require("./rules");
let EDUCATION_SECTION_KEYWORDS = ["education"],
  WORK_EXPERIENCE_KEYWORD_GROUPS = [["work", "experience"]];
async function preFillForm() {
  await clickAddAllFormSections(), await (0, _delay.delay)(200)
}
async function ensurePrivacyPolicyChecked() {
  await (0, _observer.waitForCondition)(
    () => (0, _rules.getPrivacyPolicyCheckboxes)().length > 0 || null,
    { timeout: 1500, interval: 100, observeTarget: document.body }
  );
  let privacyCheckboxes = (0, _rules.getPrivacyPolicyCheckboxes)();
  if (0 !== privacyCheckboxes.length)
    for (let checkbox of privacyCheckboxes) {
      if (checkbox.checked) continue;
      let checkboxWrapper = checkbox.closest(".atsx-checkbox-wrapper") || checkbox.closest(".atsx-checkbox") || checkbox.closest("label");
      if (checkboxWrapper ? simulatePointerClick(checkboxWrapper) : checkbox.click(),
        await (0, _delay.delay)(50),
        !checkbox.checked) {
        let prototype = Object.getPrototypeOf(checkbox),
          checkedSetter = Object.getOwnPropertyDescriptor(prototype, "checked")?.set;
        checkedSetter ? checkedSetter.call(checkbox, true) : checkbox.checked = true,
          checkbox.dispatchEvent(new Event("input", { bubbles: true })),
          checkbox.dispatchEvent(new Event("change", { bubbles: true }))
      }
    }
}
async function clickAddExperienceSection() {
  let addButtons = getAddSectionButtons(),
    workExperienceButton = addButtons.find(button => getSectionTitle(button).includes("work experience"));
  workExperienceButton && await clickAddButtonAndWait(workExperienceButton)
}
async function clickAddAllFormSections() {
  let addButtons = getAddSectionButtons();
  if (0 !== addButtons.length) for (let addButton of addButtons)
    shouldAutoAddSection(addButton) && await clickAddButtonAndWait(addButton)
}
function getAddSectionButtons() {
  return Array.from(document.querySelectorAll('[class*="apply-form-array-card-add"]'))
    .filter(button => (button.textContent || "").trim().toLowerCase().includes("add"))
}
function getFormModuleWrapper(element) {
  return element.closest('[class*="applyFormModuleWrapper__"]')
}
function getSectionTitle(addButton) {
  let moduleWrapper = getFormModuleWrapper(addButton),
    titleText = moduleWrapper?.querySelector(".applyFormModuleWrapper-text")?.textContent
      || moduleWrapper?.querySelector(".applyFormModuleWrapper-title")?.textContent
      || "";
  return titleText.trim().toLowerCase().replace(/\s+/g, " ")
}
function isOptionalExperienceSection(addButton) {
  let sectionTitle = getSectionTitle(addButton);
  return !!(sectionTitle.includes("internship") && sectionTitle.includes("experience")
    || sectionTitle.includes("project") && sectionTitle.includes("experience")
    || sectionTitle.includes("work samples")
    || sectionTitle.includes("honors and awards"))
}
function shouldAutoAddSection(addButton) {
  let sectionTitle = getSectionTitle(addButton),
    autoAddSectionTitles = ["work experience", "language skills", "self-introduction", "sns"];
  return !!(autoAddSectionTitles.some(title => sectionTitle === title)
      || autoAddSectionTitles.some(titleKeyword => sectionTitle.includes(titleKeyword)))
    || (isOptionalExperienceSection(addButton), false)
}
async function clickAddButtonAndWait(addButton) {
  let moduleWrapper = getFormModuleWrapper(addButton),
    initialFieldCount = moduleWrapper
      ? moduleWrapper.querySelectorAll("input, select, textarea").length
      : document.querySelectorAll("input, select, textarea").length;
  try {
    scrollIntoViewIfNeeded(addButton)
  } catch {}
  addButton.click(),
    await (0, _observer.waitForCondition)(
      () => {
        if (moduleWrapper) {
          let currentFieldCount = moduleWrapper.querySelectorAll("input, select, textarea").length;
          if (currentFieldCount > initialFieldCount) return true
        }
        return document.querySelectorAll("input, select, textarea").length > initialFieldCount
      },
      { timeout: 2e3, interval: 100, observeTarget: moduleWrapper || document.body }
    )
}
function countEducationSections() {
  return (0, _rules.getEducationRules)().length
}
function countEmploymentSections(experienceType = "work") {
  return (0, _rules.getExperienceRules)(experienceType).length
}
function findSectionModule(keywordGroups) {
  let moduleWrappers = Array.from(document.querySelectorAll('[class*="applyFormModuleWrapper__"]'));
  for (let keywords of keywordGroups) {
    let matchedModule = moduleWrappers.find(moduleWrapper => {
      let titleText = moduleWrapper.querySelector(".applyFormModuleWrapper-text")?.textContent
          || moduleWrapper.querySelector(".applyFormModuleWrapper-title")?.textContent
          || "",
        normalizedTitle = (titleText || "").trim().toLowerCase();
      return keywords.every(keyword => normalizedTitle.includes(keyword))
    });
    if (matchedModule) return matchedModule
  }
  return null
}
function findAddButtonInSection(sectionModule) {
  let addCardButton = sectionModule.querySelector('[class*="apply-form-array-card-add"]');
  if (addCardButton) return addCardButton;
  let buttons = Array.from(sectionModule.querySelectorAll("button.ud__button")),
    addButton = buttons.find(button => {
      let addIcon = button.querySelector('[data-icon="AddOutlined"]'),
        buttonText = (button.textContent || "").trim().toLowerCase();
      return addIcon && buttonText.includes("add")
    });
  return addButton || null
}
async function addEducationSection(targetCount) {
  if (targetCount <= 0) return;
  let educationModule = findSectionModule([EDUCATION_SECTION_KEYWORDS]);
  if (educationModule) for (; countEducationSections() < targetCount;) {
    let addButton = findAddButtonInSection(educationModule);
    if (!addButton) return;
    await clickAddButtonAndWait(addButton),
      await (0, _delay.delay)(200)
  }
}
async function addEmploymentSection(targetCount, experienceType = "work") {
  if (targetCount <= 0) return;
  let experienceModule = findSectionModule("internship" === experienceType ? [["internship", "experience"]] : WORK_EXPERIENCE_KEYWORD_GROUPS);
  if (experienceModule)
    for (; countEmploymentSections(experienceType) < targetCount;) {
      let addButton = findAddButtonInSection(experienceModule);
      if (!addButton) return;
      let countBefore = countEmploymentSections(experienceType);
      if (await clickAddButtonAndWait(addButton),
        await (0, _delay.delay)(200),
        countEmploymentSections(experienceType) <= countBefore) return
    }
}
function parseYearMonth(dateText) {
  if (!dateText || "" === (dateText = String(dateText).trim()) || "present" === dateText.toLowerCase()) return { year: "", month: "" };
  let lowerDateText = dateText.toLowerCase();
  if ("present" === lowerDateText) return { year: "Present", month: "" };
  let yearMonthMatch = dateText.match(/^([1-9]\d{3})[-/](\d{1,2})$/);
  if (yearMonthMatch && Number(yearMonthMatch[2]) >= 1 && 12 >= Number(yearMonthMatch[2])) return { year: yearMonthMatch[1], month: yearMonthMatch[2].padStart(2, "0") };
  let yearMatch = dateText.match(/^([1-9]\d{3})$/);
  return yearMatch ? { year: yearMatch[1], month: "" } : { year: dateText, month: "" }
}
function normalizeYearMonth(dateText, _isEnd = false) {
  if (!dateText || "" === (dateText = String(dateText).trim())) return dateText || "";
  if ("present" === dateText.toLowerCase()) return "Present";
  let yearMonthMatch = dateText.match(/^([1-9]\d{3})[-/](\d{1,2})$/);
  if (yearMonthMatch && Number(yearMonthMatch[2]) >= 1 && 12 >= Number(yearMonthMatch[2])) return`${yearMonthMatch[1]}-${yearMonthMatch[2].padStart(2, "0")}`;
  let yearMatch = dateText.match(/^([1-9]\d{3})$/);
  return yearMatch ? `${yearMatch[1]}-01` : dateText
}
let PERIOD_MONTH_PANEL_SELECTOR = ".atsx-date-picker-period-month-panel",
  PERIOD_MONTH_PANEL_LIST_SELECTOR = ".atsx-date-picker-period-month-panel-list",
  PERIOD_MONTH_PANEL_LIST_ITEM_SELECTOR = ".atsx-date-picker-period-month-panel-list-item";
function getVisiblePeriodMonthPanel() {
  let panels = document.querySelectorAll(PERIOD_MONTH_PANEL_SELECTOR);
  for (let panel of panels) {
    let rect = panel.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return panel
  }
  return panels[0] ?? null
}
function clickPeriodPanelListItem(listElement, itemValue) {
  let listItem = listElement.querySelector(`${PERIOD_MONTH_PANEL_LIST_ITEM_SELECTOR}[data-cy="${itemValue}"]`);
  if (!listItem) return false;
  let scrollContainer = listElement.closest(".scrollbar-container") ?? listElement;
  return scrollContainer
    && scrollContainer !== document.body
    && (scrollContainer.scrollTop = Math.max(0, listItem.offsetTop - scrollContainer.clientHeight / 2)),
    listItem.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
    listItem.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
    listItem.click(),
    true
}
async function fillPeriodMonthPicker(hiddenInput, dateRange) {
  let periodPicker = hiddenInput.closest(".atsx-date-picker-period-month");
  if (!periodPicker) return;
  let hasStart = null != dateRange.start && "" !== String(dateRange.start).trim(),
    hasEnd = null != dateRange.end && "" !== String(dateRange.end).trim();
  if (!hasStart && !hasEnd) return;
  let startText = normalizeYearMonth(hasStart ? dateRange.start : null, false),
    endText = dateRange.end && "present" === String(dateRange.end).trim().toLowerCase()
      ? "Present"
      : normalizeYearMonth(hasEnd ? dateRange.end ?? null : null, true),
    startParts = parseYearMonth(startText),
    rawEnd = hasEnd ? String(dateRange.end ?? "").trim() : "",
    isEndYearOnly = /^([1-9]\d{3})$/.test(rawEnd),
    endParts = "Present" === endText ? { year: "Present", month: "" } : isEndYearOnly ? { year: rawEnd, month: "" } : parseYearMonth(endText);
  scrollIntoViewIfNeeded(periodPicker),
    await (0, _delay.delay)(150);
  let periodLabels = Array.from(periodPicker.querySelectorAll(".atsx-date-picker-period-month-label"));
  if (periodLabels.length < 2) return;
  let selectYearAndMonth = async(year, month) => {
    if (!year) return false;
    let panel = getVisiblePeriodMonthPanel();
    if (!panel) return false;
    let panelLists = Array.from(panel.querySelectorAll(PERIOD_MONTH_PANEL_LIST_SELECTOR));
    if (panelLists.length < 2) return false;
    let yearList = panelLists[0], monthList = panelLists[1];
    return !!clickPeriodPanelListItem(yearList, year)
      && (await (0, _delay.delay)(180),
        (!month || !!clickPeriodPanelListItem(monthList, month)) && (await (0, _delay.delay)(180), true))
  };
  if (hasStart
    && (periodLabels[0].click(),
      await (0, _delay.delay)(350),
      await selectYearAndMonth(startParts.year, startParts.month),
      await (0, _delay.delay)(150)),
    hasEnd) {
    if (periodLabels[1].click(),
      await (0, _delay.delay)(350),
      "Present" === endText) {
      let presentPanel = getVisiblePeriodMonthPanel(),
        presentItemByAttr = presentPanel?.querySelector(`${PERIOD_MONTH_PANEL_LIST_ITEM_SELECTOR}[data-cy="present"]`),
        presentItemByText = presentItemByAttr
          ? null
          : Array.from(presentPanel?.querySelectorAll(PERIOD_MONTH_PANEL_LIST_ITEM_SELECTOR) ?? [])
            .find(item => "Present" === (item.textContent || "").trim()),
        presentItem = presentItemByAttr ?? presentItemByText;
      presentItem
        && (presentItem.scrollIntoView({ block: "center", behavior: "auto" }),
          presentItem.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
          presentItem.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
          presentItem.click())
    } else await selectYearAndMonth(endParts.year, endParts.month);
    await (0, _delay.delay)(150)
  }
  await closeDropdown()
}
async function fillPhoneCountryCodeSelect(input, countryCode, country) {
  if (!countryCode) return;
  let inputGroup = input.closest(".ud__input-group");
  if (!inputGroup) return;
  let selectElement = inputGroup.querySelector(".ud__select");
  if (!selectElement) return;
  let selector = selectElement.querySelector(".ud__select__selector");
  if (!selector) return;
  let selectedText = (selectElement.querySelector(".ud__select__selector__selectItem")?.textContent || "").trim();
  if ("+1" !== countryCode && selectedText === countryCode) return;
  let searchText = countryCode;
  if ("+1" === countryCode) {
    let normalizedCountry = normalizeCountryName(country);
    searchText = "ca" === normalizedCountry || "canada" === normalizedCountry ? "Canada" : "United States"
  }
  await selectDropdownOption(selector, searchText, searchText === countryCode ? [] : [countryCode])
}
function isElementEnabled(element) {
  return false !== element.isConnected
    && !element.disabled
    && !element.matches(":disabled")
    && !element.closest('[aria-disabled="true"]')
}
async function fillInputTextField(input, value, countryCode, country) {
  if (!input) return false;
  let isDateRange = "object" == typeof value
    && null !== value
    && !Array.isArray(value)
    && (undefined !== value.start || undefined !== value.end);
  if (input instanceof HTMLInputElement
    && countryCode
    && input.closest(".ud__input-group")
    && await fillPhoneCountryCodeSelect(input, countryCode, country),
    input instanceof HTMLInputElement
      && (input.classList.contains("atsx-phone-input") || input.closest(".atsx-phone"))
      && await ensurePhonePrefixSelected(input, country),
    input instanceof HTMLInputElement
      && isDateRange
      && input.classList.contains("atsx-date-picker-period-hidden-input"))
    return await fillPeriodMonthPicker(input, value), true;
  if (input instanceof HTMLInputElement && isDateRange) {
    let dateRangeWrapper = input.closest(".throne-biz-date-range-picker-wrapper");
    if (dateRangeWrapper) return await fillDateRangePicker(dateRangeWrapper, value)
  }
  let textValue = "object" == typeof value ? value.start : value;
  if (!isElementEnabled(input) || input.readOnly || "string" != typeof textValue) return false;
  let validationClone = input.cloneNode(false);
  return validationClone.value = textValue,
    !!validationClone.checkValidity()
      && (clearInputValue(input),
        await (0, _input.fillDefaultInputField)(input, textValue),
        isDateRange && input instanceof HTMLInputElement && await blurAndDismissPopup(input),
        await (0, _delay.delay)(100),
        isElementEnabled(input)
          && !input.readOnly
          && input.value === textValue
          && input.checkValidity()
          && "true" !== input.getAttribute("aria-invalid"))
}
async function fillDateRangePicker(wrapper, dateRange) {
  let dateInputs = Array.from(wrapper.querySelectorAll(".ud__native-input")),
    dateValues = [String(dateRange.start ?? "").trim(), String(dateRange.end ?? "").trim()];
  for (let i = 0; i < dateInputs.length && i < dateValues.length; i++) {
    let dateInput = dateInputs[i], dateValue = dateValues[i];
    if (!dateValue) continue;
    let isTyped = await typeDateIntoInput(dateInput, dateValue);
    if (isTyped) {
      await blurAndDismissPopup(dateInput),
        await (0, _delay.delay)(80);
      continue
    }
    let isPicked = await pickDateFromPanel(dateInput, dateValue);
    if (await blurAndDismissPopup(dateInput),
      await (0, _delay.delay)(80),
      !isPicked) return false
  }
  return true
}
async function typeDateIntoInput(input, dateValue) {
  let normalizedDate = normalizeYearMonth(dateValue);
  if (!normalizedDate) return false;
  scrollIntoViewIfNeeded(input);
  try {
    input.focus()
  } catch {}
  clearInputValue(input),
    await (0, _delay.delay)(30),
    setNativeInputValue(input, ""),
    input.setAttribute("value", ""),
    input.dispatchEvent(new Event("input", { bubbles: true, cancelable: true }));
  let typedText = "";
  for (let char of normalizedDate)
    dispatchBeforeInputEvent(input, char),
      setNativeInputValue(input, typedText += char),
      input.setAttribute("value", typedText),
      dispatchInsertTextInputEvent(input, char),
      await (0, _delay.delay)(8);
  input.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
    input.dispatchEvent(new FocusEvent("blur", { bubbles: true, cancelable: true }));
  try {
    input.blur()
  } catch {}
  return await (0, _observer.waitForCondition)(
    () => (input.value || "").trim() === normalizedDate || null,
    { timeout: 800, interval: 50, observeTarget: input }
  ),
    (input.value || "").trim() === normalizedDate
}
function dispatchBeforeInputEvent(input, char) {
  if ("function" == typeof InputEvent) {
    input.dispatchEvent(new InputEvent(
      "beforeinput",
      { bubbles: true, cancelable: true, data: char, inputType: "insertText" }
    ));
    return
  }
  input.dispatchEvent(new Event("beforeinput", { bubbles: true, cancelable: true }))
}
function dispatchInsertTextInputEvent(input, char) {
  if ("function" == typeof InputEvent) {
    input.dispatchEvent(new InputEvent("input", { bubbles: true, cancelable: true, data: char, inputType: "insertText" }));
    return
  }
  input.dispatchEvent(new Event("input", { bubbles: true, cancelable: true }))
}
function getVisibleDateRangePickerPanel() {
  let panels = Array.from(document.querySelectorAll(".throne-biz-date-range-picker-panel"));
  return panels.find(isElementVisible) ?? null
}
async function waitForDateRangePickerPanel() {
  return await (0, _observer.waitForCondition)(
    () => !!getVisibleDateRangePickerPanel() || null,
    { timeout: 1200, interval: 80, observeTarget: document.body }
  ),
    getVisibleDateRangePickerPanel()
}
function getPickerHeaderButton(panel) {
  return panel.querySelector(".ud__picker-panel-header-btn")
}
function getPickerInteractiveCells(panel) {
  return Array.from(panel.querySelectorAll(".ud__picker__cell-interactive-area")).filter(isElementVisible)
}
function getYearPanelCells(panel) {
  return getPickerInteractiveCells(panel).filter(cell => cell.closest(".ud__picker-year-panel-cell"))
}
function getMonthPanelCells(panel) {
  return getPickerInteractiveCells(panel).filter(cell => cell.closest(".ud__picker-month-panel-cell"))
}
function findCellByText(cells, text) {
  return cells.find(cell => (cell.textContent || "").trim() === text) ?? null
}
function getPickerCellElement(cellArea) {
  return cellArea.closest(".ud__picker__cell") || cellArea.closest(".ud__picker__cell__inner") || cellArea
}
function getPickerHeaderNavButtons(panel) {
  let header = panel.querySelector(".ud__picker-panel-header");
  return header
    ? Array.from(header.querySelectorAll(":scope > button.ud__picker-panel-header-icon"))
      .filter(isElementVisible)
    : []
}
async function selectPickerYear(panel, year) {
  let headerButton = getPickerHeaderButton(panel);
  if (!headerButton) return false;
  simulatePointerClick(headerButton),
    await (0, _delay.delay)(180);
  for (let attempt = 0; attempt < 8; attempt++) {
    let currentPanel = getVisibleDateRangePickerPanel();
    if (!currentPanel) break;
    let yearCells = getYearPanelCells(currentPanel),
      yearCell = findCellByText(yearCells, year);
    if (yearCell) return simulatePointerClick(getPickerCellElement(yearCell)),
      simulatePointerClick(yearCell),
      await (0, _delay.delay)(180),
      true;
    let visibleYears = yearCells.map(cell => Number((cell.textContent || "").trim()))
      .filter(yearNumber => Number.isFinite(yearNumber));
    if (0 === visibleYears.length) break;
    let minYear = Math.min(...visibleYears),
      maxYear = Math.max(...visibleYears),
      targetYear = Number(year),
      navButtons = getPickerHeaderNavButtons(currentPanel),
      navButton = targetYear < minYear ? navButtons[0] : navButtons[1];
    if (!navButton || targetYear >= minYear && targetYear <= maxYear) break;
    simulatePointerClick(navButton), await (0, _delay.delay)(180)
  }
  return false
}
async function selectPickerMonth(panel, month) {
  let currentPanel = getVisibleDateRangePickerPanel() ?? panel,
    monthCell = findCellByText(getMonthPanelCells(currentPanel), month);
  return !!monthCell
    && (simulatePointerClick(getPickerCellElement(monthCell)),
      simulatePointerClick(monthCell),
      await (0, _delay.delay)(220),
      true)
}
async function pickDateFromPanel(input, dateValue) {
  let normalizedDate = normalizeYearMonth(dateValue);
  if (!normalizedDate || "Present" === normalizedDate) return false;
  let{ year: year, month: month } = parseYearMonth(normalizedDate);
  if (!year || !month) return false;
  scrollIntoViewIfNeeded(input);
  let inputWrapper = input.closest(".ud__input-input-wrap") || input.closest(".throne-biz-date-range-picker-input") || input;
  simulatePointerClick(inputWrapper),
    simulatePointerClick(input),
    await (0, _delay.delay)(180);
  let panel = await waitForDateRangePickerPanel();
  if (!panel || !await selectPickerYear(panel, year)) return false;
  let currentPanel = getVisibleDateRangePickerPanel();
  return !!(currentPanel && await selectPickerMonth(currentPanel, month))
    && (await (0, _observer.waitForCondition)(
      () => (input.value || "").trim() === normalizedDate || null,
      { timeout: 1200, interval: 80, observeTarget: input }
    ),
      (input.value || "").trim() === normalizedDate)
}
function setNativeChecked(input, checked) {
  let prototype = Object.getPrototypeOf(input),
    checkedSetter = Object.getOwnPropertyDescriptor(prototype, "checked")?.set;
  checkedSetter ? checkedSetter.call(input, checked) : input.checked = checked,
    input.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
    input.dispatchEvent(new Event("change", { bubbles: true, cancelable: true }))
}
function clearInputValue(input) {
  if (!input || input.disabled) return false;
  if (input instanceof HTMLInputElement) {
    let inputType = (input.type || "").toLowerCase();
    if ("file" === inputType || "hidden" === inputType) return false;
    if ("checkbox" === inputType || "radio" === inputType) return !!input.checked && (setNativeChecked(input, false), true)
  }
  let currentValue = input.value;
  if ("" === currentValue) return false;
  let prototype = Object.getPrototypeOf(input),
    valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  return valueSetter ? valueSetter.call(input, "") : input.value = "",
    input.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
    input.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
    input.dispatchEvent(new FocusEvent("blur", { bubbles: true, cancelable: true })),
    true
}
function clearSelectValue(select) {
  if (!select || select.disabled) return false;
  let previousValue = select.value,
    emptyOptionIndex = Array.from(select.options).findIndex(option => "" === (option.value || "").trim());
  return emptyOptionIndex >= 0 ? select.selectedIndex = emptyOptionIndex : select.selectedIndex = -1,
    select.dispatchEvent(new Event("input", { bubbles: true, cancelable: true })),
    select.dispatchEvent(new Event("change", { bubbles: true, cancelable: true })),
    select.dispatchEvent(new FocusEvent("blur", { bubbles: true, cancelable: true })),
    previousValue !== select.value
}
function getSelectContainer(element) {
  if (element.matches(".ud__select, .ud-select-container, .ud-select-selector")) return element;
  let closestContainer = element.closest(".ud__select, .ud-select-container");
  return closestContainer || element.querySelector(".ud__select, .ud-select-container")
}
function clearSelectedOptions(element) {
  let selectContainer = getSelectContainer(element);
  if (!selectContainer) return 0;
  let clearedCount = 0,
    clearButton = selectContainer.querySelector(".ud__select__selector__clear, .ud-select-clear, .ud-select-selector-clear");
  clearButton && isElementVisible(clearButton) && (simulatePointerClick(clearButton), clearedCount += 1);
  for (let i = 0; i < 30; i++) {
    let tagCloseIcon = selectContainer.querySelector(".ud__tag__close-icon, .ud-tag-close-icon")
      || selectContainer.querySelector('[data-icon="CloseBoldOutlined"]');
    if (!tagCloseIcon) break;
    let closeTarget = tagCloseIcon.closest("button") || tagCloseIcon.closest("span") || tagCloseIcon;
    if (!isElementVisible(closeTarget)) break;
    simulatePointerClick(closeTarget), clearedCount += 1
  }
  return clearedCount
}
function normalizeCountryName(country) {
  return (country || "").trim().toLowerCase().replace(/\s+/g, " ")
}
function getPhonePrefixForCountry(country) {
  let normalizedCountry = normalizeCountryName(country);
  return normalizedCountry && ("canada" === normalizedCountry || "united states" === normalizedCountry) ? "+1" : null
}
async function ensurePhonePrefixSelected(input, country) {
  let phonePrefix = getPhonePrefixForCountry(country);
  if (!phonePrefix) return;
  let phoneContainer = input.closest(".atsx-phone") || null;
  if (!phoneContainer) return;
  let prefixTrigger = phoneContainer.querySelector('[data-cy="phonePrefix"]')
    || phoneContainer.querySelector('.atsx-phone-select [role="combobox"]');
  if (!prefixTrigger) return;
  let selectedPrefix = phoneContainer.querySelector('[data-cy="selectedValue"] [data-cy-value]')
      ?.getAttribute("data-cy-value")
    || phoneContainer.querySelector('[data-cy="selectedValue"]')?.textContent
    || "";
  (selectedPrefix || "").trim() !== phonePrefix
    && (simulatePointerClick(prefixTrigger),
      await (0, _delay.delay)(150),
      await clickMatchingOptionInPopups([phonePrefix, phonePrefix.replace("+", "")]),
      await (0, _delay.delay)(80))
}
function isElementVisible(element) {
  if (!element) return false;
  let style = window.getComputedStyle(element);
  if ("none" === style.display || "hidden" === style.visibility) return false;
  let rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0
}
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase()
}
function shouldScrollElementIntoView(rect, viewportHeight) {
  return rect.top < 0 || rect.bottom > viewportHeight
}
function scrollIntoViewIfNeeded(element) {
  let rect = element.getBoundingClientRect();
  if (shouldScrollElementIntoView(rect, window.innerHeight)) try {
    element.scrollIntoView({ block: "center", behavior: "auto" })
  } catch {}
}
function simulateMouseClick(element) {
  scrollIntoViewIfNeeded(element),
    element.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
    element.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
    element.click()
}
function hasVisibleDropdown() {
  let dropdowns = Array.from(document.querySelectorAll('[role="listbox"],.ud__select__dropdown,.ud-select-dropdown,[class*="select-dropdown"],[class*="dropdown-menu"]'));
  return dropdowns.some(isElementVisible)
}
function isComboboxExpanded(combobox) {
  if (!combobox) return false;
  let ariaExpanded = (combobox.getAttribute("aria-expanded") || "").trim().toLowerCase();
  return "true" === ariaExpanded
}
function getComboboxElement(element) {
  return element ? (element.matches('[role="combobox"]') ? element : null) || element.closest('[role="combobox"]') : null
}
function hasOpenDropdownFor(selector) {
  return !!selector && !!findDropdownForSelector(selector)
}
function findSelectSelector(element) {
  let candidates = [element, element?.closest(".ud-select-container, .ud__select"), document.activeElement];
  for (let candidate of candidates) {
    if (!candidate) continue;
    if (candidate.matches(".ud__select__selector, .ud-select-selector, .ud-select-arrow")) return candidate;
    let selectContainer = candidate.closest(".ud-select-container, .ud__select");
    if (!selectContainer) continue;
    let selector = selectContainer.querySelector(".ud__select__selector, .ud-select-selector, .ud-select-arrow");
    if (selector) return selector
  }
  return null
}
async function closeDropdown(element) {
  let selector = findSelectSelector(element),
    combobox = getComboboxElement(selector),
    hasSelector = !!selector,
    isDropdownOpen = () => hasSelector ? isComboboxExpanded(combobox) || hasOpenDropdownFor(selector) : hasVisibleDropdown(),
    activeElement = document.activeElement;
  try {
    activeElement?.blur?.()
  } catch {}
  if (dispatchEscapeKey(activeElement),
    dispatchEscapeKey(element),
    dispatchEscapeKey(document),
    dispatchEscapeKey(window),
    await (0, _delay.delay)(60),
    isDropdownOpen()
      && (dispatchEscapeKey(document),
        dispatchEscapeKey(window),
        await (0, _delay.delay)(60),
        !isDropdownOpen()))
    return
}
function dispatchEscapeKey(target) {
  target
    && "function" == typeof target.dispatchEvent
    && (target.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
      target.dispatchEvent(new KeyboardEvent("keyup", { key: "Escape", bubbles: true })))
}
function clickDocumentBody() {
  let bodyElement = document.body || document.documentElement;
  bodyElement
    && (bodyElement.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
      bodyElement.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
      bodyElement.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })))
}
async function blurAndDismissPopup(input) {
  try {
    input.blur()
  } catch {}
  let activeElement = document.activeElement;
  try {
    activeElement?.blur?.()
  } catch {}
  dispatchEscapeKey(input),
    dispatchEscapeKey(activeElement),
    dispatchEscapeKey(document),
    dispatchEscapeKey(window),
    await (0, _delay.delay)(40),
    clickDocumentBody(),
    await (0, _delay.delay)(40),
    dispatchEscapeKey(document),
    dispatchEscapeKey(window),
    await (0, _delay.delay)(60)
}
function findMatchingOption(options, candidates) {
  let normalizedCandidates = candidates.map(normalizeText).filter(Boolean);
  return 0 === normalizedCandidates.length
    ? null
    : options.find(option => normalizedCandidates.includes(normalizeText(option.textContent || "")))
      || options.find(optionElement => {
        let optionText = normalizeText(optionElement.textContent || "");
        return normalizedCandidates.some(candidate => (0, _choiceMatch.isExactChoiceMatch)(optionText, candidate))
      })
      || null
}
async function clickOption(option) {
  scrollIntoViewIfNeeded(option),
    option.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
    option.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
    option.click(),
    await (0, _delay.delay)(120)
}
function getVisiblePopupContainers() {
  let containers = Array.from(document.querySelectorAll('[role="dialog"],[role="listbox"],[class*="picker"],[class*="calendar"],[class*="dropdown"],[class*="panel"],[class*="popover"],[class*="modal"]'));
  return containers.filter(isElementVisible)
}
function findDropdownForSelector(selector) {
  let getVisibleOptions = listContainer => Array.from(listContainer.querySelectorAll('.ud__select__list__item,[role="option"],li'))
      .filter(option => isElementVisible(option) && !!(option.textContent || "").trim()),
    selectElement = selector.closest(".ud__select"),
    ownDropdowns = selectElement ? Array.from(selectElement.querySelectorAll('.ud__select__dropdown,[role="listbox"]')) : [];
  for (let ownDropdown of ownDropdowns)
    if (isElementVisible(ownDropdown) && getVisibleOptions(ownDropdown).length > 0) return ownDropdown;
  let selectorRect = selector.getBoundingClientRect(),
    visibleDropdowns = Array.from(document.querySelectorAll('.ud__select__dropdown,[role="listbox"]'))
      .filter(isElementVisible),
    bestMatch = null;
  for (let dropdown of visibleDropdowns) {
    let options = getVisibleOptions(dropdown);
    if (0 === options.length) continue;
    let dropdownRect = dropdown.getBoundingClientRect(),
      deltaX = (dropdownRect.left || 0) - (selectorRect.left || 0),
      deltaY = (dropdownRect.top || 0) - (selectorRect.bottom || 0),
      distance = Math.hypot(deltaX, deltaY),
      widthDiffRatio = selectorRect.width > 0 ? Math.abs(dropdownRect.width - selectorRect.width) / selectorRect.width : 0,
      score = distance + 200 * widthDiffRatio;
    (!bestMatch || score < bestMatch.score) && (bestMatch = { el: dropdown, score: score })
  }
  return bestMatch?.el || null
}
async function selectOptionFromDropdown(selector, candidates) {
  let candidateList = Array.isArray(candidates) ? candidates : [candidates],
    dropdown = findDropdownForSelector(selector);
  if (!dropdown) return false;
  let options = Array.from(dropdown.querySelectorAll('.ud__select__list__item,[role="option"],li'))
    .filter(option => isElementVisible(option) && !!(option.textContent || "").trim());
  if (0 === options.length) return false;
  let matchedOption = findMatchingOption(options, candidateList);
  return !!matchedOption && (await clickOption(matchedOption), true)
}
function simulatePointerClick(element) {
  if (!element || !isElementVisible(element)) return;
  scrollIntoViewIfNeeded(element);
  let dispatchPointerEvent = eventType => {
    "function" == typeof PointerEvent
      && element.dispatchEvent(new PointerEvent(eventType, { bubbles: true, cancelable: true }))
  };
  dispatchPointerEvent("pointerover"),
    dispatchPointerEvent("pointerenter"),
    element.dispatchEvent(new MouseEvent("mouseover", { bubbles: true, cancelable: true })),
    element.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true, cancelable: true })),
    dispatchPointerEvent("pointermove"),
    element.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, cancelable: true })),
    dispatchPointerEvent("pointerdown"),
    element.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
  try {
    element.focus?.()
  } catch {}
  element.dispatchEvent(new FocusEvent("focus", { bubbles: true, cancelable: true })),
    dispatchPointerEvent("pointerup"),
    element.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
    element.click()
}
async function clickMatchingOptionInPopups(candidates) {
  let popupContainers = getVisiblePopupContainers();
  for (let container of popupContainers) {
    let clickableElements = Array.from(container.querySelectorAll('button,[role="option"],[role="gridcell"],td,li,div,span'))
        .filter(isElementVisible),
      matchedElement = findMatchingOption(clickableElements, candidates);
    if (matchedElement) return await clickOption(matchedElement), true
  }
  return false
}
function setNativeInputValue(input, value) {
  let prototype = Object.getPrototypeOf(input),
    valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  valueSetter ? valueSetter.call(input, value) : input.value = value
}
function getSelectSearchInput(selector) {
  let selectElement = selector.closest(".ud__select");
  return selector.querySelector(".ud__select__selector__search__input")
    || selectElement?.querySelector(".ud__select__selector__search__input")
    || null
}
function getSelectedItemText(selector) {
  let selectElement = selector.closest(".ud__select");
  return selectElement ? (selectElement.querySelector(".ud__select__selector__selectItem")?.textContent || "").trim() : ""
}
function dispatchKeyPress(target, key) {
  target.dispatchEvent(new KeyboardEvent("keydown", { key: key, bubbles: true })),
    target.dispatchEvent(new KeyboardEvent("keyup", { key: key, bubbles: true }))
}
async function selectOptionByKeyboard(selector, candidates) {
  let dropdown = findDropdownForSelector(selector);
  if (!dropdown) return false;
  let listHolder = dropdown.querySelector(".rc-virtual-list-holder");
  if (!listHolder) return false;
  let listInner = listHolder.firstElementChild;
  if (!listInner) return false;
  let totalHeight = listInner.scrollHeight || listInner.offsetHeight,
    firstItem = dropdown.querySelector(".ud__select__list__item"),
    itemHeight = firstItem?.offsetHeight || 32,
    maxSteps = Math.ceil(totalHeight / itemHeight) + 5,
    normalizedCandidates = candidates.map(normalizeText).filter(Boolean);
  if (0 === normalizedCandidates.length) return false;
  dispatchKeyPress(listHolder, "Home"),
    await (0, _delay.delay)(40);
  for (let step = 0; step < maxSteps; step++) {
    dispatchKeyPress(listHolder, "ArrowDown"),
      await (0, _delay.delay)(30);
    let activeItem = dropdown.querySelector(".ud__select__list__item-active");
    if (!activeItem) continue;
    let activeText = normalizeText(activeItem.textContent || "");
    if (!activeText) continue;
    let isMatch = normalizedCandidates.some(candidate => (0, _choiceMatch.isExactChoiceMatch)(activeText, candidate));
    if (isMatch) return dispatchKeyPress(listHolder, "Enter"),
      await (0, _delay.delay)(120),
      true
  }
  return false
}
async function selectDropdownOption(selector, value, aliases = []) {
  let candidates = [value, ...aliases].map(candidate => String(candidate).trim()).filter(Boolean);
  if (0 === candidates.length) return false;
  simulateMouseClick(selector), await (0, _delay.delay)(180);
  let searchInput = getSelectSearchInput(selector);
  searchInput
    && (searchInput.focus(),
      setNativeInputValue(searchInput, ""),
      searchInput.dispatchEvent(new Event("input", { bubbles: true })),
      searchInput.dispatchEvent(new Event("change", { bubbles: true })),
      await (0, _delay.delay)(60),
      setNativeInputValue(searchInput, value),
      searchInput.dispatchEvent(new Event("input", { bubbles: true })),
      searchInput.dispatchEvent(new Event("change", { bubbles: true })),
      await (0, _delay.delay)(180));
  let isSelected = await selectOptionFromDropdown(selector, candidates);
  isSelected || (isSelected = await clickMatchingOptionInPopups(candidates)),
    isSelected || (isSelected = await selectOptionByKeyboard(selector, candidates)),
    await closeDropdown(selector);
  let selectedText = normalizeText(getSelectedItemText(selector)),
    isSelectedTextMatch = candidates.map(normalizeText)
      .some(normalizedCandidate => !!normalizedCandidate && (0, _choiceMatch.isExactChoiceMatch)(selectedText, normalizedCandidate));
  return isSelectedTextMatch || isSelected
}
async function fillSelectField(rule, value) {
  let values = Array.isArray(value) ? value.map(item => String(item)) : null == value ? [] : [String(value)];
  if (rule.$input && 0 !== values.length) {
    if (rule.$input instanceof HTMLSelectElement) {
      let select = rule.$input,
        targetText = values[0]?.trim().toLowerCase();
      if (!targetText) return;
      let matchedIndex = -1;
      for (let i = 0; i < select.options.length; i++) {
        let option = select.options[i],
          optionText = (option.textContent || option.value || "").trim().toLowerCase(),
          optionValue = (option.value || "").trim().toLowerCase();
        if ((0, _choiceMatch.isExactChoiceMatch)(optionText, targetText)
          || (0, _choiceMatch.isExactChoiceMatch)(optionValue, targetText)) {
          matchedIndex = i;
          break
        }
      }
      matchedIndex >= 0
        && (clearSelectValue(select),
          select.focus(),
          select.selectedIndex = matchedIndex,
          select.dispatchEvent(new Event("input", { bubbles: true })),
          select.dispatchEvent(new Event("change", { bubbles: true })),
          select.blur(),
          await (0, _delay.delay)(50));
      return
    }
    if (rule.$input instanceof HTMLElement) {
      let selectContainer = rule.$input.closest?.(".ud__select, .ud-select-container");
      if (selectContainer) {
        let trimmedValues = values.map(rawValue => String(rawValue).trim()).filter(Boolean);
        if (0 === trimmedValues.length) return;
        let selector = selectContainer.querySelector(".ud__select__selector, .ud-select-selector") || rule.$input;
        await closeDropdown(selector);
        let hasSelected = false;
        for (let optionLabel of trimmedValues) {
          let isSelected = await selectDropdownOption(selector, optionLabel);
          isSelected && (hasSelected = true), await (0, _delay.delay)(80)
        }
        if (!hasSelected) return;
        for (let retryLabel of (clearSelectedOptions(selectContainer),
          await (0, _delay.delay)(60),
          await closeDropdown(selector),
          trimmedValues))
          await selectDropdownOption(selector, retryLabel),
            await (0, _delay.delay)(80);
        return
      }
      let targetValue = values[0]?.trim();
      if (!targetValue || 1 !== values.length) return false;
      let combobox = "combobox" === rule.$input.getAttribute("role") ? rule.$input : rule.$input.querySelector('[role="combobox"]'),
        trigger = combobox || rule.$input;
      if (!isElementEnabled(trigger)) return false;
      let selectWrapper = trigger.closest(".atsx-select") || rule.$input;
      trigger.click(), await (0, _delay.delay)(150);
      let listboxId = trigger.getAttribute("aria-controls") || "",
        listbox = listboxId ? document.getElementById(listboxId) : document.querySelector('[role="listbox"]');
      if (!listbox) return false;
      let matchedOptions = Array.from(listbox.querySelectorAll('[role="option"], li'))
        .filter(optionElement => (0, _choiceMatch.isExactChoiceMatch)(optionElement.textContent || "", targetValue));
      if (1 !== matchedOptions.length
        || !isElementEnabled(matchedOptions[0])
        || (await clickOption(matchedOptions[0]),
          await (0, _delay.delay)(100),
          !isElementEnabled(trigger))) return false;
      let searchField = selectWrapper.querySelector("input.atsx-select-search__field"),
        selectionItem = selectWrapper.querySelector(".atsx-select-selection-item, .atsx-select-selection-selected-value");
      return selectionItem
        ? (0, _choiceMatch.isExactChoiceMatch)(selectionItem.textContent || "", targetValue)
        : !!(searchField && (0, _choiceMatch.isExactChoiceMatch)(searchField.value, targetValue)
          || matchedOptions[0].isConnected && "true" === matchedOptions[0].getAttribute("aria-selected"))
    }
  }
}
async function fillCheckboxField(rule, value) {
  let values = (Array.isArray(value) ? value : [value]).map(item => String(item ?? "").trim()).filter(Boolean),
    checkboxes = rule.$checkboxs || [];
  if (!values.length || !checkboxes.length || 1 === checkboxes.length && !isElementEnabled(checkboxes[0])) return false;
  let targetCheckboxes = new Set,
    lowerValues = values.map(text => text.toLowerCase());
  if (1 === checkboxes.length
    && lowerValues.every(lowerValue => ["true", "yes", "y", "1", "false", "no", "n", "0"].includes(lowerValue))) {
    let hasTruthy = lowerValues.some(truthyCandidate => ["true", "yes", "y", "1"].includes(truthyCandidate)),
      hasFalsy = lowerValues.some(falsyCandidate => ["false", "no", "n", "0"].includes(falsyCandidate));
    if (hasTruthy && hasFalsy) return false;
    hasTruthy && targetCheckboxes.add(checkboxes[0])
  } else
    for (let answer of values) {
      let matchedCheckboxes = checkboxes.filter(checkbox => (0, _choiceMatch.isExactChoiceMatch)(
        answer,
        checkbox.closest("label")?.textContent || checkbox.value
      ));
      if (1 !== matchedCheckboxes.length) return false;
      targetCheckboxes.add(matchedCheckboxes[0])
    }
  if (Array.from(targetCheckboxes).some(targetCheckbox => !isElementEnabled(targetCheckbox))
    || checkboxes.some(checkboxInput => checkboxInput.checked !== targetCheckboxes.has(checkboxInput) && !isElementEnabled(checkboxInput))) return false;
  for (let checkboxElement of checkboxes)
    if (checkboxElement.checked !== targetCheckboxes.has(checkboxElement)) {
      if (!isElementEnabled(checkboxElement)) return false;
      checkboxElement.click()
    }
  return await (0, _delay.delay)(100),
    checkboxes.every(checkedCheckbox => false !== checkedCheckbox.isConnected && checkedCheckbox.checked === targetCheckboxes.has(checkedCheckbox))
      && Array.from(targetCheckboxes).every(isElementEnabled)
}
async function fillRadioGroupFiled(rule, value) {
  let values = (Array.isArray(value) ? value : [value]).map(item => String(item ?? "").trim()).filter(Boolean);
  if (!values.length) return false;
  let radioContainer = rule.$radioParent || rule.$label || document.body,
    radios = (0, _xpath.getOrderedNodesSafe)('.//input[@type="radio"]', radioContainer),
    matchedRadios = new Set;
  for (let answer of values) {
    let matchedRadio = (0, _choiceMatch.findExactChoice)(
      radios,
      answer,
      radio => document.querySelector(`label[for="${radio.id}"]`)?.textContent || radio.value,
      radioInput => radioInput.value
    );
    if (!matchedRadio) return false;
    matchedRadios.add(matchedRadio)
  }
  if (1 !== matchedRadios.size) return false;
  let targetRadio = Array.from(matchedRadios)[0];
  return !!isElementEnabled(targetRadio)
    && (targetRadio.checked || targetRadio.click(),
      await (0, _delay.delay)(100),
      isElementEnabled(targetRadio) && targetRadio.checked)
}
async function uploadResume(resumeInfo, updateProgress, updateFilledProgress) {
  let fileInput = (0, _xpath.getFirstOrderedNodeSafe)('.//input[@type="file" and (contains(@accept, "pdf") or contains(@accept, ".pdf") or not(@accept))]')
    || document.querySelector('input[type="file"]');
  fileInput
    && await (0, _dom.uploadFiles)(
      fileInput,
      await (0, _answer.fetchPdfAsBlob)(resumeInfo),
      updateProgress,
      updateFilledProgress,
      "Resume/CV"
    )
}
async function removeResume() {
  let deleteButton = Array.from(document.querySelectorAll(".uploadFile-loadedOperates .uploadFile-loadedOperate"))
      .find(operateButton => "delete" === (operateButton.textContent || "").trim().toLowerCase())
    || null;
  deleteButton && (deleteButton.click(), await (0, _delay.delay)(200))
}

import { isExactChoiceMatch, findExactChoice } from "../../fill/methods/choice-match";
import { fillDefaultInputField } from "../../fill/crawler/utils/input";
import { fetchPdfAsBlob } from "../../fill/methods/answer";
import { uploadFiles } from "../../fill/methods/dom";
import { waitForCondition } from "../../fill/methods/observer";
import { getOrderedNodesSafe, getFirstOrderedNodeSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { getPrivacyPolicyCheckboxes, getEducationRules, getExperienceRules } from "./rules";
import { AUTO_ADD_SECTION_TITLES } from "../../constants/sites/bytedance";
import { EDUCATION_SECTION_KEYWORDS, WORK_EXPERIENCE_SECTION_KEYWORD_GROUPS, PERIOD_MONTH_PANEL_SELECTOR, PERIOD_MONTH_PANEL_LIST_SELECTOR, PERIOD_MONTH_PANEL_LIST_ITEM_SELECTOR } from "../../constants/sites/shared";
export async function preFillForm() {
  await clickAddAllFormSections();
  await delay(200);
}
export async function ensurePrivacyPolicyChecked() {
  await waitForCondition(() => getPrivacyPolicyCheckboxes().length > 0 || null, {
    timeout: 1500,
    interval: 100,
    observeTarget: document.body
  });
  const privacyCheckboxes = getPrivacyPolicyCheckboxes();
  if (privacyCheckboxes.length !== 0) for (const checkbox of (privacyCheckboxes as Iterable<HTMLInputElement>)) {
    if (checkbox.checked) continue;
    const checkboxWrapper = checkbox.closest(".atsx-checkbox-wrapper") || checkbox.closest(".atsx-checkbox") || checkbox.closest("label");
    if (checkboxWrapper) simulatePointerClick(checkboxWrapper);else checkbox.click();
    await delay(50);
    if (!checkbox.checked) {
      const prototype = Object.getPrototypeOf(checkbox);
      const checkedSetter = Object.getOwnPropertyDescriptor(prototype, "checked")?.set;
      if (checkedSetter) checkedSetter.call(checkbox, true);else checkbox.checked = true;
      checkbox.dispatchEvent(new Event("input", {
        bubbles: true
      }));
      checkbox.dispatchEvent(new Event("change", {
        bubbles: true
      }));
    }
  }
}
export async function clickAddExperienceSection() {
  const addButtons = getAddSectionButtons();
  const workExperienceButton = addButtons.find(button => getSectionTitle(button).includes("work experience"));
  if (workExperienceButton) await clickAddButtonAndWait(workExperienceButton);
}
export async function clickAddAllFormSections() {
  const addButtons = getAddSectionButtons();
  if (addButtons.length !== 0) for (const addButton of addButtons) if (shouldAutoAddSection(addButton)) await clickAddButtonAndWait(addButton);
}
function getAddSectionButtons() {
  return Array.from(document.querySelectorAll('[class*="apply-form-array-card-add"]')).filter(button => (button.textContent || "").trim().toLowerCase().includes("add"));
}
function getFormModuleWrapper(element) {
  return element.closest('[class*="applyFormModuleWrapper__"]');
}
function getSectionTitle(addButton) {
  const moduleWrapper = getFormModuleWrapper(addButton);
  const titleText = moduleWrapper?.querySelector(".applyFormModuleWrapper-text")?.textContent || moduleWrapper?.querySelector(".applyFormModuleWrapper-title")?.textContent || "";
  return titleText.trim().toLowerCase().replace(/\s+/g, " ");
}
function isOptionalExperienceSection(addButton) {
  const sectionTitle = getSectionTitle(addButton);
  return !!(sectionTitle.includes("internship") && sectionTitle.includes("experience") || sectionTitle.includes("project") && sectionTitle.includes("experience") || sectionTitle.includes("work samples") || sectionTitle.includes("honors and awards"));
}
function shouldAutoAddSection(addButton) {
  const sectionTitle = getSectionTitle(addButton);
  return !!(AUTO_ADD_SECTION_TITLES.some(title => sectionTitle === title) || AUTO_ADD_SECTION_TITLES.some(titleKeyword => sectionTitle.includes(titleKeyword))) || (isOptionalExperienceSection(addButton), false);
}
async function clickAddButtonAndWait(addButton) {
  const moduleWrapper = getFormModuleWrapper(addButton);
  const initialFieldCount = moduleWrapper ? moduleWrapper.querySelectorAll("input, select, textarea").length : document.querySelectorAll("input, select, textarea").length;
  try {
    scrollIntoViewIfNeeded(addButton);
  } catch {}
  addButton.click();
  await waitForCondition(() => {
    if (moduleWrapper) {
      const currentFieldCount = moduleWrapper.querySelectorAll("input, select, textarea").length;
      if (currentFieldCount > initialFieldCount) return true;
    }
    return document.querySelectorAll("input, select, textarea").length > initialFieldCount;
  }, {
    timeout: 2000,
    interval: 100,
    observeTarget: moduleWrapper || document.body
  });
}
export function countEducationSections() {
  return getEducationRules().length;
}
export function countEmploymentSections(experienceType = "work") {
  return getExperienceRules(experienceType).length;
}
function findSectionModule(keywordGroups) {
  const moduleWrappers = Array.from(document.querySelectorAll('[class*="applyFormModuleWrapper__"]'));
  for (const keywords of keywordGroups) {
    const matchedModule = moduleWrappers.find(moduleWrapper => {
      const titleText = moduleWrapper.querySelector(".applyFormModuleWrapper-text")?.textContent || moduleWrapper.querySelector(".applyFormModuleWrapper-title")?.textContent || "";
      const normalizedTitle = (titleText || "").trim().toLowerCase();
      return keywords.every(keyword => normalizedTitle.includes(keyword));
    });
    if (matchedModule) return matchedModule;
  }
  return null;
}
function findAddButtonInSection(sectionModule) {
  const addCardButton = sectionModule.querySelector('[class*="apply-form-array-card-add"]');
  if (addCardButton) return addCardButton;
  const buttons = Array.from(sectionModule.querySelectorAll("button.ud__button"));
  const addButton = buttons.find(button => {
    const addIcon = button.querySelector('[data-icon="AddOutlined"]');
    const buttonText = (button.textContent || "").trim().toLowerCase();
    return addIcon && buttonText.includes("add");
  });
  return addButton || null;
}
export async function addEducationSection(targetCount) {
  if (targetCount <= 0) return;
  const educationModule = findSectionModule([EDUCATION_SECTION_KEYWORDS]);
  if (educationModule) while (countEducationSections() < targetCount) {
    const addButton = findAddButtonInSection(educationModule);
    if (!addButton) return;
    await clickAddButtonAndWait(addButton);
    await delay(200);
  }
}
export async function addEmploymentSection(targetCount, experienceType = "work") {
  if (targetCount <= 0) return;
  const experienceModule = findSectionModule(experienceType === "internship" ? [["internship", "experience"]] : WORK_EXPERIENCE_SECTION_KEYWORD_GROUPS);
  if (experienceModule) while (countEmploymentSections(experienceType) < targetCount) {
    const addButton = findAddButtonInSection(experienceModule);
    if (!addButton) return;
    const countBefore = countEmploymentSections(experienceType);
    await clickAddButtonAndWait(addButton);
    await delay(200);
    if (countEmploymentSections(experienceType) <= countBefore) return;
  }
}
function parseYearMonth(dateText) {
  if (!dateText || (dateText = String(dateText).trim()) === "" || dateText.toLowerCase() === "present") return {
    year: "",
    month: ""
  };
  const lowerDateText = dateText.toLowerCase();
  if (lowerDateText === "present") return {
    year: "Present",
    month: ""
  };
  const yearMonthMatch = dateText.match(/^([1-9]\d{3})[-/](\d{1,2})$/);
  if (yearMonthMatch && Number(yearMonthMatch[2]) >= 1 && Number(yearMonthMatch[2]) <= 12) return {
    year: yearMonthMatch[1],
    month: yearMonthMatch[2].padStart(2, "0")
  };
  const yearMatch = dateText.match(/^([1-9]\d{3})$/);
  return yearMatch ? {
    year: yearMatch[1],
    month: ""
  } : {
    year: dateText,
    month: ""
  };
}
function normalizeYearMonth(dateText, _isEnd = false) {
  if (!dateText || (dateText = String(dateText).trim()) === "") return dateText || "";
  if (dateText.toLowerCase() === "present") return "Present";
  const yearMonthMatch = dateText.match(/^([1-9]\d{3})[-/](\d{1,2})$/);
  if (yearMonthMatch && Number(yearMonthMatch[2]) >= 1 && Number(yearMonthMatch[2]) <= 12) return `${yearMonthMatch[1]}-${yearMonthMatch[2].padStart(2, "0")}`;
  const yearMatch = dateText.match(/^([1-9]\d{3})$/);
  return yearMatch ? `${yearMatch[1]}-01` : dateText;
}
function getVisiblePeriodMonthPanel() {
  const panels = document.querySelectorAll(PERIOD_MONTH_PANEL_SELECTOR);
  for (const panel of panels) {
    const rect = panel.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return panel;
  }
  return panels[0] ?? null;
}
function clickPeriodPanelListItem(listElement, itemValue) {
  const listItem = listElement.querySelector(`${PERIOD_MONTH_PANEL_LIST_ITEM_SELECTOR}[data-cy="${itemValue}"]`);
  if (!listItem) return false;
  const scrollContainer = listElement.closest(".scrollbar-container") ?? listElement;
  if (scrollContainer && scrollContainer !== document.body) scrollContainer.scrollTop = Math.max(0, listItem.offsetTop - scrollContainer.clientHeight / 2);
  listItem.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true
  }));
  listItem.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true
  }));
  listItem.click();
  return true;
}
async function fillPeriodMonthPicker(hiddenInput, dateRange) {
  const periodPicker = hiddenInput.closest(".atsx-date-picker-period-month");
  if (!periodPicker) return;
  const hasStart = dateRange.start != null && String(dateRange.start).trim() !== "";
  const hasEnd = dateRange.end != null && String(dateRange.end).trim() !== "";
  if (!hasStart && !hasEnd) return;
  const startText = normalizeYearMonth(hasStart ? dateRange.start : null, false);
  const endText = dateRange.end && String(dateRange.end).trim().toLowerCase() === "present" ? "Present" : normalizeYearMonth(hasEnd ? dateRange.end ?? null : null, true);
  const startParts = parseYearMonth(startText);
  const rawEnd = hasEnd ? String(dateRange.end ?? "").trim() : "";
  const isEndYearOnly = /^([1-9]\d{3})$/.test(rawEnd);
  const endParts = endText === "Present" ? {
    year: "Present",
    month: ""
  } : isEndYearOnly ? {
    year: rawEnd,
    month: ""
  } : parseYearMonth(endText);
  scrollIntoViewIfNeeded(periodPicker);
  await delay(150);
  const periodLabels = Array.from(periodPicker.querySelectorAll(".atsx-date-picker-period-month-label"));
  if (periodLabels.length < 2) return;
  const selectYearAndMonth = async (year, month) => {
    if (!year) return false;
    const panel = getVisiblePeriodMonthPanel();
    if (!panel) return false;
    const panelLists = Array.from(panel.querySelectorAll(PERIOD_MONTH_PANEL_LIST_SELECTOR));
    if (panelLists.length < 2) return false;
    const yearList = panelLists[0];
    const monthList = panelLists[1];
    return !!clickPeriodPanelListItem(yearList, year) && (await delay(180), (!month || !!clickPeriodPanelListItem(monthList, month)) && (await delay(180), true));
  };
  if (hasStart) {
    periodLabels[0].click();
    await delay(350);
    await selectYearAndMonth(startParts.year, startParts.month);
    await delay(150);
  }
  if (hasEnd) {
    periodLabels[1].click();
    await delay(350);
    if (endText === "Present") {
      const presentPanel = getVisiblePeriodMonthPanel();
      const presentItemByAttr = presentPanel?.querySelector(`${PERIOD_MONTH_PANEL_LIST_ITEM_SELECTOR}[data-cy="present"]`);
      const presentItemByText = presentItemByAttr ? null : Array.from(presentPanel?.querySelectorAll(PERIOD_MONTH_PANEL_LIST_ITEM_SELECTOR) ?? []).find(item => (item.textContent || "").trim() === "Present");
      const presentItem = (presentItemByAttr ?? presentItemByText) as HTMLElement;
      if (presentItem) {
        presentItem.scrollIntoView({
          block: "center",
          behavior: "auto"
        });
        presentItem.dispatchEvent(new MouseEvent("mousedown", {
          bubbles: true,
          cancelable: true
        }));
        presentItem.dispatchEvent(new MouseEvent("mouseup", {
          bubbles: true,
          cancelable: true
        }));
        presentItem.click();
      }
    } else await selectYearAndMonth(endParts.year, endParts.month);
    await delay(150);
  }
  await closeDropdown();
}
async function fillPhoneCountryCodeSelect(input, countryCode, country) {
  if (!countryCode) return;
  const inputGroup = input.closest(".ud__input-group");
  if (!inputGroup) return;
  const selectElement = inputGroup.querySelector(".ud__select");
  if (!selectElement) return;
  const selector = selectElement.querySelector(".ud__select__selector");
  if (!selector) return;
  const selectedText = (selectElement.querySelector(".ud__select__selector__selectItem")?.textContent || "").trim();
  if (countryCode !== "+1" && selectedText === countryCode) return;
  let searchText = countryCode;
  if (countryCode === "+1") {
    const normalizedCountry = normalizeCountryName(country);
    searchText = normalizedCountry === "ca" || normalizedCountry === "canada" ? "Canada" : "United States";
  }
  await selectDropdownOption(selector, searchText, searchText === countryCode ? [] : [countryCode]);
}
function isElementEnabled(element) {
  return element.isConnected !== false && !element.disabled && !element.matches(":disabled") && !element.closest('[aria-disabled="true"]');
}
export async function fillInputTextField(input, value, countryCode, country) {
  if (!input) return false;
  const isDateRange = typeof value === "object" && value !== null && !Array.isArray(value) && (value.start !== undefined || value.end !== undefined);
  if (input instanceof HTMLInputElement && countryCode && input.closest(".ud__input-group")) await fillPhoneCountryCodeSelect(input, countryCode, country);
  if (input instanceof HTMLInputElement && (input.classList.contains("atsx-phone-input") || input.closest(".atsx-phone"))) await ensurePhonePrefixSelected(input, country);
  if (input instanceof HTMLInputElement && isDateRange && input.classList.contains("atsx-date-picker-period-hidden-input")) {
    await fillPeriodMonthPicker(input, value);
    return true;
  }
  if (input instanceof HTMLInputElement && isDateRange) {
    const dateRangeWrapper = input.closest(".throne-biz-date-range-picker-wrapper");
    if (dateRangeWrapper) return await fillDateRangePicker(dateRangeWrapper, value);
  }
  const textValue = typeof value === "object" ? value.start : value;
  if (!isElementEnabled(input) || input.readOnly || typeof textValue !== "string") return false;
  const validationClone = input.cloneNode(false);
  validationClone.value = textValue;
  return !!validationClone.checkValidity() && (clearInputValue(input), await fillDefaultInputField(input, textValue), isDateRange && input instanceof HTMLInputElement && (await blurAndDismissPopup(input)), await delay(100), isElementEnabled(input) && !input.readOnly && input.value === textValue && input.checkValidity() && input.getAttribute("aria-invalid") !== "true");
}
async function fillDateRangePicker(wrapper, dateRange) {
  const dateInputs = Array.from(wrapper.querySelectorAll(".ud__native-input"));
  const dateValues = [String(dateRange.start ?? "").trim(), String(dateRange.end ?? "").trim()];
  for (let i = 0; i < dateInputs.length && i < dateValues.length; i++) {
    const dateInput = dateInputs[i];
    const dateValue = dateValues[i];
    if (!dateValue) continue;
    const isTyped = await typeDateIntoInput(dateInput, dateValue);
    if (isTyped) {
      await blurAndDismissPopup(dateInput);
      await delay(80);
      continue;
    }
    const isPicked = await pickDateFromPanel(dateInput, dateValue);
    await blurAndDismissPopup(dateInput);
    await delay(80);
    if (!isPicked) return false;
  }
  return true;
}
async function typeDateIntoInput(input, dateValue) {
  const normalizedDate = normalizeYearMonth(dateValue);
  if (!normalizedDate) return false;
  scrollIntoViewIfNeeded(input);
  try {
    input.focus();
  } catch {}
  clearInputValue(input);
  await delay(30);
  setNativeInputValue(input, "");
  input.setAttribute("value", "");
  input.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  }));
  let typedText = "";
  for (const char of normalizedDate) {
    dispatchBeforeInputEvent(input, char);
    setNativeInputValue(input, typedText += char);
    input.setAttribute("value", typedText);
    dispatchInsertTextInputEvent(input, char);
    await delay(8);
  }
  input.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  }));
  input.dispatchEvent(new FocusEvent("blur", {
    bubbles: true,
    cancelable: true
  }));
  try {
    input.blur();
  } catch {}
  await waitForCondition(() => (input.value || "").trim() === normalizedDate || null, {
    timeout: 800,
    interval: 50,
    observeTarget: input
  });
  return (input.value || "").trim() === normalizedDate;
}
function dispatchBeforeInputEvent(input, char) {
  if (typeof InputEvent === "function") {
    input.dispatchEvent(new InputEvent("beforeinput", {
      bubbles: true,
      cancelable: true,
      data: char,
      inputType: "insertText"
    }));
    return;
  }
  input.dispatchEvent(new Event("beforeinput", {
    bubbles: true,
    cancelable: true
  }));
}
function dispatchInsertTextInputEvent(input, char) {
  if (typeof InputEvent === "function") {
    input.dispatchEvent(new InputEvent("input", {
      bubbles: true,
      cancelable: true,
      data: char,
      inputType: "insertText"
    }));
    return;
  }
  input.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  }));
}
function getVisibleDateRangePickerPanel() {
  const panels = Array.from(document.querySelectorAll(".throne-biz-date-range-picker-panel"));
  return panels.find(isElementVisible) ?? null;
}
async function waitForDateRangePickerPanel() {
  await waitForCondition(() => !!getVisibleDateRangePickerPanel() || null, {
    timeout: 1200,
    interval: 80,
    observeTarget: document.body
  });
  return getVisibleDateRangePickerPanel();
}
function getPickerHeaderButton(panel) {
  return panel.querySelector(".ud__picker-panel-header-btn");
}
function getPickerInteractiveCells(panel) {
  return Array.from(panel.querySelectorAll(".ud__picker__cell-interactive-area")).filter(isElementVisible);
}
function getYearPanelCells(panel) {
  return getPickerInteractiveCells(panel).filter(cell => cell.closest(".ud__picker-year-panel-cell"));
}
function getMonthPanelCells(panel) {
  return getPickerInteractiveCells(panel).filter(cell => cell.closest(".ud__picker-month-panel-cell"));
}
function findCellByText(cells, text) {
  return cells.find(cell => (cell.textContent || "").trim() === text) ?? null;
}
function getPickerCellElement(cellArea) {
  return cellArea.closest(".ud__picker__cell") || cellArea.closest(".ud__picker__cell__inner") || cellArea;
}
function getPickerHeaderNavButtons(panel) {
  const header = panel.querySelector(".ud__picker-panel-header");
  return header ? Array.from(header.querySelectorAll(":scope > button.ud__picker-panel-header-icon")).filter(isElementVisible) : [];
}
async function selectPickerYear(panel, year) {
  const headerButton = getPickerHeaderButton(panel);
  if (!headerButton) return false;
  simulatePointerClick(headerButton);
  await delay(180);
  for (let attempt = 0; attempt < 8; attempt++) {
    const currentPanel = getVisibleDateRangePickerPanel();
    if (!currentPanel) break;
    const yearCells = getYearPanelCells(currentPanel);
    const yearCell = findCellByText(yearCells, year);
    if (yearCell) {
      simulatePointerClick(getPickerCellElement(yearCell));
      simulatePointerClick(yearCell);
      await delay(180);
      return true;
    }
    const visibleYears = yearCells.map(cell => Number((cell.textContent || "").trim())).filter(yearNumber => Number.isFinite(yearNumber));
    if (visibleYears.length === 0) break;
    const minYear = Math.min(...visibleYears);
    const maxYear = Math.max(...visibleYears);
    const targetYear = Number(year);
    const navButtons = getPickerHeaderNavButtons(currentPanel);
    const navButton = targetYear < minYear ? navButtons[0] : navButtons[1];
    if (!navButton || targetYear >= minYear && targetYear <= maxYear) break;
    simulatePointerClick(navButton);
    await delay(180);
  }
  return false;
}
async function selectPickerMonth(panel, month) {
  const currentPanel = getVisibleDateRangePickerPanel() ?? panel;
  const monthCell = findCellByText(getMonthPanelCells(currentPanel), month);
  return !!monthCell && (simulatePointerClick(getPickerCellElement(monthCell)), simulatePointerClick(monthCell), await delay(220), true);
}
async function pickDateFromPanel(input, dateValue) {
  const normalizedDate = normalizeYearMonth(dateValue);
  if (!normalizedDate || normalizedDate === "Present") return false;
  const {
    year,
    month
  } = parseYearMonth(normalizedDate);
  if (!year || !month) return false;
  scrollIntoViewIfNeeded(input);
  const inputWrapper = input.closest(".ud__input-input-wrap") || input.closest(".throne-biz-date-range-picker-input") || input;
  simulatePointerClick(inputWrapper);
  simulatePointerClick(input);
  await delay(180);
  const panel = await waitForDateRangePickerPanel();
  if (!panel || !(await selectPickerYear(panel, year))) return false;
  const currentPanel = getVisibleDateRangePickerPanel();
  return !!(currentPanel && (await selectPickerMonth(currentPanel, month))) && (await waitForCondition(() => (input.value || "").trim() === normalizedDate || null, {
    timeout: 1200,
    interval: 80,
    observeTarget: input
  }), (input.value || "").trim() === normalizedDate);
}
function setNativeChecked(input, checked) {
  const prototype = Object.getPrototypeOf(input);
  const checkedSetter = Object.getOwnPropertyDescriptor(prototype, "checked")?.set;
  if (checkedSetter) checkedSetter.call(input, checked);else input.checked = checked;
  input.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  }));
}
function clearInputValue(input) {
  if (!input || input.disabled) return false;
  if (input instanceof HTMLInputElement) {
    const inputType = (input.type || "").toLowerCase();
    if (inputType === "file" || inputType === "hidden") return false;
    if (inputType === "checkbox" || inputType === "radio") return !!input.checked && (setNativeChecked(input, false), true);
  }
  const currentValue = input.value;
  if (currentValue === "") return false;
  const prototype = Object.getPrototypeOf(input);
  const valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  if (valueSetter) valueSetter.call(input, "");else input.value = "";
  input.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  }));
  input.dispatchEvent(new FocusEvent("blur", {
    bubbles: true,
    cancelable: true
  }));
  return true;
}
function clearSelectValue(select) {
  if (!select || select.disabled) return false;
  const previousValue = select.value;
  const emptyOptionIndex = Array.from(select.options).findIndex(option => (option.value || "").trim() === "");
  if (emptyOptionIndex >= 0) select.selectedIndex = emptyOptionIndex;else select.selectedIndex = -1;
  select.dispatchEvent(new Event("input", {
    bubbles: true,
    cancelable: true
  }));
  select.dispatchEvent(new Event("change", {
    bubbles: true,
    cancelable: true
  }));
  select.dispatchEvent(new FocusEvent("blur", {
    bubbles: true,
    cancelable: true
  }));
  return previousValue !== select.value;
}
function getSelectContainer(element) {
  if (element.matches(".ud__select, .ud-select-container, .ud-select-selector")) return element;
  const closestContainer = element.closest(".ud__select, .ud-select-container");
  return closestContainer || element.querySelector(".ud__select, .ud-select-container");
}
function clearSelectedOptions(element) {
  const selectContainer = getSelectContainer(element);
  if (!selectContainer) return 0;
  let clearedCount = 0;
  const clearButton = selectContainer.querySelector(".ud__select__selector__clear, .ud-select-clear, .ud-select-selector-clear");
  if (clearButton && isElementVisible(clearButton)) {
    simulatePointerClick(clearButton);
    clearedCount += 1;
  }
  for (let i = 0; i < 30; i++) {
    const tagCloseIcon = selectContainer.querySelector(".ud__tag__close-icon, .ud-tag-close-icon") || selectContainer.querySelector('[data-icon="CloseBoldOutlined"]');
    if (!tagCloseIcon) break;
    const closeTarget = tagCloseIcon.closest("button") || tagCloseIcon.closest("span") || tagCloseIcon;
    if (!isElementVisible(closeTarget)) break;
    simulatePointerClick(closeTarget);
    clearedCount += 1;
  }
  return clearedCount;
}
function normalizeCountryName(country) {
  return (country || "").trim().toLowerCase().replace(/\s+/g, " ");
}
function getPhonePrefixForCountry(country) {
  const normalizedCountry = normalizeCountryName(country);
  return normalizedCountry && (normalizedCountry === "canada" || normalizedCountry === "united states") ? "+1" : null;
}
async function ensurePhonePrefixSelected(input, country) {
  const phonePrefix = getPhonePrefixForCountry(country);
  if (!phonePrefix) return;
  const phoneContainer = input.closest(".atsx-phone") || null;
  if (!phoneContainer) return;
  const prefixTrigger = phoneContainer.querySelector('[data-cy="phonePrefix"]') || phoneContainer.querySelector('.atsx-phone-select [role="combobox"]');
  if (!prefixTrigger) return;
  const selectedPrefix = phoneContainer.querySelector('[data-cy="selectedValue"] [data-cy-value]')?.getAttribute("data-cy-value") || phoneContainer.querySelector('[data-cy="selectedValue"]')?.textContent || "";
  if ((selectedPrefix || "").trim() !== phonePrefix) {
    simulatePointerClick(prefixTrigger);
    await delay(150);
    await clickMatchingOptionInPopups([phonePrefix, phonePrefix.replace("+", "")]);
    await delay(80);
  }
}
function isElementVisible(element) {
  if (!element) return false;
  const style = window.getComputedStyle(element);
  if (style.display === "none" || style.visibility === "hidden") return false;
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase();
}
export function shouldScrollElementIntoView(rect, viewportHeight) {
  return rect.top < 0 || rect.bottom > viewportHeight;
}
function scrollIntoViewIfNeeded(element) {
  const rect = element.getBoundingClientRect();
  if (shouldScrollElementIntoView(rect, window.innerHeight)) try {
    element.scrollIntoView({
      block: "center",
      behavior: "auto"
    });
  } catch {}
}
function simulateMouseClick(element) {
  scrollIntoViewIfNeeded(element);
  element.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true
  }));
  element.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true
  }));
  element.click();
}
function hasVisibleDropdown() {
  const dropdowns = Array.from(document.querySelectorAll('[role="listbox"],.ud__select__dropdown,.ud-select-dropdown,[class*="select-dropdown"],[class*="dropdown-menu"]'));
  return dropdowns.some(isElementVisible);
}
function isComboboxExpanded(combobox) {
  if (!combobox) return false;
  const ariaExpanded = (combobox.getAttribute("aria-expanded") || "").trim().toLowerCase();
  return ariaExpanded === "true";
}
function getComboboxElement(element) {
  return element ? (element.matches('[role="combobox"]') ? element : null) || element.closest('[role="combobox"]') : null;
}
function hasOpenDropdownFor(selector) {
  return !!selector && !!findDropdownForSelector(selector);
}
function findSelectSelector(element) {
  const candidates = [element, element?.closest(".ud-select-container, .ud__select"), document.activeElement];
  for (const candidate of candidates) {
    if (!candidate) continue;
    if (candidate.matches(".ud__select__selector, .ud-select-selector, .ud-select-arrow")) return candidate;
    const selectContainer = candidate.closest(".ud-select-container, .ud__select");
    if (!selectContainer) continue;
    const selector = selectContainer.querySelector(".ud__select__selector, .ud-select-selector, .ud-select-arrow");
    if (selector) return selector;
  }
  return null;
}
async function closeDropdown(element?) {
  const selector = findSelectSelector(element);
  const combobox = getComboboxElement(selector);
  const hasSelector = !!selector;
  const isDropdownOpen = () => hasSelector ? isComboboxExpanded(combobox) || hasOpenDropdownFor(selector) : hasVisibleDropdown();
  const activeElement = document.activeElement as HTMLElement;
  try {
    activeElement?.blur?.();
  } catch {}
  dispatchEscapeKey(activeElement);
  dispatchEscapeKey(element);
  dispatchEscapeKey(document);
  dispatchEscapeKey(window);
  await delay(60);
  if (isDropdownOpen() && (dispatchEscapeKey(document), dispatchEscapeKey(window), await delay(60), !isDropdownOpen())) return;
}
function dispatchEscapeKey(target) {
  if (target && typeof target.dispatchEvent === "function") {
    target.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true
    }));
    target.dispatchEvent(new KeyboardEvent("keyup", {
      key: "Escape",
      bubbles: true
    }));
  }
}
function clickDocumentBody() {
  const bodyElement = document.body || document.documentElement;
  if (bodyElement) {
    bodyElement.dispatchEvent(new MouseEvent("mousedown", {
      bubbles: true,
      cancelable: true
    }));
    bodyElement.dispatchEvent(new MouseEvent("mouseup", {
      bubbles: true,
      cancelable: true
    }));
    bodyElement.dispatchEvent(new MouseEvent("click", {
      bubbles: true,
      cancelable: true
    }));
  }
}
async function blurAndDismissPopup(input) {
  try {
    input.blur();
  } catch {}
  const activeElement = document.activeElement as HTMLElement;
  try {
    activeElement?.blur?.();
  } catch {}
  dispatchEscapeKey(input);
  dispatchEscapeKey(activeElement);
  dispatchEscapeKey(document);
  dispatchEscapeKey(window);
  await delay(40);
  clickDocumentBody();
  await delay(40);
  dispatchEscapeKey(document);
  dispatchEscapeKey(window);
  await delay(60);
}
function findMatchingOption(options, candidates) {
  const normalizedCandidates = candidates.map(normalizeText).filter(Boolean);
  return normalizedCandidates.length === 0 ? null : options.find(option => normalizedCandidates.includes(normalizeText(option.textContent || ""))) || options.find(optionElement => {
    const optionText = normalizeText(optionElement.textContent || "");
    return normalizedCandidates.some(candidate => isExactChoiceMatch(optionText, candidate));
  }) || null;
}
async function clickOption(option) {
  scrollIntoViewIfNeeded(option);
  option.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true
  }));
  option.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true
  }));
  option.click();
  await delay(120);
}
function getVisiblePopupContainers() {
  const containers = Array.from(document.querySelectorAll('[role="dialog"],[role="listbox"],[class*="picker"],[class*="calendar"],[class*="dropdown"],[class*="panel"],[class*="popover"],[class*="modal"]'));
  return containers.filter(isElementVisible);
}
function findDropdownForSelector(selector) {
  const getVisibleOptions = listContainer => Array.from(listContainer.querySelectorAll('.ud__select__list__item,[role="option"],li')).filter(option => isElementVisible(option) && !!(option.textContent || "").trim());
  const selectElement = selector.closest(".ud__select");
  const ownDropdowns = selectElement ? Array.from(selectElement.querySelectorAll('.ud__select__dropdown,[role="listbox"]')) : [];
  for (const ownDropdown of ownDropdowns) if (isElementVisible(ownDropdown) && getVisibleOptions(ownDropdown).length > 0) return ownDropdown;
  const selectorRect = selector.getBoundingClientRect();
  const visibleDropdowns = Array.from(document.querySelectorAll('.ud__select__dropdown,[role="listbox"]')).filter(isElementVisible);
  let bestMatch = null;
  for (const dropdown of visibleDropdowns) {
    const options = getVisibleOptions(dropdown);
    if (options.length === 0) continue;
    const dropdownRect = dropdown.getBoundingClientRect();
    const deltaX = (dropdownRect.left || 0) - (selectorRect.left || 0);
    const deltaY = (dropdownRect.top || 0) - (selectorRect.bottom || 0);
    const distance = Math.hypot(deltaX, deltaY);
    const widthDiffRatio = selectorRect.width > 0 ? Math.abs(dropdownRect.width - selectorRect.width) / selectorRect.width : 0;
    const score = distance + 200 * widthDiffRatio;
    if (!bestMatch || score < bestMatch.score) bestMatch = {
      el: dropdown,
      score
    };
  }
  return bestMatch?.el || null;
}
async function selectOptionFromDropdown(selector, candidates) {
  const candidateList = Array.isArray(candidates) ? candidates : [candidates];
  const dropdown = findDropdownForSelector(selector);
  if (!dropdown) return false;
  const options = Array.from(dropdown.querySelectorAll('.ud__select__list__item,[role="option"],li')).filter(option => isElementVisible(option) && !!(option.textContent || "").trim());
  if (options.length === 0) return false;
  const matchedOption = findMatchingOption(options, candidateList);
  return !!matchedOption && (await clickOption(matchedOption), true);
}
function simulatePointerClick(element) {
  if (!element || !isElementVisible(element)) return;
  scrollIntoViewIfNeeded(element);
  const dispatchPointerEvent = eventType => {
    if (typeof PointerEvent === "function") element.dispatchEvent(new PointerEvent(eventType, {
      bubbles: true,
      cancelable: true
    }));
  };
  dispatchPointerEvent("pointerover");
  dispatchPointerEvent("pointerenter");
  element.dispatchEvent(new MouseEvent("mouseover", {
    bubbles: true,
    cancelable: true
  }));
  element.dispatchEvent(new MouseEvent("mouseenter", {
    bubbles: true,
    cancelable: true
  }));
  dispatchPointerEvent("pointermove");
  element.dispatchEvent(new MouseEvent("mousemove", {
    bubbles: true,
    cancelable: true
  }));
  dispatchPointerEvent("pointerdown");
  element.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true
  }));
  try {
    element.focus?.();
  } catch {}
  element.dispatchEvent(new FocusEvent("focus", {
    bubbles: true,
    cancelable: true
  }));
  dispatchPointerEvent("pointerup");
  element.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true
  }));
  element.click();
}
async function clickMatchingOptionInPopups(candidates) {
  const popupContainers = getVisiblePopupContainers();
  for (const container of popupContainers) {
    const clickableElements = Array.from(container.querySelectorAll('button,[role="option"],[role="gridcell"],td,li,div,span')).filter(isElementVisible);
    const matchedElement = findMatchingOption(clickableElements, candidates);
    if (matchedElement) {
      await clickOption(matchedElement);
      return true;
    }
  }
  return false;
}
function setNativeInputValue(input, value) {
  const prototype = Object.getPrototypeOf(input);
  const valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  if (valueSetter) valueSetter.call(input, value);else input.value = value;
}
function getSelectSearchInput(selector) {
  const selectElement = selector.closest(".ud__select");
  return selector.querySelector(".ud__select__selector__search__input") || selectElement?.querySelector(".ud__select__selector__search__input") || null;
}
function getSelectedItemText(selector) {
  const selectElement = selector.closest(".ud__select");
  return selectElement ? (selectElement.querySelector(".ud__select__selector__selectItem")?.textContent || "").trim() : "";
}
function dispatchKeyPress(target, key) {
  target.dispatchEvent(new KeyboardEvent("keydown", {
    key,
    bubbles: true
  }));
  target.dispatchEvent(new KeyboardEvent("keyup", {
    key,
    bubbles: true
  }));
}
async function selectOptionByKeyboard(selector, candidates) {
  const dropdown = findDropdownForSelector(selector);
  if (!dropdown) return false;
  const listHolder = dropdown.querySelector(".rc-virtual-list-holder");
  if (!listHolder) return false;
  const listInner = listHolder.firstElementChild;
  if (!listInner) return false;
  const totalHeight = listInner.scrollHeight || listInner.offsetHeight;
  const firstItem = dropdown.querySelector(".ud__select__list__item");
  const itemHeight = firstItem?.offsetHeight || 32;
  const maxSteps = Math.ceil(totalHeight / itemHeight) + 5;
  const normalizedCandidates = candidates.map(normalizeText).filter(Boolean);
  if (normalizedCandidates.length === 0) return false;
  dispatchKeyPress(listHolder, "Home");
  await delay(40);
  for (let step = 0; step < maxSteps; step++) {
    dispatchKeyPress(listHolder, "ArrowDown");
    await delay(30);
    const activeItem = dropdown.querySelector(".ud__select__list__item-active");
    if (!activeItem) continue;
    const activeText = normalizeText(activeItem.textContent || "");
    if (!activeText) continue;
    const isMatch = normalizedCandidates.some(candidate => isExactChoiceMatch(activeText, candidate));
    if (isMatch) {
      dispatchKeyPress(listHolder, "Enter");
      await delay(120);
      return true;
    }
  }
  return false;
}
async function selectDropdownOption(selector, value, aliases = []) {
  const candidates = [value, ...aliases].map(candidate => String(candidate).trim()).filter(Boolean);
  if (candidates.length === 0) return false;
  simulateMouseClick(selector);
  await delay(180);
  const searchInput = getSelectSearchInput(selector);
  if (searchInput) {
    searchInput.focus();
    setNativeInputValue(searchInput, "");
    searchInput.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    searchInput.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(60);
    setNativeInputValue(searchInput, value);
    searchInput.dispatchEvent(new Event("input", {
      bubbles: true
    }));
    searchInput.dispatchEvent(new Event("change", {
      bubbles: true
    }));
    await delay(180);
  }
  let isSelected = await selectOptionFromDropdown(selector, candidates);
  if (!isSelected) isSelected = await clickMatchingOptionInPopups(candidates);
  if (!isSelected) isSelected = await selectOptionByKeyboard(selector, candidates);
  await closeDropdown(selector);
  const selectedText = normalizeText(getSelectedItemText(selector));
  const isSelectedTextMatch = candidates.map(normalizeText).some(normalizedCandidate => !!normalizedCandidate && isExactChoiceMatch(selectedText, normalizedCandidate));
  return isSelectedTextMatch || isSelected;
}
export async function fillSelectField(rule, value) {
  const values = Array.isArray(value) ? value.map(item => String(item)) : value == null ? [] : [String(value)];
  if (rule.$input && values.length !== 0) {
    if (rule.$input instanceof HTMLSelectElement) {
      const select = rule.$input;
      const targetText = values[0]?.trim().toLowerCase();
      if (!targetText) return;
      let matchedIndex = -1;
      for (let i = 0; i < select.options.length; i++) {
        const option = select.options[i];
        const optionText = (option.textContent || option.value || "").trim().toLowerCase();
        const optionValue = (option.value || "").trim().toLowerCase();
        if (isExactChoiceMatch(optionText, targetText) || isExactChoiceMatch(optionValue, targetText)) {
          matchedIndex = i;
          break;
        }
      }
      if (matchedIndex >= 0) {
        clearSelectValue(select);
        select.focus();
        select.selectedIndex = matchedIndex;
        select.dispatchEvent(new Event("input", {
          bubbles: true
        }));
        select.dispatchEvent(new Event("change", {
          bubbles: true
        }));
        select.blur();
        await delay(50);
      }
      return;
    }
    if (rule.$input instanceof HTMLElement) {
      const selectContainer = rule.$input.closest?.(".ud__select, .ud-select-container");
      if (selectContainer) {
        const trimmedValues = values.map(rawValue => String(rawValue).trim()).filter(Boolean);
        if (trimmedValues.length === 0) return;
        const selector = selectContainer.querySelector(".ud__select__selector, .ud-select-selector") || rule.$input;
        await closeDropdown(selector);
        let hasSelected = false;
        for (const optionLabel of trimmedValues) {
          const isSelected = await selectDropdownOption(selector, optionLabel);
          if (isSelected) hasSelected = true;
          await delay(80);
        }
        if (!hasSelected) return;
        for (const retryLabel of (clearSelectedOptions(selectContainer), await delay(60), await closeDropdown(selector), trimmedValues)) {
          await selectDropdownOption(selector, retryLabel);
          await delay(80);
        }
        return;
      }
      const targetValue = values[0]?.trim();
      if (!targetValue || values.length !== 1) return false;
      const combobox = rule.$input.getAttribute("role") === "combobox" ? rule.$input : rule.$input.querySelector('[role="combobox"]');
      const trigger = combobox || rule.$input;
      if (!isElementEnabled(trigger)) return false;
      const selectWrapper = trigger.closest(".atsx-select") || rule.$input;
      trigger.click();
      await delay(150);
      const listboxId = trigger.getAttribute("aria-controls") || "";
      const listbox = listboxId ? document.getElementById(listboxId) : document.querySelector('[role="listbox"]');
      if (!listbox) return false;
      const matchedOptions = Array.from(listbox.querySelectorAll('[role="option"], li')).filter(optionElement => isExactChoiceMatch(optionElement.textContent || "", targetValue));
      if (matchedOptions.length !== 1 || !isElementEnabled(matchedOptions[0]) || (await clickOption(matchedOptions[0]), await delay(100), !isElementEnabled(trigger))) return false;
      const searchField = selectWrapper.querySelector("input.atsx-select-search__field");
      const selectionItem = selectWrapper.querySelector(".atsx-select-selection-item, .atsx-select-selection-selected-value");
      return selectionItem ? isExactChoiceMatch(selectionItem.textContent || "", targetValue) : !!(searchField && isExactChoiceMatch(searchField.value, targetValue) || matchedOptions[0].isConnected && matchedOptions[0].getAttribute("aria-selected") === "true");
    }
  }
}
export async function fillCheckboxField(rule, value) {
  const values = (Array.isArray(value) ? value : [value]).map(item => String(item ?? "").trim()).filter(Boolean);
  const checkboxes = rule.$checkboxs || [];
  if (!values.length || !checkboxes.length || checkboxes.length === 1 && !isElementEnabled(checkboxes[0])) return false;
  const targetCheckboxes = new Set();
  const lowerValues = values.map(text => text.toLowerCase());
  if (checkboxes.length === 1 && lowerValues.every(lowerValue => ["true", "yes", "y", "1", "false", "no", "n", "0"].includes(lowerValue))) {
    const hasTruthy = lowerValues.some(truthyCandidate => ["true", "yes", "y", "1"].includes(truthyCandidate));
    const hasFalsy = lowerValues.some(falsyCandidate => ["false", "no", "n", "0"].includes(falsyCandidate));
    if (hasTruthy && hasFalsy) return false;
    if (hasTruthy) targetCheckboxes.add(checkboxes[0]);
  } else for (const answer of values) {
    const matchedCheckboxes = checkboxes.filter(checkbox => isExactChoiceMatch(answer, checkbox.closest("label")?.textContent || checkbox.value));
    if (matchedCheckboxes.length !== 1) return false;
    targetCheckboxes.add(matchedCheckboxes[0]);
  }
  if (Array.from(targetCheckboxes).some(targetCheckbox => !isElementEnabled(targetCheckbox)) || checkboxes.some(checkboxInput => checkboxInput.checked !== targetCheckboxes.has(checkboxInput) && !isElementEnabled(checkboxInput))) return false;
  for (const checkboxElement of checkboxes) if (checkboxElement.checked !== targetCheckboxes.has(checkboxElement)) {
    if (!isElementEnabled(checkboxElement)) return false;
    checkboxElement.click();
  }
  await delay(100);
  return checkboxes.every(checkedCheckbox => checkedCheckbox.isConnected !== false && checkedCheckbox.checked === targetCheckboxes.has(checkedCheckbox)) && Array.from(targetCheckboxes).every(isElementEnabled);
}
export async function fillRadioGroupFiled(rule, value) {
  const values = (Array.isArray(value) ? value : [value]).map(item => String(item ?? "").trim()).filter(Boolean);
  if (!values.length) return false;
  const radioContainer = rule.$radioParent || rule.$label || document.body;
  const radios = getOrderedNodesSafe('.//input[@type="radio"]', radioContainer);
  const matchedRadios = new Set();
  for (const answer of values) {
    const matchedRadio = findExactChoice(radios, answer, radio => document.querySelector(`label[for="${radio.id}"]`)?.textContent || radio.value, radioInput => radioInput.value);
    if (!matchedRadio) return false;
    matchedRadios.add(matchedRadio);
  }
  if (matchedRadios.size !== 1) return false;
  const targetRadio = Array.from(matchedRadios)[0];
  return !!isElementEnabled(targetRadio) && (targetRadio.checked || targetRadio.click(), await delay(100), isElementEnabled(targetRadio) && targetRadio.checked);
}
export async function uploadResume(resumeInfo, updateProgress, updateFilledProgress) {
  const fileInput = getFirstOrderedNodeSafe('.//input[@type="file" and (contains(@accept, "pdf") or contains(@accept, ".pdf") or not(@accept))]') || document.querySelector('input[type="file"]');
  if (fileInput) await uploadFiles(fileInput, await fetchPdfAsBlob(resumeInfo), updateProgress, updateFilledProgress, "Resume/CV");
}
export async function removeResume() {
  const deleteButton = (Array.from(document.querySelectorAll(".uploadFile-loadedOperates .uploadFile-loadedOperate")).find(operateButton => (operateButton.textContent || "").trim().toLowerCase() === "delete") || null) as HTMLButtonElement;
  if (deleteButton) {
    deleteButton.click();
    await delay(200);
  }
}

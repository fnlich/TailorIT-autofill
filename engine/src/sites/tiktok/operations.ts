import { findExactChoice, isExactChoiceMatch } from "../../fill/methods/choice-match";
import { fillDefaultInputField } from "../../fill/crawler/utils/input";
import { fetchPdfAsBlob } from "../../fill/methods/answer";
import { uploadFiles } from "../../fill/methods/dom";
import { waitForCondition } from "../../fill/methods/observer";
import { getOrderedNodesSafe, getFirstOrderedNodeSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { ensureTikTokFullMonth, parseTikTokYearMonthForDisplay } from "./date-utils";
import { isTikTokUsdsPrivacyPolicy } from "./navigation";
import { getEducationRules, getExperienceRules, getTikTokUsdsDateRangeInputs } from "./rules";
import { EDUCATION_SECTION_KEYWORDS, WORK_EXPERIENCE_SECTION_KEYWORD_GROUPS, PERIOD_MONTH_PANEL_SELECTOR, PERIOD_MONTH_PANEL_LIST_SELECTOR, PERIOD_MONTH_PANEL_LIST_ITEM_SELECTOR } from "../../constants/sites/shared";
import { OTHERS_FIELD_LABEL_KEYWORDS, FIND_EMPTY_SECTION_ADD_BUTTONS_SELECTORS, ALLOWED_TITLES, FIND_SECTION_BY_KEYWORDS_SELECTORS } from "../../constants/sites/tiktok";
export async function preFillForm() {
  await clickAddAllFormSections();
  await delay(200);
}
export async function clickAddExperienceSection() {
  const addButtons = findEmptySectionAddButtons();
  const workExperienceAddButton = addButtons.find(button => getSectionTitle(button).includes("work experience"));
  if (workExperienceAddButton) await expandSection(workExperienceAddButton);
}
export async function clickAddAllFormSections() {
  const addButtons = findEmptySectionAddButtons();
  console.debug(`[tiktok][prefill] discovered ${addButtons.length} empty section Add button(s)`);
  if (addButtons.length !== 0) for (const addButton of addButtons) if (shouldExpandSection(addButton)) await expandSection(addButton);
}
function findEmptySectionAddButtons() {
  const buttons = FIND_EMPTY_SECTION_ADD_BUTTONS_SELECTORS.flatMap(selector => Array.from(document.querySelectorAll(selector)));
  return Array.from(new Set(buttons)).filter(button => (button.textContent || "").trim().toLowerCase().includes("add"));
}
function getSectionContainer(addButton) {
  return addButton.closest('[class*="applyFormModuleWrapper__"]') || addButton.closest('[class*="createFormSection__"]');
}
function getSectionTitle(addButton) {
  const sectionContainer = getSectionContainer(addButton);
  const titleText = sectionContainer?.querySelector(".applyFormModuleWrapper-text")?.textContent || sectionContainer?.querySelector(".applyFormModuleWrapper-title")?.textContent || sectionContainer?.querySelector(".createFormSection-title")?.textContent || sectionContainer?.querySelector(".createFormSection-text")?.textContent || "";
  return titleText.trim().toLowerCase().replace(/[-_]+/g, " ").replace(/\s+/g, " ");
}
function isOptionalExperienceSection(addButton) {
  const sectionTitle = getSectionTitle(addButton);
  return !!(sectionTitle.includes("internship") && sectionTitle.includes("experience") || sectionTitle.includes("project") && sectionTitle.includes("experience") || sectionTitle.includes("work samples") || sectionTitle.includes("honors and awards"));
}
function shouldExpandSection(addButton) {
  const sectionTitle = getSectionTitle(addButton);
  return !!(ALLOWED_TITLES.some(allowedTitle => sectionTitle === allowedTitle) || ALLOWED_TITLES.some(allowedTitle => sectionTitle.includes(allowedTitle))) || (isOptionalExperienceSection(addButton), false);
}
async function expandSection(addButton) {
  const sectionContainer = getSectionContainer(addButton);
  const sectionTitle = getSectionTitle(addButton) || "unknown";
  const controlsBefore = sectionContainer ? sectionContainer.querySelectorAll("input, select, textarea").length : null;
  const documentControlsBefore = document.querySelectorAll("input, select, textarea").length;
  console.debug(`[tiktok][prefill] expanding "${sectionTitle}", section controls before=${controlsBefore ?? "n/a"}`);
  try {
    addButton.scrollIntoView({
      block: "center",
      behavior: "auto"
    });
  } catch {}
  addButton.click();
  const didRender = await waitForCondition(() => {
    if (sectionContainer && controlsBefore !== null) {
      const controlsNow = sectionContainer.querySelectorAll("input, select, textarea").length;
      return controlsNow > controlsBefore;
    }
    return document.querySelectorAll("input, select, textarea").length > documentControlsBefore;
  }, {
    timeout: 2000,
    interval: 100,
    observeTarget: sectionContainer || document.body
  });
  if (didRender) {
    const controlsAfter = sectionContainer ? sectionContainer.querySelectorAll("input, select, textarea").length : document.querySelectorAll("input, select, textarea").length;
    console.debug(`[tiktok][prefill] "${sectionTitle}" rendered, controls after=${controlsAfter}`);
  } else console.warn(`[tiktok][prefill] "${sectionTitle}" did not render fields within 2000ms`);
}
export function countEducationSections() {
  return getEducationRules().length;
}
export function countEmploymentSections() {
  return getExperienceRules().length;
}
function findSectionByKeywords(keywordGroups) {
  const sections = Array.from(new Set(FIND_SECTION_BY_KEYWORDS_SELECTORS.flatMap(selector => Array.from(document.querySelectorAll(selector)))));
  for (const keywords of keywordGroups) {
    const matchedSection = sections.find(section => {
      const titleText = section.querySelector(".applyFormModuleWrapper-text")?.textContent || section.querySelector(".applyFormModuleWrapper-title")?.textContent || section.querySelector(".createFormSection-text")?.textContent || section.querySelector(".createFormSection-title")?.textContent || "";
      const normalizedTitle = (titleText || "").trim().toLowerCase();
      return keywords.every(keyword => normalizedTitle.includes(keyword));
    });
    if (matchedSection) return matchedSection;
  }
  return null;
}
function findSectionAddButton(section) {
  const arrayCardAddButton = section.querySelector('[class*="apply-form-array-card-add"]');
  if (arrayCardAddButton) return arrayCardAddButton;
  const formOperateAddButton = section.querySelector(".formOperate-addBtn");
  if (formOperateAddButton) return formOperateAddButton;
  const createSectionAddButton = section.querySelector(".createFormSection-addBtn");
  if (createSectionAddButton) return createSectionAddButton;
  const udButtons = Array.from(section.querySelectorAll("button.ud__button"));
  const iconAddButton = udButtons.find(button => {
    const hasAddIcon = !!button.querySelector('[data-icon="AddOutlined"]');
    const buttonText = (button.textContent || "").trim().toLowerCase();
    return hasAddIcon && buttonText === "add";
  });
  return iconAddButton || null;
}
export async function addEducationSection(targetCount) {
  if (targetCount <= 0) return;
  const educationSection = findSectionByKeywords([EDUCATION_SECTION_KEYWORDS]);
  if (educationSection) while (countEducationSections() < targetCount) {
    const addButton = findSectionAddButton(educationSection);
    if (!addButton) return;
    await expandSection(addButton);
    await delay(200);
  }
}
export async function addEmploymentSection(targetCount) {
  if (targetCount <= 0) return;
  const employmentSection = findSectionByKeywords(WORK_EXPERIENCE_SECTION_KEYWORD_GROUPS);
  if (employmentSection) while (countEmploymentSections() < targetCount) {
    const addButton = findSectionAddButton(employmentSection);
    if (!addButton) return;
    await expandSection(addButton);
    await delay(200);
  }
}
function getVisibleMonthPanel() {
  const panels = document.querySelectorAll(PERIOD_MONTH_PANEL_SELECTOR);
  for (const panel of panels) {
    const rect = panel.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return panel;
  }
  return panels[0] ?? null;
}
function selectPanelListItem(list, dataCyValue) {
  const listItem = list.querySelector(`${PERIOD_MONTH_PANEL_LIST_ITEM_SELECTOR}[data-cy="${dataCyValue}"]`);
  if (!listItem) return false;
  listItem.scrollIntoView({
    block: "center",
    behavior: "auto"
  });
  const scrollContainer = list.closest(".scrollbar-container") ?? list;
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
  const picker = hiddenInput.closest(".atsx-date-picker-period-month");
  if (!picker) return false;
  const hasStart = dateRange.start != null && String(dateRange.start).trim() !== "";
  const hasEnd = dateRange.end != null && String(dateRange.end).trim() !== "";
  if (!hasStart && !hasEnd) return false;
  const startMonth = ensureTikTokFullMonth(hasStart ? dateRange.start : null);
  const endMonth = dateRange.end && String(dateRange.end).trim().toLowerCase() === "present" ? "Present" : ensureTikTokFullMonth(hasEnd ? dateRange.end ?? null : null);
  const startParts = parseTikTokYearMonthForDisplay(startMonth);
  const rawEnd = hasEnd ? String(dateRange.end ?? "").trim() : "";
  const isYearOnlyEnd = /^(?:19|20)\d{2}$/.test(rawEnd);
  const endParts = endMonth === "Present" ? {
    year: "Present",
    month: ""
  } : isYearOnlyEnd ? {
    year: rawEnd,
    month: ""
  } : parseTikTokYearMonthForDisplay(endMonth);
  scrollIntoCenter(picker);
  await delay(150);
  const rangeLabels = Array.from(picker.querySelectorAll(".atsx-date-picker-period-month-label"));
  if (rangeLabels.length < 2) return false;
  const selectYearMonth = async (year, month) => {
    if (!year) return false;
    const monthPanel = getVisibleMonthPanel();
    if (!monthPanel) return false;
    const panelLists = Array.from(monthPanel.querySelectorAll(PERIOD_MONTH_PANEL_LIST_SELECTOR));
    if (panelLists.length < 2) return false;
    const yearList = panelLists[0];
    const monthList = panelLists[1];
    return !!selectPanelListItem(yearList, year) && (await delay(180), (!month || !!selectPanelListItem(monthList, month)) && (await delay(180), true));
  };
  if (hasStart) {
    rangeLabels[0].click();
    await delay(350);
    const startSelected = await selectYearMonth(startParts.year, startParts.month);
    if (!startSelected) return false;
    await delay(150);
  }
  if (hasEnd) {
    rangeLabels[1].click();
    await delay(350);
    if (endMonth === "Present") {
      const endPanel = getVisibleMonthPanel();
      const presentItemByDataCy = endPanel?.querySelector(`${PERIOD_MONTH_PANEL_LIST_ITEM_SELECTOR}[data-cy="present"]`);
      const presentItemByText = presentItemByDataCy ? null : Array.from(endPanel?.querySelectorAll(PERIOD_MONTH_PANEL_LIST_ITEM_SELECTOR) ?? []).find(item => (item.textContent || "").trim() === "Present");
      const presentItem = (presentItemByDataCy ?? presentItemByText) as HTMLElement;
      if (!presentItem) return false;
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
    } else {
      const endSelected = await selectYearMonth(endParts.year, endParts.month);
      if (!endSelected) return false;
    }
    await delay(150);
  }
  await closeDropdown();
  return true;
}
async function fillUsdsDateRange(input, dateRange) {
  const rangeInputs = getTikTokUsdsDateRangeInputs(input);
  if (rangeInputs.length < 2) return false;
  const [startInput, endInput] = rangeInputs;
  const startValue = String(dateRange.start || "").trim();
  const endValue = String(dateRange.end || "").trim();
  return (!!startValue || !!endValue) && (startValue && (await fillDefaultInputField(startInput, startValue)), endValue && (await fillDefaultInputField(endInput, endValue)), await closeUsdsDatePicker(endValue ? endInput : startInput), true);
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
function clickOutside() {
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
async function closeUsdsDatePicker(input) {
  console.debug("[tiktok][date] closing USDS date picker after range write");
  try {
    input.blur();
  } catch {}
  const focusedElement = document.activeElement as HTMLElement;
  try {
    focusedElement?.blur?.();
  } catch {}
  const windowTarget = typeof window === "undefined" ? null : window;
  dispatchEscapeKey(input);
  dispatchEscapeKey(focusedElement);
  dispatchEscapeKey(document);
  dispatchEscapeKey(windowTarget);
  await delay(40);
  clickOutside();
  await delay(40);
  dispatchEscapeKey(document);
  dispatchEscapeKey(windowTarget);
  await delay(60);
  console.debug("[tiktok][date] USDS date picker close sequence completed");
}
export async function fillInputTextField(input, value) {
  if (!input) return false;
  if (input instanceof HTMLInputElement && typeof value === "object" && value !== null && !Array.isArray(value) && (value.start !== undefined || value.end !== undefined) && input.classList.contains("atsx-date-picker-period-hidden-input")) return fillPeriodMonthPicker(input, value);
  if (input instanceof HTMLInputElement && typeof value === "object" && value !== null && !Array.isArray(value) && (value.start !== undefined || value.end !== undefined)) {
    const filledRange = await fillUsdsDateRange(input, value);
    if (filledRange) return true;
  }
  const textValue = typeof value === "object" ? value.start : value;
  await fillDefaultInputField(input, textValue);
  await delay(50);
  return true;
}
function isVisible(element) {
  if (!element) return false;
  const computedStyle = window.getComputedStyle(element);
  if (computedStyle.display === "none" || computedStyle.visibility === "hidden") return false;
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase();
}
function scrollIntoCenter(element) {
  try {
    element.scrollIntoView({
      block: "center",
      behavior: "auto"
    });
  } catch {}
}
function simulateClick(element) {
  scrollIntoCenter(element);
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
async function closeDropdown() {
  document.dispatchEvent(new KeyboardEvent("keydown", {
    key: "Escape",
    bubbles: true
  }));
  document.dispatchEvent(new KeyboardEvent("keyup", {
    key: "Escape",
    bubbles: true
  }));
  await delay(80);
}
function findOptionByText(options, text) {
  const normalizedText = normalizeText(text);
  return normalizedText && findExactChoice(options, text, option => option.textContent) || null;
}
async function clickOption(option) {
  scrollIntoCenter(option);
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
function findSelectDropdown(trigger) {
  const selectRoot = trigger.closest(".ud__select");
  const ownDropdown = selectRoot?.querySelector(".ud__select__dropdown");
  if (ownDropdown && isVisible(ownDropdown)) return ownDropdown;
  const triggerRect = trigger.getBoundingClientRect();
  const visibleDropdowns = Array.from(document.querySelectorAll(".ud__select__dropdown")).filter(isVisible);
  let bestMatch = null;
  for (const dropdown of visibleDropdowns) {
    const listItems = dropdown.querySelectorAll(".ud__select__list__item");
    if (!listItems || listItems.length === 0) continue;
    const dropdownRect = dropdown.getBoundingClientRect();
    const deltaX = (dropdownRect.left || 0) - (triggerRect.left || 0);
    const deltaY = (dropdownRect.top || 0) - (triggerRect.bottom || 0);
    const distance = Math.hypot(deltaX, deltaY);
    const widthDiffRatio = triggerRect.width > 0 ? Math.abs(dropdownRect.width - triggerRect.width) / triggerRect.width : 0;
    const score = distance + 200 * widthDiffRatio;
    if (!bestMatch || score < bestMatch.score) bestMatch = {
      el: dropdown,
      score
    };
  }
  return bestMatch?.el || null;
}
async function selectDropdownOption(trigger, optionText) {
  const dropdown = findSelectDropdown(trigger);
  if (!dropdown) return false;
  const listItems = Array.from(dropdown.querySelectorAll(".ud__select__list__item")).filter(isVisible);
  if (listItems.length === 0) return false;
  const matchedItem = findOptionByText(listItems, optionText);
  return !!matchedItem && (await clickOption(matchedItem), true);
}
export async function fillSelectField(field, value) {
  const values = Array.isArray(value) ? value.map(item => String(item)) : value == null ? [] : [String(value)];
  if (field.$input && values.length !== 0) {
    if (field.$input instanceof HTMLSelectElement) {
      const selectElement = field.$input;
      const firstValue = values[0]?.trim().toLowerCase();
      if (!firstValue) return;
      const options = Array.from(selectElement.options);
      const matchedOption = findExactChoice(options, values[0], option => option.textContent, option => option.value);
      const optionIndex = matchedOption ? options.indexOf(matchedOption) : -1;
      if (optionIndex >= 0) {
        selectElement.focus();
        selectElement.selectedIndex = optionIndex;
        selectElement.dispatchEvent(new Event("input", {
          bubbles: true
        }));
        selectElement.dispatchEvent(new Event("change", {
          bubbles: true
        }));
        selectElement.blur();
        await delay(50);
      }
      return;
    }
    if (field.$input instanceof HTMLElement) {
      const udSelect = field.$input.closest?.(".ud__select");
      if (udSelect) {
        const selectValues = values.map(item => String(item).trim()).filter(Boolean);
        if (selectValues.length === 0) return;
        for (const selectValue of (simulateClick(field.$input), await delay(200), selectValues)) {
          await selectDropdownOption(field.$input, selectValue);
          await delay(120);
        }
        await closeDropdown();
        return;
      }
      const searchText = values[0]?.trim();
      if (!searchText) return;
      const combobox = field.$input.getAttribute("role") === "combobox" ? field.$input : field.$input.querySelector('[role="combobox"]');
      const searchInput = field.$input.querySelector("input.atsx-select-search__field") || combobox?.querySelector("input.atsx-select-search__field");
      combobox?.click();
      await delay(150);
      if (searchInput) {
        searchInput.focus();
        searchInput.value = "";
        searchInput.dispatchEvent(new Event("input", {
          bubbles: true
        }));
        await delay(50);
        searchInput.value = searchText;
        searchInput.dispatchEvent(new Event("input", {
          bubbles: true
        }));
        searchInput.dispatchEvent(new Event("change", {
          bubbles: true
        }));
        await delay(200);
      }
      const listboxId = combobox?.getAttribute("aria-controls") || "";
      const listbox = listboxId ? document.getElementById(listboxId) : document.querySelector('[role="listbox"]');
      if (!listbox) {
        await closeDropdown();
        return false;
      }
      {
        const candidates = Array.from(listbox.querySelectorAll('[role="option"], li, div')).filter(candidate => (candidate.textContent || "").trim());
        const isPhoneCountryCode = normalizeText(field.label) === "phone country code";
        const matchedOption = findOptionByText(candidates, searchText);
        if (isPhoneCountryCode) console.debug(`[tiktok][phone] ATSX country-code exact match=${!!matchedOption} candidates=${candidates.length}`);
        if (!matchedOption || matchedOption.getAttribute("aria-disabled") === "true") {
          await closeDropdown();
          return false;
        }
        await clickOption(matchedOption);
      }
      return;
    }
  }
}
export async function fillCheckboxField(field, value) {
  const values = Array.isArray(value) ? value.map(item => String(item)) : value == null ? [] : [String(value)];
  if (!field.$checkboxs || field.$checkboxs.length === 0 || values.length === 0) return false;
  const checkboxes = Array.from(field.$checkboxs);
  const areCheckboxesUsable = () => checkboxes.every(checkbox => checkbox.isConnected && !checkbox.matches(":disabled") && checkbox.getAttribute("aria-disabled") !== "true");
  if (!areCheckboxesUsable()) return false;
  const normalizedValues = values.map(item => item.trim().toLowerCase()).filter(Boolean);
  const hasTruthyValue = normalizedValues.some(normalizedValue => ["true", "yes", "y", "1"].includes(normalizedValue));
  const hasFalsyValue = normalizedValues.some(normalizedValue => ["false", "no", "n", "0"].includes(normalizedValue));
  if (normalizedValues.length === 0 || checkboxes.length === 1 && hasTruthyValue && hasFalsyValue) return false;
  const matchedCheckboxes = normalizedValues.map(normalizedValue => findExactChoice(checkboxes, normalizedValue, checkbox => checkbox.closest("label")?.textContent?.trim() || (checkboxes.length === 1 && field.options?.length === 1 ? field.options[0] : checkbox.value)));
  const isBooleanToggle = checkboxes.length === 1 && (hasTruthyValue || hasFalsyValue) && normalizedValues.every(normalizedValue => ["true", "yes", "y", "1", "false", "no", "n", "0"].includes(normalizedValue));
  if (isBooleanToggle && hasFalsyValue && isTikTokUsdsPrivacyPolicy(field.label, checkboxes[0].ownerDocument?.location)) return checkboxes[0].checked;
  if (!isBooleanToggle && matchedCheckboxes.some(matchedCheckbox => !matchedCheckbox)) return false;
  const checkboxesToCheck = new Set(isBooleanToggle ? hasTruthyValue ? checkboxes : [] : matchedCheckboxes);
  for (const checkbox of checkboxes) {
    if (!areCheckboxesUsable()) return false;
    const shouldCheck = checkboxesToCheck.has(checkbox);
    if (shouldCheck !== checkbox.checked) {
      checkbox.click();
      await delay(50);
    }
  }
  await delay(100);
  return areCheckboxesUsable() && checkboxes.every(checkbox => checkbox.checked === checkboxesToCheck.has(checkbox));
}
export async function fillRadioGroupFiled(field, value) {
  const values = Array.isArray(value) ? value.map(item => String(item)) : value == null ? [] : [String(value)];
  const targetValue = values[0]?.trim().toLowerCase();
  if (!targetValue) return;
  const container = field.$radioParent || field.$label || document.body;
  const radios = getOrderedNodesSafe('.//input[@type="radio"]', container);
  for (const radio of radios) {
    const radioLabel = document.querySelector(`label[for="${radio.id}"]`);
    const labelText = (radioLabel?.textContent || radio.value || "").trim().toLowerCase();
    const isMatch = isExactChoiceMatch(labelText, targetValue);
    if (isMatch) {
      if (!radio.checked) {
        radio.click();
        await delay(50);
      }
      return;
    }
  }
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const fileInput = getFirstOrderedNodeSafe('.//input[@type="file" and (contains(@accept, "pdf") or contains(@accept, ".pdf") or not(@accept))]') || document.querySelector('input[type="file"]');
  if (fileInput) await uploadFiles(fileInput, await fetchPdfAsBlob(resumeInfo), updateFieldRequiredStatus, updateFilledProgress, "Resume/CV");
}
function getFormItemLabel(formItem) {
  const labelElement = formItem.querySelector(".ud-formily-item-label-content") || formItem.querySelector(".ud-formily-item-label");
  return (labelElement?.textContent || "").replace(/\*+\s*$/g, "").trim().replace(/\s+/g, " ");
}
function findAnswerForLabel(answers, label) {
  const normalizedLabel = normalizeText(label);
  if (normalizedLabel) {
    for (const [answerLabel, answer] of Object.entries(answers)) if (normalizeText(answerLabel) === normalizedLabel || normalizeText(answerLabel).includes(normalizedLabel) || normalizedLabel.includes(normalizeText(answerLabel))) return answer;
  }
}
export async function fillOthersConditionalFields(answers) {
  if (!answers || typeof answers !== "object") return;
  const hasConditionalFields = await waitForCondition(() => {
    const formItems = Array.from(document.querySelectorAll(".ud-formily-item"));
    return formItems.some(formItem => {
      const label = getFormItemLabel(formItem);
      return OTHERS_FIELD_LABEL_KEYWORDS.some(keyword => normalizeText(label).includes(keyword));
    });
  }, {
    timeout: 2500,
    interval: 150,
    observeTarget: document.body
  });
  if (!hasConditionalFields) return;
  await delay(200);
  const formItems = Array.from(document.querySelectorAll(".ud-formily-item"));
  for (const formItem of formItems) {
    const label = getFormItemLabel(formItem);
    const isConditionalField = OTHERS_FIELD_LABEL_KEYWORDS.some(keyword => normalizeText(label).includes(keyword));
    if (!isConditionalField) continue;
    const answer = findAnswerForLabel(answers, label);
    if (answer == null) continue;
    const selectSelector = formItem.querySelector(".ud__select .ud__select__selector");
    if (selectSelector) {
      const answerValues = Array.isArray(answer) ? answer.map(item => String(item).trim()).filter(Boolean) : [String(answer).trim()].filter(Boolean);
      if (answerValues.length === 0) continue;
      for (const answerValue of (simulateClick(selectSelector), await delay(200), answerValues)) {
        await selectDropdownOption(selectSelector, answerValue);
        await delay(120);
      }
      await closeDropdown();
      continue;
    }
    const nativeInput = formItem.querySelector("input.ud__native-input");
    if (nativeInput) {
      const textValue = Array.isArray(answer) ? answer[0] : answer;
      if (textValue == null || textValue === "") continue;
      await fillDefaultInputField(nativeInput, String(textValue));
      await delay(80);
    }
  }
}
export async function removeResume() {
  const deleteButton = (Array.from(document.querySelectorAll(".uploadFile-loadedOperates .uploadFile-loadedOperate")).find(operateButton => (operateButton.textContent || "").trim().toLowerCase() === "delete") || null) as HTMLButtonElement;
  if (deleteButton) {
    deleteButton.click();
    await delay(200);
  }
}

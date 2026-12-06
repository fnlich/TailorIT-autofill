var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "preFillForm", () => preFillForm),
  parcelHelpers.export(exports, "clickAddExperienceSection", () => clickAddExperienceSection),
  parcelHelpers.export(exports, "clickAddAllFormSections", () => clickAddAllFormSections),
  parcelHelpers.export(exports, "countEducationSections", () => countEducationSections),
  parcelHelpers.export(exports, "countEmploymentSections", () => countEmploymentSections),
  parcelHelpers.export(exports, "addEducationSection", () => addEducationSection),
  parcelHelpers.export(exports, "addEmploymentSection", () => addEmploymentSection),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioGroupFiled", () => fillRadioGroupFiled),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(
    exports,
    "fillOthersConditionalFields",
    () => fillOthersConditionalFields
  ),
  parcelHelpers.export(exports, "removeResume", () => removeResume);
var _choiceMatch = require("../../methods/choice-match"),
  _input = require("~contents/crawler/utils/input"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _observer = require("~contents/methods/observer"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _dateUtils = require("./date-utils"),
  _navigation = require("./navigation"),
  _rules = require("./rules");
let EDUCATION_SECTION_KEYWORDS = ["education"],
  EMPLOYMENT_SECTION_KEYWORD_GROUPS = [["work", "experience"]];
async function preFillForm() {
  await clickAddAllFormSections(), await (0, _delay.delay)(200)
}
async function clickAddExperienceSection() {
  let addButtons = findEmptySectionAddButtons(),
    workExperienceAddButton = addButtons.find(button => getSectionTitle(button).includes("work experience"));
  workExperienceAddButton && await expandSection(workExperienceAddButton)
}
async function clickAddAllFormSections() {
  let addButtons = findEmptySectionAddButtons();
  if (console.debug(`[tiktok][prefill] discovered ${addButtons.length} empty section Add button(s)`),
    0 !== addButtons.length)
    for (let addButton of addButtons)
      shouldExpandSection(addButton) && await expandSection(addButton)
}
function findEmptySectionAddButtons() {
  let selectors = [".createFormSection-addBtn", '[class*="apply-form-array-card-add"]'],
    buttons = selectors.flatMap(selector => Array.from(document.querySelectorAll(selector)));
  return Array.from(new Set(buttons))
    .filter(button => (button.textContent || "").trim().toLowerCase().includes("add"))
}
function getSectionContainer(addButton) {
  return addButton.closest('[class*="applyFormModuleWrapper__"]') || addButton.closest('[class*="createFormSection__"]')
}
function getSectionTitle(addButton) {
  let sectionContainer = getSectionContainer(addButton),
    titleText = sectionContainer?.querySelector(".applyFormModuleWrapper-text")?.textContent
      || sectionContainer?.querySelector(".applyFormModuleWrapper-title")?.textContent
      || sectionContainer?.querySelector(".createFormSection-title")?.textContent
      || sectionContainer?.querySelector(".createFormSection-text")?.textContent
      || "";
  return titleText.trim().toLowerCase().replace(/[-_]+/g, " ").replace(/\s+/g, " ")
}
function isOptionalExperienceSection(addButton) {
  let sectionTitle = getSectionTitle(addButton);
  return !!(sectionTitle.includes("internship") && sectionTitle.includes("experience")
    || sectionTitle.includes("project") && sectionTitle.includes("experience")
    || sectionTitle.includes("work samples")
    || sectionTitle.includes("honors and awards"))
}
function shouldExpandSection(addButton) {
  let sectionTitle = getSectionTitle(addButton),
    allowedTitles = ["work experience", "language skills", "self introduction", "sns"];
  return !!(allowedTitles.some(allowedTitle => sectionTitle === allowedTitle)
      || allowedTitles.some(allowedTitle => sectionTitle.includes(allowedTitle)))
    || (isOptionalExperienceSection(addButton), false)
}
async function expandSection(addButton) {
  let sectionContainer = getSectionContainer(addButton),
    sectionTitle = getSectionTitle(addButton) || "unknown",
    controlsBefore = sectionContainer ? sectionContainer.querySelectorAll("input, select, textarea").length : null,
    documentControlsBefore = document.querySelectorAll("input, select, textarea").length;
  console.debug(`[tiktok][prefill] expanding "${sectionTitle}", section controls before=${controlsBefore ?? "n/a"}`);
  try {
    addButton.scrollIntoView({ block: "center", behavior: "auto" })
  } catch {}
  addButton.click();
  let didRender = await (0, _observer.waitForCondition)(
    () => {
      if (sectionContainer && null !== controlsBefore) {
        let controlsNow = sectionContainer.querySelectorAll("input, select, textarea").length;
        return controlsNow > controlsBefore
      }
      return document.querySelectorAll("input, select, textarea").length > documentControlsBefore
    },
    { timeout: 2e3, interval: 100, observeTarget: sectionContainer || document.body }
  );
  if (didRender) {
    let controlsAfter = sectionContainer
      ? sectionContainer.querySelectorAll("input, select, textarea").length
      : document.querySelectorAll("input, select, textarea").length;
    console.debug(`[tiktok][prefill] "${sectionTitle}" rendered, controls after=${controlsAfter}`)
  } else
    console.warn(`[tiktok][prefill] "${sectionTitle}" did not render fields within 2000ms`)
}
function countEducationSections() {
  return (0, _rules.getEducationRules)().length
}
function countEmploymentSections() {
  return (0, _rules.getExperienceRules)().length
}
function findSectionByKeywords(keywordGroups) {
  let selectors = ['[class*="applyFormModuleWrapper__"]', '[class*="createFormSection__"]'],
    sections = Array.from(new Set(selectors.flatMap(selector => Array.from(document.querySelectorAll(selector)))));
  for (let keywords of keywordGroups) {
    let matchedSection = sections.find(section => {
      let titleText = section.querySelector(".applyFormModuleWrapper-text")?.textContent
          || section.querySelector(".applyFormModuleWrapper-title")?.textContent
          || section.querySelector(".createFormSection-text")?.textContent
          || section.querySelector(".createFormSection-title")?.textContent
          || "",
        normalizedTitle = (titleText || "").trim().toLowerCase();
      return keywords.every(keyword => normalizedTitle.includes(keyword))
    });
    if (matchedSection) return matchedSection
  }
  return null
}
function findSectionAddButton(section) {
  let arrayCardAddButton = section.querySelector('[class*="apply-form-array-card-add"]');
  if (arrayCardAddButton) return arrayCardAddButton;
  let formOperateAddButton = section.querySelector(".formOperate-addBtn");
  if (formOperateAddButton) return formOperateAddButton;
  let createSectionAddButton = section.querySelector(".createFormSection-addBtn");
  if (createSectionAddButton) return createSectionAddButton;
  let udButtons = Array.from(section.querySelectorAll("button.ud__button")),
    iconAddButton = udButtons.find(button => {
      let hasAddIcon = !!button.querySelector('[data-icon="AddOutlined"]'),
        buttonText = (button.textContent || "").trim().toLowerCase();
      return hasAddIcon && "add" === buttonText
    });
  return iconAddButton || null
}
async function addEducationSection(targetCount) {
  if (targetCount <= 0) return;
  let educationSection = findSectionByKeywords([EDUCATION_SECTION_KEYWORDS]);
  if (educationSection) for (; countEducationSections() < targetCount;) {
    let addButton = findSectionAddButton(educationSection);
    if (!addButton) return;
    await expandSection(addButton), await (0, _delay.delay)(200)
  }
}
async function addEmploymentSection(targetCount) {
  if (targetCount <= 0) return;
  let employmentSection = findSectionByKeywords(EMPLOYMENT_SECTION_KEYWORD_GROUPS);
  if (employmentSection) for (; countEmploymentSections() < targetCount;) {
    let addButton = findSectionAddButton(employmentSection);
    if (!addButton) return;
    await expandSection(addButton), await (0, _delay.delay)(200)
  }
}
let MONTH_PANEL_SELECTOR = ".atsx-date-picker-period-month-panel",
  MONTH_PANEL_LIST_SELECTOR = ".atsx-date-picker-period-month-panel-list",
  MONTH_PANEL_LIST_ITEM_SELECTOR = ".atsx-date-picker-period-month-panel-list-item";
function getVisibleMonthPanel() {
  let panels = document.querySelectorAll(MONTH_PANEL_SELECTOR);
  for (let panel of panels) {
    let rect = panel.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return panel
  }
  return panels[0] ?? null
}
function selectPanelListItem(list, dataCyValue) {
  let listItem = list.querySelector(`${MONTH_PANEL_LIST_ITEM_SELECTOR}[data-cy="${dataCyValue}"]`);
  if (!listItem) return false;
  listItem.scrollIntoView({ block: "center", behavior: "auto" });
  let scrollContainer = list.closest(".scrollbar-container") ?? list;
  return scrollContainer
    && scrollContainer !== document.body
    && (scrollContainer.scrollTop = Math.max(0, listItem.offsetTop - scrollContainer.clientHeight / 2)),
    listItem.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
    listItem.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
    listItem.click(),
    true
}
async function fillPeriodMonthPicker(hiddenInput, dateRange) {
  let picker = hiddenInput.closest(".atsx-date-picker-period-month");
  if (!picker) return false;
  let hasStart = null != dateRange.start && "" !== String(dateRange.start).trim(),
    hasEnd = null != dateRange.end && "" !== String(dateRange.end).trim();
  if (!hasStart && !hasEnd) return false;
  let startMonth = (0, _dateUtils.ensureTikTokFullMonth)(hasStart ? dateRange.start : null),
    endMonth = dateRange.end && "present" === String(dateRange.end).trim().toLowerCase()
      ? "Present"
      : (0, _dateUtils.ensureTikTokFullMonth)(hasEnd ? dateRange.end ?? null : null),
    startParts = (0, _dateUtils.parseTikTokYearMonthForDisplay)(startMonth),
    rawEnd = hasEnd ? String(dateRange.end ?? "").trim() : "",
    isYearOnlyEnd = /^(?:19|20)\d{2}$/.test(rawEnd),
    endParts = "Present" === endMonth
      ? { year: "Present", month: "" }
      : isYearOnlyEnd ? { year: rawEnd, month: "" } : (0, _dateUtils.parseTikTokYearMonthForDisplay)(endMonth);
  scrollIntoCenter(picker), await (0, _delay.delay)(150);
  let rangeLabels = Array.from(picker.querySelectorAll(".atsx-date-picker-period-month-label"));
  if (rangeLabels.length < 2) return false;
  let selectYearMonth = async(year, month) => {
    if (!year) return false;
    let monthPanel = getVisibleMonthPanel();
    if (!monthPanel) return false;
    let panelLists = Array.from(monthPanel.querySelectorAll(MONTH_PANEL_LIST_SELECTOR));
    if (panelLists.length < 2) return false;
    let yearList = panelLists[0], monthList = panelLists[1];
    return !!selectPanelListItem(yearList, year)
      && (await (0, _delay.delay)(180),
        (!month || !!selectPanelListItem(monthList, month)) && (await (0, _delay.delay)(180), true))
  };
  if (hasStart) {
    rangeLabels[0].click(), await (0, _delay.delay)(350);
    let startSelected = await selectYearMonth(startParts.year, startParts.month);
    if (!startSelected) return false;
    await (0, _delay.delay)(150)
  }
  if (hasEnd) {
    if (rangeLabels[1].click(),
      await (0, _delay.delay)(350),
      "Present" === endMonth) {
      let endPanel = getVisibleMonthPanel(),
        presentItemByDataCy = endPanel?.querySelector(`${MONTH_PANEL_LIST_ITEM_SELECTOR}[data-cy="present"]`),
        presentItemByText = presentItemByDataCy
          ? null
          : Array.from(endPanel?.querySelectorAll(MONTH_PANEL_LIST_ITEM_SELECTOR) ?? [])
            .find(item => "Present" === (item.textContent || "").trim()),
        presentItem = presentItemByDataCy ?? presentItemByText;
      if (!presentItem) return false;
      presentItem.scrollIntoView({ block: "center", behavior: "auto" }),
        presentItem.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
        presentItem.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
        presentItem.click()
    } else {
      let endSelected = await selectYearMonth(endParts.year, endParts.month);
      if (!endSelected) return false
    }
    await (0, _delay.delay)(150)
  }
  return await closeDropdown(), true
}
async function fillUsdsDateRange(input, dateRange) {
  let rangeInputs = (0, _rules.getTikTokUsdsDateRangeInputs)(input);
  if (rangeInputs.length < 2) return false;
  let[startInput, endInput] = rangeInputs,
    startValue = String(dateRange.start || "").trim(),
    endValue = String(dateRange.end || "").trim();
  return (!!startValue || !!endValue)
    && (startValue && await (0, _input.fillDefaultInputField)(startInput, startValue),
      endValue && await (0, _input.fillDefaultInputField)(endInput, endValue),
      await closeUsdsDatePicker(endValue ? endInput : startInput),
      true)
}
function dispatchEscapeKey(target) {
  target
    && "function" == typeof target.dispatchEvent
    && (target.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
      target.dispatchEvent(new KeyboardEvent("keyup", { key: "Escape", bubbles: true })))
}
function clickOutside() {
  let bodyElement = document.body || document.documentElement;
  bodyElement
    && (bodyElement.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
      bodyElement.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
      bodyElement.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })))
}
async function closeUsdsDatePicker(input) {
  console.debug("[tiktok][date] closing USDS date picker after range write");
  try {
    input.blur()
  } catch {}
  let focusedElement = document.activeElement;
  try {
    focusedElement?.blur?.()
  } catch {}
  let windowTarget = "undefined" == typeof window ? null : window;
  dispatchEscapeKey(input),
    dispatchEscapeKey(focusedElement),
    dispatchEscapeKey(document),
    dispatchEscapeKey(windowTarget),
    await (0, _delay.delay)(40),
    clickOutside(),
    await (0, _delay.delay)(40),
    dispatchEscapeKey(document),
    dispatchEscapeKey(windowTarget),
    await (0, _delay.delay)(60),
    console.debug("[tiktok][date] USDS date picker close sequence completed")
}
async function fillInputTextField(input, value) {
  if (!input) return false;
  if (input instanceof HTMLInputElement
    && "object" == typeof value
    && null !== value
    && !Array.isArray(value)
    && (undefined !== value.start || undefined !== value.end)
    && input.classList.contains("atsx-date-picker-period-hidden-input"))
    return fillPeriodMonthPicker(input, value);
  if (input instanceof HTMLInputElement
    && "object" == typeof value
    && null !== value
    && !Array.isArray(value)
    && (undefined !== value.start || undefined !== value.end)) {
    let filledRange = await fillUsdsDateRange(input, value);
    if (filledRange) return true
  }
  let textValue = "object" == typeof value ? value.start : value;
  return await (0, _input.fillDefaultInputField)(input, textValue),
    await (0, _delay.delay)(50),
    true
}
function isVisible(element) {
  if (!element) return false;
  let computedStyle = window.getComputedStyle(element);
  if ("none" === computedStyle.display || "hidden" === computedStyle.visibility) return false;
  let rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0
}
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase()
}
function scrollIntoCenter(element) {
  try {
    element.scrollIntoView({ block: "center", behavior: "auto" })
  } catch {}
}
function simulateClick(element) {
  scrollIntoCenter(element),
    element.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
    element.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
    element.click()
}
async function closeDropdown() {
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
    document.dispatchEvent(new KeyboardEvent("keyup", { key: "Escape", bubbles: true })),
    await (0, _delay.delay)(80)
}
function findOptionByText(options, text) {
  let normalizedText = normalizeText(text);
  return normalizedText && (0, _choiceMatch.findExactChoice)(options, text, option => option.textContent) || null
}
async function clickOption(option) {
  scrollIntoCenter(option),
    option.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
    option.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
    option.click(),
    await (0, _delay.delay)(120)
}
function findSelectDropdown(trigger) {
  let selectRoot = trigger.closest(".ud__select"),
    ownDropdown = selectRoot?.querySelector(".ud__select__dropdown");
  if (ownDropdown && isVisible(ownDropdown)) return ownDropdown;
  let triggerRect = trigger.getBoundingClientRect(),
    visibleDropdowns = Array.from(document.querySelectorAll(".ud__select__dropdown")).filter(isVisible),
    bestMatch = null;
  for (let dropdown of visibleDropdowns) {
    let listItems = dropdown.querySelectorAll(".ud__select__list__item");
    if (!listItems || 0 === listItems.length) continue;
    let dropdownRect = dropdown.getBoundingClientRect(),
      deltaX = (dropdownRect.left || 0) - (triggerRect.left || 0),
      deltaY = (dropdownRect.top || 0) - (triggerRect.bottom || 0),
      distance = Math.hypot(deltaX, deltaY),
      widthDiffRatio = triggerRect.width > 0 ? Math.abs(dropdownRect.width - triggerRect.width) / triggerRect.width : 0,
      score = distance + 200 * widthDiffRatio;
    (!bestMatch || score < bestMatch.score) && (bestMatch = { el: dropdown, score: score })
  }
  return bestMatch?.el || null
}
async function selectDropdownOption(trigger, optionText) {
  let dropdown = findSelectDropdown(trigger);
  if (!dropdown) return false;
  let listItems = Array.from(dropdown.querySelectorAll(".ud__select__list__item")).filter(isVisible);
  if (0 === listItems.length) return false;
  let matchedItem = findOptionByText(listItems, optionText);
  return !!matchedItem && (await clickOption(matchedItem), true)
}
async function fillSelectField(field, value) {
  let values = Array.isArray(value) ? value.map(item => String(item)) : null == value ? [] : [String(value)];
  if (field.$input && 0 !== values.length) {
    if (field.$input instanceof HTMLSelectElement) {
      let selectElement = field.$input,
        firstValue = values[0]?.trim().toLowerCase();
      if (!firstValue) return;
      let options = Array.from(selectElement.options),
        matchedOption = (0, _choiceMatch.findExactChoice)(
          options,
          values[0],
          option => option.textContent,
          option => option.value
        ),
        optionIndex = matchedOption ? options.indexOf(matchedOption) : -1;
      optionIndex >= 0
        && (selectElement.focus(),
          selectElement.selectedIndex = optionIndex,
          selectElement.dispatchEvent(new Event("input", { bubbles: true })),
          selectElement.dispatchEvent(new Event("change", { bubbles: true })),
          selectElement.blur(),
          await (0, _delay.delay)(50));
      return
    }
    if (field.$input instanceof HTMLElement) {
      let udSelect = field.$input.closest?.(".ud__select");
      if (udSelect) {
        let selectValues = values.map(item => String(item).trim()).filter(Boolean);
        if (0 === selectValues.length) return;
        for (let selectValue of (simulateClick(field.$input),
          await (0, _delay.delay)(200),
          selectValues))
          await selectDropdownOption(field.$input, selectValue),
            await (0, _delay.delay)(120);
        await closeDropdown();
        return
      }
      let searchText = values[0]?.trim();
      if (!searchText) return;
      let combobox = "combobox" === field.$input.getAttribute("role") ? field.$input : field.$input.querySelector('[role="combobox"]'),
        searchInput = field.$input.querySelector("input.atsx-select-search__field")
          || combobox?.querySelector("input.atsx-select-search__field");
      combobox?.click(),
        await (0, _delay.delay)(150),
        searchInput
          && (searchInput.focus(),
            searchInput.value = "",
            searchInput.dispatchEvent(new Event("input", { bubbles: true })),
            await (0, _delay.delay)(50),
            searchInput.value = searchText,
            searchInput.dispatchEvent(new Event("input", { bubbles: true })),
            searchInput.dispatchEvent(new Event("change", { bubbles: true })),
            await (0, _delay.delay)(200));
      let listboxId = combobox?.getAttribute("aria-controls") || "",
        listbox = listboxId ? document.getElementById(listboxId) : document.querySelector('[role="listbox"]');
      if (!listbox) return await closeDropdown(), false;
      {
        let candidates = Array.from(listbox.querySelectorAll('[role="option"], li, div'))
            .filter(candidate => (candidate.textContent || "").trim()),
          isPhoneCountryCode = "phone country code" === normalizeText(field.label),
          matchedOption = findOptionByText(candidates, searchText);
        if (isPhoneCountryCode
          && console.debug(`[tiktok][phone] ATSX country-code exact match=${!!matchedOption} candidates=${candidates.length}`),
          !matchedOption || "true" === matchedOption.getAttribute("aria-disabled"))
          return await closeDropdown(), false;
        await clickOption(matchedOption)
      }
      return
    }
  }
}
async function fillCheckboxField(field, value) {
  let values = Array.isArray(value) ? value.map(item => String(item)) : null == value ? [] : [String(value)];
  if (!field.$checkboxs || 0 === field.$checkboxs.length || 0 === values.length) return false;
  let checkboxes = Array.from(field.$checkboxs),
    areCheckboxesUsable = () => checkboxes.every(checkbox => checkbox.isConnected && !checkbox.matches(":disabled") && "true" !== checkbox.getAttribute("aria-disabled"));
  if (!areCheckboxesUsable()) return false;
  let normalizedValues = values.map(item => item.trim().toLowerCase()).filter(Boolean),
    hasTruthyValue = normalizedValues.some(normalizedValue => ["true", "yes", "y", "1"].includes(normalizedValue)),
    hasFalsyValue = normalizedValues.some(normalizedValue => ["false", "no", "n", "0"].includes(normalizedValue));
  if (0 === normalizedValues.length || 1 === checkboxes.length && hasTruthyValue && hasFalsyValue) return false;
  let matchedCheckboxes = normalizedValues.map(normalizedValue => (0, _choiceMatch.findExactChoice)(
      checkboxes,
      normalizedValue,
      checkbox => checkbox.closest("label")?.textContent?.trim()
        || (1 === checkboxes.length && field.options?.length === 1 ? field.options[0] : checkbox.value)
    )),
    isBooleanToggle = 1 === checkboxes.length
      && (hasTruthyValue || hasFalsyValue)
      && normalizedValues.every(normalizedValue => ["true", "yes", "y", "1", "false", "no", "n", "0"].includes(normalizedValue));
  if (isBooleanToggle
    && hasFalsyValue
    && (0, _navigation.isTikTokUsdsPrivacyPolicy)(
      field.label,
      checkboxes[0].ownerDocument?.location
    ))
    return checkboxes[0].checked;
  if (!isBooleanToggle && matchedCheckboxes.some(matchedCheckbox => !matchedCheckbox)) return false;
  let checkboxesToCheck = new Set(isBooleanToggle ? hasTruthyValue ? checkboxes : [] : matchedCheckboxes);
  for (let checkbox of checkboxes) {
    if (!areCheckboxesUsable()) return false;
    let shouldCheck = checkboxesToCheck.has(checkbox);
    shouldCheck !== checkbox.checked && (checkbox.click(), await (0, _delay.delay)(50))
  }
  return await (0, _delay.delay)(100),
    areCheckboxesUsable() && checkboxes.every(checkbox => checkbox.checked === checkboxesToCheck.has(checkbox))
}
async function fillRadioGroupFiled(field, value) {
  let values = Array.isArray(value) ? value.map(item => String(item)) : null == value ? [] : [String(value)],
    targetValue = values[0]?.trim().toLowerCase();
  if (!targetValue) return;
  let container = field.$radioParent || field.$label || document.body,
    radios = (0, _xpath.getOrderedNodesSafe)('.//input[@type="radio"]', container);
  for (let radio of radios) {
    let radioLabel = document.querySelector(`label[for="${radio.id}"]`),
      labelText = (radioLabel?.textContent || radio.value || "").trim().toLowerCase(),
      isMatch = (0, _choiceMatch.isExactChoiceMatch)(labelText, targetValue);
    if (isMatch) {
      radio.checked || (radio.click(), await (0, _delay.delay)(50));
      return
    }
  }
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let fileInput = (0, _xpath.getFirstOrderedNodeSafe)('.//input[@type="file" and (contains(@accept, "pdf") or contains(@accept, ".pdf") or not(@accept))]')
    || document.querySelector('input[type="file"]');
  fileInput
    && await (0, _dom.uploadFiles)(
      fileInput,
      await (0, _answer.fetchPdfAsBlob)(resumeInfo),
      updateFieldRequiredStatus,
      updateFilledProgress,
      "Resume/CV"
    )
}
let OTHERS_FIELD_LABEL_KEYWORDS = ["which social networking platform", "where else did you hear"];
function getFormItemLabel(formItem) {
  let labelElement = formItem.querySelector(".ud-formily-item-label-content") || formItem.querySelector(".ud-formily-item-label");
  return (labelElement?.textContent || "").replace(/\*+\s*$/g, "").trim().replace(/\s+/g, " ")
}
function findAnswerForLabel(answers, label) {
  let normalizedLabel = normalizeText(label);
  if (normalizedLabel) {
    for (let[answerLabel, answer]of Object.entries(answers))
      if (normalizeText(answerLabel) === normalizedLabel
        || normalizeText(answerLabel).includes(normalizedLabel)
        || normalizedLabel.includes(normalizeText(answerLabel))) return answer
  }
}
async function fillOthersConditionalFields(answers) {
  if (!answers || "object" != typeof answers) return;
  let hasConditionalFields = await (0, _observer.waitForCondition)(
    () => {
      let formItems = Array.from(document.querySelectorAll(".ud-formily-item"));
      return formItems.some(formItem => {
        let label = getFormItemLabel(formItem);
        return OTHERS_FIELD_LABEL_KEYWORDS.some(keyword => normalizeText(label).includes(keyword))
      })
    },
    { timeout: 2500, interval: 150, observeTarget: document.body }
  );
  if (!hasConditionalFields) return;
  await (0, _delay.delay)(200);
  let formItems = Array.from(document.querySelectorAll(".ud-formily-item"));
  for (let formItem of formItems) {
    let label = getFormItemLabel(formItem),
      isConditionalField = OTHERS_FIELD_LABEL_KEYWORDS.some(keyword => normalizeText(label).includes(keyword));
    if (!isConditionalField) continue;
    let answer = findAnswerForLabel(answers, label);
    if (null == answer) continue;
    let selectSelector = formItem.querySelector(".ud__select .ud__select__selector");
    if (selectSelector) {
      let answerValues = Array.isArray(answer)
        ? answer.map(item => String(item).trim()).filter(Boolean)
        : [String(answer).trim()].filter(Boolean);
      if (0 === answerValues.length) continue;
      for (let answerValue of (simulateClick(selectSelector),
        await (0, _delay.delay)(200),
        answerValues))
        await selectDropdownOption(selectSelector, answerValue),
          await (0, _delay.delay)(120);
      await closeDropdown();
      continue
    }
    let nativeInput = formItem.querySelector("input.ud__native-input");
    if (nativeInput) {
      let textValue = Array.isArray(answer) ? answer[0] : answer;
      if (null == textValue || "" === textValue) continue;
      await (0, _input.fillDefaultInputField)(nativeInput, String(textValue)),
        await (0, _delay.delay)(80)
    }
  }
}
async function removeResume() {
  let deleteButton = Array.from(document.querySelectorAll(".uploadFile-loadedOperates .uploadFile-loadedOperate"))
      .find(operateButton => "delete" === (operateButton.textContent || "").trim().toLowerCase())
    || null;
  deleteButton && (deleteButton.click(), await (0, _delay.delay)(200))
}

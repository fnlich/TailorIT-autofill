import { isByteDanceTikTokAccountUrl } from "../../core/bytedance-tiktok-account-route";
import { FIELD_TYPE } from "../../constants/core-enums";
import { isSkippableInput } from "./answer";
import { EDUCATION_SECTION_KEYWORDS, WORK_EXPERIENCE_SECTION_KEYWORD_GROUPS, DATE_RANGE_DESCRIPTION, LINKEDIN_PROFILE_URL_DESCRIPTION } from "../../constants/sites/shared";
export { DATE_RANGE_DESCRIPTION as BYTEDANCE_DATE_RANGE_DESCRIPTION };
export { LINKEDIN_PROFILE_URL_DESCRIPTION };
function cleanLabelText(text) {
  return text.replace(/[*\uff0a]\s*$/g, "").trim().replace(/\s+/g, " "); // \uff0a = full-width *
}
export function getBytedanceSelectRuleLabel(input, label) {
  const isPhoneCountryCodeSelect = input.classList.contains("ud__select__selector__search__input") && !!input.closest(".ud__input-group") && label.trim().toLowerCase() === "mobile";
  return isPhoneCountryCodeSelect ? "Phone Country Code" : label;
}
function isDateRangeLabel(label) {
  const normalizedLabel = label.toLowerCase().trim().replace(/\s+/g, " ");
  return normalizedLabel === "start & end date";
}
export function getBytedanceTextRuleDescription(label) {
  const labelKey = cleanLabelText(label).replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  return labelKey === "urlid" ? LINKEDIN_PROFILE_URL_DESCRIPTION : undefined;
}
export function getBytedanceRuleDescription(label) {
  return isDateRangeLabel(label) ? DATE_RANGE_DESCRIPTION : getBytedanceTextRuleDescription(label);
}
export function buildBytedanceSectionOptions(rules) {
  return rules.map(rule => ({
    type: rule.type,
    label: rule.label,
    ...(rule.options?.length ? {
      options: rule.options
    } : {}),
    ...(rule.description ? {
      description: rule.description
    } : {})
  }));
}
export function refreshBytedanceStructuredSectionOptions(rules) {
  for (const rule of rules) {
    if (rule.type !== FIELD_TYPE.EDUCATION && rule.type !== FIELD_TYPE.EMPLOYMENT) continue;
    const sectionRule = rule;
    if (Array.isArray(sectionRule.children)) sectionRule.options = buildBytedanceSectionOptions(sectionRule.children);
  }
}
export function applyBytedanceHydratedSelectOptions(rule, options) {
  if (options.length > 0) rule.options = options;
}
function findLabelElement(input) {
  const labelableInput = input;
  const labels = labelableInput.labels;
  if (labels && labels.length > 0) {
    const firstLabelText = (labels[0].textContent || "").trim();
    if (firstLabelText) return labels[0];
  }
  const inputId = input.id;
  if (inputId) {
    const labelFor = document.querySelector(`label[for="${CSS.escape(inputId)}"]`);
    if (labelFor) return labelFor;
  }
  const atsxFormItem = input.closest(".atsx-form-item");
  if (atsxFormItem) {
    const atsxLabel = atsxFormItem.querySelector(".atsx-form-item-label label") || atsxFormItem.querySelector("label");
    if (atsxLabel) return atsxLabel;
  }
  const formilyItem = input.closest(".ud-formily-item");
  if (formilyItem) {
    const formilyLabel = formilyItem.querySelector(".ud-formily-item-label label") || formilyItem.querySelector("label") || formilyItem.querySelector(".ud-formily-item-label-content") || formilyItem.querySelector(".ud-formily-item-label");
    if (formilyLabel) return formilyLabel;
  }
  const wrappingLabel = input.closest("label");
  if (wrappingLabel) return wrappingLabel;
  const container = input.closest('[class*="form-item"]') || input.closest("div, fieldset, li, section, form");
  const fallbackLabel = container?.querySelector("label") || container?.parentElement?.querySelector("label");
  return fallbackLabel || null;
}
function getSectionContainer(element) {
  const moduleWrapper = element.closest('[class*="applyFormModuleWrapper__"]');
  if (moduleWrapper) return moduleWrapper;
  const looseWrapper = element.closest('[class*="applyFormModuleWrapper"]');
  return looseWrapper ? looseWrapper.closest('[class*="applyFormModuleWrapper__"]') || looseWrapper : null;
}
function getSectionTitleLower(sectionContainer) {
  const titleText = sectionContainer.querySelector(".applyFormModuleWrapper-text")?.textContent || sectionContainer.querySelector(".applyFormModuleWrapper-title")?.textContent || "";
  return (titleText || "").trim().toLowerCase();
}
function getSectionTitle(sectionContainer) {
  const titleText = sectionContainer.querySelector(".applyFormModuleWrapper-text")?.textContent || sectionContainer.querySelector(".applyFormModuleWrapper-title")?.textContent || "";
  return (titleText || "").trim();
}
function findSectionContainer(keywordGroups) {
  const sectionContainers = Array.from(document.querySelectorAll('[class*="applyFormModuleWrapper__"]'));
  for (const keywords of keywordGroups) {
    const matchedContainer = sectionContainers.find(container => {
      const sectionTitle = getSectionTitleLower(container);
      return keywords.every(keyword => sectionTitle.includes(keyword));
    });
    if (matchedContainer) return matchedContainer;
  }
  return null;
}
function isInEduOrEmploymentSection(element) {
  const sectionContainer = getSectionContainer(element);
  if (!sectionContainer) return false;
  const sectionTitle = getSectionTitleLower(sectionContainer);
  return !!(EDUCATION_SECTION_KEYWORDS.some(keyword => sectionTitle.includes(keyword)) || sectionTitle.includes("experience"));
}
function getStructuredSectionContainers() {
  const sectionContainers = Array.from(document.querySelectorAll('[class*="applyFormModuleWrapper__"]'));
  return sectionContainers.filter(container => {
    const sectionTitle = getSectionTitleLower(container);
    return sectionTitle.includes("education") || sectionTitle.includes("experience");
  });
}
function isFieldRequired(input, label) {
  const labelText = (label?.textContent || "").trim();
  const formilyItem = input.closest(".ud-formily-item");
  const hasAsterisk = !!formilyItem?.querySelector(".ud-formily-item-asterisk");
  return hasAsterisk || labelText.includes("*") || (label?.className?.toLowerCase().includes("required") ?? false) || input instanceof HTMLInputElement && input.required || input instanceof HTMLSelectElement && input.required || input instanceof HTMLTextAreaElement && input.required || false;
}
function getNativeSelectOptions(select) {
  return Array.from(select.options).map(option => (option.textContent || option.value || "").trim()).filter(optionText => optionText && !["--", "select", "please select"].includes(optionText.toLowerCase()));
}
function getRadioGroupInputs(radio, container) {
  const radioName = (radio.name || "").trim();
  return radioName ? Array.from(container.querySelectorAll(`input[type="radio"][name="${CSS.escape(radioName)}"]`)).filter(radioInput => !radioInput.disabled) : [];
}
function getRadioOptionLabels(radios, root) {
  const optionLabels = [];
  for (const radio of radios) {
    const rawLabel = root.querySelector(`label[for="${CSS.escape(radio.id)}"]`)?.textContent || radio.value;
    const optionLabel = (rawLabel || "").trim();
    if (optionLabel) optionLabels.push(optionLabel);
  }
  return optionLabels;
}
function buildRule(input, container, root) {
  let fieldType;
  const labelElement = findLabelElement(input);
  if (!labelElement) return null;
  const rawLabelText = labelElement.textContent?.trim() || "";
  const label = cleanLabelText(rawLabelText);
  if (!label) return null;
  const lowerLabel = label.toLowerCase();
  if (lowerLabel === "preferred work location") return null;
  let targetInput = null;
  let options = [];
  if (input instanceof HTMLInputElement && input.classList.contains("atsx-select-search__field")) {
    if (isSkippableInput(input)) return null;
    const atsxSelect = input.closest(".atsx-select");
    const labelLower = label.toLowerCase();
    const isFreeTextCombobox = labelLower.includes("school") || !!atsxSelect?.classList.contains("atsx-select-combobox") || !!atsxSelect?.classList.contains("atsx-select-no-arrow");
    if (isFreeTextCombobox) {
      fieldType = FIELD_TYPE.TEXT;
      targetInput = input;
      return {
        type: fieldType,
        label,
        required: isFieldRequired(input, labelElement),
        $input: targetInput,
        $label: labelElement
      };
    }
    fieldType = FIELD_TYPE.SELECT;
    const selectTrigger = input.closest('[role="combobox"]') || input.closest(".atsx-select-selection") || input.closest(".atsx-select");
    targetInput = selectTrigger || input;
    options = [];
    return {
      type: fieldType,
      label,
      required: isFieldRequired(input, labelElement),
      options,
      $input: targetInput,
      $label: labelElement
    };
  }
  if (input instanceof HTMLInputElement && input.getAttribute("role") === "combobox" && input.closest(".ud__select")) {
    if (isSkippableInput(input)) return null;
    const selectLabel = getBytedanceSelectRuleLabel(input, label);
    const udSelect = input.closest(".ud__select");
    const selector = udSelect?.querySelector(".ud__select__selector");
    targetInput = selector || input;
    const collectOptionTexts = items => {
      if (!items || items.length === 0) return [];
      const texts = Array.from(items).map(item => (item.textContent || "").trim()).filter(Boolean);
      return Array.from(new Set(texts));
    };
    const inlineItems = udSelect?.querySelectorAll(".ud__select__list__item");
    if ((options = collectOptionTexts(inlineItems)).length === 0 && targetInput) {
      const inputRect = targetInput.getBoundingClientRect();
      const visibleDropdowns = Array.from(document.querySelectorAll(".ud__select__dropdown")).filter(isDropdownVisible);
      let bestDropdown = null;
      for (const dropdown of visibleDropdowns) {
        const dropdownItems = dropdown.querySelectorAll(".ud__select__list__item");
        if (!dropdownItems || dropdownItems.length === 0) continue;
        const dropdownRect = dropdown.getBoundingClientRect();
        const deltaX = (dropdownRect.left || 0) - (inputRect.left || 0);
        const deltaY = (dropdownRect.top || 0) - (inputRect.bottom || 0);
        const distance = Math.hypot(deltaX, deltaY);
        const widthDiffRatio = inputRect.width > 0 ? Math.abs(dropdownRect.width - inputRect.width) / inputRect.width : 0;
        const score = distance + 200 * widthDiffRatio;
        if (!bestDropdown || score < bestDropdown.score) bestDropdown = {
          el: dropdown,
          score
        };
      }
      if (bestDropdown) {
        const bestItems = bestDropdown.el.querySelectorAll(".ud__select__list__item");
        options = collectOptionTexts(bestItems);
      }
    }
    return {
      type: FIELD_TYPE.SELECT,
      label: selectLabel,
      required: isFieldRequired(input, labelElement),
      options,
      $input: targetInput,
      $label: labelElement
    };
  }
  if (input.tagName === "INPUT") {
    const inputElement = input;
    if (isSkippableInput(inputElement)) return null;
    if (inputElement.type === "checkbox") {
      const controlText = (inputElement.closest(".atsx-form-item-control")?.textContent || inputElement.closest(".atsx-form-item")?.textContent || "").toLowerCase();
      if (controlText.includes("privacy policy")) return null;
      fieldType = FIELD_TYPE.CHECKBOX;
      targetInput = inputElement;
      const checkboxLabel = cleanLabelText((labelElement.textContent || inputElement.value || "").trim());
      options = checkboxLabel ? [checkboxLabel] : [];
      return {
        type: fieldType,
        label,
        required: isFieldRequired(inputElement, labelElement),
        options,
        $checkboxs: [inputElement],
        $input: targetInput,
        $label: labelElement
      };
    }
    if (inputElement.type === "radio") {
      fieldType = FIELD_TYPE.RADIOGROUP;
      const radios = getRadioGroupInputs(inputElement, container);
      if (radios.length === 0) return null;
      const groupLabelElement = findLabelElement(radios[0]) || labelElement;
      const groupLabel = cleanLabelText(groupLabelElement?.textContent?.trim() || "");
      if (!groupLabel) return null;
      options = getRadioOptionLabels(radios, root);
      const radioParent = radios[0].closest("fieldset") || radios[0].closest("div") || groupLabelElement?.closest("fieldset") || container;
      return {
        type: fieldType,
        label: groupLabel,
        required: radios.some(radio => radio.required) || (groupLabelElement?.textContent?.includes("*") ?? false),
        options,
        $radioParent: radioParent,
        $input: radios[0],
        $label: groupLabelElement || radioParent
      };
    }
    return (targetInput = inputElement, isDateRangeLabel(label)) ? {
      type: fieldType = FIELD_TYPE.DATE,
      label,
      required: isFieldRequired(inputElement, labelElement),
      description: getBytedanceRuleDescription(label),
      $input: targetInput,
      $label: labelElement
    } : {
      type: fieldType = FIELD_TYPE.TEXT,
      label,
      required: isFieldRequired(inputElement, labelElement),
      description: getBytedanceTextRuleDescription(label),
      $input: targetInput,
      $label: labelElement
    };
  }
  if (input.tagName === "SELECT") {
    const selectElement = input;
    return selectElement.disabled ? null : (fieldType = FIELD_TYPE.SELECT, targetInput = selectElement, options = getNativeSelectOptions(selectElement), {
      type: fieldType,
      label,
      required: isFieldRequired(selectElement, labelElement),
      options,
      $input: targetInput,
      $label: labelElement
    });
  }
  if (input.tagName === "TEXTAREA") {
    const textarea = input;
    return textarea.disabled || textarea.readOnly ? null : (targetInput = textarea, isDateRangeLabel(label)) ? {
      type: fieldType = FIELD_TYPE.DATE,
      label,
      required: isFieldRequired(textarea, labelElement),
      description: getBytedanceRuleDescription(label),
      $input: targetInput,
      $label: labelElement
    } : {
      type: fieldType = FIELD_TYPE.TEXT,
      label,
      required: isFieldRequired(textarea, labelElement),
      description: getBytedanceTextRuleDescription(label),
      $input: targetInput,
      $label: labelElement
    };
  }
  return null;
}
function extractRulesFromContainer(container, root, extractOptions?) {
  const fields = Array.from(container.querySelectorAll("input, select, textarea"));
  const excludedSectionContainers = extractOptions?.excludedSectionContainers;
  const excludedSectionSet = excludedSectionContainers && excludedSectionContainers.length > 0 ? new Set(excludedSectionContainers) : null;
  const seenRadioNames = new Set();
  const seenDateRangePickers = new Set();
  const rules = [];
  for (const field of fields) {
    if (field instanceof HTMLInputElement) {
      const dateRangePicker = field.closest(".throne-biz-date-range-picker-wrapper");
      if (dateRangePicker) {
        if (seenDateRangePickers.has(dateRangePicker)) continue;
        seenDateRangePickers.add(dateRangePicker);
      }
    }
    if (excludedSectionSet) {
      const sectionContainer = getSectionContainer(field);
      if (sectionContainer && excludedSectionSet.has(sectionContainer)) continue;
    } else if (extractOptions?.excludeEduOrEmployment && isInEduOrEmploymentSection(field)) continue;
    if (field instanceof HTMLInputElement && field.type === "radio") {
      const radioName = (field.name || "").trim();
      if (!radioName || seenRadioNames.has(radioName)) continue;
      seenRadioNames.add(radioName);
    }
    const rule = buildRule(field, container, root);
    if (rule) rules.push(rule);
  }
  return rules;
}
function getSectionEntries(sectionContainer) {
  const cardGroups = Array.from(sectionContainer.querySelectorAll('[class*="apply-form-array-card-content__"] .register-form-group-wrapper'));
  if (cardGroups.length > 0) return cardGroups;
  const childGroups = Array.from(sectionContainer.children).filter(child => {
    const childElement = child;
    return childElement.querySelector(".ud-formily-item") || childElement.querySelector("input, select, textarea");
  });
  return childGroups.length > 0 ? childGroups : sectionContainer.querySelector(".ud-formily-item, input, select, textarea") ? [sectionContainer] : [];
}
export function getEducationRules() {
  const sectionContainer = findSectionContainer([EDUCATION_SECTION_KEYWORDS]);
  if (!sectionContainer) return [];
  const root = document.body;
  const entries = getSectionEntries(sectionContainer);
  const rules = [];
  const sectionLabel = getSectionTitle(sectionContainer) || "Education";
  for (const entry of entries) {
    const children = extractRulesFromContainer(entry, root);
    if (children.length !== 0) rules.push({
      type: FIELD_TYPE.EDUCATION,
      label: sectionLabel,
      required: true,
      children,
      options: buildBytedanceSectionOptions(children)
    });
  }
  return rules;
}
export function getExperienceRules(experienceType = "work") {
  const sectionContainer = findSectionContainer(experienceType === "internship" ? [["internship", "experience"]] : WORK_EXPERIENCE_SECTION_KEYWORD_GROUPS);
  if (!sectionContainer) return [];
  const root = document.body;
  const entries = getSectionEntries(sectionContainer);
  const rules = [];
  const sectionLabel = getSectionTitle(sectionContainer) || "Work Experience";
  for (const entry of entries) {
    const children = extractRulesFromContainer(entry, root);
    if (children.length !== 0) rules.push({
      type: FIELD_TYPE.EMPLOYMENT,
      label: sectionLabel,
      required: true,
      children,
      options: buildBytedanceSectionOptions(children)
    });
  }
  return rules;
}
export async function extractRules() {
  if (isByteDanceTikTokAccountUrl(document.location?.href ?? "", "bytedance")) return [];
  const root = document.body;
  const rules = [];
  rules.push(...getEducationRules());
  rules.push(...getExperienceRules());
  const structuredSectionContainers = [...getStructuredSectionContainers()];
  rules.push(...extractRulesFromContainer(root, root, {
    excludeEduOrEmployment: true,
    excludedSectionContainers: structuredSectionContainers
  }));
  await hydrateSelectOptions(rules, root);
  refreshBytedanceStructuredSectionOptions(rules);
  return rules;
}
function flattenRules(rules) {
  const flattened = [];
  const queue = [...rules];
  while (queue.length) {
    const rule = queue.shift();
    flattened.push(rule);
    const parentRule = rule;
    if (Array.isArray(parentRule.children)) for (const child of parentRule.children) queue.push(child);
  }
  return flattened;
}
async function collectVirtualListOptions(dropdown) {
  const listHolder = dropdown.querySelector(".rc-virtual-list-holder");
  if (!listHolder) return [];
  const listContent = listHolder.firstElementChild;
  if (!listContent) return [];
  const totalHeight = listContent.scrollHeight || listContent.offsetHeight;
  if (totalHeight <= listHolder.clientHeight) return [];
  const optionTexts = new Set();
  const collectVisibleOptions = () => {
    const items = dropdown.querySelectorAll(".ud__select__list__item");
    for (const item of Array.from(items)) {
      const text = (item.textContent || "").trim();
      if (text) optionTexts.add(text);
    }
  };
  listHolder.dispatchEvent(new WheelEvent("wheel", {
    deltaY: -totalHeight,
    bubbles: true,
    cancelable: true
  }));
  await new Promise(resolve => setTimeout(resolve, 60));
  collectVisibleOptions();
  const scrollStep = Math.max(listHolder.clientHeight - 32, 32);
  const maxSteps = Math.ceil(totalHeight / scrollStep) + 2;
  for (let i = 0; i < maxSteps; i++) {
    const previousSize = optionTexts.size;
    listHolder.dispatchEvent(new WheelEvent("wheel", {
      deltaY: scrollStep,
      bubbles: true,
      cancelable: true
    }));
    await new Promise(resolve => setTimeout(resolve, 60));
    collectVisibleOptions();
    if (i > 0 && optionTexts.size === previousSize) break;
  }
  return Array.from(optionTexts);
}
function findVisibleDropdown(input) {
  const udSelect = input.closest(".ud__select");
  const ownDropdown = udSelect?.querySelector(".ud__select__dropdown");
  if (ownDropdown && isDropdownVisible(ownDropdown)) return ownDropdown;
  const inputRect = input.getBoundingClientRect();
  const visibleDropdowns = Array.from(document.querySelectorAll(".ud__select__dropdown")).filter(isDropdownVisible);
  let bestDropdown = null;
  for (const dropdown of visibleDropdowns) {
    const dropdownRect = dropdown.getBoundingClientRect();
    const deltaX = (dropdownRect.left || 0) - (inputRect.left || 0);
    const deltaY = (dropdownRect.top || 0) - (inputRect.bottom || 0);
    const distance = Math.hypot(deltaX, deltaY);
    const widthDiffRatio = inputRect.width > 0 ? Math.abs(dropdownRect.width - inputRect.width) / inputRect.width : 0;
    const score = distance + 200 * widthDiffRatio;
    if (!bestDropdown || score < bestDropdown.score) bestDropdown = {
      el: dropdown,
      score
    };
  }
  return bestDropdown?.el ?? null;
}
function isDropdownVisible(dropdown) {
  if (dropdown.classList.contains("ud__select__dropdown-hidden")) return false;
  const rect = dropdown.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return false;
  const style = getComputedStyle(dropdown);
  return style.display !== "none" && style.visibility !== "hidden";
}
function getDropdownOptionTexts(dropdown) {
  const items = dropdown.querySelectorAll(".ud__select__list__item");
  return items && items.length !== 0 ? Array.from(new Set(Array.from(items).map(item => (item.textContent || "").trim()).filter(Boolean))) : [];
}
function readSelectOptions(input) {
  const udSelect = input.closest(".ud__select");
  const inlineItems = udSelect?.querySelectorAll(".ud__select__list__item");
  const inlineOptions = inlineItems && inlineItems.length ? Array.from(new Set(Array.from(inlineItems).map(item => (item.textContent || "").trim()).filter(Boolean))) : [];
  if (inlineOptions.length) return inlineOptions;
  const inputRect = input.getBoundingClientRect();
  const visibleDropdowns = Array.from(document.querySelectorAll(".ud__select__dropdown")).filter(isDropdownVisible);
  let bestDropdown = null;
  for (const dropdown of visibleDropdowns) {
    const dropdownOptions = getDropdownOptionTexts(dropdown);
    if (dropdownOptions.length === 0) continue;
    const dropdownRect = dropdown.getBoundingClientRect();
    const deltaX = (dropdownRect.left || 0) - (inputRect.left || 0);
    const deltaY = (dropdownRect.top || 0) - (inputRect.bottom || 0);
    const distance = Math.hypot(deltaX, deltaY);
    const widthDiffRatio = inputRect.width > 0 ? Math.abs(dropdownRect.width - inputRect.width) / inputRect.width : 0;
    const score = distance + 200 * widthDiffRatio;
    if (!bestDropdown || score < bestDropdown.score) bestDropdown = {
      el: dropdown,
      score
    };
  }
  return bestDropdown ? getDropdownOptionTexts(bestDropdown.el) : [];
}
async function hydrateSelectOptions(rules, _root) {
  const allRules = flattenRules(rules);
  const emptySelectRules = allRules.filter(rule => rule.type === FIELD_TYPE.SELECT && Array.isArray(rule.options) && (rule.options?.length ?? 0) === 0);
  for (const selectRule of emptySelectRules) {
    const input = selectRule.$input;
    if (!input || !(input instanceof HTMLElement)) continue;
    const udSelect = input.closest(".ud__select");
    const atsxSelect = input.closest(".atsx-select");
    if (!udSelect && !atsxSelect) continue;
    try {
      input.scrollIntoView({
        block: "center",
        behavior: "auto"
      });
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 80));
    try {
      input.dispatchEvent(new MouseEvent("mousedown", {
        bubbles: true,
        cancelable: true
      }));
      input.dispatchEvent(new MouseEvent("mouseup", {
        bubbles: true,
        cancelable: true
      }));
      input.click();
    } catch {}
    await new Promise(resolve => setTimeout(resolve, udSelect ? 120 : 200));
    let options = [];
    if (udSelect) {
      const dropdown = findVisibleDropdown(input);
      if (dropdown) options = await collectVirtualListOptions(dropdown);
      if (options.length === 0) options = readSelectOptions(input);
    } else if (atsxSelect) {
      const listboxId = input.getAttribute("aria-controls") || "";
      const listbox = (listboxId ? document.getElementById(listboxId) : null) || document.querySelector('[role="listbox"]');
      if (listbox) {
        const optionNodes = listbox.querySelectorAll('[role="option"], li, [class*="list__item"]');
        for (const optionNode of Array.from(optionNodes)) {
          const optionText = (optionNode.textContent || "").trim();
          if (optionText) options.push(optionText);
        }
        options = Array.from(new Set(options));
      }
    }
    applyBytedanceHydratedSelectOptions(selectRule, options);
    document.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Escape",
      bubbles: true
    }));
    document.dispatchEvent(new KeyboardEvent("keyup", {
      key: "Escape",
      bubbles: true
    }));
    await new Promise(resolve => setTimeout(resolve, 50));
  }
}
export async function getFormSnapshot(rules) {
  if (isByteDanceTikTokAccountUrl(document.location?.href ?? "", "bytedance")) return {
    education: [],
    employment: []
  };
  const root = document.body;
  const snapshot = {};
  const readInputValue = input => {
    if (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) {
      if (input.type === "checkbox" || input.type === "radio") return;
      if (input instanceof HTMLInputElement && input.classList.contains("atsx-date-picker-period-hidden-input")) {
        const periodPicker = input.closest(".atsx-date-picker-period-month");
        if (periodPicker) {
          const periodLabels = Array.from(periodPicker.querySelectorAll(".atsx-date-picker-period-month-label"));
          const formatPeriodLabel = periodLabel => {
            if (!periodLabel) return "";
            const year = periodLabel.querySelector('[data-cy="year"]')?.textContent?.trim() || "";
            const month = periodLabel.querySelector('[data-cy="month"]')?.textContent?.trim() || "";
            const yearUpper = year.toUpperCase();
            const monthUpper = month.toUpperCase();
            return yearUpper === "PRESENT" ? "Present" : year && month && yearUpper !== "YYYY" && monthUpper !== "MM" ? `${year}-${month}` : "";
          };
          const startDate = formatPeriodLabel(periodLabels[0]);
          const endDate = formatPeriodLabel(periodLabels[1]);
          return startDate && endDate ? `${startDate} - ${endDate}` : startDate || endDate || "";
        }
        return "";
      }
      return (input.value || "").trim();
    }
    if (input instanceof HTMLSelectElement) return input.options?.[input.selectedIndex]?.textContent?.trim()?.trim() || "";
    const udSelect = input.closest?.(".ud__select");
    if (udSelect) {
      const selectedItem = udSelect.querySelector(".ud__select__selector__selectItem");
      if (selectedItem) return (selectedItem.textContent || "").trim();
      const tags = Array.from(udSelect.querySelectorAll('.ud__select__selector__content [class*="tag"], .ud__select__selector__content .ud__tag'));
      const tagTexts = tags.map(tag => (tag.textContent || "").trim()).filter(Boolean);
      return Array.from(new Set(tagTexts));
    }
    const atsxSelect = input.closest?.(".atsx-select");
    if (atsxSelect) {
      const selectedValue = atsxSelect.querySelector(".atsx-select-selection-selected-value");
      const valueNode = selectedValue?.querySelector("[data-cy-value]") || selectedValue?.querySelector(".atsx-clamp-content");
      let selectedText = valueNode?.getAttribute?.("data-cy-value") || valueNode?.textContent?.trim() || selectedValue?.textContent?.trim() || "";
      if ((selectedText = selectedText.trim()) === "Please choose") selectedText = "";
      return selectedText;
    }
  };
  const getRuleValue = rule => {
    const {
      $input: input,
      type,
      $checkboxs: checkboxes,
      options
    } = rule;
    if (!input || !document.contains(input)) return "";
    if (type === FIELD_TYPE.CHECKBOX) {
      if (checkboxes?.length) {
        const checkedLabels = checkboxes.map((checkbox, index) => checkbox.checked ? options?.[index] || "Checked" : null).filter(Boolean);
        return checkedLabels.length === 1 ? checkedLabels[0] : checkedLabels;
      }
      return input.checked || false;
    }
    if (type === FIELD_TYPE.RADIOGROUP) {
      const radioParent = rule.$radioParent || root;
      if (!document.contains(radioParent)) return "";
      const checkedRadio = radioParent.querySelector(`input[type=radio][name="${CSS.escape(input.name || "")}"]:checked`);
      return checkedRadio ? cleanLabelText((checkedRadio.closest("label")?.textContent || checkedRadio.value || "").trim()) : "";
    }
    const value = readInputValue(input);
    return value !== undefined ? value : "";
  };
  for (const topLevelRule of rules) if (topLevelRule.type !== FIELD_TYPE.EDUCATION && topLevelRule.type !== FIELD_TYPE.EMPLOYMENT && "$input" in topLevelRule && topLevelRule.$input) snapshot[topLevelRule.label] = getRuleValue(topLevelRule);
  const educationRules = getEducationRules();
  const education = educationRules.map(educationRule => {
    const educationEntry = {};
    educationRule.children.forEach(child => {
      educationEntry[child.label] = getRuleValue(child);
    });
    return educationEntry;
  });
  const experienceRules = [...getExperienceRules(), ...getExperienceRules("internship")];
  const employment = experienceRules.map(experienceRule => {
    const employmentEntry = {};
    experienceRule.children.forEach(child => {
      employmentEntry[child.label] = getRuleValue(child);
    });
    return employmentEntry;
  });
  return {
    ...snapshot,
    education,
    employment
  };
}
function isPrivacyPolicyCheckbox(checkbox) {
  if (checkbox.type !== "checkbox") return false;
  if (checkbox.closest(".resumeEdit-privacyArea")) return true;
  const contextText = (checkbox.closest(".atsx-form-item-control")?.textContent || checkbox.closest("label")?.textContent || "").trim().toLowerCase();
  return contextText.includes("privacy policy");
}
export function getPrivacyPolicyCheckboxes() {
  return Array.from(document.querySelectorAll('input[type="checkbox"], input.atsx-checkbox-input')).filter(isPrivacyPolicyCheckbox);
}

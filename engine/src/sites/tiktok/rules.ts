import { isByteDanceTikTokAccountUrl } from "../../core/bytedance-tiktok-account-route";
import { FIELD_TYPE } from "../../constants/core-enums";
import { isSkippableInput, SOCIAL_NETWORKING_PLATFORM_OPTIONS } from "./answer";
import { isTikTokUsdsPrivacyPolicy } from "./navigation";
import { EDUCATION_SECTION_KEYWORDS, WORK_EXPERIENCE_SECTION_KEYWORD_GROUPS, DATE_RANGE_DESCRIPTION, LINKEDIN_PROFILE_URL_DESCRIPTION } from "../../constants/sites/shared";
import { TIKTOK_EDUCATION_DATE_RANGE_DESCRIPTION, TIKTOK_PHONE_COUNTRY_CODE_DESCRIPTION, TIKTOK_MOBILE_DESCRIPTION, FIND_SECTION_BY_KEYWORDS_SELECTORS } from "../../constants/sites/tiktok";
export { DATE_RANGE_DESCRIPTION as TIKTOK_DATE_RANGE_DESCRIPTION };
export { TIKTOK_EDUCATION_DATE_RANGE_DESCRIPTION };
export { LINKEDIN_PROFILE_URL_DESCRIPTION };
export { TIKTOK_PHONE_COUNTRY_CODE_DESCRIPTION };
export { TIKTOK_MOBILE_DESCRIPTION };
function normalizeLabel(text) {
  return text.replace(/[*\uff0a]\s*$/g, "").trim().replace(/\s+/g, " "); // \uff0a = full-width *
}
export function getTikTokSelectRuleLabel(input, label) {
  const isPhoneCountryCodeSelect = input.classList.contains("ud__select__selector__search__input") && !!input.closest(".ud__input-group") && label.trim().toLowerCase() === "mobile";
  return isPhoneCountryCodeSelect ? "Phone Country Code" : label;
}
function isAtsxPhonePrefixInput(input) {
  return input.classList.contains("atsx-select-search__field") && (input.closest(".atsx-phone-select") !== null || input.closest('[data-cy="phonePrefix"]') !== null || input.closest(".atsx-phone") !== null);
}
function getAtsxPhonePrefixCombobox(input) {
  const phonePrefixContainer = input.closest('[data-cy="phonePrefix"]');
  if (phonePrefixContainer?.getAttribute("role") === "combobox") return phonePrefixContainer;
  const phoneWrapper = input.closest(".atsx-phone");
  return phonePrefixContainer?.querySelector('[role="combobox"]') || phoneWrapper?.querySelector('[data-cy="phonePrefix"][role="combobox"]') || phoneWrapper?.querySelector('[data-cy="phonePrefix"] [role="combobox"]') || input.closest('[role="combobox"]');
}
function getTikTokSelectRuleDescription(label) {
  return label === "Phone Country Code" ? TIKTOK_PHONE_COUNTRY_CODE_DESCRIPTION : undefined;
}
export function getTikTokTextRuleDescription(label) {
  const description = getTikTokRuleDescription(label);
  return description || (label.trim().toLowerCase() === "mobile" ? TIKTOK_MOBILE_DESCRIPTION : undefined);
}
function isDateRangeLabel(label) {
  const normalizedLabel = label.toLowerCase().trim().replace(/\s+/g, " ");
  return normalizedLabel === "start & end date";
}
export function getTikTokUsdsDateRangeInputs(input) {
  const formilyItem = input.closest(".ud-formily-item");
  return formilyItem ? Array.from(formilyItem.querySelectorAll("input")).filter(rangeInput => rangeInput.closest(".ud-formily-item") === formilyItem).filter(rangeInput => !isSkippableInput(rangeInput)) : [];
}
export function getTikTokRuleDescription(label) {
  if (isDateRangeLabel(label)) return DATE_RANGE_DESCRIPTION;
  const compactLabel = normalizeLabel(label).replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  return compactLabel === "urlid" ? LINKEDIN_PROFILE_URL_DESCRIPTION : undefined;
}
export function buildTikTokSectionOptions(rules) {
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
function findLabelElement(input) {
  const hasLabelText = labelElement => !!labelElement && normalizeLabel(labelElement.textContent || "").length > 0;
  const labelableInput = input;
  const inputLabels = labelableInput.labels;
  const associatedLabel = inputLabels && Array.from(inputLabels).find(hasLabelText);
  if (associatedLabel) return associatedLabel;
  const inputId = input.id;
  if (inputId) {
    const forLabel = document.querySelector(`label[for="${CSS.escape(inputId)}"]`);
    if (hasLabelText(forLabel)) return forLabel;
  }
  const atsxFormItem = input.closest(".atsx-form-item");
  if (atsxFormItem) {
    const atsxLabel = atsxFormItem.querySelector(".atsx-form-item-label label") || atsxFormItem.querySelector("label");
    if (hasLabelText(atsxLabel)) return atsxLabel;
  }
  const formilyItem = input.closest(".ud-formily-item");
  if (formilyItem) {
    const formilyLabel = formilyItem.querySelector(".ud-formily-item-label label") || formilyItem.querySelector("label") || formilyItem.querySelector(".ud-formily-item-label-content") || formilyItem.querySelector(".ud-formily-item-label");
    if (hasLabelText(formilyLabel)) return formilyLabel;
  }
  const wrappingLabel = input.closest("label");
  if (hasLabelText(wrappingLabel)) return wrappingLabel;
  const fieldContainer = input.closest('[class*="form-item"]') || input.closest("div, fieldset, li, section, form");
  const fallbackLabel = fieldContainer?.querySelector("label") || fieldContainer?.parentElement?.querySelector("label");
  return hasLabelText(fallbackLabel) ? fallbackLabel : null;
}
function findSectionContainer(element) {
  const exactSection = element.closest('[class*="applyFormModuleWrapper__"]') || element.closest('[class*="createFormSection__"]');
  if (exactSection) return exactSection;
  const looseSection = element.closest('[class*="applyFormModuleWrapper"]') || element.closest('[class*="createFormSection"]');
  return looseSection ? looseSection.closest('[class*="applyFormModuleWrapper__"]') || looseSection.closest('[class*="createFormSection__"]') || looseSection : null;
}
function getSectionTitleLower(section) {
  const titleText = section.querySelector(".applyFormModuleWrapper-text")?.textContent || section.querySelector(".applyFormModuleWrapper-title")?.textContent || section.querySelector(".createFormSection-text")?.textContent || section.querySelector(".createFormSection-title")?.textContent || "";
  return (titleText || "").trim().toLowerCase();
}
function getSectionTitle(section) {
  const titleText = section.querySelector(".applyFormModuleWrapper-text")?.textContent || section.querySelector(".applyFormModuleWrapper-title")?.textContent || section.querySelector(".createFormSection-text")?.textContent || section.querySelector(".createFormSection-title")?.textContent || "";
  return (titleText || "").trim();
}
function getSectionContainers() {
  return Array.from(new Set(FIND_SECTION_BY_KEYWORDS_SELECTORS.flatMap(selector => Array.from(document.querySelectorAll(selector)))));
}
function findSectionByKeywords(keywordGroups) {
  const sections = getSectionContainers();
  for (const keywords of keywordGroups) {
    const matchedSection = sections.find(section => {
      const sectionTitle = getSectionTitleLower(section);
      return keywords.every(keyword => sectionTitle.includes(keyword));
    });
    if (matchedSection) return matchedSection;
  }
  return null;
}
function isInEduOrEmploymentSection(element) {
  const section = findSectionContainer(element);
  if (!section) return false;
  const sectionTitle = getSectionTitleLower(section);
  return !!(EDUCATION_SECTION_KEYWORDS.some(keyword => sectionTitle.includes(keyword)) || sectionTitle.includes("experience"));
}
function getEduOrEmploymentSections() {
  const sections = getSectionContainers();
  return sections.filter(section => {
    const sectionTitle = getSectionTitleLower(section);
    return sectionTitle.includes("education") || sectionTitle.includes("experience");
  });
}
function isFieldRequired(input, labelElement) {
  const labelText = (labelElement?.textContent || "").trim();
  const formilyItem = input.closest(".ud-formily-item");
  const hasAsterisk = !!formilyItem?.querySelector(".ud-formily-item-asterisk");
  return hasAsterisk || labelText.includes("*") || (labelElement?.className?.toLowerCase().includes("required") ?? false) || input instanceof HTMLInputElement && input.required || input instanceof HTMLSelectElement && input.required || input instanceof HTMLTextAreaElement && input.required || false;
}
function getSelectOptions(select) {
  return Array.from(select.options).map(option => (option.textContent || option.value || "").trim()).filter(optionText => optionText && !["--", "select", "please select"].includes(optionText.toLowerCase()));
}
function getRadioGroupInputs(radio, container) {
  const radioName = (radio.name || "").trim();
  return radioName ? Array.from(container.querySelectorAll(`input[type="radio"][name="${CSS.escape(radioName)}"]`)).filter(radioInput => !radioInput.disabled) : [];
}
function getRadioOptionLabels(radios, root) {
  const optionLabels = [];
  for (const radio of radios) {
    const rawText = root.querySelector(`label[for="${CSS.escape(radio.id)}"]`)?.textContent || radio.value;
    const optionText = (rawText || "").trim();
    if (optionText) optionLabels.push(optionText);
  }
  return optionLabels;
}
function buildRuleFromElement(element, container, root) {
  let fieldType;
  const labelElement = findLabelElement(element);
  if (!labelElement) return null;
  const rawLabel = labelElement.textContent?.trim() || "";
  const label = normalizeLabel(rawLabel);
  if (!label) return null;
  let inputElement = null;
  let options = [];
  if (element instanceof HTMLInputElement && element.classList.contains("atsx-select-search__field")) {
    if (isAtsxPhonePrefixInput(element)) {
      const phonePrefixCombobox = getAtsxPhonePrefixCombobox(element);
      return phonePrefixCombobox ? {
        type: FIELD_TYPE.SELECT,
        label: "Phone Country Code",
        required: isFieldRequired(element, labelElement),
        options: [],
        description: TIKTOK_PHONE_COUNTRY_CODE_DESCRIPTION,
        $input: phonePrefixCombobox,
        $label: labelElement
      } : null;
    }
    if (isSkippableInput(element)) return null;
    const atsxSelect = element.closest(".atsx-select");
    const labelLower = label.toLowerCase();
    const isTextLikeSelect = labelLower.includes("school") || !!atsxSelect?.classList.contains("atsx-select-combobox") || !!atsxSelect?.classList.contains("atsx-select-no-arrow");
    if (isTextLikeSelect) {
      fieldType = FIELD_TYPE.TEXT;
      inputElement = element;
      return {
        type: fieldType,
        label,
        required: isFieldRequired(element, labelElement),
        $input: inputElement,
        $label: labelElement
      };
    }
    fieldType = FIELD_TYPE.SELECT;
    const selectTrigger = element.closest('[role="combobox"]') || element.closest(".atsx-select-selection") || element.closest(".atsx-select");
    inputElement = selectTrigger || element;
    options = [];
    return {
      type: fieldType,
      label,
      required: isFieldRequired(element, labelElement),
      options,
      $input: inputElement,
      $label: labelElement
    };
  }
  if (element instanceof HTMLInputElement && (element.getAttribute("role") === "combobox" || element.classList.contains("ud__select__selector__search__input")) && element.closest(".ud__select")) {
    if (isSkippableInput(element)) return null;
    const ruleLabel = getTikTokSelectRuleLabel(element, label);
    const udSelect = element.closest(".ud__select");
    const udSelector = udSelect?.querySelector(".ud__select__selector");
    inputElement = udSelector || element;
    const collectOptionTexts = optionItems => {
      if (!optionItems || optionItems.length === 0) return [];
      const optionTexts = Array.from(optionItems).map(optionItem => (optionItem.textContent || "").trim()).filter(Boolean);
      return Array.from(new Set(optionTexts));
    };
    const inlineOptionItems = udSelect?.querySelectorAll(".ud__select__list__item");
    if ((options = collectOptionTexts(inlineOptionItems)).length === 0 && inputElement) {
      const selectorRect = inputElement.getBoundingClientRect();
      const dropdowns = Array.from(document.querySelectorAll(".ud__select__dropdown"));
      let bestDropdown = null;
      for (const dropdown of dropdowns) {
        const dropdownItems = dropdown.querySelectorAll(".ud__select__list__item");
        if (!dropdownItems || dropdownItems.length === 0) continue;
        const dropdownRect = dropdown.getBoundingClientRect();
        const deltaX = (dropdownRect.left || 0) - (selectorRect.left || 0);
        const deltaY = (dropdownRect.top || 0) - (selectorRect.bottom || 0);
        const distance = Math.hypot(deltaX, deltaY);
        const widthDiffRatio = selectorRect.width > 0 ? Math.abs(dropdownRect.width - selectorRect.width) / selectorRect.width : 0;
        const score = distance + 200 * widthDiffRatio;
        if (!bestDropdown || score < bestDropdown.score) bestDropdown = {
          el: dropdown,
          score
        };
      }
      if (bestDropdown) {
        const dropdownOptionItems = bestDropdown.el.querySelectorAll(".ud__select__list__item");
        options = collectOptionTexts(dropdownOptionItems);
      }
    }
    return {
      type: FIELD_TYPE.SELECT,
      label: ruleLabel,
      required: isFieldRequired(element, labelElement),
      options,
      description: getTikTokSelectRuleDescription(ruleLabel),
      $input: inputElement,
      $label: labelElement
    };
  }
  if (element.tagName === "INPUT") {
    const input = element;
    if (isSkippableInput(input)) return null;
    if (input.type === "checkbox") {
      fieldType = FIELD_TYPE.CHECKBOX;
      inputElement = input;
      const checkboxLabel = normalizeLabel((labelElement.textContent || input.value || "").trim());
      options = checkboxLabel ? [checkboxLabel] : [];
      return {
        type: fieldType,
        label,
        required: isFieldRequired(input, labelElement) || isTikTokUsdsPrivacyPolicy(label, document.location),
        options,
        $checkboxs: [input],
        $input: inputElement,
        $label: labelElement
      };
    }
    if (input.type === "radio") {
      fieldType = FIELD_TYPE.RADIOGROUP;
      const radios = getRadioGroupInputs(input, container);
      if (radios.length === 0) return null;
      const groupLabelElement = findLabelElement(radios[0]) || labelElement;
      const groupLabel = normalizeLabel(groupLabelElement?.textContent?.trim() || "");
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
    inputElement = input;
    if (isDateRangeLabel(label)) {
      const dateRangeInputs = getTikTokUsdsDateRangeInputs(input);
      return dateRangeInputs.length > 1 && dateRangeInputs[0] !== input ? null : {
        type: fieldType = FIELD_TYPE.DATE,
        label,
        required: isFieldRequired(input, labelElement),
        description: getTikTokRuleDescription(label),
        $input: inputElement,
        $label: labelElement
      };
    }
    return {
      type: fieldType = FIELD_TYPE.TEXT,
      label,
      required: isFieldRequired(input, labelElement),
      description: getTikTokTextRuleDescription(label),
      $input: inputElement,
      $label: labelElement
    };
  }
  if (element.tagName === "SELECT") {
    const select = element;
    return select.disabled ? null : (fieldType = FIELD_TYPE.SELECT, inputElement = select, options = getSelectOptions(select), {
      type: fieldType,
      label,
      required: isFieldRequired(select, labelElement),
      options,
      $input: inputElement,
      $label: labelElement
    });
  }
  if (element.tagName === "TEXTAREA") {
    const textarea = element;
    return textarea.disabled || textarea.readOnly ? null : (inputElement = textarea, isDateRangeLabel(label)) ? {
      type: fieldType = FIELD_TYPE.DATE,
      label,
      required: isFieldRequired(textarea, labelElement),
      description: getTikTokRuleDescription(label),
      $input: inputElement,
      $label: labelElement
    } : {
      type: fieldType = FIELD_TYPE.TEXT,
      label,
      required: isFieldRequired(textarea, labelElement),
      description: getTikTokTextRuleDescription(label),
      $input: inputElement,
      $label: labelElement
    };
  }
  return null;
}
function extractRulesFromContainer(container, root, extractOptions?) {
  const formControls = Array.from(container.querySelectorAll("input, select, textarea"));
  const excludedSections = extractOptions?.excludedSectionContainers;
  const excludedSectionSet = excludedSections && excludedSections.length > 0 ? new Set(excludedSections) : null;
  const seenRadioNames = new Set();
  const rules = [];
  for (const control of formControls) {
    if (excludedSectionSet) {
      const sectionContainer = findSectionContainer(control);
      if (sectionContainer && excludedSectionSet.has(sectionContainer)) continue;
    } else if (extractOptions?.excludeEduOrEmployment && isInEduOrEmploymentSection(control)) continue;
    if (control instanceof HTMLInputElement && control.type === "radio") {
      const radioName = (control.name || "").trim();
      if (!radioName || seenRadioNames.has(radioName)) continue;
      seenRadioNames.add(radioName);
    }
    const rule = buildRuleFromElement(control, container, root);
    if (rule) rules.push(rule);
  }
  return rules;
}
function getSectionEntries(section) {
  const arrayCards = Array.from(section.querySelectorAll('[class*="apply-form-array-card-content__"] .register-form-group-wrapper'));
  if (arrayCards.length > 0) return arrayCards;
  const resumeItems = Array.from(section.querySelectorAll(".createFormSection-formList .resumeEditForm-item"));
  if (resumeItems.length > 0) return resumeItems;
  const childEntries = Array.from(section.children).filter(child => {
    const childElement = child;
    return childElement.querySelector(".ud-formily-item") || childElement.querySelector(".atsx-form-item") || childElement.querySelector("input, select, textarea");
  });
  return childEntries.length > 0 ? childEntries : section.querySelector(".ud-formily-item, .atsx-form-item, input, select, textarea") ? [section] : [];
}
export function getEducationRules() {
  const educationSection = findSectionByKeywords([EDUCATION_SECTION_KEYWORDS]);
  if (!educationSection) return [];
  const root = document.body;
  const entries = getSectionEntries(educationSection);
  const educationRules = [];
  const sectionLabel = getSectionTitle(educationSection) || "Education";
  for (const entry of entries) {
    const childRules = extractRulesFromContainer(entry, root);
    for (const childRule of childRules) if (childRule.type === FIELD_TYPE.DATE) childRule.description = TIKTOK_EDUCATION_DATE_RANGE_DESCRIPTION;
    if (childRules.length !== 0) educationRules.push({
      type: FIELD_TYPE.EDUCATION,
      label: sectionLabel,
      required: true,
      children: childRules,
      options: buildTikTokSectionOptions(childRules)
    });
  }
  return educationRules;
}
export function getExperienceRules() {
  const experienceSection = findSectionByKeywords(WORK_EXPERIENCE_SECTION_KEYWORD_GROUPS);
  if (!experienceSection) return [];
  const root = document.body;
  const entries = getSectionEntries(experienceSection);
  const experienceRules = [];
  const sectionLabel = getSectionTitle(experienceSection) || "Work Experience";
  for (const entry of entries) {
    const childRules = extractRulesFromContainer(entry, root);
    if (childRules.length !== 0) experienceRules.push({
      type: FIELD_TYPE.EMPLOYMENT,
      label: sectionLabel,
      required: true,
      children: childRules,
      options: buildTikTokSectionOptions(childRules)
    });
  }
  return experienceRules;
}
export function refreshTikTokSectionOptions(rules) {
  for (const rule of rules) if ((rule.type === FIELD_TYPE.EDUCATION || rule.type === FIELD_TYPE.EMPLOYMENT) && Array.isArray(rule.children)) rule.options = buildTikTokSectionOptions(rule.children);
}
export async function extractRules() {
  if (isByteDanceTikTokAccountUrl(document.location?.href ?? "", "tiktok")) return [];
  const root = document.body;
  const rules = [];
  const educationRules = getEducationRules();
  const experienceRules = getExperienceRules();
  console.debug(`[tiktok][rules] structured sections education=${educationRules.length}, employment=${experienceRules.length}`);
  rules.push(...educationRules);
  rules.push(...experienceRules);
  const excludedSectionContainers = [...getEduOrEmploymentSections()];
  rules.push(...extractRulesFromContainer(root, root, {
    excludeEduOrEmployment: true,
    excludedSectionContainers
  }));
  await hydrateSelectOptions(rules, root);
  refreshTikTokSectionOptions(rules);
  rules.push({
    type: FIELD_TYPE.SELECT,
    label: "Which social networking platform did you hear about this opportunity? Choose the option(s) that influenced your decision to apply.",
    required: false,
    options: [...SOCIAL_NETWORKING_PLATFORM_OPTIONS]
  });
  rules.push({
    type: FIELD_TYPE.TEXT,
    label: "Where else did you hear about this opportunity, that is not listed above as an option?",
    required: false
  });
  return rules;
}
function flattenRules(rules) {
  const flattened = [];
  const queue = [...rules];
  while (queue.length) {
    const rule = queue.shift();
    flattened.push(rule);
    const ruleWithChildren = rule;
    if (Array.isArray(ruleWithChildren.children)) for (const child of ruleWithChildren.children) queue.push(child);
  }
  return flattened;
}
function collectUdSelectOptions(input) {
  const udSelect = input.closest(".ud__select");
  const inlineItems = udSelect?.querySelectorAll(".ud__select__list__item");
  const inlineOptions = inlineItems && inlineItems.length ? Array.from(new Set(Array.from(inlineItems).map(item => (item.textContent || "").trim()).filter(Boolean))) : [];
  if (inlineOptions.length) return inlineOptions;
  const inputRect = input.getBoundingClientRect();
  const dropdowns = Array.from(document.querySelectorAll(".ud__select__dropdown"));
  let bestDropdown = null;
  for (const dropdown of dropdowns) {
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
  if (!bestDropdown) return [];
  const bestDropdownItems = bestDropdown.el.querySelectorAll(".ud__select__list__item");
  return Array.from(new Set(Array.from(bestDropdownItems).map(item => (item.textContent || "").trim()).filter(Boolean)));
}
function isInEducationSection(element) {
  const section = findSectionContainer(element);
  if (!section) return false;
  const sectionTitle = getSectionTitleLower(section);
  return sectionTitle.includes("education");
}
export function shouldHydrateAtsxSelectOptions(input) {
  const atsxSelect = input.closest(".atsx-select");
  return !!atsxSelect && (!isInEducationSection(input) || !atsxSelect.classList.contains("atsx-select-combobox") && !atsxSelect.classList.contains("atsx-select-no-arrow"));
}
async function hydrateSelectOptions(rules, _root) {
  const allRules = flattenRules(rules);
  const emptySelectRules = allRules.filter(rule => rule.type === FIELD_TYPE.SELECT && Array.isArray(rule.options) && (rule.options?.length ?? 0) === 0);
  for (const selectRule of emptySelectRules) {
    const input = selectRule.$input;
    if (!input || !(input instanceof HTMLElement)) continue;
    const udSelect = input.closest(".ud__select");
    const atsxSelect = input.closest(".atsx-select");
    if (!udSelect && !atsxSelect || atsxSelect && !shouldHydrateAtsxSelectOptions(input)) continue;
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
    if (udSelect) options = collectUdSelectOptions(input);else if (atsxSelect) {
      const listboxId = input.getAttribute("aria-controls") || "";
      const listbox = (listboxId ? document.getElementById(listboxId) : null) || document.querySelector('[role="listbox"]');
      if (listbox) {
        const optionElements = selectRule.label === "Phone Country Code" ? listbox.querySelectorAll(".atsx-phone-select-dropdown-menu-item[data-cy][data-val]") : listbox.querySelectorAll('[role="option"], li, [class*="list__item"]');
        for (const optionElement of Array.from(optionElements)) {
          const optionText = (optionElement.textContent || "").trim();
          if (optionText) options.push(optionText);
        }
        options = Array.from(new Set(options));
      }
    }
    if (options.length) selectRule.options = options;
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
  if (isByteDanceTikTokAccountUrl(document.location?.href ?? "", "tiktok")) return {
    education: [],
    employment: []
  };
  const root = document.body;
  const snapshot = {};
  const readControlValue = element => {
    if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
      if (element.type === "checkbox" || element.type === "radio") return;
      if (element instanceof HTMLInputElement && element.classList.contains("atsx-date-picker-period-hidden-input")) {
        const periodMonthPicker = element.closest(".atsx-date-picker-period-month");
        if (periodMonthPicker) {
          const periodLabels = Array.from(periodMonthPicker.querySelectorAll(".atsx-date-picker-period-month-label"));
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
      return (element.value || "").trim();
    }
    if (element instanceof HTMLSelectElement) return element.options?.[element.selectedIndex]?.textContent?.trim()?.trim() || "";
    const udSelect = element.closest?.(".ud__select");
    if (udSelect) {
      const selectedItem = udSelect.querySelector(".ud__select__selector__selectItem");
      if (selectedItem) return (selectedItem.textContent || "").trim();
      const tagElements = Array.from(udSelect.querySelectorAll('.ud__select__selector__content [class*="tag"], .ud__select__selector__content .ud__tag'));
      const tagTexts = tagElements.map(tag => (tag.textContent || "").trim()).filter(Boolean);
      return Array.from(new Set(tagTexts));
    }
    const atsxSelect = element.closest?.(".atsx-select");
    if (atsxSelect) {
      const selectedValueElement = atsxSelect.querySelector(".atsx-select-selection-selected-value");
      const valueElement = selectedValueElement?.querySelector("[data-cy-value]") || selectedValueElement?.querySelector(".atsx-clamp-content");
      let selectedText = valueElement?.getAttribute?.("data-cy-value") || valueElement?.textContent?.trim() || selectedValueElement?.textContent?.trim() || "";
      if ((selectedText = selectedText.trim()) === "Please choose") selectedText = "";
      return selectedText;
    }
  };
  const getRuleValue = fieldRule => {
    const {
      $input: input,
      type: fieldType,
      $checkboxs: checkboxes,
      options
    } = fieldRule;
    if (!input || !document.contains(input)) return "";
    if (fieldType === FIELD_TYPE.CHECKBOX) {
      if (checkboxes?.length) {
        const checkedValues = checkboxes.map((checkbox, index) => checkbox.checked ? options?.[index] || "Checked" : null).filter(Boolean);
        return checkedValues.length === 1 ? checkedValues[0] : checkedValues;
      }
      return input.checked || false;
    }
    if (fieldType === FIELD_TYPE.RADIOGROUP) {
      const radioParent = fieldRule.$radioParent || root;
      if (!document.contains(radioParent)) return "";
      const checkedRadio = radioParent.querySelector(`input[type=radio][name="${CSS.escape(input.name || "")}"]:checked`);
      return checkedRadio ? normalizeLabel((checkedRadio.closest("label")?.textContent || checkedRadio.value || "").trim()) : "";
    }
    const value = readControlValue(input);
    return value !== undefined ? value : "";
  };
  for (const rule of rules) if (rule.type !== FIELD_TYPE.EDUCATION && rule.type !== FIELD_TYPE.EMPLOYMENT && "$input" in rule && rule.$input) snapshot[rule.label] = getRuleValue(rule);
  const educationRules = getEducationRules();
  const education = educationRules.map(educationRule => {
    const entrySnapshot = {};
    educationRule.children.forEach(childRule => {
      entrySnapshot[childRule.label] = getRuleValue(childRule);
    });
    return entrySnapshot;
  });
  const experienceRules = getExperienceRules();
  const employment = experienceRules.map(experienceRule => {
    const entrySnapshot = {};
    experienceRule.children.forEach(childRule => {
      entrySnapshot[childRule.label] = getRuleValue(childRule);
    });
    return entrySnapshot;
  });
  return {
    ...snapshot,
    education,
    employment
  };
}

var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "TIKTOK_DATE_RANGE_DESCRIPTION",
    () => TIKTOK_DATE_RANGE_DESCRIPTION
  ),
  parcelHelpers.export(
    exports,
    "TIKTOK_EDUCATION_DATE_RANGE_DESCRIPTION",
    () => TIKTOK_EDUCATION_DATE_RANGE_DESCRIPTION
  ),
  parcelHelpers.export(
    exports,
    "LINKEDIN_PROFILE_URL_DESCRIPTION",
    () => LINKEDIN_PROFILE_URL_DESCRIPTION
  ),
  parcelHelpers.export(
    exports,
    "TIKTOK_PHONE_COUNTRY_CODE_DESCRIPTION",
    () => TIKTOK_PHONE_COUNTRY_CODE_DESCRIPTION
  ),
  parcelHelpers.export(exports, "TIKTOK_MOBILE_DESCRIPTION", () => TIKTOK_MOBILE_DESCRIPTION),
  parcelHelpers.export(exports, "getTikTokSelectRuleLabel", () => getTikTokSelectRuleLabel),
  parcelHelpers.export(
    exports,
    "getTikTokTextRuleDescription",
    () => getTikTokTextRuleDescription
  ),
  parcelHelpers.export(
    exports,
    "getTikTokUsdsDateRangeInputs",
    () => getTikTokUsdsDateRangeInputs
  ),
  parcelHelpers.export(exports, "getTikTokRuleDescription", () => getTikTokRuleDescription),
  parcelHelpers.export(exports, "buildTikTokSectionOptions", () => buildTikTokSectionOptions),
  parcelHelpers.export(exports, "getEducationRules", () => getEducationRules),
  parcelHelpers.export(exports, "getExperienceRules", () => getExperienceRules),
  parcelHelpers.export(
    exports,
    "refreshTikTokSectionOptions",
    () => refreshTikTokSectionOptions
  ),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(
    exports,
    "shouldHydrateAtsxSelectOptions",
    () => shouldHydrateAtsxSelectOptions
  ),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _bytedanceTiktokAccountRoute = require("~core/bytedance-tiktok-account-route"),
  _enums = require("~core/enums"),
  _answer = require("./answer"),
  _navigation = require("./navigation");
let EDUCATION_SECTION_KEYWORDS = ["education"],
  EXPERIENCE_SECTION_KEYWORD_GROUPS = [["work", "experience"]],
  TIKTOK_DATE_RANGE_DESCRIPTION = 'Use YYYY-MM format. This is a date range with two separate inputs: start and end. Return as "YYYY-MM / YYYY-MM"; if the record is current, return "YYYY-MM / Present".',
  TIKTOK_EDUCATION_DATE_RANGE_DESCRIPTION = 'Use YYYY-MM format. Return the start date and explicit graduation or expected graduation date as "YYYY-MM / YYYY-MM". For current education, retain the applicant\'s explicit expected graduation date. Do not use Present or invent an end date; leave the end missing if no explicit date is available.',
  LINKEDIN_PROFILE_URL_DESCRIPTION = "Return the applicant's LinkedIn profile URL. If no LinkedIn URL is available, return an empty string.",
  TIKTOK_PHONE_COUNTRY_CODE_DESCRIPTION = "Select the country calling code. Return one complete option text exactly as displayed.",
  TIKTOK_MOBILE_DESCRIPTION = "Enter the mobile number exactly as returned. Do not add, remove, or transform digits.";
function normalizeLabel(text) {
  return text.replace(/[*\uff0a]\s*$/g, "").trim().replace(/\s+/g, " ")  // \uff0a = full-width *
}
function getTikTokSelectRuleLabel(input, label) {
  let isPhoneCountryCodeSelect = input.classList.contains("ud__select__selector__search__input")
    && !!input.closest(".ud__input-group")
    && "mobile" === label.trim().toLowerCase();
  return isPhoneCountryCodeSelect ? "Phone Country Code" : label
}
function isAtsxPhonePrefixInput(input) {
  return input.classList.contains("atsx-select-search__field")
    && (null !== input.closest(".atsx-phone-select")
      || null !== input.closest('[data-cy="phonePrefix"]')
      || null !== input.closest(".atsx-phone"))
}
function getAtsxPhonePrefixCombobox(input) {
  let phonePrefixContainer = input.closest('[data-cy="phonePrefix"]');
  if (phonePrefixContainer?.getAttribute("role") === "combobox") return phonePrefixContainer;
  let phoneWrapper = input.closest(".atsx-phone");
  return phonePrefixContainer?.querySelector('[role="combobox"]')
    || phoneWrapper?.querySelector('[data-cy="phonePrefix"][role="combobox"]')
    || phoneWrapper?.querySelector('[data-cy="phonePrefix"] [role="combobox"]')
    || input.closest('[role="combobox"]')
}
function getTikTokSelectRuleDescription(label) {
  return "Phone Country Code" === label ? TIKTOK_PHONE_COUNTRY_CODE_DESCRIPTION : undefined
}
function getTikTokTextRuleDescription(label) {
  let description = getTikTokRuleDescription(label);
  return description || ("mobile" === label.trim().toLowerCase() ? TIKTOK_MOBILE_DESCRIPTION : undefined)
}
function isDateRangeLabel(label) {
  let normalizedLabel = label.toLowerCase().trim().replace(/\s+/g, " ");
  return "start & end date" === normalizedLabel
}
function getTikTokUsdsDateRangeInputs(input) {
  let formilyItem = input.closest(".ud-formily-item");
  return formilyItem
    ? Array
      .from(formilyItem.querySelectorAll("input"))
      .filter(rangeInput => rangeInput.closest(".ud-formily-item") === formilyItem)
      .filter(rangeInput => !(0, _answer.isSkippableInput)(rangeInput))
    : []
}
function getTikTokRuleDescription(label) {
  if (isDateRangeLabel(label)) return TIKTOK_DATE_RANGE_DESCRIPTION;
  let compactLabel = normalizeLabel(label).replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  return "urlid" === compactLabel ? LINKEDIN_PROFILE_URL_DESCRIPTION : undefined
}
function buildTikTokSectionOptions(rules) {
  return rules.map(rule => ({
    type: rule.type,
    label: rule.label,
    ...rule.options?.length ? { options: rule.options } : {},
    ...rule.description ? { description: rule.description } : {}
  }))
}
function findLabelElement(input) {
  let hasLabelText = labelElement => !!labelElement && normalizeLabel(labelElement.textContent || "").length > 0,
    labelableInput = input,
    inputLabels = labelableInput.labels,
    associatedLabel = inputLabels && Array.from(inputLabels).find(hasLabelText);
  if (associatedLabel) return associatedLabel;
  let inputId = input.id;
  if (inputId) {
    let forLabel = document.querySelector(`label[for="${CSS.escape(inputId)}"]`);
    if (hasLabelText(forLabel)) return forLabel
  }
  let atsxFormItem = input.closest(".atsx-form-item");
  if (atsxFormItem) {
    let atsxLabel = atsxFormItem.querySelector(".atsx-form-item-label label") || atsxFormItem.querySelector("label");
    if (hasLabelText(atsxLabel)) return atsxLabel
  }
  let formilyItem = input.closest(".ud-formily-item");
  if (formilyItem) {
    let formilyLabel = formilyItem.querySelector(".ud-formily-item-label label")
      || formilyItem.querySelector("label")
      || formilyItem.querySelector(".ud-formily-item-label-content")
      || formilyItem.querySelector(".ud-formily-item-label");
    if (hasLabelText(formilyLabel)) return formilyLabel
  }
  let wrappingLabel = input.closest("label");
  if (hasLabelText(wrappingLabel)) return wrappingLabel;
  let fieldContainer = input.closest('[class*="form-item"]') || input.closest("div, fieldset, li, section, form"),
    fallbackLabel = fieldContainer?.querySelector("label") || fieldContainer?.parentElement?.querySelector("label");
  return hasLabelText(fallbackLabel) ? fallbackLabel : null
}
function findSectionContainer(element) {
  let exactSection = element.closest('[class*="applyFormModuleWrapper__"]') || element.closest('[class*="createFormSection__"]');
  if (exactSection) return exactSection;
  let looseSection = element.closest('[class*="applyFormModuleWrapper"]') || element.closest('[class*="createFormSection"]');
  return looseSection
    ? looseSection.closest('[class*="applyFormModuleWrapper__"]')
      || looseSection.closest('[class*="createFormSection__"]')
      || looseSection
    : null
}
function getSectionTitleLower(section) {
  let titleText = section.querySelector(".applyFormModuleWrapper-text")?.textContent
    || section.querySelector(".applyFormModuleWrapper-title")?.textContent
    || section.querySelector(".createFormSection-text")?.textContent
    || section.querySelector(".createFormSection-title")?.textContent
    || "";
  return (titleText || "").trim().toLowerCase()
}
function getSectionTitle(section) {
  let titleText = section.querySelector(".applyFormModuleWrapper-text")?.textContent
    || section.querySelector(".applyFormModuleWrapper-title")?.textContent
    || section.querySelector(".createFormSection-text")?.textContent
    || section.querySelector(".createFormSection-title")?.textContent
    || "";
  return (titleText || "").trim()
}
function getSectionContainers() {
  let sectionSelectors = ['[class*="applyFormModuleWrapper__"]', '[class*="createFormSection__"]'];
  return Array.from(new Set(sectionSelectors.flatMap(selector => Array.from(document.querySelectorAll(selector)))))
}
function findSectionByKeywords(keywordGroups) {
  let sections = getSectionContainers();
  for (let keywords of keywordGroups) {
    let matchedSection = sections.find(section => {
      let sectionTitle = getSectionTitleLower(section);
      return keywords.every(keyword => sectionTitle.includes(keyword))
    });
    if (matchedSection) return matchedSection
  }
  return null
}
function isInEduOrEmploymentSection(element) {
  let section = findSectionContainer(element);
  if (!section) return false;
  let sectionTitle = getSectionTitleLower(section);
  return !!(EDUCATION_SECTION_KEYWORDS.some(keyword => sectionTitle.includes(keyword)) || sectionTitle.includes("experience"))
}
function getEduOrEmploymentSections() {
  let sections = getSectionContainers();
  return sections.filter(section => {
    let sectionTitle = getSectionTitleLower(section);
    return sectionTitle.includes("education") || sectionTitle.includes("experience")
  })
}
function isFieldRequired(input, labelElement) {
  let labelText = (labelElement?.textContent || "").trim(),
    formilyItem = input.closest(".ud-formily-item"),
    hasAsterisk = !!formilyItem?.querySelector(".ud-formily-item-asterisk");
  return hasAsterisk
    || labelText.includes("*")
    || (labelElement?.className?.toLowerCase().includes("required") ?? false)
    || input instanceof HTMLInputElement && input.required
    || input instanceof HTMLSelectElement && input.required
    || input instanceof HTMLTextAreaElement && input.required
    || false
}
function getSelectOptions(select) {
  return Array
    .from(select.options)
    .map(option => (option.textContent || option.value || "").trim())
    .filter(optionText => optionText && !["--", "select", "please select"].includes(optionText.toLowerCase()))
}
function getRadioGroupInputs(radio, container) {
  let radioName = (radio.name || "").trim();
  return radioName
    ? Array.from(container.querySelectorAll(`input[type="radio"][name="${CSS.escape(radioName)}"]`))
      .filter(radioInput => !radioInput.disabled)
    : []
}
function getRadioOptionLabels(radios, root) {
  let optionLabels = [];
  for (let radio of radios) {
    let rawText = root.querySelector(`label[for="${CSS.escape(radio.id)}"]`)?.textContent || radio.value,
      optionText = (rawText || "").trim();
    optionText && optionLabels.push(optionText)
  }
  return optionLabels
}
function buildRuleFromElement(element, container, root) {
  let fieldType;
  let labelElement = findLabelElement(element);
  if (!labelElement) return null;
  let rawLabel = labelElement.textContent?.trim() || "",
    label = normalizeLabel(rawLabel);
  if (!label) return null;
  let inputElement = null, options = [];
  if (element instanceof HTMLInputElement && element.classList.contains("atsx-select-search__field")) {
    if (isAtsxPhonePrefixInput(element)) {
      let phonePrefixCombobox = getAtsxPhonePrefixCombobox(element);
      return phonePrefixCombobox
        ? {
          type: _enums.FIELD_TYPE.SELECT,
          label: "Phone Country Code",
          required: isFieldRequired(element, labelElement),
          options: [],
          description: TIKTOK_PHONE_COUNTRY_CODE_DESCRIPTION,
          $input: phonePrefixCombobox,
          $label: labelElement
        }
        : null
    }
    if ((0, _answer.isSkippableInput)(element)) return null;
    let atsxSelect = element.closest(".atsx-select"),
      labelLower = label.toLowerCase(),
      isTextLikeSelect = labelLower.includes("school")
        || !!atsxSelect?.classList.contains("atsx-select-combobox")
        || !!atsxSelect?.classList.contains("atsx-select-no-arrow");
    if (isTextLikeSelect) return fieldType = _enums.FIELD_TYPE.TEXT,
      inputElement = element,
      {
        type: fieldType,
        label: label,
        required: isFieldRequired(element, labelElement),
        $input: inputElement,
        $label: labelElement
      };
    fieldType = _enums.FIELD_TYPE.SELECT;
    let selectTrigger = element.closest('[role="combobox"]')
      || element.closest(".atsx-select-selection")
      || element.closest(".atsx-select");
    return inputElement = selectTrigger || element,
      options = [],
      {
        type: fieldType,
        label: label,
        required: isFieldRequired(element, labelElement),
        options: options,
        $input: inputElement,
        $label: labelElement
      }
  }
  if (element instanceof HTMLInputElement
    && ("combobox" === element.getAttribute("role") || element.classList.contains("ud__select__selector__search__input"))
    && element.closest(".ud__select")) {
    if ((0, _answer.isSkippableInput)(element)) return null;
    let ruleLabel = getTikTokSelectRuleLabel(element, label),
      udSelect = element.closest(".ud__select"),
      udSelector = udSelect?.querySelector(".ud__select__selector");
    inputElement = udSelector || element;
    let collectOptionTexts = optionItems => {
        if (!optionItems || 0 === optionItems.length) return [];
        let optionTexts = Array.from(optionItems).map(optionItem => (optionItem.textContent || "").trim()).filter(Boolean);
        return Array.from(new Set(optionTexts))
      },
      inlineOptionItems = udSelect?.querySelectorAll(".ud__select__list__item");
    if (0 === (options = collectOptionTexts(inlineOptionItems)).length && inputElement) {
      let selectorRect = inputElement.getBoundingClientRect(),
        dropdowns = Array.from(document.querySelectorAll(".ud__select__dropdown")),
        bestDropdown = null;
      for (let dropdown of dropdowns) {
        let dropdownItems = dropdown.querySelectorAll(".ud__select__list__item");
        if (!dropdownItems || 0 === dropdownItems.length) continue;
        let dropdownRect = dropdown.getBoundingClientRect(),
          deltaX = (dropdownRect.left || 0) - (selectorRect.left || 0),
          deltaY = (dropdownRect.top || 0) - (selectorRect.bottom || 0),
          distance = Math.hypot(deltaX, deltaY),
          widthDiffRatio = selectorRect.width > 0 ? Math.abs(dropdownRect.width - selectorRect.width) / selectorRect.width : 0,
          score = distance + 200 * widthDiffRatio;
        (!bestDropdown || score < bestDropdown.score) && (bestDropdown = { el: dropdown, score: score })
      }
      if (bestDropdown) {
        let dropdownOptionItems = bestDropdown.el.querySelectorAll(".ud__select__list__item");
        options = collectOptionTexts(dropdownOptionItems)
      }
    }
    return {
      type: _enums.FIELD_TYPE.SELECT,
      label: ruleLabel,
      required: isFieldRequired(element, labelElement),
      options: options,
      description: getTikTokSelectRuleDescription(ruleLabel),
      $input: inputElement,
      $label: labelElement
    }
  }
  if ("INPUT" === element.tagName) {
    let input = element;
    if ((0, _answer.isSkippableInput)(input)) return null;
    if ("checkbox" === input.type) {
      fieldType = _enums.FIELD_TYPE.CHECKBOX, inputElement = input;
      let checkboxLabel = normalizeLabel((labelElement.textContent || input.value || "").trim());
      return options = checkboxLabel ? [checkboxLabel] : [],
        {
          type: fieldType,
          label: label,
          required: isFieldRequired(input, labelElement) || (0, _navigation.isTikTokUsdsPrivacyPolicy)(label, document.location),
          options: options,
          $checkboxs: [input],
          $input: inputElement,
          $label: labelElement
        }
    }
    if ("radio" === input.type) {
      fieldType = _enums.FIELD_TYPE.RADIOGROUP;
      let radios = getRadioGroupInputs(input, container);
      if (0 === radios.length) return null;
      let groupLabelElement = findLabelElement(radios[0]) || labelElement,
        groupLabel = normalizeLabel(groupLabelElement?.textContent?.trim() || "");
      if (!groupLabel) return null;
      options = getRadioOptionLabels(radios, root);
      let radioParent = radios[0].closest("fieldset") || radios[0].closest("div") || groupLabelElement?.closest("fieldset") || container;
      return {
        type: fieldType,
        label: groupLabel,
        required: radios.some(radio => radio.required) || (groupLabelElement?.textContent?.includes("*") ?? false),
        options: options,
        $radioParent: radioParent,
        $input: radios[0],
        $label: groupLabelElement || radioParent
      }
    }
    if (inputElement = input, isDateRangeLabel(label)) {
      let dateRangeInputs = getTikTokUsdsDateRangeInputs(input);
      return dateRangeInputs.length > 1 && dateRangeInputs[0] !== input
        ? null
        : {
          type: fieldType = _enums.FIELD_TYPE.DATE,
          label: label,
          required: isFieldRequired(input, labelElement),
          description: getTikTokRuleDescription(label),
          $input: inputElement,
          $label: labelElement
        }
    }
    return {
      type: fieldType = _enums.FIELD_TYPE.TEXT,
      label: label,
      required: isFieldRequired(input, labelElement),
      description: getTikTokTextRuleDescription(label),
      $input: inputElement,
      $label: labelElement
    }
  }
  if ("SELECT" === element.tagName) {
    let select = element;
    return select.disabled
      ? null
      : (fieldType = _enums.FIELD_TYPE.SELECT,
        inputElement = select,
        options = getSelectOptions(select),
        {
          type: fieldType,
          label: label,
          required: isFieldRequired(select, labelElement),
          options: options,
          $input: inputElement,
          $label: labelElement
        })
  }
  if ("TEXTAREA" === element.tagName) {
    let textarea = element;
    return textarea.disabled || textarea.readOnly
      ? null
      : (inputElement = textarea, isDateRangeLabel(label))
        ? {
          type: fieldType = _enums.FIELD_TYPE.DATE,
          label: label,
          required: isFieldRequired(textarea, labelElement),
          description: getTikTokRuleDescription(label),
          $input: inputElement,
          $label: labelElement
        }
        : {
          type: fieldType = _enums.FIELD_TYPE.TEXT,
          label: label,
          required: isFieldRequired(textarea, labelElement),
          description: getTikTokTextRuleDescription(label),
          $input: inputElement,
          $label: labelElement
        }
  }
  return null
}
function extractRulesFromContainer(container, root, extractOptions) {
  let formControls = Array.from(container.querySelectorAll("input, select, textarea")),
    excludedSections = extractOptions?.excludedSectionContainers,
    excludedSectionSet = excludedSections && excludedSections.length > 0 ? new Set(excludedSections) : null,
    seenRadioNames = new Set,
    rules = [];
  for (let control of formControls) {
    if (excludedSectionSet) {
      let sectionContainer = findSectionContainer(control);
      if (sectionContainer && excludedSectionSet.has(sectionContainer)) continue
    } else if (extractOptions?.excludeEduOrEmployment && isInEduOrEmploymentSection(control)) continue;
    if (control instanceof HTMLInputElement && "radio" === control.type) {
      let radioName = (control.name || "").trim();
      if (!radioName || seenRadioNames.has(radioName)) continue;
      seenRadioNames.add(radioName)
    }
    let rule = buildRuleFromElement(control, container, root);
    rule && rules.push(rule)
  }
  return rules
}
function getSectionEntries(section) {
  let arrayCards = Array.from(section.querySelectorAll('[class*="apply-form-array-card-content__"] .register-form-group-wrapper'));
  if (arrayCards.length > 0) return arrayCards;
  let resumeItems = Array.from(section.querySelectorAll(".createFormSection-formList .resumeEditForm-item"));
  if (resumeItems.length > 0) return resumeItems;
  let childEntries = Array.from(section.children)
    .filter(child => {
      let childElement = child;
      return childElement.querySelector(".ud-formily-item")
        || childElement.querySelector(".atsx-form-item")
        || childElement.querySelector("input, select, textarea")
    });
  return childEntries.length > 0
    ? childEntries
    : section.querySelector(".ud-formily-item, .atsx-form-item, input, select, textarea") ? [section] : []
}
function getEducationRules() {
  let educationSection = findSectionByKeywords([EDUCATION_SECTION_KEYWORDS]);
  if (!educationSection) return [];
  let root = document.body,
    entries = getSectionEntries(educationSection),
    educationRules = [],
    sectionLabel = getSectionTitle(educationSection) || "Education";
  for (let entry of entries) {
    let childRules = extractRulesFromContainer(entry, root);
    for (let childRule of childRules)
      childRule.type === _enums.FIELD_TYPE.DATE && (childRule.description = TIKTOK_EDUCATION_DATE_RANGE_DESCRIPTION);
    0 !== childRules.length
      && educationRules.push({
        type: _enums.FIELD_TYPE.EDUCATION,
        label: sectionLabel,
        required: true,
        children: childRules,
        options: buildTikTokSectionOptions(childRules)
      })
  }
  return educationRules
}
function getExperienceRules() {
  let experienceSection = findSectionByKeywords(EXPERIENCE_SECTION_KEYWORD_GROUPS);
  if (!experienceSection) return [];
  let root = document.body,
    entries = getSectionEntries(experienceSection),
    experienceRules = [],
    sectionLabel = getSectionTitle(experienceSection) || "Work Experience";
  for (let entry of entries) {
    let childRules = extractRulesFromContainer(entry, root);
    0 !== childRules.length
      && experienceRules.push({
        type: _enums.FIELD_TYPE.EMPLOYMENT,
        label: sectionLabel,
        required: true,
        children: childRules,
        options: buildTikTokSectionOptions(childRules)
      })
  }
  return experienceRules
}
function refreshTikTokSectionOptions(rules) {
  for (let rule of rules)
    (rule.type === _enums.FIELD_TYPE.EDUCATION || rule.type === _enums.FIELD_TYPE.EMPLOYMENT)
      && Array.isArray(rule.children)
      && (rule.options = buildTikTokSectionOptions(rule.children))
}
async function extractRules() {
  if ((0, _bytedanceTiktokAccountRoute.isByteDanceTikTokAccountUrl)(
    document.location?.href ?? "",
    "tiktok"
  )) return [];
  let root = document.body,
    rules = [],
    educationRules = getEducationRules(),
    experienceRules = getExperienceRules();
  console.debug(`[tiktok][rules] structured sections education=${educationRules.length}, employment=${experienceRules.length}`),
    rules.push(...educationRules),
    rules.push(...experienceRules);
  let excludedSectionContainers = [...getEduOrEmploymentSections()];
  return rules.push(...extractRulesFromContainer(root, root, {
    excludeEduOrEmployment: true,
    excludedSectionContainers: excludedSectionContainers
  })),
    await hydrateSelectOptions(rules, root),
    refreshTikTokSectionOptions(rules),
    rules.push({
      type: _enums.FIELD_TYPE.SELECT,
      label: "Which social networking platform did you hear about this opportunity? Choose the option(s) that influenced your decision to apply.",
      required: false,
      options: [..._answer.SOCIAL_NETWORKING_PLATFORM_OPTIONS]
    }),
    rules.push({
      type: _enums.FIELD_TYPE.TEXT,
      label: "Where else did you hear about this opportunity, that is not listed above as an option?",
      required: false
    }),
    rules
}
function flattenRules(rules) {
  let flattened = [], queue = [...rules];
  for (; queue.length;) {
    let rule = queue.shift();
    flattened.push(rule);
    let ruleWithChildren = rule;
    if (Array.isArray(ruleWithChildren.children)) for (let child of ruleWithChildren.children) queue.push(child)
  }
  return flattened
}
function collectUdSelectOptions(input) {
  let udSelect = input.closest(".ud__select"),
    inlineItems = udSelect?.querySelectorAll(".ud__select__list__item"),
    inlineOptions = inlineItems && inlineItems.length
      ? Array.from(new Set(Array.from(inlineItems).map(item => (item.textContent || "").trim()).filter(Boolean)))
      : [];
  if (inlineOptions.length) return inlineOptions;
  let inputRect = input.getBoundingClientRect(),
    dropdowns = Array.from(document.querySelectorAll(".ud__select__dropdown")),
    bestDropdown = null;
  for (let dropdown of dropdowns) {
    let dropdownItems = dropdown.querySelectorAll(".ud__select__list__item");
    if (!dropdownItems || 0 === dropdownItems.length) continue;
    let dropdownRect = dropdown.getBoundingClientRect(),
      deltaX = (dropdownRect.left || 0) - (inputRect.left || 0),
      deltaY = (dropdownRect.top || 0) - (inputRect.bottom || 0),
      distance = Math.hypot(deltaX, deltaY),
      widthDiffRatio = inputRect.width > 0 ? Math.abs(dropdownRect.width - inputRect.width) / inputRect.width : 0,
      score = distance + 200 * widthDiffRatio;
    (!bestDropdown || score < bestDropdown.score) && (bestDropdown = { el: dropdown, score: score })
  }
  if (!bestDropdown) return [];
  let bestDropdownItems = bestDropdown.el.querySelectorAll(".ud__select__list__item");
  return Array.from(new Set(Array.from(bestDropdownItems).map(item => (item.textContent || "").trim()).filter(Boolean)))
}
function isInEducationSection(element) {
  let section = findSectionContainer(element);
  if (!section) return false;
  let sectionTitle = getSectionTitleLower(section);
  return sectionTitle.includes("education")
}
function shouldHydrateAtsxSelectOptions(input) {
  let atsxSelect = input.closest(".atsx-select");
  return !!atsxSelect
    && (!isInEducationSection(input)
      || !atsxSelect.classList.contains("atsx-select-combobox") && !atsxSelect.classList.contains("atsx-select-no-arrow"))
}
async function hydrateSelectOptions(rules, _root) {
  let allRules = flattenRules(rules),
    emptySelectRules = allRules.filter(rule => rule.type === _enums.FIELD_TYPE.SELECT && Array.isArray(rule.options) && (rule.options?.length ?? 0) === 0);
  for (let selectRule of emptySelectRules) {
    let input = selectRule.$input;
    if (!input || !(input instanceof HTMLElement)) continue;
    let udSelect = input.closest(".ud__select"),
      atsxSelect = input.closest(".atsx-select");
    if (!udSelect && !atsxSelect || atsxSelect && !shouldHydrateAtsxSelectOptions(input)) continue;
    try {
      input.scrollIntoView({ block: "center", behavior: "auto" })
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 80));
    try {
      input.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })),
        input.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true })),
        input.click()
    } catch {}
    await new Promise(resolve => setTimeout(resolve, udSelect ? 120 : 200));
    let options = [];
    if (udSelect) options = collectUdSelectOptions(input);
    else if (atsxSelect) {
      let listboxId = input.getAttribute("aria-controls") || "",
        listbox = (listboxId ? document.getElementById(listboxId) : null) || document.querySelector('[role="listbox"]');
      if (listbox) {
        let optionElements = "Phone Country Code" === selectRule.label
          ? listbox.querySelectorAll(".atsx-phone-select-dropdown-menu-item[data-cy][data-val]")
          : listbox.querySelectorAll('[role="option"], li, [class*="list__item"]');
        for (let optionElement of Array.from(optionElements)) {
          let optionText = (optionElement.textContent || "").trim();
          optionText && options.push(optionText)
        }
        options = Array.from(new Set(options))
      }
    }
    options.length && (selectRule.options = options),
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
      document.dispatchEvent(new KeyboardEvent("keyup", { key: "Escape", bubbles: true })),
      await new Promise(resolve => setTimeout(resolve, 50))
  }
}
async function getFormSnapshot(rules) {
  if ((0, _bytedanceTiktokAccountRoute.isByteDanceTikTokAccountUrl)(
    document.location?.href ?? "",
    "tiktok"
  ))
    return { education: [], employment: [] };
  let root = document.body,
    snapshot = {},
    readControlValue = element => {
      if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
        if ("checkbox" === element.type || "radio" === element.type) return;
        if (element instanceof HTMLInputElement && element.classList.contains("atsx-date-picker-period-hidden-input")) {
          let periodMonthPicker = element.closest(".atsx-date-picker-period-month");
          if (periodMonthPicker) {
            let periodLabels = Array.from(periodMonthPicker.querySelectorAll(".atsx-date-picker-period-month-label")),
              formatPeriodLabel = periodLabel => {
                if (!periodLabel) return "";
                let year = periodLabel.querySelector('[data-cy="year"]')?.textContent?.trim() || "",
                  month = periodLabel.querySelector('[data-cy="month"]')?.textContent?.trim() || "",
                  yearUpper = year.toUpperCase(),
                  monthUpper = month.toUpperCase();
                return "PRESENT" === yearUpper ? "Present" : year && month && "YYYY" !== yearUpper && "MM" !== monthUpper ? `${year}-${month}` : ""
              },
              startDate = formatPeriodLabel(periodLabels[0]),
              endDate = formatPeriodLabel(periodLabels[1]);
            return startDate && endDate ? `${startDate} - ${endDate}` : startDate || endDate || ""
          }
          return ""
        }
        return (element.value || "").trim()
      }
      if (element instanceof HTMLSelectElement)
        return element.options?.[element.selectedIndex]?.textContent?.trim()?.trim() || "";
      let udSelect = element.closest?.(".ud__select");
      if (udSelect) {
        let selectedItem = udSelect.querySelector(".ud__select__selector__selectItem");
        if (selectedItem) return (selectedItem.textContent || "").trim();
        let tagElements = Array.from(udSelect.querySelectorAll('.ud__select__selector__content [class*="tag"], .ud__select__selector__content .ud__tag')),
          tagTexts = tagElements.map(tag => (tag.textContent || "").trim()).filter(Boolean);
        return Array.from(new Set(tagTexts))
      }
      let atsxSelect = element.closest?.(".atsx-select");
      if (atsxSelect) {
        let selectedValueElement = atsxSelect.querySelector(".atsx-select-selection-selected-value"),
          valueElement = selectedValueElement?.querySelector("[data-cy-value]")
            || selectedValueElement?.querySelector(".atsx-clamp-content"),
          selectedText = valueElement?.getAttribute?.("data-cy-value")
            || valueElement?.textContent?.trim()
            || selectedValueElement?.textContent?.trim()
            || "";
        return "Please choose" === (selectedText = selectedText.trim()) && (selectedText = ""),
          selectedText
      }
    },
    getRuleValue = fieldRule => {
      let{ $input: input, type: fieldType, $checkboxs: checkboxes, options: options } = fieldRule;
      if (!input || !document.contains(input)) return "";
      if (fieldType === _enums.FIELD_TYPE.CHECKBOX) {
        if (checkboxes?.length) {
          let checkedValues = checkboxes.map((checkbox, index) => checkbox.checked ? options?.[index] || "Checked" : null).filter(Boolean);
          return 1 === checkedValues.length ? checkedValues[0] : checkedValues
        }
        return input.checked || false
      }
      if (fieldType === _enums.FIELD_TYPE.RADIOGROUP) {
        let radioParent = fieldRule.$radioParent || root;
        if (!document.contains(radioParent)) return "";
        let checkedRadio = radioParent.querySelector(`input[type=radio][name="${CSS.escape(input.name || "")}"]:checked`);
        return checkedRadio ? normalizeLabel((checkedRadio.closest("label")?.textContent || checkedRadio.value || "").trim()) : ""
      }
      let value = readControlValue(input);
      return undefined !== value ? value : ""
    };
  for (let rule of rules)
    rule.type !== _enums.FIELD_TYPE.EDUCATION
      && rule.type !== _enums.FIELD_TYPE.EMPLOYMENT
      && "$input" in rule
      && rule.$input
      && (snapshot[rule.label] = getRuleValue(rule));
  let educationRules = getEducationRules(),
    education = educationRules.map(educationRule => {
      let entrySnapshot = {};
      return educationRule.children.forEach(childRule => {
        entrySnapshot[childRule.label] = getRuleValue(childRule)
      }),
        entrySnapshot
    }),
    experienceRules = getExperienceRules(),
    employment = experienceRules.map(experienceRule => {
      let entrySnapshot = {};
      return experienceRule.children.forEach(childRule => {
        entrySnapshot[childRule.label] = getRuleValue(childRule)
      }),
        entrySnapshot
    });
  return { ...snapshot, education: education, employment: employment }
}

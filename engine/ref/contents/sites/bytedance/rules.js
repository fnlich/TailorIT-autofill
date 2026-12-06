var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "BYTEDANCE_DATE_RANGE_DESCRIPTION",
    () => BYTEDANCE_DATE_RANGE_DESCRIPTION
  ),
  parcelHelpers.export(
    exports,
    "LINKEDIN_PROFILE_URL_DESCRIPTION",
    () => LINKEDIN_PROFILE_URL_DESCRIPTION
  ),
  parcelHelpers.export(
    exports,
    "getBytedanceSelectRuleLabel",
    () => getBytedanceSelectRuleLabel
  ),
  parcelHelpers.export(
    exports,
    "getBytedanceTextRuleDescription",
    () => getBytedanceTextRuleDescription
  ),
  parcelHelpers.export(
    exports,
    "getBytedanceRuleDescription",
    () => getBytedanceRuleDescription
  ),
  parcelHelpers.export(
    exports,
    "buildBytedanceSectionOptions",
    () => buildBytedanceSectionOptions
  ),
  parcelHelpers.export(
    exports,
    "refreshBytedanceStructuredSectionOptions",
    () => refreshBytedanceStructuredSectionOptions
  ),
  parcelHelpers.export(
    exports,
    "applyBytedanceHydratedSelectOptions",
    () => applyBytedanceHydratedSelectOptions
  ),
  parcelHelpers.export(exports, "getEducationRules", () => getEducationRules),
  parcelHelpers.export(exports, "getExperienceRules", () => getExperienceRules),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot),
  parcelHelpers.export(exports, "getPrivacyPolicyCheckboxes", () => getPrivacyPolicyCheckboxes);
var _bytedanceTiktokAccountRoute = require("~core/bytedance-tiktok-account-route"),
  _enums = require("~core/enums"),
  _answer = require("./answer");
let EDUCATION_SECTION_KEYWORDS = ["education"],
  WORK_EXPERIENCE_SECTION_KEYWORD_GROUPS = [["work", "experience"]],
  BYTEDANCE_DATE_RANGE_DESCRIPTION = 'Use YYYY-MM format. This is a date range with two separate inputs: start and end. Return as "YYYY-MM / YYYY-MM"; if the record is current, return "YYYY-MM / Present".',
  LINKEDIN_PROFILE_URL_DESCRIPTION = "Return the applicant's LinkedIn profile URL. If no LinkedIn URL is available, return an empty string.";
function cleanLabelText(text) {
  return text.replace(/[*\uff0a]\s*$/g, "").trim().replace(/\s+/g, " ")  // \uff0a = full-width *
}
function getBytedanceSelectRuleLabel(input, label) {
  let isPhoneCountryCodeSelect = input.classList.contains("ud__select__selector__search__input")
    && !!input.closest(".ud__input-group")
    && "mobile" === label.trim().toLowerCase();
  return isPhoneCountryCodeSelect ? "Phone Country Code" : label
}
function isDateRangeLabel(label) {
  let normalizedLabel = label.toLowerCase().trim().replace(/\s+/g, " ");
  return "start & end date" === normalizedLabel
}
function getBytedanceTextRuleDescription(label) {
  let labelKey = cleanLabelText(label).replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
  return "urlid" === labelKey ? LINKEDIN_PROFILE_URL_DESCRIPTION : undefined
}
function getBytedanceRuleDescription(label) {
  return isDateRangeLabel(label) ? BYTEDANCE_DATE_RANGE_DESCRIPTION : getBytedanceTextRuleDescription(label)
}
function buildBytedanceSectionOptions(rules) {
  return rules.map(rule => ({
    type: rule.type,
    label: rule.label,
    ...rule.options?.length ? { options: rule.options } : {},
    ...rule.description ? { description: rule.description } : {}
  }))
}
function refreshBytedanceStructuredSectionOptions(rules) {
  for (let rule of rules) {
    if (rule.type !== _enums.FIELD_TYPE.EDUCATION && rule.type !== _enums.FIELD_TYPE.EMPLOYMENT) continue;
    let sectionRule = rule;
    Array.isArray(sectionRule.children) && (sectionRule.options = buildBytedanceSectionOptions(sectionRule.children))
  }
}
function applyBytedanceHydratedSelectOptions(rule, options) {
  options.length > 0 && (rule.options = options)
}
function findLabelElement(input) {
  let labelableInput = input, labels = labelableInput.labels;
  if (labels && labels.length > 0) {
    let firstLabelText = (labels[0].textContent || "").trim();
    if (firstLabelText) return labels[0]
  }
  let inputId = input.id;
  if (inputId) {
    let labelFor = document.querySelector(`label[for="${CSS.escape(inputId)}"]`);
    if (labelFor) return labelFor
  }
  let atsxFormItem = input.closest(".atsx-form-item");
  if (atsxFormItem) {
    let atsxLabel = atsxFormItem.querySelector(".atsx-form-item-label label") || atsxFormItem.querySelector("label");
    if (atsxLabel) return atsxLabel
  }
  let formilyItem = input.closest(".ud-formily-item");
  if (formilyItem) {
    let formilyLabel = formilyItem.querySelector(".ud-formily-item-label label")
      || formilyItem.querySelector("label")
      || formilyItem.querySelector(".ud-formily-item-label-content")
      || formilyItem.querySelector(".ud-formily-item-label");
    if (formilyLabel) return formilyLabel
  }
  let wrappingLabel = input.closest("label");
  if (wrappingLabel) return wrappingLabel;
  let container = input.closest('[class*="form-item"]') || input.closest("div, fieldset, li, section, form"),
    fallbackLabel = container?.querySelector("label") || container?.parentElement?.querySelector("label");
  return fallbackLabel || null
}
function getSectionContainer(element) {
  let moduleWrapper = element.closest('[class*="applyFormModuleWrapper__"]');
  if (moduleWrapper) return moduleWrapper;
  let looseWrapper = element.closest('[class*="applyFormModuleWrapper"]');
  return looseWrapper ? looseWrapper.closest('[class*="applyFormModuleWrapper__"]') || looseWrapper : null
}
function getSectionTitleLower(sectionContainer) {
  let titleText = sectionContainer.querySelector(".applyFormModuleWrapper-text")?.textContent
    || sectionContainer.querySelector(".applyFormModuleWrapper-title")?.textContent
    || "";
  return (titleText || "").trim().toLowerCase()
}
function getSectionTitle(sectionContainer) {
  let titleText = sectionContainer.querySelector(".applyFormModuleWrapper-text")?.textContent
    || sectionContainer.querySelector(".applyFormModuleWrapper-title")?.textContent
    || "";
  return (titleText || "").trim()
}
function findSectionContainer(keywordGroups) {
  let sectionContainers = Array.from(document.querySelectorAll('[class*="applyFormModuleWrapper__"]'));
  for (let keywords of keywordGroups) {
    let matchedContainer = sectionContainers.find(container => {
      let sectionTitle = getSectionTitleLower(container);
      return keywords.every(keyword => sectionTitle.includes(keyword))
    });
    if (matchedContainer) return matchedContainer
  }
  return null
}
function isInEduOrEmploymentSection(element) {
  let sectionContainer = getSectionContainer(element);
  if (!sectionContainer) return false;
  let sectionTitle = getSectionTitleLower(sectionContainer);
  return !!(EDUCATION_SECTION_KEYWORDS.some(keyword => sectionTitle.includes(keyword)) || sectionTitle.includes("experience"))
}
function getStructuredSectionContainers() {
  let sectionContainers = Array.from(document.querySelectorAll('[class*="applyFormModuleWrapper__"]'));
  return sectionContainers.filter(container => {
    let sectionTitle = getSectionTitleLower(container);
    return sectionTitle.includes("education") || sectionTitle.includes("experience")
  })
}
function isFieldRequired(input, label) {
  let labelText = (label?.textContent || "").trim(),
    formilyItem = input.closest(".ud-formily-item"),
    hasAsterisk = !!formilyItem?.querySelector(".ud-formily-item-asterisk");
  return hasAsterisk
    || labelText.includes("*")
    || (label?.className?.toLowerCase().includes("required") ?? false)
    || input instanceof HTMLInputElement && input.required
    || input instanceof HTMLSelectElement && input.required
    || input instanceof HTMLTextAreaElement && input.required
    || false
}
function getNativeSelectOptions(select) {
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
    let rawLabel = root.querySelector(`label[for="${CSS.escape(radio.id)}"]`)?.textContent || radio.value,
      optionLabel = (rawLabel || "").trim();
    optionLabel && optionLabels.push(optionLabel)
  }
  return optionLabels
}
function buildRule(input, container, root) {
  let fieldType;
  let labelElement = findLabelElement(input);
  if (!labelElement) return null;
  let rawLabelText = labelElement.textContent?.trim() || "",
    label = cleanLabelText(rawLabelText);
  if (!label) return null;
  let lowerLabel = label.toLowerCase();
  if ("preferred work location" === lowerLabel) return null;
  let targetInput = null, options = [];
  if (input instanceof HTMLInputElement && input.classList.contains("atsx-select-search__field")) {
    if ((0, _answer.isSkippableInput)(input)) return null;
    let atsxSelect = input.closest(".atsx-select"),
      labelLower = label.toLowerCase(),
      isFreeTextCombobox = labelLower.includes("school")
        || !!atsxSelect?.classList.contains("atsx-select-combobox")
        || !!atsxSelect?.classList.contains("atsx-select-no-arrow");
    if (isFreeTextCombobox) return fieldType = _enums.FIELD_TYPE.TEXT,
      targetInput = input,
      {
        type: fieldType,
        label: label,
        required: isFieldRequired(input, labelElement),
        $input: targetInput,
        $label: labelElement
      };
    fieldType = _enums.FIELD_TYPE.SELECT;
    let selectTrigger = input.closest('[role="combobox"]') || input.closest(".atsx-select-selection") || input.closest(".atsx-select");
    return targetInput = selectTrigger || input,
      options = [],
      {
        type: fieldType,
        label: label,
        required: isFieldRequired(input, labelElement),
        options: options,
        $input: targetInput,
        $label: labelElement
      }
  }
  if (input instanceof HTMLInputElement && "combobox" === input.getAttribute("role") && input.closest(".ud__select")) {
    if ((0, _answer.isSkippableInput)(input)) return null;
    let selectLabel = getBytedanceSelectRuleLabel(input, label),
      udSelect = input.closest(".ud__select"),
      selector = udSelect?.querySelector(".ud__select__selector");
    targetInput = selector || input;
    let collectOptionTexts = items => {
        if (!items || 0 === items.length) return [];
        let texts = Array.from(items).map(item => (item.textContent || "").trim()).filter(Boolean);
        return Array.from(new Set(texts))
      },
      inlineItems = udSelect?.querySelectorAll(".ud__select__list__item");
    if (0 === (options = collectOptionTexts(inlineItems)).length && targetInput) {
      let inputRect = targetInput.getBoundingClientRect(),
        visibleDropdowns = Array.from(document.querySelectorAll(".ud__select__dropdown")).filter(isDropdownVisible),
        bestDropdown = null;
      for (let dropdown of visibleDropdowns) {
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
      if (bestDropdown) {
        let bestItems = bestDropdown.el.querySelectorAll(".ud__select__list__item");
        options = collectOptionTexts(bestItems)
      }
    }
    return {
      type: _enums.FIELD_TYPE.SELECT,
      label: selectLabel,
      required: isFieldRequired(input, labelElement),
      options: options,
      $input: targetInput,
      $label: labelElement
    }
  }
  if ("INPUT" === input.tagName) {
    let inputElement = input;
    if ((0, _answer.isSkippableInput)(inputElement)) return null;
    if ("checkbox" === inputElement.type) {
      let controlText = (inputElement.closest(".atsx-form-item-control")?.textContent
        || inputElement.closest(".atsx-form-item")?.textContent
        || "").toLowerCase();
      if (controlText.includes("privacy policy")) return null;
      fieldType = _enums.FIELD_TYPE.CHECKBOX,
        targetInput = inputElement;
      let checkboxLabel = cleanLabelText((labelElement.textContent || inputElement.value || "").trim());
      return options = checkboxLabel ? [checkboxLabel] : [],
        {
          type: fieldType,
          label: label,
          required: isFieldRequired(inputElement, labelElement),
          options: options,
          $checkboxs: [inputElement],
          $input: targetInput,
          $label: labelElement
        }
    }
    if ("radio" === inputElement.type) {
      fieldType = _enums.FIELD_TYPE.RADIOGROUP;
      let radios = getRadioGroupInputs(inputElement, container);
      if (0 === radios.length) return null;
      let groupLabelElement = findLabelElement(radios[0]) || labelElement,
        groupLabel = cleanLabelText(groupLabelElement?.textContent?.trim() || "");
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
    return (targetInput = inputElement, isDateRangeLabel(label))
      ? {
        type: fieldType = _enums.FIELD_TYPE.DATE,
        label: label,
        required: isFieldRequired(inputElement, labelElement),
        description: getBytedanceRuleDescription(label),
        $input: targetInput,
        $label: labelElement
      }
      : {
        type: fieldType = _enums.FIELD_TYPE.TEXT,
        label: label,
        required: isFieldRequired(inputElement, labelElement),
        description: getBytedanceTextRuleDescription(label),
        $input: targetInput,
        $label: labelElement
      }
  }
  if ("SELECT" === input.tagName) {
    let selectElement = input;
    return selectElement.disabled
      ? null
      : (fieldType = _enums.FIELD_TYPE.SELECT,
        targetInput = selectElement,
        options = getNativeSelectOptions(selectElement),
        {
          type: fieldType,
          label: label,
          required: isFieldRequired(selectElement, labelElement),
          options: options,
          $input: targetInput,
          $label: labelElement
        })
  }
  if ("TEXTAREA" === input.tagName) {
    let textarea = input;
    return textarea.disabled || textarea.readOnly
      ? null
      : (targetInput = textarea, isDateRangeLabel(label))
        ? {
          type: fieldType = _enums.FIELD_TYPE.DATE,
          label: label,
          required: isFieldRequired(textarea, labelElement),
          description: getBytedanceRuleDescription(label),
          $input: targetInput,
          $label: labelElement
        }
        : {
          type: fieldType = _enums.FIELD_TYPE.TEXT,
          label: label,
          required: isFieldRequired(textarea, labelElement),
          description: getBytedanceTextRuleDescription(label),
          $input: targetInput,
          $label: labelElement
        }
  }
  return null
}
function extractRulesFromContainer(container, root, extractOptions) {
  let fields = Array.from(container.querySelectorAll("input, select, textarea")),
    excludedSectionContainers = extractOptions?.excludedSectionContainers,
    excludedSectionSet = excludedSectionContainers && excludedSectionContainers.length > 0 ? new Set(excludedSectionContainers) : null,
    seenRadioNames = new Set,
    seenDateRangePickers = new Set,
    rules = [];
  for (let field of fields) {
    if (field instanceof HTMLInputElement) {
      let dateRangePicker = field.closest(".throne-biz-date-range-picker-wrapper");
      if (dateRangePicker) {
        if (seenDateRangePickers.has(dateRangePicker)) continue;
        seenDateRangePickers.add(dateRangePicker)
      }
    }
    if (excludedSectionSet) {
      let sectionContainer = getSectionContainer(field);
      if (sectionContainer && excludedSectionSet.has(sectionContainer)) continue
    } else if (extractOptions?.excludeEduOrEmployment && isInEduOrEmploymentSection(field)) continue;
    if (field instanceof HTMLInputElement && "radio" === field.type) {
      let radioName = (field.name || "").trim();
      if (!radioName || seenRadioNames.has(radioName)) continue;
      seenRadioNames.add(radioName)
    }
    let rule = buildRule(field, container, root);
    rule && rules.push(rule)
  }
  return rules
}
function getSectionEntries(sectionContainer) {
  let cardGroups = Array.from(sectionContainer.querySelectorAll('[class*="apply-form-array-card-content__"] .register-form-group-wrapper'));
  if (cardGroups.length > 0) return cardGroups;
  let childGroups = Array.from(sectionContainer.children)
    .filter(child => {
      let childElement = child;
      return childElement.querySelector(".ud-formily-item") || childElement.querySelector("input, select, textarea")
    });
  return childGroups.length > 0
    ? childGroups
    : sectionContainer.querySelector(".ud-formily-item, input, select, textarea") ? [sectionContainer] : []
}
function getEducationRules() {
  let sectionContainer = findSectionContainer([EDUCATION_SECTION_KEYWORDS]);
  if (!sectionContainer) return [];
  let root = document.body,
    entries = getSectionEntries(sectionContainer),
    rules = [],
    sectionLabel = getSectionTitle(sectionContainer) || "Education";
  for (let entry of entries) {
    let children = extractRulesFromContainer(entry, root);
    0 !== children.length
      && rules.push({
        type: _enums.FIELD_TYPE.EDUCATION,
        label: sectionLabel,
        required: true,
        children: children,
        options: buildBytedanceSectionOptions(children)
      })
  }
  return rules
}
function getExperienceRules(experienceType = "work") {
  let sectionContainer = findSectionContainer("internship" === experienceType ? [["internship", "experience"]] : WORK_EXPERIENCE_SECTION_KEYWORD_GROUPS);
  if (!sectionContainer) return [];
  let root = document.body,
    entries = getSectionEntries(sectionContainer),
    rules = [],
    sectionLabel = getSectionTitle(sectionContainer) || "Work Experience";
  for (let entry of entries) {
    let children = extractRulesFromContainer(entry, root);
    0 !== children.length
      && rules.push({
        type: _enums.FIELD_TYPE.EMPLOYMENT,
        label: sectionLabel,
        required: true,
        children: children,
        options: buildBytedanceSectionOptions(children)
      })
  }
  return rules
}
async function extractRules() {
  if ((0, _bytedanceTiktokAccountRoute.isByteDanceTikTokAccountUrl)(
    document.location?.href ?? "",
    "bytedance"
  )) return [];
  let root = document.body, rules = [];
  rules.push(...getEducationRules()),
    rules.push(...getExperienceRules());
  let structuredSectionContainers = [...getStructuredSectionContainers()];
  return rules.push(...extractRulesFromContainer(root, root, {
    excludeEduOrEmployment: true,
    excludedSectionContainers: structuredSectionContainers
  })),
    await hydrateSelectOptions(rules, root),
    refreshBytedanceStructuredSectionOptions(rules),
    rules
}
function flattenRules(rules) {
  let flattened = [], queue = [...rules];
  for (; queue.length;) {
    let rule = queue.shift();
    flattened.push(rule);
    let parentRule = rule;
    if (Array.isArray(parentRule.children)) for (let child of parentRule.children) queue.push(child)
  }
  return flattened
}
async function collectVirtualListOptions(dropdown) {
  let listHolder = dropdown.querySelector(".rc-virtual-list-holder");
  if (!listHolder) return [];
  let listContent = listHolder.firstElementChild;
  if (!listContent) return [];
  let totalHeight = listContent.scrollHeight || listContent.offsetHeight;
  if (totalHeight <= listHolder.clientHeight) return [];
  let optionTexts = new Set,
    collectVisibleOptions = () => {
      let items = dropdown.querySelectorAll(".ud__select__list__item");
      for (let item of Array.from(items)) {
        let text = (item.textContent || "").trim();
        text && optionTexts.add(text)
      }
    };
  listHolder.dispatchEvent(new WheelEvent("wheel", { deltaY: -totalHeight, bubbles: true, cancelable: true })),
    await new Promise(resolve => setTimeout(resolve, 60)),
    collectVisibleOptions();
  let scrollStep = Math.max(listHolder.clientHeight - 32, 32),
    maxSteps = Math.ceil(totalHeight / scrollStep) + 2;
  for (let i = 0; i < maxSteps; i++) {
    let previousSize = optionTexts.size;
    if (listHolder.dispatchEvent(new WheelEvent("wheel", { deltaY: scrollStep, bubbles: true, cancelable: true })),
      await new Promise(resolve => setTimeout(resolve, 60)),
      collectVisibleOptions(),
      i > 0 && optionTexts.size === previousSize)
      break
  }
  return Array.from(optionTexts)
}
function findVisibleDropdown(input) {
  let udSelect = input.closest(".ud__select"),
    ownDropdown = udSelect?.querySelector(".ud__select__dropdown");
  if (ownDropdown && isDropdownVisible(ownDropdown)) return ownDropdown;
  let inputRect = input.getBoundingClientRect(),
    visibleDropdowns = Array.from(document.querySelectorAll(".ud__select__dropdown")).filter(isDropdownVisible),
    bestDropdown = null;
  for (let dropdown of visibleDropdowns) {
    let dropdownRect = dropdown.getBoundingClientRect(),
      deltaX = (dropdownRect.left || 0) - (inputRect.left || 0),
      deltaY = (dropdownRect.top || 0) - (inputRect.bottom || 0),
      distance = Math.hypot(deltaX, deltaY),
      widthDiffRatio = inputRect.width > 0 ? Math.abs(dropdownRect.width - inputRect.width) / inputRect.width : 0,
      score = distance + 200 * widthDiffRatio;
    (!bestDropdown || score < bestDropdown.score) && (bestDropdown = { el: dropdown, score: score })
  }
  return bestDropdown?.el ?? null
}
function isDropdownVisible(dropdown) {
  if (dropdown.classList.contains("ud__select__dropdown-hidden")) return false;
  let rect = dropdown.getBoundingClientRect();
  if (0 === rect.width && 0 === rect.height) return false;
  let style = getComputedStyle(dropdown);
  return "none" !== style.display && "hidden" !== style.visibility
}
function getDropdownOptionTexts(dropdown) {
  let items = dropdown.querySelectorAll(".ud__select__list__item");
  return items && 0 !== items.length
    ? Array.from(new Set(Array.from(items).map(item => (item.textContent || "").trim()).filter(Boolean)))
    : []
}
function readSelectOptions(input) {
  let udSelect = input.closest(".ud__select"),
    inlineItems = udSelect?.querySelectorAll(".ud__select__list__item"),
    inlineOptions = inlineItems && inlineItems.length
      ? Array.from(new Set(Array.from(inlineItems).map(item => (item.textContent || "").trim()).filter(Boolean)))
      : [];
  if (inlineOptions.length) return inlineOptions;
  let inputRect = input.getBoundingClientRect(),
    visibleDropdowns = Array.from(document.querySelectorAll(".ud__select__dropdown")).filter(isDropdownVisible),
    bestDropdown = null;
  for (let dropdown of visibleDropdowns) {
    let dropdownOptions = getDropdownOptionTexts(dropdown);
    if (0 === dropdownOptions.length) continue;
    let dropdownRect = dropdown.getBoundingClientRect(),
      deltaX = (dropdownRect.left || 0) - (inputRect.left || 0),
      deltaY = (dropdownRect.top || 0) - (inputRect.bottom || 0),
      distance = Math.hypot(deltaX, deltaY),
      widthDiffRatio = inputRect.width > 0 ? Math.abs(dropdownRect.width - inputRect.width) / inputRect.width : 0,
      score = distance + 200 * widthDiffRatio;
    (!bestDropdown || score < bestDropdown.score) && (bestDropdown = { el: dropdown, score: score })
  }
  return bestDropdown ? getDropdownOptionTexts(bestDropdown.el) : []
}
async function hydrateSelectOptions(rules, _root) {
  let allRules = flattenRules(rules),
    emptySelectRules = allRules.filter(rule => rule.type === _enums.FIELD_TYPE.SELECT && Array.isArray(rule.options) && (rule.options?.length ?? 0) === 0);
  for (let selectRule of emptySelectRules) {
    let input = selectRule.$input;
    if (!input || !(input instanceof HTMLElement)) continue;
    let udSelect = input.closest(".ud__select"),
      atsxSelect = input.closest(".atsx-select");
    if (!udSelect && !atsxSelect) continue;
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
    if (udSelect) {
      let dropdown = findVisibleDropdown(input);
      dropdown && (options = await collectVirtualListOptions(dropdown)),
        0 === options.length && (options = readSelectOptions(input))
    } else if (atsxSelect) {
      let listboxId = input.getAttribute("aria-controls") || "",
        listbox = (listboxId ? document.getElementById(listboxId) : null) || document.querySelector('[role="listbox"]');
      if (listbox) {
        let optionNodes = listbox.querySelectorAll('[role="option"], li, [class*="list__item"]');
        for (let optionNode of Array.from(optionNodes)) {
          let optionText = (optionNode.textContent || "").trim();
          optionText && options.push(optionText)
        }
        options = Array.from(new Set(options))
      }
    }
    applyBytedanceHydratedSelectOptions(selectRule, options),
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
      document.dispatchEvent(new KeyboardEvent("keyup", { key: "Escape", bubbles: true })),
      await new Promise(resolve => setTimeout(resolve, 50))
  }
}
async function getFormSnapshot(rules) {
  if ((0, _bytedanceTiktokAccountRoute.isByteDanceTikTokAccountUrl)(
    document.location?.href ?? "",
    "bytedance"
  ))
    return { education: [], employment: [] };
  let root = document.body,
    snapshot = {},
    readInputValue = input => {
      if (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) {
        if ("checkbox" === input.type || "radio" === input.type) return;
        if (input instanceof HTMLInputElement && input.classList.contains("atsx-date-picker-period-hidden-input")) {
          let periodPicker = input.closest(".atsx-date-picker-period-month");
          if (periodPicker) {
            let periodLabels = Array.from(periodPicker.querySelectorAll(".atsx-date-picker-period-month-label")),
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
        return (input.value || "").trim()
      }
      if (input instanceof HTMLSelectElement)
        return input.options?.[input.selectedIndex]?.textContent?.trim()?.trim() || "";
      let udSelect = input.closest?.(".ud__select");
      if (udSelect) {
        let selectedItem = udSelect.querySelector(".ud__select__selector__selectItem");
        if (selectedItem) return (selectedItem.textContent || "").trim();
        let tags = Array.from(udSelect.querySelectorAll('.ud__select__selector__content [class*="tag"], .ud__select__selector__content .ud__tag')),
          tagTexts = tags.map(tag => (tag.textContent || "").trim()).filter(Boolean);
        return Array.from(new Set(tagTexts))
      }
      let atsxSelect = input.closest?.(".atsx-select");
      if (atsxSelect) {
        let selectedValue = atsxSelect.querySelector(".atsx-select-selection-selected-value"),
          valueNode = selectedValue?.querySelector("[data-cy-value]") || selectedValue?.querySelector(".atsx-clamp-content"),
          selectedText = valueNode?.getAttribute?.("data-cy-value")
            || valueNode?.textContent?.trim()
            || selectedValue?.textContent?.trim()
            || "";
        return "Please choose" === (selectedText = selectedText.trim()) && (selectedText = ""),
          selectedText
      }
    },
    getRuleValue = rule => {
      let{ $input: input, type: type, $checkboxs: checkboxes, options: options } = rule;
      if (!input || !document.contains(input)) return "";
      if (type === _enums.FIELD_TYPE.CHECKBOX) {
        if (checkboxes?.length) {
          let checkedLabels = checkboxes.map((checkbox, index) => checkbox.checked ? options?.[index] || "Checked" : null).filter(Boolean);
          return 1 === checkedLabels.length ? checkedLabels[0] : checkedLabels
        }
        return input.checked || false
      }
      if (type === _enums.FIELD_TYPE.RADIOGROUP) {
        let radioParent = rule.$radioParent || root;
        if (!document.contains(radioParent)) return "";
        let checkedRadio = radioParent.querySelector(`input[type=radio][name="${CSS.escape(input.name || "")}"]:checked`);
        return checkedRadio ? cleanLabelText((checkedRadio.closest("label")?.textContent || checkedRadio.value || "").trim()) : ""
      }
      let value = readInputValue(input);
      return undefined !== value ? value : ""
    };
  for (let topLevelRule of rules)
    topLevelRule.type !== _enums.FIELD_TYPE.EDUCATION
      && topLevelRule.type !== _enums.FIELD_TYPE.EMPLOYMENT
      && "$input" in topLevelRule
      && topLevelRule.$input
      && (snapshot[topLevelRule.label] = getRuleValue(topLevelRule));
  let educationRules = getEducationRules(),
    education = educationRules.map(educationRule => {
      let educationEntry = {};
      return educationRule.children.forEach(child => {
        educationEntry[child.label] = getRuleValue(child)
      }),
        educationEntry
    }),
    experienceRules = [...getExperienceRules(), ...getExperienceRules("internship")],
    employment = experienceRules.map(experienceRule => {
      let employmentEntry = {};
      return experienceRule.children.forEach(child => {
        employmentEntry[child.label] = getRuleValue(child)
      }),
        employmentEntry
    });
  return { ...snapshot, education: education, employment: employment }
}
function isPrivacyPolicyCheckbox(checkbox) {
  if ("checkbox" !== checkbox.type) return false;
  if (checkbox.closest(".resumeEdit-privacyArea")) return true;
  let contextText = (checkbox.closest(".atsx-form-item-control")?.textContent || checkbox.closest("label")?.textContent || "").trim()
    .toLowerCase();
  return contextText.includes("privacy policy")
}
function getPrivacyPolicyCheckboxes() {
  return Array.from(document.querySelectorAll('input[type="checkbox"], input.atsx-checkbox-input'))
    .filter(isPrivacyPolicyCheckbox)
}

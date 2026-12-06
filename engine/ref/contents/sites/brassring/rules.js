var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "BRASSRING_GPA_DESCRIPTION", () => BRASSRING_GPA_DESCRIPTION),
  parcelHelpers.export(
    exports,
    "buildBrassringDateFormatDescription",
    () => buildBrassringDateFormatDescription
  ),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getEducationRules", () => getEducationRules),
  parcelHelpers.export(exports, "getExperienceRules", () => getExperienceRules),
  parcelHelpers.export(exports, "getEducationRule", () => getEducationRule),
  parcelHelpers.export(exports, "getExperienceRule", () => getExperienceRule),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _messaging = require("@plasmohq/messaging"),
  _enums = require("~core/enums");
let FIELD_CONTAINER_SELECTOR = ".fieldcontain",
  RESUME_WIDGET_SELECTOR = "#resumewidget.resumesection",
  ATTACHMENT_CATEGORY_SELECTOR = "#AttachementCatagory",
  EDUCATION_LIST_SELECTOR = "ul.educationList, ul[class*='educationList'], ul[aria-label^='Education history']",
  EXPERIENCE_LIST_SELECTOR = "ul.experienceList, ul[class*='experienceList'], ul[aria-label^='Work experience'], ul[aria-label^='Experience']",
  TRANSLATION_ELEMENT_SELECTOR = ".immersive-translate-target-wrapper, [data-immersive-translate-translation-element-mark]",
  BRASSRING_GPA_DESCRIPTION = "Return GPA as numbers only, for example 3.88. Do not include a denominator such as /4.00.",
  DISABILITY_SIGNATURE_DATE_DESCRIPTION = "This is the signature date for Voluntary Self-Identification of Disability. Return today's date.",
  MOST_RECENT_EDUCATION_LABEL = "This is my most recent education";
function buildBrassringDateFormatDescription(placeholder, options = {}) {
  let dateFormat = placeholder.trim() || "M/D/YYYY",
    pickerHint = options.monthPicker ? "Use the opened month picker." : "Use the opened date picker.";
  return`${pickerHint} Return the value in ${dateFormat} format.`
}
let PLACEHOLDER_OPTION_TEXTS = new Set(["choose...", "placeholder_choose", "select", "select one", "- select -", "-- select --", "no matches"]),
  FULL_PAGE_SIZE = 1e3,
  SKIPPED_STANDALONE_LABELS = new Set(["major area of study", "responsibilities"]),
  EMPLOYER_FIELD_PATTERN = /^Employer(\d+)$/i,
  EMPLOYER_JOB_TITLE_FIELD_PATTERN = /^Employer(\d+)JobTitle$/i;
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}
function isElementVisible(element) {
  let current = element;
  for (; current && current !== document.documentElement;) {
    let computedStyle = window.getComputedStyle(current);
    if (current.hidden
      || "true" === current.getAttribute("aria-hidden")
      || current.classList.contains("hidden")
      || current.classList.contains("hiddenField")
      || current.classList.contains("hide")
      || "none" === computedStyle.display
      || "hidden" === computedStyle.visibility
      || "collapse" === computedStyle.visibility)
      return false;
    current = current.parentElement
  }
  return true
}
function getCleanText(node) {
  if (!node) return "";
  let clone = node.cloneNode(true);
  return clone.querySelectorAll(TRANSLATION_ELEMENT_SELECTOR)
    .forEach(translationNode => translationNode.remove()),
    (clone.textContent || "").replace(/\*/g, "").replace(/\s+/g, " ").trim()
}
function getFieldLabelElement(field) {
  return field.querySelector("label.ListView, label[id$='-label'], label")
}
function getFieldLabelText(field) {
  return getCleanText(getFieldLabelElement(field))
}
function normalizeText(text) {
  return text
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
}
function appendOtherSuffix(label, input) {
  if (!input || /\bother\b/i.test(label)) return label;
  let normalizedLabel = normalizeText(label);
  if (!normalizedLabel) return label;
  let isOtherField = [
      input.getAttribute("aria-label"),
      input.getAttribute("title"),
      input.getAttribute("name"),
      input.getAttribute("dbfieldname"),
      input.id
    ].map(attribute => normalizeText(attribute || ""))
    .some(normalizedAttribute => /\bother\b/i.test(normalizedAttribute) && normalizedAttribute.includes(normalizedLabel));
  return isOtherField ? `${label} other` : label
}
function isSkippedStandaloneField(field, label) {
  return SKIPPED_STANDALONE_LABELS.has(label.trim().toLowerCase())
    && !field.closest(`${EDUCATION_LIST_SELECTOR}, ${EXPERIENCE_LIST_SELECTOR}`)
}
function hasAttachmentCategory(field) {
  return !!field.querySelector(ATTACHMENT_CATEGORY_SELECTOR)
}
function shouldSkipField(field, label) {
  return isSkippedStandaloneField(field, label) || hasAttachmentCategory(field)
}
function isFieldRequired(field) {
  return !!field.querySelector(".requiredFieldIndicator")
    || !!field.querySelector("[aria-required='true'], .required, [required]")
}
function isDisabilitySignatureDate(field, label) {
  if (!/^date$/i.test(label.trim())) return false;
  let sibling = field.previousElementSibling;
  for (let i = 0; sibling && i < 6; i++) {
    if (getCleanText(sibling).includes("Voluntary Self-Identification of Disability")) return true;
    sibling = sibling.previousElementSibling
  }
  return false
}
function belongsToField(element, field) {
  return element.closest(FIELD_CONTAINER_SELECTOR) === field
}
function isMeaningfulOption(optionText) {
  let normalizedText = optionText.trim().toLowerCase();
  return !!normalizedText && !PLACEHOLDER_OPTION_TEXTS.has(normalizedText)
}
function hasPlaceholderOption(select) {
  return Array.from(select.options)
    .some(option => {
      let optionText = getOptionText(option).trim().toLowerCase();
      return PLACEHOLDER_OPTION_TEXTS.has(optionText)
    })
}
function dedupeOptions(options) {
  let seen = new Set, uniqueOptions = [];
  for (let option of options) {
    let trimmedOption = option.trim(),
      optionKey = trimmedOption.toLowerCase();
    !isMeaningfulOption(trimmedOption)
      || seen.has(optionKey)
      || (seen.add(optionKey), uniqueOptions.push(trimmedOption))
  }
  return uniqueOptions
}
function getOptionText(option) {
  let text = getCleanText(option) || option.getAttribute("aria-label") || option.label || "";
  if (text.trim()) return text.trim();
  let optionValue = option.value.trim();
  return /^\d+$/.test(optionValue) ? "" : optionValue
}
function getSelectOptions(select) {
  return dedupeOptions(Array.from(select.options).map(getOptionText))
}
function isYesNoOptions(options) {
  let normalizedOptions = options.map(option => option.trim().toLowerCase());
  return 2 === normalizedOptions.length && normalizedOptions.includes("yes") && normalizedOptions.includes("no")
}
function isStateLabel(label) {
  let normalizedLabel = normalizeText(label).replace(/[\/]+/g, " ");
  return [
    "state", "province", "state province", "state region province", "state region province county",
    "current state", "current province", "current state province"
  ].includes(normalizedLabel)
}
function findAutocompleteInput(field, select) {
  let linkedInput = select.id ? document.getElementById(`${select.id}-input`) : null;
  return linkedInput
    || field.querySelector("input.ui-search-widget, input.ui-autocomplete-input, input[name^='visible-input-']")
}
function findSelectForAutocompleteInput(input) {
  let selectId = input.id?.endsWith("-input") ? input.id.slice(0, -6) : "";
  return selectId ? document.getElementById(selectId) : null
}
function simulateClick(element) {
  element.scrollIntoView({ block: "center", inline: "nearest" }),
    element.dispatchEvent(new MouseEvent("mousedown", { bubbles: true })),
    element.dispatchEvent(new MouseEvent("mouseup", { bubbles: true })),
    element.dispatchEvent(new MouseEvent("click", { bubbles: true }))
}
function findListboxes(field, select, input) {
  let listboxIds = [
      input.getAttribute("aria-owns"),
      input.getAttribute("aria-controls"),
      input.id ? `${input.id}_listbox` : "",
      select.id ? `${select.id}-input_listbox` : "",
      select.id ? `${select.id}-menu` : ""
    ].filter(listboxId => !!listboxId),
    listboxes = listboxIds.map(id => document.getElementById(id)).filter(listbox => !!listbox);
  if (listboxes.length > 0) return listboxes;
  let fieldListboxes = Array.from(field.querySelectorAll(".ui-autocomplete, [role='listbox'], ul[id$='_listbox']"));
  return fieldListboxes.length > 0
    ? fieldListboxes
    : Array.from(document.querySelectorAll(".ui-autocomplete.ui-front, ul.ui-autocomplete, [role='listbox']"))
      .filter(isElementVisible)
}
function getRenderedOptions(field, select, input) {
  let menuItems = findListboxes(field, select, input)
    .flatMap(listbox => Array.from(listbox.querySelectorAll("li.ui-menu-item, .ui-menu-item-wrapper, [role='option'], li")));
  return dedupeOptions(menuItems.map(menuItem => getCleanText(menuItem.querySelector(".ui-menu-item-wrapper") || menuItem)))
}
function closeAutocomplete(input) {
  let jquery = window.jQuery || window.$;
  try {
    jquery?.fn?.autocomplete && jquery(input).autocomplete("close")
  } catch {}
  input.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
    input.dispatchEvent(new KeyboardEvent("keyup", { key: "Escape", bubbles: true })),
    input.blur()
}
async function openFullPageAutocomplete(input) {
  if (!input.id) return false;
  try {
    let response = await (0, _messaging.sendToBackground)({ name: "openBrassringFullPageAutocomplete", body: { inputId: input.id } });
    return response?.opened === true
  } catch {
    return false
  }
}
async function loadAutocompleteOptions(field, select, input, loadOptions = {}) {
  let readOptions = () => {
      let nativeOptions = loadOptions.captureNativeOptions ? getSelectOptions(select) : [];
      return nativeOptions.length > 1 ? nativeOptions : getRenderedOptions(field, select, input)
    },
    initialOptions = readOptions();
  if (initialOptions.length > 0 && !loadOptions.forceRefresh) return initialOptions;
  let initialSignature = initialOptions.map(option => option.toLowerCase()).join("\x01"),
    dropdownTrigger = field.querySelector(".ui-icon-triangle-1-s, [ng-click*='blanketSearch']"),
    jquery = window.jQuery || window.$,
    originalPageSize = window.pageSize,
    applyFullPageSize = () => {
      loadOptions.fullPage && (window.pageSize = FULL_PAGE_SIZE, input.pageIndex = 0)
    },
    restorePageSize = () => {
      loadOptions.fullPage && (undefined === originalPageSize ? delete window.pageSize : window.pageSize = originalPageSize)
    };
  try {
    let isOpenedByBackground = !!loadOptions.fullPage && await openFullPageAutocomplete(input);
    if (!isOpenedByBackground) {
      input.focus();
      let clickTarget = dropdownTrigger || input,
        handleTriggerEvent = () => applyFullPageSize();
      loadOptions.fullPage
        ? (clickTarget.addEventListener("mousedown", handleTriggerEvent, { capture: true, once: true }),
          clickTarget.addEventListener("click", handleTriggerEvent, { capture: true, once: true }))
        : applyFullPageSize(),
        simulateClick(clickTarget),
        dropdownTrigger || applyFullPageSize();
      try {
        !dropdownTrigger && jquery?.fn?.autocomplete && jquery(input).autocomplete("search", "-1")
      } catch {}
    }
    let loadedOptions = [];
    for (let attempt = 0; attempt < 12; attempt++) {
      await sleep(100), loadedOptions = readOptions();
      let signature = loadedOptions.map(loadedOption => loadedOption.toLowerCase()).join("\x01");
      if (loadedOptions.length > 0 && (!loadOptions.forceRefresh || signature !== initialSignature)) break
    }
    return loadedOptions
  } finally {
    restorePageSize(), closeAutocomplete(input)
  }
}
async function hydrateRuleOptions(rule) {
  if (rule.type !== _enums.FIELD_TYPE.SELECT
    && rule.type !== _enums.FIELD_TYPE.MULTI_SELECT
    && rule.type !== _enums.FIELD_TYPE.SEARCH)
    return;
  let selectRule = rule, ruleInput = selectRule.$input;
  if (!ruleInput) return;
  let select = ruleInput instanceof HTMLSelectElement
      ? ruleInput
      : ruleInput instanceof HTMLInputElement ? findSelectForAutocompleteInput(ruleInput) : null,
    field = ruleInput.closest(FIELD_CONTAINER_SELECTOR);
  if (!select
    || !field
    || selectRule.type !== _enums.FIELD_TYPE.SEARCH && (selectRule.options || []).length > 0 && !hasPlaceholderOption(select)) return;
  let autocompleteInput = ruleInput instanceof HTMLInputElement ? ruleInput : findAutocompleteInput(field, select);
  if (!autocompleteInput) return;
  let isStateField = isStateLabel(selectRule.label),
    initialRenderedCount = isStateField ? getRenderedOptions(field, select, autocompleteInput).length : 0,
    options = await loadAutocompleteOptions(field, select, autocompleteInput, {
      forceRefresh: isStateField,
      fullPage: isStateField,
      captureNativeOptions: isStateField
    });
  options.length > 0 && (selectRule.options = options),
    isStateField
      && console.info(`[BrassRingAutofill] state-options-hydrated ${JSON.stringify({
        label: selectRule.label,
        selectId: select.id,
        initialRenderedCount: initialRenderedCount,
        optionCount: options.length,
        requestedPageSize: FULL_PAGE_SIZE
      })}`)
}
function getRadioLabel(radio) {
  let labelForRadio = radio.id ? document.querySelector(`label[for="${radio.id}"]`) : null,
    labelElement = labelForRadio || radio.closest("label"),
    labelText = getCleanText(labelElement) || getCleanText(radio.nextElementSibling) || radio.value;
  return labelText
}
function getCheckboxLabel(checkbox) {
  let labelForCheckbox = checkbox.id ? document.querySelector(`label[for="${checkbox.id}"]`) : null,
    labelElement = labelForCheckbox || checkbox.closest("label");
  return getCleanText(labelElement) || getCleanText(checkbox.nextElementSibling) || checkbox.value || "Yes"
}
function buildChoiceRule(field, label, labelElement, required) {
  let radios = Array.from(field.querySelectorAll("input[type='radio']"))
    .filter(radio => !radio.disabled && belongsToField(radio, field));
  if (radios.length > 0)
    return {
      type: _enums.FIELD_TYPE.RADIOGROUP,
      label: label,
      required: required,
      options: radios.map(getRadioLabel).filter(Boolean),
      $input: radios[0],
      $label: labelElement,
      $radioParent: field
    };
  let checkboxes = Array.from(field.querySelectorAll("input[type='checkbox']"))
    .filter(checkbox => !checkbox.disabled && belongsToField(checkbox, field));
  return checkboxes.length > 0
    ? {
      type: _enums.FIELD_TYPE.CHECKBOX,
      label: label,
      required: required,
      options: 1 === checkboxes.length ? ["Yes", "No"] : checkboxes.map(getCheckboxLabel).filter(Boolean),
      $label: labelElement,
      $checkboxs: checkboxes
    }
    : null
}
function buildStandaloneCheckboxRule(checkbox) {
  let labelForCheckbox = checkbox.id ? document.querySelector(`label[for="${checkbox.id}"]`) : null,
    wrappingLabel = checkbox.closest("label"),
    nextSibling = checkbox.nextElementSibling,
    previousSibling = checkbox.previousElementSibling,
    field = checkbox.closest(FIELD_CONTAINER_SELECTOR),
    fieldLabel = field ? getFieldLabelElement(field) : null,
    parent = checkbox.parentElement,
    labelElement = labelForCheckbox
      || wrappingLabel
      || (getCleanText(nextSibling) ? nextSibling : null)
      || (getCleanText(previousSibling) ? previousSibling : null)
      || fieldLabel
      || parent,
    labelText = getCleanText(labelForCheckbox)
      || getCleanText(wrappingLabel)
      || getCleanText(nextSibling)
      || getCleanText(previousSibling)
      || getCleanText(fieldLabel)
      || getCleanText(parent)
      || checkbox.getAttribute("aria-label")
      || checkbox.title
      || checkbox.value;
  return labelElement && labelText
    ? {
      type: _enums.FIELD_TYPE.CHECKBOX,
      label: labelText,
      required: false,
      options: ["Yes", "No"],
      $label: labelElement,
      $checkboxs: [checkbox]
    }
    : null
}
function buildSelectRule(field, label, labelElement, required) {
  let select = Array.from(field.querySelectorAll("select"))
    .find(candidate => !candidate.disabled && belongsToField(candidate, field));
  if (!select) return null;
  let autocompleteInput = findAutocompleteInput(field, select),
    options = getSelectOptions(select),
    input = autocompleteInput || select;
  return (isYesNoOptions(options)
    && console.info(`[BrassRingAutofill] binary-select-rule-extracted ${JSON.stringify({
      label: label,
      required: required,
      id: select.id,
      name: select.name,
      options: options,
      hasSelectmenuButton: !!(select.id && document.getElementById(`${select.id}-button`))
    })}`),
    select.multiple || select.classList.contains("multiselect"))
    ? {
      type: _enums.FIELD_TYPE.MULTI_SELECT,
      label: label,
      required: required,
      options: options,
      $input: input,
      $label: labelElement
    }
    : autocompleteInput
      ? {
        type: _enums.FIELD_TYPE.SEARCH,
        label: label,
        required: required,
        options: options,
        $input: autocompleteInput,
        $label: labelElement
      }
      : {
        type: _enums.FIELD_TYPE.SELECT,
        label: label,
        required: required,
        options: options,
        $input: input,
        $label: labelElement
      }
}
function buildTextRule(field, label, labelElement, required) {
  let input = Array.from(field.querySelectorAll("textarea, input:not([type='hidden']):not([type='file']):not([type='radio']):not([type='checkbox']):not([type='button']):not([type='submit'])"))
    .find(candidate => !(candidate.disabled
        || !belongsToField(candidate, field)
        || candidate instanceof HTMLInputElement
          && (candidate.classList.contains("ui-search-widget")
            || candidate.name?.startsWith("visible-input-")
            || candidate.id?.endsWith("-input")
            || "password" === candidate.type))
      && isElementVisible(candidate));
  if (!input) return null;
  let placeholder = input instanceof HTMLInputElement ? input.placeholder : "",
    isDateField = field.classList.contains("datefield")
      || input.classList.contains("datestring")
      || input.classList.contains("hasDatepicker")
      || !!input.closest("[datepicker]")
      || /^(m|mm|d|dd|y|yy|yyyy)[m/dy/-]*$/i.test(placeholder)
      || /\bdate\b/i.test(label),
    rule = {
      type: isDateField ? _enums.FIELD_TYPE.DATE : _enums.FIELD_TYPE.TEXT,
      label: label,
      required: required,
      $input: input,
      $label: labelElement
    };
  if ("MMM-YYYY" === placeholder
    || input.classList.contains("monthyear")
    || input.classList.contains("monthYear")
    || /year\/month|month\/year/i.test(label))
    rule.description = buildBrassringDateFormatDescription(placeholder || "MMM-YYYY", { monthPicker: true });
  else if (/^gpa$/i.test(label.trim())) rule.description = BRASSRING_GPA_DESCRIPTION;
  else if (isDateField) {
    let dateFormat = placeholder ? placeholder.toUpperCase().replace(/Y+/g, "YYYY") : "M/D/YYYY",
      errorText = getCleanText(field.querySelector(".error, [class*='error']")),
      todayHint = /today/i.test(label) ? "Return today's date" : "";
    rule.description = [
        buildBrassringDateFormatDescription(dateFormat),
        isDisabilitySignatureDate(field, label) ? DISABILITY_SIGNATURE_DATE_DESCRIPTION : "",
        todayHint.trim(),
        errorText
      ].filter(Boolean)
      .join(". ")
  }
  return rule
}
function extractFieldRule(field) {
  if (!isElementVisible(field) || field.closest(RESUME_WIDGET_SELECTOR)) return null;
  let labelElement = getFieldLabelElement(field),
    label = getFieldLabelText(field);
  if (!labelElement || !label || /captcha|verification code/i.test(label) || shouldSkipField(field, label)) return null;
  let required = isFieldRequired(field),
    rule = buildSelectRule(field, label, labelElement, required)
      || buildTextRule(field, label, labelElement, required)
      || buildChoiceRule(field, label, labelElement, required);
  return rule ? (rule.label = appendOtherSuffix(rule.label, rule.$input), rule) : null
}
function getRuleInput(rule) {
  return rule.$input || null
}
function getRuleDbFieldName(rule) {
  return getRuleInput(rule)?.getAttribute("dbfieldname") || ""
}
function isInsideHistoryList(field) {
  return !!field.closest(`${EDUCATION_LIST_SELECTOR}, ${EXPERIENCE_LIST_SELECTOR}`)
}
function normalizeLabel(label) {
  return label.replace(/\s+/g, " ").trim().toLowerCase()
}
function isEmployerSlotRule(rule, slotIndex) {
  let dbFieldName = getRuleDbFieldName(rule),
    normalizedLabel = normalizeLabel(rule.label);
  return dbFieldName.toLowerCase() === `employer${slotIndex}`.toLowerCase()
    || dbFieldName.toLowerCase() === `employer${slotIndex}jobtitle`.toLowerCase()
    || "employer" === normalizedLabel
    || "job title" === normalizedLabel
    || "from" === normalizedLabel
    || "to" === normalizedLabel
}
function buildGroupRule(type, label, input, children) {
  return 0 === children.length
    ? null
    : {
      type: type,
      label: label,
      required: children.some(child => child.required),
      $input: input,
      children: children,
      options: buildChildOptions(children)
    }
}
function buildChildOptions(children) {
  return children.map(child => ({
    label: child.label,
    type: child.type,
    options: child.options,
    ...child.description ? { description: child.description } : {}
  }))
}
async function hydrateRuleTree(rule) {
  await hydrateRuleOptions(rule);
  let children = rule.children;
  if (Array.isArray(children)) {
    for (let child of children) await hydrateRuleTree(child);
    rule.options = buildChildOptions(children)
  }
}
function getEmployerSlotGroups() {
  let fieldRules = Array
      .from(document.querySelectorAll(FIELD_CONTAINER_SELECTOR))
      .filter(field => !isInsideHistoryList(field))
      .map(field => ({ field: field, rule: extractFieldRule(field) }))
      .filter(entry => !!entry.rule),
    slotStarts = fieldRules.map((entry, index) => ({
        index: index,
        slotIndex: getRuleDbFieldName(entry.rule).match(EMPLOYER_FIELD_PATTERN)?.[1]
      }))
      .filter(slotStart => !!slotStart.slotIndex);
  return slotStarts.map((slotStart, slotPosition) => {
      let endIndex = slotStarts[slotPosition + 1]?.index ?? fieldRules.length,
        slotEntries = fieldRules.slice(slotStart.index, endIndex)
          .filter(entry => isEmployerSlotRule(entry.rule, slotStart.slotIndex)),
        hasEmployer = slotEntries.some(entry => getRuleDbFieldName(entry.rule).match(EMPLOYER_FIELD_PATTERN)?.[1] === slotStart.slotIndex),
        hasJobTitle = slotEntries.some(entry => getRuleDbFieldName(entry.rule).match(EMPLOYER_JOB_TITLE_FIELD_PATTERN)?.[1] === slotStart.slotIndex);
      return hasEmployer && hasJobTitle
        ? {
          fields: slotEntries.map(entry => entry.field),
          children: slotEntries.map(entry => entry.rule)
        }
        : null
    })
    .filter(group => !!group)
}
function getEmployerSlotFields() {
  return new Set(getEmployerSlotGroups().flatMap(group => group.fields))
}
function getEmployerSlotRules(limit) {
  let groups = getEmployerSlotGroups(),
    limitedGroups = "number" == typeof limit ? groups.slice(0, limit) : groups;
  return limitedGroups.map(group => buildGroupRule(
      _enums.FIELD_TYPE.EMPLOYMENT,
      "Work Experience",
      getRuleInput(group.children[0]) || undefined,
      group.children
    ))
    .filter(Boolean)
}
function getHistoryLists(kind) {
  let selector = "education" === kind ? EDUCATION_LIST_SELECTOR : EXPERIENCE_LIST_SELECTOR;
  return Array.from(document.querySelectorAll(selector)).filter(isElementVisible)
}
function buildHistoryRule(list, type, label) {
  let fieldRules = Array
      .from(list.querySelectorAll(FIELD_CONTAINER_SELECTOR))
      .map(extractFieldRule)
      .filter(rule => !!rule),
    claimedCheckboxes = new Set;
  fieldRules.forEach(rule => {
    rule.type === _enums.FIELD_TYPE.CHECKBOX
      && Array.isArray(rule.$checkboxs)
      && rule.$checkboxs.forEach(checkbox => claimedCheckboxes.add(checkbox))
  });
  let standaloneCheckboxRules = Array
      .from(list.querySelectorAll("input[type='checkbox']"))
      .filter(checkbox => !checkbox.disabled && !claimedCheckboxes.has(checkbox))
      .map(buildStandaloneCheckboxRule)
      .filter(rule => !!rule),
    children = [...fieldRules, ...standaloneCheckboxRules];
  return buildGroupRule(type, label, list, children)
}
function getHistoryRules(kind, limit) {
  let fieldType = "education" === kind ? _enums.FIELD_TYPE.EDUCATION : _enums.FIELD_TYPE.EMPLOYMENT,
    label = "education" === kind ? "Education" : "Work Experience",
    lists = getHistoryLists(kind);
  if ("experience" === kind && 0 === lists.length) return getEmployerSlotRules(limit);
  let limitedLists = "number" == typeof limit ? lists.slice(0, limit) : lists;
  return limitedLists.map(list => buildHistoryRule(list, fieldType, label)).filter(Boolean)
}
async function extractRules() {
  let fields = Array.from(document.querySelectorAll(FIELD_CONTAINER_SELECTOR)),
    employerSlotFields = getEmployerSlotFields(),
    rules = [],
    seenInputs = new Set;
  for (let field of fields) {
    if (isInsideHistoryList(field) || employerSlotFields.has(field)) continue;
    let rule = extractFieldRule(field);
    if (!rule) continue;
    await hydrateRuleOptions(rule);
    let input = rule.$input;
    input && seenInputs.has(input) || (input && seenInputs.add(input), rules.push(rule))
  }
  let educationRules = getHistoryRules("education", 1);
  for (let educationRule of educationRules) await hydrateRuleTree(educationRule);
  rules.push(...educationRules);
  let experienceRules = getHistoryRules("experience", 1);
  for (let experienceRule of experienceRules) await hydrateRuleTree(experienceRule);
  return rules.push(...experienceRules), rules
}
function getEducationRules() {
  return getHistoryRules("education")
}
function getExperienceRules() {
  return getHistoryRules("experience")
}
function getEducationRule(index) {
  let list = getHistoryLists("education")[index];
  return list ? buildHistoryRule(list, _enums.FIELD_TYPE.EDUCATION, "Education") : null
}
function getExperienceRule(index) {
  let list = getHistoryLists("experience")[index];
  return list ? buildHistoryRule(list, _enums.FIELD_TYPE.EMPLOYMENT, "Work Experience") : getEmployerSlotRules()[index] || null
}
function getSelectedOptionTexts(select) {
  return Array
    .from(select.selectedOptions)
    .map(option => getCleanText(option) || option.label || option.value)
    .map(text => text.trim())
    .filter(isMeaningfulOption)
}
function getSelectionItemText(item) {
  let clone = item.cloneNode(true);
  return clone.querySelectorAll("button, a, [role='button'], .ui-icon").forEach(control => control.remove()),
    getCleanText(clone).replace(/\bRemove selection\b.*$/i, "").replace(/\s+/g, " ").trim()
}
function getVisibleFields(root) {
  return Array.from(root.querySelectorAll(FIELD_CONTAINER_SELECTOR)).filter(field => isElementVisible(field))
}
function getStandaloneCheckboxValues(root) {
  let values = {},
    fieldCheckboxes = new Set(getVisibleFields(root)
      .flatMap(field => Array.from(field.querySelectorAll("input[type='checkbox']")))
      .filter(checkbox => belongsToField(checkbox, checkbox.closest(FIELD_CONTAINER_SELECTOR)))),
    standaloneCheckboxes = Array.from(root.querySelectorAll("input[type='checkbox']"))
      .filter(checkbox => !checkbox.disabled && !fieldCheckboxes.has(checkbox));
  for (let checkbox of standaloneCheckboxes) {
    let rule = buildStandaloneCheckboxRule(checkbox);
    rule?.label && (values[rule.label] = !!checkbox.checked && (getCheckboxLabel(checkbox) || "Yes"))
  }
  return values
}
function getFieldValues(root) {
  let values = {};
  for (let field of getVisibleFields(root)) {
    let label = extractFieldRule(field)?.label || getFieldLabelText(field);
    label && (values[label] = getFieldValue(field))
  }
  return { ...values, ...getStandaloneCheckboxValues(root) }
}
function getStaticText(element) {
  let clone = element.cloneNode(true);
  return clone.querySelectorAll("button, a, input, textarea, select, .requiredFieldIndicator")
    .forEach(control => control.remove()),
    getCleanText(clone)
}
function getHeadingText(element) {
  return getCleanText(element.querySelector("h1, h2, h3, h4, [role='heading']"))
}
function extractLabeledValue(text, label, nextLabels) {
  let lookahead = nextLabels.length ? `(?=\\b(?:${nextLabels.map(escapeRegExp).join("|")})\\b|$)` : "$",
    match = text.match(RegExp(`${escapeRegExp(label)}\\s*:?\\s*(.*?)\\s*${lookahead}`, "i"));
  return match?.[1]?.trim() || ""
}
function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}
function removeEmptyValues(values) {
  return Object.fromEntries(Object.entries(values)
    .filter(([, value]) => Array.isArray(value) ? value.length > 0 : "" !== value && null != value))
}
function isMostRecentEducationLabel(label) {
  return normalizeText(label) === normalizeText(MOST_RECENT_EDUCATION_LABEL)
}
function toMostRecentAnswer(value) {
  let candidates = Array.isArray(value) ? value : [value];
  for (let candidate of candidates) {
    if (true === candidate) return "Yes";
    if (false === candidate || null == candidate) continue;
    let normalized = normalizeText(String(candidate));
    if ("yes" === normalized
      || "checked" === normalized
      || "true" === normalized
      || normalized === normalizeText(MOST_RECENT_EDUCATION_LABEL)) return "Yes"
  }
  return ""
}
function normalizeMostRecentEducation(values) {
  let result = { ...values };
  for (let[key, value]of Object.entries(values)) {
    if (!isMostRecentEducationLabel(key)) continue;
    let answer = toMostRecentAnswer(value);
    delete result[key],
      answer && (result[MOST_RECENT_EDUCATION_LABEL] = answer)
  }
  return removeEmptyValues(result)
}
function getTextBySelector(root, selector) {
  return getCleanText(root.querySelector(selector))
}
function getStaticFieldValue(list, label) {
  let field = getVisibleFields(list)
    .find(candidate => getFieldLabelText(candidate).toLowerCase() === label.toLowerCase());
  if (!field) return "";
  let clone = field.cloneNode(true);
  return clone.querySelectorAll("label, button, a, input, textarea, select, .requiredFieldIndicator")
    .forEach(control => control.remove()),
    getCleanText(clone).replace(/^:\s*/, "").trim()
}
function isMostRecentEntry(list) {
  return Array.from(list.querySelectorAll(".mostRecentStaticText, [ng-if*='MostRecent']"))
    .some(marker => isElementVisible(marker) && /most recent/i.test(getCleanText(marker)))
}
function getEducationSummary(list) {
  let staticText = getStaticText(list),
    labels = ["Graduation year", "Major area of study", "Degree", "GPA"];
  return removeEmptyValues({
    "School / Educational institution": getTextBySelector(list, ":scope > li.institution h4") || getHeadingText(list),
    "Graduation year": getStaticFieldValue(list, "Graduation year") || extractLabeledValue(staticText, "Graduation year", labels.slice(1)),
    "Major area of study": getStaticFieldValue(list, "Major area of study")
      || extractLabeledValue(staticText, "Major area of study", ["Degree", "GPA"]),
    Degree: getStaticFieldValue(list, "Degree") || extractLabeledValue(staticText, "Degree", ["GPA"]),
    GPA: getStaticFieldValue(list, "GPA") || extractLabeledValue(staticText, "GPA", []),
    "This is my most recent education": isMostRecentEntry(list) ? "Yes" : ""
  })
}
function getExperienceDateRange(list) {
  let paragraph = list.querySelector(":scope > li.topParagraph.populated p[align-labels], :scope > li.topParagraph.populated p");
  if (!paragraph) return { start: "", end: "" };
  let dateTexts = Array.from(paragraph.querySelectorAll("span.fieldcontain")).map(getCleanText).filter(Boolean),
    currentText = getTextBySelector(list, ":scope > li.topParagraph [ng-if*='MostRecent']")
      || getTextBySelector(list, ":scope > li.topParagraph .mostRecent")
      || getTextBySelector(list, ":scope > li.topParagraph .current");
  return {
    start: dateTexts[0] || "",
    end: dateTexts[1] || (/most recent|present|current/i.test(currentText) ? currentText : "")
  }
}
function getExperienceSummary(list) {
  let dateRange = getExperienceDateRange(list),
    responsibilities = getStaticFieldValue(list, "Responsibilities")
      || extractLabeledValue(getStaticText(list), "Responsibilities", ["Reason for Leaving"]);
  return removeEmptyValues({
    Company: getTextBySelector(list, ":scope > li.institution h4") || getHeadingText(list),
    "Job title": getTextBySelector(
      list,
      ":scope > li.topParagraph.populated > div.fieldcontain span.ng-binding"
    ),
    "Start Year/month": dateRange.start,
    "End Year/month": dateRange.end,
    Responsibilities: responsibilities,
    "Reason for Leaving": getStaticFieldValue(list, "Reason for Leaving")
  })
}
function getHistorySnapshot(list, kind) {
  let fieldValues = getFieldValues(list),
    summary = "education" === kind ? getEducationSummary(list) : getExperienceSummary(list),
    merged = Object.keys(fieldValues).length > 0 ? removeEmptyValues({ ...summary, ...removeEmptyValues(fieldValues) }) : summary;
  return "education" === kind ? normalizeMostRecentEducation(merged) : merged
}
function getHistorySnapshots(kind) {
  let lists = getHistoryLists(kind);
  return "experience" === kind && 0 === lists.length
    ? getEmployerSlotGroups()
      .map(group => {
        let values = {};
        for (let field of group.fields) {
          let label = extractFieldRule(field)?.label || getFieldLabelText(field);
          label && (values[label] = getFieldValue(field))
        }
        return removeEmptyValues(values)
      })
      .filter(slotValues => Object.keys(slotValues).length > 0)
    : lists.map(list => getHistorySnapshot(list, kind)).filter(snapshot => Object.keys(snapshot).length > 0)
}
function getFieldValue(field) {
  let radios = Array.from(field.querySelectorAll("input[type='radio']")).filter(radio => belongsToField(radio, field));
  if (radios.length > 0) {
    let checkedRadio = radios.find(radio => radio.checked);
    return checkedRadio ? getRadioLabel(checkedRadio) : ""
  }
  let checkboxes = Array.from(field.querySelectorAll("input[type='checkbox']"))
    .filter(checkbox => belongsToField(checkbox, field));
  if (checkboxes.length > 0) {
    let checkedLabels = checkboxes.filter(checkbox => checkbox.checked).map(getCheckboxLabel).filter(Boolean);
    return 1 === checkboxes.length ? checkedLabels[0] || false : checkedLabels
  }
  let select = Array.from(field.querySelectorAll("select")).find(candidate => belongsToField(candidate, field)) || null;
  if (select) {
    if (select.multiple) {
      let selectionTexts = Array
        .from(field.querySelectorAll(".selectionList li, [id$='_selection-list'] li"))
        .map(getSelectionItemText)
        .filter(Boolean);
      return selectionTexts.length > 0 ? selectionTexts : getSelectedOptionTexts(select)
    }
    let autocompleteInput = findAutocompleteInput(field, select),
      selectedText = getSelectedOptionTexts(select)[0] || "",
      inputValue = autocompleteInput?.value?.trim() || "";
    return selectedText || (isMeaningfulOption(inputValue) ? inputValue : "")
  }
  let input = Array.from(field.querySelectorAll("textarea, input:not([type='hidden']):not([type='file']):not([type='radio']):not([type='checkbox']):not([type='button']):not([type='submit'])"))
      .find(candidate => belongsToField(candidate, field))
    || null;
  return input?.value?.trim() || ""
}
async function getFormSnapshot() {
  let snapshot = {},
    fields = getVisibleFields(document),
    employerSlotFields = getEmployerSlotFields();
  for (let field of fields) {
    if (isInsideHistoryList(field) || employerSlotFields.has(field)) continue;
    let rule = extractFieldRule(field);
    if (!rule) continue;
    let label = rule.label;
    shouldSkipField(field, label) || (snapshot[label] = getFieldValue(field))
  }
  let education = getHistorySnapshots("education");
  education.length > 0 && (snapshot.education = education);
  let employment = getHistorySnapshots("experience");
  return employment.length > 0 && (snapshot.employment = employment),
    snapshot
}

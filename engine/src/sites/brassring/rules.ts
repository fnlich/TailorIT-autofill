import { sendToBackground } from "../../platform/messaging";
import { FIELD_TYPE } from "../../constants/core-enums";
import { IMMERSIVE_TRANSLATE_SELECTOR, FIELD_CONTAINER_SELECTOR, ATTACHMENT_CATEGORY_SELECTOR, RESUME_WIDGET_SELECTOR, EDUCATION_LIST_SELECTOR, EXPERIENCE_LIST_SELECTOR, DISABILITY_SIGNATURE_DATE_DESCRIPTION, MOST_RECENT_EDUCATION_LABEL, PLACEHOLDER_OPTION_TEXTS, FULL_PAGE_SIZE, SKIPPED_STANDALONE_LABELS, EMPLOYER_FIELD_PATTERN, EMPLOYER_JOB_TITLE_FIELD_PATTERN, LABELS } from "../../constants/sites/brassring";
import { GPA_DESCRIPTION } from "../../constants/sites/shared";
export { GPA_DESCRIPTION as BRASSRING_GPA_DESCRIPTION };
export function buildBrassringDateFormatDescription(placeholder, options: Record<string, any> = {}) {
  const dateFormat = placeholder.trim() || "M/D/YYYY";
  const pickerHint = options.monthPicker ? "Use the opened month picker." : "Use the opened date picker.";
  return `${pickerHint} Return the value in ${dateFormat} format.`;
}
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
function isElementVisible(element) {
  let current = element;
  while (current && current !== document.documentElement) {
    const computedStyle = window.getComputedStyle(current);
    if (current.hidden || current.getAttribute("aria-hidden") === "true" || current.classList.contains("hidden") || current.classList.contains("hiddenField") || current.classList.contains("hide") || computedStyle.display === "none" || computedStyle.visibility === "hidden" || computedStyle.visibility === "collapse") return false;
    current = current.parentElement;
  }
  return true;
}
function getCleanText(node) {
  if (!node) return "";
  const clone = node.cloneNode(true);
  clone.querySelectorAll(IMMERSIVE_TRANSLATE_SELECTOR).forEach(translationNode => translationNode.remove());
  return (clone.textContent || "").replace(/\*/g, "").replace(/\s+/g, " ").trim();
}
function getFieldLabelElement(field) {
  return field.querySelector("label.ListView, label[id$='-label'], label");
}
function getFieldLabelText(field) {
  return getCleanText(getFieldLabelElement(field));
}
function normalizeText(text) {
  return text.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
}
function appendOtherSuffix(label, input) {
  if (!input || /\bother\b/i.test(label)) return label;
  const normalizedLabel = normalizeText(label);
  if (!normalizedLabel) return label;
  const isOtherField = [input.getAttribute("aria-label"), input.getAttribute("title"), input.getAttribute("name"), input.getAttribute("dbfieldname"), input.id].map(attribute => normalizeText(attribute || "")).some(normalizedAttribute => /\bother\b/i.test(normalizedAttribute) && normalizedAttribute.includes(normalizedLabel));
  return isOtherField ? `${label} other` : label;
}
function isSkippedStandaloneField(field, label) {
  return SKIPPED_STANDALONE_LABELS.has(label.trim().toLowerCase()) && !field.closest(`${EDUCATION_LIST_SELECTOR}, ${EXPERIENCE_LIST_SELECTOR}`);
}
function hasAttachmentCategory(field) {
  return !!field.querySelector(ATTACHMENT_CATEGORY_SELECTOR);
}
function shouldSkipField(field, label) {
  return isSkippedStandaloneField(field, label) || hasAttachmentCategory(field);
}
function isFieldRequired(field) {
  return !!field.querySelector(".requiredFieldIndicator") || !!field.querySelector("[aria-required='true'], .required, [required]");
}
function isDisabilitySignatureDate(field, label) {
  if (!/^date$/i.test(label.trim())) return false;
  let sibling = field.previousElementSibling;
  for (let i = 0; sibling && i < 6; i++) {
    if (getCleanText(sibling).includes("Voluntary Self-Identification of Disability")) return true;
    sibling = sibling.previousElementSibling;
  }
  return false;
}
function belongsToField(element, field) {
  return element.closest(FIELD_CONTAINER_SELECTOR) === field;
}
function isMeaningfulOption(optionText) {
  const normalizedText = optionText.trim().toLowerCase();
  return !!normalizedText && !PLACEHOLDER_OPTION_TEXTS.has(normalizedText);
}
function hasPlaceholderOption(select) {
  return Array.from(select.options).some(option => {
    const optionText = getOptionText(option).trim().toLowerCase();
    return PLACEHOLDER_OPTION_TEXTS.has(optionText);
  });
}
function dedupeOptions(options) {
  const seen = new Set();
  const uniqueOptions = [];
  for (const option of options) {
    const trimmedOption = option.trim();
    const optionKey = trimmedOption.toLowerCase();
    if (!(!isMeaningfulOption(trimmedOption) || seen.has(optionKey))) {
      seen.add(optionKey);
      uniqueOptions.push(trimmedOption);
    }
  }
  return uniqueOptions;
}
function getOptionText(option) {
  const text = getCleanText(option) || option.getAttribute("aria-label") || option.label || "";
  if (text.trim()) return text.trim();
  const optionValue = option.value.trim();
  return /^\d+$/.test(optionValue) ? "" : optionValue;
}
function getSelectOptions(select) {
  return dedupeOptions(Array.from(select.options).map(getOptionText));
}
function isYesNoOptions(options) {
  const normalizedOptions = options.map(option => option.trim().toLowerCase());
  return normalizedOptions.length === 2 && normalizedOptions.includes("yes") && normalizedOptions.includes("no");
}
function isStateLabel(label) {
  const normalizedLabel = normalizeText(label).replace(/[\/]+/g, " ");
  return ["state", "province", "state province", "state region province", "state region province county", "current state", "current province", "current state province"].includes(normalizedLabel);
}
function findAutocompleteInput(field, select) {
  const linkedInput = select.id ? document.getElementById(`${select.id}-input`) : null;
  return linkedInput || field.querySelector("input.ui-search-widget, input.ui-autocomplete-input, input[name^='visible-input-']");
}
function findSelectForAutocompleteInput(input) {
  const selectId = input.id?.endsWith("-input") ? input.id.slice(0, -6) : "";
  return selectId ? document.getElementById(selectId) : null;
}
function simulateClick(element) {
  element.scrollIntoView({
    block: "center",
    inline: "nearest"
  });
  element.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true
  }));
  element.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true
  }));
  element.dispatchEvent(new MouseEvent("click", {
    bubbles: true
  }));
}
function findListboxes(field, select, input) {
  const listboxIds = [input.getAttribute("aria-owns"), input.getAttribute("aria-controls"), input.id ? `${input.id}_listbox` : "", select.id ? `${select.id}-input_listbox` : "", select.id ? `${select.id}-menu` : ""].filter(listboxId => !!listboxId);
  const listboxes = listboxIds.map(id => document.getElementById(id)).filter(listbox => !!listbox);
  if (listboxes.length > 0) return listboxes;
  const fieldListboxes = Array.from(field.querySelectorAll(".ui-autocomplete, [role='listbox'], ul[id$='_listbox']"));
  return fieldListboxes.length > 0 ? fieldListboxes : Array.from(document.querySelectorAll(".ui-autocomplete.ui-front, ul.ui-autocomplete, [role='listbox']")).filter(isElementVisible);
}
function getRenderedOptions(field, select, input) {
  const menuItems = findListboxes(field, select, input).flatMap(listbox => Array.from(listbox.querySelectorAll("li.ui-menu-item, .ui-menu-item-wrapper, [role='option'], li")));
  return dedupeOptions(menuItems.map(menuItem => getCleanText(menuItem.querySelector(".ui-menu-item-wrapper") || menuItem)));
}
function closeAutocomplete(input) {
  const jquery = window.jQuery || window.$;
  try {
    if (jquery?.fn?.autocomplete) jquery(input).autocomplete("close");
  } catch {}
  input.dispatchEvent(new KeyboardEvent("keydown", {
    key: "Escape",
    bubbles: true
  }));
  input.dispatchEvent(new KeyboardEvent("keyup", {
    key: "Escape",
    bubbles: true
  }));
  input.blur();
}
async function openFullPageAutocomplete(input) {
  if (!input.id) return false;
  try {
    const response = await sendToBackground({
      name: "openBrassringFullPageAutocomplete",
      body: {
        inputId: input.id
      }
    });
    return response?.opened === true;
  } catch {
    return false;
  }
}
async function loadAutocompleteOptions(field, select, input, loadOptions: Record<string, any> = {}) {
  const readOptions = () => {
    const nativeOptions = loadOptions.captureNativeOptions ? getSelectOptions(select) : [];
    return nativeOptions.length > 1 ? nativeOptions : getRenderedOptions(field, select, input);
  };
  const initialOptions = readOptions();
  if (initialOptions.length > 0 && !loadOptions.forceRefresh) return initialOptions;
  const initialSignature = initialOptions.map(option => option.toLowerCase()).join("\x01");
  const dropdownTrigger = field.querySelector(".ui-icon-triangle-1-s, [ng-click*='blanketSearch']");
  const jquery = window.jQuery || window.$;
  const originalPageSize = window.pageSize;
  const applyFullPageSize = () => {
    if (loadOptions.fullPage) {
      window.pageSize = FULL_PAGE_SIZE;
      input.pageIndex = 0;
    }
  };
  const restorePageSize = () => {
    if (loadOptions.fullPage) if (originalPageSize === undefined) delete window.pageSize;else window.pageSize = originalPageSize;
  };
  try {
    const isOpenedByBackground = !!loadOptions.fullPage && (await openFullPageAutocomplete(input));
    if (!isOpenedByBackground) {
      input.focus();
      const clickTarget = dropdownTrigger || input;
      const handleTriggerEvent = () => applyFullPageSize();
      if (loadOptions.fullPage) {
        clickTarget.addEventListener("mousedown", handleTriggerEvent, {
          capture: true,
          once: true
        });
        clickTarget.addEventListener("click", handleTriggerEvent, {
          capture: true,
          once: true
        });
      } else applyFullPageSize();
      simulateClick(clickTarget);
      if (!dropdownTrigger) applyFullPageSize();
      try {
        if (!dropdownTrigger && jquery?.fn?.autocomplete) jquery(input).autocomplete("search", "-1");
      } catch {}
    }
    let loadedOptions = [];
    for (let attempt = 0; attempt < 12; attempt++) {
      await sleep(100);
      loadedOptions = readOptions();
      const signature = loadedOptions.map(loadedOption => loadedOption.toLowerCase()).join("\x01");
      if (loadedOptions.length > 0 && (!loadOptions.forceRefresh || signature !== initialSignature)) break;
    }
    return loadedOptions;
  } finally {
    restorePageSize();
    closeAutocomplete(input);
  }
}
async function hydrateRuleOptions(rule) {
  if (rule.type !== FIELD_TYPE.SELECT && rule.type !== FIELD_TYPE.MULTI_SELECT && rule.type !== FIELD_TYPE.SEARCH) return;
  const selectRule = rule;
  const ruleInput = selectRule.$input;
  if (!ruleInput) return;
  const select = ruleInput instanceof HTMLSelectElement ? ruleInput : ruleInput instanceof HTMLInputElement ? findSelectForAutocompleteInput(ruleInput) : null;
  const field = ruleInput.closest(FIELD_CONTAINER_SELECTOR);
  if (!select || !field || selectRule.type !== FIELD_TYPE.SEARCH && (selectRule.options || []).length > 0 && !hasPlaceholderOption(select)) return;
  const autocompleteInput = ruleInput instanceof HTMLInputElement ? ruleInput : findAutocompleteInput(field, select);
  if (!autocompleteInput) return;
  const isStateField = isStateLabel(selectRule.label);
  const initialRenderedCount = isStateField ? getRenderedOptions(field, select, autocompleteInput).length : 0;
  const options = await loadAutocompleteOptions(field, select, autocompleteInput, {
    forceRefresh: isStateField,
    fullPage: isStateField,
    captureNativeOptions: isStateField
  });
  if (options.length > 0) selectRule.options = options;
  if (isStateField) console.info(`[BrassRingAutofill] state-options-hydrated ${JSON.stringify({
    label: selectRule.label,
    selectId: select.id,
    initialRenderedCount,
    optionCount: options.length,
    requestedPageSize: FULL_PAGE_SIZE
  })}`);
}
function getRadioLabel(radio) {
  const labelForRadio = radio.id ? document.querySelector(`label[for="${radio.id}"]`) : null;
  const labelElement = labelForRadio || radio.closest("label");
  const labelText = getCleanText(labelElement) || getCleanText(radio.nextElementSibling) || radio.value;
  return labelText;
}
function getCheckboxLabel(checkbox) {
  const labelForCheckbox = checkbox.id ? document.querySelector(`label[for="${checkbox.id}"]`) : null;
  const labelElement = labelForCheckbox || checkbox.closest("label");
  return getCleanText(labelElement) || getCleanText(checkbox.nextElementSibling) || checkbox.value || "Yes";
}
function buildChoiceRule(field, label, labelElement, required) {
  const radios = Array.from(field.querySelectorAll("input[type='radio']")).filter(radio => !radio.disabled && belongsToField(radio, field));
  if (radios.length > 0) return {
    type: FIELD_TYPE.RADIOGROUP,
    label,
    required,
    options: radios.map(getRadioLabel).filter(Boolean),
    $input: radios[0],
    $label: labelElement,
    $radioParent: field
  };
  const checkboxes = Array.from(field.querySelectorAll("input[type='checkbox']")).filter(checkbox => !checkbox.disabled && belongsToField(checkbox, field));
  return checkboxes.length > 0 ? {
    type: FIELD_TYPE.CHECKBOX,
    label,
    required,
    options: checkboxes.length === 1 ? ["Yes", "No"] : checkboxes.map(getCheckboxLabel).filter(Boolean),
    $label: labelElement,
    $checkboxs: checkboxes
  } : null;
}
function buildStandaloneCheckboxRule(checkbox) {
  const labelForCheckbox = checkbox.id ? document.querySelector(`label[for="${checkbox.id}"]`) : null;
  const wrappingLabel = checkbox.closest("label");
  const nextSibling = checkbox.nextElementSibling;
  const previousSibling = checkbox.previousElementSibling;
  const field = checkbox.closest(FIELD_CONTAINER_SELECTOR);
  const fieldLabel = field ? getFieldLabelElement(field) : null;
  const parent = checkbox.parentElement;
  const labelElement = labelForCheckbox || wrappingLabel || (getCleanText(nextSibling) ? nextSibling : null) || (getCleanText(previousSibling) ? previousSibling : null) || fieldLabel || parent;
  const labelText = getCleanText(labelForCheckbox) || getCleanText(wrappingLabel) || getCleanText(nextSibling) || getCleanText(previousSibling) || getCleanText(fieldLabel) || getCleanText(parent) || checkbox.getAttribute("aria-label") || checkbox.title || checkbox.value;
  return labelElement && labelText ? {
    type: FIELD_TYPE.CHECKBOX,
    label: labelText,
    required: false,
    options: ["Yes", "No"],
    $label: labelElement,
    $checkboxs: [checkbox]
  } : null;
}
function buildSelectRule(field, label, labelElement, required) {
  const select = Array.from(field.querySelectorAll("select")).find(candidate => !candidate.disabled && belongsToField(candidate, field));
  if (!select) return null;
  const autocompleteInput = findAutocompleteInput(field, select);
  const options = getSelectOptions(select);
  const input = autocompleteInput || select;
  return (isYesNoOptions(options) && console.info(`[BrassRingAutofill] binary-select-rule-extracted ${JSON.stringify({
    label,
    required,
    id: select.id,
    name: select.name,
    options,
    hasSelectmenuButton: !!(select.id && document.getElementById(`${select.id}-button`))
  })}`), select.multiple || select.classList.contains("multiselect")) ? {
    type: FIELD_TYPE.MULTI_SELECT,
    label,
    required,
    options,
    $input: input,
    $label: labelElement
  } : autocompleteInput ? {
    type: FIELD_TYPE.SEARCH,
    label,
    required,
    options,
    $input: autocompleteInput,
    $label: labelElement
  } : {
    type: FIELD_TYPE.SELECT,
    label,
    required,
    options,
    $input: input,
    $label: labelElement
  };
}
function buildTextRule(field, label, labelElement, required) {
  const input = Array.from(field.querySelectorAll("textarea, input:not([type='hidden']):not([type='file']):not([type='radio']):not([type='checkbox']):not([type='button']):not([type='submit'])")).find(candidate => !(candidate.disabled || !belongsToField(candidate, field) || candidate instanceof HTMLInputElement && (candidate.classList.contains("ui-search-widget") || candidate.name?.startsWith("visible-input-") || candidate.id?.endsWith("-input") || candidate.type === "password")) && isElementVisible(candidate));
  if (!input) return null;
  const placeholder = input instanceof HTMLInputElement ? input.placeholder : "";
  const isDateField = field.classList.contains("datefield") || input.classList.contains("datestring") || input.classList.contains("hasDatepicker") || !!input.closest("[datepicker]") || /^(m|mm|d|dd|y|yy|yyyy)[m/dy/-]*$/i.test(placeholder) || /\bdate\b/i.test(label);
  const rule: Record<string, any> = {
    type: isDateField ? FIELD_TYPE.DATE : FIELD_TYPE.TEXT,
    label,
    required,
    $input: input,
    $label: labelElement
  };
  if (placeholder === "MMM-YYYY" || input.classList.contains("monthyear") || input.classList.contains("monthYear") || /year\/month|month\/year/i.test(label)) rule.description = buildBrassringDateFormatDescription(placeholder || "MMM-YYYY", {
    monthPicker: true
  });else if (/^gpa$/i.test(label.trim())) rule.description = GPA_DESCRIPTION;else if (isDateField) {
    const dateFormat = placeholder ? placeholder.toUpperCase().replace(/Y+/g, "YYYY") : "M/D/YYYY";
    const errorText = getCleanText(field.querySelector(".error, [class*='error']"));
    const todayHint = /today/i.test(label) ? "Return today's date" : "";
    rule.description = [buildBrassringDateFormatDescription(dateFormat), isDisabilitySignatureDate(field, label) ? DISABILITY_SIGNATURE_DATE_DESCRIPTION : "", todayHint.trim(), errorText].filter(Boolean).join(". ");
  }
  return rule;
}
function extractFieldRule(field) {
  if (!isElementVisible(field) || field.closest(RESUME_WIDGET_SELECTOR)) return null;
  const labelElement = getFieldLabelElement(field);
  const label = getFieldLabelText(field);
  if (!labelElement || !label || /captcha|verification code/i.test(label) || shouldSkipField(field, label)) return null;
  const required = isFieldRequired(field);
  const rule = buildSelectRule(field, label, labelElement, required) || buildTextRule(field, label, labelElement, required) || buildChoiceRule(field, label, labelElement, required);
  return rule ? (rule.label = appendOtherSuffix(rule.label, rule.$input), rule) : null;
}
function getRuleInput(rule) {
  return rule.$input || null;
}
function getRuleDbFieldName(rule) {
  return getRuleInput(rule)?.getAttribute("dbfieldname") || "";
}
function isInsideHistoryList(field) {
  return !!field.closest(`${EDUCATION_LIST_SELECTOR}, ${EXPERIENCE_LIST_SELECTOR}`);
}
function normalizeLabel(label) {
  return label.replace(/\s+/g, " ").trim().toLowerCase();
}
function isEmployerSlotRule(rule, slotIndex) {
  const dbFieldName = getRuleDbFieldName(rule);
  const normalizedLabel = normalizeLabel(rule.label);
  return dbFieldName.toLowerCase() === `employer${slotIndex}`.toLowerCase() || dbFieldName.toLowerCase() === `employer${slotIndex}jobtitle`.toLowerCase() || normalizedLabel === "employer" || normalizedLabel === "job title" || normalizedLabel === "from" || normalizedLabel === "to";
}
function buildGroupRule(type, label, input, children) {
  return children.length === 0 ? null : {
    type,
    label,
    required: children.some(child => child.required),
    $input: input,
    children,
    options: buildChildOptions(children)
  };
}
function buildChildOptions(children) {
  return children.map(child => ({
    label: child.label,
    type: child.type,
    options: child.options,
    ...(child.description ? {
      description: child.description
    } : {})
  }));
}
async function hydrateRuleTree(rule) {
  await hydrateRuleOptions(rule);
  const children = rule.children;
  if (Array.isArray(children)) {
    for (const child of children) await hydrateRuleTree(child);
    rule.options = buildChildOptions(children);
  }
}
function getEmployerSlotGroups() {
  const fieldRules = Array.from(document.querySelectorAll(FIELD_CONTAINER_SELECTOR)).filter(field => !isInsideHistoryList(field)).map(field => ({
    field,
    rule: extractFieldRule(field)
  })).filter(entry => !!entry.rule);
  const slotStarts = fieldRules.map((entry, index) => ({
    index,
    slotIndex: getRuleDbFieldName(entry.rule).match(EMPLOYER_FIELD_PATTERN)?.[1]
  })).filter(slotStart => !!slotStart.slotIndex);
  return slotStarts.map((slotStart, slotPosition) => {
    const endIndex = slotStarts[slotPosition + 1]?.index ?? fieldRules.length;
    const slotEntries = fieldRules.slice(slotStart.index, endIndex).filter(entry => isEmployerSlotRule(entry.rule, slotStart.slotIndex));
    const hasEmployer = slotEntries.some(entry => getRuleDbFieldName(entry.rule).match(EMPLOYER_FIELD_PATTERN)?.[1] === slotStart.slotIndex);
    const hasJobTitle = slotEntries.some(entry => getRuleDbFieldName(entry.rule).match(EMPLOYER_JOB_TITLE_FIELD_PATTERN)?.[1] === slotStart.slotIndex);
    return hasEmployer && hasJobTitle ? {
      fields: slotEntries.map(entry => entry.field),
      children: slotEntries.map(entry => entry.rule)
    } : null;
  }).filter(group => !!group);
}
function getEmployerSlotFields() {
  return new Set(getEmployerSlotGroups().flatMap(group => group.fields));
}
function getEmployerSlotRules(limit?) {
  const groups = getEmployerSlotGroups();
  const limitedGroups = typeof limit === "number" ? groups.slice(0, limit) : groups;
  return limitedGroups.map(group => buildGroupRule(FIELD_TYPE.EMPLOYMENT, "Work Experience", getRuleInput(group.children[0]) || undefined, group.children)).filter(Boolean);
}
function getHistoryLists(kind) {
  const selector = kind === "education" ? EDUCATION_LIST_SELECTOR : EXPERIENCE_LIST_SELECTOR;
  return Array.from(document.querySelectorAll(selector)).filter(isElementVisible);
}
function buildHistoryRule(list, type, label) {
  const fieldRules = Array.from(list.querySelectorAll(FIELD_CONTAINER_SELECTOR)).map(extractFieldRule).filter(rule => !!rule);
  const claimedCheckboxes = new Set();
  fieldRules.forEach((rule: Record<string, any>) => {
    if (rule.type === FIELD_TYPE.CHECKBOX && Array.isArray(rule.$checkboxs)) rule.$checkboxs.forEach(checkbox => claimedCheckboxes.add(checkbox));
  });
  const standaloneCheckboxRules = Array.from(list.querySelectorAll("input[type='checkbox']")).filter(checkbox => !checkbox.disabled && !claimedCheckboxes.has(checkbox)).map(buildStandaloneCheckboxRule).filter(rule => !!rule);
  const children = [...fieldRules, ...standaloneCheckboxRules];
  return buildGroupRule(type, label, list, children);
}
function getHistoryRules(kind, limit?) {
  const fieldType = kind === "education" ? FIELD_TYPE.EDUCATION : FIELD_TYPE.EMPLOYMENT;
  const label = kind === "education" ? "Education" : "Work Experience";
  const lists = getHistoryLists(kind);
  if (kind === "experience" && lists.length === 0) return getEmployerSlotRules(limit);
  const limitedLists = typeof limit === "number" ? lists.slice(0, limit) : lists;
  return limitedLists.map(list => buildHistoryRule(list, fieldType, label)).filter(Boolean);
}
export async function extractRules() {
  const fields = Array.from(document.querySelectorAll(FIELD_CONTAINER_SELECTOR));
  const employerSlotFields = getEmployerSlotFields();
  const rules = [];
  const seenInputs = new Set();
  for (const field of fields) {
    if (isInsideHistoryList(field) || employerSlotFields.has(field)) continue;
    const rule = extractFieldRule(field);
    if (!rule) continue;
    await hydrateRuleOptions(rule);
    const input = rule.$input;
    if (!(input && seenInputs.has(input))) {
      if (input) seenInputs.add(input);
      rules.push(rule);
    }
  }
  const educationRules = getHistoryRules("education", 1);
  for (const educationRule of educationRules) await hydrateRuleTree(educationRule);
  rules.push(...educationRules);
  const experienceRules = getHistoryRules("experience", 1);
  for (const experienceRule of experienceRules) await hydrateRuleTree(experienceRule);
  rules.push(...experienceRules);
  return rules;
}
export function getEducationRules() {
  return getHistoryRules("education");
}
export function getExperienceRules() {
  return getHistoryRules("experience");
}
export function getEducationRule(index) {
  const list = getHistoryLists("education")[index];
  return list ? buildHistoryRule(list, FIELD_TYPE.EDUCATION, "Education") : null;
}
export function getExperienceRule(index) {
  const list = getHistoryLists("experience")[index];
  return list ? buildHistoryRule(list, FIELD_TYPE.EMPLOYMENT, "Work Experience") : getEmployerSlotRules()[index] || null;
}
function getSelectedOptionTexts(select) {
  return Array.from(select.selectedOptions).map(option => getCleanText(option) || option.label || option.value).map(text => text.trim()).filter(isMeaningfulOption);
}
function getSelectionItemText(item) {
  const clone = item.cloneNode(true);
  clone.querySelectorAll("button, a, [role='button'], .ui-icon").forEach(control => control.remove());
  return getCleanText(clone).replace(/\bRemove selection\b.*$/i, "").replace(/\s+/g, " ").trim();
}
function getVisibleFields(root) {
  return Array.from(root.querySelectorAll(FIELD_CONTAINER_SELECTOR)).filter(field => isElementVisible(field));
}
function getStandaloneCheckboxValues(root) {
  const values = {};
  const fieldCheckboxes = new Set(getVisibleFields(root).flatMap(field => Array.from(field.querySelectorAll("input[type='checkbox']"))).filter(checkbox => belongsToField(checkbox, checkbox.closest(FIELD_CONTAINER_SELECTOR))));
  const standaloneCheckboxes = Array.from(root.querySelectorAll("input[type='checkbox']")).filter(checkbox => !checkbox.disabled && !fieldCheckboxes.has(checkbox));
  for (const checkbox of standaloneCheckboxes) {
    const rule = buildStandaloneCheckboxRule(checkbox);
    if (rule?.label) values[rule.label] = !!checkbox.checked && (getCheckboxLabel(checkbox) || "Yes");
  }
  return values;
}
function getFieldValues(root) {
  const values = {};
  for (const field of getVisibleFields(root)) {
    const label = extractFieldRule(field)?.label || getFieldLabelText(field);
    if (label) values[label] = getFieldValue(field);
  }
  return {
    ...values,
    ...getStandaloneCheckboxValues(root)
  };
}
function getStaticText(element) {
  const clone = element.cloneNode(true);
  clone.querySelectorAll("button, a, input, textarea, select, .requiredFieldIndicator").forEach(control => control.remove());
  return getCleanText(clone);
}
function getHeadingText(element) {
  return getCleanText(element.querySelector("h1, h2, h3, h4, [role='heading']"));
}
function extractLabeledValue(text, label, nextLabels) {
  const lookahead = nextLabels.length ? `(?=\\b(?:${nextLabels.map(escapeRegExp).join("|")})\\b|$)` : "$";
  const match = text.match(RegExp(`${escapeRegExp(label)}\\s*:?\\s*(.*?)\\s*${lookahead}`, "i"));
  return match?.[1]?.trim() || "";
}
function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function removeEmptyValues(values) {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => Array.isArray(value) ? value.length > 0 : value !== "" && value != null));
}
function isMostRecentEducationLabel(label) {
  return normalizeText(label) === normalizeText(MOST_RECENT_EDUCATION_LABEL);
}
function toMostRecentAnswer(value) {
  const candidates = Array.isArray(value) ? value : [value];
  for (const candidate of candidates) {
    if (candidate === true) return "Yes";
    if (candidate === false || candidate == null) continue;
    const normalized = normalizeText(String(candidate));
    if (normalized === "yes" || normalized === "checked" || normalized === "true" || normalized === normalizeText(MOST_RECENT_EDUCATION_LABEL)) return "Yes";
  }
  return "";
}
function normalizeMostRecentEducation(values) {
  const result = {
    ...values
  };
  for (const [key, value] of Object.entries(values)) {
    if (!isMostRecentEducationLabel(key)) continue;
    const answer = toMostRecentAnswer(value);
    delete result[key];
    if (answer) result[MOST_RECENT_EDUCATION_LABEL] = answer;
  }
  return removeEmptyValues(result);
}
function getTextBySelector(root, selector) {
  return getCleanText(root.querySelector(selector));
}
function getStaticFieldValue(list, label) {
  const field = getVisibleFields(list).find(candidate => getFieldLabelText(candidate).toLowerCase() === label.toLowerCase());
  if (!field) return "";
  const clone = field.cloneNode(true);
  clone.querySelectorAll("label, button, a, input, textarea, select, .requiredFieldIndicator").forEach(control => control.remove());
  return getCleanText(clone).replace(/^:\s*/, "").trim();
}
function isMostRecentEntry(list) {
  return Array.from(list.querySelectorAll(".mostRecentStaticText, [ng-if*='MostRecent']")).some(marker => isElementVisible(marker) && /most recent/i.test(getCleanText(marker)));
}
function getEducationSummary(list) {
  const staticText = getStaticText(list);
  return removeEmptyValues({
    "School / Educational institution": getTextBySelector(list, ":scope > li.institution h4") || getHeadingText(list),
    "Graduation year": getStaticFieldValue(list, "Graduation year") || extractLabeledValue(staticText, "Graduation year", LABELS.slice(1)),
    "Major area of study": getStaticFieldValue(list, "Major area of study") || extractLabeledValue(staticText, "Major area of study", ["Degree", "GPA"]),
    Degree: getStaticFieldValue(list, "Degree") || extractLabeledValue(staticText, "Degree", ["GPA"]),
    GPA: getStaticFieldValue(list, "GPA") || extractLabeledValue(staticText, "GPA", []),
    "This is my most recent education": isMostRecentEntry(list) ? "Yes" : ""
  });
}
function getExperienceDateRange(list) {
  const paragraph = list.querySelector(":scope > li.topParagraph.populated p[align-labels], :scope > li.topParagraph.populated p");
  if (!paragraph) return {
    start: "",
    end: ""
  };
  const dateTexts = Array.from(paragraph.querySelectorAll("span.fieldcontain")).map(getCleanText).filter(Boolean);
  const currentText = getTextBySelector(list, ":scope > li.topParagraph [ng-if*='MostRecent']") || getTextBySelector(list, ":scope > li.topParagraph .mostRecent") || getTextBySelector(list, ":scope > li.topParagraph .current");
  return {
    start: dateTexts[0] || "",
    end: dateTexts[1] || (/most recent|present|current/i.test(currentText) ? currentText : "")
  };
}
function getExperienceSummary(list) {
  const dateRange = getExperienceDateRange(list);
  const responsibilities = getStaticFieldValue(list, "Responsibilities") || extractLabeledValue(getStaticText(list), "Responsibilities", ["Reason for Leaving"]);
  return removeEmptyValues({
    Company: getTextBySelector(list, ":scope > li.institution h4") || getHeadingText(list),
    "Job title": getTextBySelector(list, ":scope > li.topParagraph.populated > div.fieldcontain span.ng-binding"),
    "Start Year/month": dateRange.start,
    "End Year/month": dateRange.end,
    Responsibilities: responsibilities,
    "Reason for Leaving": getStaticFieldValue(list, "Reason for Leaving")
  });
}
function getHistorySnapshot(list, kind) {
  const fieldValues = getFieldValues(list);
  const summary = kind === "education" ? getEducationSummary(list) : getExperienceSummary(list);
  const merged = Object.keys(fieldValues).length > 0 ? removeEmptyValues({
    ...summary,
    ...removeEmptyValues(fieldValues)
  }) : summary;
  return kind === "education" ? normalizeMostRecentEducation(merged) : merged;
}
function getHistorySnapshots(kind) {
  const lists = getHistoryLists(kind);
  return kind === "experience" && lists.length === 0 ? getEmployerSlotGroups().map(group => {
    const values = {};
    for (const field of group.fields) {
      const label = extractFieldRule(field)?.label || getFieldLabelText(field);
      if (label) values[label] = getFieldValue(field);
    }
    return removeEmptyValues(values);
  }).filter(slotValues => Object.keys(slotValues).length > 0) : lists.map(list => getHistorySnapshot(list, kind)).filter(snapshot => Object.keys(snapshot).length > 0);
}
function getFieldValue(field) {
  const radios = Array.from(field.querySelectorAll("input[type='radio']")).filter(radio => belongsToField(radio, field));
  if (radios.length > 0) {
    const checkedRadio = radios.find(radio => radio.checked);
    return checkedRadio ? getRadioLabel(checkedRadio) : "";
  }
  const checkboxes = Array.from(field.querySelectorAll("input[type='checkbox']")).filter(checkbox => belongsToField(checkbox, field));
  if (checkboxes.length > 0) {
    const checkedLabels = checkboxes.filter(checkbox => checkbox.checked).map(getCheckboxLabel).filter(Boolean);
    return checkboxes.length === 1 ? checkedLabels[0] || false : checkedLabels;
  }
  const select = Array.from(field.querySelectorAll("select")).find(candidate => belongsToField(candidate, field)) || null;
  if (select) {
    if (select.multiple) {
      const selectionTexts = Array.from(field.querySelectorAll(".selectionList li, [id$='_selection-list'] li")).map(getSelectionItemText).filter(Boolean);
      return selectionTexts.length > 0 ? selectionTexts : getSelectedOptionTexts(select);
    }
    const autocompleteInput = findAutocompleteInput(field, select);
    const selectedText = getSelectedOptionTexts(select)[0] || "";
    const inputValue = autocompleteInput?.value?.trim() || "";
    return selectedText || (isMeaningfulOption(inputValue) ? inputValue : "");
  }
  const input = Array.from(field.querySelectorAll("textarea, input:not([type='hidden']):not([type='file']):not([type='radio']):not([type='checkbox']):not([type='button']):not([type='submit'])")).find(candidate => belongsToField(candidate, field)) || null;
  return input?.value?.trim() || "";
}
export async function getFormSnapshot() {
  const snapshot: Record<string, any> = {};
  const fields = getVisibleFields(document);
  const employerSlotFields = getEmployerSlotFields();
  for (const field of fields) {
    if (isInsideHistoryList(field) || employerSlotFields.has(field)) continue;
    const rule = extractFieldRule(field);
    if (!rule) continue;
    const label = rule.label;
    if (!shouldSkipField(field, label)) snapshot[label] = getFieldValue(field);
  }
  const education = getHistorySnapshots("education");
  if (education.length > 0) snapshot.education = education;
  const employment = getHistorySnapshots("experience");
  if (employment.length > 0) snapshot.employment = employment;
  return snapshot;
}

import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNodeSafe, getOrderedNodesSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { normalizeFieldLabel } from "../../utils/field-label";
import { normalizeSmartRecruitersDate } from "./answer";
import { getSmartRecruitersInstitutionOriginalAnswer } from "./education-operation";
import { isSmartRecruitersCityAutocompleteRule } from "./location-operation";
import { PHONE_COUNTRY_CODE_LABEL } from "../../constants/core";
import { PHONE_LABEL } from "../../constants/sites/shared";
import { EDITOR_FIELD_LABELS, SAVED_ENTRY_SELECTORS, SECTION_TAGS, CONTAINER_TEST_IDS, CONTROL_LABELS } from "../../constants/sites/smartrecruiters";
export { PHONE_LABEL as SMARTRECRUITERS_PHONE_LABEL };
export { PHONE_COUNTRY_CODE_LABEL as SMARTRECRUITERS_PHONE_COUNTRY_CODE_LABEL };
const getAutocompleteInput = autocomplete => {
  if (!autocomplete?.shadowRoot) return null;
  const splInput = autocomplete.shadowRoot.querySelector("spl-input");
  return splInput?.shadowRoot ? splInput.shadowRoot.querySelector('input[class*="c-spl-input"]') : null;
};
const getOptionTexts = optionElements => optionElements.map(optionElement => optionElement.textContent?.trim() || "").filter(text => text !== "");
export const normalizeSmartRecruitersPhoneCountryText = text => String(text ?? "").replace(/\s+/g, " ").replace(/\s+\+\d[\d\s()-]*$/, "").trim();
const getPhoneCountryOptions = optionElements => getOptionTexts(optionElements);
export const querySelectorAllDeep = (selector, root: ParentNode = document.body) => {
  let results = [];
  if (root instanceof Document || root instanceof ShadowRoot || root instanceof HTMLElement) {
    const matches = root.querySelectorAll(selector);
    matches.forEach(match => results.push(match));
  }
  const treeWalker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
  let currentNode: any = treeWalker.currentNode;
  while (currentNode) {
    if (currentNode.shadowRoot) {
      const shadowResults = querySelectorAllDeep(selector, currentNode.shadowRoot);
      results = results.concat(shadowResults);
    }
    currentNode = treeWalker.nextNode();
  }
  return results;
};
export const getFillingLabels = () => {
  const labels = new Set();
  for (const sectionTag of SECTION_TAGS) for (const section of document.querySelectorAll(sectionTag)) if (isElementVisible(section)) {
    if (sectionTag === "oc-experience" || sectionTag === "oc-education") {
      labels.add(section);
      continue;
    }
    for (const labelSelector of ['[slot*="label-content"]', ".c-spl-form-field-label-wrapper"]) for (const labelElement of querySelectorAllDeep(labelSelector, section)) labels.add(labelElement);
  }
  return [...labels];
};
function isElementVisible(element) {
  if (element.isConnected === false) return false;
  for (let current = element; current;) {
    const style = current.ownerDocument?.defaultView?.getComputedStyle(current);
    if (current.hasAttribute("hidden") || current.hasAttribute("inert") || current.getAttribute("aria-hidden") === "true" || style?.display === "none" || style?.visibility === "hidden" || style?.visibility === "collapse") return false;
    current = current.assignedSlot ?? current.parentElement ?? (current.getRootNode().host || null);
  }
  return true;
}
export function getSmartRecruitersRuleLabelKey(rule) {
  return typeof rule.label === "string" ? normalizeFieldLabel(rule.label) : "";
}
export function getAmbiguousSmartRecruitersLabels(rules) {
  const seenLabels = new Set();
  const ambiguousLabels = new Set();
  for (const rule of rules) {
    const labelKey = getSmartRecruitersRuleLabelKey(rule);
    if (seenLabels.has(labelKey)) ambiguousLabels.add(labelKey);
    seenLabels.add(labelKey);
  }
  return ambiguousLabels;
}
export function getSmartRecruitersRuleControl(rule) {
  if (rule.type === FIELD_TYPE.RADIOGROUP && "$radioParent" in rule) return rule.$radioParent;
  const input = "$input" in rule ? rule.$input : null;
  return input && !Array.isArray(input) ? input : null;
}
export function isSmartRecruitersProfileCityRule(rule) {
  return isSmartRecruitersCityAutocompleteRule({
    label: rule.label,
    $input: getSmartRecruitersRuleControl(rule)
  });
}
function dedupeRules(rules) {
  const selectControls = new Set(rules.flatMap(rule => {
    const isSelect = rule.type === FIELD_TYPE.SELECT || rule.type === FIELD_TYPE.MULTI_SELECT;
    const control = isSelect ? getSmartRecruitersRuleControl(rule) : null;
    return control ? [control] : [];
  }));
  const seenControls = new Set();
  let droppedInvalidLabelCount = 0;
  let droppedDuplicateCount = 0;
  const keptRules = rules.filter(rule => {
    if (!getSmartRecruitersRuleLabelKey(rule)) {
      droppedInvalidLabelCount += 1;
      return false;
    }
    const control = getSmartRecruitersRuleControl(rule);
    return !!(control && isElementVisible(control)) && (seenControls.has(control) || rule.type === FIELD_TYPE.TEXT && selectControls.has(control) ? (droppedDuplicateCount += 1, false) : (seenControls.add(control), true));
  });
  return {
    rules: keptRules,
    droppedInvalidLabelCount,
    droppedDuplicateCount
  };
}
export const extractRules = async (optionsCache = new WeakMap(), probedInputs = new WeakSet()) => {
  const labels = getFillingLabels();
  const rawRules = [];
  for (const label of labels) {
    const extracted = extractRule(label);
    if (Array.isArray(extracted)) rawRules.push(...extracted);
    if (extracted && !Array.isArray(extracted)) rawRules.push(extracted);
  }
  const {
    rules,
    droppedInvalidLabelCount,
    droppedDuplicateCount
  } = dedupeRules(rawRules);
  const finiteChoiceRules = rules.filter(isSmartRecruitersFiniteChoiceRule);
  const probedRules = finiteChoiceRules.filter(candidate => probedInputs.has(candidate.$input));
  const deadline = Date.now() + 1200;
  for (const rule of [...finiteChoiceRules.filter(candidate => !probedInputs.has(candidate.$input)), ...probedRules]) {
    const cachedOptions = optionsCache.get(rule.$input);
    if (!(rule.options.length || cachedOptions?.label !== rule.label)) rule.options = cachedOptions.options;
    if (!rule.options.length) {
      const timeoutMs = Math.min(400, deadline - Date.now());
      if (timeoutMs > 0) {
        probedInputs.add(rule.$input);
        rule.options = await loadAutocompleteOptions(rule, timeoutMs);
      }
    }
    if (rule.options.length) optionsCache.set(rule.$input, {
      label: rule.label,
      options: rule.options
    });
  }
  console.info(`[SmartRecruiters][Rules] extraction-complete ${JSON.stringify({
    candidateCount: labels.length,
    rawExtractedCount: rawRules.length,
    extractedCount: rules.length,
    droppedInvalidLabelCount,
    droppedDuplicateCount,
    typeCounts: rules.reduce((counts, rule) => {
      const type = String(rule.type || "unknown");
      counts[type] = (counts[type] || 0) + 1;
      return counts;
    }, {}),
    policyNoticeCheckboxCount: rules.filter(rule => rule.type === FIELD_TYPE.CHECKBOX && /privacy\s+notice/i.test(String(rule.label || ""))).length,
    eligiblePolicyNoticeCheckboxCount: rules.filter(rule => rule.type === FIELD_TYPE.CHECKBOX && rule.required === true && "$checkboxs" in rule && rule.$checkboxs?.length === 1 && /privacy\s+notice/i.test(String(rule.label || ""))).length
  })}`);
  return rules;
};
const extractRule = label => {
  const sectionRule = getSectionRule(label, true) ?? getSectionRule(label, false);
  if (sectionRule) return sectionRule;
  const radioRule = getRadioGroupRule(label);
  if (radioRule) return radioRule;
  const checkboxRule = getCheckboxRule(label);
  if (checkboxRule) return checkboxRule;
  const phoneRules = getPhoneRules(label);
  if (phoneRules) return phoneRules;
  const textRule = getTextRule(label);
  if (textRule && isSmartRecruitersProfileCityRule(textRule)) return textRule;
  const selectRule = getAutocompleteRule(label) ?? getMultiSelectRule(label);
  if (selectRule && (!textRule || textRule.$input === selectRule.$input)) return textRule && selectRule.type === FIELD_TYPE.SELECT && getSmartRecruitersRuleLabelKey(textRule) === "postal code / zip code" && closestAcrossShadow(textRule.$input, "oc-personal-information") ? textRule : selectRule;
  if (textRule) return textRule;
  const genderRaceRules = getGenderRaceRules(label);
  return genderRaceRules || null;
};
export const getSmartRecruitersRuleForTests = extractRule;
const getPhoneRules = label => {
  const labelText = getLabelText(label);
  if (!isPhoneNumberLabel(labelText)) return null;
  const rules = [];
  const countryCodeRule = getSmartRecruitersPhoneCountryCodeRule(label);
  if (countryCodeRule) rules.push(countryCodeRule);
  const phoneInput = getPhoneInput(label);
  return (phoneInput && rules.push({
    type: FIELD_TYPE.TEXT,
    label: PHONE_LABEL,
    required: false,
    $input: phoneInput,
    $label: label
  }), rules.length > 0 && console.info("[SmartRecruiters][Phone] rule-order", {
    labels: rules.map(rule => rule.label)
  }), rules.length > 0) ? rules : null;
};
const getPhoneInput = label => {
  const fieldContainer = getFieldContainer(label);
  if (fieldContainer) {
    const splInput = fieldContainer.querySelector('spl-input[class*="c-spl-phone-field-input"]');
    const input = splInput?.shadowRoot?.querySelector('input[class*="c-spl-input"]');
    return input;
  }
  return null;
};
export const getSmartRecruitersPhoneCountryCodeRule = label => {
  const phoneField = getPhoneFieldHost(label);
  const countrySelect = phoneField?.shadowRoot?.querySelector("spl-select");
  if (!countrySelect) return null;
  const optionElements = typeof countrySelect.querySelectorAll === "function" ? Array.from(countrySelect.querySelectorAll("spl-select-option")) : [];
  if (optionElements.length === 0) optionElements.push(...Array.from(countrySelect.shadowRoot?.querySelectorAll("spl-select-option") || []));
  const options = getPhoneCountryOptions(optionElements);
  return {
    type: FIELD_TYPE.SELECT,
    label: PHONE_COUNTRY_CODE_LABEL,
    required: false,
    options,
    $input: countrySelect,
    $label: label
  };
};
const getPhoneFieldHost = label => {
  const host = typeof label.getRootNode === "function" ? label.getRootNode()?.host : undefined;
  return host?.tagName?.toLowerCase() === "spl-phone-field" ? host : typeof label.closest === "function" ? label.closest("spl-phone-field") : null;
};
const getFieldContainer = label => {
  const formFieldLabel = label.closest('label[class*="c-spl-form-field-label"]');
  return formFieldLabel?.nextElementSibling ?? null;
};
const isPhoneNumberLabel = labelText => labelText?.trim().toLowerCase() === "phone number";
export const getSmartRecruitersPhoneRuleForTests = getPhoneRules;
const getPhoneSnapshot = label => {
  if (!label || !isPhoneNumberLabel(getLabelText(label))) return null;
  const snapshot = {};
  const countryCodeRule = getSmartRecruitersPhoneCountryCodeRule(label);
  const countrySelect = countryCodeRule?.$input;
  if (countrySelect) snapshot[PHONE_COUNTRY_CODE_LABEL] = getSelectedCountryText(countrySelect);
  const phoneInput = getPhoneInput(label);
  if (phoneInput) snapshot[PHONE_LABEL] = phoneInput.value || "";
  return Object.keys(snapshot).length > 0 ? snapshot : null;
};
export const getSmartRecruitersPhoneSnapshotForTests = getPhoneSnapshot;
function getSelectedCountryText(select) {
  const rawValue = select.value;
  const value = (typeof rawValue === "string" ? rawValue : select.getAttribute?.("value")) || "";
  if (rawValue === "") return "";
  const optionElements = Array.from(select.querySelectorAll?.("spl-select-option") || []);
  if (optionElements.length === 0) optionElements.push(...Array.from(select.shadowRoot?.querySelectorAll("spl-select-option") || []));
  const selectedOption = optionElements.find(option => option.getAttribute?.("value") === value || option.value === value) || optionElements.find(option => option.hasAttribute?.("selected") || option.getAttribute?.("aria-selected") === "true");
  const optionText = selectedOption?.textContent?.trim();
  return normalizeSmartRecruitersPhoneCountryText(optionText || value);
}
function closestAcrossShadow(element, selector) {
  let current = element;
  const visited = new Set();
  while (current && !visited.has(current)) {
    visited.add(current);
    const match = current.closest?.(selector);
    if (match) return match;
    const host = typeof current.getRootNode === "function" ? current.getRootNode()?.host : undefined;
    if (!host || visited.has(host)) break;
    if (host.matches?.(selector)) return host;
    current = host;
  }
  return null;
}
const getTextRule = label => {
  const labelText = getLabelText(label);
  const required = isFieldRequired(label);
  const input = getTextInput(label);
  return labelText && input ? {
    type: FIELD_TYPE.TEXT,
    label: labelText,
    required,
    $input: input,
    $label: label
  } : null;
};
function toCompactKey(text) {
  return normalizeLabelKey(text).replace(/ /g, "");
}
function getEditorFieldType(fieldLabel) {
  return fieldLabel.startsWith("I currently ") ? FIELD_TYPE.CHECKBOX : FIELD_TYPE.TEXT;
}
function getEditorFieldInput(labelWrapper, editor) {
  const labelElement = labelWrapper.closest("label");
  const forId = labelElement?.getAttribute("for");
  const rootNode = labelElement?.getRootNode();
  const linkedInput = forId ? rootNode?.getElementById?.(forId) : null;
  if (linkedInput?.matches("input, textarea") && closestAcrossShadow(linkedInput, editor.tagName.toLowerCase()) === editor) return linkedInput;
  const siblingInput = getFirstOrderedNodeSafe("ancestor::label[1]/following-sibling::*[1][self::div]//input[@type='text' or @type='checkbox'] | ancestor::label[1]/following-sibling::*[1][self::div]//textarea", labelWrapper);
  if (siblingInput) return siblingInput;
  const datePicker = getFirstOrderedNodeSafe("ancestor::label[1]/following-sibling::*[1][self::spl-date-picker]", labelWrapper) as HTMLElement;
  return datePicker?.shadowRoot?.querySelector('input[class*="c-spl-input"]') ?? null;
}
export function isSmartRecruitersSectionRequired(section) {
  if (!section) return false;
  if (section.hasAttribute("required") || section.getAttribute("aria-required") === "true") return true;
  const hasRequiredTitle = container => Array.from(container.children).some(child => child.getAttribute("data-test") === "section-title" && Array.from(child.children).some(titleChild => titleChild.getAttribute("data-test") === "section-required-mark"));
  if (hasRequiredTitle(section)) return true;
  const tagName = section.tagName.toLowerCase();
  const containerTestId = CONTAINER_TEST_IDS[tagName];
  return !!containerTestId && Array.from(section.children).some(sectionContainer => sectionContainer.tagName === "DIV" && sectionContainer.getAttribute("data-test") === containerTestId && (!!hasRequiredTitle(sectionContainer) || tagName !== "oc-resume-upload" && Array.from(sectionContainer.children).some(nestedDiv => nestedDiv.tagName === "DIV" && !nestedDiv.hasAttribute("data-test") && hasRequiredTitle(nestedDiv))));
}
export function getSmartRecruitersEditorRule(editor, isEmployment) {
  const fieldLabels = EDITOR_FIELD_LABELS[isEmployment ? "employment" : "education"];
  const candidatesByLabel = new Map();
  const inputUsageCount = new Map();
  for (const labelWrapper of querySelectorAllDeep(".c-spl-form-field-label-wrapper", editor)) {
    const input = getEditorFieldInput(labelWrapper, editor);
    if (!input) continue;
    const slotText = Array.from(labelWrapper.querySelectorAll("slot")).flatMap(slot => slot.assignedNodes({
      flatten: true
    })).map(node => node.textContent).join(" ");
    const normalizedLabel = normalizeLabelKey(getLabelText(labelWrapper) || slotText);
    const fieldHost = closestAcrossShadow(labelWrapper, "spl-input, spl-textarea, spl-date-picker, spl-checkbox, spl-autocomplete");
    const fieldKeys = [fieldHost?.getAttribute("name"), input.getAttribute("name"), fieldHost?.getAttribute("data-test")].filter(Boolean).map(toCompactKey);
    const matchedLabels = fieldLabels.filter(knownLabel => fieldKeys.includes(toCompactKey(knownLabel)));
    const fieldLabel = matchedLabels.length === 1 ? matchedLabels[0] : matchedLabels.length === 0 ? fieldLabels.find(knownLabel => normalizeLabelKey(knownLabel) === normalizedLabel) : undefined;
    if (!fieldLabel) continue;
    const fieldType = getEditorFieldType(fieldLabel);
    const isCheckboxInput = input.getAttribute("type") === "checkbox";
    if (fieldType === FIELD_TYPE.CHECKBOX !== isCheckboxInput) continue;
    const rule = fieldType === FIELD_TYPE.CHECKBOX ? {
      type: fieldType,
      label: fieldLabel,
      required: false,
      options: ["Yes", "No"],
      $label: labelWrapper,
      $checkboxs: [input]
    } : {
      type: fieldType,
      label: fieldLabel,
      required: isFieldRequired(labelWrapper),
      $input: input,
      $label: labelWrapper
    };
    candidatesByLabel.set(fieldLabel, [...(candidatesByLabel.get(fieldLabel) ?? []), {
      rule,
      input
    }]);
    inputUsageCount.set(input, (inputUsageCount.get(input) ?? 0) + 1);
  }
  const children = fieldLabels.flatMap(fieldLabel => {
    const candidates = candidatesByLabel.get(fieldLabel);
    return candidates?.length === 1 && inputUsageCount.get(candidates[0].input) === 1 ? [candidates[0].rule] : [];
  });
  return {
    type: isEmployment ? FIELD_TYPE.EMPLOYMENT : FIELD_TYPE.EDUCATION,
    label: isEmployment ? "Work Experience" : "Education",
    required: isSmartRecruitersSectionRequired(editor.closest(isEmployment ? "oc-experience" : "oc-education")),
    $input: editor,
    children,
    options: children.map(({
      label,
      type
    }) => ({
      label,
      type
    }))
  };
}
function getSectionRule(element, isEmployment) {
  const sectionTag = isEmployment ? "oc-experience" : "oc-education";
  const entryTag = isEmployment ? "oc-experience-entry" : "oc-education-entry";
  const tagName = element.tagName.toLowerCase();
  if (tagName !== sectionTag && tagName !== entryTag) return null;
  const entry = tagName === entryTag ? element : element.querySelector(entryTag);
  const editorRule = entry && getSmartRecruitersEditorRule(entry, isEmployment);
  const fieldLabels = EDITOR_FIELD_LABELS[isEmployment ? "employment" : "education"];
  return {
    type: isEmployment ? FIELD_TYPE.EMPLOYMENT : FIELD_TYPE.EDUCATION,
    label: isEmployment ? "Work Experience" : "Education Experience",
    required: tagName === sectionTag ? isSmartRecruitersSectionRequired(element) : editorRule?.required ?? false,
    $input: element,
    children: editorRule?.children ?? [],
    options: editorRule?.children.length ? editorRule.options : fieldLabels.map(fieldLabel => ({
      label: fieldLabel,
      type: getEditorFieldType(fieldLabel)
    }))
  };
}
const getRadioGroupRule = label => {
  const labelText = getLabelText(label);
  const required = isFieldRequired(label);
  let options = [];
  const radioGroup = label.closest("spl-radio-group");
  if (!radioGroup) return null;
  const radios = [...radioGroup.querySelectorAll("spl-radio")];
  if (radios.length === 0) return null;
  if (radios.length > 0) {
    const radioLabels = radios.map(radio => radio.shadowRoot?.querySelector('span[class*="c-spl-form-field-label-wrapper"]')).filter(Boolean);
    options = getOptionTexts(radioLabels);
  }
  return {
    type: FIELD_TYPE.RADIOGROUP,
    label: labelText,
    required,
    options: options.filter(option => option),
    $input: radios[0],
    $label: label,
    $radioParent: radioGroup
  };
};
const getCheckboxRule = label => {
  const labelText = getLabelText(label);
  const required = isFieldRequired(label);
  const options = ["Yes", "No"];
  const splCheckbox = closestAcrossShadow(label, "spl-checkbox:not([id*='select-all'])");
  if (!splCheckbox) return null;
  const checkbox = splCheckbox.shadowRoot?.querySelector("input[type='checkbox']");
  return checkbox ? {
    type: FIELD_TYPE.CHECKBOX,
    label: labelText,
    required,
    options,
    $label: label,
    $checkboxs: [checkbox],
    $input: splCheckbox
  } : null;
};
function getAutocompleteHost(element) {
  return closestAcrossShadow(element, "spl-autocomplete, spl-multiselect-autocomplete");
}
export function isSmartRecruitersFiniteChoiceRule(rule) {
  if (rule.type !== FIELD_TYPE.SELECT && rule.type !== FIELD_TYPE.MULTI_SELECT) return false;
  const control = getSmartRecruitersRuleControl(rule);
  return !!control && !!getAutocompleteHost(control) && !isSmartRecruitersProfileCityRule(rule);
}
function getAutocompleteOptions(autocomplete) {
  const shadowRoot = autocomplete.shadowRoot;
  if (!shadowRoot) return [];
  const menu = shadowRoot.querySelector('div[slot*="menu"]') ?? shadowRoot.querySelector('div[class*="-autocomplete-trigger"], div[class*="-multiselect-autocomplete-trigger"]')?.nextElementSibling;
  return getOptionTexts(Array.from(menu?.querySelectorAll("spl-select-option") ?? []));
}
function getDeepActiveElement(rootDocument) {
  let activeElement = rootDocument.activeElement;
  while (activeElement?.shadowRoot?.activeElement) activeElement = activeElement.shadowRoot.activeElement;
  return activeElement;
}
async function loadAutocompleteOptions(rule, timeoutMs) {
  const input = rule.$input;
  const autocomplete = getAutocompleteHost(input);
  if (!autocomplete || !isElementVisible(autocomplete) || !isElementVisible(input) || input.disabled || autocomplete.hasAttribute("disabled")) return [];
  const existingOptions = getAutocompleteOptions(autocomplete);
  if (existingOptions.length) return existingOptions;
  const ownerDocument = input.ownerDocument;
  const previouslyFocused = ownerDocument ? getDeepActiveElement(ownerDocument) : null;
  const wasFocused = previouslyFocused === input;
  const deadline = Date.now() + timeoutMs;
  try {
    if (!wasFocused) {
      input.focus({
        preventScroll: true
      });
      input.click();
    }
    let options = getAutocompleteOptions(autocomplete);
    while (!options.length && Date.now() < deadline && (await delay(Math.min(25, Math.max(0, deadline - Date.now()))), input.isConnected !== false && isElementVisible(autocomplete) && (!ownerDocument || getDeepActiveElement(ownerDocument) === input))) options = getAutocompleteOptions(autocomplete);
    return options;
  } finally {
    if (!wasFocused && (!ownerDocument || getDeepActiveElement(ownerDocument) === input)) {
      input.blur();
      if (previouslyFocused && previouslyFocused !== ownerDocument?.body && previouslyFocused.isConnected) previouslyFocused.focus?.({
        preventScroll: true
      });
    }
  }
}
const getAutocompleteRule = label => {
  const autocomplete = closestAcrossShadow(label, "spl-autocomplete");
  const splInput = autocomplete?.shadowRoot?.querySelector("spl-input");
  const input = splInput?.shadowRoot?.querySelector('input[type="text"]');
  return autocomplete && input ? {
    type: FIELD_TYPE.SELECT,
    label: getLabelText(label),
    required: isFieldRequired(label),
    options: getAutocompleteOptions(autocomplete),
    $input: input,
    $label: label
  } : null;
};
const getGenderRaceRules = labelElement => {
  const labelText = getLabelText(labelElement);
  if (labelText !== "Gender, Race and Ethnicity (definitions)".trim()) return null;
  const autocompletes = Array.from(labelElement.nextElementSibling?.querySelectorAll("spl-autocomplete") || []);
  const controls = autocompletes.slice(0, CONTROL_LABELS.length).flatMap((autocomplete, index) => {
    const input = getAutocompleteInput(autocomplete);
    return input ? [{
      input,
      container: autocomplete,
      label: CONTROL_LABELS[index]
    }] : [];
  });
  return controls.length === 0 ? (console.info("[SmartRecruiters][GenderRace] skipped-unmounted-controls", {
    autocompleteCount: autocompletes.length
  }), null) : controls.map(({
    input,
    container,
    label
  }) => ({
    type: FIELD_TYPE.SELECT,
    label,
    required: false,
    options: getAutocompleteOptions(container),
    $input: input,
    $label: labelElement
  }));
};
export function processEduOrWorkExpAnwser(isEmployment) {
  return getAllExpOrEduContainers(isEmployment).map(container => getSmartRecruitersEditorRule(container, isEmployment)).filter(rule => rule.children.length > 0);
}
function normalizeRecordText(value) {
  return typeof value === "string" ? value.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase() : "";
}
function normalizeRecordStart(value) {
  if (typeof value !== "string") return "";
  const start = value.trim().split(/\s+-\s+|\s*[\u2013\u2014]\s*|\s+to\s+/i)[0];
  if (/^\d{4}$/.test(start)) return start;
  const normalizedDate = normalizeSmartRecruitersDate(start);
  return /^\d{4}-(?:0[1-9]|1[0-2])-\d{2}$/.test(normalizedDate) ? normalizedDate.slice(0, 7) : "";
}
export function getMissingSmartRecruitersRecords(isEmployment, records) {
  if (!document.querySelector(isEmployment ? "oc-experience" : "oc-education")) return null;
  const keyFields = isEmployment ? ["Title", "Company"] : ["Institution"];
  const savedSelectors = isEmployment ? SAVED_ENTRY_SELECTORS.employment : SAVED_ENTRY_SELECTORS.education;
  const buildRecordKey = record => ({
    fields: keyFields.map(field => Array.from(new Set([normalizeRecordText(record[field]), normalizeRecordText(field === "Institution" ? getSmartRecruitersInstitutionOriginalAnswer(record) : field === "Company" ? record.rawCompany : "")].filter(Boolean)))),
    start: normalizeRecordStart(record.From || record.Start)
  });
  const existingEntries = getAllExpOrEduContainers(isEmployment).map(container => {
    const {
      children
    } = getSmartRecruitersEditorRule(container, isEmployment);
    const readFieldValue = fieldLabel => {
      const savedSelector = savedSelectors[normalizeLabelKey(fieldLabel)];
      const childRule = children.find(child => child.label === fieldLabel);
      return childRule?.type === FIELD_TYPE.TEXT ? childRule.$input.value : savedSelector ? container.querySelector(savedSelector)?.textContent : "";
    };
    return {
      ...buildRecordKey(Object.fromEntries([...keyFields, "From"].map(field => [field, readFieldValue(field)]))),
      saved: children.length === 0
    };
  });
  if (existingEntries.some(entry => !entry.fields.every(values => values.length))) return {
    missing: [],
    incomplete: records.length > 0
  };
  const missing = [];
  let incomplete = false;
  for (const record of records) {
    const recordKey = buildRecordKey(record);
    if (!recordKey.fields.every(values => values.length)) {
      incomplete = true;
      continue;
    }
    const matchedEntries = existingEntries.filter(entry => recordKey.fields.every((values, index) => values.some(value => entry.fields[index].includes(value))) && (!recordKey.start || !entry.start || recordKey.start.startsWith(entry.start) || entry.start.startsWith(recordKey.start)));
    if (matchedEntries.length > 0) {
      if (matchedEntries.length > 1 || matchedEntries.some(({
        start,
        saved
      }) => !saved || !start || !recordKey.start || start !== recordKey.start)) incomplete = true;
      continue;
    }
    missing.push(record);
    existingEntries.push({
      ...recordKey,
      saved: true
    });
  }
  return {
    missing,
    incomplete
  };
}
function normalizeLabelKey(value) {
  return String(value || "").replace(/[^a-z0-9]+/gi, " ").trim().toLowerCase();
}
export function getSavedSmartRecruitersSectionFocusRules(isEmployment, rules) {
  const containers = getAllExpOrEduContainers(isEmployment);
  const ruleContainers = rules.map(rule => rule.$input);
  const titleSelector = isEmployment ? SAVED_ENTRY_SELECTORS.employment.title : SAVED_ENTRY_SELECTORS.education.institution;
  if (!ruleContainers.every(container => container && containers.includes(container) && container.querySelector(titleSelector) && getSmartRecruitersEditorRule(container, isEmployment).children.length === 0)) return null;
  const savedSelectors = isEmployment ? SAVED_ENTRY_SELECTORS.employment : SAVED_ENTRY_SELECTORS.education;
  return rules.map((rule, index) => {
    const container = ruleContainers[index];
    const children = ("children" in rule ? rule.children : []).map(child => {
      const labelKey = normalizeLabelKey(child.label);
      const selector = savedSelectors[labelKey];
      const savedField = selector ? container.querySelector(selector) : null;
      const target = savedField || container;
      return {
        type: child.type,
        label: child.label,
        required: child.required,
        options: "options" in child ? child.options : [],
        $input: target,
        $label: target
      };
    });
    return {
      type: rule.type,
      label: rule.label,
      required: rule.required,
      options: "options" in rule ? rule.options : [],
      $input: container,
      $label: container,
      children
    };
  });
}
const isFieldRequired = label => {
  const fieldHost = closestAcrossShadow(label, "spl-autocomplete,spl-input,spl-number-field,spl-textarea,spl-multiselect-autocomplete,spl-checkbox,spl-radio-group,spl-phone-field,spl-date-picker");
  if (fieldHost?.hasAttribute("required") || fieldHost?.getAttribute("aria-required") === "true") return true;
  let requiredMark = null;
  if (!(requiredMark = label.querySelector("span[aria-hidden='true']"))) requiredMark = label.parentElement?.shadowRoot?.querySelector("span[aria-hidden='true']");
  return !!requiredMark;
};
const getLabelText = label => {
  const text = label.textContent?.replace(/\s*\*\s*/g, "").trim() || "";
  if (text) return text;
  const host = label.getRootNode()?.host;
  const labelContent = host?.querySelector(':is(span, div)[slot*="label-content"]');
  return labelContent?.textContent?.trim() || "";
};
const getTextInput = label => {
  let input = null;
  let container = null;
  const formFieldLabel = label.closest("label[class*=c-spl-form-field-label]");
  return (formFieldLabel && (container = formFieldLabel.nextElementSibling), container && (input = container.querySelector('input[type="text"], input[type="email"], input[type="tel"], input[type="number"], textarea')), (container = closestAcrossShadow(label, 'spl-input[type="text"], spl-input[type="number"], spl-number-field, spl-textarea')) && !(input = container.shadowRoot?.querySelector('input[class*="c-spl-input"], input[type="text"], input[role="combobox"], textarea[class*="c-spl-textarea"], textarea')) && (input = container.shadowRoot?.querySelector('spl-input[type="number"]')?.shadowRoot?.querySelector('input[class*="c-spl-input"]')), input) ? input : null;
};
export function getAllExpOrEduContainers(isEmployment) {
  const sectionTag = isEmployment ? "oc-experience" : "oc-education";
  const entryTag = isEmployment ? "oc-experience-entry" : "oc-education-entry";
  return Array.from(document.querySelector(sectionTag)?.querySelectorAll(entryTag) ?? []);
}
const getMultiSelectRule = label => {
  const multiselect = closestAcrossShadow(label, "spl-multiselect-autocomplete");
  const input = multiselect?.shadowRoot?.querySelector("input[role='combobox']");
  return multiselect && input ? {
    type: FIELD_TYPE.MULTI_SELECT,
    label: getLabelText(label),
    required: isFieldRequired(label),
    options: getAutocompleteOptions(multiselect),
    $input: input,
    $label: label
  } : null;
};
export async function getFormSnapshot() {
  const snapshot = {};
  const fieldContainers = getOrderedNodesSafe('//div[contains(@class, "field-")]');
  for (const fieldContainer of fieldContainers) {
    const labelNode = getFirstOrderedNodeSafe('.//label[contains(@id, "_label")]', fieldContainer);
    const legendNode = getFirstOrderedNodeSafe('.//legend[contains(@id, "_legend")]', fieldContainer);
    let labelText = "";
    if (labelNode) labelText = (labelNode.textContent || "").trim();else if (legendNode) labelText = (legendNode.textContent || "").trim();
    if (!labelText) continue;
    const phoneSnapshot = getPhoneSnapshot(labelNode ?? legendNode);
    if (phoneSnapshot) {
      Object.assign(snapshot, phoneSnapshot);
      continue;
    }
    if (labelText.toLowerCase().trim() === "country") continue;
    const textInput = getFirstOrderedNodeSafe('.//input[@data-test-id][not(@type="hidden")] | .//input[@type="text"] | .//input[@type="email"] | .//input[@type="tel"] | .//textarea', fieldContainer) as HTMLInputElement | HTMLTextAreaElement;
    if (textInput && textInput.type !== "file") {
      snapshot[labelText] = textInput.value;
      continue;
    }
    const combobox = getFirstOrderedNodeSafe('.//input[@role="combobox"]', fieldContainer) as HTMLInputElement;
    if (combobox) {
      const comboboxValue = combobox.value || combobox.parentElement?.textContent?.trim() || "";
      snapshot[labelText] = comboboxValue;
      continue;
    }
    const checkboxes = getOrderedNodesSafe('.//input[@type="checkbox"]', fieldContainer);
    if (checkboxes.length > 0) {
      const checkedLabels = checkboxes.filter(checkbox => checkbox.checked).map(checkbox => {
        const label = checkbox.closest("label");
        return label && label.textContent?.trim() || checkbox.value;
      });
      snapshot[labelText] = checkedLabels;
      continue;
    }
    const radios = getOrderedNodesSafe('.//input[@type="radio"]', fieldContainer);
    if (radios.length > 0) {
      const checkedRadio = radios.find(radio => radio.checked);
      if (checkedRadio) {
        const radioLabel = getFirstOrderedNodeSafe(`//label[@for="${checkedRadio.id}"]`);
        snapshot[labelText] = radioLabel?.textContent?.trim() || checkedRadio.value || "";
        continue;
      }
    }
  }
  return snapshot;
}

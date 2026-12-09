import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNode } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { dispatchClickSequence } from "./operations";
import { inferPaylocityDateFormat } from "./date";
import { INTERNATIONAL_PHONE_DESCRIPTION } from "../../core/phone-country-code/answer";
import { SMS_CONSENT_CONTROL_ID, PAYLOCITY_AVAILABLE_TO_START_DESCRIPTION, SALARY_RANGE_LABELS, REFERENCES_SECTION_SELECTOR, REFERENCE_FIELD_DESCRIPTION, REFERENCE_FIELD_ORDER, REFERENCE_FIELD_LABELS, DROPDOWN_SELECTORS, INFO_FIELD_IDS, ADDRESS_FIELD_IDS } from "../../constants/sites/paylocity";
import { GPA_DESCRIPTION, TEXT_INPUT_SELECTOR, MOUSE_EVENT_TYPES } from "../../constants/sites/shared";
export { GPA_DESCRIPTION as PAYLOCITY_GPA_DESCRIPTION };
export { PAYLOCITY_AVAILABLE_TO_START_DESCRIPTION };
export async function getRules(isRetry = false) {
  await preloadAllDropdownOptions();
  await delay(300);
  const rules = [];
  const body = document.body;
  const excludedSectionSelectors = ["#pcty-wr-apply-education", "#pcty-wr-apply-workhistory", REFERENCES_SECTION_SELECTOR];
  const generalRules = collectRulesFromContainer(body, [SMS_CONSENT_CONTROL_ID], excludedSectionSelectors);
  rules.push(...generalRules);
  const referenceRules = getReferenceRules();
  rules.push(...referenceRules);
  const eduRules = await getEduRules({
    maxGroups: 1
  });
  rules.push(...eduRules);
  const expRules = await getExpRules({
    maxGroups: 1
  });
  return (rules.push(...expRules), rules.length !== 0 || isRetry) ? rules : (await delay(1000), await getRules(true));
}
export function getPaylocitySmsConsentRule() {
  const smsConsentControl = document.getElementById(SMS_CONSENT_CONTROL_ID);
  if (!smsConsentControl?.matches('.rw-dropdownlist[role="combobox"]') || !isElementVisible(smsConsentControl)) return null;
  const label = getFieldLabel(smsConsentControl);
  return label ? {
    type: FIELD_TYPE.SELECT,
    label,
    $input: smsConsentControl,
    $label: smsConsentControl,
    required: isFieldRequired(smsConsentControl),
    options: []
  } : null;
}
export function hasPaylocitySmsConsentSelection() {
  return /^(yes\*?|no)$/i.test(getDropdownText(document.getElementById(SMS_CONSENT_CONTROL_ID)));
}
export function getReferenceRules() {
  const referencesSection = document.querySelector(REFERENCES_SECTION_SELECTOR);
  if (!referencesSection || !isElementVisible(referencesSection)) return [];
  const rulesByIndex = new Map();
  const controls = [...getTextInputs(referencesSection), ...Array.from(referencesSection.querySelectorAll('.rw-dropdownlist[role="combobox"]')), ...Array.from(referencesSection.querySelectorAll('[id*="-select-wrapper"]'))];
  controls.forEach(control => {
    if (!isElementVisible(control)) return;
    const parsedId = parseReferenceFieldId(control.id || "");
    if (!parsedId) return;
    const rule = buildReferenceRule(control, parsedId.field, parsedId.index);
    const rulesByField = rulesByIndex.get(parsedId.index) || new Map();
    rulesByField.set(parsedId.field, rule);
    rulesByIndex.set(parsedId.index, rulesByField);
  });
  return Array.from(rulesByIndex.entries()).sort(([indexA], [indexB]) => indexA - indexB).flatMap(([, fieldRules]) => REFERENCE_FIELD_ORDER.flatMap(fieldName => fieldRules.has(fieldName) ? [fieldRules.get(fieldName)] : []));
}
function parseReferenceFieldId(controlId) {
  const match = controlId.match(/^references\.(name|email|phone|referenceType|yearsKnown)\.(\d+)$/);
  return match ? {
    field: match[1],
    index: Number(match[2])
  } : null;
}
function buildReferenceRule(control, field, index) {
  const label = `Reference ${index + 1} ${REFERENCE_FIELD_LABELS[field]}`;
  const isTextControl = control.tagName === "INPUT" || control.tagName === "TEXTAREA";
  return isTextControl ? {
    type: FIELD_TYPE.TEXT,
    label,
    $input: control,
    required: isFieldRequired(control),
    description: REFERENCE_FIELD_DESCRIPTION
  } : {
    type: FIELD_TYPE.SELECT,
    label,
    $input: control,
    $label: control,
    required: isFieldRequired(control),
    options: getDropdownOptions(control),
    description: REFERENCE_FIELD_DESCRIPTION
  };
}
function isElementVisible(element) {
  const view = element.ownerDocument?.defaultView || (typeof window !== "undefined" ? window : null);
  if (!view || typeof view.getComputedStyle !== "function") return true;
  const style = view.getComputedStyle(element);
  return style.display !== "none" && style.visibility !== "hidden" && (typeof element.getClientRects !== "function" || element.getClientRects().length > 0);
}
function inferFieldType(element) {
  return SALARY_RANGE_LABELS[element.id] ? FIELD_TYPE.NUMBER : element.classList.contains("rw-dropdownlist") || element.id?.includes("-select-wrapper") || element.closest('[id*="-select-wrapper"]') ? FIELD_TYPE.SELECT : element.getAttribute("role") === "radiogroup" || element.querySelector('input[type="radio"]') ? FIELD_TYPE.CHECKBOX : inferPaylocityDateFormat(element) ? FIELD_TYPE.DATE : element.tagName === "TEXTAREA" || element.tagName === "INPUT" && element.type === "text" ? FIELD_TYPE.TEXT : null;
}
function isFieldRequired(element) {
  if (element.hasAttribute("required")) return true;
  const formGroup = element.closest('.form-group, [data-automation-id*="-wrapper"]');
  if (formGroup?.classList.contains("form-required")) return true;
  const elementId = element.id || element.getAttribute("id");
  if (elementId) {
    const forLabel = document.querySelector(`label[for="${elementId}"]`);
    if (forLabel) {
      const forLabelMarker = forLabel.querySelector("span > em");
      if (forLabelMarker && forLabelMarker.textContent?.trim().toLowerCase().includes("required")) return true;
    }
  }
  const wrappingLabel = element.closest("label") || formGroup?.querySelector("label");
  if (wrappingLabel) {
    const wrappingLabelMarker = wrappingLabel.querySelector("span > em");
    if (wrappingLabelMarker && wrappingLabelMarker.textContent?.trim().toLowerCase().includes("required")) return true;
  }
  return false;
}
function getFieldLabel(element) {
  if (!element) return "";
  if (SALARY_RANGE_LABELS[element.id]) return SALARY_RANGE_LABELS[element.id];
  const dataFor = element.getAttribute("data-for");
  if (dataFor) return dataFor;
  const elementId = element.id || element.getAttribute("id");
  if (elementId) {
    const forLabel = document.querySelector(`label[for="${elementId}"]`);
    if (forLabel) {
      const labelSpan = forLabel.querySelector('[data-automation-id*="-label-span"]');
      if (labelSpan) {
        const labelSpanText = labelSpan.textContent?.trim().replace(/\s*\(required\)\s*/gi, "").replace(/\s*\(optional\)\s*/gi, "").trim() || "";
        return labelSpanText;
      }
      const forLabelText = forLabel.textContent?.trim().replace(/\s*\(required\)\s*/gi, "").replace(/\s*\(optional\)\s*/gi, "").trim() || "";
      return forLabelText;
    }
  }
  const sibling = element.previousElementSibling;
  while (sibling) {
    if (sibling.tagName === "LABEL") {
      const siblingText = sibling.textContent?.trim().replace(/\s*\(required\)\s*/gi, "").replace(/\s*\(optional\)\s*/gi, "").trim() || "";
      if (siblingText) return siblingText;
    }
    break;
  }
  const formGroup = element.closest(".form-group");
  if (formGroup) {
    const groupLabel = formGroup.querySelector(":scope > label");
    if (groupLabel) {
      const groupLabelText = groupLabel.textContent?.trim().replace(/\s*\(required\)\s*/gi, "").replace(/\s*\(optional\)\s*/gi, "").trim() || "";
      return groupLabelText;
    }
  }
  const wrapper = element.closest('[data-automation-id*="-wrapper"]');
  const wrapperSibling = wrapper?.previousElementSibling;
  if (wrapperSibling?.tagName === "LABEL") {
    const wrapperLabelText = wrapperSibling.textContent?.trim().replace(/\s*\(required\)\s*/gi, "").replace(/\s*\(optional\)\s*/gi, "").trim() || "";
    if (wrapperLabelText) return wrapperLabelText;
  }
  const parentLabel = element.closest("label");
  if (parentLabel) {
    const parentLabelSpan = parentLabel.querySelector('[data-automation-id*="-label-span"]');
    if (parentLabelSpan) {
      const parentLabelSpanText = parentLabelSpan.textContent?.trim() || "";
      return parentLabelSpanText;
    }
    const parentLabelText = parentLabel.textContent?.trim().replace(/\s*\(required\)\s*/gi, "").replace(/\s*\(optional\)\s*/gi, "").trim() || "";
    return parentLabelText;
  }
  const nearbyLabel = element.parentElement?.querySelector("label");
  if (nearbyLabel) {
    const nearbyLabelText = nearbyLabel.textContent?.trim().replace(/\s*\(required\)\s*/gi, "").replace(/\s*\(optional\)\s*/gi, "").trim() || "";
    return nearbyLabelText;
  }
  const automationId = element.getAttribute("data-automation-id");
  if (automationId) {
    if (automationId.includes("startDate")) return "Start Date";
    if (automationId.includes("endDate")) return "End Date";
    const derivedLabel = automationId.replace(/^info|^public-site-/, "").replace(/-/g, " ").replace(/([A-Z])/g, " $1").trim();
    return derivedLabel;
  }
  return "";
}
function collectRulesFromContainer(container, excludedIds = [], excludedSelectors = [], extractOptions = {}) {
  const rules = [];
  const processedElements = new Set();
  const isExcluded = element => excludedSelectors.some(selector => element.closest(selector));
  const dropdowns = container.querySelectorAll('.rw-dropdownlist[role="combobox"]');
  dropdowns.forEach(node => {
    const dropdown = node;
    if (excludedIds.includes(dropdown.id) || processedElements.has(dropdown) || isExcluded(dropdown) || hasDuplicateTextInput(container, dropdown)) return;
    const label = getFieldLabel(dropdown);
    if (shouldSkipLabel(label, extractOptions)) return;
    const dropdownOptions = getDropdownOptions(dropdown);
    rules.push({
      type: FIELD_TYPE.SELECT,
      label,
      $input: dropdown,
      $label: dropdown,
      required: isFieldRequired(dropdown),
      options: dropdownOptions
    });
    processedElements.add(dropdown);
  });
  const selectWrappers = container.querySelectorAll('[id*="-select-wrapper"]');
  selectWrappers.forEach(node => {
    const wrapper = node;
    const input = wrapper.querySelector('input[type="text"]');
    if (!input || excludedIds.includes(input.id) || processedElements.has(input) || isExcluded(wrapper)) return;
    const label = getFieldLabel(input);
    if (shouldSkipLabel(label, extractOptions)) return;
    const wrapperOptions = getDropdownOptions(wrapper);
    logStateOptions(label, input.id, wrapperOptions);
    rules.push({
      type: FIELD_TYPE.SELECT,
      label,
      $input: wrapper,
      $label: wrapper,
      required: isFieldRequired(input),
      options: wrapperOptions
    });
    processedElements.add(input);
  });
  const textInputs = container.querySelectorAll(TEXT_INPUT_SELECTOR);
  textInputs.forEach(node => {
    const input = node;
    if (!input.id || excludedIds.includes(input.id) || processedElements.has(input) || isExcluded(input) || input.closest('[id*="-select-wrapper"]') || input.closest(".rw-dropdownlist") || input.id === "info.skills" || input.closest(".react-tagsinput")) return;
    const textQuestion = input.closest(".text-question");
    if (textQuestion?.querySelector("p label") && textQuestion.querySelector("textarea") === input) return;
    const label = getFieldLabel(input);
    if (shouldSkipLabel(label, extractOptions)) return;
    const fieldType = inferFieldType(input);
    if (fieldType === FIELD_TYPE.TEXT || fieldType === FIELD_TYPE.NUMBER || fieldType === FIELD_TYPE.DATE) {
      const description = getFieldDescription(label, input);
      rules.push({
        type: fieldType,
        label,
        $input: input,
        required: isFieldRequired(input),
        ...(description ? {
          description
        } : {})
      });
      if (SALARY_RANGE_LABELS[input.id]) console.info("[Paylocity][SalaryRange] extracted field", {
        id: input.id,
        label,
        type: fieldType
      });
      processedElements.add(input);
    }
  });
  const checkboxes = container.querySelectorAll('input[type="checkbox"]:not([role="switch"]):not(.category-filter-handler)');
  checkboxes.forEach(node => {
    const checkbox = node;
    if (!checkbox.id || excludedIds.includes(checkbox.id) || processedElements.has(checkbox) || isExcluded(checkbox) || checkbox.closest(".multi-question")) return;
    let label = getFieldLabel(checkbox);
    if (!label && checkbox.id) {
      const forLabel = container.querySelector(`label[for="${checkbox.id.replace(/\./g, "\\.")}"]`);
      if (forLabel) label = forLabel.textContent?.trim() || "";
    }
    if (label) {
      rules.push({
        type: FIELD_TYPE.CHECKBOX,
        label,
        $label: checkbox.nextElementSibling || checkbox.parentElement,
        $checkboxs: [checkbox],
        required: isFieldRequired(checkbox),
        options: []
      });
      processedElements.add(checkbox);
    }
  });
  const skillsInput = container.querySelector("#info\\.skills");
  if (!(!skillsInput || processedElements.has(skillsInput) || isExcluded(skillsInput))) {
    rules.push({
      type: FIELD_TYPE.MULTI_SELECT,
      label: "Skills",
      $input: skillsInput,
      required: false,
      options: []
    });
    processedElements.add(skillsInput);
  }
  const radioGroups = container.querySelectorAll('[role="radiogroup"]');
  radioGroups.forEach(node => {
    const radioGroup = node;
    if (processedElements.has(radioGroup) || isExcluded(radioGroup)) return;
    const radios = Array.from(radioGroup.querySelectorAll('input[type="radio"]'));
    if (radios.length === 0) return;
    const label = radioGroup.getAttribute("data-automation-id")?.replace(/^info\./, "").replace(/([A-Z])/g, " $1").trim() || "";
    if (!label) return;
    const radioValues = radios.map(radio => radio.value).filter(Boolean);
    rules.push({
      type: FIELD_TYPE.CHECKBOX,
      label,
      $label: radioGroup,
      $checkboxs: radios,
      required: false,
      options: radioValues
    });
    processedElements.add(radioGroup);
  });
  const multiQuestions = container.querySelectorAll(".multi-question");
  multiQuestions.forEach(question => {
    if (isExcluded(question)) return;
    const questionLabel = question.querySelector("p span.type-semibold");
    if (!questionLabel) return;
    const choiceInputs = Array.from(question.querySelectorAll('input[type="radio"], input[type="checkbox"]'));
    if (choiceInputs.length === 0 || choiceInputs.some(choiceInput => processedElements.has(choiceInput))) return;
    const optionLabels = choiceInputs.map(choiceInput => {
      const optionLabel = question.querySelector(`label[for="${choiceInput.id}"]`);
      return optionLabel?.textContent?.trim() || "";
    }).filter(Boolean);
    rules.push({
      type: FIELD_TYPE.CHECKBOX,
      label: questionLabel.textContent?.trim() || "",
      $checkboxs: choiceInputs,
      $label: questionLabel,
      required: question.textContent?.includes("(required)") || false,
      options: optionLabels
    });
    choiceInputs.forEach(choiceInput => processedElements.add(choiceInput));
  });
  const textQuestions = container.querySelectorAll(".text-question");
  textQuestions.forEach(question => {
    if (isExcluded(question)) return;
    const questionLabel = question.querySelector("p label");
    const textarea = question.querySelector("textarea");
    if (!questionLabel || !textarea || processedElements.has(textarea)) return;
    const label = questionLabel.textContent?.trim().replace(/\s*\(required\)\s*/gi, "").replace(/\s*\(optional\)\s*/gi, "").trim() || "";
    rules.push({
      type: FIELD_TYPE.TEXT,
      label,
      $input: textarea,
      $label: questionLabel,
      required: /\(\s*required\s*\)/i.test(question.textContent || "")
    });
    processedElements.add(textarea);
  });
  return rules;
}
export async function getEduRules(options: Record<string, any> = {}) {
  const rules = [];
  const educationSection = document.querySelector("#pcty-wr-apply-education");
  if (!educationSection) return rules;
  const groups = Array.from(educationSection.querySelectorAll(".education-history-group"));
  const targetGroups = typeof options.maxGroups === "number" ? groups.slice(0, options.maxGroups) : groups;
  for (let groupIndex = 0; groupIndex < targetGroups.length; groupIndex++) {
    const group = targetGroups[groupIndex];
    await selectGraduatedYes(group, groupIndex);
    await preloadDropdownOptions(group, true);
    const childRules = collectRulesFromContainer(group, [], [], {
      includeCountry: true
    });
    const stateInput = findEducationStateInput(group);
    if (stateInput) {
      removeRulesByInputId(childRules, stateInput.id);
      upsertRule(childRules, {
        type: FIELD_TYPE.TEXT,
        label: "State/Province",
        $input: stateInput,
        $label: stateInput,
        required: isFieldRequired(stateInput),
        $container: group
      });
      removeEducationStateSelects(childRules);
    }
    const degreeControl = group.querySelector(`#educationHistory\\.degreeId\\.${groupIndex}`);
    if (degreeControl) {
      const degreeOptions = getDropdownOptions(degreeControl);
      upsertRule(childRules, {
        type: FIELD_TYPE.SELECT,
        label: "Degree Obtained",
        $input: group,
        $label: degreeControl,
        required: false,
        options: degreeOptions,
        $container: group
      });
    }
    const graduationDateInput = group.querySelector(`#txt-educationHistory-graduationDate-${groupIndex}`);
    if (graduationDateInput) {
      const description = getFieldDescription("Graduation Date", graduationDateInput);
      upsertRule(childRules, {
        type: FIELD_TYPE.TEXT,
        label: "Graduation Date",
        $input: group,
        $label: graduationDateInput,
        required: false,
        ...(description ? {
          description
        } : {}),
        $container: group
      });
    }
    if (childRules.length > 0) rules.push({
      type: FIELD_TYPE.EDUCATION,
      label: "Education",
      required: true,
      children: childRules,
      options: summarizeChildRules(childRules)
    });
  }
  return rules;
}
async function selectGraduatedYes(group, groupIndex) {
  const graduateControl = group.querySelector(`#educationHistory\\.didYouGraduate\\.${groupIndex}`);
  if (!graduateControl) return;
  const currentValue = graduateControl.querySelector(".rw-input")?.textContent?.trim();
  if (currentValue === "Yes") {
    console.info("[Paylocity][Education] conditional fields already visible", {
      controlId: graduateControl.id,
      isExpanded: isDropdownExpanded(graduateControl)
    });
    await toggleDegreeDropdown(group, groupIndex);
    return;
  }
  const toggle = graduateControl.querySelector("input, button") || graduateControl;
  await dispatchClickSequence(toggle);
  const listboxId = graduateControl.getAttribute("aria-owns");
  if (listboxId) {
    const listbox = document.getElementById(listboxId);
    if (listbox) {
      const optionItems = Array.from(listbox.querySelectorAll('li[role="option"]'));
      const yesOption = optionItems.find(option => option.textContent?.trim().toLowerCase() === "yes");
      if (yesOption) {
        await dispatchClickSequence(yesOption, 50, 300);
        const isStillExpanded = isDropdownExpanded(graduateControl, toggle);
        if (isStillExpanded) await dispatchClickSequence(toggle);
        console.info("[Paylocity][Education] conditional graduate selection", {
          controlId: graduateControl.id,
          selectedYes: true,
          expandedAfterSelection: isStillExpanded,
          closeAttempted: isStillExpanded,
          isExpandedAfterHandling: isDropdownExpanded(graduateControl, toggle)
        });
        await delay(200);
        await toggleDegreeDropdown(group, groupIndex);
      }
    }
  }
}
function isDropdownExpanded(control, toggle?) {
  const ariaExpanded = control.getAttribute("aria-expanded") || toggle?.getAttribute("aria-expanded");
  return ariaExpanded === "true";
}
async function toggleDegreeDropdown(group, groupIndex) {
  const degreeControl = group.querySelector(`#educationHistory\\.degreeId\\.${groupIndex}`);
  if (!degreeControl) return;
  const toggle = degreeControl.querySelector("input, button") || degreeControl;
  await dispatchClickSequence(toggle, 50, 300);
  await dispatchClickSequence(toggle);
}
export async function getExpRules(options: Record<string, any> = {}) {
  const rules = [];
  const workHistorySection = document.querySelector("#pcty-wr-apply-workhistory");
  if (!workHistorySection) return rules;
  const groups = Array.from(workHistorySection.querySelectorAll(".work-history-group"));
  const targetGroups = typeof options.maxGroups === "number" ? groups.slice(0, options.maxGroups) : groups;
  for (let groupIndex = 0; groupIndex < targetGroups.length; groupIndex++) {
    const group = targetGroups[groupIndex];
    const childRules = collectRulesFromContainer(group, [], [], {
      includeCountry: true
    });
    if (childRules.length > 0) rules.push({
      type: FIELD_TYPE.EMPLOYMENT,
      label: "Employment",
      required: true,
      children: childRules,
      options: summarizeChildRules(childRules)
    });
  }
  return rules;
}
const dropdownOptionsCache = new Map();
async function preloadAllDropdownOptions() {
  await preloadDropdownOptions(document);
}
async function preloadDropdownOptions(root, skipLoaded = false) {
  const dropdowns = new Set();
  for (const dropdown of (DROPDOWN_SELECTORS.forEach(selector => {
    root.querySelectorAll(selector).forEach(element => {
      dropdowns.add(element);
    });
  }), dropdowns)) {
    if (dropdown.hasAttribute("disabled") || dropdown.getAttribute("aria-disabled") === "true") continue;
    const innerInput = dropdown.querySelector("input");
    if (dropdown.id === SMS_CONSENT_CONTROL_ID || dropdown.id === "public-site-address-country-select-wrapper" || innerInput?.id === "public-site-address-country" || isShadowedStateDropdown(dropdown) || skipLoaded && getDropdownOptions(dropdown).length > 0) continue;
    const cacheKey = dropdown.id || dropdown.getAttribute("data-for") || "";
    const toggle = dropdown.querySelector("input, button") || dropdown;
    await simulateClick(toggle);
    await delay(200);
    const options = collectDropdownOptions(dropdown);
    if (options.length > 0) dropdownOptionsCache.set(cacheKey, options);
    await simulateClick(toggle);
    await delay(100);
  }
  await delay(300);
}
async function simulateClick(element) {
  for (const eventType of MOUSE_EVENT_TYPES) {
    element.dispatchEvent(new MouseEvent(eventType, {
      bubbles: true,
      cancelable: true,
      view: window
    }));
    await delay(50);
  }
}
function collectDropdownOptions(dropdown) {
  const options = new Set();
  const dropdownId = dropdown.id || dropdown.getAttribute("data-for") || "";
  const collectFrom = container => {
    if (container) container.querySelectorAll('li[role="option"], [role="option"]').forEach(optionElement => {
      const text = optionElement.textContent?.trim();
      if (text && text !== "--") options.add(text);
    });
  };
  collectFrom(dropdown);
  const listboxId = dropdown.getAttribute("aria-owns") || dropdown.getAttribute("aria-controls");
  if (listboxId) collectFrom(document.getElementById(listboxId));
  if (dropdown.id) {
    const controlId = dropdown.id;
    const listboxIds = [`${controlId}__listbox`, `${controlId}-listbox`, `${controlId}_listbox`];
    listboxIds.forEach(candidateId => collectFrom(document.getElementById(candidateId)));
  }
  document.querySelectorAll('[role="listbox"]').forEach(listbox => {
    const listboxKey = listbox.getAttribute("data-for") || listbox.id;
    if (listboxKey && (dropdownId.includes(listboxKey) || listboxKey.includes(dropdownId))) collectFrom(listbox);
  });
  const baseId = dropdownId.replace(/-select-wrapper$/, "");
  document.querySelectorAll('[id*="dropdown-list-container"]').forEach(listContainer => {
    if (listContainer.id.includes(baseId)) listContainer.querySelectorAll("div[title]").forEach(item => {
      const title = item.getAttribute("title")?.trim();
      if (title && title !== "--") options.add(title);
    });
  });
  return Array.from(options);
}
function mergeOptions(existingOptions = [], incomingOptions = []) {
  const merged = new Set();
  [...existingOptions, ...incomingOptions].forEach(option => {
    const trimmed = option?.trim();
    if (trimmed) merged.add(trimmed);
  });
  return Array.from(merged);
}
function upsertRule(rules, newRule) {
  const existingIndex = rules.findIndex(candidate => candidate.type === newRule.type && candidate.label === newRule.label);
  if (existingIndex === -1) {
    rules.push(newRule);
    return;
  }
  const existingRule = rules[existingIndex];
  const nextRule = newRule;
  rules[existingIndex] = {
    ...existingRule,
    ...nextRule,
    options: mergeOptions(existingRule.options, nextRule.options)
  };
}
function removeRulesByInputId(rules, inputId) {
  for (let i = rules.length - 1; i >= 0; i--) if (getRuleInputId(rules[i]) === inputId) rules.splice(i, 1);
}
function getRuleInputId(rule) {
  const input = rule.$input;
  return input?.id || "";
}
function findEducationStateInput(container) {
  return getTextInputs(container).find(input => isEducationStateId(input.id || "")) || null;
}
function isEducationStateId(id) {
  return /^educationHistory\.state\.\d+$/.test(id);
}
function removeEducationStateSelects(rules) {
  for (let i = rules.length - 1; i >= 0; i--) {
    const rule = rules[i];
    if (rule.type === FIELD_TYPE.SELECT && (isEducationStateId(getRuleInputId(rule)) || rule.label === "State")) rules.splice(i, 1);
  }
}
function shouldSkipLabel(label, extractOptions) {
  return !label || label === "Country" && !extractOptions.includeCountry;
}
function logStateOptions(label, controlId, options) {
  if (/^State(?:\/Province)?$/i.test(label.trim())) console.info(`[Paylocity][State] resolver options captured controlId=${controlId || "unknown"} optionCount=${options.length}`);
}
function isStateDropdownControl(element) {
  if (!isEducationStateControl(element) || element.tagName === "INPUT" || element.tagName === "TEXTAREA") return false;
  const dataFor = element.getAttribute("data-for") || "";
  return element.classList.contains("rw-dropdownlist") || element.getAttribute("role") === "combobox" || element.id.includes("-select-wrapper") || dataFor === "State";
}
function isShadowedStateDropdown(element) {
  if (!isStateDropdownControl(element)) return false;
  const scope = element.closest(".education-history-group") || document.body;
  return hasDuplicateTextInput(scope, element);
}
function isEducationStateControl(element) {
  const elementId = element.id || "";
  const listboxId = element.getAttribute("aria-owns") || element.getAttribute("aria-controls") || "";
  return isEducationStateId(elementId) || /^educationHistory\.state\.\d+(__listbox|-listbox|_listbox)$/.test(listboxId);
}
function hasDuplicateTextInput(container, element) {
  return !!element.id && getTextInputs(container).some(input => input.id === element.id && input !== element && !input.closest(".rw-dropdownlist") && !input.closest('[id*="-select-wrapper"]'));
}
function summarizeChildRules(rules) {
  return rules.map(rule => {
    const typedRule = rule;
    const summary: Record<string, any> = {
      type: typedRule.type,
      label: typedRule.label
    };
    if (typedRule.options?.length) summary.options = typedRule.options;
    if (typedRule.description) summary.description = typedRule.description;
    return summary;
  });
}
function getFieldDescription(label, input) {
  if (input?.tagName === "INPUT" && input.type === "text" && /^(info\.cellPhone|info\.phone)$/.test(input.id)) {
    const formGroup = input.closest(".form-group");
    const controls = formGroup?.querySelectorAll("input, select, textarea");
    const hasInternationalHint = Array.from(formGroup?.querySelectorAll(":scope > .type-footnote") || []).some(footnote => {
      if (!isElementVisible(footnote)) return false;
      const footnoteText = (footnote.textContent || "").replace(/\s+/g, " ").trim();
      return /international numbers/i.test(footnoteText) && /start with (?:a )?\+/i.test(footnoteText) && /country code/i.test(footnoteText);
    });
    if (controls?.length === 1 && controls[0] === input && hasInternationalHint) return INTERNATIONAL_PHONE_DESCRIPTION;
  }
  const trimmedLabel = label.trim();
  if (/^Minimum Desired Salary$/i.test(trimmedLabel)) return "Return the minimum desired salary as digits only, without currency symbols, commas, or units.";
  if (/^Maximum Desired Salary$/i.test(trimmedLabel)) return "Return the maximum desired salary as digits only, without currency symbols, commas, or units.";
  if (/^GPA$/i.test(trimmedLabel)) return GPA_DESCRIPTION;
  const dateFormat = input && inferPaylocityDateFormat(input);
  return dateFormat ? (console.info("[Paylocity][Date] rule format inferred", {
    label: trimmedLabel,
    controlId: input.id,
    controlType: input.getAttribute("type") || input.type || null,
    placeholder: input.getAttribute("placeholder") || input.placeholder || null,
    dateFormat
  }), `Return the date in ${dateFormat} format.`) : /^Available to Start$/i.test(trimmedLabel) ? PAYLOCITY_AVAILABLE_TO_START_DESCRIPTION : undefined;
}
function getDropdownOptions(element) {
  const cacheKey = element.id || element.getAttribute("data-for") || "";
  return dropdownOptionsCache.has(cacheKey) ? dropdownOptionsCache.get(cacheKey) : collectDropdownOptions(element);
}
export function getSubmitButtonText() {
  const submitButton = getFirstOrderedNode(".//button[@id='btn-submit']");
  return submitButton && submitButton.textContent?.trim() || "";
}
function normalizeSnapshotValue(value) {
  if (value == null) return "";
  if (Array.isArray(value)) return value.map(normalizeSnapshotValue).filter(Boolean).join(", ");
  const text = String(value).trim();
  return text === "--" ? "" : text;
}
function getOptionText(option) {
  if (typeof option === "string") return normalizeSnapshotValue(option);
  if (option && typeof option === "object") {
    const optionObject = option;
    return normalizeSnapshotValue(optionObject.label ?? optionObject.name ?? optionObject.value);
  }
  return "";
}
function getNestedInputValue(element) {
  const input = element?.querySelector?.('input:not([type="hidden"]):not([type="file"]):not([type="button"]):not([type="submit"]), textarea');
  return normalizeSnapshotValue(input?.value);
}
function getElementValue(element) {
  if (!element) return "";
  const dropdownText = getDropdownText(element);
  if (dropdownText) return dropdownText;
  const directValue = normalizeSnapshotValue(element.value);
  if (directValue) return directValue;
  const nestedValue = getNestedInputValue(element);
  if (nestedValue) return nestedValue;
  const selectedTexts = Array.from(element.selectedOptions || []).map(option => option.textContent || option.value).map(normalizeSnapshotValue).filter(Boolean);
  return selectedTexts.length > 0 ? selectedTexts.join(", ") : normalizeSnapshotValue(element.textContent);
}
function getSelectValue(control) {
  if (!control) return "";
  if (control.tagName === "SELECT") return Array.from(control.selectedOptions).map(option => normalizeSnapshotValue(option.textContent)).filter(Boolean).join(", ");
  const singleValue = control.querySelector(".input-select-input-single-value, .rw-input");
  if (singleValue) return normalizeSnapshotValue(singleValue.textContent);
  const chipValues = Array.from(control.querySelectorAll("button[aria-label]")).map(button => button.getAttribute("aria-label")?.match(/^(.+?)\s+Dismiss$/i)?.[1]).map(normalizeSnapshotValue).filter(Boolean);
  if (chipValues.length) return chipValues.join(", ");
  const combobox = control.matches('[role="combobox"]') ? control : control.querySelector('[role="combobox"]');
  return control.getAttribute("aria-expanded") === "true" || combobox?.getAttribute("aria-expanded") === "true" ? "" : getNestedInputValue(control);
}
function getCheckedOptionValue(rule) {
  const checkboxRule = rule;
  const controls = checkboxRule.$checkboxs || (Array.isArray(checkboxRule.$input) ? checkboxRule.$input : checkboxRule.$input ? [checkboxRule.$input] : []);
  const checkboxes = controls.filter(Boolean);
  const checkedIndex = checkboxes.findIndex(checkbox => {
    const checked = checkbox.checked;
    return checked === true || checkbox.getAttribute?.("aria-checked") === "true";
  });
  if (checkedIndex < 0) return "";
  const optionValue = getOptionText(checkboxRule.options?.[checkedIndex]);
  if (optionValue) return optionValue;
  const elementValue = getElementValue(checkboxes[checkedIndex]);
  return elementValue && elementValue.toLowerCase() !== "on" ? elementValue : elementValue || "true";
}
function getTagValues(input) {
  const tagsInput = input?.closest(".react-tagsinput");
  return tagsInput ? Array.from(tagsInput.querySelectorAll(".react-tagsinput-tag")).map(tag => {
    const removeText = tag.querySelector(".react-tagsinput-remove")?.textContent || "";
    const tagText = tag.textContent || "";
    return removeText && tagText.endsWith(removeText) ? tagText.slice(0, -removeText.length).trim() : tagText.trim();
  }).filter(Boolean) : [];
}
function getRuleValue(rule) {
  if (rule.type === FIELD_TYPE.CHECKBOX || rule.type === FIELD_TYPE.RADIO || rule.type === FIELD_TYPE.RADIOGROUP) return getCheckedOptionValue(rule);
  const input = rule.$input;
  return rule.type === FIELD_TYPE.SELECT ? getSelectValue(input) : rule.label.trim().toLowerCase() === "skills" && input?.id === "info.skills" ? getTagValues(input) : normalizePhoneValue(input, getElementValue(input));
}
function normalizePhoneValue(input, value) {
  return /^(info\.cellPhone|info\.phone)$/.test(input?.id || "") ? value.replace(/\D/g, "") : value;
}
function appendRuleValues(snapshot, rules = []) {
  rules.forEach(rule => {
    if (!rule?.label || rule.type === FIELD_TYPE.EDUCATION || rule.type === FIELD_TYPE.EMPLOYMENT || rule.type === FIELD_TYPE.SECTION) return;
    const value = getRuleValue(rule);
    if (Array.isArray(value) ? value.length > 0 : !!value) snapshot[rule.label] = value;
  });
}
export function getFormSnapshot(rules = []) {
  const snapshot: Record<string, any> = {};
  INFO_FIELD_IDS.forEach(fieldId => {
    const input = document.getElementById(fieldId) as HTMLInputElement;
    if (input && input.value) {
      const key = fieldId.split(".")[1];
      snapshot[key] = normalizePhoneValue(input, input.value);
    }
  });
  ADDRESS_FIELD_IDS.forEach(fieldId => {
    const input = document.getElementById(fieldId) as HTMLInputElement;
    if (input && input.value) snapshot[fieldId.replace("public-site-address-", "")] = input.value;
  });
  const workHistorySection = document.querySelector("#pcty-wr-apply-workhistory");
  if (workHistorySection) {
    const workGroups = workHistorySection.querySelectorAll(".work-history-group");
    snapshot.employment = Array.from(workGroups).map((group, index) => {
      const entry: Record<string, any> = {};
      const companyInput = group.querySelector<HTMLInputElement>(`#workHistory\\.companyName\\.${index}`);
      if (companyInput) entry["Company Name"] = companyInput.value;
      const positionInput = group.querySelector<HTMLInputElement>(`#workHistory\\.position\\.${index}`);
      if (positionInput) entry.Position = positionInput.value;
      return entry;
    });
  }
  const educationSection = document.querySelector("#pcty-wr-apply-education");
  if (educationSection) {
    const educationGroups = educationSection.querySelectorAll(".education-history-group");
    snapshot.education = Array.from(educationGroups).map((group, index) => {
      const entry: Record<string, any> = {};
      const schoolInput = group.querySelector<HTMLInputElement>(`#educationHistory\\.name\\.${index}`);
      if (schoolInput) entry["School Name"] = schoolInput.value;
      const areaOfStudyInput = group.querySelector<HTMLInputElement>(`#educationHistory\\.areaOfStudy\\.${index}`);
      if (areaOfStudyInput) entry["Area of Study"] = areaOfStudyInput.value;
      const countryControl = group.querySelector(`#educationHistory\\.country\\.${index}`);
      const country = getDropdownText(countryControl);
      if (country) entry.Country = country;
      const cityInput = group.querySelector<HTMLInputElement>(`#educationHistory\\.city\\.${index}`);
      if (cityInput?.value) entry.City = cityInput.value;
      const stateControl = group.querySelector(`#educationHistory\\.state\\.${index}`);
      const stateInput = findTextInputById(group, `educationHistory.state.${index}`) || stateControl;
      const stateLabel = getFieldLabel(stateInput);
      const stateValue = getControlValue(stateInput);
      if (stateValue) entry[stateLabel || "State/Province"] = stateValue;
      return entry;
    });
  }
  appendRuleValues(snapshot, rules);
  const smsConsentRule = getPaylocitySmsConsentRule();
  if (smsConsentRule && hasPaylocitySmsConsentSelection()) snapshot[smsConsentRule.label] = getDropdownText(smsConsentRule.$input);
  return snapshot;
}
function getDropdownText(dropdown) {
  const text = dropdown?.querySelector(".rw-input")?.textContent?.trim() || "";
  return text === "--" ? "" : text;
}
function getControlValue(control) {
  return control ? control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement ? control.value?.trim() || "" : getDropdownText(control) : "";
}
function findTextInputById(container, id) {
  return getTextInputs(container).find(input => input.id === id) || null;
}
function getTextInputs(container) {
  return Array.from(container.querySelectorAll(TEXT_INPUT_SELECTOR));
}

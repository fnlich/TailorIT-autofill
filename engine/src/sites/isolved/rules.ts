import { FIELD_TYPE } from "../../constants/core-enums";
import getTargetOrTimeout from "../../utils/get-target-or-timeout";
import { readInlineApplicantChoice, getInlineAuthRules } from "./inline-auth";
import { REQUIRED_MARKER_SELECTOR, KNOWN_REFERENCE_TITLES } from "../../constants/sites/isolved";
export function isNonApplicationElement(element) {
  return !!element.closest("#job_piper_alerts_widget, #refer-widget, .refer-widget, #refer-widget-form, #faq_bar_form, #clear_cache");
}
export function isElementDisabled(element) {
  return !!(element.getAttribute("aria-disabled") === "true" || element.hasAttribute("disabled")) || "disabled" in element && !!element.disabled;
}
function isVisible(element) {
  let node = element;
  while (node) {
    if (node.hidden || node.getAttribute("aria-hidden") === "true") return false;
    const style = window.getComputedStyle(node);
    if (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse") return false;
    node = node.parentElement;
  }
  return true;
}
function isHiddenSourceSelect(element) {
  return element instanceof HTMLSelectElement && (element.id === "source_id" || element.name === "source_id") && !isVisible(element);
}
function findLabelElement(element) {
  const elementId = element.id;
  if (elementId) {
    const forLabel = document.querySelector(`label[for="${elementId}"]`);
    if (forLabel) return forLabel;
  }
  const container = element.closest("fieldset, li, .form-group, .form-field");
  if (container) {
    const containerLabel = container.querySelector("label, legend");
    if (containerLabel) return containerLabel;
  }
  const nextSibling = element.nextElementSibling;
  return nextSibling && nextSibling.tagName.toLowerCase() === "span" && nextSibling.textContent?.trim() ? nextSibling : null;
}
function isFieldRequired(element, labelElement) {
  if (element.hasAttribute("required") || element.getAttribute("aria-required") === "true" || element.classList.contains("required")) return true;
  if (labelElement) {
    if (labelElement.matches(REQUIRED_MARKER_SELECTOR) || labelElement.querySelector(REQUIRED_MARKER_SELECTOR)) return true;
    const labelClone = labelElement.cloneNode(true);
    labelClone.querySelectorAll("input, select, textarea").forEach(nestedInput => nestedInput.remove());
    if (labelClone.textContent?.includes("*")) return true;
  }
  const container = element.closest("div, fieldset, li, .field, .form-group, [class*='field'], [class*='question']");
  if (!container) return false;
  const containerInputs = Array.from(container.querySelectorAll('input:not([type="hidden"]):not([type="button"]):not([type="submit"]), select, textarea'));
  const inputElement = element;
  const isSingleChoiceGroup = (inputElement.type === "radio" || inputElement.type === "checkbox") && !!inputElement.name && containerInputs.every(containerInput => containerInput.type === inputElement.type && containerInput.name === inputElement.name);
  return (!(containerInputs.length > 1) || !!isSingleChoiceGroup) && (container.hasAttribute("required") || container.getAttribute("aria-required") === "true" || container.classList.contains("required") || !!container.querySelector(REQUIRED_MARKER_SELECTOR));
}
function getSelectOptions(select) {
  return Array.from(select.options).map(option => option.textContent?.trim() || option.value).filter(optionText => optionText !== "");
}
function getLabelText(labelElement) {
  if (!labelElement) return "";
  const labelClone = labelElement.cloneNode(true);
  labelClone.querySelectorAll("abbr, [aria-hidden], [class*='required'], [class*='asterisk'], input, select, textarea").forEach(child => child.remove());
  return labelClone.textContent?.trim().replace(/[*:]+\s*$/, "").trim() || "";
}
function getChoiceLabel(input) {
  const label = document.querySelector(`label[for="${input.id}"]`);
  return label?.textContent?.trim() || input.closest("label")?.textContent?.trim() || input.value || "";
}
function getRuleValue(rule) {
  if (!("$input" in rule) || !rule.$input) return "";
  if (rule.type === FIELD_TYPE.SEARCH) return readInlineApplicantChoice(rule);
  if (rule.type === FIELD_TYPE.CHECKBOX) {
    const checkboxRule = rule;
    const checkboxes = checkboxRule.$checkboxs || [checkboxRule.$input];
    const checkedValues = checkboxes.map((checkbox, index) => checkbox.checked ? checkboxRule.options?.[index] || getChoiceLabel(checkbox) : null).filter(value => !!value);
    return checkedValues.length === 0 ? "" : checkedValues.length === 1 ? checkedValues[0] : checkedValues;
  }
  if (rule.type === FIELD_TYPE.RADIOGROUP) {
    const radioParent = rule.$radioParent;
    const checkedRadio = radioParent?.querySelector('input[type="radio"]:checked');
    return checkedRadio ? getChoiceLabel(checkedRadio) : "";
  }
  const input = rule.$input;
  return rule.type === FIELD_TYPE.SELECT && input instanceof HTMLSelectElement ? input.options[input.selectedIndex]?.textContent?.trim() || "" : (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) && input.value || "";
}
export function getSectionRecordSnapshot(rules) {
  const snapshot = {};
  for (const rule of rules) snapshot[rule.label] = getRuleValue(rule);
  return snapshot;
}
function getSectionRecordsSnapshot(sectionRules) {
  return sectionRules.map(sectionRule => getSectionRecordSnapshot(sectionRule.children || [])).filter(record => Object.keys(record).length > 0);
}
function getFieldDescription(sectionType, fieldLabel) {
  if (sectionType === FIELD_TYPE.EDUCATION) {
    if (fieldLabel === "City") return "return to the place where the school is located";
    if (fieldLabel === "Country/Territory") return "return the Country/Territory where the school is located";
  }
  if (sectionType === FIELD_TYPE.EMPLOYMENT) switch (fieldLabel) {
    case "Start":
    case "Start Date":
    case "Date Started":
    case "Dates Employed Month Start Date":
    case "Dates Employed Year Start Date":
      return "return the date in English month-year format, e.g. 'Aug 2018' or 'August 2018'";
    case "End":
    case "End Date":
    case "Date Ended":
    case "Dates Employed Month End Date":
    case "Dates Employed Year End Date":
      return "return the date in English month-year format, e.g. 'Dec 2019' or 'December 2019'. If currently employed, return 'Present'";
    case "Reason For Leaving":
      return "the reason why the applicant left this employer, e.g. 'Seeking new opportunities', 'Career growth', 'Relocation'";
    case "Starting Rate of Pay":
      return "the salary or hourly wage when the applicant started this position";
    case "Ending Rate of Pay":
      return "the salary or hourly wage when the applicant left this position";
    case "Explain Your Duties":
    case "Briefly Explain Your Duties":
      return "a brief summary of the applicant's main job responsibilities and duties at this position";
  }
}
function buildFieldRule(element) {
  if (isNonApplicationElement(element)) return null;
  const tagName = element.tagName.toLowerCase();
  const inputType = element.type?.toLowerCase() || "";
  if (inputType === "hidden" || inputType === "submit" || inputType === "button" || inputType === "file" || inputType === "image" || inputType === "reset" || !isVisible(element) || isElementDisabled(element) || inputType === "radio") return null;
  const labelElement = findLabelElement(element);
  const questionTitle = element.getAttribute("data-question-title")?.trim() || "";
  const label = getLabelText(labelElement) || questionTitle;
  if (!label) return null;
  const labelNode = labelElement || (() => {
    const span = document.createElement("span");
    span.textContent = label;
    return span;
  })();
  const isRequired = isFieldRequired(element, labelElement);
  if (inputType === "checkbox") return {
    type: FIELD_TYPE.CHECKBOX,
    label,
    required: isRequired,
    options: [],
    $checkboxs: [element],
    $input: element,
    $label: labelNode
  };
  if (tagName === "select") {
    const options = getSelectOptions(element);
    return {
      type: FIELD_TYPE.SELECT,
      label,
      required: isRequired,
      options,
      $input: element,
      $label: labelNode
    };
  }
  return {
    type: FIELD_TYPE.TEXT,
    label,
    required: isRequired,
    $input: element,
    $label: labelNode
  };
}
function groupRadiosByName(root) {
  const radioGroups = new Map();
  const radios = Array.from(root.querySelectorAll('input[type="radio"]')).filter(radio => !isNonApplicationElement(radio) && isVisible(radio) && !isElementDisabled(radio));
  for (const radio of radios) {
    const groupName = radio.name || radio.id;
    if (groupName) {
      if (!radioGroups.has(groupName)) radioGroups.set(groupName, []);
      radioGroups.get(groupName).push(radio);
    }
  }
  return radioGroups;
}
export function isReferencePage() {
  const container = document.querySelector("#landingStrip") || document.body;
  const currentStep = document.querySelector("#steps .step.current");
  const stepTitle = currentStep?.textContent?.trim().toLowerCase() || "";
  const stepFile = currentStep?.getAttribute("data-file")?.trim().toLowerCase() || "";
  const referenceTitles = Array.from(container.querySelectorAll("input[data-question-title], select[data-question-title], textarea[data-question-title]")).map(input => input.getAttribute("data-question-title")?.trim().toLowerCase() || "").filter(title => title.startsWith("reference "));
  const matchedReferenceCount = referenceTitles.filter(title => KNOWN_REFERENCE_TITLES.has(title)).length;
  const hasReferenceHeading = Array.from(container.querySelectorAll("h1, h2, h3, legend")).some(heading => /^reference\s+\d+\*?$/i.test(heading.textContent?.trim() || ""));
  const isReferenceStep = stepTitle.includes("reference") || stepFile.includes("reference");
  return isReferenceStep ? hasReferenceHeading || matchedReferenceCount >= 2 : hasReferenceHeading && matchedReferenceCount >= 2;
}
function isInsideHistoryForm(element) {
  return !!element.closest('form[id*="education"], form[class*="education"], form[id*="employ"], form[class*="employ"], form[id*="experience"], form[class*="experience"]');
}
function extractSectionFieldRules(form) {
  const rules = [];
  const inputs = Array.from(form.querySelectorAll("input:not([type='hidden']):not([type='submit']):not([type='button']):not([type='file']):not([type='radio']):not([type='checkbox']), select, textarea"));
  for (const input of inputs) {
    const inputRule = buildFieldRule(input);
    if (inputRule) rules.push(inputRule);
  }
  const checkboxes = Array.from(form.querySelectorAll('input[type="checkbox"]')).filter(checkbox => isVisible(checkbox) && checkbox.id !== "info_use_consent" && checkbox.name !== "info_use_consent");
  for (const checkbox of checkboxes) {
    const checkboxRule = buildFieldRule(checkbox);
    if (checkboxRule) rules.push(checkboxRule);
  }
  const radioGroups = groupRadiosByName(form);
  for (const [, radios] of radioGroups) {
    if (radios.length === 0) continue;
    const firstRadio = radios[0];
    const groupContainer = firstRadio.closest('fieldset, [role="group"], [class*="radio-group"], [class*="radios"]') || firstRadio.parentElement;
    const groupLabel = groupContainer && (groupContainer.querySelector("legend") || groupContainer.querySelector("label")) || findLabelElement(firstRadio);
    if (!groupLabel || !isVisible(groupLabel)) continue;
    const labelText = getLabelText(groupLabel);
    if (!labelText) continue;
    const optionLabels = radios.map(radio => getChoiceLabel(radio));
    rules.push({
      type: FIELD_TYPE.RADIOGROUP,
      label: labelText,
      required: radios.some(radio => isFieldRequired(radio, groupLabel)),
      options: optionLabels.filter(optionLabel => optionLabel),
      $radioParent: groupContainer || form,
      $input: firstRadio,
      $label: groupLabel
    });
  }
  return rules;
}
function buildSectionRule(sectionType, sectionLabel, children) {
  return {
    type: sectionType,
    label: sectionLabel,
    children,
    options: children.map(child => {
      const option: Record<string, any> = {
        type: child.type,
        label: child.label
      };
      if (child.type !== FIELD_TYPE.TEXT) option.options = child.options || [];
      const description = child.description || getFieldDescription(sectionType, child.label);
      if (description) option.description = description;
      return option;
    }),
    required: false
  };
}
export function getEducationRules() {
  const rules = [];
  const educationForm = document.querySelector("#education_form");
  if (!educationForm) return rules;
  const children = extractSectionFieldRules(educationForm);
  if (children.length > 0) rules.push(buildSectionRule(FIELD_TYPE.EDUCATION, "Education", children));
  return rules;
}
export function getExperienceRules() {
  const rules = [];
  const employerForm = document.querySelector("#employer_form");
  if (!employerForm) return rules;
  const children = extractSectionFieldRules(employerForm);
  if (children.length > 0) rules.push(buildSectionRule(FIELD_TYPE.EMPLOYMENT, "Employment", children));
  return rules;
}
export function getAddEmploymentButton() {
  return Array.from(document.querySelectorAll("button, a")).find(element => isVisible(element) && !isElementDisabled(element) && (element.getAttribute("onclick")?.includes("employment.edit") || element.id.includes("add_employ") || /add\s+(employer|employment)/i.test(element.textContent || ""))) || null;
}
export function getAddEducationButton() {
  return Array.from(document.querySelectorAll("button, a")).find(element => isVisible(element) && !isElementDisabled(element) && (element.getAttribute("onclick")?.includes("education.edit") || element.id.includes("add_education") || /add\s+education/i.test(element.textContent || ""))) || null;
}
export function getAvailableHistorySections() {
  const currentStep = document.querySelector("#steps .step.current");
  const stepText = `${currentStep?.textContent || ""} ${currentStep?.getAttribute("data-file") || ""}`.trim();
  const isEducationStep = /education|school|college|university/i.test(stepText);
  const isEmploymentStep = /employment|experience|employer|work history/i.test(stepText);
  const hasVisibleElement = selector => {
    const element = document.querySelector(selector);
    return !!(element && isVisible(element));
  };
  return {
    education: (!stepText || isEducationStep) && (hasVisibleElement("#education_form") || !!getAddEducationButton()),
    employment: (!stepText || isEmploymentStep) && (hasVisibleElement("#employer_form") || !!getAddEmploymentButton())
  };
}
export async function getEducationEditorRules() {
  return await getTargetOrTimeout(() => {
    const educationRules = getEducationRules();
    if (educationRules.length === 0) return null;
    const lastSection = educationRules[educationRules.length - 1];
    const children = lastSection.children;
    return children && children.length >= 2 ? children : null;
  }, () => false, 30);
}
export async function getEmploymentEditorRules() {
  return await getTargetOrTimeout(() => {
    const experienceRules = getExperienceRules();
    if (experienceRules.length === 0) return null;
    const lastSection = experienceRules[experienceRules.length - 1];
    const children = lastSection.children;
    return children && children.length >= 2 ? children : null;
  }, () => false, 30);
}
function disambiguateRuleLabels(rules) {
  for (const rule of rules) {
    const input = "$input" in rule ? rule.$input : null;
    if (!(input instanceof HTMLElement)) continue;
    const fieldKey = input?.id || input?.getAttribute("name");
    if (fieldKey === "source_type_id" || fieldKey === "source_id") {
      const questionText = getLabelText(findLabelElement(input)) || "How did you hear about this position?";
      const sourceHint = fieldKey === "source_type_id" ? "source category" : "specific job board, website, or referral source";
      rule.label = `${questionText} (${sourceHint})`;
    }
  }
  const labelCounts = new Map();
  for (const rule of rules) labelCounts.set(rule.label, (labelCounts.get(rule.label) || 0) + 1);
  for (const rule of rules) {
    if ((labelCounts.get(rule.label) || 0) <= 1) continue;
    const input = rule.$input;
    const questionTitle = input?.getAttribute("data-question-title")?.trim();
    if (questionTitle && questionTitle !== rule.label) rule.label = questionTitle;
  }
}
export async function extractRules() {
  const rules = [];
  const inlineAuthRules = getInlineAuthRules();
  if (inlineAuthRules !== null) return inlineAuthRules;
  if (isReferencePage()) return rules;
  const modalForm = Array.from(document.querySelectorAll(".modal-content form")).find(form => !isNonApplicationElement(form) && isVisible(form));
  const root = modalForm || document.querySelector("#landingStrip") || document.querySelector("form#apply") || Array.from(document.querySelectorAll("form")).find(form => !isNonApplicationElement(form)) || document.querySelector('[class*="application"], [class*="apply"], main') || document.body;
  const inputs = Array.from(root.querySelectorAll("input:not([type='hidden']):not([type='submit']):not([type='button']):not([type='file']):not([type='radio']):not([type='checkbox']), select, textarea")).filter(input => !isInsideHistoryForm(input) && input.id !== "resume_text" && !isHiddenSourceSelect(input));
  for (const input of inputs) {
    const inputRule = buildFieldRule(input);
    if (inputRule) rules.push(inputRule);
  }
  const checkboxes = Array.from(root.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')).filter(checkbox => !isNonApplicationElement(checkbox) && !isInsideHistoryForm(checkbox) && isVisible(checkbox) && checkbox.id !== "info_use_consent" && checkbox.name !== "info_use_consent");
  const checkboxGroups = new Map();
  for (const checkbox of checkboxes) {
    const groupContainer = checkbox.closest('fieldset, [role="group"], [class*="checkbox-group"], [class*="checkboxes"]') || checkbox.parentElement;
    if (!checkboxGroups.has(groupContainer)) checkboxGroups.set(groupContainer, []);
    checkboxGroups.get(groupContainer).push(checkbox);
  }
  for (const [checkboxContainer, groupCheckboxes] of checkboxGroups) {
    if (groupCheckboxes.length === 0) continue;
    const checkboxGroupLabel = checkboxContainer.querySelector("legend") || checkboxContainer.querySelector("label") || findLabelElement(groupCheckboxes[0]);
    if (!checkboxGroupLabel || !isVisible(checkboxGroupLabel)) continue;
    const checkboxLabelText = getLabelText(checkboxGroupLabel);
    if (!checkboxLabelText) continue;
    const checkboxOptionLabels = groupCheckboxes.map(checkbox => getChoiceLabel(checkbox));
    rules.push({
      type: FIELD_TYPE.CHECKBOX,
      label: checkboxLabelText,
      required: groupCheckboxes.some(checkbox => isFieldRequired(checkbox, checkboxGroupLabel)),
      options: checkboxOptionLabels.filter(optionLabel => optionLabel),
      $checkboxs: groupCheckboxes,
      $input: groupCheckboxes[0],
      $label: checkboxGroupLabel
    });
  }
  const radioGroups = groupRadiosByName(root);
  for (const [, radios] of radioGroups) {
    if (radios.length === 0) continue;
    const firstRadio = radios[0];
    if (isInsideHistoryForm(firstRadio)) continue;
    const radioContainer = firstRadio.closest('fieldset, [role="group"], [class*="radio-group"], [class*="radios"]') || firstRadio.parentElement;
    const radioGroupLabel = radioContainer && (radioContainer.querySelector("legend") || radioContainer.querySelector("label")) || findLabelElement(firstRadio);
    if (!radioGroupLabel || !isVisible(radioGroupLabel)) continue;
    const radioLabelText = getLabelText(radioGroupLabel);
    if (!radioLabelText) continue;
    const radioOptionLabels = radios.map(radio => getChoiceLabel(radio));
    rules.push({
      type: FIELD_TYPE.RADIOGROUP,
      label: radioLabelText,
      required: radios.some(radio => isFieldRequired(radio, radioGroupLabel)),
      options: radioOptionLabels.filter(optionLabel => optionLabel),
      $radioParent: radioContainer || root,
      $input: firstRadio,
      $label: radioGroupLabel
    });
  }
  rules.push(...getEducationRules());
  rules.push(...getExperienceRules());
  disambiguateRuleLabels(rules);
  return rules;
}
export async function getFormSnapshot() {
  const snapshot: Record<string, any> = {};
  const inlineAuthRules = getInlineAuthRules();
  const rules = inlineAuthRules ?? (await extractRules());
  for (const rule of rules) if (rule.type !== FIELD_TYPE.EDUCATION && rule.type !== FIELD_TYPE.EMPLOYMENT) snapshot[rule.label] = getRuleValue(rule);
  if (inlineAuthRules !== null) return snapshot;
  const educationRules = getEducationRules();
  if (educationRules.length > 0) snapshot.education = getSectionRecordsSnapshot(educationRules);
  const experienceRules = getExperienceRules();
  if (experienceRules.length > 0) snapshot.employment = getSectionRecordsSnapshot(experienceRules);
  return snapshot;
}

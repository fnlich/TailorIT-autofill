import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNodeSafe, getOrderedNodesSafe } from "../../core/xpath";
import { JOBDIVA_PHONE_COUNTRY_CODE_LABEL, JOBDIVA_PHONE_TYPE_LABEL } from "./answer";
import { getJobdivaSignInInputs } from "./signin-credentials";
import { isJobdivaPasswordInput } from "./signup-password";
import { isJobdivaFieldWrapper } from "./surface";
import { EDUCATION_CONTAINER_XPATH } from "../../constants/sites/jobdiva";
const hasClassXPath = className => `contains(concat(" ", normalize-space(@class), " "), " ${className} ")`;
const FORM_LAYOUT_XPATH = `.//div[${hasClassXPath("jd-form-layout")}]`;
const CHECKBOX_LABEL_XPATH = `.//label[${hasClassXPath("jd-checkbox")}]`;
const FIELD_LABEL_XPATH = `.//label[${hasClassXPath("jd-label")}]`;
const FORM_SELECT_XPATH = `.//div[${hasClassXPath("jd-form-select")}]`;
const FORM_PHONE_XPATH = `.//div[${hasClassXPath("jd-form-phone")}]`;
const TEXT_INPUT_XPATH = `.//input[${hasClassXPath("jd-form")} and not(@type="checkbox") and not(@type="radio") and not(@type="hidden") and not(@type="submit") and not(@type="button") and not(@type="reset") and not(@type="file")]`;
const TEXTAREA_XPATH = `.//textarea[${hasClassXPath("jd-form")}]`;
const DROPDOWN_ITEM_XPATH = `.//div[${hasClassXPath("dropdown-menu")}]//*[${hasClassXPath("dropdown-item")}]`;
function cleanText(text) {
  return text.replace(/[*\u2731]/g, "").replace(/\s+/g, " ").trim();
}
function isVisible(element) {
  return element.getClientRects().length > 0 && window.getComputedStyle(element).display !== "none" && window.getComputedStyle(element).visibility !== "hidden";
}
export function isUnsupportedJobdivaReferenceLabel(label) {
  const normalizedLabel = cleanText(label).toLowerCase();
  return !(!normalizedLabel || normalizedLabel.includes("preference")) && /\breferences?\b/.test(normalizedLabel);
}
function getSectionTitle(section) {
  if (!section) return "";
  const titleNode = section.querySelector(".jd-reg-title h2, .jd-reg-title");
  return cleanText(titleNode?.textContent || "");
}
export function isInsideUnsupportedJobdivaReferenceSection(element) {
  if (element.closest(".jd-reg-card.id-reg-reference")) return true;
  const containers = [element.closest(".row"), element.closest(".modal-content"), element.closest(".job-app-main"), element.closest("form")];
  return containers.some(container => isUnsupportedJobdivaReferenceLabel(getSectionTitle(container)));
}
function getVisibleLabelText(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      return !parent || parent.closest("a, button, script, style, svg") ? NodeFilter.FILTER_REJECT : (node.textContent || "").trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    }
  });
  const texts = [];
  let currentNode = walker.nextNode();
  while (currentNode) {
    const text = (currentNode.textContent || "").trim();
    if (text) texts.push(text);
    currentNode = walker.nextNode();
  }
  return cleanText(texts.join(" "));
}
function getOwnText(element) {
  const ownText = Array.from(element.childNodes).filter(node => node.nodeType === Node.TEXT_NODE).map(node => node.textContent || "").join(" ");
  return cleanText(ownText);
}
function getRadioLabel(radio) {
  const forLabelText = radio.id ? cleanText(document.querySelector(`label[for="${radio.id}"]`)?.textContent || "") : "";
  const wrappingLabelText = cleanText(radio.closest("label")?.textContent || "");
  const siblingText = cleanText(radio.nextElementSibling?.textContent || "");
  const radioButtonText = cleanText(radio.closest(".radio-button")?.textContent || "");
  return forLabelText || wrappingLabelText || siblingText || radioButtonText || cleanText(radio.value);
}
export function findLabel(element) {
  const formLayout = getFirstOrderedNodeSafe(`ancestor::div[${hasClassXPath("jd-form-layout")}][1]`, element);
  if (formLayout) {
    const layoutLabel = getFirstOrderedNodeSafe(FIELD_LABEL_XPATH, formLayout);
    if (layoutLabel) return layoutLabel;
  }
  const checkboxLabel = getFirstOrderedNodeSafe(`ancestor::label[${hasClassXPath("jd-checkbox")}][1]`, element);
  if (checkboxLabel) {
    const innerLabel = getFirstOrderedNodeSafe("./label", checkboxLabel);
    return innerLabel || checkboxLabel;
  }
  return null;
}
function isFieldRequired(container, label) {
  if (label && /\*/.test(label.textContent || "")) return true;
  const requiredInput = getFirstOrderedNodeSafe(".//input[@required or @aria-required='true'] | .//textarea[@required or @aria-required='true'] | .//select[@required or @aria-required='true']", container);
  return !!requiredInput;
}
function getSelectOptions(select) {
  if (select instanceof HTMLSelectElement) {
    const nativeOptions = Array.from(select.options).filter(option => option.value !== "" && !option.disabled && !(option.parentElement instanceof HTMLOptGroupElement && option.parentElement.disabled)).map(option => (option.textContent || "").trim()).filter(Boolean);
    return Array.from(new Set(nativeOptions));
  }
  const itemNodes = getOrderedNodesSafe(DROPDOWN_ITEM_XPATH, select);
  const options = [];
  const seen = new Set();
  for (const item of itemNodes) {
    const text = (item.textContent || "").trim();
    if (text) if (!seen.has(text)) {
      seen.add(text);
      options.push(text);
    }
  }
  return options;
}
function summarizeChildRules(rules) {
  return rules.map(rule => ({
    label: rule.label,
    type: rule.type,
    options: rule.options || []
  }));
}
export function buildJobdivaPhoneSnapshotEntries(phone) {
  const entries = {
    [JOBDIVA_PHONE_COUNTRY_CODE_LABEL]: String(phone.country || "").trim(),
    [cleanText(phone.label) || "Phone"]: String(phone.text || "").trim()
  };
  if (phone.type !== undefined) entries[JOBDIVA_PHONE_TYPE_LABEL] = String(phone.type || "").trim();
  return entries;
}
function getSelectedText(select) {
  if (select instanceof HTMLSelectElement) return select.value === "" ? "" : (select.selectedOptions[0]?.textContent || "").trim();
  const selectedItem = getFirstOrderedNodeSafe(`.//*[${hasClassXPath("dropdown-item")} and contains(concat(" ", normalize-space(@class), " "), " selected ")]`, select);
  if (selectedItem) return cleanText(selectedItem.textContent || "");
  const truncatedText = getFirstOrderedNodeSafe(`.//span[${hasClassXPath("text-truncate")}]`, select);
  if (truncatedText) return cleanText(truncatedText.textContent || "");
  const toggleButton = getFirstOrderedNodeSafe('.//button[@data-bs-toggle="dropdown"]', select);
  return cleanText(toggleButton?.textContent || "");
}
export function buildJobdivaSelectSnapshotEntries(label, values) {
  const cleanLabel = cleanText(label);
  if (!cleanLabel) return [];
  const cleanValues = values.map(value => cleanText(String(value ?? "")));
  if (["From", "To"].includes(cleanLabel) && cleanValues.length >= 2) return [[`${cleanLabel} Month`, cleanValues[0]], [`${cleanLabel} Year`, cleanValues[1]]].filter(([, value]) => !!value);
  const firstValue = cleanValues.find(Boolean);
  return firstValue ? [[cleanLabel, firstValue]] : [];
}
function buildSelectRule(container, select, label, labelText) {
  return {
    label: cleanText(labelText),
    type: FIELD_TYPE.SELECT,
    required: isFieldRequired(container, label),
    options: getSelectOptions(select),
    $input: select,
    $label: label
  };
}
function buildPhoneSectionRule(container, label) {
  const phoneWrapper = getFirstOrderedNodeSafe(FORM_PHONE_XPATH, container);
  if (!phoneWrapper) return null;
  const typeSelect = getFirstOrderedNodeSafe(`.//div[${hasClassXPath("jd-form-select")}][1]`, container);
  const countrySelect = getFirstOrderedNodeSafe(`.//div[${hasClassXPath("dropright")}][1]`, phoneWrapper);
  const telInput = getFirstOrderedNodeSafe('.//input[@type="tel"]', phoneWrapper);
  if (!countrySelect || !telInput) return null;
  const required = isFieldRequired(container, label);
  const children = [];
  if (typeSelect) children.push({
    label: "type",
    type: FIELD_TYPE.SELECT,
    required,
    options: getSelectOptions(typeSelect),
    $input: typeSelect,
    $label: label
  });
  children.push({
    label: "country",
    type: FIELD_TYPE.SELECT,
    required,
    options: getSelectOptions(countrySelect),
    $input: countrySelect,
    $label: label
  }, {
    label: "text",
    type: FIELD_TYPE.TEXT,
    required,
    $input: telInput,
    $label: label
  });
  return {
    label: cleanText(label.textContent || ""),
    type: FIELD_TYPE.SECTION,
    required,
    children,
    options: summarizeChildRules(children),
    $input: phoneWrapper
  };
}
export async function getRule(element) {
  if (!element) return null;
  const formLayout = element.classList.contains("jd-form-layout") ? element : getFirstOrderedNodeSafe(`ancestor::div[${hasClassXPath("jd-form-layout")}][1]`, element) || element;
  if (isInsideUnsupportedJobdivaReferenceSection(formLayout)) return null;
  const layoutLabel = getFirstOrderedNodeSafe(FIELD_LABEL_XPATH, formLayout);
  const checkboxLabel = element.tagName === "LABEL" && element.classList.contains("jd-checkbox") ? element : null;
  const checkboxInnerLabel = checkboxLabel ? getFirstOrderedNodeSafe("./label", checkboxLabel) || checkboxLabel : null;
  const labelElement = checkboxInnerLabel || layoutLabel;
  if (!labelElement) return null;
  const labelText = checkboxLabel ? getVisibleLabelText(labelElement) || cleanText(checkboxLabel.textContent || "") : cleanText(labelElement.textContent || "");
  if (isUnsupportedJobdivaReferenceLabel(labelText)) return null;
  const phoneRule = layoutLabel ? buildPhoneSectionRule(formLayout, layoutLabel) : null;
  if (phoneRule) return phoneRule;
  let fieldType = null;
  let input = null;
  if (checkboxLabel) fieldType = (input = getFirstOrderedNodeSafe('.//input[@type="checkbox"]', checkboxLabel)) ? FIELD_TYPE.CHECKBOX : null;else {
    const radioInput = getFirstOrderedNodeSafe('.//input[@type="radio"]', formLayout);
    const textInput = getFirstOrderedNodeSafe(TEXT_INPUT_XPATH, formLayout);
    const textarea = getFirstOrderedNodeSafe(TEXTAREA_XPATH, formLayout);
    const select = getFirstOrderedNodeSafe(`.//select | ${FORM_SELECT_XPATH}`, formLayout);
    if (radioInput) {
      fieldType = FIELD_TYPE.RADIOGROUP;
      input = radioInput;
    } else if (textInput) {
      fieldType = FIELD_TYPE.TEXT;
      input = textInput;
    } else if (textarea) {
      fieldType = FIELD_TYPE.TEXT;
      input = textarea;
    } else if (select) {
      fieldType = FIELD_TYPE.SELECT;
      input = select;
    }
  }
  if (!fieldType || !input) return null;
  const required = isFieldRequired(checkboxLabel || formLayout, labelElement);
  let options = [];
  if (fieldType === FIELD_TYPE.SELECT) options = getSelectOptions(input);
  if (fieldType === FIELD_TYPE.RADIOGROUP) {
    const radioParent = formLayout || input.closest("form");
    const allRadios = Array.from((radioParent || document).querySelectorAll('input[type="radio"]'));
    const firstRadio = input;
    const groupRadios = firstRadio.name ? allRadios.filter(radio => radio.name === firstRadio.name) : allRadios;
    const radioOptions = groupRadios.map(radio => {
      const forLabelText = radio.id ? (document.querySelector(`label[for="${radio.id}"]`)?.textContent || "").trim() : "";
      const wrappingLabelText = radio.closest("label")?.textContent?.trim() || "";
      return cleanText(forLabelText || wrappingLabelText || radio.value);
    }).filter(Boolean);
    return {
      label: labelText,
      type: fieldType,
      required,
      options: Array.from(new Set(radioOptions)),
      $input: firstRadio,
      $radioParent: radioParent || formLayout,
      $label: labelElement
    };
  }
  return fieldType === FIELD_TYPE.CHECKBOX ? {
    label: labelText,
    type: fieldType,
    required,
    options: checkboxLabel?.querySelectorAll('input[type="checkbox"]').length === 1 ? ["Yes", "No"] : [labelText],
    $checkboxs: [input],
    $input: input,
    $label: labelElement
  } : {
    label: labelText,
    type: fieldType,
    required,
    options,
    $input: input,
    $label: labelElement
  };
}
function isInsideEduExpSection(element) {
  return !!getFirstOrderedNodeSafe(`ancestor-or-self::*[${hasClassXPath("education")} or ${hasClassXPath("id-reg-education")} or ${hasClassXPath("id-reg-workexperience")} or contains(translate(@id, "EDUCATIONMPLYRCWORK", "educationmplyrcwork"), "education") or contains(translate(@id, "EDUCATIONMPLYRCWORK", "educationmplyrcwork"), "workexperience")][1]`, element);
}
async function extractSectionRules(section) {
  const rules = [];
  const layouts = getOrderedNodesSafe(`.//div[${hasClassXPath("jd-form-layout")}]`, section);
  const seenKeys = new Set();
  for (const layout of layouts) {
    if (!isJobdivaFieldWrapper(layout)) continue;
    const label = getFirstOrderedNodeSafe(FIELD_LABEL_XPATH, layout);
    const selects = getOrderedNodesSafe(FORM_SELECT_XPATH, layout);
    if (label && selects.length >= 2 && ["From", "To"].includes(cleanText(label.textContent || ""))) {
      const labelText = cleanText(label.textContent || "");
      rules.push(buildSelectRule(layout, selects[0], label, `${labelText} Month`), buildSelectRule(layout, selects[1], label, `${labelText} Year`));
      continue;
    }
    const rule = await getRule(layout);
    if (!rule) continue;
    const key = `${rule.label}:${rule.type}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      rules.push(rule);
    }
  }
  return rules;
}
function buildSectionOptions(rules) {
  return summarizeChildRules(rules);
}
function getRadioGroupLabel(group) {
  const ownText = getOwnText(group);
  if (ownText) return ownText;
  const labelNode = group.querySelector(".jd-label, label, legend, h1, h2, h3, h4, h5, h6");
  if (labelNode) return cleanText(labelNode.textContent || "");
  const firstRadio = group.querySelector('input[type="radio"]');
  return cleanText(firstRadio?.name || "");
}
function extractStandaloneRadioRules(root, seenKeys, options: Record<string, any> = {}) {
  const rules = [];
  const groups = Array.from(root.querySelectorAll(".radio-buttons-div"));
  for (const group of groups) {
    if (!isJobdivaFieldWrapper(group) || group.closest(".jd-form-layout") || options.skipEduExp && isInsideEduExpSection(group) || isInsideUnsupportedJobdivaReferenceSection(group)) continue;
    const radios = Array.from(group.querySelectorAll('input[type="radio"]')).filter(isVisible);
    if (radios.length === 0) continue;
    const label = getRadioGroupLabel(group);
    if (!label || isUnsupportedJobdivaReferenceLabel(label)) continue;
    const key = `${label}:${FIELD_TYPE.RADIOGROUP}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    const radioOptions = radios.map(getRadioLabel).filter(Boolean);
    rules.push({
      label,
      type: FIELD_TYPE.RADIOGROUP,
      required: /\*/.test(getOwnText(group)) || radios.some(radio => radio.required || radio.getAttribute("aria-required") === "true"),
      options: Array.from(new Set(radioOptions)),
      $input: radios[0],
      $radioParent: group,
      $radios: radios
    });
  }
  return rules;
}
function getExpandedCards(root, selector) {
  return Array.from(root.querySelectorAll(selector)).filter(card => !!card.querySelector(".jd-form-layout"));
}
export async function getEducationRules() {
  return getEducationRulesForRoot(document);
}
export async function getEducationRulesForRoot(root = document) {
  const rules = [];
  const educationSections = getEducationSections(root);
  for (const section of educationSections) {
    const children = await extractSectionRules(section);
    if (children.length !== 0) rules.push({
      type: FIELD_TYPE.EDUCATION,
      label: "Education",
      required: true,
      children,
      options: buildSectionOptions(children)
    });
  }
  return rules;
}
export async function getExperienceRules() {
  return getExperienceRulesForRoot(document);
}
export async function getExperienceRulesForRoot(root = document) {
  const rules = [];
  const experienceSections = getExperienceSections(root);
  for (const section of experienceSections) {
    const children = await extractSectionRules(section);
    if (children.length !== 0) rules.push({
      type: FIELD_TYPE.EMPLOYMENT,
      label: "Experience",
      required: true,
      children,
      options: buildSectionOptions(children)
    });
  }
  return rules;
}
export async function extractRules(root = document, mode = "regular") {
  const rules = [];
  const seenKeys = new Set();
  const layouts = getOrderedNodesSafe(FORM_LAYOUT_XPATH, root);
  for (const layout of layouts) {
    if (!isJobdivaFieldWrapper(layout) || isInsideEduExpSection(layout)) continue;
    const layoutRule = await getRule(layout);
    if (!layoutRule) continue;
    const layoutKey = `${layoutRule.label}:${layoutRule.type}`;
    if (!seenKeys.has(layoutKey)) {
      seenKeys.add(layoutKey);
      rules.push(layoutRule);
    }
  }
  const checkboxLabels = getOrderedNodesSafe(CHECKBOX_LABEL_XPATH, root);
  for (const checkboxLabel of checkboxLabels) {
    if (!isJobdivaFieldWrapper(checkboxLabel) || isInsideEduExpSection(checkboxLabel)) continue;
    const checkboxRule = await getRule(checkboxLabel);
    if (!checkboxRule) continue;
    const checkboxKey = `${checkboxRule.label}:${checkboxRule.type}`;
    if (!seenKeys.has(checkboxKey)) {
      seenKeys.add(checkboxKey);
      rules.push(checkboxRule);
    }
  }
  rules.push(...extractStandaloneRadioRules(root, seenKeys));
  if (mode === "regular") {
    const educationRules = await getEducationRulesForRoot(root);
    if (educationRules.length > 0) rules.push(educationRules[0]);
    const experienceRules = await getExperienceRulesForRoot(root);
    if (experienceRules.length > 0) rules.push(experienceRules[0]);
  }
  return rules;
}
export function excludeJobdivaSignInRules(rules, root = document) {
  const signInInputs = getJobdivaSignInInputs(root);
  return rules.flatMap(rule => {
    if (signInInputs.has(rule.$input) || isJobdivaPasswordInput(rule.$input)) return [];
    if (rule.type !== FIELD_TYPE.SECTION || !Array.isArray(rule.children)) return [rule];
    const filteredChildren = excludeJobdivaSignInRules(rule.children, root);
    return filteredChildren.length > 0 ? [{
      ...rule,
      children: filteredChildren
    }] : [];
  });
}
function getEducationSections(root = document) {
  const educationCards = getExpandedCards(root, ".jd-reg-card.id-reg-education");
  if (educationCards.length > 0) return educationCards;
  const educationContainer = getFirstOrderedNodeSafe(EDUCATION_CONTAINER_XPATH, root);
  return educationContainer ? [educationContainer] : [];
}
function getExperienceSections(root = document) {
  return getExpandedCards(root, ".jd-reg-card.id-reg-workexperience");
}
function buildFormValues(root = document, options: Record<string, any> = {}) {
  const values = {};
  const skipEduExp = options.skipEduExp === true;
  const layouts = getOrderedNodesSafe(FORM_LAYOUT_XPATH, root);
  for (const layout of layouts) {
    if (!isJobdivaFieldWrapper(layout) || skipEduExp && isInsideEduExpSection(layout) || isInsideUnsupportedJobdivaReferenceSection(layout)) continue;
    const labelNode = getFirstOrderedNodeSafe(FIELD_LABEL_XPATH, layout);
    if (!labelNode) continue;
    const label = cleanText(labelNode.textContent || "");
    if (!label) continue;
    const phoneRule = buildPhoneSectionRule(layout, labelNode);
    if (phoneRule) {
      const typeRule = phoneRule.children.find(child => child.label === "type");
      const countryRule = phoneRule.children.find(child => child.label === "country");
      const textRule = phoneRule.children.find(child => child.label === "text");
      const phoneType = typeRule ? getSelectedText(typeRule.$input) : "";
      const phoneCountry = countryRule ? getSelectedText(countryRule.$input) : "";
      const phoneText = textRule?.$input.value || "";
      Object.assign(values, buildJobdivaPhoneSnapshotEntries({
        label,
        type: typeRule ? phoneType : undefined,
        country: phoneCountry,
        text: phoneText
      }));
      continue;
    }
    const textInput = getFirstOrderedNodeSafe(TEXT_INPUT_XPATH, layout) as HTMLInputElement;
    if (textInput) {
      if (options.excludedInputs?.has(textInput) || isJobdivaPasswordInput(textInput)) continue;
      values[label] = textInput.type === "password" ? "" : textInput.value || "";
      continue;
    }
    const textarea = getFirstOrderedNodeSafe(TEXTAREA_XPATH, layout) as HTMLTextAreaElement;
    if (textarea) {
      values[label] = textarea.value || "";
      continue;
    }
    const selects = getOrderedNodesSafe(`.//select | ${FORM_SELECT_XPATH}`, layout);
    if (selects.length > 0) {
      const selectedValues = selects.map(select => getSelectedText(select));
      for (const [key, value] of buildJobdivaSelectSnapshotEntries(label, selectedValues)) values[key] = value;
    }
  }
  const checkboxLabels = getOrderedNodesSafe(CHECKBOX_LABEL_XPATH, root);
  for (const checkboxLabel of checkboxLabels) {
    if (!isJobdivaFieldWrapper(checkboxLabel) || skipEduExp && isInsideEduExpSection(checkboxLabel) || isInsideUnsupportedJobdivaReferenceSection(checkboxLabel)) continue;
    const checkbox = getFirstOrderedNodeSafe('.//input[@type="checkbox"]', checkboxLabel) as HTMLInputElement;
    if (!checkbox) continue;
    const innerLabel = getFirstOrderedNodeSafe("./label", checkboxLabel);
    const checkboxText = getVisibleLabelText(innerLabel || checkboxLabel) || cleanText(checkboxLabel.textContent || "");
    if (checkboxText) values[checkboxText] = checkbox.checked ? "Yes" : "No";
  }
  const seenRadioKeys = new Set();
  for (const radioRule of extractStandaloneRadioRules(root, seenRadioKeys, {
    skipEduExp
  })) {
    const radios = radioRule.$radios || [];
    const checkedRadio = radios.find(radio => radio.checked);
    values[radioRule.label] = checkedRadio ? getRadioLabel(checkedRadio) : "";
  }
  return values;
}
export function getFormSnapshot(root = document) {
  const signInInputs = getJobdivaSignInInputs(root);
  const snapshot: Record<string, any> = buildFormValues(root, {
    skipEduExp: true,
    excludedInputs: signInInputs
  });
  const educationSections = getEducationSections(root);
  if (educationSections.length > 0) {
    const educationSnapshots = educationSections.map(section => buildFormValues(section, {
      excludedInputs: signInInputs
    }));
    snapshot.education = educationSnapshots.filter(entry => Object.keys(entry).length > 0);
  }
  const experienceSections = getExperienceSections(root);
  if (experienceSections.length > 0) {
    const employmentSnapshots = experienceSections.map(section => buildFormValues(section, {
      excludedInputs: signInInputs
    }));
    snapshot.employment = employmentSnapshots.filter(entry => Object.keys(entry).length > 0);
  }
  return snapshot;
}

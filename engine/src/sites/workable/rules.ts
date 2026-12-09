import { getWorkablePhoneCountryContainer, getWorkablePhoneCountryOptions, WORKABLE_PHONE_WITH_COUNTRY_CODE_DESCRIPTION, WORKABLE_PHONE_COUNTRY_CODE_LABEL, formatWorkablePhoneCountryOption, readWorkableSelectedPhoneCountry } from "./phone-country-code";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNode } from "../../core/xpath";
import { delay } from "../../utils/delay";
export async function getRules() {
  const fieldElements = Array.from(document.querySelectorAll("section[data-ui='section']>[data-ui='section-fields']")).flatMap(sectionFields => Array.from(sectionFields?.children).filter(child => child instanceof HTMLElement));
  const rules = [];
  for (const fieldElement of fieldElements) {
    if (fieldElement.dataset.ui === "education") {
      const educationRules = await extractEducationRules(fieldElement);
      if (educationRules) rules.push(...educationRules);
      continue;
    }
    if (fieldElement.dataset.ui === "experience") {
      const experienceRules = await extractExperienceRules(fieldElement);
      if (experienceRules) rules.push(...experienceRules);
      continue;
    }
    const rule = await extractFieldRule(fieldElement);
    if (rule) rules.push(...expandWorkablePhoneRule(rule));
  }
  return rules;
}
export async function getEduRules() {
  const fieldElements = Array.from(document.querySelectorAll("section[data-ui='section']>[data-ui='section-fields']")).flatMap(sectionFields => Array.from(sectionFields?.children).filter(child => child instanceof HTMLElement));
  const rules = [];
  for (const fieldElement of fieldElements) if (fieldElement.dataset.ui === "education") {
    const educationRules = await extractEducationRules(fieldElement);
    if (educationRules) rules.push(...educationRules);
  }
  return rules;
}
export async function getExpRules() {
  const fieldElements = Array.from(document.querySelectorAll("section[data-ui='section']>[data-ui='section-fields']")).flatMap(sectionFields => Array.from(sectionFields?.children).filter(child => child instanceof HTMLElement));
  const rules = [];
  for (const fieldElement of fieldElements) if (fieldElement.dataset.ui === "experience") {
    const experienceRules = await extractExperienceRules(fieldElement);
    if (experienceRules) rules.push(...experienceRules);
  }
  return rules;
}
async function extractEducationRules(section) {
  if (section.dataset.ui !== "education") return null;
  const editors = Array.from(section.querySelectorAll("ul>li [data-ui='editor']")).filter(editor => editor instanceof HTMLElement);
  if (!editors?.length) return null;
  const rules = [];
  for (const editor of editors) {
    const fieldElements = Array.from(editor.children).filter(child => child instanceof HTMLElement);
    const children = [];
    for (const fieldElement of fieldElements) {
      const rule = await extractFieldRule(fieldElement);
      if (rule) children.push(rule);
    }
    if (children.length) rules.push({
      type: FIELD_TYPE.EDUCATION,
      label: "education",
      children,
      options: [...children.map(childRule => ({
        type: childRule.type,
        label: childRule.label,
        options: childRule.options || []
      }))],
      $input: editor,
      $label: editor,
      required: false
    });
  }
  return rules;
}
async function extractExperienceRules(section) {
  if (section.dataset.ui !== "experience") return null;
  const editors = Array.from(section.querySelectorAll("ul>li [data-ui='editor']")).filter(editor => editor instanceof HTMLElement);
  if (!editors?.length) return null;
  const rules = [];
  for (const editor of editors) {
    const fieldElements = Array.from(editor.children).filter(child => child instanceof HTMLElement);
    const children = [];
    for (const fieldElement of fieldElements) {
      const rule = await extractFieldRule(fieldElement);
      if (rule) children.push(rule);
    }
    const currentRoleRule = extractCurrentRoleCheckbox(editor);
    if (currentRoleRule) children.push(currentRoleRule);
    if (children.length) rules.push({
      type: FIELD_TYPE.EMPLOYMENT,
      label: "experience",
      children,
      options: [...children.map(childRule => ({
        type: childRule.type,
        label: childRule.label,
        options: childRule.options || []
      }))],
      $input: editor,
      $label: editor,
      required: false
    });
  }
  return rules;
}
async function extractFieldRule(fieldElement) {
  return fieldElement instanceof HTMLElement && (fieldElement.style.position !== "absolute" || fieldElement.style.width !== "1px" || fieldElement.style.overflow !== "hidden") ? extractCheckbox(fieldElement) || extractSingleCheckbox(fieldElement) || (await extractSelectRule(fieldElement)) || extractInputRule(fieldElement) : null;
}
function cleanLabelText(text) {
  return (text || "").replace(/\s+/g, " ").replace(/^\*\s*/, "").trim();
}
function getAriaLabelledByText(element) {
  const labelledBy = element?.getAttribute?.("aria-labelledby");
  return labelledBy ? labelledBy.split(/\s+/).map(labelId => document.getElementById(labelId)?.textContent || "").join(" ").replace(/\s+/g, " ").trim() : "";
}
function getCheckboxAriaLabel(input) {
  const ownLabel = getAriaLabelledByText(input);
  if (ownLabel) return ownLabel;
  const checkboxWrapper = typeof input.closest === "function" ? input.closest("[role='checkbox'], [role='radio']") : null;
  return getAriaLabelledByText(checkboxWrapper);
}
export function extractSingleCheckbox(container) {
  const checkboxes = Array.from(container.querySelectorAll("input[type='checkbox']"));
  if (checkboxes.length !== 1) return null;
  const checkbox = checkboxes[0];
  if (checkbox.closest("fieldset, [role='group'], [role='radiogroup'], [data-ui='experience']")) return null;
  const labelElement = checkbox.closest("label") || container.querySelector("label") || container;
  const labelText = [checkbox.getAttribute("aria-label"), getCheckboxAriaLabel(checkbox), checkbox.labels?.[0]?.textContent ?? "", labelElement.textContent, container.textContent].map(cleanLabelText).find(Boolean);
  return labelText ? {
    type: FIELD_TYPE.CHECKBOX,
    label: labelText,
    required: checkbox.required || checkbox.getAttribute("aria-required") === "true" || /^\s*\*/.test(labelElement.textContent || container.textContent || ""),
    $checkboxs: checkboxes,
    $input: checkbox,
    options: [labelText],
    $label: labelElement
  } : null;
}
function extractCurrentRoleCheckbox(editor) {
  const currentCheckbox = getFirstOrderedNode(".//div[@role='checkbox' and @aria-labelledby='checkbox_label_current']", editor) as HTMLElement;
  if (currentCheckbox) {
    const labelSpan = getFirstOrderedNode("following-sibling::span", currentCheckbox);
    if (!labelSpan) return null;
    const checkboxes = Array.from(currentCheckbox.querySelectorAll("input[type='checkbox']"));
    return {
      type: FIELD_TYPE.CHECKBOX,
      label: labelSpan.textContent?.trim(),
      required: true,
      $checkboxs: checkboxes,
      $input: checkboxes[0],
      options: [labelSpan.textContent?.trim() || ""],
      $label: labelSpan
    };
  }
}
function isDescendantOf(node, ancestor) {
  let parent = node.parentElement;
  while (parent) {
    if (parent === ancestor) return true;
    parent = parent.parentElement;
  }
  return false;
}
function findElementById(root, id) {
  return Array.from(root.querySelectorAll("[id]")).find(element => element.id === id) || null;
}
function getGroupLabelText(group, container) {
  return (group.getAttribute("aria-labelledby") || "").split(/\s+/).map(labelId => findElementById(container, labelId)).filter(labelElement => !!labelElement && !isDescendantOf(labelElement, group)).map(labelNode => labelNode.innerText || labelNode.textContent || "").join(" ");
}
function getRadioOptionLabel(optionElement) {
  const labelSpan = optionElement.querySelector("[data-radioLabel], span[id]");
  return (labelSpan?.innerText || labelSpan?.textContent || optionElement.innerText || optionElement.textContent || "").replace(/\s+/g, " ").trim();
}
function getCheckboxOptionLabel(input) {
  const labelSpan = input.closest("label")?.querySelector("span[id]");
  return (labelSpan?.innerText || labelSpan?.textContent || "").replace(/\s+/g, " ").trim();
}
export function extractCheckbox(container) {
  const group = container.querySelector("fieldset[role='radiogroup'], div[role='radiogroup'], [role='group']");
  if (!group) return null;
  const label = (getGroupLabelText(group, container) || Array.from(container.querySelectorAll("span[id]")).find(span => !isDescendantOf(span, group))?.textContent || "").replace(/\s+/g, " ").replace(/^\*\s*/, "").trim();
  if (!label) return null;
  const optionLabels = [];
  const inputs = [];
  const optionElements = Array.from(group.querySelectorAll("[role='radio'], [role='checkbox'], [data-ui='option']"));
  for (const optionElement of optionElements) {
    const optionInput = optionElement.querySelector("input[type='radio'], input[type='checkbox']");
    const optionLabel = optionElement.getAttribute("role") === "checkbox" && optionInput ? getCheckboxOptionLabel(optionInput) : getRadioOptionLabel(optionElement);
    if (optionInput && optionLabel) {
      optionLabels.push(optionLabel);
      inputs.push(optionInput);
    }
  }
  if (!inputs.length) return null;
  const isRequired = inputs.some(input => input.required || input.getAttribute("aria-required") === "true") || group.getAttribute("aria-required") === "true" || /(^|\s)\*/.test(container.innerText || container.textContent || "");
  return {
    type: FIELD_TYPE.CHECKBOX,
    label,
    required: isRequired,
    $checkboxs: inputs,
    options: optionLabels,
    $input: inputs[0],
    $label: group
  };
}
async function extractSelectRule(fieldElement) {
  const wrapper = fieldElement.querySelector("div");
  if (!wrapper) return null;
  const labelSpan = wrapper.querySelector("span");
  if (!labelSpan) return null;
  const labelIdSpan = labelSpan.querySelector("span[id]");
  let label = labelIdSpan?.textContent?.trim() || labelSpan?.textContent?.trim();
  if (!label || label === "Country") return null;
  const isRequired = labelSpan?.textContent?.trim()?.startsWith("*") || false;
  if (isRequired) label = label.replace("*", "").trim();
  const selectContainer = wrapper.querySelector('div[data-input-type="select"]');
  if (!selectContainer) return null;
  const textInput = selectContainer.querySelector('input[type="text"]');
  if (!textInput) return null;
  textInput.click();
  await delay(400);
  const optionsText = selectContainer.innerText.trim();
  const options = optionsText.split("\n").filter(line => line !== "");
  document.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true,
    view: window
  }));
  if (!options.length) return null;
  const inputs = Array.from(wrapper.querySelectorAll("input"));
  if (!inputs?.length) return null;
  const lastInput = inputs[inputs.length - 1];
  return lastInput ? {
    type: FIELD_TYPE.SELECT,
    label,
    required: isRequired,
    options,
    $input: lastInput,
    $label: wrapper
  } : null;
}
export function getWorkableSalaryFieldType(label) {
  const lowerLabel = (label || "").toLowerCase();
  return /\b(salary|compensation|pay)\b/.test(lowerLabel) ? /\b(range|minimum and maximum|min and max)\b/.test(lowerLabel) ? FIELD_TYPE.TEXT : FIELD_TYPE.NUMBER : FIELD_TYPE.TEXT;
}
export function isWorkablePhoneInput(input) {
  if (!input) return false;
  if ((input.type || "").toLowerCase() === "tel") return true;
  const inputName = (input.name || "").toLowerCase();
  const inputId = (input.id || "").toLowerCase();
  return !!(inputName.includes("phone") || inputId.includes("phone") || typeof input.closest === "function" && input.closest(".iti"));
}
export function expandWorkablePhoneRule(rule) {
  if (rule.type !== FIELD_TYPE.TEXT || !isWorkablePhoneInput(rule.$input)) return [rule];
  const phoneContainer = getWorkablePhoneCountryContainer(rule.$input);
  const countryButton = phoneContainer?.querySelector("button.iti__selected-country, .iti__selected-flag[role='combobox']");
  if (!phoneContainer || !countryButton) return [rule];
  const countryOptions = getWorkablePhoneCountryOptions(phoneContainer);
  if (!countryOptions.length) return [rule];
  const phoneRule = {
    ...rule,
    description: WORKABLE_PHONE_WITH_COUNTRY_CODE_DESCRIPTION
  };
  return [{
    type: FIELD_TYPE.SELECT,
    label: WORKABLE_PHONE_COUNTRY_CODE_LABEL,
    required: rule.required,
    options: countryOptions.map(formatWorkablePhoneCountryOption),
    $input: rule.$input,
    $label: countryButton
  }, phoneRule];
}
export function getWorkableLabelMeta(labelElement) {
  if (!labelElement) return {
    labelText: null,
    required: false
  };
  const span = labelElement.querySelector("span");
  if (!span) return {
    labelText: null,
    required: false
  };
  const idSpan = span.querySelector("span[id]");
  let labelText = idSpan?.textContent?.trim() || span?.textContent?.trim() || null;
  if (!labelText) return {
    labelText: null,
    required: false
  };
  const isRequired = span.textContent?.trim()?.startsWith("*") || false;
  if (isRequired) labelText = labelText.replace("*", "").trim();
  return {
    labelText: labelText = labelText.replace(/\s+/g, " ").trim(),
    required: isRequired
  };
}
export function getWorkableCoverLetterStatus(root) {
  const coverLetterTextarea = root.querySelector('textarea[data-ui="cover_letter"], textarea#cover_letter');
  if (!coverLetterTextarea) return "";
  const {
    required
  } = getWorkableLabelMeta(coverLetterTextarea.closest("label"));
  return required ? "required" : "optional";
}
function extractInputRule(fieldElement) {
  const input = fieldElement.querySelector("input:not([type='file']):not([type='hidden']):not([type='checkbox']):not([type='radio']), textarea");
  if (!input || ["file", "checkbox", "radio"].includes(input.type)) return null;
  const labelElement = input.labels?.[0] || fieldElement.querySelector("div>label");
  const labelMeta = getWorkableLabelMeta(labelElement);
  const ariaLabel = getAriaLabelledByText(input);
  const label = (ariaLabel || labelMeta.labelText || labelElement?.textContent || "").replace(/^\s*\*\s*/, "").replace(/\s+/g, " ").trim();
  if (!label) return null;
  const ariaLabelElement = ariaLabel ? (input.getAttribute("aria-labelledby") || "").split(/\s+/).map(labelId => document.getElementById(labelId)).find(element => element?.textContent?.trim()) : null;
  const labelNode = ariaLabelElement || labelElement;
  if (!labelNode) return null;
  const isRequired = input.required || input.getAttribute("aria-required") === "true" || labelMeta.required || /^\s*\*/.test(ariaLabel || labelElement?.textContent || "");
  if (label === "Date") {
    const dateLabel = labelElement?.querySelector("span span[id]") || labelNode;
    if (dateLabel) {
      const sectionHeading = getFirstOrderedNode('ancestor::section[@data-ui="section"]//h2', dateLabel);
      if (sectionHeading && sectionHeading.textContent?.trim() === "Details") return null;
    }
  }
  return {
    type: getWorkableSalaryFieldType(label),
    label,
    required: isRequired,
    $input: input,
    $label: labelNode
  };
}
export function getTypingSteps(text) {
  const value = text ?? "";
  const steps = [];
  for (let i = 0; i < value.length; i++) steps.push({
    char: value[i],
    valueSoFar: value.slice(0, i + 1)
  });
  return steps;
}
export function getSubmitButtonText() {
  return "Submit application";
}
export function getWorkableSubmitButtonSelector() {
  return `.//*[@data-ui="apply-button"] | .//button[contains(., "${getSubmitButtonText()}")]`;
}
export function getEducationRules() {
  const educationSection = document.querySelector("div[data-ui='education'], section[data-ui='education']");
  if (!educationSection) return [];
  const items = Array.from(educationSection.querySelectorAll("ul > li"));
  const rules = [];
  items.forEach(item => {
    const children = [];
    const descriptionLists = item.querySelectorAll("dl");
    descriptionLists.forEach(descriptionList => {
      const term = descriptionList.querySelector("dt");
      const detail = descriptionList.querySelector("dd");
      if (term && detail) {
        const label = term.innerText.replace(":", "").trim();
        children.push({
          type: FIELD_TYPE.TEXT,
          label,
          $label: term,
          $input: detail,
          required: false
        });
      }
    });
    if (children.length === 0) children.push(...extractEditorFieldRules(item));
    if (children.length > 0) rules.push({
      type: FIELD_TYPE.EDUCATION,
      label: "education",
      children,
      $input: item,
      required: false,
      options: []
    });
  });
  return rules;
}
export function getExperienceRules() {
  const experienceSection = document.querySelector("div[data-ui='experience'], section[data-ui='experience']");
  if (!experienceSection) return [];
  const items = Array.from(experienceSection.querySelectorAll("ul > li"));
  const rules = [];
  items.forEach(item => {
    const children = [];
    const descriptionLists = item.querySelectorAll("dl");
    descriptionLists.forEach(descriptionList => {
      const term = descriptionList.querySelector("dt");
      const detail = descriptionList.querySelector("dd");
      if (term && detail) {
        const label = term.innerText.trim();
        children.push({
          type: FIELD_TYPE.TEXT,
          label,
          $label: term,
          $input: detail,
          required: false
        });
      }
    });
    if (children.length === 0) children.push(...extractEditorFieldRules(item));
    if (children.length > 0) rules.push({
      type: FIELD_TYPE.EMPLOYMENT,
      label: "workExperience",
      children,
      $input: item,
      required: false,
      options: []
    });
  });
  return rules;
}
function extractEditorFieldRules(item) {
  const rules = [];
  for (const editor of item.querySelectorAll("[data-ui='editor']")) {
    const inputs = editor.querySelectorAll("input:not([type='hidden']):not([type='file']):not([type='checkbox']):not([type='radio']), textarea, select");
    for (const input of inputs) {
      const labelElement = input.labels?.[0];
      const label = (getAriaLabelledByText(input) || getWorkableLabelMeta(labelElement).labelText || labelElement?.textContent || "").replace(/^\s*\*\s*/, "").replace(/:/g, "").replace(/\s+/g, " ").trim();
      if (label) rules.push({
        type: FIELD_TYPE.TEXT,
        label,
        $label: labelElement || input,
        $input: input,
        required: false
      });
    }
    const currentRoleRule = extractCurrentRoleCheckbox(editor);
    if (currentRoleRule) rules.push(currentRoleRule);
  }
  return rules;
}
function normalizeLabelKey(label) {
  return String(label || "").replace(/:/g, "").replace(/\s+/g, " ").trim().toLowerCase();
}
function buildLatestSavedFocusRule(rules, focusRule) {
  if (!focusRule || !("children" in focusRule)) return null;
  const editingRule = rules.find(rule => {
    const input = "$input" in rule ? rule.$input : null;
    return !!(input && typeof input.querySelector === "function" && input.querySelector("[data-ui='edit-section']"));
  });
  if (!editingRule || !("children" in editingRule) || !("$input" in editingRule)) return null;
  const editingElement = editingRule.$input;
  const editingChildren = editingRule.children;
  const children = focusRule.children.map(child => {
    const matchedChild = editingChildren.find(candidate => normalizeLabelKey(candidate.label) === normalizeLabelKey(child.label));
    const childInput = matchedChild && "$input" in matchedChild ? matchedChild.$input : editingElement;
    const childLabel = matchedChild && "$label" in matchedChild ? matchedChild.$label : editingElement;
    return {
      type: child.type,
      label: child.label,
      required: child.required,
      $input: childInput,
      $label: childLabel
    };
  });
  return {
    type: focusRule.type,
    label: focusRule.label,
    required: focusRule.required,
    options: "options" in focusRule ? focusRule.options : [],
    $input: editingElement,
    $label: editingElement,
    children
  };
}
export function getLatestSavedEducationFocusRule(focusRule) {
  return buildLatestSavedFocusRule(getEducationRules(), focusRule);
}
export function getLatestSavedExperienceFocusRule(focusRule) {
  return buildLatestSavedFocusRule(getExperienceRules(), focusRule);
}
export async function getFormSnapshot(rules) {
  const snapshot: Record<string, any> = {};
  for (const rule of rules) if (rule.type !== FIELD_TYPE.EDUCATION && rule.type !== FIELD_TYPE.EMPLOYMENT && "$input" in rule && rule.$input) snapshot[rule.label] = readRuleValue(rule);
  const educationRules = getEducationRules();
  if (educationRules.length > 0) snapshot.education = educationRules.map(educationRule => {
    const entry = {};
    educationRule.children.forEach(child => {
      entry[child.label] = readRuleValue(child);
    });
    return entry;
  });
  const experienceRules = getExperienceRules();
  if (experienceRules.length > 0) snapshot.employment = experienceRules.map(experienceRule => {
    const entry = {};
    experienceRule.children.forEach(child => {
      entry[child.label] = readRuleValue(child);
    });
    return entry;
  });
  return snapshot;
}
function readRuleValue(rule) {
  const {
    $input: input,
    type,
    $checkboxs: checkboxes,
    options
  } = rule;
  if (!input) return "";
  if (rule.label === WORKABLE_PHONE_COUNTRY_CODE_LABEL) {
    const phoneContainer = getWorkablePhoneCountryContainer(input);
    return phoneContainer ? readWorkableSelectedPhoneCountry(phoneContainer) : "";
  }
  if (type === FIELD_TYPE.CHECKBOX) {
    if (checkboxes && checkboxes.length > 0) {
      const checkedValues = checkboxes.map((checkbox, index) => checkbox.checked ? options?.[index] || "Checked" : null).filter(Boolean);
      return checkedValues.length === 1 ? checkedValues[0] : checkedValues;
    }
    return input.checked || false;
  }
  if (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement || input instanceof HTMLSelectElement) return input.value || "";
  const text = input.innerText?.trim() || input.textContent?.trim() || "";
  return text;
}

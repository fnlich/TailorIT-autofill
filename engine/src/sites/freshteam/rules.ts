import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNodeSafe, getOrderedNodesSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { PHONE_COUNTRY_CODE_LABEL } from "../../constants/core";
import { EMPLOYMENT_KEYWORDS, PHONE_FIELD_ATTRIBUTES } from "../../constants/sites/freshteam";
import { EDUCATION_SECTION_KEYWORDS, PHONE_NUMBER_DESCRIPTION } from "../../constants/sites/shared";
function normalizeLabel(label) {
  return String(label || "").trim().toLowerCase();
}
function isPhoneNumberRule(rule) {
  if (rule.type !== FIELD_TYPE.TEXT) return false;
  const phoneAttributes = PHONE_FIELD_ATTRIBUTES[normalizeLabel(rule.label)];
  if (!phoneAttributes) return false;
  const input = rule.$input;
  return input?.id === phoneAttributes.id && input.name === phoneAttributes.name;
}
export function buildFreshteamRequestRules(rules) {
  if (!rules.some(isPhoneNumberRule)) return rules;
  let hasCountryCodeRule = rules.some(rule => normalizeLabel(rule.label) === normalizeLabel(PHONE_COUNTRY_CODE_LABEL));
  const requestRules = [];
  for (const rule of rules) {
    if (isPhoneNumberRule(rule)) {
      if (!hasCountryCodeRule) {
        requestRules.push({
          type: FIELD_TYPE.TEXT,
          label: PHONE_COUNTRY_CODE_LABEL,
          required: false
        });
        hasCountryCodeRule = true;
      }
      requestRules.push({
        ...rule,
        description: PHONE_NUMBER_DESCRIPTION
      });
      continue;
    }
    requestRules.push(rule);
  }
  return requestRules;
}
export async function extractRules() {
  const rules = [];
  const applyButton = getFirstOrderedNodeSafe('.//a[contains(@class, "btn btn-custom")]', document.body) as HTMLAnchorElement;
  if (applyButton) {
    applyButton.click();
    await delay(500);
  }
  const formGroups = getOrderedNodesSafe('.//div[contains(@class, "form-group")] | .//div[contains(@class, "file-field")]', document.body);
  for (const formGroup of formGroups) {
    if (formGroup.classList.contains("link-group") || formGroup.classList.contains("section-group")) continue;
    const groupField = getFirstOrderedNodeSafe('.//div[contains(@class, "group-field")]', formGroup);
    if (groupField) {
      const titleElement = getFirstOrderedNodeSafe('.//div[contains(@class, "link-label-title")]', formGroup);
      const titleText = titleElement?.textContent?.trim() || "";
      const isEducationSection = EDUCATION_SECTION_KEYWORDS.some(keyword => titleText.toLowerCase().includes(keyword));
      const isEmploymentSection = EMPLOYMENT_KEYWORDS.some(keyword => titleText.toLowerCase().includes(keyword));
      if (isEducationSection) {
        const shouldAddEducation = !getFirstOrderedNodeSafe('.//div[contains(@class, "education-group")]', formGroup);
        const educationRules = await getEduRule(formGroup, shouldAddEducation);
        rules.push(...educationRules);
      } else if (isEmploymentSection) {
        const shouldAddEmployment = !getFirstOrderedNodeSafe('.//div[contains(@class, "employer-group")]', formGroup);
        const employmentRules = await getExpRule(formGroup, shouldAddEmployment);
        rules.push(...employmentRules);
      }
    } else {
      const educationGroupAncestor = getFirstOrderedNodeSafe('./ancestor::div[contains(@class, "education-group")]', formGroup);
      const employerGroupAncestor = getFirstOrderedNodeSafe('./ancestor::div[contains(@class, "employer-group")]', formGroup);
      if (educationGroupAncestor || employerGroupAncestor) continue;
      const fieldElement = getFirstOrderedNodeSafe(".//input | .//select | .//textarea", formGroup);
      if (fieldElement) {
        const rule = getRule(formGroup);
        if (rule && rule.label && rule.label.trim() !== "") rules.push(rule);
      }
    }
  }
  return rules;
}
export function getRule(formGroup) {
  const labelElement = getFirstOrderedNodeSafe(".//label", formGroup);
  let label = labelElement?.textContent?.trim().replace("*", "") || "";
  const textInput = getFirstOrderedNodeSafe('.//input[@type="text" or @type="number" or @data-provide="datepicker"]', formGroup) as HTMLInputElement;
  if (textInput?.classList.contains("end_date") && textInput.getAttribute("data-provide") === "datepicker" && !isVisibleField(textInput)) return null;
  if (textInput?.getAttribute("placeholder")?.trim() === "Hyperlink") label = "GitHub URL";
  const firstCheckbox = getFirstOrderedNodeSafe('.//input[@type="checkbox"]', formGroup);
  if (!firstCheckbox && (!label || label.trim() === "")) return null;
  const requiredMark = getFirstOrderedNodeSafe(".//span[@class='required']", formGroup);
  const isRequired = !!requiredMark;
  const radios = getOrderedNodesSafe('.//input[@type="radio"]', formGroup);
  if (radios.length > 0) {
    const radioParent = radios[0]?.closest("div") || formGroup;
    const radioOptions = radios.map(radio => {
      const radioLabel = radio.closest("label");
      if (radioLabel) {
        const labelClone = radioLabel.cloneNode(true);
        const clonedRadio = labelClone.querySelector('input[type="radio"]');
        if (clonedRadio) clonedRadio.remove();
        return labelClone.textContent?.trim() || "";
      }
      return radio.value || "";
    }).filter(optionText => optionText.length > 0);
    if (radioOptions.length > 0) return {
      type: FIELD_TYPE.RADIOGROUP,
      label,
      required: isRequired,
      $input: radios[0],
      $label: labelElement,
      $radioParent: radioParent,
      options: radioOptions
    };
  }
  if (textInput) return textInput.getAttribute("data-provide") === "datepicker" ? {
    label,
    required: isRequired,
    type: FIELD_TYPE.DATE,
    $input: textInput,
    $label: labelElement
  } : {
    label,
    required: isRequired,
    type: FIELD_TYPE.TEXT,
    $input: textInput,
    $label: labelElement
  };
  const textarea = getFirstOrderedNodeSafe(".//textarea", formGroup);
  if (textarea) return {
    type: FIELD_TYPE.TEXT,
    label,
    required: isRequired,
    $input: textarea,
    $label: labelElement
  };
  const select = getFirstOrderedNodeSafe(".//select", formGroup);
  if (select) {
    if (!label || label.trim() === "") return null;
    const optionElements = getOrderedNodesSafe("./option", select);
    const options = optionElements.map(option => option.textContent?.trim() || "");
    return {
      label,
      required: isRequired,
      type: FIELD_TYPE.SELECT,
      $input: select,
      $label: labelElement,
      options
    };
  }
  const checkboxes = getOrderedNodesSafe('.//input[@type="checkbox"]', formGroup);
  if (checkboxes.length > 0) {
    const checkboxOptions = [];
    let checkboxLabel = label;
    for (const checkbox of checkboxes) {
      const siblingSpan = getFirstOrderedNodeSafe("./following-sibling::span[1] | ./parent::*/span[1] | ./parent::span[1]", checkbox);
      if (siblingSpan) {
        const spanText = siblingSpan.textContent?.trim() || "";
        if (spanText) {
          checkboxOptions.push(spanText);
          if (!(checkboxLabel && checkboxLabel.trim() !== "")) checkboxLabel = spanText;
        }
      } else {
        const checkboxLabelElement = getFirstOrderedNodeSafe("./following-sibling::label | ./parent::*/label | ancestor::label", checkbox);
        if (checkboxLabelElement) {
          const labelClone = checkboxLabelElement.cloneNode(true) as HTMLElement;
          const clonedCheckbox = labelClone.querySelector('input[type="checkbox"]');
          if (clonedCheckbox) clonedCheckbox.remove();
          const labelText = labelClone.textContent?.trim() || "";
          if (labelText) {
            checkboxOptions.push(labelText);
            if (!(checkboxLabel && checkboxLabel.trim() !== "")) checkboxLabel = labelText;
          }
        }
      }
    }
    return checkboxLabel && checkboxLabel.trim() !== "" ? {
      label: checkboxLabel,
      required: isRequired,
      type: FIELD_TYPE.CHECKBOX,
      options: checkboxOptions.length > 0 ? checkboxOptions : [checkboxLabel],
      $checkboxs: checkboxes,
      $input: checkboxes[0],
      $label: labelElement
    } : null;
  }
  return null;
}
export function getEduRule(section, shouldAddEntry = true) {
  return (async () => {
    if (shouldAddEntry) await addEducation();
    const formGroups = getOrderedNodesSafe('.//div[contains(@class, "education-group")]//div[contains(@class, "form-group") and not(contains(@class, "group-field"))]', section);
    const childRules = [];
    for (const formGroup of formGroups) {
      const rule = getRule(formGroup);
      if (rule && rule.label && rule.label.trim() !== "") childRules.push(rule);
    }
    return childRules.length > 0 ? [{
      type: FIELD_TYPE.EDUCATION,
      label: "Education",
      required: true,
      children: childRules,
      options: childRules.map(childRule => {
        const option: Record<string, any> = {
          label: childRule.label.trim(),
          required: childRule.required,
          type: childRule.type === FIELD_TYPE.SELECT || childRule.type === FIELD_TYPE.LISTBOX ? "listbox" : childRule.type === FIELD_TYPE.MULTI_SELECT ? "multi-select" : childRule.type === FIELD_TYPE.DATE ? "date" : childRule.type === FIELD_TYPE.CHECKBOX ? "checkbox" : "text"
        };
        if (childRule.type === FIELD_TYPE.DATE) option.description = "MM/DD/YYYY";
        if (childRule.type === FIELD_TYPE.CHECKBOX) option.options = childRule.options && Array.isArray(childRule.options) ? childRule.options : [];else if (childRule.options && Array.isArray(childRule.options)) option.options = childRule.options;
        return option;
      })
    }] : [];
  })();
}
export function getExpRule(section, shouldAddEntry = true) {
  return (async () => {
    if (!section) return [];
    if (shouldAddEntry) await addEmployment();
    const formGroups = getOrderedNodesSafe('.//div[contains(@class, "employer-group")]//div[contains(@class, "form-group") and not(contains(@class, "group-field"))]', section);
    const childRules = [];
    for (const formGroup of formGroups) {
      if (!formGroup) continue;
      const rule = getRule(formGroup);
      if (rule) childRules.push(rule);
    }
    return childRules.length > 0 ? [{
      type: FIELD_TYPE.EMPLOYMENT,
      label: "Employment",
      required: true,
      children: childRules,
      options: childRules.map(childRule => {
        const option: Record<string, any> = {
          label: childRule.label.trim(),
          required: childRule.required,
          type: childRule.type === FIELD_TYPE.SELECT || childRule.type === FIELD_TYPE.LISTBOX ? "listbox" : childRule.type === FIELD_TYPE.MULTI_SELECT ? "multi-select" : childRule.type === FIELD_TYPE.DATE ? "date" : childRule.type === FIELD_TYPE.CHECKBOX ? "checkbox" : "text"
        };
        if (childRule.type === FIELD_TYPE.DATE) option.description = "MM/DD/YYYY";
        if (childRule.label === "Summary") option.description = "Provide a detailed job position summary highlighting personal strengths, no more than 225 characters.";
        if (childRule.type === FIELD_TYPE.CHECKBOX) option.options = childRule.options && Array.isArray(childRule.options) ? childRule.options : [];else if (childRule.options && Array.isArray(childRule.options)) option.options = childRule.options;
        return option;
      })
    }] : [];
  })();
}
export async function addEducation() {
  const addEducationButton = getFirstOrderedNodeSafe('.//button[contains(text(), "+ Add Education")]', document) as HTMLButtonElement;
  if (addEducationButton) {
    addEducationButton.click();
    await delay(100);
  }
}
export async function addEmployment() {
  const addEmployerButton = getFirstOrderedNodeSafe('.//button[contains(text(), "+ Add Employer")]', document) as HTMLButtonElement;
  if (addEmployerButton) {
    addEmployerButton.click();
    await delay(100);
  }
}
export async function clearExistingEntries() {
  const removeButtons = getOrderedNodesSafe('.//button[contains(@class, "btn-remove")]', document.body);
  if (removeButtons.length !== 0) {
    for (let i = removeButtons.length - 1; i >= 0; i--) {
      const removeButton = removeButtons[i];
      if (removeButton && removeButton.offsetParent !== null) {
        removeButton.scrollIntoView({
          behavior: "smooth",
          block: "center"
        });
        await delay(100);
        removeButton.click();
        await delay(200);
      }
    }
    await delay(300);
  }
}
export async function getFormSnapshot(rules) {
  return buildFormSnapshot(rules, "freshteam");
}
function buildFormSnapshot(rules, siteName) {
  const snapshot = {};
  for (const rule of rules) {
    const label = String(rule?.label || "").trim();
    if (!(!label || /captcha/i.test(label)) && !rule.__machineOnly && rule.type !== FIELD_TYPE.EDUCATION && rule.type !== FIELD_TYPE.EMPLOYMENT) try {
      if (rule.type === FIELD_TYPE.CHECKBOX || rule.type === FIELD_TYPE.RADIOGROUP) {
        snapshot[label] = getChoiceInputs(rule).filter(choiceInput => isVisibleField(choiceInput) && choiceInput.checked).map(getChoiceLabel).filter(Boolean).join(", ");
        continue;
      }
      const input = rule.$input;
      if (!isVisibleField(input)) continue;
      snapshot[label] = getFieldValue(input);
    } catch (error) {
      console.warn(`[${siteName}] Failed to read snapshot field "${label}"`, error);
    }
  }
  return snapshot;
}
function getChoiceInputs(rule) {
  const checkboxes = rule.$checkboxs;
  if (Array.isArray(checkboxes) && checkboxes.length > 0) return checkboxes;
  const groupInputs = Array.from(rule.$radioParent?.querySelectorAll?.('input[type="radio"], input[type="checkbox"]') || []);
  if (groupInputs.length > 0) return groupInputs;
  const input = rule.$input;
  return input && ["radio", "checkbox"].includes(input.type) ? input.name ? Array.from(document.getElementsByName(input.name)).filter(namedElement => namedElement instanceof HTMLInputElement && namedElement.type === input.type) : [input] : [];
}
function isVisibleField(field) {
  if (!field) return false;
  const inputType = String(field.type || "").toLowerCase();
  return !["hidden", "file", "submit", "button", "image", "reset"].includes(inputType) && !field.hidden && !field.closest?.('[hidden], [aria-hidden="true"]') && !isHiddenByStyle(field);
}
function isHiddenByStyle(element) {
  const view = element.ownerDocument?.defaultView;
  const getStyle = view?.getComputedStyle ? view.getComputedStyle.bind(view) : typeof window !== "undefined" && typeof window.getComputedStyle === "function" ? window.getComputedStyle.bind(window) : null;
  if (!getStyle) return false;
  let current = element;
  while (current) {
    let style;
    try {
      style = getStyle(current);
    } catch {
      break;
    }
    if (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse") return true;
    current = current.parentElement;
  }
  return false;
}
function getChoiceLabel(input) {
  return String(input.getAttribute("data-label") || input.getAttribute("aria-label") || input.nextElementSibling?.textContent || input.value || "").trim();
}
function getFieldValue(field) {
  return field instanceof HTMLSelectElement ? String(field.selectedOptions?.[0]?.textContent || field.value || "").trim() : field instanceof HTMLInputElement && field.type === "checkbox" ? String(field.checked) : String(field.value || "");
}

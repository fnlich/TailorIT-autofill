import { FIELD_TYPE } from "../../constants/core-enums";
import { getOrderedNodesSafe, getFirstOrderedNodeSafe } from "../../core/xpath";
function isLeafFormGroup(node) {
  return !node.querySelector("div.form-group.field");
}
function getLeafFormGroups(xpath, root = document.body) {
  return getOrderedNodesSafe(xpath, root).filter(isLeafFormGroup);
}
export function extractRules() {
  const rules = [];
  const currentPageField = getCurrencyPageField();
  if (currentPageField.includes("My Experience")) {
    const arrayFieldsets = getOrderedNodesSafe('//fieldset[contains(@class, "field-array-of-object")]', document.body);
    const seenLabels = new Set();
    for (const fieldset of arrayFieldsets) if (fieldset.id.includes("educationData")) {
      const firstEducationFieldset = getFirstOrderedNodeSafe('//fieldset[@id="educationData[0]"]', document.body);
      if (firstEducationFieldset) {
        const educationRule = getEducationRule(firstEducationFieldset);
        if (educationRule) rules.push(educationRule);
      }
    } else if (fieldset.id.includes("experienceData")) {
      const firstExperienceFieldset = getFirstOrderedNodeSafe('//fieldset[@id="experienceData[0]"]', document.body);
      if (firstExperienceFieldset) {
        const experienceRule = getExperienceRule(firstExperienceFieldset);
        if (experienceRule) rules.push(experienceRule);
      }
    } else {
      const formGroups = getLeafFormGroups('.//div[contains(@class, "form-group") and contains(@class, "field-")]', fieldset);
      for (const formGroup of formGroups) {
        const rule = getRule(formGroup);
        if (rule && !seenLabels.has(rule.label)) {
          seenLabels.add(rule.label);
          rules.push(rule);
        }
      }
    }
  } else {
    const formGroups = getLeafFormGroups('//div[contains(@class, "form-group") and contains(@class, "field-")]');
    const seenLabels = new Set();
    for (const formGroup of formGroups) {
      const rule = getRule(formGroup);
      if (rule && !seenLabels.has(rule.label)) {
        seenLabels.add(rule.label);
        rules.push(rule);
      }
    }
  }
  return rules;
}
export function getRule(container) {
  const labelElement = getFirstOrderedNodeSafe('.//label[contains(@class, "control-label")] | .//label[@for] | .//span[contains(@class, "checkboxText")] | .//div[contains(@class, "checkbox")]//label', container);
  if (!labelElement) return null;
  const label = labelElement.textContent.trim().split("\n")[0].replace("*", "");
  const requiredMark = getFirstOrderedNodeSafe('.//span[contains(@class, "required")]', container);
  const isRequired = !!requiredMark;
  const select = getFirstOrderedNodeSafe(".//select", container);
  if (select) {
    const optionElements = getOrderedNodesSafe(".//option", select);
    const optionTexts = optionElements.map(optionElement => optionElement.textContent.trim());
    if (optionTexts.length > 0) return {
      type: FIELD_TYPE.SELECT,
      label,
      required: isRequired,
      $input: select,
      $label: labelElement,
      options: optionTexts.filter(optionText => optionText !== "Please Select")
    };
  }
  const input = getFirstOrderedNodeSafe('.//input[not(@type) or @type="text" or @type="email" or @type="tel" or @type="url" or @type="search" or @type="number"]', container) as HTMLInputElement;
  if (input) {
    const inputId = input.id?.toLowerCase() || "";
    const isDateInput = inputId.includes("date");
    return isDateInput ? {
      type: FIELD_TYPE.DATE,
      label,
      required: isRequired,
      $input: input,
      $label: labelElement
    } : {
      type: FIELD_TYPE.TEXT,
      label,
      required: isRequired,
      $input: input,
      $label: labelElement
    };
  }
  const textarea = getFirstOrderedNodeSafe(".//textarea", container);
  if (textarea) return {
    type: FIELD_TYPE.TEXT,
    label,
    required: isRequired,
    $input: textarea,
    $label: labelElement
  };
  const checkboxes = getOrderedNodesSafe('.//input[@type="checkbox"]', container);
  if (checkboxes.length > 0) {
    const checkboxOptions = checkboxes.map(checkbox => {
      const ariaLabel = checkbox.getAttribute("aria-label");
      if (ariaLabel) return ariaLabel;
      const checkboxTextSpan = getFirstOrderedNodeSafe('.//span[contains(@class, "checkboxText")]', checkbox.closest("div") || container);
      return checkboxTextSpan?.textContent?.trim() || label;
    }).filter(optionText => optionText !== null && optionText.length > 0);
    if (checkboxOptions.length > 0) return {
      type: FIELD_TYPE.CHECKBOX,
      label,
      required: isRequired,
      $checkboxs: checkboxes,
      $input: checkboxes[0],
      $label: labelElement,
      options: checkboxOptions
    };
  }
  const radioGroup = getFirstOrderedNodeSafe('.//div[contains(@class, "field-radio-group")]', container);
  if (radioGroup) {
    const radioItems = getOrderedNodesSafe('.//div[contains(@class, "radio")]', radioGroup);
    if (radioItems.length > 0) {
      const radioOptions = radioItems.map(radioItem => {
        const radioTextSpan = getFirstOrderedNodeSafe('.//span[@class="radio-text"]', radioItem);
        if (radioTextSpan) {
          const radioText = radioTextSpan.textContent?.trim() || "";
          if (radioText) return radioText;
        }
        return null;
      }).filter(optionText => optionText !== null && optionText.length > 0);
      if (radioOptions.length > 0) {
        const firstRadio = getFirstOrderedNodeSafe('.//input[@type="radio"]', radioItems[0]);
        if (firstRadio) return {
          type: FIELD_TYPE.RADIOGROUP,
          label,
          required: isRequired,
          $input: firstRadio,
          $radioParent: radioGroup,
          $label: labelElement,
          options: radioOptions
        };
      }
    }
  }
  return null;
}
export function getEducationRule(fieldset) {
  const fieldNodes = getOrderedNodesSafe('.//div[contains(@class, "row form-group field field-")] | .//div[contains(@class, "form-group") and contains(@class, "row")] | .//div[@id="I currently work here"]', fieldset);
  const children = [];
  for (const fieldNode of fieldNodes) {
    const rule = getRule(fieldNode);
    if (rule) children.push(rule);
  }
  return children.length > 0 ? {
    type: FIELD_TYPE.EDUCATION,
    label: "Education",
    required: true,
    children,
    options: children.map(child => {
      const option: Record<string, any> = {
        type: child.type === FIELD_TYPE.SELECT || child.type === FIELD_TYPE.LISTBOX ? "listbox" : child.type === FIELD_TYPE.MULTI_SELECT ? "multi-select" : child.type === FIELD_TYPE.DATE ? "date" : child.type === FIELD_TYPE.CHECKBOX ? "checkbox" : "text",
        label: child.label
      };
      if (child.type === FIELD_TYPE.DATE) option.description = "MM/DD/YYYY";
      if (child.options && Array.isArray(child.options)) option.options = child.options;
      return option;
    })
  } : null;
}
export function getExperienceRule(fieldset) {
  if (!fieldset) return null;
  const fieldNodes = getOrderedNodesSafe('.//div[contains(@class, "row form-group field field-")] | .//div[contains(@class, "form-group") and contains(@class, "row")] | .//div[contains(@class, "daterangepicker-checkbox")]', fieldset);
  const children = [];
  for (const fieldNode of fieldNodes) {
    if (!fieldNode) continue;
    const rule = getRule(fieldNode);
    if (rule) children.push(rule);
  }
  return children.length > 0 ? {
    type: FIELD_TYPE.EMPLOYMENT,
    label: "Employment",
    required: true,
    children,
    options: children.map(child => {
      const option: Record<string, any> = {
        type: child.type === FIELD_TYPE.SELECT || child.type === FIELD_TYPE.LISTBOX ? "listbox" : child.type === FIELD_TYPE.MULTI_SELECT ? "multi-select" : child.type === FIELD_TYPE.DATE ? "date" : child.type === FIELD_TYPE.CHECKBOX ? "checkbox" : "text",
        label: child.label
      };
      if (child.type === FIELD_TYPE.DATE) option.description = "MM/DD/YYYY";
      if (child.options && Array.isArray(child.options)) option.options = child.options;
      return option;
    })
  } : null;
}
export function getCurrencyPageField() {
  const currentStepTitle = getFirstOrderedNodeSafe('.//li[contains(@class, "slick-current")]//span[@class="title"]', document.body);
  return currentStepTitle && currentStepTitle.textContent?.trim() || "";
}
export function getEduRules() {
  const eduRules = [];
  const educationFieldsets = getOrderedNodesSafe('//fieldset[starts-with(@id, "educationData[")]', document.body);
  for (const fieldset of educationFieldsets) {
    const educationRule = getEducationRule(fieldset);
    if (educationRule) eduRules.push(educationRule);
  }
  return eduRules;
}
function getRuleValue(rule) {
  const fieldRule = rule;
  try {
    switch (rule.type) {
      case FIELD_TYPE.TEXT:
      case FIELD_TYPE.DATE:
      case FIELD_TYPE.SEARCH:
        {
          const input = fieldRule.$input;
          return input?.value?.trim() ?? "";
        }
      case FIELD_TYPE.SELECT:
      case FIELD_TYPE.SELECT_ORIGINAL:
      case FIELD_TYPE.LISTBOX:
        {
          const select = fieldRule.$input;
          if (!select || select.tagName !== "SELECT") return "";
          const selectedOption = select.options[select.selectedIndex];
          return selectedOption?.textContent?.trim() || select.value || "";
        }
      case FIELD_TYPE.CHECKBOX:
        {
          const checkboxes = fieldRule.$checkboxs;
          const options = fieldRule.options;
          if (!checkboxes?.length) return "";
          if (checkboxes.length > 1 && options?.length) {
            const checkedOptions = [];
            checkboxes.forEach((checkbox, index) => {
              if (checkbox.checked && options[index]) checkedOptions.push(options[index]);
            });
            return checkedOptions.join(", ");
          }
          return checkboxes[0].checked ? "Yes" : "No";
        }
      case FIELD_TYPE.RADIOGROUP:
        {
          const radioParent = fieldRule.$radioParent;
          const options = fieldRule.options;
          if (!radioParent) return "";
          const radios = Array.from(radioParent.querySelectorAll('input[type="radio"]'));
          const checkedRadio = radios.find(radio => radio.checked);
          if (!checkedRadio) return "";
          const checkedIndex = radios.indexOf(checkedRadio);
          if (options && checkedIndex >= 0 && checkedIndex < options.length) return options[checkedIndex];
          const radioLabel = checkedRadio.closest("label");
          const radioTextSpan = radioLabel?.querySelector("span.radio-text");
          return radioTextSpan?.textContent?.trim() || checkedRadio.value || "";
        }
      default:
        return "";
    }
  } catch {
    return "";
  }
}
export function getFormSnapshot(rules, _eduRules) {
  const snapshot = {};
  for (const rule of rules) if (rule.type !== FIELD_TYPE.EDUCATION && rule.type !== FIELD_TYPE.EMPLOYMENT) snapshot[rule.label] = getRuleValue(rule);
  return snapshot;
}
function getSectionSnapshots(sectionRules) {
  return sectionRules.map(sectionRule => {
    const record = {};
    for (const child of sectionRule.children ?? []) record[child.label] = getRuleValue(child);
    return record;
  });
}
export function getAdditionalFormSnapshotData(rules, eduRules) {
  const additionalData: Record<string, any> = {};
  const employmentRules = rules.filter(rule => rule.type === FIELD_TYPE.EMPLOYMENT);
  const educationRules = eduRules && eduRules.length > 0 ? eduRules : rules.filter(rule => rule.type === FIELD_TYPE.EDUCATION);
  if (employmentRules.length > 0) additionalData.employment = getSectionSnapshots(employmentRules);
  if (educationRules.length > 0) additionalData.education = getSectionSnapshots(educationRules);
  return additionalData;
}

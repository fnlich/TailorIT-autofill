import { FIELD_TYPE } from "../../constants/core-enums";
import { delay } from "../../utils/delay";
import { isDateSelectField } from "./answers";
import { EEO_SELECTORS } from "../../constants/sites/jobscore";
function isRichTextTextarea(element) {
  if (element.tagName !== "TEXTAREA") return false;
  const textarea = element;
  return textarea.closest(".js-section-cover-letter") !== null || textarea.closest(".fr-box") !== null || textarea.getAttribute("j-component") === "ApplyFlowRichEditor" || textarea.closest('[role="application"]') !== null;
}
function isFieldVisible(element) {
  const computedStyle = window.getComputedStyle(element);
  if (computedStyle.display === "none") return !!isRichTextTextarea(element);
  if (element.tagName === "INPUT" && element.type === "hidden" || element.closest("script")) return false;
  const previewContainer = element.closest('[data-display="preview"]');
  if (previewContainer || element.classList.contains("js-hide") || element.closest(".js-hide") || !isRichTextTextarea(element) && (element.classList.contains("hide") || element.closest(".hide"))) return false;
  const referredByContainer = element.closest(".js-referred-by-someone-container");
  if (referredByContainer) return false;
  const referralSourceContainer = element.closest("#source_referral, .referral-source");
  if (referralSourceContainer) return false;
  let current = element;
  while (current && current !== document.body) {
    const currentStyle = window.getComputedStyle(current);
    const display = currentStyle.display;
    if (current.classList.contains("js-area-loader")) {
      current = current.parentElement;
      continue;
    }
    if (current.hasAttribute("data-display") && current.getAttribute("data-display") === "form") {
      if (display === "none" || currentStyle.visibility === "hidden" || currentStyle.opacity === "0") return false;
      current = current.parentElement;
      continue;
    }
    if (current.style && current.style.display === "none" || display === "none") return false;
    const inlineStyle = current.getAttribute("style");
    if (inlineStyle && /display\s*:\s*none/i.test(inlineStyle)) return false;
    current = current.parentElement;
  }
  return true;
}
function isAncestorChainVisible(element) {
  let current = element;
  while (current && current !== document.body) {
    if (current.classList.contains("js-area-loader")) {
      current = current.parentElement;
      continue;
    }
    const currentStyle = window.getComputedStyle(current);
    if (current.style?.display === "none" || currentStyle.display === "none" || currentStyle.visibility === "hidden" || currentStyle.opacity === "0") return false;
    const inlineStyle = current.getAttribute("style");
    if (inlineStyle && /display\s*:\s*none/i.test(inlineStyle)) return false;
    current = current.parentElement;
  }
  return true;
}
function isElementHidden(element) {
  if (element.classList.contains("hide") || element.classList.contains("js-hide")) return true;
  const computedStyle = window.getComputedStyle(element);
  return element.style?.display === "none" || computedStyle.display === "none" || computedStyle.visibility === "hidden" || computedStyle.opacity === "0";
}
function getVisibleText(element) {
  const textParts = [];
  const childNodes = Array.from(element.childNodes);
  if (childNodes.length === 0) return element.textContent?.trim() || "";
  for (const childNode of childNodes) {
    if (childNode.nodeType === Node.TEXT_NODE) {
      textParts.push(childNode.textContent || "");
      continue;
    }
    if (childNode.nodeType === Node.ELEMENT_NODE) {
      const childElement = childNode;
      if (!isElementHidden(childElement)) textParts.push(getVisibleText(childElement));
    }
  }
  return textParts.join(" ").replace(/\s+/g, " ").trim();
}
function isSourceField(fieldId, fieldName) {
  const trimmedId = (fieldId || "").trim();
  const trimmedName = (fieldName ?? "").trim();
  return trimmedId.startsWith("candidate_card_source_") && !trimmedId.includes("referral") || trimmedName.includes("candidate_card[source_") && !trimmedName.includes("referral");
}
export async function extractRules(formSelector, shouldFallbackToForm = false) {
  const rules = [];
  let form = document.querySelector(formSelector);
  if (!form && (shouldFallbackToForm && (form = document.querySelector("form")), !form)) return rules;
  const fields = form.querySelectorAll("input, select, textarea");
  const isQuestionsSection = formSelector.includes("js-section-questions") || formSelector.includes("questions");
  const processedCheckboxQuestions = new Set();
  for (const field of fields) {
    const element = field;
    const elementId = element.id || "";
    const elementName = element.getAttribute("name") || "";
    const isSource = isSourceField(elementId, elementName);
    if (!isSource) {
      const referralContainer = element.closest("#source_referral, .referral-source");
      if (referralContainer) continue;
      const lowerId = elementId.toLowerCase();
      const lowerName = elementName.toLowerCase();
      if (lowerId.includes("source_referral") || lowerName.includes("source_referral")) continue;
    }
    if (isSource && !isAncestorChainVisible(element) || !isQuestionsSection && !isFieldVisible(element)) continue;
    if (isQuestionsSection) {
      const otherFieldContainer = element.closest('[data-context="custom-question-mc-details"], .js-oneline-textfield-for-multiple-choice-container');
      const isOtherField = element.classList.contains("js-other-field") || !!otherFieldContainer || elementName.includes("candidate_answer_other[") || elementId.includes("candidate_answer_other_");
      if (isOtherField) {
        if (!(otherFieldContainer?.classList.contains("hide") || element.classList.contains("hide") || element.closest(".hide") !== null)) if (otherFieldContainer) otherFieldContainer.closest(".hide");
        if (!(otherFieldContainer && window.getComputedStyle(otherFieldContainer).display === "none")) window.getComputedStyle(element).display;
        continue;
      }
    }
    if (field.tagName === "INPUT" && field.type === "checkbox") {
      const checkboxQuestion = element.closest('.js-checkbox-question[data-candidate-question-type="checkbox"]');
      if (checkboxQuestion) {
        if (processedCheckboxQuestions.has(checkboxQuestion)) continue;
        processedCheckboxQuestions.add(checkboxQuestion);
      }
    }
    const rule = await extractRule(element);
    if (rule) rules.push(rule);
  }
  return rules;
}
function getFallbackLabel(element) {
  if (element.tagName === "INPUT") {
    const input = element;
    if (input.placeholder && input.placeholder.trim()) return input.placeholder.trim();
  } else if (element.tagName === "TEXTAREA") {
    const textarea = element;
    if (textarea.placeholder && textarea.placeholder.trim()) return textarea.placeholder.trim();
  } else if (element.tagName === "SELECT") {
    const select = element;
    if (select.options && select.options.length > 0) {
      const firstOption = select.options[0];
      if (firstOption && firstOption.textContent && firstOption.textContent.trim()) return firstOption.textContent.trim();
    }
  }
  if (element.id && element.id.trim()) return element.id.trim();
  if ("name" in element && element.name) {
    const fieldName = element.name;
    if (fieldName && fieldName.trim()) return fieldName.trim();
  }
  return "";
}
function getFieldValue(element) {
  if (element.tagName === "INPUT") {
    const input = element;
    if (input.type === "checkbox") return input.checked ? "Yes" : "No";
    if (input.type === "radio") {
      const checkedRadio = document.querySelector<HTMLInputElement>(`input[type="radio"][name="${input.name}"]:checked`);
      return checkedRadio?.value || "";
    }
    return input.value || "";
  }
  if (element.tagName === "SELECT") {
    const select = element;
    return select.options[select.selectedIndex]?.textContent?.trim() || "";
  }
  return element.tagName === "TEXTAREA" && element.value || "";
}
function getFieldLabelText(element) {
  const labelElement = findLabelElement(element);
  if (labelElement) {
    const labelText = getVisibleText(labelElement);
    if (labelText) {
      const labelFormGroup = labelElement.closest(".js-form-group");
      const elementFormGroup = element.closest(".js-form-group");
      if (!labelFormGroup || !elementFormGroup || labelFormGroup === elementFormGroup) return labelText;
    }
  }
  return getFallbackLabel(element) || null;
}
async function extractRule(element) {
  let labelElement;
  let fieldType;
  const foundLabel = findLabelElement(element);
  let label = "";
  if (foundLabel) {
    label = getVisibleText(foundLabel);
    labelElement = foundLabel;
  } else {
    if (!(label = getFallbackLabel(element))) return null;
    labelElement = element;
  }
  const isRequired = foundLabel ? isRequiredField(foundLabel) : isRequiredField(labelElement);
  let inputElement = null;
  if (element.tagName === "BUTTON" && element.getAttribute("aria-haspopup") === "listbox") {
    fieldType = FIELD_TYPE.LISTBOX;
    inputElement = element;
    const listboxOptions = await getListboxOptions(element);
    return {
      label,
      type: FIELD_TYPE.LISTBOX,
      required: isRequired,
      options: listboxOptions,
      $input: inputElement,
      $label: labelElement
    };
  }
  const formGroup = element.closest(".js-form-group");
  if (formGroup) {
    const multiSelect = formGroup.querySelector('[class*="multi-select"], [class*="multiselect"], [data-multi-select]');
    if (multiSelect && (multiSelect.contains(element) || element === multiSelect)) {
      fieldType = FIELD_TYPE.MULTI_SELECT;
      inputElement = element;
      const multiSelectOptions = await getMultiSelectOptions(multiSelect);
      return {
        label,
        type: FIELD_TYPE.MULTI_SELECT,
        required: isRequired,
        options: multiSelectOptions,
        $input: inputElement,
        $label: labelElement
      };
    }
  }
  if (element.tagName === "INPUT") {
    const input = element;
    if (input.type === "checkbox") {
      const checkboxQuestion = input.closest('.js-checkbox-question[data-candidate-question-type="checkbox"]');
      if (checkboxQuestion) {
        const checkboxOptions = getCheckboxQuestionOptions(checkboxQuestion);
        const questionColumn = checkboxQuestion.closest('.js-col-md-6[data-context="custom-question-col"]');
        let questionLabel = label;
        if (questionColumn) {
          const controlLabel = questionColumn.querySelector("label.js-control-label");
          if (controlLabel) questionLabel = controlLabel.textContent?.trim() || label;
        }
        checkboxQuestion.querySelector('input[type="checkbox"]');
        return {
          label: questionLabel,
          type: FIELD_TYPE.SELECT,
          required: isRequired,
          options: checkboxOptions,
          $input: checkboxQuestion,
          $label: questionColumn?.querySelector("label.js-control-label") || labelElement
        };
      }
      fieldType = FIELD_TYPE.CHECKBOX;
      getCheckboxOptions(element);
      return {
        label,
        type: FIELD_TYPE.CHECKBOX,
        required: isRequired,
        options: [],
        $input: element,
        $label: labelElement,
        $checkboxs: []
      };
    }
    if (input.type === "radio") {
      fieldType = FIELD_TYPE.RADIOGROUP;
      const radioParent = findRadioParent(element);
      const radioOptions = getRadioOptions(radioParent);
      return {
        label,
        type: FIELD_TYPE.RADIOGROUP,
        required: isRequired,
        options: radioOptions,
        $input: element,
        $label: labelElement,
        $radioParent: radioParent
      };
    }
    fieldType = input.closest('[data-candidate-question-type="number"]') ? FIELD_TYPE.NUMBER : FIELD_TYPE.TEXT;
    inputElement = input;
  } else if (element.tagName === "SELECT") {
    fieldType = FIELD_TYPE.SELECT;
    inputElement = element;
    const selectOptions = await getSelectOptions(inputElement);
    return {
      label,
      type: FIELD_TYPE.SELECT,
      required: isRequired,
      options: selectOptions,
      $input: inputElement,
      $label: labelElement
    };
  } else {
    if (element.tagName !== "TEXTAREA") return null;
    fieldType = FIELD_TYPE.TEXT;
    inputElement = element;
  }
  const rule: Record<string, any> = {
    label,
    type: fieldType,
    required: isRequired,
    $input: inputElement,
    $label: labelElement
  };
  if (label === "What is your desired compensation?") rule.description = "Please return the desired compensation as a number (digits only)";
  if (label === "What salary are you seeking for this position?") rule.description = "Please return the desired salary as a number (digits only)";
  if (label === "What is your desired base salary?") rule.description = "Please return the desired base salary as a number (digits only)";
  if (label === "What is your desired salary range?") rule.description = "Please return the desired base salary as a range, not an exact number.";
  return rule;
}
function isRequiredField(element) {
  if (element && element.classList.contains("js-required")) return true;
  const text = element.textContent || "";
  if (text.includes("*") || text.includes("✱")) return true;
  const requiredMarker = element.querySelector('[aria-required="true"], .required, [class*="required"]');
  if (requiredMarker) return true;
  if (element.tagName === "INPUT" || element.tagName === "SELECT" || element.tagName === "TEXTAREA") {
    const field = element;
    if (field.hasAttribute("required") || field.getAttribute("aria-required") === "true") return true;
    const formGroup = element.closest(".js-form-group");
    if (formGroup) {
      const requiredIndicator = formGroup.querySelector('.js-required, [class*="required"]');
      if (requiredIndicator) return true;
    }
  }
  return false;
}
function hasRequiredMarker(container) {
  return container.querySelectorAll('.js-required, [required], *[aria-required="true"]').length > 0;
}
function findRadioParent(radio) {
  if (radio.parentElement && (radio.parentElement.querySelector(`input[type="radio"][name="${radio.name}"]`) || radio.closest('[role="radiogroup"]'))) return radio.closest('[role="radiogroup"]') || radio.parentElement;
  const radios = document.querySelectorAll(`input[type="radio"][name="${radio.name}"]`);
  return radios.length > 0 ? radios[0].parentElement || document.body : radio.parentElement || document.body;
}
function getRadioOptions(radioParent) {
  const radios = radioParent.querySelectorAll('input[type="radio"]');
  const options = [];
  radios.forEach(radio => {
    const radioId = radio.id;
    if (radioId) {
      const label = document.querySelector(`label[for="${radioId}"]`);
      if (label && label.textContent) options.push(label.textContent.trim());
    }
    if (radio.nextElementSibling?.nodeType === Node.ELEMENT_NODE) {
      const nextSibling = radio.nextElementSibling;
      if (nextSibling.tagName === "LABEL" && nextSibling.textContent) options.push(nextSibling.textContent.trim());
    }
  });
  return options;
}
export function findRadioGroupByText(container, text, radioSelector) {
  const allElements = container.querySelectorAll("*");
  let labelElement = null;
  for (const node of Array.from(allElements)) {
    const element = node;
    const elementText = element.textContent || "";
    if (elementText.includes(text)) {
      if (element.tagName === "STRONG" || element.tagName === "P") {
        labelElement = element;
        break;
      }
      if (!labelElement) labelElement = element;
    }
  }
  if (!labelElement) return null;
  const section = labelElement.closest(".js-fieldset") || labelElement.closest(".js-area-container") || container;
  const radioParent = section.querySelector(radioSelector);
  if (!radioParent) return null;
  const radios = Array.from(radioParent.querySelectorAll('input[type="radio"]'));
  if (radios.length === 0) return null;
  const options = getRadioOptions(radioParent);
  const label = labelElement.textContent?.trim() || text;
  return {
    type: FIELD_TYPE.RADIOGROUP,
    label,
    required: hasRequiredMarker(radioParent),
    $label: labelElement,
    options,
    $radioParent: radioParent,
    $input: radios.length > 0 ? radios[0] : radioParent
  };
}
function getCheckboxOptions(container) {
  const options = [];
  const checkboxes = container.querySelectorAll('input[type="checkbox"]');
  checkboxes.forEach(checkbox => {
    options.push(checkbox.textContent?.trim() || "");
  });
  return options;
}
function getCheckboxQuestionOptions(checkboxQuestion) {
  const options = [];
  const checkboxes = checkboxQuestion.querySelectorAll('input[type="checkbox"]');
  checkboxes.forEach(node => {
    const checkbox = node;
    const checkboxId = checkbox.id;
    if (checkboxId) {
      const label = document.querySelector(`label[for="${checkboxId}"]`);
      if (label && label.textContent) {
        const labelText = label.textContent.trim();
        if (labelText) options.push(labelText);
      }
    }
    if (!checkboxId || !document.querySelector(`label[for="${checkboxId}"]`)) {
      const checkboxContainer = checkbox.closest(".js-checkbox-container");
      if (checkboxContainer) {
        const controlLabel = checkboxContainer.querySelector("label.js-control-label");
        if (controlLabel && controlLabel.textContent) {
          const controlLabelText = controlLabel.textContent.trim();
          if (controlLabelText && !options.includes(controlLabelText)) options.push(controlLabelText);
        }
      }
    }
  });
  return options;
}
function findLabelElement(element) {
  const elementId = element.id;
  if (elementId) {
    const labelFor = document.querySelector(`label[for="${elementId}"]`);
    if (labelFor) return labelFor;
  }
  const formGroup = element.closest(".js-form-group");
  if (formGroup) {
    const controlLabel = formGroup.querySelector("label.js-control-label");
    if (controlLabel) return controlLabel;
  }
  const areaContainer = element.closest(".js-section-cover-letter, .js-area-container");
  if (areaContainer) {
    const headingSpan = areaContainer.querySelector(".js-area-heading span");
    if (headingSpan && headingSpan.textContent?.trim()) return headingSpan;
    const noHeaderSpan = areaContainer.querySelector(".js-no-header-label-container span");
    if (noHeaderSpan && noHeaderSpan.textContent?.trim()) return noHeaderSpan;
    const spans = Array.from(areaContainer.querySelectorAll("span"));
    for (const span of spans) {
      const spanText = span.textContent?.trim();
      if (spanText && !span.classList.contains("fr-sr-only") && span.offsetParent !== null && element.compareDocumentPosition(span) & Node.DOCUMENT_POSITION_PRECEDING) return span;
    }
  }
  let ancestor = element.parentElement;
  while (ancestor) {
    const controlLabels = Array.from(ancestor.querySelectorAll("label.js-control-label"));
    let closestLabel = null;
    for (const candidateLabel of controlLabels) if (ancestor.contains(candidateLabel) && ancestor.contains(element) && element.compareDocumentPosition(candidateLabel) & Node.DOCUMENT_POSITION_PRECEDING) if (closestLabel) {
      element.compareDocumentPosition(closestLabel);
      element.compareDocumentPosition(candidateLabel);
      if (candidateLabel.compareDocumentPosition(closestLabel) & Node.DOCUMENT_POSITION_FOLLOWING) closestLabel = candidateLabel;
    } else closestLabel = candidateLabel;
    if (closestLabel) return closestLabel;
    ancestor = ancestor.parentElement;
  }
  let sibling = element.previousElementSibling;
  while (sibling) {
    if (sibling.tagName === "LABEL" || sibling.tagName === "SPAN" && sibling.textContent?.trim() && !sibling.classList.contains("fr-sr-only")) return sibling;
    sibling = sibling.previousElementSibling;
  }
  const wrappingLabel = element.closest("label");
  return wrappingLabel || null;
}
async function getSelectOptions(select) {
  const options = [];
  if (select.tagName === "SELECT") Array.from(select.options).forEach(option => {
    if (option.value && option.value !== "") options.push(option.textContent?.trim() || option.value);
  });
  return options;
}
async function getListboxOptions(button) {
  const options = [];
  try {
    const listboxId = button.getAttribute("aria-controls");
    let listbox = null;
    if (listboxId) listbox = document.getElementById(listboxId);
    if (!listbox) {
      const listboxes = document.querySelectorAll('ul[role="listbox"], div[role="listbox"]');
      for (const node of Array.from(listboxes)) {
        const candidateListbox = node as HTMLElement;
        if (candidateListbox.offsetParent !== null) {
          listbox = candidateListbox;
          break;
        }
      }
    }
    if (!(listbox && listbox.offsetParent !== null)) {
      button.click();
      await delay(300);
      if (listboxId) listbox = document.getElementById(listboxId);
      if (!listbox) listbox = document.querySelector('ul[role="listbox"], div[role="listbox"]');
    }
    if (listbox) {
      const optionElements = listbox.querySelectorAll('li[role="option"], div[role="option"], option');
      optionElements.forEach(optionElement => {
        const optionText = optionElement.textContent?.trim();
        if (optionText && optionText !== "") options.push(optionText);
      });
      if (button.getAttribute("aria-expanded") === "true") {
        button.click();
        await delay(100);
      }
    }
  } catch (error) {}
  return options;
}
async function getMultiSelectOptions(multiSelect) {
  const options = [];
  try {
    const optionElements = multiSelect.querySelectorAll('li[role="option"], div[role="option"], option, [class*="option"]');
    optionElements.forEach(optionElement => {
      const optionText = optionElement.textContent?.trim();
      if (optionText && optionText !== "") options.push(optionText);
    });
    if (options.length === 0) {
      const trigger = multiSelect.querySelector('input, button, [role="combobox"]');
      if (trigger) {
        trigger.click();
        await delay(300);
        const openedOptionElements = document.querySelectorAll('li[role="option"], div[role="option"], option, [class*="option"]');
        openedOptionElements.forEach(openedOption => {
          const openedOptionText = openedOption.textContent?.trim();
          if (openedOptionText && openedOptionText !== "") options.push(openedOptionText);
        });
        if (trigger) {
          trigger.click();
          await delay(100);
        }
      }
    }
  } catch (error) {}
  return options;
}
function getFieldType(element) {
  switch (element.tagName) {
    case "INPUT":
      {
        const inputType = element.type.toLowerCase();
        if (inputType === "checkbox") return FIELD_TYPE.CHECKBOX;
        if (inputType === "radio") return FIELD_TYPE.RADIOGROUP;
        return FIELD_TYPE.TEXT;
      }
    case "SELECT":
      return FIELD_TYPE.SELECT;
    default:
      return FIELD_TYPE.TEXT;
  }
}
async function createChildRule(element, label, fieldType) {
  const rule: Record<string, any> = {
    label,
    type: fieldType,
    required: element.required,
    $label: element,
    $input: element
  };
  if (fieldType === FIELD_TYPE.SELECT && element.tagName === "SELECT") {
    const select = element;
    const isDateSelect = isDateSelectField(select, (select.name || "").toLowerCase(), label.toLowerCase());
    if (!isDateSelect) rule.options = await getSelectOptions(select);
  }
  return rule;
}
function buildChildOptions(childRules) {
  return childRules.map(rule => {
    const option: Record<string, any> = {
      type: rule.type,
      label: rule.label
    };
    if ((rule.type === FIELD_TYPE.SELECT || rule.type === FIELD_TYPE.CHECKBOX || rule.type === FIELD_TYPE.RADIOGROUP) && "options" in rule && Array.isArray(rule.options)) {
      const ruleOptions = rule.options;
      if (ruleOptions.length > 0 && typeof ruleOptions[0] === "string") option.options = ruleOptions;
    }
    if (rule.type === FIELD_TYPE.DATE && "description" in rule) option.description = rule.description;
    return option;
  });
}
export async function extractEmploymentRules(containerSelector) {
  const rules = [];
  const container = document.querySelector(containerSelector);
  if (!container) return rules;
  async function extractChildRule(element) {
    const label = getFallbackLabel(element);
    return label ? await createChildRule(element, label, getFieldType(element)) : null;
  }
  const titleInputs = Array.from(container.querySelectorAll('input[name="title"]'));
  if (titleInputs.length === 0) return rules;
  for (let i = 0; i < titleInputs.length; i++) {
    const titleInput = titleInputs[i];
    const employerWrapper = titleInput.closest(".employer_wrapper");
    if (!employerWrapper) continue;
    const employerTitleInputs = Array.from(employerWrapper.querySelectorAll('input[name="title"]'));
    const positionIndex = employerTitleInputs.indexOf(titleInput);
    employerTitleInputs.length;
    const experienceRow = titleInput.closest(".js-experience-row");
    if (!experienceRow) continue;
    const children = [];
    const processedElements = new Set();
    const rowFields = Array.from(experienceRow.querySelectorAll("input, select, textarea"));
    for (const rowField of rowFields) {
      if (processedElements.has(rowField)) continue;
      const childRule = await extractChildRule(rowField);
      if (childRule) {
        children.push(childRule);
        processedElements.add(rowField);
      }
    }
    if (positionIndex === 0) {
      const employerFields = Array.from(employerWrapper.querySelectorAll("input, select, textarea")).filter(candidate => {
        const candidateName = candidate.getAttribute("name")?.toLowerCase() || "";
        return candidateName.includes("employer") || candidateName.includes("company");
      });
      for (const employerField of employerFields) {
        if (processedElements.has(employerField)) continue;
        const employerRule = await extractChildRule(employerField);
        if (employerRule) {
          children.unshift(employerRule);
          processedElements.add(employerField);
        }
      }
    }
    if (children.length === 0) continue;
    const options = buildChildOptions(children);
    const isRequired = children.some(child => child.required);
    const employmentRule = {
      label: "Employment",
      children,
      required: isRequired,
      type: FIELD_TYPE.EMPLOYMENT,
      options
    };
    rules.push(employmentRule);
  }
  return rules;
}
export async function extractEducationRules(containerSelector) {
  const rules = [];
  const container = document.querySelector(containerSelector);
  if (!container) return rules;
  async function extractChildRule(element) {
    let label = getFallbackLabel(element);
    if (element.tagName === "SELECT") {
      const select = element;
      const selectName = select.name?.toLowerCase() || "";
      if (selectName.includes("graduation_date") || selectName.includes("graduation")) label = "End";else if (selectName.includes("degree_id") || selectName.includes("degree") && !selectName.includes("major")) label = "Degree";
    }
    if (element.tagName === "INPUT") {
      const input = element;
      const inputName = input.name?.toLowerCase() || "";
      if (inputName.includes("school")) label = "School";else if (inputName.includes("major")) label = "Major";
    }
    return label ? await createChildRule(element, label, getFieldType(element)) : null;
  }
  const educationRows = Array.from(container.querySelectorAll('[data-context="education-row"]'));
  if (educationRows.length === 0) return rules;
  for (let i = 0; i < educationRows.length; i++) {
    const educationRow = educationRows[i];
    const rowFields = educationRow.querySelectorAll("input, select, textarea");
    const children = [];
    for (const node of rowFields) {
      const rowField = node;
      if (!isFieldVisible(rowField)) continue;
      const childRule = await extractChildRule(rowField);
      if (childRule) children.push(childRule);
    }
    if (children.length === 0) continue;
    const options = buildChildOptions(children);
    const isRequired = children.some(child => child.required);
    const educationRule = {
      label: "Education",
      children,
      required: isRequired,
      type: FIELD_TYPE.EDUCATION,
      options
    };
    rules.push(educationRule);
  }
  return rules;
}
export async function getFormSnapshot() {
  const snapshot: Record<string, any> = {};
  const fields = document.querySelectorAll("input, select, textarea");
  const processedElements = new Set();
  const processedCheckboxQuestions = new Set();
  for (const node of fields) {
    const element = node as any;
    if (element.closest(".js-area-container.experience") || element.closest(".js-area-container.education")) continue;
    const elementId = element.id ?? "";
    const elementName = element.name ?? "";
    const isSource = isSourceField(String(elementId), String(elementName));
    if (!isSource && element.closest("#source_referral, .referral-source") || isSource && !isAncestorChainVisible(element)) continue;
    const isInQuestionsSection = element.closest(".js-section-questions") !== null;
    if (!isInQuestionsSection && !isSource && !isFieldVisible(element)) continue;
    if (isInQuestionsSection) {
      const otherFieldContainer = element.closest('[data-context="custom-question-mc-details"], .js-oneline-textfield-for-multiple-choice-container');
      const isOtherField = element.classList.contains("js-other-field") || !!otherFieldContainer;
      if (isOtherField) {
        const isHiddenByClass = otherFieldContainer?.classList.contains("hide") || element.classList.contains("hide") || element.closest(".hide") !== null || otherFieldContainer && otherFieldContainer.closest(".hide") !== null;
        const isHiddenByStyle = otherFieldContainer && window.getComputedStyle(otherFieldContainer).display === "none" || window.getComputedStyle(element).display === "none";
        if (isHiddenByClass || isHiddenByStyle || !isFieldVisible(element)) continue;
      }
    }
    if (isInQuestionsSection && element.tagName === "INPUT" && element.type === "checkbox") {
      const checkboxQuestion = element.closest('.js-checkbox-question[data-candidate-question-type="checkbox"]');
      if (checkboxQuestion) {
        if (processedCheckboxQuestions.has(checkboxQuestion)) continue;
        processedCheckboxQuestions.add(checkboxQuestion);
        const questionColumn = checkboxQuestion.closest('.js-col-md-6[data-context="custom-question-col"]');
        const questionLabelElement = questionColumn?.querySelector("label.js-control-label");
        const questionLabel = questionLabelElement?.textContent?.trim() || getFieldLabelText(element) || "";
        if (!questionLabel) continue;
        const checkedLabels = [];
        const checkboxes = Array.from(checkboxQuestion.querySelectorAll('input[type="checkbox"]'));
        for (const checkbox of checkboxes) {
          if (!checkbox.checked) continue;
          const checkboxId = checkbox.id;
          let checkboxLabel = "";
          if (checkboxId) {
            const checkboxLabelElement = document.querySelector(`label[for="${checkboxId}"]`);
            checkboxLabel = checkboxLabelElement?.textContent?.trim() || "";
          }
          if (!checkboxLabel) checkboxLabel = checkbox.value || "";
          if (checkboxLabel) checkedLabels.push(checkboxLabel);
        }
        if (checkedLabels.length > 0) snapshot[questionLabel] = checkedLabels.join(", ");
        continue;
      }
      const singleQuestionColumn = element.closest('.js-col-md-6[data-context="custom-question-col"]');
      const singleLabelElement = singleQuestionColumn?.querySelector("label.js-control-label");
      const singleLabel = singleLabelElement?.textContent?.trim() || getFieldLabelText(element) || "";
      if (singleLabel) {
        const singleCheckbox = element as HTMLInputElement;
        let singleCheckboxLabel = "";
        if (singleCheckbox.id) {
          const singleCheckboxLabelElement = document.querySelector(`label[for="${singleCheckbox.id}"]`);
          singleCheckboxLabel = singleCheckboxLabelElement?.textContent?.trim() || "";
        }
        snapshot[singleLabel] = singleCheckbox.checked ? singleCheckboxLabel || "Yes" : "No";
        processedElements.add(element);
        continue;
      }
    }
    if (processedElements.has(element)) continue;
    const label = getFieldLabelText(element);
    if (!label) continue;
    const value = getFieldValue(element);
    if (value) {
      if (snapshot[label] !== undefined && snapshot[label] !== value) {
        const fieldName = element.name;
        if (fieldName) {
          const labelWithName = `${label} (${fieldName})`;
          snapshot[labelWithName] = value;
        } else {
          const fieldId = element.id;
          if (fieldId) snapshot[`${label} (${fieldId})`] = value;else snapshot[label] = value;
        }
      } else snapshot[label] = value;
    }
    processedElements.add(element);
  }
  const experienceContainer = document.querySelector(".js-area-container.experience[data-display='form']") || document.querySelector(".js-area-container.experience[data-display='preview']") || document.querySelector(".js-area-container.experience");
  if (experienceContainer) {
    const titleInputs = Array.from(experienceContainer.querySelectorAll('input[name="title"]'));
    const employmentEntries = [];
    for (let i = 0; i < titleInputs.length; i++) {
      const titleInput = titleInputs[i];
      const employerWrapper = titleInput.closest(".employer_wrapper");
      if (!employerWrapper) continue;
      const experienceRow = titleInput.closest(".js-experience-row");
      if (!experienceRow) continue;
      const employerTitleInputs = Array.from(employerWrapper.querySelectorAll('input[name="title"]'));
      const positionIndex = employerTitleInputs.indexOf(titleInput);
      const employmentEntry = {};
      const processedRowFields = new Set();
      const rowFields = Array.from(experienceRow.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea"));
      for (const rowField of rowFields) {
        if (processedRowFields.has(rowField)) continue;
        let rowFieldLabel = getFallbackLabel(rowField);
        const rowFieldName = rowField.name?.toLowerCase() || "";
        if (rowFieldName.includes("title")) rowFieldLabel = "Title";else if (rowFieldName.includes("position_start_date") || rowFieldName.includes("start") && !rowFieldName.includes("end")) rowFieldLabel = "Start";else if (rowFieldName.includes("position_end_date") || rowFieldName.includes("end") && !rowFieldName.includes("start")) rowFieldLabel = "End";
        if (rowFieldLabel) {
          const rowFieldValue = getFieldValue(rowField);
          if (rowFieldValue) employmentEntry[rowFieldLabel] = rowFieldValue;
        }
        processedRowFields.add(rowField);
      }
      if (positionIndex === 0) {
        const employerFields = Array.from(employerWrapper.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("input, select, textarea")).filter(candidate => {
          const candidateName = candidate.getAttribute("name")?.toLowerCase() || "";
          return candidateName.includes("employer") || candidateName.includes("company");
        });
        for (const employerField of employerFields) {
          if (processedRowFields.has(employerField)) continue;
          let employerLabel = getFallbackLabel(employerField);
          const employerFieldName = employerField.name?.toLowerCase() || "";
          if (employerFieldName.includes("employer") || employerFieldName.includes("company")) employerLabel = "Employer";
          if (employerLabel) {
            const employerValue = getFieldValue(employerField);
            if (employerValue) employmentEntry[employerLabel] = employerValue;
          }
          processedRowFields.add(employerField);
        }
      }
      if (Object.keys(employmentEntry).length > 0) employmentEntries.push(employmentEntry);
    }
    if (employmentEntries.length > 0) snapshot.employment = employmentEntries;
  }
  const educationPreview = document.querySelector('.js-area-container.education[data-display="preview"]');
  const educationForm = document.querySelector('.js-area-container.education[data-display="form"]');
  const findEducationRows = educationContainer => {
    const contextRows = Array.from(educationContainer.querySelectorAll('[data-context="education-row"]'));
    if (contextRows.length > 0) return contextRows;
    const classRows = Array.from(educationContainer.querySelectorAll(".js-education-row, .education-row, .education_row, .edu-row, .edu_row"));
    if (classRows.length > 0) return classRows;
    const namedFields = Array.from(educationContainer.querySelectorAll("input[name], select[name], textarea[name]"));
    const rowSet = new Set();
    for (const namedField of namedFields) {
      const namedFieldName = namedField.name?.toLowerCase?.() || "";
      if (!namedFieldName.includes("school") && !namedFieldName.includes("major") && !namedFieldName.includes("degree") && !namedFieldName.includes("graduation") && !namedFieldName.includes("education")) continue;
      const rowElement = namedField.closest("[data-context]") || namedField.closest(".js-form-row, .js-row, .row") || namedField.closest("li, tr, fieldset");
      if (rowElement) rowSet.add(rowElement);
    }
    return rowSet.size > 0 ? Array.from(rowSet) : [educationContainer];
  };
  const readEducationFromForm = formContainer => {
    if (!formContainer) return [];
    const educationEntries = [];
    for (const educationRow of findEducationRows(formContainer)) {
      const educationFields = educationRow.querySelectorAll("input, select, textarea");
      const educationEntry: Record<string, any> = {};
      for (const educationNode of educationFields) {
        const educationField = educationNode;
        if (educationField.tagName === "INPUT" && educationField.type === "hidden") continue;
        let educationLabel = getFallbackLabel(educationField);
        const educationFieldName = educationField.name?.toLowerCase() || "";
        if (educationField.tagName === "SELECT") {
          if (educationFieldName.includes("graduation_date") || educationFieldName.includes("graduation")) educationLabel = "End";else if (educationFieldName.includes("degree_id") || educationFieldName.includes("degree") && !educationFieldName.includes("major")) educationLabel = "Degree";
        } else if (educationField.tagName === "INPUT") if (educationFieldName.includes("school")) educationLabel = "School";else if (educationFieldName.includes("major")) educationLabel = "Major";
        const educationValue = getFieldValue(educationField);
        if (educationLabel && educationValue) educationEntry[educationLabel] = educationValue;
      }
      if (typeof educationEntry.School === "string" && educationEntry.School.trim()) educationEntries.push(educationEntry);
    }
    return educationEntries;
  };
  const readEducationFromPreview = previewContainer => {
    if (!previewContainer) return [];
    const previewEntries = [];
    const previewRows = Array.from(previewContainer.querySelectorAll('.js-row[data-context="area-content"]'));
    for (const previewRow of previewRows) {
      const previewEntry: Record<string, any> = {};
      const yearMatch = (previewRow.textContent?.trim() || "").match(/\b(19|20)\d{2}\b/);
      if (yearMatch) previewEntry.End = yearMatch[0];
      const schoolName = previewRow.querySelector("strong")?.textContent?.trim() || "";
      if (schoolName) previewEntry.School = schoolName;
      const degreeText = previewRow.querySelector(".js-form-group")?.textContent?.replace(/\s+/g, " ").trim() || "";
      if (degreeText) {
        const degreeMatch = degreeText.match(/^(.*?)\s+in\s+(.*)$/i);
        if (degreeMatch) {
          const degree = degreeMatch[1]?.trim();
          const major = degreeMatch[2]?.trim();
          if (degree) previewEntry.Degree = degree;
          if (major) previewEntry.Major = major;
        } else previewEntry.Degree = degreeText;
      }
      if (Object.keys(previewEntry).length > 0) previewEntries.push(previewEntry);
    }
    return previewEntries;
  };
  const educationArea = document.querySelector(".js-area-container.education");
  const formEducation = readEducationFromForm(educationForm || (educationArea?.getAttribute("data-display") !== "preview" ? educationArea : null));
  const education = formEducation.length > 0 ? formEducation : readEducationFromPreview(educationPreview || (educationArea?.getAttribute("data-display") === "preview" ? educationArea : null));
  if (education.length > 0) snapshot.education = education;
  return snapshot;
}
function extractRadioSectionRule(section, defaultLabel, radioSelector) {
  if (!section) return null;
  let labelElement = null;
  if (!(labelElement = section.querySelector("span.js-required"))) labelElement = section.querySelector(".js-area-heading .js-required");
  if (!labelElement) labelElement = section.querySelector(".js-area-heading");
  if (!labelElement) labelElement = section.querySelector("strong");
  const radioParent = section.querySelector(radioSelector);
  if (!radioParent) return null;
  const radios = Array.from(radioParent.querySelectorAll('input[type="radio"]'));
  if (radios.length === 0) return null;
  const options = [];
  radios.forEach(radio => {
    let optionText = null;
    const radioId = radio.id;
    if (radioId) {
      const labelFor = radioParent.querySelector(`label[for="${radioId}"]`) || document.querySelector(`label[for="${radioId}"]`);
      if (labelFor && labelFor.textContent) optionText = labelFor.textContent.trim();
    }
    if (!optionText && radio.nextElementSibling?.nodeType === Node.ELEMENT_NODE) {
      const nextSibling = radio.nextElementSibling;
      if (nextSibling.tagName === "LABEL" && nextSibling.textContent) optionText = nextSibling.textContent.trim();
    }
    if (!optionText) {
      const radioWrapper = radio.closest(".js-row, .js-col-md-12, div");
      if (radioWrapper) {
        const wrapperLabel = radioWrapper.querySelector(`label[for="${radioId}"]`) || radioWrapper.querySelector("label");
        if (wrapperLabel && wrapperLabel.textContent) optionText = wrapperLabel.textContent.trim();
      }
    }
    if (optionText && !options.includes(optionText)) options.push(optionText);
  });
  let label = defaultLabel;
  if (labelElement) {
    if (labelElement.tagName === "SPAN" && labelElement.classList.contains("js-required")) label = labelElement.textContent?.trim() || defaultLabel;else {
      const requiredSpan = labelElement.querySelector("span.js-required");
      label = requiredSpan ? requiredSpan.textContent?.trim() || defaultLabel : labelElement.textContent?.trim() || defaultLabel;
    }
  }
  return {
    type: FIELD_TYPE.RADIOGROUP,
    label,
    required: hasRequiredMarker(section),
    $label: labelElement || section,
    options,
    $radioParent: radioParent,
    $input: radios.length > 0 ? radios[0] : radioParent
  };
}
function extractGenderRule(form) {
  const genderSection = form.querySelector(EEO_SELECTORS.gender);
  return genderSection ? extractRadioSectionRule(genderSection, "Gender", '[data-context-invalidate="gender_id"]') : null;
}
function extractRaceRule(form) {
  const raceSection = form.querySelector(EEO_SELECTORS.race);
  return raceSection ? extractRadioSectionRule(raceSection, "Race/Ethnic Identification", '[data-context-invalidate="race_id"]') : null;
}
function extractProtectedVeteranRule(form) {
  const veteranRadioParent = form.querySelector(EEO_SELECTORS.protectedVeteran);
  if (!veteranRadioParent) return null;
  const listItem = veteranRadioParent.closest("li");
  const section = veteranRadioParent.closest(".js-fieldset") || listItem?.closest(".js-fieldset") || veteranRadioParent.closest(".js-area-container") || listItem;
  if (!section) return null;
  let label = "Protected Veteran";
  if (listItem) {
    const listItemClone = listItem.cloneNode(true);
    const clonedRadioParent = listItemClone.querySelector(EEO_SELECTORS.protectedVeteran);
    if (clonedRadioParent) clonedRadioParent.remove();
    label = (listItemClone.textContent?.trim() || "").replace(/\s+/g, " ").trim() || label;
  }
  const rule = extractRadioSectionRule(section, label, EEO_SELECTORS.protectedVeteran);
  if (rule && listItem && label !== "Protected Veteran") {
    rule.label = label;
    rule.$label = listItem;
  }
  return rule;
}
function extractDisabilityRule(form) {
  const disabilitySection = form.querySelector(EEO_SELECTORS.disability) || form.querySelector(EEO_SELECTORS.disabilityRadio)?.closest(".js-area-container");
  if (!disabilitySection) return null;
  const rule = extractRadioSectionRule(disabilitySection, "How do I know if I have a disability?", EEO_SELECTORS.disabilityRadio);
  if (rule) {
    const questionElement = Array.from(disabilitySection.querySelectorAll("*")).find(element => (element.textContent || "").includes("How do I know if I have a disability?"));
    if (questionElement) {
      rule.label = "How do I know if I have a disability?";
      rule.$label = questionElement;
    }
  }
  return rule;
}
function extractFullNameRule(form) {
  const fullNameInput = form.querySelector(EEO_SELECTORS.fullName);
  if (!fullNameInput) return null;
  let labelElement = null;
  let label = "Your Name";
  const inputRow = fullNameInput.closest(".js-row");
  if (inputRow) {
    let sibling = inputRow.previousElementSibling;
    while (sibling) {
      const siblingText = sibling.textContent?.trim() || "";
      if (siblingText === "Your Name" || siblingText.includes("Your Name") && siblingText.length < 50) {
        const labelContainer = sibling.querySelector(".js-col-md-12, div") || sibling;
        labelElement = labelContainer;
        label = labelContainer.textContent?.trim() || "Your Name";
        break;
      }
      sibling = sibling.previousElementSibling;
    }
  }
  if (!labelElement) {
    const section = fullNameInput.closest(".js-fieldset, .js-area-container");
    if (section) for (const row of Array.from(section.querySelectorAll(".js-row, div"))) {
      const rowText = row.textContent?.trim() || "";
      if ((rowText === "Your Name" || rowText.includes("Your Name") && rowText.length < 50) && row.compareDocumentPosition(fullNameInput) & Node.DOCUMENT_POSITION_FOLLOWING) {
        labelElement = row;
        label = rowText;
        break;
      }
    }
  }
  const isRequired = fullNameInput.hasAttribute("required") || fullNameInput.getAttribute("aria-required") === "true" || labelElement?.querySelector(".js-required, [required]") !== null;
  return {
    label,
    type: FIELD_TYPE.TEXT,
    required: isRequired,
    $input: fullNameInput,
    $label: labelElement || fullNameInput.closest(".js-form-group") || fullNameInput
  };
}
export async function extractIframeFormRules() {
  const eeoForm = document.querySelector("form#eeoOfccpForm");
  if (!eeoForm) return [];
  const rules = [];
  const genderRule = extractGenderRule(eeoForm);
  if (genderRule) rules.push(genderRule);
  const raceRule = extractRaceRule(eeoForm);
  if (raceRule) rules.push(raceRule);
  const veteranRule = extractProtectedVeteranRule(eeoForm);
  if (veteranRule) rules.push(veteranRule);
  const disabilityRule = extractDisabilityRule(eeoForm);
  if (disabilityRule) rules.push(disabilityRule);
  const fullNameRule = extractFullNameRule(eeoForm);
  if (fullNameRule) rules.push(fullNameRule);
  return rules;
}

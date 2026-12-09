import { FIELD_TYPE } from "../../constants/core-enums";
import { FORM_FIELD_SELECTOR, DOCUMENT_FIELD_SELECTOR } from "../../constants/sites/personio";
function normalizeWhitespace(text) {
  return (text || "").replace(/\s+/g, " ").trim();
}
function cleanLabelText(text) {
  return normalizeWhitespace(text).replace(/\s*\*+\s*/g, " ").replace(/\(\s*(required|erforderlich)\s*\)/gi, "").replace(/\s+/g, " ").trim();
}
function stripAsterisks(text) {
  return normalizeWhitespace(text).replace(/\s*\*+\s*/g, " ").trim();
}
function getDocumentLabel(wrapper) {
  const labelledById = wrapper.getAttribute("aria-labelledby")?.trim() || "";
  const labelElement = labelledById && document.getElementById(labelledById) || wrapper.querySelector('[class*="documentCategoryLabel"]');
  return cleanLabelText(labelElement?.textContent);
}
function getUploadedFileName(wrapper) {
  const uploadedList = wrapper.querySelector("[class*='uploadedFilesList'], [role='list'][aria-label*='Uploaded files']");
  const fileNameElement = uploadedList?.querySelector("[class*='uploadedFileName']") || wrapper.querySelector("[class*='uploadedFileName']");
  return normalizeWhitespace(fileNameElement?.textContent);
}
export function getPersonioFileSnapshots() {
  const snapshots = {};
  const wrappers = Array.from(document.querySelectorAll(DOCUMENT_FIELD_SELECTOR));
  for (const wrapper of wrappers) {
    const fileInput = wrapper.querySelector('input[type="file"]');
    const label = getDocumentLabel(wrapper);
    const fileName = getUploadedFileName(wrapper);
    if (fileInput && label && fileName) snapshots[label] = fileName;
  }
  return snapshots;
}
function getNameAttribute(element) {
  return cleanLabelText(element.getAttribute("name"));
}
function isVisible(element) {
  if (!(element instanceof HTMLElement) || element.getAttribute("aria-hidden") === "true" || element.hidden || element.closest("[aria-hidden='true'], [hidden]") || window.getComputedStyle(element).visibility === "hidden") return false;
  for (let node = element; node; node = node.parentElement) if (window.getComputedStyle(node).display === "none") return false;
  return true;
}
function isFillableField(field) {
  return !(!(field instanceof HTMLInputElement) && !(field instanceof HTMLTextAreaElement) && !(field instanceof HTMLSelectElement) || field.disabled || field.matches(":disabled") || field instanceof HTMLInputElement && ["hidden", "file", "submit", "button", "reset", "image"].includes(field.type)) && isVisible(field);
}
function findMainForm() {
  const forms = Array.from(document.querySelectorAll("form")).filter(isVisible);
  let bestForm = null;
  let bestScore = -1;
  for (const form of forms) {
    const fieldCount = Array.from(form.querySelectorAll(FORM_FIELD_SELECTOR)).filter(isFillableField).length;
    const labelCount = Array.from(form.querySelectorAll("label, legend")).filter(isVisible).length;
    const score = 10 * fieldCount + labelCount;
    if (score > bestScore) {
      bestScore = score;
      bestForm = form;
    }
  }
  return bestForm || document.body;
}
function getAriaLabelledByText(element) {
  const labelIds = (element.getAttribute("aria-labelledby") || "").split(/\s+/).filter(Boolean);
  return normalizeWhitespace(labelIds.map(labelId => document.getElementById(labelId)).filter(isVisible).map(labelElement => labelElement.textContent).join(" "));
}
function isMeaningfulLabel(text) {
  return !!text && !/^(select|choose|option|yes|no|upload|browse)$/i.test(text);
}
function findFieldContainer(field, root) {
  const maxFieldCount = field instanceof HTMLInputElement && ["radio", "checkbox"].includes(field.type) ? 12 : 4;
  let current = field.parentElement;
  let fallbackContainer = field.parentElement || root;
  while (current && current !== root && current !== document.body) {
    const idAndClass = `${current.id} ${current.className}`;
    const fieldCount = Array.from(current.querySelectorAll(FORM_FIELD_SELECTOR)).filter(isFillableField).length;
    const hasLabel = !!current.querySelector("label, legend");
    const looksLikeFieldWrapper = /field|form|question|group|row|item|control|wrapper|input/i.test(idAndClass);
    if (hasLabel || looksLikeFieldWrapper) fallbackContainer = current;
    if ((hasLabel || looksLikeFieldWrapper) && fieldCount <= maxFieldCount) return current;
    current = current.parentElement;
  }
  return fallbackContainer;
}
function findLabelFor(root, fieldId) {
  if (!fieldId) return null;
  const label = root.querySelector(`label[for="${CSS.escape(fieldId)}"]`);
  return isVisible(label) ? label : null;
}
function findDirectLabel(field, container) {
  const fieldId = field.id;
  const forLabel = findLabelFor(container, fieldId) || findLabelFor(document, fieldId);
  if (forLabel) return forLabel;
  const wrappingLabel = field.closest("label");
  return isVisible(wrappingLabel) ? wrappingLabel : null;
}
function findFieldLabelElement(field, container) {
  const directLabel = findDirectLabel(field, container);
  if (directLabel) return directLabel;
  const legend = container.querySelector("legend");
  if (isVisible(legend)) return legend;
  const candidates = Array.from(container.querySelectorAll("label, legend, h1, h2, h3, h4, h5, h6, p, span, div")).filter(candidate => {
    if (!isVisible(candidate) || candidate.contains(field) && candidate.tagName !== "LABEL") return false;
    const candidateText = cleanLabelText(candidate.textContent);
    return isMeaningfulLabel(candidateText);
  });
  return candidates[0] || null;
}
function findGroupLabelElement(field) {
  let ancestor = field.parentElement;
  while (ancestor && ancestor !== document.body) {
    const labelledBy = ancestor.getAttribute("aria-labelledby");
    if (labelledBy) {
      const labelIds = labelledBy.split(/\s+/).filter(Boolean);
      for (const labelId of labelIds) {
        const labelElement = document.getElementById(labelId);
        if (isVisible(labelElement)) return labelElement;
      }
    }
    const legend = ancestor.querySelector(":scope > legend");
    if (isVisible(legend)) return legend;
    ancestor = ancestor.parentElement;
  }
  return null;
}
function getFieldLabel(field, container) {
  const directLabel = findDirectLabel(field, container);
  const directLabelText = cleanLabelText(directLabel?.textContent);
  const groupLabelText = cleanLabelText(findGroupLabelElement(field)?.textContent);
  const nameAttribute = getNameAttribute(field);
  if (directLabelText) return groupLabelText && /^(first|last|middle)$/i.test(directLabelText) && /name/i.test(groupLabelText) ? `${directLabelText} ${groupLabelText}` : /^first$/i.test(directLabelText) && /first_?name/i.test(nameAttribute) ? "First Name" : /^last$/i.test(directLabelText) && /last_?name/i.test(nameAttribute) ? "Last Name" : directLabelText;
  const ariaLabel = cleanLabelText(field.getAttribute("aria-label"));
  if (ariaLabel && isMeaningfulLabel(ariaLabel)) return ariaLabel;
  const ariaLabelledByText = cleanLabelText(getAriaLabelledByText(field));
  if (ariaLabelledByText && isMeaningfulLabel(ariaLabelledByText)) return ariaLabelledByText;
  const labelElement = findFieldLabelElement(field, container);
  return cleanLabelText(labelElement?.textContent);
}
function isFieldRequired(field, labelElement, container) {
  if (field.hasAttribute("required") || field.getAttribute("aria-required") === "true") return true;
  const labelTexts = [labelElement?.textContent, findGroupLabelElement(field)?.textContent, findFieldLabelElement(field, container)?.textContent, container.textContent];
  return labelTexts.some(text => /\*|\(\s*(required|erforderlich)\s*\)/i.test(text || ""));
}
function getOptionLabel(optionInput, container) {
  const forLabelText = stripAsterisks((findLabelFor(container, optionInput.id) || findLabelFor(document, optionInput.id))?.textContent);
  if (forLabelText) return forLabelText;
  const wrappingLabelText = stripAsterisks(optionInput.closest("label")?.textContent);
  if (wrappingLabelText) return wrappingLabelText;
  const ariaLabel = stripAsterisks(optionInput.getAttribute("aria-label"));
  return ariaLabel || stripAsterisks(optionInput.value);
}
function getGroupLabel(inputs, container) {
  const groupLabelElement = findGroupLabelElement(inputs[0]);
  const groupLabelText = cleanLabelText(groupLabelElement?.textContent);
  if (groupLabelElement && groupLabelText) return {
    label: groupLabelText,
    $label: groupLabelElement
  };
  const optionLabels = inputs.map(input => getOptionLabel(input, container));
  const legend = container.querySelector("legend");
  const legendText = cleanLabelText(legend?.textContent);
  if (legendText) return {
    label: legendText,
    $label: legend
  };
  const candidates = Array.from(container.querySelectorAll("label, h1, h2, h3, h4, h5, h6, p, span, div")).filter(isVisible);
  for (const candidate of candidates) {
    const candidateText = cleanLabelText(candidate.textContent);
    if (candidateText && (!optionLabels.includes(candidateText) || !(inputs.length > 1))) return {
      label: candidateText,
      $label: candidate
    };
  }
  const firstOptionLabel = optionLabels[0];
  return firstOptionLabel ? {
    label: firstOptionLabel,
    $label: container
  } : null;
}
function getChoiceGroup(field, root) {
  const container = findFieldContainer(field, root);
  const inputType = field.type;
  const inputs = Array.from(container.querySelectorAll(`input[type="${inputType}"]`)).filter(input => isFillableField(input));
  const groupKey = field.name || field.id;
  const group = groupKey && inputs.some(input => input.name === groupKey || input.id === groupKey) ? inputs.filter(input => input.name === groupKey || input.id === groupKey) : inputs;
  return {
    container,
    group
  };
}
function buildTextRule(field, root) {
  const container = findFieldContainer(field, root);
  const nameAttribute = field.getAttribute("name")?.toLowerCase() || "";
  const label = nameAttribute === "first_name" ? "First Name" : nameAttribute === "last_name" ? "Last Name" : getFieldLabel(field, container);
  if (!label) return null;
  const labelElement = findFieldLabelElement(field, container) || container;
  const required = isFieldRequired(field, labelElement, container);
  return {
    type: FIELD_TYPE.TEXT,
    label,
    required,
    $input: field,
    $label: labelElement
  };
}
function buildSelectRule(select, root) {
  const container = findFieldContainer(select, root);
  const label = getFieldLabel(select, container);
  if (!label) return null;
  const labelElement = findFieldLabelElement(select, container) || container;
  const options = Array.from(select.options).filter(option => !option.disabled && !option.closest("optgroup[disabled]")).map(option => stripAsterisks(option.textContent)).filter(optionText => optionText && !/^(select|please select)$/i.test(optionText));
  return {
    type: select.multiple ? FIELD_TYPE.MULTI_SELECT : FIELD_TYPE.SELECT,
    label,
    required: isFieldRequired(select, labelElement, container),
    $input: select,
    $label: labelElement,
    options
  };
}
function buildChoiceRule(field, root) {
  const {
    container,
    group
  } = getChoiceGroup(field, root);
  const inputType = field.type;
  if (group.length === 0) return null;
  const groupLabel = getGroupLabel(group, container);
  if (!groupLabel?.label) return null;
  const options = group.map(input => getOptionLabel(input, container)).filter(Boolean);
  return inputType === "radio" ? {
    type: FIELD_TYPE.RADIOGROUP,
    label: groupLabel.label,
    required: group.some(input => isFieldRequired(input, groupLabel.$label, container)),
    $input: group[0],
    $label: groupLabel.$label,
    $radioParent: container,
    options
  } : {
    type: FIELD_TYPE.CHECKBOX,
    label: groupLabel.label,
    required: group.some(input => isFieldRequired(input, groupLabel.$label, container)),
    $checkboxs: group,
    $input: group[0],
    $label: groupLabel.$label,
    options
  };
}
export async function extractRules() {
  const form = findMainForm();
  const fields = Array.from(form.querySelectorAll(FORM_FIELD_SELECTOR)).filter(isFillableField);
  const rules = [];
  const processedFields = new Set();
  for (const field of fields) if (!processedFields.has(field)) {
    if (field instanceof HTMLInputElement && ["radio", "checkbox"].includes(field.type)) {
      const choiceRule = buildChoiceRule(field, form);
      if (choiceRule) {
        const {
          group
        } = getChoiceGroup(field, form);
        group.forEach(input => processedFields.add(input));
        rules.push(choiceRule);
      }
      continue;
    }
    if (field instanceof HTMLSelectElement) {
      const selectRule = buildSelectRule(field, form);
      if (selectRule) {
        processedFields.add(field);
        rules.push(selectRule);
      }
      continue;
    }
    if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) {
      const textRule = buildTextRule(field, form);
      if (textRule) {
        processedFields.add(field);
        rules.push(textRule);
      }
    }
  }
  return rules;
}
function getSelectedOptionText(select) {
  const selectedOption = select.options[select.selectedIndex] || Array.from(select.options).find(option => option.selected);
  return stripAsterisks(selectedOption?.textContent || select.value);
}
function getRuleValue(rule) {
  if (rule.type === FIELD_TYPE.CHECKBOX) {
    const checkboxes = rule.$checkboxs.filter(checkbox => checkbox instanceof HTMLInputElement);
    const checkedLabels = checkboxes.map((checkbox, index) => checkbox.checked ? stripAsterisks(rule.options?.[index] || "") : "").filter(Boolean);
    return checkedLabels.length === 0 ? "" : checkedLabels.length === 1 ? checkedLabels[0] : checkedLabels;
  }
  if (rule.type === FIELD_TYPE.RADIOGROUP) {
    const groupName = rule.$input?.name;
    const checkedRadio = Array.from(rule.$radioParent.querySelectorAll('input[type="radio"]:checked')).find(radio => !groupName || radio.name === groupName);
    return checkedRadio ? getOptionLabel(checkedRadio, rule.$radioParent) : "";
  }
  return rule.type === FIELD_TYPE.MULTI_SELECT ? Array.from(rule.$input.selectedOptions).map(option => stripAsterisks(option.textContent)).filter(Boolean) : rule.type === FIELD_TYPE.SELECT ? getSelectedOptionText(rule.$input) : rule.type === FIELD_TYPE.TEXT && rule.$input.value || "";
}
export async function getFormSnapshot() {
  const rules = await extractRules();
  const snapshot = {};
  for (const rule of rules) snapshot[rule.label] = getRuleValue(rule);
  Object.assign(snapshot, getPersonioFileSnapshots());
  return snapshot;
}

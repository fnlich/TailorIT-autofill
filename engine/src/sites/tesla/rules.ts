import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNode, getOrderedNodes } from "../../core/xpath";
import { isEmpty } from "../../utils/lang";
import { EEO_DISCLOSURE_LABEL, DATE_FORMAT, FORM_SELECTOR, HIDDEN_CONTAINER_SELECTOR } from "../../constants/sites/tesla";
function escapeAttributeValue(value) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}
export function isTeslaActiveFormControl(element) {
  if (!element.isConnected || !element.closest(FORM_SELECTOR) || element.closest(HIDDEN_CONTAINER_SELECTOR) || element.matches('input[type="hidden"], input[type="file"]')) return false;
  const isChoiceInput = element.matches('input[type="checkbox"], input[type="radio"]');
  const visibilityTarget = isChoiceInput ? element.parentElement : element;
  if (!visibilityTarget) return false;
  const isHiddenVisibility = style => style.visibility === "hidden" || style.visibility === "collapse";
  if (isHiddenVisibility(getComputedStyle(visibilityTarget))) return false;
  for (let node = visibilityTarget; node; node = node.parentElement) if (getComputedStyle(node).display === "none") return false;
  return true;
}
function getActiveFormControls() {
  return Array.from(document.querySelectorAll(`${FORM_SELECTOR} :is(input, select, textarea)`)).filter(isTeslaActiveFormControl);
}
function getGroupedInputs(input, inputType) {
  const inputName = input.getAttribute("name");
  if (!inputName) return [input];
  const groupContainer = (inputType === "radio" ? input.closest(".tds-form-input-group") : null) || input.closest(FORM_SELECTOR);
  return groupContainer ? Array.from(groupContainer.querySelectorAll(`input[type="${inputType}"][name="${escapeAttributeValue(inputName)}"]`)).filter(isTeslaActiveFormControl) : [];
}
function getOptionLabel(input) {
  const forLabel = input.id ? document.querySelector(`label[for="${escapeAttributeValue(input.id)}"]`) : null;
  const siblingElement = input.nextElementSibling || input.parentElement?.nextElementSibling;
  const getIsolatedText = container => {
    if (!container) return "";
    const controls = Array.from(container.querySelectorAll("input, select, textarea"));
    if (controls.some(control => control !== input) || container.querySelectorAll("label").length > 1) return "";
    const clone = container.cloneNode(true);
    clone.querySelectorAll("input, select, textarea").forEach(nestedControl => nestedControl.remove());
    return clone.textContent?.trim() || "";
  };
  return getIsolatedText(forLabel) || getIsolatedText(input.closest("label")) || getIsolatedText(siblingElement) || (input.nextSibling?.nodeType === Node.TEXT_NODE ? input.nextSibling.textContent?.trim() : "") || input.value || "";
}
function getLabelText(labelElement) {
  const clone = labelElement.cloneNode(true);
  clone.querySelectorAll("input, select, textarea, .tds-form-input-group, .tds-form-input-choice-label").forEach(nestedElement => nestedElement.remove());
  return clone.textContent?.trim() || "";
}
function isEeoDisclosureLabel(label) {
  return label.toLowerCase().includes(EEO_DISCLOSURE_LABEL);
}
function isRequiredField(element, label) {
  const input = element;
  const formLabel = element.closest?.(".tds-form-item")?.querySelector?.("label");
  return !!input.required || element.getAttribute("aria-required") === "true" || formLabel?.classList?.contains("tds-form-label--required") || isEeoDisclosureLabel(label);
}
export async function extractRules() {
  const rules = [];
  for (const control of getActiveFormControls()) {
    const rule = await extractRule(control);
    if (rule) rules.push(rule);
  }
  return rules;
}
async function extractRule(element) {
  let fieldType;
  let options;
  let checkboxes;
  const labelElement = getFirstOrderedNode('./ancestor::div[contains(@class, "tds-form-item")][1]//label', element);
  if (!labelElement) return null;
  const label = getLabelText(labelElement);
  if (isEmpty(label)) return null;
  const isRequired = isRequiredField(element, label);
  if (element.tagName === "TEXTAREA") {
    fieldType = FIELD_TYPE.TEXT;
    return {
      type: FIELD_TYPE.TEXT,
      label,
      required: !!isRequired,
      $label: labelElement,
      $input: element
    };
  }
  if (element.tagName === "INPUT" || element.tagName === "TEXTAREA") {
    if (element.getAttribute("type") === "file") return null;
    const inputType = element.getAttribute("type");
    const isDateInput = inputType === "date" || element.className.includes("tds-form-input-date");
    if (isDateInput) return {
      type: FIELD_TYPE.DATE,
      label,
      required: !!isRequired,
      $label: labelElement,
      $input: element,
      description: DATE_FORMAT
    };
    if (inputType === "radio") {
      const radios = getGroupedInputs(element, "radio");
      options = radios.reduce((optionLabels, radio) => {
        const optionLabel = getOptionLabel(radio);
        if (!isEmpty(optionLabel) && radio.getAttribute("value")) optionLabels.push(optionLabel);
        return optionLabels;
      }, []);
      if (radios.indexOf(element) >= 1) return null;
      const radioParent = element.closest(".tds-form-input-group") || element.closest(".tds-form-item") || element.parentElement;
      return radioParent ? {
        type: FIELD_TYPE.RADIOGROUP,
        label,
        required: true,
        $label: labelElement,
        options,
        $radioParent: radioParent
      } : null;
    }
    return inputType === "checkbox" ? (options = (checkboxes = getGroupedInputs(element, "checkbox")).reduce((optionLabels, checkbox) => {
      const optionLabel = getOptionLabel(checkbox);
      if (!isEmpty(optionLabel) && checkbox.getAttribute("value")) optionLabels.push(optionLabel);
      return optionLabels;
    }, []), checkboxes.indexOf(element) >= 1) ? null : {
      type: FIELD_TYPE.CHECKBOX,
      label,
      required: !!isRequired,
      $label: labelElement,
      $input: element,
      options,
      $checkboxs: checkboxes
    } : {
      type: FIELD_TYPE.TEXT,
      label,
      required: !!isRequired,
      $label: labelElement,
      $input: element
    };
  }
  if (element.tagName === "SELECT") {
    fieldType = FIELD_TYPE.SELECT;
    const optionNodes = getOrderedNodes("./option", element);
    options = optionNodes.reduce((optionLabels, option) => {
      const optionText = option.textContent?.trim();
      if (!isEmpty(optionText) && option.getAttribute("value")) optionLabels.push(optionText);
      return optionLabels;
    }, []);
    return {
      type: FIELD_TYPE.SELECT,
      label,
      required: !!isRequired,
      $input: element,
      $label: labelElement,
      options
    };
  }
  return null;
}
export function getFormSnapshot() {
  const snapshot = {};
  for (const control of getActiveFormControls()) {
    const labelElement = getFirstOrderedNode('./ancestor::div[contains(@class, "tds-form-item")][1]//label', control);
    if (!labelElement) continue;
    const label = getLabelText(labelElement);
    if (!label) continue;
    let value = "";
    if (control.tagName === "INPUT") {
      const input = control as HTMLInputElement;
      if (input.type === "checkbox") value = input.checked ? "Yes" : "No";else if (input.type === "radio") {
        const checkedRadio = getGroupedInputs(input, "radio").find(radio => radio.checked);
        value = checkedRadio?.value || "";
      } else value = input.value || "";
    } else if (control.tagName === "SELECT") {
      const select = control as HTMLSelectElement;
      value = select.options[select.selectedIndex]?.textContent?.trim() || "";
    } else if (control.tagName === "TEXTAREA") {
      const textarea = control as HTMLTextAreaElement;
      value = textarea.value || "";
    }
    snapshot[label] = value;
  }
  return snapshot;
}

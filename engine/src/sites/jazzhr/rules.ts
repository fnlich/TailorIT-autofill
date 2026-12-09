import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNodeSafe, getOrderedNodesSafe } from "../../core/xpath";
import { DISABILITY_SIGNATURE_DATE_INPUT_ID, DISABILITY_SIGNATURE_INPUT_ID } from "../../constants/sites/jazzhr";
function extractDisabilitySignatureRules() {
  const inputs = Array.from(document.querySelectorAll("#disability-signature-area input"));
  const signatureRules = inputs.flatMap(input => {
    if (input.id !== DISABILITY_SIGNATURE_INPUT_ID && input.id !== DISABILITY_SIGNATURE_DATE_INPUT_ID) return [];
    const labelElement = input.closest("label");
    const labelText = getLabelText(labelElement);
    if (!labelElement || !labelText) return [];
    const isDateField = input.id === DISABILITY_SIGNATURE_DATE_INPUT_ID;
    return [{
      type: isDateField ? FIELD_TYPE.DATE : FIELD_TYPE.TEXT,
      label: labelText,
      required: true,
      $input: input,
      $label: labelElement,
      ...(isDateField ? {
        description: "This is the Voluntary Self-Identification of Disability signature date. Use YYYY-MM-DD format."
      } : {})
    }];
  });
  if (signatureRules.length > 0) console.info("[JazzHR][disability-signature] extracted fields", {
    fieldIds: signatureRules.map(rule => rule.$input.id),
    fieldTypes: signatureRules.map(rule => rule.type)
  });
  return signatureRules;
}
function getLabelElement(container) {
  let labelElement: any = getFirstOrderedNodeSafe('.//div[contains(@class, "resumator-label")]', container);
  if (!labelElement) labelElement = getFirstOrderedNodeSafe('.//label[contains(@class, "control-label")] | .//label[contains(@for, "resumator-eeo")][not(ancestor::div[contains(@class, "resumator-input")])]', container);
  if (!labelElement) {
    const checkboxes = getOrderedNodesSafe('.//input[@type="checkbox"]', container);
    const checkboxLabel = checkboxes[0]?.closest("label");
    if (checkboxes.length === 1 && checkboxLabel) labelElement = checkboxLabel;
  }
  if (!labelElement) return null;
  const labelText = getLabelText(labelElement);
  if (!labelText && labelElement.classList.contains("resumator-label")) {
    const inputLabel = getFirstOrderedNodeSafe('.//div[contains(@class, "resumator-input")]//label', container);
    if (inputLabel) return inputLabel;
  }
  return labelElement;
}
export function resolveCoverLetterStatus(label, isRequired) {
  return label.toLowerCase().trim() !== "cover letter" ? "" : isRequired ? "required" : "optional";
}
export function getCoverLetterStatus() {
  const coverLetterTextarea = document.querySelector<HTMLTextAreaElement>('textarea#resumator-coverletter-value[name="resumator-coverletter-value"], textarea#resumator-coverletter-value, textarea[name="resumator-coverletter-value"]');
  if (!coverLetterTextarea) return "";
  const formGroup = coverLetterTextarea.closest(".form-group");
  if (!formGroup) return "";
  const labelElement = getLabelElement(formGroup);
  const labelText = getLabelText(labelElement);
  const isRequired = !!getFirstOrderedNodeSafe('.//i[contains(@class, "asterisk")]', formGroup) || coverLetterTextarea.required || coverLetterTextarea.getAttribute("aria-required") === "true" || labelElement?.textContent?.includes("*") === true;
  return resolveCoverLetterStatus(labelText, isRequired);
}
export function extractRules() {
  const rules = [];
  const containers = getOrderedNodesSafe('//div[contains(@class, "form-group")] | //div[contains(@class, "resumator-field-wrapper")] | //div[contains(@id, "disability-input-area")]', document.body);
  const uniqueContainers = new Set(containers);
  const fieldContainers = Array.from(uniqueContainers).filter(container => {
    if (container.classList.contains("resumator-field-wrapper")) {
      const isInsideFormGroup = container.closest(".form-group") !== null;
      return !isInsideFormGroup;
    }
    return true;
  });
  for (const container of fieldContainers) {
    const labelElement = getLabelElement(container);
    if (!labelElement) continue;
    const labelText = getLabelText(labelElement);
    if (labelText.toLowerCase().trim() === "address") {
      const addressRules = extractAddressRules(container, labelElement);
      rules.push(...addressRules);
      continue;
    }
    const normalizedLabel = labelText.toLowerCase().replace(/\s+/g, " ").trim();
    if (normalizedLabel === "resume" || normalizedLabel.includes("human check")) continue;
    const rule = getRule(container, labelElement, labelText);
    if (rule) rules.push(rule);
  }
  rules.push(...extractDisabilitySignatureRules());
  return rules;
}
function getInputValue(input) {
  const value = input?.value;
  return typeof value === "string" ? value.trim() : "";
}
function getSelectValue(select) {
  const selectedOption = select.selectedOptions?.[0];
  const selectedText = selectedOption?.textContent?.replace(/\s+/g, " ")?.trim();
  return selectedText && selectedText !== "Please Select" ? selectedText : getInputValue(select);
}
function getCheckboxLabel(checkbox, fallbackLabel = "") {
  const ariaLabel = checkbox.getAttribute("aria-label")?.trim();
  if (ariaLabel) return ariaLabel;
  const labelElement = checkbox.closest("label");
  if (labelElement) {
    const labelClone = labelElement.cloneNode(true);
    labelClone.querySelector('input[type="checkbox"]')?.remove();
    const labelText = labelClone.textContent?.replace(/\s+/g, " ").trim();
    if (labelText) return labelText;
  }
  return checkbox.value || fallbackLabel;
}
function getRuleValue(rule) {
  if (rule.type === FIELD_TYPE.SELECT) return getSelectValue(rule.$input);
  if (rule.type === FIELD_TYPE.CHECKBOX) {
    const checkboxes = rule.$checkboxs || [rule.$input];
    const checkedLabels = checkboxes.map((checkbox, index) => checkbox?.checked ? getCheckboxLabel(checkbox, rule.options?.[index]) : "").filter(Boolean);
    return checkedLabels.length === 1 && checkedLabels[0] === rule.label ? "Yes" : checkedLabels.length > 0 ? checkedLabels.join(", ") : "No";
  }
  if (rule.type === FIELD_TYPE.RADIOGROUP) {
    const radios = Array.from((rule.$radioParent || document).querySelectorAll?.('input[type="radio"]') || []);
    const checkedIndex = radios.findIndex(radio => radio.checked);
    if (checkedIndex < 0) return "";
    const optionLabel = rule.options?.[checkedIndex];
    if (optionLabel) return optionLabel;
    const checkedRadio = radios[checkedIndex];
    return checkedRadio.closest("label")?.textContent?.replace(/\s+/g, " ").trim() || checkedRadio.value || "";
  }
  return getInputValue(rule.$input);
}
export function getFormSnapshot(rules = extractRules()) {
  const snapshot = {};
  for (const rule of rules) if (rule.label) snapshot[rule.label] = getRuleValue(rule);
  return snapshot;
}
function hasRequiredInput(inputs) {
  return inputs.some(input => input.type !== "hidden" && !input.matches?.(":disabled") && (input.required || input.getAttribute("aria-required") === "true"));
}
export function getRule(container, labelElement, label) {
  const asterisk = getFirstOrderedNodeSafe('.//i[contains(@class, "asterisk")]', container);
  const isRequired = !!asterisk;
  const radios = getOrderedNodesSafe('.//input[@type="radio"]', container);
  if (radios.length > 0) {
    let radioParent = getFirstOrderedNodeSafe('.//div[contains(@class, "resumator-input")]', container);
    if (!radioParent) radioParent = container;
    const radioOptions = radios.map(radio => {
      const radioLabel = radio.closest("label");
      if (radioLabel) {
        const labelClone = radioLabel.cloneNode(true);
        const radioInput = labelClone.querySelector('input[type="radio"]');
        if (radioInput) radioInput.remove();
        return labelClone.textContent?.trim() || "";
      }
      return radio.value || "";
    }).filter(option => option.length > 0);
    if (radioOptions.length > 0) return {
      type: FIELD_TYPE.RADIOGROUP,
      label,
      required: isRequired || hasRequiredInput(radios),
      $input: radios[0],
      $label: labelElement,
      $radioParent: radioParent,
      options: radioOptions
    };
  }
  const textInput = getFirstOrderedNodeSafe('.//input[contains(@type, "text")] | .//input[contains(@type, "email")] | .//input[contains(@type, "tel")] ', container);
  if (textInput) return {
    type: FIELD_TYPE.TEXT,
    label,
    required: isRequired || hasRequiredInput([textInput]),
    $input: textInput,
    $label: labelElement
  };
  const textarea = getFirstOrderedNodeSafe(".//textarea", container);
  if (textarea) return {
    type: FIELD_TYPE.TEXT,
    label,
    required: isRequired || hasRequiredInput([textarea]),
    $input: textarea,
    $label: labelElement
  };
  const select = getFirstOrderedNodeSafe(".//select", container);
  if (select) {
    const optionElements = getOrderedNodesSafe(".//option", select);
    const options = optionElements.map(optionElement => optionElement.textContent.trim());
    if (options.length > 0) return {
      type: FIELD_TYPE.SELECT,
      label,
      required: isRequired || hasRequiredInput([select]),
      $input: select,
      $label: labelElement,
      options: options.filter(option => option !== "Please Select")
    };
  }
  const checkboxes = getOrderedNodesSafe('.//input[@type="checkbox"]', container);
  if (checkboxes.length > 0) {
    const checkboxOptions = checkboxes.map(checkbox => {
      const ariaLabel = checkbox.getAttribute("aria-label");
      if (ariaLabel) return ariaLabel.trim();
      const checkboxLabel = checkbox.closest("label");
      if (checkboxLabel) {
        const labelClone = checkboxLabel.cloneNode(true);
        const checkboxInput = labelClone.querySelector('input[type="checkbox"]');
        if (checkboxInput) checkboxInput.remove();
        return labelClone.textContent?.trim() || "";
      }
      return checkbox.value || checkbox.textContent?.trim() || "";
    }).filter(option => option !== null && option.length > 0);
    if (checkboxOptions.length > 0) return {
      type: FIELD_TYPE.CHECKBOX,
      label,
      required: isRequired || hasRequiredInput(checkboxes),
      $checkboxs: checkboxes,
      $input: checkboxes[0],
      $label: labelElement,
      options: checkboxOptions
    };
  }
}
function getLabelText(labelElement) {
  if (!labelElement) return "";
  const hasNestedControl = labelElement.querySelector("select, input, textarea") !== null;
  if (!hasNestedControl) return labelElement.textContent?.trim().replace("*", "") || "";
  {
    const ownText = Array.from(labelElement.childNodes).filter(childNode => childNode.nodeType === Node.TEXT_NODE).map(textNode => textNode.textContent.trim()).join(" ");
    return ownText;
  }
}
function extractAddressRules(container, labelElement) {
  const addressRules = [];
  const asterisk = getFirstOrderedNodeSafe('.//i[contains(@class, "asterisk")]', container);
  const isRequired = !!asterisk;
  const textInputs = getOrderedNodesSafe('.//input[contains(@type, "text")]', container);
  for (const input of textInputs) {
    const placeholder = input.getAttribute("placeholder");
    if (placeholder) addressRules.push({
      type: FIELD_TYPE.TEXT,
      label: placeholder == "Address" ? "Address Line" : placeholder,
      required: isRequired,
      $input: input,
      $label: labelElement
    });
  }
  return addressRules;
}

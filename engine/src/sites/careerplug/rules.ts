import { FIELD_TYPE } from "../../constants/core-enums";
import { COVER_LETTER_PATTERN, FIELD_CONTROL_SELECTOR, EMPLOYMENT_APPLICATION_PHONE_FORMAT } from "../../constants/sites/careerplug";
export { EMPLOYMENT_APPLICATION_PHONE_FORMAT };
function normalizeText(text) {
  return (text || "").replace(/\s*\*\s*/g, " ").replace(/\s+/g, " ").trim();
}
function normalizeLabel(labelText) {
  return normalizeText(labelText).replace(/\s*\(optional\)\s*$/i, "").trim();
}
function isVisible(element) {
  if (!(element instanceof HTMLElement) || element.hidden || element.closest("[hidden]")) return false;
  for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) {
    const style = window.getComputedStyle(ancestor);
    if (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse") return false;
  }
  return true;
}
function getApplicationForm() {
  return document.querySelector('form[action*="/apps"]') || document.querySelector("form");
}
function isCoverLetterControl(control, label = "") {
  const searchText = [label, control.id, control.name, control.getAttribute("aria-label"), control.getAttribute("placeholder"), control.closest("fieldset")?.id, control.closest(".form-group")?.textContent].filter(Boolean).join(" ");
  return COVER_LETTER_PATTERN.test(searchText);
}
function isSmsConsentCheckbox(checkbox) {
  return /applicant_agrees_sms/i.test([checkbox.name, checkbox.id].join(" "));
}
function getControlName(control) {
  return control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement || control instanceof HTMLSelectElement ? control.name : "";
}
function getControlLabel(control) {
  const controlId = control.id;
  const labelFor = controlId ? document.querySelector(`label[for="${CSS.escape(controlId)}"]`) : null;
  if (labelFor) return normalizeLabel(labelFor.textContent);
  const formGroup = control.closest(".form-group");
  const groupLabel = formGroup?.querySelector(":scope > .form-label label") || formGroup?.querySelector(":scope > label");
  return groupLabel ? normalizeLabel(groupLabel.textContent) : control instanceof HTMLTextAreaElement && isCoverLetterControl(control) ? "Cover Letter" : normalizeLabel(control.getAttribute("aria-label") || control.getAttribute("placeholder") || getControlName(control));
}
function getEmploymentApplicationOverrides(controls) {
  const pdfFormEntries = controls.filter(control => control.closest(".pdf_form_app") && !shouldSkipControl(control)).map(control => ({
    control,
    label: getControlLabel(control)
  }));
  const overrides = new Map();
  const lowerLabels = pdfFormEntries.map(entry => entry.label.toLowerCase());
  if (!lowerLabels.includes("education: high school") || !lowerLabels.includes("previous employment: company")) return overrides;
  let currentSection = "";
  let employmentIndex = 0;
  for (const {
    control,
    label
  } of pdfFormEntries) {
    const lowerLabel = label.toLowerCase();
    let fieldLabel = label;
    if (lowerLabel === "education: high school") {
      currentSection = "High school";
      fieldLabel = "School";
    } else if (currentSection === "High school" && lowerLabel === "college") {
      currentSection = "College";
      fieldLabel = "School";
    } else if (currentSection === "College" && lowerLabel === "other") {
      currentSection = "Other education";
      fieldLabel = "School";
    } else if (/^(?:references:\s*)?reference\s*#\s*\d+\s+name$/i.test(label)) {
      currentSection = `Reference ${label.match(/#\s*(\d+)/)?.[1]}`;
      fieldLabel = "Name";
    } else if (lowerLabel === "previous employment: company" || employmentIndex > 0 && currentSection.startsWith("Previous Employment ") && lowerLabel === "company") {
      currentSection = `Previous Employment ${++employmentIndex}`;
      fieldLabel = "Company";
    } else if (/^military service\s*:|^disclaimer\b|^signature\b/i.test(label)) currentSection = "";
    const isDatedSection = ["High school", "College", "Other education"].includes(currentSection) || currentSection.startsWith("Previous Employment ");
    if (isDatedSection) if (lowerLabel === "form" || lowerLabel === "from") fieldLabel = "Start Date";else if (lowerLabel === "to") fieldLabel = "End Date";
    const description = [currentSection.startsWith("Previous Employment ") ? `Use only the corresponding work history record for ${currentSection}. Use the same record for its company, role, address, phone and dates. Leave blank when the record or field is unavailable.` : currentSection ? `Use only the matching ${currentSection} record. Leave blank when the record or field is unavailable.` : "", lowerLabel === "phone" ? EMPLOYMENT_APPLICATION_PHONE_FORMAT : ""].filter(Boolean).join(" ");
    if (description && label) overrides.set(control, {
      label: currentSection ? `${currentSection}: ${fieldLabel}` : label,
      description
    });
  }
  return overrides;
}
function getRadioOptionLabel(radio) {
  const labelFor = radio.id ? document.querySelector(`label[for="${CSS.escape(radio.id)}"]`) : null;
  return normalizeText(labelFor?.textContent || radio.closest("label")?.textContent || radio.value);
}
function isRequired(control, label) {
  return control.hasAttribute("required") || control.closest(".required") !== null || !!control.closest(".form-group")?.querySelector(":scope > label.control-label small")?.textContent?.includes("*") || /\brequired\b/i.test(control.getAttribute("aria-label") || "") || /\brequired\b/i.test(label);
}
function shouldSkipControl(control) {
  const controlName = getControlName(control);
  if (control instanceof HTMLInputElement) {
    const inputType = control.type.toLowerCase();
    if (["hidden", "file", "submit", "button", "reset", "image"].includes(inputType)) return true;
  }
  return !!(control.id === "recaptcha_response" || controlName === "g-recaptcha-response" || /resume_text/i.test(controlName)) || !(control instanceof HTMLTextAreaElement && isCoverLetterControl(control)) && !isVisible(control);
}
function getSelectRule(select) {
  const label = getControlLabel(select);
  if (!label) return null;
  const options = Array.from(select.options).map(option => normalizeText(option.textContent || option.label || option.value)).filter(Boolean);
  return {
    label,
    type: FIELD_TYPE.SELECT,
    required: isRequired(select, label),
    $label: document.createElement("label"),
    $input: select,
    options
  };
}
function getTextRule(control) {
  const label = getControlLabel(control);
  return label ? {
    label,
    type: control instanceof HTMLTextAreaElement && isCoverLetterControl(control, label) ? FIELD_TYPE.COVER_LETTER : FIELD_TYPE.TEXT,
    required: isRequired(control, label),
    $label: document.createElement("label"),
    $input: control
  } : null;
}
export function getCheckboxRule(checkbox) {
  if (isSmsConsentCheckbox(checkbox)) return null;
  const checkboxGroup = checkbox.closest(".answer_check_boxes.form-group");
  let checkboxes = [checkbox];
  let groupLabel = null;
  if (checkboxGroup) {
    if (!(checkboxes = Array.from(checkboxGroup.querySelectorAll('input[type="checkbox"]')).filter(groupCheckbox => isVisible(groupCheckbox) && !isSmsConsentCheckbox(groupCheckbox))).length || checkboxes[0] !== checkbox) return null;
    groupLabel = checkboxGroup.querySelector(":scope > .form-label label") || checkboxGroup.querySelector(".form-label label");
  }
  let label = getControlLabel(checkbox);
  if (groupLabel) label = normalizeLabel(groupLabel.textContent);
  if (!label) return null;
  const options = checkboxes.map(getCheckboxOptionLabel);
  const labelElement = groupLabel || document.createElement("label");
  return {
    label,
    type: FIELD_TYPE.CHECKBOX,
    required: isRequired(checkbox, label),
    $label: labelElement,
    $input: checkbox,
    $checkboxs: checkboxes,
    options
  };
}
function getCheckboxOptionLabel(checkbox) {
  let labelFor = null;
  if (checkbox.id) labelFor = document.querySelector(`label[for="${CSS.escape(checkbox.id)}"]`);
  const wrappingLabel = checkbox.closest("label");
  return normalizeText(labelFor?.textContent || wrappingLabel?.textContent || checkbox.value || checkbox.name);
}
function getRadioGroupRule(radio, form) {
  if (!radio.name) return null;
  const radios = Array.from(form.querySelectorAll(`input[type="radio"][name="${CSS.escape(radio.name)}"]`)).filter(groupRadio => isVisible(groupRadio));
  if (!radios.length || radios[0] !== radio) return null;
  const radioParent = radio.closest("fieldset, .form-group") || radio.parentElement;
  const legend = radioParent?.querySelector(":scope > legend");
  const label = normalizeLabel(legend?.textContent) || getControlLabel(radio);
  return label && radioParent ? {
    label,
    type: FIELD_TYPE.RADIOGROUP,
    required: isRequired(radio, label),
    $label: legend || document.createElement("label"),
    $input: radio,
    $radioParent: radioParent,
    options: radios.map(getRadioOptionLabel).filter(Boolean)
  } : null;
}
export async function extractRules() {
  const form = getApplicationForm();
  if (!form) return [];
  const rules = [];
  const controls = Array.from(form.querySelectorAll(FIELD_CONTROL_SELECTOR));
  for (const control of controls) {
    if (shouldSkipControl(control)) continue;
    if (control instanceof HTMLSelectElement) {
      const selectRule = getSelectRule(control);
      if (selectRule) rules.push(selectRule);
      continue;
    }
    if (control instanceof HTMLTextAreaElement) {
      const textareaRule = getTextRule(control);
      if (textareaRule) rules.push(textareaRule);
      continue;
    }
    if (!(control instanceof HTMLInputElement)) continue;
    if (control.type === "checkbox") {
      const checkboxRule = getCheckboxRule(control);
      if (checkboxRule) {
        console.debug("[CareerPlug] Extracted checkbox rule", {
          optionCount: checkboxRule.options.length,
          required: checkboxRule.required
        });
        rules.push(checkboxRule);
      }
      continue;
    }
    if (control.type === "radio") {
      const radioRule = getRadioGroupRule(control, form);
      if (radioRule) rules.push(radioRule);
      continue;
    }
    const textRule = getTextRule(control);
    if (textRule) rules.push(textRule);
  }
  const overrides = getEmploymentApplicationOverrides(controls);
  return rules.map(rule => {
    const input = "$input" in rule && rule.$input;
    const override = input instanceof HTMLElement ? overrides.get(input) : undefined;
    return override ? {
      ...rule,
      ...override
    } : rule;
  });
}
export function getFormSnapshot() {
  const form = getApplicationForm();
  if (!form) return {};
  const snapshot = {};
  const controls = Array.from(form.querySelectorAll(FIELD_CONTROL_SELECTOR));
  const overrides = getEmploymentApplicationOverrides(controls);
  for (const control of controls) if (!shouldSkipControl(control)) {
    if (control instanceof HTMLSelectElement) {
      const selectLabel = overrides.get(control)?.label || getControlLabel(control);
      if (!selectLabel) continue;
      const selectedOption = control.selectedOptions[0];
      snapshot[selectLabel] = normalizeText(selectedOption?.textContent || selectedOption?.label || control.value);
    } else if (control instanceof HTMLInputElement && control.type === "checkbox") {
      const checkboxRule = getCheckboxRule(control);
      if (!checkboxRule) continue;
      const checkedOptions = [];
      checkboxRule.$checkboxs.forEach((groupCheckbox, index) => {
        if (groupCheckbox.checked) checkedOptions.push(checkboxRule.options[index]);
      });
      snapshot[overrides.get(control)?.label || checkboxRule.label] = checkedOptions.filter(Boolean).join(", ");
    } else if (control instanceof HTMLInputElement && control.type === "radio") {
      const radioLabel = overrides.get(control)?.label || getControlLabel(control);
      if (!radioLabel) continue;
      if (control.checked) snapshot[radioLabel] = getRadioOptionLabel(control);
    } else if (control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement) {
      const textLabel = overrides.get(control)?.label || getControlLabel(control);
      if (!textLabel) continue;
      snapshot[textLabel] = control.value;
    }
  }
  return snapshot;
}

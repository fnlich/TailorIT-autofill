var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "EMPLOYMENT_APPLICATION_PHONE_FORMAT",
    () => EMPLOYMENT_APPLICATION_PHONE_FORMAT
  ),
  parcelHelpers.export(exports, "getCheckboxRule", () => getCheckboxRule),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums");
let FIELD_CONTROL_SELECTOR = 'input:not([type="hidden"]):not([type="file"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="image"]), select, textarea',
  COVER_LETTER_PATTERN = /\bcover\s*letter\b|cover_letter|coverletter/i,
  EMPLOYMENT_APPLICATION_PHONE_FORMAT = "Use the required 555-555-5555 format for this phone number.";
function normalizeText(text) {
  return (text || "").replace(/\s*\*\s*/g, " ").replace(/\s+/g, " ").trim()
}
function normalizeLabel(labelText) {
  return normalizeText(labelText).replace(/\s*\(optional\)\s*$/i, "").trim()
}
function isVisible(element) {
  if (!(element instanceof HTMLElement) || element.hidden || element.closest("[hidden]")) return false;
  for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) {
    let style = window.getComputedStyle(ancestor);
    if ("none" === style.display || "hidden" === style.visibility || "collapse" === style.visibility) return false
  }
  return true
}
function getApplicationForm() {
  return document.querySelector('form[action*="/apps"]') || document.querySelector("form")
}
function isCoverLetterControl(control, label = "") {
  let searchText = [
      label,
      control.id,
      control.name,
      control.getAttribute("aria-label"),
      control.getAttribute("placeholder"),
      control.closest("fieldset")?.id,
      control.closest(".form-group")?.textContent
    ].filter(Boolean)
    .join(" ");
  return COVER_LETTER_PATTERN.test(searchText)
}
function isSmsConsentCheckbox(checkbox) {
  return /applicant_agrees_sms/i.test([checkbox.name, checkbox.id].join(" "))
}
function getControlName(control) {
  return control instanceof HTMLInputElement
    || control instanceof HTMLTextAreaElement
    || control instanceof HTMLSelectElement
    ? control.name
    : ""
}
function getControlLabel(control) {
  let controlId = control.id,
    labelFor = controlId ? document.querySelector(`label[for="${CSS.escape(controlId)}"]`) : null;
  if (labelFor) return normalizeLabel(labelFor.textContent);
  let formGroup = control.closest(".form-group"),
    groupLabel = formGroup?.querySelector(":scope > .form-label label") || formGroup?.querySelector(":scope > label");
  return groupLabel
    ? normalizeLabel(groupLabel.textContent)
    : control instanceof HTMLTextAreaElement && isCoverLetterControl(control)
      ? "Cover Letter"
      : normalizeLabel(control.getAttribute("aria-label") || control.getAttribute("placeholder") || getControlName(control))
}
function getEmploymentApplicationOverrides(controls) {
  let pdfFormEntries = controls.filter(control => control.closest(".pdf_form_app") && !shouldSkipControl(control))
      .map(control => ({ control: control, label: getControlLabel(control) })),
    overrides = new Map,
    lowerLabels = pdfFormEntries.map(entry => entry.label.toLowerCase());
  if (!lowerLabels.includes("education: high school") || !lowerLabels.includes("previous employment: company"))
    return overrides;
  let currentSection = "", employmentIndex = 0;
  for (let{ control: control, label: label }of pdfFormEntries) {
    let lowerLabel = label.toLowerCase(), fieldLabel = label;
    "education: high school" === lowerLabel
      ? (currentSection = "High school", fieldLabel = "School")
      : "High school" === currentSection && "college" === lowerLabel
        ? (currentSection = "College", fieldLabel = "School")
        : "College" === currentSection && "other" === lowerLabel
          ? (currentSection = "Other education", fieldLabel = "School")
          : /^(?:references:\s*)?reference\s*#\s*\d+\s+name$/i.test(label)
            ? (currentSection = `Reference ${label.match(/#\s*(\d+)/)?.[1]}`,
              fieldLabel = "Name")
            : "previous employment: company" === lowerLabel
              || employmentIndex > 0 && currentSection.startsWith("Previous Employment ") && "company" === lowerLabel
              ? (currentSection = `Previous Employment ${++employmentIndex}`,
                fieldLabel = "Company")
              : /^military service\s*:|^disclaimer\b|^signature\b/i.test(label) && (currentSection = "");
    let isDatedSection = ["High school", "College", "Other education"].includes(currentSection)
      || currentSection.startsWith("Previous Employment ");
    isDatedSection
      && ("form" === lowerLabel || "from" === lowerLabel ? fieldLabel = "Start Date" : "to" === lowerLabel && (fieldLabel = "End Date"));
    let description = [
        currentSection.startsWith("Previous Employment ")
          ? `Use only the corresponding work history record for ${currentSection}. Use the same record for its company, role, address, phone and dates. Leave blank when the record or field is unavailable.`
          : currentSection
            ? `Use only the matching ${currentSection} record. Leave blank when the record or field is unavailable.`
            : "",
        "phone" === lowerLabel ? EMPLOYMENT_APPLICATION_PHONE_FORMAT : ""
      ].filter(Boolean)
      .join(" ");
    description
      && label
      && overrides.set(control, {
        label: currentSection ? `${currentSection}: ${fieldLabel}` : label,
        description: description
      })
  }
  return overrides
}
function getRadioOptionLabel(radio) {
  let labelFor = radio.id ? document.querySelector(`label[for="${CSS.escape(radio.id)}"]`) : null;
  return normalizeText(labelFor?.textContent || radio.closest("label")?.textContent || radio.value)
}
function isRequired(control, label) {
  return control.hasAttribute("required")
    || null !== control.closest(".required")
    || !!control.closest(".form-group")?.querySelector(":scope > label.control-label small")?.textContent?.includes("*")
    || /\brequired\b/i.test(control.getAttribute("aria-label") || "")
    || /\brequired\b/i.test(label)
}
function shouldSkipControl(control) {
  let controlName = getControlName(control);
  if (control instanceof HTMLInputElement) {
    let inputType = control.type.toLowerCase();
    if (["hidden", "file", "submit", "button", "reset", "image"].includes(inputType)) return true
  }
  return !!("recaptcha_response" === control.id || "g-recaptcha-response" === controlName || /resume_text/i.test(controlName))
    || !(control instanceof HTMLTextAreaElement && isCoverLetterControl(control)) && !isVisible(control)
}
function getSelectRule(select) {
  let label = getControlLabel(select);
  if (!label) return null;
  let options = Array
    .from(select.options)
    .map(option => normalizeText(option.textContent || option.label || option.value))
    .filter(Boolean);
  return {
    label: label,
    type: _enums.FIELD_TYPE.SELECT,
    required: isRequired(select, label),
    $label: document.createElement("label"),
    $input: select,
    options: options
  }
}
function getTextRule(control) {
  let label = getControlLabel(control);
  return label
    ? {
      label: label,
      type: control instanceof HTMLTextAreaElement && isCoverLetterControl(control, label)
        ? _enums.FIELD_TYPE.COVER_LETTER
        : _enums.FIELD_TYPE.TEXT,
      required: isRequired(control, label),
      $label: document.createElement("label"),
      $input: control
    }
    : null
}
function getCheckboxRule(checkbox) {
  if (isSmsConsentCheckbox(checkbox)) return null;
  let checkboxGroup = checkbox.closest(".answer_check_boxes.form-group"),
    checkboxes = [checkbox],
    groupLabel = null;
  if (checkboxGroup) {
    if (!(checkboxes = Array.from(checkboxGroup.querySelectorAll('input[type="checkbox"]'))
        .filter(groupCheckbox => isVisible(groupCheckbox) && !isSmsConsentCheckbox(groupCheckbox))).length
      || checkboxes[0] !== checkbox)
      return null;
    groupLabel = checkboxGroup.querySelector(":scope > .form-label label") || checkboxGroup.querySelector(".form-label label")
  }
  let label = getControlLabel(checkbox);
  if (groupLabel && (label = normalizeLabel(groupLabel.textContent)),
    !label) return null;
  let options = checkboxes.map(getCheckboxOptionLabel),
    labelElement = groupLabel || document.createElement("label");
  return {
    label: label,
    type: _enums.FIELD_TYPE.CHECKBOX,
    required: isRequired(checkbox, label),
    $label: labelElement,
    $input: checkbox,
    $checkboxs: checkboxes,
    options: options
  }
}
function getCheckboxOptionLabel(checkbox) {
  let labelFor = null;
  checkbox.id && (labelFor = document.querySelector(`label[for="${CSS.escape(checkbox.id)}"]`));
  let wrappingLabel = checkbox.closest("label");
  return normalizeText(labelFor?.textContent || wrappingLabel?.textContent || checkbox.value || checkbox.name)
}
function getRadioGroupRule(radio, form) {
  if (!radio.name) return null;
  let radios = Array.from(form.querySelectorAll(`input[type="radio"][name="${CSS.escape(radio.name)}"]`))
    .filter(groupRadio => isVisible(groupRadio));
  if (!radios.length || radios[0] !== radio) return null;
  let radioParent = radio.closest("fieldset, .form-group") || radio.parentElement,
    legend = radioParent?.querySelector(":scope > legend"),
    label = normalizeLabel(legend?.textContent) || getControlLabel(radio);
  return label && radioParent
    ? {
      label: label,
      type: _enums.FIELD_TYPE.RADIOGROUP,
      required: isRequired(radio, label),
      $label: legend || document.createElement("label"),
      $input: radio,
      $radioParent: radioParent,
      options: radios.map(getRadioOptionLabel).filter(Boolean)
    }
    : null
}
async function extractRules() {
  let form = getApplicationForm();
  if (!form) return [];
  let rules = [],
    controls = Array.from(form.querySelectorAll(FIELD_CONTROL_SELECTOR));
  for (let control of controls) {
    if (shouldSkipControl(control)) continue;
    if (control instanceof HTMLSelectElement) {
      let selectRule = getSelectRule(control);
      selectRule && rules.push(selectRule);
      continue
    }
    if (control instanceof HTMLTextAreaElement) {
      let textareaRule = getTextRule(control);
      textareaRule && rules.push(textareaRule);
      continue
    }
    if (!(control instanceof HTMLInputElement)) continue;
    if ("checkbox" === control.type) {
      let checkboxRule = getCheckboxRule(control);
      checkboxRule
        && (console.debug(
          "[CareerPlug] Extracted checkbox rule",
          { optionCount: checkboxRule.options.length, required: checkboxRule.required }
        ),
          rules.push(checkboxRule));
      continue
    }
    if ("radio" === control.type) {
      let radioRule = getRadioGroupRule(control, form);
      radioRule && rules.push(radioRule);
      continue
    }
    let textRule = getTextRule(control);
    textRule && rules.push(textRule)
  }
  let overrides = getEmploymentApplicationOverrides(controls);
  return rules.map(rule => {
    let input = "$input" in rule && rule.$input,
      override = input instanceof HTMLElement ? overrides.get(input) : undefined;
    return override ? { ...rule, ...override } : rule
  })
}
function getFormSnapshot() {
  let form = getApplicationForm();
  if (!form) return {};
  let snapshot = {},
    controls = Array.from(form.querySelectorAll(FIELD_CONTROL_SELECTOR)),
    overrides = getEmploymentApplicationOverrides(controls);
  for (let control of controls)
    if (!shouldSkipControl(control)) {
      if (control instanceof HTMLSelectElement) {
        let selectLabel = overrides.get(control)?.label || getControlLabel(control);
        if (!selectLabel) continue;
        let selectedOption = control.selectedOptions[0];
        snapshot[selectLabel] = normalizeText(selectedOption?.textContent || selectedOption?.label || control.value)
      } else if (control instanceof HTMLInputElement && "checkbox" === control.type) {
        let checkboxRule = getCheckboxRule(control);
        if (!checkboxRule) continue;
        let checkedOptions = [];
        checkboxRule.$checkboxs.forEach((groupCheckbox, index) => {
          groupCheckbox.checked && checkedOptions.push(checkboxRule.options[index])
        }),
          snapshot[overrides.get(control)?.label || checkboxRule.label] = checkedOptions.filter(Boolean).join(", ")
      } else if (control instanceof HTMLInputElement && "radio" === control.type) {
        let radioLabel = overrides.get(control)?.label || getControlLabel(control);
        if (!radioLabel) continue;
        control.checked && (snapshot[radioLabel] = getRadioOptionLabel(control))
      } else if (control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement) {
        let textLabel = overrides.get(control)?.label || getControlLabel(control);
        if (!textLabel) continue;
        snapshot[textLabel] = control.value
      }
    }
  return snapshot
}

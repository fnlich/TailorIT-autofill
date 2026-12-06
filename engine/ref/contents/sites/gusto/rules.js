var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getFormContainer", () => getFormContainer),
  parcelHelpers.export(
    exports,
    "disambiguateGustoDuplicateQuestionLabels",
    () => disambiguateGustoDuplicateQuestionLabels
  ),
  parcelHelpers.export(exports, "buildGustoRequestRules", () => buildGustoRequestRules),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getGustoSnapshotFromRules", () => getGustoSnapshotFromRules),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums"),
  _answer = require("./answer"),
  _console = require("console");
let FORM_SELECTOR = 'form#job-applicant-form[action^="/postings/"][method="post"][enctype="multipart/form-data"]',
  FIELD_SELECTOR = 'input[name^="job_applicant["]:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="file"]), select[name^="job_applicant["], textarea[name^="job_applicant["]',
  QUESTION_UUID_INPUT_SELECTOR = 'input[type="hidden"][name*="[custom_form_response_attributes][answers_attributes]"][name$="[question_uuid]"]',
  PHONE_COUNTRY_CODE_LABEL = "Phone Country Code",
  PHONE_NUMBER_DESCRIPTION = "Return only the phone number without the country calling code. Do not include the phone country code because it is provided separately.";
function getFormContainer() {
  return document.querySelector(FORM_SELECTOR)
}
function cleanLabelText(text) {
  return text.replace(/[*\uff0a]\s*$/g, "").replace(/\s+/g, " ").trim()  // \uff0a = full-width *
}
function normalizeText(text) {
  return text.toLowerCase().replace(/\s+/g, " ").trim()
}
function createLabelElement(text) {
  let span = document.createElement("span");
  return span.textContent = text, span
}
function getFallbackLabelText(field) {
  return cleanLabelText(field.getAttribute("aria-label") || field.placeholder || field.getAttribute("name") || "")
}
function isCustomQuestionField(field) {
  return (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)
    && normalizeText(field.name || "").includes("[custom_form_response_attributes][answers_attributes]")
}
function getQuestionContainer(field) {
  let formContainer = getFormContainer(),
    ancestor = field.parentElement;
  for (; ancestor && ancestor !== formContainer;) {
    if (ancestor.querySelector(QUESTION_UUID_INPUT_SELECTOR)) return ancestor;
    ancestor = ancestor.parentElement
  }
  return null
}
function getQuestionType(questionContainer) {
  let questionTypeInput = questionContainer.querySelector('input[type="hidden"][name$="[question_type]"]');
  return normalizeText(questionTypeInput?.value || "")
}
function isChoiceOtherTextField(field) {
  if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)
    || !isCustomQuestionField(field)
    || !field.name.endsWith("[text]"))
    return false;
  let questionContainer = getQuestionContainer(field);
  if (!questionContainer) return false;
  let questionType = getQuestionType(questionContainer);
  return ["single_choice", "multiple_choice", "multi_choice"].includes(questionType)
}
function isMultiChoiceQuestion(questionContainer) {
  let questionType = getQuestionType(questionContainer);
  return "multi_choice" === questionType || "multiple_choice" === questionType
}
function getCheckboxOptionLabel(checkbox) {
  let wrappingLabel = checkbox.closest("label");
  if (wrappingLabel instanceof HTMLElement) {
    let wrappingLabelText = cleanLabelText(wrappingLabel.textContent || "");
    if (wrappingLabelText) return wrappingLabelText
  }
  if (checkbox.id) {
    let forLabel = document.querySelector(`label[for="${CSS.escape(checkbox.id)}"]`);
    if (forLabel instanceof HTMLElement) {
      let forLabelText = cleanLabelText(forLabel.textContent || "");
      if (forLabelText) return forLabelText
    }
  }
  return cleanLabelText(checkbox.value || "")
}
function getCheckboxGroup(checkbox, questionContainer) {
  let groupName = checkbox.name;
  return groupName
    ? Array.from(questionContainer.querySelectorAll(`input[type="checkbox"][name="${CSS.escape(groupName)}"]`))
      .filter(groupCheckbox => !groupCheckbox.disabled)
    : [checkbox]
}
function getQuestionLabelElement(questionContainer) {
  let childLabels = Array.from(questionContainer.children)
      .filter(child => child instanceof HTMLElement && "LABEL" === child.tagName),
    questionLabel = childLabels.find(childLabel => !childLabel.querySelector("input, select, textarea"));
  return questionLabel
    || Array.from(questionContainer.querySelectorAll("label"))
      .find(descendantLabel => !descendantLabel.querySelector("input, select, textarea"))
    || null
}
function getCustomQuestionLabel(field) {
  if (!isCustomQuestionField(field)) return null;
  let questionContainer = getQuestionContainer(field);
  if (!questionContainer) return null;
  let questionLabel = getQuestionLabelElement(questionContainer),
    questionText = cleanLabelText(questionLabel?.textContent || ""),
    questionType = getQuestionType(questionContainer);
  if (("single_choice" === questionType || "multiple_choice" === questionType)
    && (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)
    && field.name.endsWith("[text]")) {
    let placeholderText = cleanLabelText(field.getAttribute("placeholder") || "");
    if (questionText && placeholderText) return createLabelElement(`${questionText} - ${placeholderText}`);
    if (placeholderText) return createLabelElement(placeholderText)
  }
  return questionText ? questionLabel : null
}
function getFieldLabelElement(field) {
  let formContainer = getFormContainer();
  if (!formContainer) return null;
  let customQuestionLabel = getCustomQuestionLabel(field);
  if (customQuestionLabel) return customQuestionLabel;
  let labelableField = field, fieldLabels = labelableField.labels;
  if (fieldLabels && fieldLabels.length > 0) {
    let firstLabelText = cleanLabelText(fieldLabels[0].textContent || "");
    if (firstLabelText) return fieldLabels[0]
  }
  let fieldId = field.id;
  if (fieldId) {
    let forLabel = formContainer.querySelector(`label[for="${CSS.escape(fieldId)}"]`);
    if (forLabel instanceof HTMLElement) {
      let forLabelText = cleanLabelText(forLabel.textContent || "");
      if (forLabelText) return forLabel
    }
  }
  let wrappingLabel = field.closest("label");
  if (wrappingLabel instanceof HTMLElement) {
    let wrappingLabelText = cleanLabelText(wrappingLabel.textContent || "");
    if (wrappingLabelText) return wrappingLabel
  }
  let candidateContainers = [field.previousElementSibling, field.parentElement, field.closest("div, section, fieldset, li, form")];
  for (let candidate of candidateContainers) {
    if (!candidate) continue;
    let headingElement = candidate.querySelector("label, legend, [role='heading']");
    if (headingElement instanceof HTMLElement) {
      let headingText = cleanLabelText(headingElement.textContent || "");
      if (headingText) return headingElement
    }
    let textElements = Array.from(candidate.querySelectorAll("div, span, p"))
      .filter(textElement => {
        if (textElement.contains(field) || textElement.querySelector("input, select, textarea, button")) return false;
        let elementText = cleanLabelText(textElement.textContent || "");
        return !!elementText && elementText.length <= 120
      });
    if (textElements[0]) return textElements[0]
  }
  let fallbackLabelText = getFallbackLabelText(field);
  return fallbackLabelText ? createLabelElement(fallbackLabelText) : null
}
function isFieldRequired(field, labelElement) {
  let labelText = labelElement?.textContent || "";
  return labelText.includes("*")
    || field instanceof HTMLInputElement && field.required
    || field instanceof HTMLSelectElement && field.required
    || field instanceof HTMLTextAreaElement && field.required
    || false
}
function isDateField(label, field) {
  let normalizedLabel = normalizeText(label);
  return !!(normalizedLabel.includes("start date")
    || normalizedLabel.includes("end date")
    || field instanceof HTMLInputElement && ("date" === field.type || "month" === field.type))
}
function getSelectOptions(select) {
  return Array
    .from(select.options)
    .map(option => cleanLabelText(option.textContent || option.value || ""))
    .filter(optionText => optionText && !["select", "please select", "choose..."].includes(normalizeText(optionText)))
}
function getRadioGroup(radio, formContainer) {
  let groupName = (radio.name || "").trim();
  return groupName
    ? Array.from(formContainer.querySelectorAll(`input[type="radio"][name="${CSS.escape(groupName)}"]`))
      .filter(groupRadio => !groupRadio.disabled)
    : []
}
function getRadioOptions(radios) {
  return radios.map(radio => getRadioOptionLabel(radio)).filter(Boolean)
}
function getRadioOptionLabel(radio) {
  let formContainer = getFormContainer(),
    forLabel = radio.id ? formContainer?.querySelector(`label[for="${CSS.escape(radio.id)}"]`) : null,
    wrappingLabel = radio.closest("label");
  return cleanLabelText(forLabel?.textContent || wrappingLabel?.textContent || radio.value || "")
}
function buildRuleFromField(field, formContainer) {
  if (isChoiceOtherTextField(field)) return null;
  let labelElement = getFieldLabelElement(field),
    label = cleanLabelText(labelElement?.textContent || "");
  if (!label) return null;
  if (field instanceof HTMLInputElement) {
    if ((0, _answer.isSkippableInput)(field)) return null;
    if ("checkbox" === field.type) {
      let questionContainer = getQuestionContainer(field);
      if (questionContainer && isMultiChoiceQuestion(questionContainer)) {
        let checkboxes = getCheckboxGroup(field, questionContainer),
          checkboxOptions = checkboxes.map(checkbox => getCheckboxOptionLabel(checkbox)).filter(Boolean);
        return {
          type: _enums.FIELD_TYPE.CHECKBOX,
          label: label,
          required: isFieldRequired(field, labelElement),
          options: checkboxOptions,
          isMultiCheckboxQuestion: true,
          $checkboxs: checkboxes,
          $input: field,
          $label: labelElement || createLabelElement(label)
        }
      }
      let optionLabel = cleanLabelText(labelElement?.textContent || field.value || "");
      return {
        type: _enums.FIELD_TYPE.CHECKBOX,
        label: label,
        required: isFieldRequired(field, labelElement),
        options: optionLabel ? [optionLabel] : [],
        $checkboxs: [field],
        $input: field,
        $label: labelElement || createLabelElement(label)
      }
    }
    if ("radio" === field.type) {
      let radios = getRadioGroup(field, formContainer);
      return 0 === radios.length
        ? null
        : {
          type: _enums.FIELD_TYPE.RADIOGROUP,
          label: label,
          required: isFieldRequired(field, labelElement),
          options: getRadioOptions(radios),
          $radioParent: field.closest("fieldset, div") || formContainer,
          $input: radios[0],
          $label: labelElement || createLabelElement(label)
        }
    }
    return isDateField(label, field)
      ? {
        type: _enums.FIELD_TYPE.DATE,
        label: label,
        required: isFieldRequired(field, labelElement),
        $input: field,
        $label: labelElement || createLabelElement(label)
      }
      : {
        type: _enums.FIELD_TYPE.TEXT,
        label: label,
        required: isFieldRequired(field, labelElement),
        $input: field,
        $label: labelElement || createLabelElement(label)
      }
  }
  if (field instanceof HTMLSelectElement)
    return {
      type: _enums.FIELD_TYPE.SELECT,
      label: label,
      required: isFieldRequired(field, labelElement),
      options: getSelectOptions(field),
      $input: field,
      $label: labelElement || createLabelElement(label)
    };
  if (field instanceof HTMLTextAreaElement) {
    let fieldType = isDateField(label, field) ? _enums.FIELD_TYPE.DATE : _enums.FIELD_TYPE.TEXT,
      rule = {
        type: fieldType,
        label: label,
        required: isFieldRequired(field, labelElement),
        $input: field,
        $label: labelElement || createLabelElement(label)
      };
    return fieldType === _enums.FIELD_TYPE.TEXT
      && "additional information (optional)" === normalizeText(label)
      && (rule.description = "Summarize your relevant experience"),
      rule
  }
  return null
}
function disambiguateGustoDuplicateQuestionLabels(rules) {
  let labelCounts = new Map;
  for (let rule of rules) {
    let normalizedLabel = normalizeText(rule.label);
    labelCounts.set(normalizedLabel, (labelCounts.get(normalizedLabel) || 0) + 1)
  }
  let usedLabels = new Set(rules.map(rule => normalizeText(rule.label))),
    labelIndexes = new Map;
  return rules.map(rule => {
    let uniqueLabel;
    let normalizedLabel = normalizeText(rule.label);
    if (2 > (labelCounts.get(normalizedLabel) || 0)) return rule;
    let questionIndex = labelIndexes.get(normalizedLabel) || 0;
    do questionIndex += 1,
      uniqueLabel = `${rule.label} [Question ${questionIndex}]`;
    while (usedLabels.has(normalizeText(uniqueLabel)))
    return labelIndexes.set(normalizedLabel, questionIndex),
      usedLabels.add(normalizeText(uniqueLabel)),
      { ...rule, label: uniqueLabel }
  })
}
function extractRulesFromForm(formContainer) {
  let fields = Array.from(formContainer.querySelectorAll(FIELD_SELECTOR)),
    rules = [],
    seenRadioNames = new Set,
    seenCheckboxNames = new Set;
  for (let field of fields) {
    if (field instanceof HTMLInputElement && "radio" === field.type && field.name && seenRadioNames.has(field.name)) continue;
    let questionContainer = field instanceof HTMLInputElement && "checkbox" === field.type && field.name ? getQuestionContainer(field) : null,
      isMultiCheckbox = !!(questionContainer && isMultiChoiceQuestion(questionContainer));
    if (isMultiCheckbox && seenCheckboxNames.has(field.name)) continue;
    let rule = buildRuleFromField(field, formContainer);
    rule
      && (field instanceof HTMLInputElement && "radio" === field.type && field.name && seenRadioNames.add(field.name),
        isMultiCheckbox && seenCheckboxNames.add(field.name),
        rules.push(rule))
  }
  return disambiguateGustoDuplicateQuestionLabels(rules)
}
function isPhoneNumberRule(rule) {
  if (rule.type !== _enums.FIELD_TYPE.TEXT) return false;
  let input = rule.$input;
  return !!input
    && "job_applicant_phone" === input.id
    && "job_applicant[phone]" === input.name
    && input.getAttribute?.("data-phone-number-target") === "phone"
}
function buildGustoRequestRules(rules) {
  if (rules.some(rule => normalizeText(rule.label) === normalizeText(PHONE_COUNTRY_CODE_LABEL))) return rules;
  let phoneRuleIndex = rules.findIndex(isPhoneNumberRule);
  if (phoneRuleIndex < 0) return rules;
  let phoneRule = rules[phoneRuleIndex],
    phoneCountryCodeRule = {
      type: _enums.FIELD_TYPE.TEXT,
      label: PHONE_COUNTRY_CODE_LABEL,
      required: false
    },
    phoneRuleWithDescription = { ...phoneRule, description: PHONE_NUMBER_DESCRIPTION };
  return [
    ...rules.slice(0, phoneRuleIndex),
    phoneCountryCodeRule,
    phoneRuleWithDescription,
    ...rules.slice(phoneRuleIndex + 1)
  ]
}
async function extractRules() {
  let formContainer = getFormContainer();
  if (!formContainer) return [];
  let rules = extractRulesFromForm(formContainer);
  return (0, _console.log)("Extracted rules:", rules), rules
}
function getFieldValue(field) {
  if (field instanceof HTMLInputElement) {
    if ("checkbox" === field.type) return field.checked ? "Yes" : "No";
    if ("radio" === field.type) {
      if (!field.name) return field.checked ? field.value : "";
      let checkedRadio = getFormContainer()?.querySelector(`input[type="radio"][name="${CSS.escape(field.name)}"]:checked`);
      return checkedRadio ? getRadioOptionLabel(checkedRadio) : ""
    }
    return field.value || ""
  }
  if (field instanceof HTMLSelectElement) {
    let selectedOption = field.options[field.selectedIndex];
    return cleanLabelText(selectedOption?.textContent || field.value || "")
  }
  return field.value || ""
}
function getGustoSnapshotFromRules(rules, getValue = getFieldValue, getCheckboxLabel = getCheckboxOptionLabel) {
  let snapshot = {};
  for (let rule of rules) {
    let input = rule.$input;
    if (input) {
      if (rule.type === _enums.FIELD_TYPE.CHECKBOX && rule.isMultiCheckboxQuestion) {
        let checkboxes = rule.$checkboxs;
        snapshot[rule.label] = (checkboxes || []).filter(checkbox => checkbox.checked).map(getCheckboxLabel).filter(Boolean).join(", ");
        continue
      }
      snapshot[rule.label] = getValue(input)
    }
  }
  return snapshot
}
async function getFormSnapshot() {
  let formContainer = getFormContainer();
  return formContainer ? getGustoSnapshotFromRules(extractRulesFromForm(formContainer)) : {}
}

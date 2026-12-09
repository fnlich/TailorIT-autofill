import { FIELD_TYPE } from "../../constants/core-enums";
import { getCountryByIso2, decomposePhone } from "../../core/phone-country-code/index";
import { TEXT_INPUT_SELECTOR } from "../../constants/sites/hiringthing";
import { RESUME_LABEL, COVER_LETTER_LABEL } from "../../constants/sites/shared";
export { RESUME_LABEL as HIRINGTHING_RESUME_LABEL };
export { COVER_LETTER_LABEL as HIRINGTHING_COVER_LETTER_LABEL };
export function normalizeHiringThingLabel(label) {
  return label.replace(/\u200b/g, "").replace(/\s*\(required\)\s*/gi, "").replace(/\s+/g, " ").replace(/\s*:\s*$/g, "").trim();
}
export function isHiringThingRequiredLabel(label) {
  return /\(required\)/i.test(label);
}
export function isHiringThingUploadLabel(label) {
  const normalizedLabel = normalizeHiringThingLabel(label).toLowerCase();
  return normalizedLabel.includes("resume") || normalizedLabel.includes("cover letter") || normalizedLabel.includes("additional files");
}
export function getHiringThingUploadKindFromLabel(label) {
  const normalizedLabel = normalizeHiringThingLabel(label).toLowerCase();
  return normalizedLabel.includes("resume") ? "resume" : normalizedLabel.includes("cover letter") ? "coverLetter" : normalizedLabel.includes("additional") ? "additional" : null;
}
export function getHiringThingUploadInputIndex(labels, kind) {
  return labels.findIndex(label => getHiringThingUploadKindFromLabel(label) === kind);
}
export function getHiringThingCoverLetterName(coverLetterName) {
  return coverLetterName?.trim() || "Cover Letter";
}
export function normalizeHiringThingPhoneValue(phone, countryIso2) {
  const trimmedPhone = phone.trim();
  if (!trimmedPhone) return trimmedPhone;
  const country = getCountryByIso2(countryIso2 || "");
  if (country) {
    const nationalDigits = decomposePhone(trimmedPhone).national.replace(/\D/g, "");
    if (nationalDigits) return `+${country.dialCode}${nationalDigits}`;
  }
  if (trimmedPhone.startsWith("+")) return trimmedPhone;
  const digits = trimmedPhone.replace(/\D/g, "");
  return digits ? digits.length === 10 ? `1${digits}` : digits.length === 11 && digits.startsWith("1") ? digits : trimmedPhone : trimmedPhone;
}
export function formatHiringThingDate(date) {
  if (!date) return "";
  if (typeof date === "string") {
    const trimmedDate = date.trim();
    const isoMatch = trimmedDate.match(/^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?/);
    if (isoMatch) return `${isoMatch[2].padStart(2, "0")}/${(isoMatch[3] || "1").padStart(2, "0")}/${isoMatch[1]}`;
    const monthYearMatch = trimmedDate.match(/^([A-Za-z]{3,9})\s+(\d{4})$/);
    if (monthYearMatch) {
      const monthIndex = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(monthYearMatch[1].slice(0, 3).toLowerCase());
      if (monthIndex >= 0) return `${String(monthIndex + 1).padStart(2, "0")}/01/${monthYearMatch[2]}`;
    }
    return trimmedDate;
  }
  if (typeof date === "object") {
    const year = date.year || date.yyyy;
    const month = date.month || date.mm;
    if (year && month) return `${String(month).padStart(2, "0")}/01/${year}`;
  }
  return String(date);
}
function getApplicationForm() {
  return document.querySelector("form#job-application-form");
}
function findFieldLabel(field) {
  if (field.id) {
    const labelForField = document.querySelector(`label[for="${CSS.escape(field.id)}"]`);
    if (labelForField) return labelForField;
  }
  const formGroup = field.closest(".deprecated-form-group, .form-group");
  return formGroup?.querySelector("label") || null;
}
function extractPhoneCountryRule(form) {
  const phoneCountrySelect = form.querySelector('select[name="user.phoneCountry"]');
  if (!phoneCountrySelect || phoneCountrySelect.disabled) return null;
  const labelElement = findFieldLabel(phoneCountrySelect);
  const labelText = labelElement?.textContent || "Country Phone Code";
  const options = Array.from(phoneCountrySelect.options).map(option => (option.textContent || option.value || "").trim()).filter(Boolean);
  return {
    type: FIELD_TYPE.SELECT,
    label: "Country Phone Code",
    required: isHiringThingRequiredLabel(labelText) || phoneCountrySelect.required || phoneCountrySelect.getAttribute("aria-required") === "true",
    options,
    $input: phoneCountrySelect,
    $label: labelElement || phoneCountrySelect
  };
}
function getFieldName(field) {
  return field.name || field.id || "";
}
function resolveStructuredFieldLabel(field, fallbackLabel) {
  const fieldName = getFieldName(field);
  const rowKind = /\.(?:st_date|end_date)$/.test(fieldName) ? getStructuredRowKind(field) : null;
  return /\.st_date$/.test(fieldName) ? rowKind === "education" ? "Education Start" : "Dates of Employment Start" : /\.end_date$/.test(fieldName) ? rowKind === "education" ? "Education End" : "Dates of Employment End" : /\.st_wage$/.test(fieldName) ? "Salary/Wage Start" : /\.end_wage$/.test(fieldName) ? "Salary/Wage End" : fallbackLabel;
}
function getStructuredRowKind(field) {
  return getStructuredRowInfo(field)?.kind || null;
}
function getStructuredRowInfo(field) {
  const fieldName = getFieldName(field);
  const match = fieldName.match(/job_assessment\.question_\d+\.response\.(\d+)\.([^.]+)$/);
  if (!match) return null;
  if (match[2] === "phone") {
    const phoneRowPrefix = fieldName.slice(0, fieldName.lastIndexOf("."));
    const fieldNames = new Set(Array.from(getApplicationForm()?.querySelectorAll("input, textarea") || []).map(getFieldName));
    return fieldNames.has(`${phoneRowPrefix}.name`) && (fieldNames.has(`${phoneRowPrefix}.position`) || fieldNames.has(`${phoneRowPrefix}.duties`)) ? {
      kind: "employment",
      rowIndex: Number(match[1])
    } : null;
  }
  if (["st_date", "end_date"].includes(match[2])) {
    const dateRowPrefix = fieldName.slice(0, fieldName.lastIndexOf("."));
    const isEducationRow = Array.from(getApplicationForm()?.querySelectorAll("input, textarea") || []).some(candidate => {
      const candidateName = getFieldName(candidate);
      return candidateName === `${dateRowPrefix}.institution` || candidateName === `${dateRowPrefix}.degree`;
    });
    return {
      kind: isEducationRow ? "education" : "employment",
      rowIndex: Number(match[1])
    };
  }
  return ["name", "position", "duties", "reason", "st_date", "end_date"].includes(match[2]) ? {
    kind: "employment",
    rowIndex: Number(match[1])
  } : ["institution", "degree", "completed"].includes(match[2]) ? {
    kind: "education",
    rowIndex: Number(match[1])
  } : null;
}
function isStructuredRowField(field) {
  return !!getStructuredRowKind(field);
}
function extractTextRule(input) {
  if (input.disabled || input.readOnly || isStructuredRowField(input) || input instanceof HTMLInputElement && (input.type === "file" || input.type === "hidden" || input.id === "app.where_from" || input.getAttribute("role") === "combobox" || input.closest(".Select"))) return null;
  const labelElement = findFieldLabel(input);
  const labelText = labelElement?.textContent || input.placeholder || input.name || "";
  const label = resolveStructuredFieldLabel(input, normalizeHiringThingLabel(labelText));
  return !label || isHiringThingUploadLabel(label) ? null : {
    type: FIELD_TYPE.TEXT,
    label,
    required: isHiringThingRequiredLabel(labelText) || input.required || input.getAttribute("aria-required") === "true",
    $input: input,
    $label: labelElement || input
  };
}
function extractReactSelectRule(input) {
  if (input.type === "hidden") {
    console.debug("[HiringThing][Conditional] skipped-hidden-select-value");
    return null;
  }
  if (input.disabled || input.getAttribute("role") !== "combobox" && !input.closest(".Select")) return null;
  const labelElement = findFieldLabel(input);
  const labelText = labelElement?.textContent || input.id || "";
  const label = normalizeHiringThingLabel(labelText);
  if (!label) return null;
  const options = getReactSelectOptions(input);
  return {
    type: FIELD_TYPE.SEARCH,
    label,
    required: isHiringThingRequiredLabel(labelText),
    $input: input,
    $label: labelElement || input,
    ...(options.length > 0 ? {
      options
    } : {})
  };
}
function dispatchMouseEvent(target, eventType) {
  const MouseEventConstructor = typeof MouseEvent === "function" ? MouseEvent : Event;
  target.dispatchEvent(new MouseEventConstructor(eventType, {
    bubbles: true,
    cancelable: true
  }));
}
function dispatchEscapeKey(target) {
  const KeyboardEventConstructor = typeof KeyboardEvent === "function" ? KeyboardEvent : Event;
  target.dispatchEvent(new KeyboardEventConstructor("keydown", {
    bubbles: true,
    cancelable: true,
    ...(typeof KeyboardEvent === "function" ? {
      key: "Escape",
      code: "Escape"
    } : {})
  }));
}
function getReferralOptions(input) {
  if (input.id !== "app.where_from") return [];
  const applyButtonGroup = document.querySelector('[data-react-class="HiringThing.Components.ApplyButtonGroup"][data-react-props]');
  const reactPropsJson = applyButtonGroup?.getAttribute("data-react-props");
  if (!reactPropsJson) return [];
  try {
    const reactProps = JSON.parse(reactPropsJson);
    const referralOptions = reactProps?.jobObj?.referral_options;
    if (!Array.isArray(referralOptions)) return [];
    return Array.from(new Set([...referralOptions, "Other"].map(option => String(option || "").replace(/\s+/g, " ").trim()).filter(Boolean)));
  } catch {
    return [];
  }
}
function closeSelectMenu(input) {
  dispatchEscapeKey(input);
  if (document.querySelector(".Select-option")) {
    dispatchMouseEvent(document.body, "mousedown");
    dispatchMouseEvent(document.body, "mouseup");
    dispatchMouseEvent(document.body, "click");
  }
}
function getReactSelectOptions(input) {
  const referralOptions = getReferralOptions(input);
  if (referralOptions.length > 0) return referralOptions;
  const selectContainer = input.closest(".Select");
  const control = selectContainer?.querySelector(".Select-control") || selectContainer;
  if (!selectContainer || !control) return [];
  const wasOpen = selectContainer.classList.contains("is-open");
  dispatchMouseEvent(control, "mousedown");
  const optionLabels = Array.from(document.querySelectorAll(".Select-option")).map(option => (option.getAttribute("aria-label") || option.textContent || "").replace(/\s+/g, " ").trim()).filter(Boolean);
  if (!wasOpen) closeSelectMenu(input);
  return Array.from(new Set(optionLabels));
}
function findQuestionLabel(container) {
  return container.querySelector(".form-field-label, .field-label, label:not(.radio-option-label)") || container.querySelector("label");
}
function extractRadioGroupRules(form) {
  const radiosByName = new Map();
  for (const radio of Array.from(form.querySelectorAll('input[type="radio"]'))) {
    if (!radio.name) continue;
    const radioGroup = radiosByName.get(radio.name) || [];
    radioGroup.push(radio);
    radiosByName.set(radio.name, radioGroup);
  }
  const rules = [];
  for (const radios of radiosByName.values()) {
    const firstRadio = radios[0];
    if (isStructuredRowField(firstRadio)) continue;
    const container = firstRadio.closest(".form-field-container") || firstRadio.closest(".deprecated-form-group") || firstRadio.closest("fieldset");
    if (!container) continue;
    const labelElement = findQuestionLabel(container);
    const labelText = labelElement?.textContent || "";
    const label = normalizeHiringThingLabel(labelText);
    const options = radios.map(radio => radio.getAttribute("aria-label") || radio.value || "").map(optionText => optionText.trim()).filter(Boolean);
    if (label && options.length !== 0) rules.push({
      type: FIELD_TYPE.RADIOGROUP,
      label,
      required: isHiringThingRequiredLabel(labelText),
      $input: firstRadio,
      $label: labelElement || container,
      $radioParent: container,
      options
    });
  }
  return rules;
}
function getStructuredFieldType(kind) {
  return kind === "education" ? FIELD_TYPE.EDUCATION : FIELD_TYPE.EMPLOYMENT;
}
function getStructuredLabel(kind) {
  return kind === "education" ? "Education" : "Employment";
}
function buildChildOptions(children) {
  return children.map(child => ({
    label: child.label,
    type: child.type,
    ...(Array.isArray(child.options) && child.options.length > 0 ? {
      options: child.options
    } : {})
  }));
}
function extractStructuredTextRule(input) {
  const labelElement = findFieldLabel(input);
  const labelText = labelElement?.textContent || input.placeholder || input.name || "";
  const label = resolveStructuredFieldLabel(input, normalizeHiringThingLabel(labelText));
  return label ? {
    type: FIELD_TYPE.TEXT,
    label,
    required: isHiringThingRequiredLabel(labelText) || input.required || input.getAttribute("aria-required") === "true",
    $input: input,
    $label: labelElement || input
  } : null;
}
function extractStructuredRadioRule(radios) {
  const firstRadio = radios[0];
  const container = firstRadio.closest(".form-field-container") || firstRadio.closest(".deprecated-form-group") || firstRadio.closest("fieldset");
  if (!container) return null;
  const labelElement = findQuestionLabel(container);
  const labelText = labelElement?.textContent || "";
  const label = normalizeHiringThingLabel(labelText);
  const options = radios.map(radio => radio.getAttribute("aria-label") || radio.value || "").map(optionText => optionText.trim()).filter(Boolean);
  return label && options.length !== 0 ? {
    type: FIELD_TYPE.RADIOGROUP,
    label,
    required: isHiringThingRequiredLabel(labelText),
    $input: firstRadio,
    $label: labelElement || container,
    $radioParent: container,
    options
  } : null;
}
function extractStructuredRules(form) {
  const rowsByKey = new Map();
  const radiosByName = new Map();
  const getOrCreateRow = rowInfo => {
    const rowKey = `${rowInfo.kind}:${rowInfo.rowIndex}`;
    const existingRow = rowsByKey.get(rowKey);
    if (existingRow) return existingRow;
    const row = {
      kind: rowInfo.kind,
      rowIndex: rowInfo.rowIndex,
      children: []
    };
    rowsByKey.set(rowKey, row);
    return row;
  };
  for (const field of Array.from(form.querySelectorAll("input, textarea"))) {
    const fieldRowInfo = getStructuredRowInfo(field);
    if (!fieldRowInfo) continue;
    if (field instanceof HTMLInputElement && field.type === "radio") {
      const radioGroup = radiosByName.get(field.name) || [];
      radioGroup.push(field);
      radiosByName.set(field.name, radioGroup);
      continue;
    }
    const textRule = extractStructuredTextRule(field);
    if (textRule) getOrCreateRow(fieldRowInfo).children.push(textRule);
  }
  for (const radios of radiosByName.values()) {
    const radioRowInfo = getStructuredRowInfo(radios[0]);
    const radioRule = extractStructuredRadioRule(radios);
    if (radioRowInfo && radioRule) getOrCreateRow(radioRowInfo).children.push(radioRule);
  }
  return Array.from(rowsByKey.values()).sort((rowA, rowB) => rowA.kind !== rowB.kind ? rowA.kind === "employment" ? -1 : 1 : rowA.rowIndex - rowB.rowIndex).map(({
    kind,
    children
  }) => children.length === 0 ? null : {
    label: getStructuredLabel(kind),
    required: children.some(child => child.required),
    type: getStructuredFieldType(kind),
    children,
    options: buildChildOptions(children)
  }).filter(rule => !!rule);
}
export function getHiringThingCheckboxLabel(checkbox) {
  return (checkbox.closest(".checkbox-option-label")?.textContent?.trim() || checkbox.closest("label")?.textContent?.trim() || checkbox.getAttribute("aria-label")?.trim() || checkbox.value || "").replace(/\s+/g, " ").trim();
}
function extractCheckboxRules(form) {
  const rules = [];
  const groupedRulesByContainer = new Map();
  for (const checkbox of Array.from(form.querySelectorAll('input[type="checkbox"]'))) {
    const optionWrapper = checkbox.closest(".checkbox-option-label");
    const fieldContainer = optionWrapper ? checkbox.closest(".form-field-container") : null;
    const questionLabel = fieldContainer?.querySelector(".form-field-label");
    const labelElement = questionLabel || optionWrapper || checkbox.closest("label");
    const optionLabel = getHiringThingCheckboxLabel(checkbox);
    const labelText = questionLabel?.textContent?.trim() || optionLabel;
    const label = normalizeHiringThingLabel(labelText);
    if (!label || !optionLabel) {
      console.info("[HiringThing][Checkbox] missing option label", {
        hasQuestionLabel: !!questionLabel,
        hasOptionWrapper: !!optionWrapper,
        hasOptionText: !!optionLabel
      });
      continue;
    }
    const isRequired = isHiringThingRequiredLabel(labelText) || checkbox.required || checkbox.getAttribute("aria-required") === "true";
    const groupName = fieldContainer && questionLabel && checkbox.name ? checkbox.name : null;
    const existingRule = groupName ? groupedRulesByContainer.get(fieldContainer)?.get(groupName) : null;
    if (existingRule) {
      existingRule.$checkboxs.push(checkbox);
      existingRule.options.push(optionLabel);
      existingRule.required ||= isRequired;
      continue;
    }
    const rule = {
      type: FIELD_TYPE.CHECKBOX,
      label,
      required: isRequired,
      $input: checkbox,
      $label: labelElement || checkbox,
      $checkboxs: [checkbox],
      options: [optionLabel]
    };
    rules.push(rule);
    if (groupName) {
      const rulesByName = groupedRulesByContainer.get(fieldContainer) || new Map();
      rulesByName.set(groupName, rule);
      groupedRulesByContainer.set(fieldContainer, rulesByName);
    }
  }
  for (const containerRules of groupedRulesByContainer.values()) for (const groupedRule of containerRules.values()) console.info("[HiringThing][Checkbox] question extracted", {
    labelSource: "form-field-label",
    optionCount: groupedRule.options.length,
    required: groupedRule.required
  });
  return rules;
}
function getAddressSelectOrder(rule) {
  const label = rule.label.toLowerCase();
  return label === "country" ? 0 : label.includes("state") || label.includes("province") ? 1 : 2;
}
export function extractRules() {
  const form = getApplicationForm();
  if (!form) return [];
  const textInputs = Array.from(form.querySelectorAll(TEXT_INPUT_SELECTOR));
  const textRules = textInputs.map(extractTextRule).filter(rule => !!rule);
  const repeatedFieldSuffixes = textInputs.map(input => getFieldName(input).match(/\.(st_date|end_date|st_wage|end_wage)$/)?.[1]).filter(suffix => !!suffix);
  if (repeatedFieldSuffixes.some(suffix => suffix.endsWith("date")) && repeatedFieldSuffixes.some(suffix => suffix.endsWith("wage"))) console.info("[HiringThing][Employment] disambiguated repeated labels", {
    fields: repeatedFieldSuffixes
  });
  const phoneCountryRule = extractPhoneCountryRule(form);
  const selectInputs = Array.from(form.querySelectorAll('input[role="combobox"], .Select input'));
  const selectRules = Array.from(new Set(selectInputs)).map(extractReactSelectRule).filter(rule => !!rule).filter((rule, index, allRules) => allRules.findIndex(otherRule => otherRule.label === rule.label) === index).sort((ruleA, ruleB) => getAddressSelectOrder(ruleA) - getAddressSelectOrder(ruleB));
  return [...(phoneCountryRule ? [phoneCountryRule] : []), ...textRules, ...selectRules, ...extractStructuredRules(form), ...extractRadioGroupRules(form), ...extractCheckboxRules(form)];
}
function getReactSelectValueLabel(input) {
  const selectContainer = input.closest(".Select");
  return selectContainer?.querySelector(".Select-value-label")?.textContent?.replace(/\s+/g, " ").trim() || "";
}
function getRuleValue(rule) {
  if (rule.type === FIELD_TYPE.SEARCH && rule.$input?.getAttribute("role") === "combobox") return getReactSelectValueLabel(rule.$input) || (rule.$input.value || "").trim();
  if (rule.type === FIELD_TYPE.TEXT) return (rule.$input?.value || "").trim();
  if (rule.type === FIELD_TYPE.SELECT) {
    const select = rule.$input;
    return (select.selectedOptions?.[0]?.textContent || select.value || "").trim();
  }
  if (rule.type === FIELD_TYPE.RADIOGROUP) {
    const radios = Array.from(rule.$radioParent.querySelectorAll('input[type="radio"]'));
    const checkedRadio = radios.find(radio => radio.checked);
    return checkedRadio?.getAttribute("aria-label") || checkedRadio?.value || "";
  }
  return rule.type === FIELD_TYPE.CHECKBOX ? (rule.$checkboxs || []).filter(checkbox => checkbox.checked).map(checkbox => getHiringThingCheckboxLabel(checkbox)) : rule.type === FIELD_TYPE.SEARCH ? getReactSelectValueLabel(rule.$input) || (rule.$input.value || "").trim() : "";
}
export function getFormSnapshot(rules = extractRules()) {
  return Object.fromEntries(rules.map(rule => [rule.label, getRuleValue(rule)]));
}

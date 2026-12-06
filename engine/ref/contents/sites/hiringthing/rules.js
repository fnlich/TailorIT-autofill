var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "HIRINGTHING_RESUME_LABEL", () => HIRINGTHING_RESUME_LABEL),
  parcelHelpers.export(
    exports,
    "HIRINGTHING_COVER_LETTER_LABEL",
    () => HIRINGTHING_COVER_LETTER_LABEL
  ),
  parcelHelpers.export(exports, "normalizeHiringThingLabel", () => normalizeHiringThingLabel),
  parcelHelpers.export(exports, "isHiringThingRequiredLabel", () => isHiringThingRequiredLabel),
  parcelHelpers.export(exports, "isHiringThingUploadLabel", () => isHiringThingUploadLabel),
  parcelHelpers.export(
    exports,
    "getHiringThingUploadKindFromLabel",
    () => getHiringThingUploadKindFromLabel
  ),
  parcelHelpers.export(
    exports,
    "getHiringThingUploadInputIndex",
    () => getHiringThingUploadInputIndex
  ),
  parcelHelpers.export(
    exports,
    "getHiringThingCoverLetterName",
    () => getHiringThingCoverLetterName
  ),
  parcelHelpers.export(
    exports,
    "normalizeHiringThingPhoneValue",
    () => normalizeHiringThingPhoneValue
  ),
  parcelHelpers.export(exports, "formatHiringThingDate", () => formatHiringThingDate),
  parcelHelpers.export(
    exports,
    "getHiringThingCheckboxLabel",
    () => getHiringThingCheckboxLabel
  ),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums"),
  _phoneCountryCode = require("~core/phone-country-code");
let HIRINGTHING_RESUME_LABEL = "Resume/CV",
  HIRINGTHING_COVER_LETTER_LABEL = "Cover Letter",
  TEXT_INPUT_SELECTOR = 'input[type="text"], input[type="email"], input[type="tel"], input[type="url"], textarea';
function normalizeHiringThingLabel(label) {
  return label
    .replace(/\u200b/g, "")
    .replace(/\s*\(required\)\s*/gi, "")
    .replace(/\s+/g, " ")
    .replace(
      /\s*:\s*$/g,
      ""
    )
    .trim()
}
function isHiringThingRequiredLabel(label) {
  return /\(required\)/i.test(label)
}
function isHiringThingUploadLabel(label) {
  let normalizedLabel = normalizeHiringThingLabel(label).toLowerCase();
  return normalizedLabel.includes("resume")
    || normalizedLabel.includes("cover letter")
    || normalizedLabel.includes("additional files")
}
function getHiringThingUploadKindFromLabel(label) {
  let normalizedLabel = normalizeHiringThingLabel(label).toLowerCase();
  return normalizedLabel.includes("resume")
    ? "resume"
    : normalizedLabel.includes("cover letter")
      ? "coverLetter"
      : normalizedLabel.includes("additional") ? "additional" : null
}
function getHiringThingUploadInputIndex(labels, kind) {
  return labels.findIndex(label => getHiringThingUploadKindFromLabel(label) === kind)
}
function getHiringThingCoverLetterName(coverLetterName) {
  return coverLetterName?.trim() || "Cover Letter"
}
function normalizeHiringThingPhoneValue(phone, countryIso2) {
  let trimmedPhone = phone.trim();
  if (!trimmedPhone) return trimmedPhone;
  let country = (0, _phoneCountryCode.getCountryByIso2)(countryIso2 || "");
  if (country) {
    let nationalDigits = (0, _phoneCountryCode.decomposePhone)(trimmedPhone).national.replace(/\D/g, "");
    if (nationalDigits) return`+${country.dialCode}${nationalDigits}`
  }
  if (trimmedPhone.startsWith("+")) return trimmedPhone;
  let digits = trimmedPhone.replace(/\D/g, "");
  return digits
    ? 10 === digits.length ? `1${digits}` : 11 === digits.length && digits.startsWith("1") ? digits : trimmedPhone
    : trimmedPhone
}
function formatHiringThingDate(date) {
  if (!date) return "";
  if ("string" == typeof date) {
    let trimmedDate = date.trim(),
      isoMatch = trimmedDate.match(/^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?/);
    if (isoMatch) return`${isoMatch[2].padStart(2, "0")}/${(isoMatch[3] || "1").padStart(2, "0")}/${isoMatch[1]}`;
    let monthYearMatch = trimmedDate.match(/^([A-Za-z]{3,9})\s+(\d{4})$/);
    if (monthYearMatch) {
      let monthIndex = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(monthYearMatch[1].slice(0, 3).toLowerCase());
      if (monthIndex >= 0) return`${String(monthIndex + 1).padStart(2, "0")}/01/${monthYearMatch[2]}`
    }
    return trimmedDate
  }
  if ("object" == typeof date) {
    let year = date.year || date.yyyy, month = date.month || date.mm;
    if (year && month) return`${String(month).padStart(2, "0")}/01/${year}`
  }
  return String(date)
}
function getApplicationForm() {
  return document.querySelector("form#job-application-form")
}
function findFieldLabel(field) {
  if (field.id) {
    let labelForField = document.querySelector(`label[for="${CSS.escape(field.id)}"]`);
    if (labelForField) return labelForField
  }
  let formGroup = field.closest(".deprecated-form-group, .form-group");
  return formGroup?.querySelector("label") || null
}
function extractPhoneCountryRule(form) {
  let phoneCountrySelect = form.querySelector('select[name="user.phoneCountry"]');
  if (!phoneCountrySelect || phoneCountrySelect.disabled) return null;
  let labelElement = findFieldLabel(phoneCountrySelect),
    labelText = labelElement?.textContent || "Country Phone Code",
    options = Array
      .from(phoneCountrySelect.options)
      .map(option => (option.textContent || option.value || "").trim())
      .filter(Boolean);
  return {
    type: _enums.FIELD_TYPE.SELECT,
    label: "Country Phone Code",
    required: isHiringThingRequiredLabel(labelText)
      || phoneCountrySelect.required
      || "true" === phoneCountrySelect.getAttribute("aria-required"),
    options: options,
    $input: phoneCountrySelect,
    $label: labelElement || phoneCountrySelect
  }
}
function getFieldName(field) {
  return field.name || field.id || ""
}
function resolveStructuredFieldLabel(field, fallbackLabel) {
  let fieldName = getFieldName(field),
    rowKind = /\.(?:st_date|end_date)$/.test(fieldName) ? getStructuredRowKind(field) : null;
  return /\.st_date$/.test(fieldName)
    ? "education" === rowKind ? "Education Start" : "Dates of Employment Start"
    : /\.end_date$/.test(fieldName)
      ? "education" === rowKind ? "Education End" : "Dates of Employment End"
      : /\.st_wage$/.test(fieldName) ? "Salary/Wage Start" : /\.end_wage$/.test(fieldName) ? "Salary/Wage End" : fallbackLabel
}
function getStructuredRowKind(field) {
  return getStructuredRowInfo(field)?.kind || null
}
function getStructuredRowInfo(field) {
  let fieldName = getFieldName(field),
    match = fieldName.match(/job_assessment\.question_\d+\.response\.(\d+)\.([^.]+)$/);
  if (!match) return null;
  if ("phone" === match[2]) {
    let phoneRowPrefix = fieldName.slice(0, fieldName.lastIndexOf(".")),
      fieldNames = new Set(Array.from(getApplicationForm()?.querySelectorAll("input, textarea") || []).map(getFieldName));
    return fieldNames.has(`${phoneRowPrefix}.name`)
      && (fieldNames.has(`${phoneRowPrefix}.position`) || fieldNames.has(`${phoneRowPrefix}.duties`))
      ? { kind: "employment", rowIndex: Number(match[1]) }
      : null
  }
  if (["st_date", "end_date"].includes(match[2])) {
    let dateRowPrefix = fieldName.slice(0, fieldName.lastIndexOf(".")),
      isEducationRow = Array.from(getApplicationForm()?.querySelectorAll("input, textarea") || [])
        .some(candidate => {
          let candidateName = getFieldName(candidate);
          return candidateName === `${dateRowPrefix}.institution` || candidateName === `${dateRowPrefix}.degree`
        });
    return { kind: isEducationRow ? "education" : "employment", rowIndex: Number(match[1]) }
  }
  return ["name", "position", "duties", "reason", "st_date", "end_date"].includes(match[2])
    ? { kind: "employment", rowIndex: Number(match[1]) }
    : ["institution", "degree", "completed"].includes(match[2]) ? { kind: "education", rowIndex: Number(match[1]) } : null
}
function isStructuredRowField(field) {
  return !!getStructuredRowKind(field)
}
function extractTextRule(input) {
  if (input.disabled
    || input.readOnly
    || isStructuredRowField(input)
    || input instanceof HTMLInputElement
      && ("file" === input.type
        || "hidden" === input.type
        || "app.where_from" === input.id
        || "combobox" === input.getAttribute("role")
        || input.closest(".Select")))
    return null;
  let labelElement = findFieldLabel(input),
    labelText = labelElement?.textContent || input.placeholder || input.name || "",
    label = resolveStructuredFieldLabel(input, normalizeHiringThingLabel(labelText));
  return !label || isHiringThingUploadLabel(label)
    ? null
    : {
      type: _enums.FIELD_TYPE.TEXT,
      label: label,
      required: isHiringThingRequiredLabel(labelText) || input.required || "true" === input.getAttribute("aria-required"),
      $input: input,
      $label: labelElement || input
    }
}
function extractReactSelectRule(input) {
  if ("hidden" === input.type)
    return console.debug("[HiringThing][Conditional] skipped-hidden-select-value"),
      null;
  if (input.disabled || "combobox" !== input.getAttribute("role") && !input.closest(".Select")) return null;
  let labelElement = findFieldLabel(input),
    labelText = labelElement?.textContent || input.id || "",
    label = normalizeHiringThingLabel(labelText);
  if (!label) return null;
  let options = getReactSelectOptions(input);
  return {
    type: _enums.FIELD_TYPE.SEARCH,
    label: label,
    required: isHiringThingRequiredLabel(labelText),
    $input: input,
    $label: labelElement || input,
    ...options.length > 0 ? { options: options } : {}
  }
}
function dispatchMouseEvent(target, eventType) {
  let MouseEventConstructor = "function" == typeof MouseEvent ? MouseEvent : Event;
  target.dispatchEvent(new MouseEventConstructor(eventType, { bubbles: true, cancelable: true }))
}
function dispatchEscapeKey(target) {
  let KeyboardEventConstructor = "function" == typeof KeyboardEvent ? KeyboardEvent : Event;
  target.dispatchEvent(new KeyboardEventConstructor("keydown", {
    bubbles: true,
    cancelable: true,
    ..."function" == typeof KeyboardEvent ? { key: "Escape", code: "Escape" } : {}
  }))
}
function getReferralOptions(input) {
  if ("app.where_from" !== input.id) return [];
  let applyButtonGroup = document.querySelector('[data-react-class="HiringThing.Components.ApplyButtonGroup"][data-react-props]'),
    reactPropsJson = applyButtonGroup?.getAttribute("data-react-props");
  if (!reactPropsJson) return [];
  try {
    let reactProps = JSON.parse(reactPropsJson),
      referralOptions = reactProps?.jobObj?.referral_options;
    if (!Array.isArray(referralOptions)) return [];
    return Array.from(new Set([...referralOptions, "Other"].map(option => String(option || "").replace(/\s+/g, " ").trim())
      .filter(Boolean)))
  } catch {
    return []
  }
}
function closeSelectMenu(input) {
  dispatchEscapeKey(input),
    document.querySelector(".Select-option")
      && (dispatchMouseEvent(document.body, "mousedown"),
        dispatchMouseEvent(document.body, "mouseup"),
        dispatchMouseEvent(document.body, "click"))
}
function getReactSelectOptions(input) {
  let referralOptions = getReferralOptions(input);
  if (referralOptions.length > 0) return referralOptions;
  let selectContainer = input.closest(".Select"),
    control = selectContainer?.querySelector(".Select-control") || selectContainer;
  if (!selectContainer || !control) return [];
  let wasOpen = selectContainer.classList.contains("is-open");
  dispatchMouseEvent(control, "mousedown");
  let optionLabels = Array
    .from(document.querySelectorAll(".Select-option"))
    .map(option => (option.getAttribute("aria-label") || option.textContent || "").replace(/\s+/g, " ").trim())
    .filter(Boolean);
  return wasOpen || closeSelectMenu(input),
    Array.from(new Set(optionLabels))
}
function findQuestionLabel(container) {
  return container.querySelector(".form-field-label, .field-label, label:not(.radio-option-label)")
    || container.querySelector("label")
}
function extractRadioGroupRules(form) {
  let radiosByName = new Map;
  for (let radio of Array.from(form.querySelectorAll('input[type="radio"]'))) {
    if (!radio.name) continue;
    let radioGroup = radiosByName.get(radio.name) || [];
    radioGroup.push(radio),
      radiosByName.set(radio.name, radioGroup)
  }
  let rules = [];
  for (let radios of radiosByName.values()) {
    let firstRadio = radios[0];
    if (isStructuredRowField(firstRadio)) continue;
    let container = firstRadio.closest(".form-field-container")
      || firstRadio.closest(".deprecated-form-group")
      || firstRadio.closest("fieldset");
    if (!container) continue;
    let labelElement = findQuestionLabel(container),
      labelText = labelElement?.textContent || "",
      label = normalizeHiringThingLabel(labelText),
      options = radios
        .map(radio => radio.getAttribute("aria-label") || radio.value || "")
        .map(optionText => optionText.trim())
        .filter(Boolean);
    label
      && 0 !== options.length
      && rules.push({
        type: _enums.FIELD_TYPE.RADIOGROUP,
        label: label,
        required: isHiringThingRequiredLabel(labelText),
        $input: firstRadio,
        $label: labelElement || container,
        $radioParent: container,
        options: options
      })
  }
  return rules
}
function getStructuredFieldType(kind) {
  return "education" === kind ? _enums.FIELD_TYPE.EDUCATION : _enums.FIELD_TYPE.EMPLOYMENT
}
function getStructuredLabel(kind) {
  return "education" === kind ? "Education" : "Employment"
}
function buildChildOptions(children) {
  return children.map(child => ({
    label: child.label,
    type: child.type,
    ...Array.isArray(child.options) && child.options.length > 0 ? { options: child.options } : {}
  }))
}
function extractStructuredTextRule(input) {
  let labelElement = findFieldLabel(input),
    labelText = labelElement?.textContent || input.placeholder || input.name || "",
    label = resolveStructuredFieldLabel(input, normalizeHiringThingLabel(labelText));
  return label
    ? {
      type: _enums.FIELD_TYPE.TEXT,
      label: label,
      required: isHiringThingRequiredLabel(labelText) || input.required || "true" === input.getAttribute("aria-required"),
      $input: input,
      $label: labelElement || input
    }
    : null
}
function extractStructuredRadioRule(radios) {
  let firstRadio = radios[0],
    container = firstRadio.closest(".form-field-container")
      || firstRadio.closest(".deprecated-form-group")
      || firstRadio.closest("fieldset");
  if (!container) return null;
  let labelElement = findQuestionLabel(container),
    labelText = labelElement?.textContent || "",
    label = normalizeHiringThingLabel(labelText),
    options = radios
      .map(radio => radio.getAttribute("aria-label") || radio.value || "")
      .map(optionText => optionText.trim())
      .filter(Boolean);
  return label && 0 !== options.length
    ? {
      type: _enums.FIELD_TYPE.RADIOGROUP,
      label: label,
      required: isHiringThingRequiredLabel(labelText),
      $input: firstRadio,
      $label: labelElement || container,
      $radioParent: container,
      options: options
    }
    : null
}
function extractStructuredRules(form) {
  let rowsByKey = new Map,
    radiosByName = new Map,
    getOrCreateRow = rowInfo => {
      let rowKey = `${rowInfo.kind}:${rowInfo.rowIndex}`,
        existingRow = rowsByKey.get(rowKey);
      if (existingRow) return existingRow;
      let row = { kind: rowInfo.kind, rowIndex: rowInfo.rowIndex, children: [] };
      return rowsByKey.set(rowKey, row), row
    };
  for (let field of Array.from(form.querySelectorAll("input, textarea"))) {
    let fieldRowInfo = getStructuredRowInfo(field);
    if (!fieldRowInfo) continue;
    if (field instanceof HTMLInputElement && "radio" === field.type) {
      let radioGroup = radiosByName.get(field.name) || [];
      radioGroup.push(field),
        radiosByName.set(field.name, radioGroup);
      continue
    }
    let textRule = extractStructuredTextRule(field);
    textRule && getOrCreateRow(fieldRowInfo).children.push(textRule)
  }
  for (let radios of radiosByName.values()) {
    let radioRowInfo = getStructuredRowInfo(radios[0]),
      radioRule = extractStructuredRadioRule(radios);
    radioRowInfo && radioRule && getOrCreateRow(radioRowInfo).children.push(radioRule)
  }
  return Array
    .from(rowsByKey.values())
    .sort((rowA, rowB) => rowA.kind !== rowB.kind ? "employment" === rowA.kind ? -1 : 1 : rowA.rowIndex - rowB.rowIndex)
    .map(({ kind: kind, children: children }) => 0 === children.length
      ? null
      : {
        label: getStructuredLabel(kind),
        required: children.some(child => child.required),
        type: getStructuredFieldType(kind),
        children: children,
        options: buildChildOptions(children)
      })
    .filter(rule => !!rule)
}
function getHiringThingCheckboxLabel(checkbox) {
  return (checkbox.closest(".checkbox-option-label")?.textContent?.trim()
      || checkbox.closest("label")?.textContent?.trim()
      || checkbox.getAttribute("aria-label")?.trim()
      || checkbox.value
      || "").replace(
      /\s+/g,
      " "
    )
    .trim()
}
function extractCheckboxRules(form) {
  let rules = [], groupedRulesByContainer = new Map;
  for (let checkbox of Array.from(form.querySelectorAll('input[type="checkbox"]'))) {
    let optionWrapper = checkbox.closest(".checkbox-option-label"),
      fieldContainer = optionWrapper ? checkbox.closest(".form-field-container") : null,
      questionLabel = fieldContainer?.querySelector(".form-field-label"),
      labelElement = questionLabel || optionWrapper || checkbox.closest("label"),
      optionLabel = getHiringThingCheckboxLabel(checkbox),
      labelText = questionLabel?.textContent?.trim() || optionLabel,
      label = normalizeHiringThingLabel(labelText);
    if (!label || !optionLabel) {
      console.info("[HiringThing][Checkbox] missing option label", {
        hasQuestionLabel: !!questionLabel,
        hasOptionWrapper: !!optionWrapper,
        hasOptionText: !!optionLabel
      });
      continue
    }
    let isRequired = isHiringThingRequiredLabel(labelText) || checkbox.required || "true" === checkbox.getAttribute("aria-required"),
      groupName = fieldContainer && questionLabel && checkbox.name ? checkbox.name : null,
      existingRule = groupName ? groupedRulesByContainer.get(fieldContainer)?.get(groupName) : null;
    if (existingRule) {
      existingRule.$checkboxs.push(checkbox),
        existingRule.options.push(optionLabel),
        existingRule.required ||= isRequired;
      continue
    }
    let rule = {
      type: _enums.FIELD_TYPE.CHECKBOX,
      label: label,
      required: isRequired,
      $input: checkbox,
      $label: labelElement || checkbox,
      $checkboxs: [checkbox],
      options: [optionLabel]
    };
    if (rules.push(rule), groupName) {
      let rulesByName = groupedRulesByContainer.get(fieldContainer) || new Map;
      rulesByName.set(groupName, rule),
        groupedRulesByContainer.set(fieldContainer, rulesByName)
    }
  }
  for (let containerRules of groupedRulesByContainer.values())
    for (let groupedRule of containerRules.values())
      console.info("[HiringThing][Checkbox] question extracted", {
        labelSource: "form-field-label",
        optionCount: groupedRule.options.length,
        required: groupedRule.required
      });
  return rules
}
function getAddressSelectOrder(rule) {
  let label = rule.label.toLowerCase();
  return "country" === label ? 0 : label.includes("state") || label.includes("province") ? 1 : 2
}
function extractRules() {
  let form = getApplicationForm();
  if (!form) return [];
  let textInputs = Array.from(form.querySelectorAll(TEXT_INPUT_SELECTOR)),
    textRules = textInputs.map(extractTextRule).filter(rule => !!rule),
    repeatedFieldSuffixes = textInputs.map(input => getFieldName(input).match(/\.(st_date|end_date|st_wage|end_wage)$/)?.[1])
      .filter(suffix => !!suffix);
  repeatedFieldSuffixes.some(suffix => suffix.endsWith("date"))
    && repeatedFieldSuffixes.some(suffix => suffix.endsWith("wage"))
    && console.info(
      "[HiringThing][Employment] disambiguated repeated labels",
      { fields: repeatedFieldSuffixes }
    );
  let phoneCountryRule = extractPhoneCountryRule(form),
    selectInputs = Array.from(form.querySelectorAll('input[role="combobox"], .Select input')),
    selectRules = Array
      .from(new Set(selectInputs))
      .map(extractReactSelectRule)
      .filter(rule => !!rule)
      .filter((rule, index, allRules) => allRules.findIndex(otherRule => otherRule.label === rule.label) === index)
      .sort((ruleA, ruleB) => getAddressSelectOrder(ruleA) - getAddressSelectOrder(ruleB));
  return [
    ...phoneCountryRule ? [phoneCountryRule] : [],
    ...textRules,
    ...selectRules,
    ...extractStructuredRules(form),
    ...extractRadioGroupRules(form),
    ...extractCheckboxRules(form)
  ]
}
function getReactSelectValueLabel(input) {
  let selectContainer = input.closest(".Select");
  return selectContainer?.querySelector(".Select-value-label")?.textContent?.replace(/\s+/g, " ").trim() || ""
}
function getRuleValue(rule) {
  if (rule.type === _enums.FIELD_TYPE.SEARCH && rule.$input?.getAttribute("role") === "combobox")
    return getReactSelectValueLabel(rule.$input) || (rule.$input.value || "").trim();
  if (rule.type === _enums.FIELD_TYPE.TEXT) return (rule.$input?.value || "").trim();
  if (rule.type === _enums.FIELD_TYPE.SELECT) {
    let select = rule.$input;
    return (select.selectedOptions?.[0]?.textContent || select.value || "").trim()
  }
  if (rule.type === _enums.FIELD_TYPE.RADIOGROUP) {
    let radios = Array.from(rule.$radioParent.querySelectorAll('input[type="radio"]')),
      checkedRadio = radios.find(radio => radio.checked);
    return checkedRadio?.getAttribute("aria-label") || checkedRadio?.value || ""
  }
  return rule.type === _enums.FIELD_TYPE.CHECKBOX
    ? (rule.$checkboxs || []).filter(checkbox => checkbox.checked)
      .map(checkbox => getHiringThingCheckboxLabel(checkbox))
    : rule.type === _enums.FIELD_TYPE.SEARCH ? getReactSelectValueLabel(rule.$input) || (rule.$input.value || "").trim() : ""
}
function getFormSnapshot(rules = extractRules()) {
  return Object.fromEntries(rules.map(rule => [rule.label, getRuleValue(rule)]))
}

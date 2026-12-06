var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getFormContainer", () => getFormContainer),
  parcelHelpers.export(exports, "getCoverLetterInput", () => getCoverLetterInput),
  parcelHelpers.export(exports, "isCoverLetterRequired", () => isCoverLetterRequired),
  parcelHelpers.export(exports, "getEducationRules", () => getEducationRules),
  parcelHelpers.export(exports, "getExperienceRules", () => getExperienceRules),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums"),
  _answer = require("./answer");
function getFormContainer() {
  return document.querySelector('form.form-template[data-dd="true"][data-call-to-action--form-target="form"][id^="new_form_submission_"][enctype="multipart/form-data"][action*="/call_to_actions/"][action*="/form_submissions"][method="post"]')
}
function getCoverLetterInput() {
  let coverLetterInput = document.querySelector('.form-group.cover-letter input[type="file"]');
  if (coverLetterInput) return coverLetterInput;
  let fileInputs = Array.from(document.querySelectorAll('input[type="file"]'));
  for (let fileInput of fileInputs) {
    let label = fileInput.id ? document.querySelector(`label[for="${fileInput.id}"]`) : fileInput.closest("label");
    if ("cover letter" === (0, _answer.getVisibleLabelText)(label).toLowerCase()) return fileInput
  }
  return null
}
function isCoverLetterRequired(input) {
  let label = input.id ? document.querySelector(`label[for="${input.id}"]`) : input.closest("label"),
    labelText = label?.textContent || "";
  return input.required
    || "true" === input.getAttribute("aria-required")
    || /\*/.test(labelText)
    || /\(\s*required\s*\)/i.test(labelText)
    || label?.querySelector(".question-label-required") !== null
}
function isHiddenElement(element) {
  let style = window.getComputedStyle(element);
  return "none" === style.display || "hidden" === style.visibility || "hidden" === element.getAttribute("type")
}
function isInEducationSection(element) {
  return !!element.closest(".greenhouse-education")
}
function isJobAlertField(element) {
  let fieldset = element.closest("fieldset");
  return fieldset instanceof HTMLFieldSetElement
    && null !== fieldset.querySelector('input[type="hidden"][name*="[kind]"][value="job_alert"]')
}
function findLabelElement(field) {
  let formContainer = getFormContainer();
  if (!formContainer) return null;
  if ("id" in field && field.id) {
    let labelFor = formContainer.querySelector(`label[for="${field.id}"]`);
    if (labelFor instanceof HTMLElement) return labelFor
  }
  let fieldset = field.closest("fieldset"),
    legend = fieldset?.querySelector("legend");
  if (legend instanceof HTMLElement) return legend;
  let wrappingLabel = field.closest("label");
  if (wrappingLabel instanceof HTMLElement) return wrappingLabel;
  let container = field.closest("div, li, td, section, form"),
    containerLabel = container?.querySelector("label");
  if (containerLabel instanceof HTMLElement) return containerLabel;
  let sibling = field.previousElementSibling;
  for (; sibling;) {
    if (sibling instanceof HTMLLabelElement) return sibling;
    sibling = sibling.previousElementSibling
  }
  return null
}
function isFieldRequired(field, label) {
  let labelText = label.textContent || "";
  return field.required
    || "true" === field.getAttribute("aria-required")
    || /\*/.test(labelText)
    || /\(\s*required\s*\)/i.test(labelText)
    || null !== label.querySelector(".question-label-required")
}
function getCheckboxGroup(checkbox) {
  let formContainer = getFormContainer();
  return formContainer
    ? checkbox.name
      ? Array.from(formContainer.querySelectorAll(`input[type="checkbox"][name="${CSS.escape(checkbox.name)}"]`))
      : [checkbox]
    : []
}
function getRadioGroup(radio) {
  let formContainer = getFormContainer();
  return formContainer
    ? radio.name
      ? Array.from(formContainer.querySelectorAll(`input[type="radio"][name="${CSS.escape(radio.name)}"]`))
      : [radio]
    : []
}
function getSelectOptions(select) {
  return Array
    .from(select.options)
    .map(option => (option.textContent || option.value || "").trim())
    .filter(optionText => "" !== optionText)
}
function buildRule(field, seenRadioNames, seenCheckboxNames) {
  let formContainer = getFormContainer();
  if (isHiddenElement(field)
    || field.disabled
    || isJobAlertField(field)
    || field instanceof HTMLInputElement && ["hidden", "submit", "button", "reset", "file"].includes(field.type))
    return null;
  let labelElement = findLabelElement(field);
  if (!labelElement) return null;
  let labelText = (0, _answer.getVisibleLabelText)(labelElement);
  if (!labelText) return null;
  if (field instanceof HTMLTextAreaElement)
    return {
      label: labelText,
      required: isFieldRequired(field, labelElement),
      type: _enums.FIELD_TYPE.TEXT,
      $label: labelElement,
      $input: field
    };
  if (field instanceof HTMLSelectElement)
    return {
      label: labelText,
      required: isFieldRequired(field, labelElement),
      type: _enums.FIELD_TYPE.SELECT,
      $label: labelElement,
      $input: field,
      options: getSelectOptions(field)
    };
  if ("checkbox" === field.type) {
    let checkboxGroupKey = field.name || field.id;
    if (checkboxGroupKey && seenCheckboxNames.has(checkboxGroupKey)) return null;
    checkboxGroupKey && seenCheckboxNames.add(checkboxGroupKey);
    let checkboxes = getCheckboxGroup(field);
    return {
      label: labelText,
      required: isFieldRequired(field, labelElement),
      type: _enums.FIELD_TYPE.CHECKBOX,
      $label: labelElement,
      $checkboxs: checkboxes,
      options: checkboxes.map(checkbox => (0, _answer.getChoiceText)(checkbox, formContainer ?? document))
    }
  }
  if ("radio" === field.type) {
    let radioGroupKey = field.name || field.id;
    if (radioGroupKey && seenRadioNames.has(radioGroupKey)) return null;
    radioGroupKey && seenRadioNames.add(radioGroupKey);
    let radios = getRadioGroup(field),
      radioParent = field.closest("fieldset, div, section, li, form") ?? document.body;
    return {
      label: labelText,
      required: isFieldRequired(field, labelElement),
      type: _enums.FIELD_TYPE.RADIOGROUP,
      $label: labelElement,
      $input: field,
      $radioParent: radioParent,
      options: radios.map(radio => (0, _answer.getChoiceText)(radio, formContainer ?? document))
    }
  }
  return {
    label: labelText,
    required: isFieldRequired(field, labelElement),
    type: _enums.FIELD_TYPE.TEXT,
    $label: labelElement,
    $input: field
  }
}
function getRuleValue(rule) {
  if (rule.type === _enums.FIELD_TYPE.TEXT) return rule.$input?.value ?? "";
  if (rule.type === _enums.FIELD_TYPE.SELECT) {
    let select = rule.$input;
    return select instanceof HTMLSelectElement && (select.selectedOptions?.[0]?.textContent?.trim() || select.value) || ""
  }
  if (rule.type === _enums.FIELD_TYPE.CHECKBOX)
    return rule.$checkboxs.filter(checkbox => checkbox.checked)
      .map(checkedCheckbox => (0, _answer.getChoiceText)(checkedCheckbox, getFormContainer() ?? document));
  if (rule.type === _enums.FIELD_TYPE.RADIOGROUP) {
    let checkedRadio = rule.$radioParent.querySelector('input[type="radio"]:checked');
    return checkedRadio ? (0, _answer.getChoiceText)(checkedRadio, getFormContainer() ?? document) : ""
  }
  return ""
}
function getSectionSnapshots(sectionRules) {
  return sectionRules.map(sectionRule => {
      let sectionSnapshot = {}, children = sectionRule.children || [];
      for (let childRule of children) sectionSnapshot[childRule.label] = getRuleValue(childRule);
      return sectionSnapshot
    })
    .filter(entry => Object.keys(entry).length > 0)
}
function getChildOptions(childRules) {
  return childRules.map(childRule => ({
    label: childRule.label,
    type: childRule.type,
    options: "options" in childRule ? childRule.options : undefined
  }))
}
async function getEducationRules() {
  let formContainer = getFormContainer();
  if (!formContainer) return [];
  let educationContainer = formContainer.querySelector(".greenhouse-education");
  if (!(educationContainer instanceof HTMLElement)) return [];
  let educationGroups = Array.from(educationContainer.querySelectorAll(".education-question-group")),
    educationRules = [];
  for (let educationGroup of educationGroups) {
    let children = [],
      schoolLabel = educationGroup.querySelector(".form-group.school label"),
      schoolSelect = educationGroup.querySelector('.form-group.school select[name*="[school_name_id]"]');
    schoolLabel
      && schoolSelect
      && children.push({
        label: "School",
        required: schoolSelect.required || /required/i.test(schoolLabel.textContent || ""),
        type: _enums.FIELD_TYPE.SELECT,
        $label: schoolLabel,
        $input: schoolSelect,
        options: getSelectOptions(schoolSelect)
      });
    let endDateLabel = educationGroup.querySelector(".form-group.end-date label"),
      endMonthInput = educationGroup.querySelector('.form-group.end-date input[name*="[end_date][month]"]'),
      endYearInput = educationGroup.querySelector('.form-group.end-date input[name*="[end_date][year]"]');
    endDateLabel
      && endMonthInput
      && children.push({
        label: "End date month",
        required: endMonthInput.required || /required/i.test(endDateLabel.textContent || ""),
        type: _enums.FIELD_TYPE.TEXT,
        $label: endDateLabel,
        $input: endMonthInput
      }),
      endDateLabel
        && endYearInput
        && children.push({
          label: "End date year",
          required: endYearInput.required || /required/i.test(endDateLabel.textContent || ""),
          type: _enums.FIELD_TYPE.TEXT,
          $label: endDateLabel,
          $input: endYearInput
        }),
      children.length
        && educationRules.push({
          label: "Education",
          required: children.some(child => child.required),
          type: _enums.FIELD_TYPE.EDUCATION,
          children: children,
          options: getChildOptions(children)
        })
  }
  return educationRules
}
async function getExperienceRules() {
  return []
}
async function extractRules() {
  let rules = [], formContainer = getFormContainer();
  if (!formContainer) return rules;
  let seenRadioNames = new Set,
    seenCheckboxNames = new Set,
    fields = formContainer.querySelectorAll("input, select, textarea");
  for (let field of Array.from(fields)) {
    if (isInEducationSection(field)) continue;
    let rule = buildRule(field, seenRadioNames, seenCheckboxNames);
    rule && rules.push(rule)
  }
  let educationRules = await getEducationRules();
  educationRules.length > 0 && rules.push(educationRules[0]);
  let experienceRules = await getExperienceRules();
  return rules.push(...experienceRules), rules
}
async function getFormSnapshot() {
  let snapshot = {}, rules = await extractRules();
  for (let rule of rules)
    rule.type !== _enums.FIELD_TYPE.EDUCATION
      && rule.type !== _enums.FIELD_TYPE.EMPLOYMENT
      && (snapshot[rule.label] = getRuleValue(rule));
  let educationRules = await getEducationRules();
  snapshot.education = getSectionSnapshots(educationRules);
  let experienceRules = await getExperienceRules();
  return snapshot.employment = getSectionSnapshots(experienceRules),
    snapshot
}

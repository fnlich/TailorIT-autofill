var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isNonApplicationElement", () => isNonApplicationElement),
  parcelHelpers.export(exports, "isElementDisabled", () => isElementDisabled),
  parcelHelpers.export(exports, "getSectionRecordSnapshot", () => getSectionRecordSnapshot),
  parcelHelpers.export(exports, "isReferencePage", () => isReferencePage),
  parcelHelpers.export(exports, "getEducationRules", () => getEducationRules),
  parcelHelpers.export(exports, "getExperienceRules", () => getExperienceRules),
  parcelHelpers.export(exports, "getAddEmploymentButton", () => getAddEmploymentButton),
  parcelHelpers.export(exports, "getAddEducationButton", () => getAddEducationButton),
  parcelHelpers.export(
    exports,
    "getAvailableHistorySections",
    () => getAvailableHistorySections
  ),
  parcelHelpers.export(exports, "getEducationEditorRules", () => getEducationEditorRules),
  parcelHelpers.export(exports, "getEmploymentEditorRules", () => getEmploymentEditorRules),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums"),
  _getTargetOrTimeout = require("~utils/getTargetOrTimeout"),
  _getTargetOrTimeoutDefault = parcelHelpers.interopDefault(_getTargetOrTimeout),
  _inlineAuth = require("./inline-auth");
function isNonApplicationElement(element) {
  return !!element.closest("#job_piper_alerts_widget, #refer-widget, .refer-widget, #refer-widget-form, #faq_bar_form, #clear_cache")
}
function isElementDisabled(element) {
  return !!("true" === element.getAttribute("aria-disabled") || element.hasAttribute("disabled"))
    || "disabled" in element && !!element.disabled
}
function isVisible(element) {
  let node = element;
  for (; node;) {
    if (node.hidden || "true" === node.getAttribute("aria-hidden")) return false;
    let style = window.getComputedStyle(node);
    if ("none" === style.display || "hidden" === style.visibility || "collapse" === style.visibility) return false;
    node = node.parentElement
  }
  return true
}
function isHiddenSourceSelect(element) {
  return element instanceof HTMLSelectElement
    && ("source_id" === element.id || "source_id" === element.name)
    && !isVisible(element)
}
function findLabelElement(element) {
  let elementId = element.id;
  if (elementId) {
    let forLabel = document.querySelector(`label[for="${elementId}"]`);
    if (forLabel) return forLabel
  }
  let container = element.closest("fieldset, li, .form-group, .form-field");
  if (container) {
    let containerLabel = container.querySelector("label, legend");
    if (containerLabel) return containerLabel
  }
  let nextSibling = element.nextElementSibling;
  return nextSibling && "span" === nextSibling.tagName.toLowerCase() && nextSibling.textContent?.trim() ? nextSibling : null
}
function isFieldRequired(element, labelElement) {
  if (element.hasAttribute("required")
    || "true" === element.getAttribute("aria-required")
    || element.classList.contains("required"))
    return true;
  let requiredMarkerSelector = '.required, abbr[title="required"], span[aria-label="required"], [class*="required-mark"], [class*="asterisk"]';
  if (labelElement) {
    if (labelElement.matches(requiredMarkerSelector) || labelElement.querySelector(requiredMarkerSelector)) return true;
    let labelClone = labelElement.cloneNode(true);
    if (labelClone.querySelectorAll("input, select, textarea").forEach(nestedInput => nestedInput.remove()),
      labelClone.textContent?.includes("*"))
      return true
  }
  let container = element.closest("div, fieldset, li, .field, .form-group, [class*='field'], [class*='question']");
  if (!container) return false;
  let containerInputs = Array.from(container.querySelectorAll('input:not([type="hidden"]):not([type="button"]):not([type="submit"]), select, textarea')),
    inputElement = element,
    isSingleChoiceGroup = ("radio" === inputElement.type || "checkbox" === inputElement.type)
      && !!inputElement.name
      && containerInputs.every(containerInput => containerInput.type === inputElement.type && containerInput.name === inputElement.name);
  return (!(containerInputs.length > 1) || !!isSingleChoiceGroup)
    && (container.hasAttribute("required")
      || "true" === container.getAttribute("aria-required")
      || container.classList.contains("required")
      || !!container.querySelector(requiredMarkerSelector))
}
function getSelectOptions(select) {
  return Array
    .from(select.options)
    .map(option => option.textContent?.trim() || option.value)
    .filter(optionText => "" !== optionText)
}
function getLabelText(labelElement) {
  if (!labelElement) return "";
  let labelClone = labelElement.cloneNode(true);
  return labelClone.querySelectorAll("abbr, [aria-hidden], [class*='required'], [class*='asterisk'], input, select, textarea")
    .forEach(child => child.remove()),
    labelClone.textContent?.trim().replace(/[*:]+\s*$/, "").trim() || ""
}
function getChoiceLabel(input) {
  let label = document.querySelector(`label[for="${input.id}"]`);
  return label?.textContent?.trim() || input.closest("label")?.textContent?.trim() || input.value || ""
}
function getRuleValue(rule) {
  if (!("$input" in rule) || !rule.$input) return "";
  if (rule.type === _enums.FIELD_TYPE.SEARCH) return (0, _inlineAuth.readInlineApplicantChoice)(rule);
  if (rule.type === _enums.FIELD_TYPE.CHECKBOX) {
    let checkboxRule = rule,
      checkboxes = checkboxRule.$checkboxs || [checkboxRule.$input],
      checkedValues = checkboxes.map((checkbox, index) => checkbox.checked ? checkboxRule.options?.[index] || getChoiceLabel(checkbox) : null)
        .filter(value => !!value);
    return 0 === checkedValues.length ? "" : 1 === checkedValues.length ? checkedValues[0] : checkedValues
  }
  if (rule.type === _enums.FIELD_TYPE.RADIOGROUP) {
    let radioParent = rule.$radioParent,
      checkedRadio = radioParent?.querySelector('input[type="radio"]:checked');
    return checkedRadio ? getChoiceLabel(checkedRadio) : ""
  }
  let input = rule.$input;
  return rule.type === _enums.FIELD_TYPE.SELECT && input instanceof HTMLSelectElement
    ? input.options[input.selectedIndex]?.textContent?.trim() || ""
    : (input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement) && input.value || ""
}
function getSectionRecordSnapshot(rules) {
  let snapshot = {};
  for (let rule of rules) snapshot[rule.label] = getRuleValue(rule);
  return snapshot
}
function getSectionRecordsSnapshot(sectionRules) {
  return sectionRules.map(sectionRule => getSectionRecordSnapshot(sectionRule.children || []))
    .filter(record => Object.keys(record).length > 0)
}
function getFieldDescription(sectionType, fieldLabel) {
  if (sectionType === _enums.FIELD_TYPE.EDUCATION) {
    if ("City" === fieldLabel) return "return to the place where the school is located";
    if ("Country/Territory" === fieldLabel)
      return "return the Country/Territory where the school is located"
  }
  if (sectionType === _enums.FIELD_TYPE.EMPLOYMENT)
    switch (fieldLabel) {
      case "Start":
      case "Start Date":
      case "Date Started":
      case "Dates Employed Month Start Date":
      case "Dates Employed Year Start Date":
        return "return the date in English month-year format, e.g. 'Aug 2018' or 'August 2018'";
      case "End":
      case "End Date":
      case "Date Ended":
      case "Dates Employed Month End Date":
      case "Dates Employed Year End Date":
        return "return the date in English month-year format, e.g. 'Dec 2019' or 'December 2019'. If currently employed, return 'Present'";
      case "Reason For Leaving":
        return "the reason why the applicant left this employer, e.g. 'Seeking new opportunities', 'Career growth', 'Relocation'";
      case "Starting Rate of Pay":
        return "the salary or hourly wage when the applicant started this position";
      case "Ending Rate of Pay":
        return "the salary or hourly wage when the applicant left this position";
      case "Explain Your Duties":
      case "Briefly Explain Your Duties":
        return "a brief summary of the applicant's main job responsibilities and duties at this position"
    }
}
function buildFieldRule(element) {
  if (isNonApplicationElement(element)) return null;
  let tagName = element.tagName.toLowerCase(),
    inputType = element.type?.toLowerCase() || "";
  if ("hidden" === inputType
    || "submit" === inputType
    || "button" === inputType
    || "file" === inputType
    || "image" === inputType
    || "reset" === inputType
    || !isVisible(element)
    || isElementDisabled(element)
    || "radio" === inputType)
    return null;
  let labelElement = findLabelElement(element),
    questionTitle = element.getAttribute("data-question-title")?.trim() || "",
    label = getLabelText(labelElement) || questionTitle;
  if (!label) return null;
  let labelNode = labelElement || (() => {
      let span = document.createElement("span");
      return span.textContent = label, span
    })(),
    isRequired = isFieldRequired(element, labelElement);
  if ("checkbox" === inputType)
    return {
      type: _enums.FIELD_TYPE.CHECKBOX,
      label: label,
      required: isRequired,
      options: [],
      $checkboxs: [element],
      $input: element,
      $label: labelNode
    };
  if ("select" === tagName) {
    let options = getSelectOptions(element);
    return {
      type: _enums.FIELD_TYPE.SELECT,
      label: label,
      required: isRequired,
      options: options,
      $input: element,
      $label: labelNode
    }
  }
  return {
    type: _enums.FIELD_TYPE.TEXT,
    label: label,
    required: isRequired,
    $input: element,
    $label: labelNode
  }
}
function groupRadiosByName(root) {
  let radioGroups = new Map,
    radios = Array.from(root.querySelectorAll('input[type="radio"]'))
      .filter(radio => !isNonApplicationElement(radio) && isVisible(radio) && !isElementDisabled(radio));
  for (let radio of radios) {
    let groupName = radio.name || radio.id;
    groupName && (radioGroups.has(groupName) || radioGroups.set(groupName, []),
      radioGroups.get(groupName).push(radio))
  }
  return radioGroups
}
function isReferencePage() {
  let container = document.querySelector("#landingStrip") || document.body,
    currentStep = document.querySelector("#steps .step.current"),
    stepTitle = currentStep?.textContent?.trim().toLowerCase() || "",
    stepFile = currentStep?.getAttribute("data-file")?.trim().toLowerCase() || "",
    referenceTitles = Array
      .from(container.querySelectorAll("input[data-question-title], select[data-question-title], textarea[data-question-title]"))
      .map(input => input.getAttribute("data-question-title")?.trim().toLowerCase() || "")
      .filter(title => title.startsWith("reference ")),
    knownReferenceTitles = new Set(["reference name", "reference relationship", "reference phone number", "reference email address"]),
    matchedReferenceCount = referenceTitles.filter(title => knownReferenceTitles.has(title)).length,
    hasReferenceHeading = Array.from(container.querySelectorAll("h1, h2, h3, legend"))
      .some(heading => /^reference\s+\d+\*?$/i.test(heading.textContent?.trim() || "")),
    isReferenceStep = stepTitle.includes("reference") || stepFile.includes("reference");
  return isReferenceStep ? hasReferenceHeading || matchedReferenceCount >= 2 : hasReferenceHeading && matchedReferenceCount >= 2
}
function isInsideHistoryForm(element) {
  return !!element.closest('form[id*="education"], form[class*="education"], form[id*="employ"], form[class*="employ"], form[id*="experience"], form[class*="experience"]')
}
function extractSectionFieldRules(form) {
  let rules = [],
    inputs = Array.from(form.querySelectorAll("input:not([type='hidden']):not([type='submit']):not([type='button']):not([type='file']):not([type='radio']):not([type='checkbox']), select, textarea"));
  for (let input of inputs) {
    let inputRule = buildFieldRule(input);
    inputRule && rules.push(inputRule)
  }
  let checkboxes = Array.from(form.querySelectorAll('input[type="checkbox"]'))
    .filter(checkbox => isVisible(checkbox) && "info_use_consent" !== checkbox.id && "info_use_consent" !== checkbox.name);
  for (let checkbox of checkboxes) {
    let checkboxRule = buildFieldRule(checkbox);
    checkboxRule && rules.push(checkboxRule)
  }
  let radioGroups = groupRadiosByName(form);
  for (let[, radios]of radioGroups) {
    if (0 === radios.length) continue;
    let firstRadio = radios[0],
      groupContainer = firstRadio.closest('fieldset, [role="group"], [class*="radio-group"], [class*="radios"]')
        || firstRadio.parentElement,
      groupLabel = groupContainer && (groupContainer.querySelector("legend") || groupContainer.querySelector("label"))
        || findLabelElement(firstRadio);
    if (!groupLabel || !isVisible(groupLabel)) continue;
    let labelText = getLabelText(groupLabel);
    if (!labelText) continue;
    let optionLabels = radios.map(radio => getChoiceLabel(radio));
    rules.push({
      type: _enums.FIELD_TYPE.RADIOGROUP,
      label: labelText,
      required: radios.some(radio => isFieldRequired(radio, groupLabel)),
      options: optionLabels.filter(optionLabel => optionLabel),
      $radioParent: groupContainer || form,
      $input: firstRadio,
      $label: groupLabel
    })
  }
  return rules
}
function buildSectionRule(sectionType, sectionLabel, children) {
  return {
    type: sectionType,
    label: sectionLabel,
    children: children,
    options: children.map(child => {
      let option = { type: child.type, label: child.label };
      child.type !== _enums.FIELD_TYPE.TEXT && (option.options = child.options || []);
      let description = child.description || getFieldDescription(sectionType, child.label);
      return description && (option.description = description), option
    }),
    required: false
  }
}
function getEducationRules() {
  let rules = [],
    educationForm = document.querySelector("#education_form");
  if (!educationForm) return rules;
  let children = extractSectionFieldRules(educationForm);
  return children.length > 0 && rules.push(buildSectionRule(_enums.FIELD_TYPE.EDUCATION, "Education", children)),
    rules
}
function getExperienceRules() {
  let rules = [],
    employerForm = document.querySelector("#employer_form");
  if (!employerForm) return rules;
  let children = extractSectionFieldRules(employerForm);
  return children.length > 0 && rules.push(buildSectionRule(_enums.FIELD_TYPE.EMPLOYMENT, "Employment", children)),
    rules
}
function getAddEmploymentButton() {
  return Array.from(document.querySelectorAll("button, a"))
      .find(element => isVisible(element)
        && !isElementDisabled(element)
        && (element.getAttribute("onclick")?.includes("employment.edit")
          || element.id.includes("add_employ")
          || /add\s+(employer|employment)/i.test(element.textContent || "")))
    || null
}
function getAddEducationButton() {
  return Array.from(document.querySelectorAll("button, a"))
      .find(element => isVisible(element)
        && !isElementDisabled(element)
        && (element.getAttribute("onclick")?.includes("education.edit")
          || element.id.includes("add_education")
          || /add\s+education/i.test(element.textContent || "")))
    || null
}
function getAvailableHistorySections() {
  let currentStep = document.querySelector("#steps .step.current"),
    stepText = `${currentStep?.textContent || ""} ${currentStep?.getAttribute("data-file") || ""}`.trim(),
    isEducationStep = /education|school|college|university/i.test(stepText),
    isEmploymentStep = /employment|experience|employer|work history/i.test(stepText),
    hasVisibleElement = selector => {
      let element = document.querySelector(selector);
      return !!(element && isVisible(element))
    };
  return {
    education: (!stepText || isEducationStep) && (hasVisibleElement("#education_form") || !!getAddEducationButton()),
    employment: (!stepText || isEmploymentStep) && (hasVisibleElement("#employer_form") || !!getAddEmploymentButton())
  }
}
async function getEducationEditorRules() {
  return await (0, _getTargetOrTimeoutDefault.default)(
    () => {
      let educationRules = getEducationRules();
      if (0 === educationRules.length) return null;
      let lastSection = educationRules[educationRules.length - 1],
        children = lastSection.children;
      return children && children.length >= 2 ? children : null
    },
    () => false,
    30
  )
}
async function getEmploymentEditorRules() {
  return await (0, _getTargetOrTimeoutDefault.default)(
    () => {
      let experienceRules = getExperienceRules();
      if (0 === experienceRules.length) return null;
      let lastSection = experienceRules[experienceRules.length - 1],
        children = lastSection.children;
      return children && children.length >= 2 ? children : null
    },
    () => false,
    30
  )
}
function disambiguateRuleLabels(rules) {
  for (let rule of rules) {
    let input = "$input" in rule ? rule.$input : null;
    if (!(input instanceof HTMLElement)) continue;
    let fieldKey = input?.id || input?.getAttribute("name");
    if ("source_type_id" === fieldKey || "source_id" === fieldKey) {
      let questionText = getLabelText(findLabelElement(input)) || "How did you hear about this position?",
        sourceHint = "source_type_id" === fieldKey ? "source category" : "specific job board, website, or referral source";
      rule.label = `${questionText} (${sourceHint})`
    }
  }
  let labelCounts = new Map;
  for (let rule of rules) labelCounts.set(rule.label, (labelCounts.get(rule.label) || 0) + 1);
  for (let rule of rules) {
    if (1 >= (labelCounts.get(rule.label) || 0)) continue;
    let input = rule.$input,
      questionTitle = input?.getAttribute("data-question-title")?.trim();
    questionTitle && questionTitle !== rule.label && (rule.label = questionTitle)
  }
}
async function extractRules() {
  let rules = [],
    inlineAuthRules = (0, _inlineAuth.getInlineAuthRules)();
  if (null !== inlineAuthRules) return inlineAuthRules;
  if (isReferencePage()) return rules;
  let modalForm = Array.from(document.querySelectorAll(".modal-content form"))
      .find(form => !isNonApplicationElement(form) && isVisible(form)),
    root = modalForm
      || document.querySelector("#landingStrip")
      || document.querySelector("form#apply")
      || Array.from(document.querySelectorAll("form")).find(form => !isNonApplicationElement(form))
      || document.querySelector('[class*="application"], [class*="apply"], main')
      || document.body,
    inputs = Array.from(root.querySelectorAll("input:not([type='hidden']):not([type='submit']):not([type='button']):not([type='file']):not([type='radio']):not([type='checkbox']), select, textarea"))
      .filter(input => !isInsideHistoryForm(input) && "resume_text" !== input.id && !isHiddenSourceSelect(input));
  for (let input of inputs) {
    let inputRule = buildFieldRule(input);
    inputRule && rules.push(inputRule)
  }
  let checkboxes = Array.from(root.querySelectorAll('input[type="checkbox"]'))
      .filter(checkbox => !isNonApplicationElement(checkbox)
        && !isInsideHistoryForm(checkbox)
        && isVisible(checkbox)
        && "info_use_consent" !== checkbox.id
        && "info_use_consent" !== checkbox.name),
    checkboxGroups = new Map;
  for (let checkbox of checkboxes) {
    let groupContainer = checkbox.closest('fieldset, [role="group"], [class*="checkbox-group"], [class*="checkboxes"]')
      || checkbox.parentElement;
    checkboxGroups.has(groupContainer) || checkboxGroups.set(groupContainer, []),
      checkboxGroups.get(groupContainer).push(checkbox)
  }
  for (let[checkboxContainer, groupCheckboxes]of checkboxGroups) {
    if (0 === groupCheckboxes.length) continue;
    let checkboxGroupLabel = checkboxContainer.querySelector("legend")
      || checkboxContainer.querySelector("label")
      || findLabelElement(groupCheckboxes[0]);
    if (!checkboxGroupLabel || !isVisible(checkboxGroupLabel)) continue;
    let checkboxLabelText = getLabelText(checkboxGroupLabel);
    if (!checkboxLabelText) continue;
    let checkboxOptionLabels = groupCheckboxes.map(checkbox => getChoiceLabel(checkbox));
    rules.push({
      type: _enums.FIELD_TYPE.CHECKBOX,
      label: checkboxLabelText,
      required: groupCheckboxes.some(checkbox => isFieldRequired(checkbox, checkboxGroupLabel)),
      options: checkboxOptionLabels.filter(optionLabel => optionLabel),
      $checkboxs: groupCheckboxes,
      $input: groupCheckboxes[0],
      $label: checkboxGroupLabel
    })
  }
  let radioGroups = groupRadiosByName(root);
  for (let[, radios]of radioGroups) {
    if (0 === radios.length) continue;
    let firstRadio = radios[0];
    if (isInsideHistoryForm(firstRadio)) continue;
    let radioContainer = firstRadio.closest('fieldset, [role="group"], [class*="radio-group"], [class*="radios"]')
        || firstRadio.parentElement,
      radioGroupLabel = radioContainer && (radioContainer.querySelector("legend") || radioContainer.querySelector("label"))
        || findLabelElement(firstRadio);
    if (!radioGroupLabel || !isVisible(radioGroupLabel)) continue;
    let radioLabelText = getLabelText(radioGroupLabel);
    if (!radioLabelText) continue;
    let radioOptionLabels = radios.map(radio => getChoiceLabel(radio));
    rules.push({
      type: _enums.FIELD_TYPE.RADIOGROUP,
      label: radioLabelText,
      required: radios.some(radio => isFieldRequired(radio, radioGroupLabel)),
      options: radioOptionLabels.filter(optionLabel => optionLabel),
      $radioParent: radioContainer || root,
      $input: firstRadio,
      $label: radioGroupLabel
    })
  }
  return rules.push(...getEducationRules()),
    rules.push(...getExperienceRules()),
    disambiguateRuleLabels(rules),
    rules
}
async function getFormSnapshot() {
  let snapshot = {},
    inlineAuthRules = (0, _inlineAuth.getInlineAuthRules)(),
    rules = inlineAuthRules ?? await extractRules();
  for (let rule of rules)
    rule.type !== _enums.FIELD_TYPE.EDUCATION
      && rule.type !== _enums.FIELD_TYPE.EMPLOYMENT
      && (snapshot[rule.label] = getRuleValue(rule));
  if (null !== inlineAuthRules) return snapshot;
  let educationRules = getEducationRules();
  educationRules.length > 0 && (snapshot.education = getSectionRecordsSnapshot(educationRules));
  let experienceRules = getExperienceRules();
  return experienceRules.length > 0 && (snapshot.employment = getSectionRecordsSnapshot(experienceRules)),
    snapshot
}

var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "ULTIPRO_DESCRIPTION_FIELD_HINT",
    () => ULTIPRO_DESCRIPTION_FIELD_HINT
  ),
  parcelHelpers.export(
    exports,
    "extractUltiproTypeaheadOptions",
    () => extractUltiproTypeaheadOptions
  ),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getUltiproVisibleSection", () => getUltiproVisibleSection),
  parcelHelpers.export(exports, "isUltiproReviewCopyLayout", () => isUltiproReviewCopyLayout),
  parcelHelpers.export(exports, "getUltiproSectionEditors", () => getUltiproSectionEditors),
  parcelHelpers.export(exports, "getUltiproSectionEditor", () => getUltiproSectionEditor),
  parcelHelpers.export(
    exports,
    "extractExpAndEduRuleFromElement",
    () => extractExpAndEduRuleFromElement
  ),
  parcelHelpers.export(exports, "isElementHidden", () => isElementHidden),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums"),
  _xpath = require("~core/xpath");
let ULTIPRO_DESCRIPTION_FIELD_HINT = "Return this description in English. Keep it within 2000 characters and do not exceed 2000 characters.",
  DEGREE_FIELD_LABEL = "Level of Education / Degree",
  DEGREE_OPTIONS_SOURCE = "degreeOptions";
function getTypeaheadSourceName(input) {
  let dataBind = input.getAttribute("data-bind") || "",
    sourceMatch = dataBind.match(/\btypeahead\s*:\s*\{[\s\S]*?\bsource\s*:\s*(?:[\w$]+(?:\[[^\]]+\])?\.)*([A-Za-z_$][\w$]*)/);
  return sourceMatch?.[1] || ""
}
function extractUltiproTypeaheadOptions(input, scripts = document.scripts) {
  if (getTypeaheadSourceName(input) !== DEGREE_OPTIONS_SOURCE) return [];
  let declarationPattern = RegExp(`\\b(?:var|let|const)\\s+${DEGREE_OPTIONS_SOURCE}\\s*=\\s*(\\[[\\s\\S]*?\\])\\s*;`);
  for (let script of scripts) {
    let scriptText = script.textContent || "",
      optionsJson = scriptText.match(declarationPattern)?.[1];
    if (optionsJson)
      try {
        let parsedOptions = JSON.parse(optionsJson);
        return Array.from(new Set(parsedOptions.map(option => "string" == typeof option?.Name ? option.Name.trim() : "").filter(Boolean)))
      } catch {
        console.warn("[Ultipro][DegreeTypeahead] could not parse static options");
        break
      }
  }
  return []
}
function isDegreeTypeahead(labelText, input) {
  return labelText === DEGREE_FIELD_LABEL
    && "combobox" === input.getAttribute("role")
    && "list" === input.getAttribute("aria-autocomplete")
    && getTypeaheadSourceName(input) === DEGREE_OPTIONS_SOURCE
}
async function extractRules(hooks = {}) {
  let rules = [],
    countryQuestionRules = [],
    generalQuestionRules = [],
    applicationQuestionRules = [];
  try {
    await hooks.beforeContactInformationExtraction?.();
    let contactRules = await extractContactInformationRules();
    rules.push(...contactRules),
      countryQuestionRules = await extractCountryQuestionRules(),
      generalQuestionRules = await extractGeneralQuestionRules(),
      applicationQuestionRules = await extractApplicationQuestionRules(),
      console.info(`[Ultipro][Questions] captured before Contact Information cancel; contact=${contactRules.length}; country=${countryQuestionRules.length}; general=${generalQuestionRules.length}; application=${applicationQuestionRules.length}`)
  } finally {
    await hooks.afterQuestionExtraction?.()
  }
  let employmentRules = await extractEmploymentRules();
  rules.push(...employmentRules);
  let educationRules = await extractEducationRules();
  rules.push(...educationRules);
  let skillRules = await extractSkillsRules();
  rules.push(...skillRules);
  let behaviorRules = await extractBehaviorRules();
  rules.push(...behaviorRules);
  let motivationRules = await extractMotivationRules();
  rules.push(...motivationRules);
  let certificationRules = await extractCertificationRules();
  rules.push(...certificationRules);
  let linkRules = await extractLinkRules();
  return rules.push(...linkRules),
    rules.push(...generalQuestionRules),
    rules.push(...applicationQuestionRules),
    rules.push(...countryQuestionRules),
    rules
}
async function extractContactInformationRules() {
  let rules = [],
    excludedSectionIds = [
      "WorkExperienceSection", "EducationSection", "CandidateSkills", "CandidateBehaviors",
      "CandidateMotivations", "LicensesAndCertificationsSection", "CandidateLinkEdit", "Questions",
      "ApplicationQuestions", "CountryQuestions"
    ],
    exclusionConditions = excludedSectionIds.map(sectionId => `not(ancestor::*[@id='${sectionId}'])`).join(" and "),
    fieldContainers = (0, _xpath.getOrderedNodes)(`//div[
      (contains(@class, 'col-md-24') and @data-bind='configurableVisibility: $parent.willingToRelocateConfig')
      or ((contains(@class, 'col-md-8') or contains(@class, 'col-md-16')) and ${exclusionConditions})
    ]`);
  for (let container of fieldContainers) {
    if (isElementHidden(container)) continue;
    let inputs = container.querySelectorAll("input, select, textarea");
    if (0 === inputs.length) continue;
    let hasEditableInput = Array.from(inputs).some(input => isEditableInput(input));
    if (hasEditableInput) {
      let rule = extractContactFieldRule(container);
      rule && rules.push(rule)
    }
  }
  return rules
}
function extractContactFieldRule(container) {
  if (isElementHidden(container)) return null;
  let labelElement = container.querySelector("label");
  if (!labelElement) return null;
  let labelText = labelElement.textContent?.trim() || "";
  if (!labelText) return null;
  let isRequired = labelElement.classList.contains("required"),
    labelFor = labelElement.getAttribute("for") || "",
    selectElement = findEditableInput(container, labelFor ? `select#${CSS.escape(labelFor)}` : "select");
  if (selectElement) {
    let options = Array
      .from(selectElement.querySelectorAll("option"))
      .slice(1)
      .map(option => option.textContent?.trim())
      .filter(optionText => !!optionText);
    return {
      type: _enums.FIELD_TYPE.SELECT,
      label: labelText,
      required: isRequired,
      $label: labelElement,
      options: options,
      $input: selectElement
    }
  }
  let checkbox = findEditableInput(
    container,
    labelFor ? `input[type='checkbox']#${CSS.escape(labelFor)}` : "input[type='checkbox']"
  );
  if (checkbox) return {
    type: _enums.FIELD_TYPE.CHECKBOX,
    label: labelText,
    required: isRequired,
    $label: labelElement,
    $input: checkbox
  };
  let textInput = findEditableInput(
    container,
    labelFor ? `input#${CSS.escape(labelFor)}, textarea#${CSS.escape(labelFor)}` : "input[type='text'], textarea"
  );
  return textInput
    ? {
      type: _enums.FIELD_TYPE.TEXT,
      label: labelText,
      required: isRequired,
      $label: labelElement,
      $input: textInput
    }
    : null
}
let ULTIPRO_SECTION_SELECTORS = {
  education: ["#EducationSection", "[data-automation='education-section']"],
  employment: ["#WorkExperienceSection", "[data-automation='work-experience-section']"]
};
function getUltiproVisibleSection(sectionKey) {
  for (let selector of ULTIPRO_SECTION_SELECTORS[sectionKey]) {
    let section = Array.from(document.querySelectorAll(selector)).find(element => !isElementHidden(element));
    if (section) return section
  }
  return null
}
function isUltiproReviewCopyLayout(section) {
  return !section.querySelector("ul.listtype")
}
function getUltiproSectionEditors(section) {
  let listItems = Array.from(section.querySelectorAll('ul.listtype > li[data-automation="panel-list-item"]'));
  if (listItems.length > 0) return listItems;
  let editors = Array
    .from(section.querySelectorAll("[data-automation='work-experience-item'], [data-automation='education-panel'], [data-automation='panel-list-item']"))
    .filter(item => item !== section)
    .map(editor => editor.closest("[data-automation='panel-list-item']") ?? editor);
  return Array.from(new Set(editors))
}
function getUltiproSectionEditor(section, excludedEditors = []) {
  let editors = getUltiproSectionEditors(section);
  return excludedEditors.length > 0 ? editors.find(editor => !excludedEditors.includes(editor)) ?? null : editors[0] ?? null
}
function getPrimaryActionButton(section) {
  return section.querySelector("button[data-automation='primary-action-button']")
}
async function extractSectionChildRules(section, addButton, fieldXpath) {
  let extractRulesFromElements = elements => elements
    .filter(element => !isElementHidden(element))
    .map(extractExpAndEduRuleFromElement)
    .filter(rule => !!rule);
  if (isUltiproReviewCopyLayout(section))
    return extractRulesFromElements(Array.from(section.querySelectorAll("div.form-group"))
      .filter(formGroup => !formGroup.querySelector("div.form-group")));
  addButton.click(),
    await new Promise(resolve => setTimeout(resolve, 200));
  let childRules = extractRulesFromElements((0, _xpath.getOrderedNodes)(fieldXpath)),
    cancelButton = section.querySelector("button[data-automation='cancel-button']");
  return cancelButton && (cancelButton.click(),
    await new Promise(resolve => setTimeout(resolve, 200))),
    childRules
}
async function extractSectionRule(sectionKey, label, fieldType, fieldXpath) {
  let section = getUltiproVisibleSection(sectionKey);
  if (!section) return [];
  let addButton = getPrimaryActionButton(section);
  if (!addButton) return [];
  let childRules = await extractSectionChildRules(section, addButton, fieldXpath),
    sectionRule = {
      label: label,
      type: fieldType,
      required: true,
      $input: addButton,
      children: childRules,
      options: childRules.map(childRule => {
        let optionSummary = { type: childRule.type, label: childRule.label };
        return childRule.options && childRule.options.length > 0 && (optionSummary.options = childRule.options),
          childRule.description && (optionSummary.description = childRule.description),
          optionSummary
      })
    };
  return [sectionRule]
}
function extractEmploymentRules() {
  return extractSectionRule(
    "employment",
    "Employment",
    _enums.FIELD_TYPE.EMPLOYMENT,
    "//*[@id='WorkExperienceSection']//*[@data-automation='work-experience-item']//div[contains(@class, 'col-md-12') or contains(@class, 'col-md-24')][not(ancestor::div[contains(@class, 'collapse') and @aria-expanded='false'])]"
  )
}
function extractEducationRules() {
  return extractSectionRule(
    "education",
    "Education",
    _enums.FIELD_TYPE.EDUCATION,
    "//*[@data-automation='education-panel']//div[contains(@class, 'col-md-12') or contains(@class, 'col-md-24')]"
  )
}
function extractExpAndEduRuleFromElement(element) {
  let labelElement = element.querySelector("label");
  if (!labelElement) return null;
  let labelText = labelElement.textContent?.trim() || "";
  if (!labelText) return null;
  let isRequired = labelElement.classList.contains("required"),
    selectElement = element.querySelector("select"),
    yearInput = element.querySelector("input[type='text']");
  if (selectElement && yearInput && ("To" === labelText || "From" === labelText)) {
    let dateDescription = "Month Year(YYYY)";
    return {
      type: _enums.FIELD_TYPE.DATE,
      label: labelText,
      required: isRequired,
      $label: labelElement,
      $input: element,
      description: dateDescription
    }
  }
  if (selectElement && !selectElement.disabled) {
    let options = Array
      .from(selectElement.querySelectorAll("option"))
      .slice(1)
      .map(option => option.textContent?.trim())
      .filter(optionText => !!optionText);
    return {
      type: _enums.FIELD_TYPE.SELECT,
      label: labelText,
      required: isRequired,
      $label: labelElement,
      options: options,
      $input: selectElement
    }
  }
  let dateInput = element.querySelector("ukg-date-input-text");
  if (dateInput) return {
    type: _enums.FIELD_TYPE.TEXT,
    label: labelText,
    required: isRequired,
    $label: labelElement,
    $input: dateInput
  };
  let textInput = element.querySelector("input[type='text'], textarea");
  if (textInput && !textInput.readOnly && !textInput.disabled) {
    if ("INPUT" === textInput.tagName && isDegreeTypeahead(labelText, textInput)) {
      let degreeOptions = extractUltiproTypeaheadOptions(textInput);
      return degreeOptions.length > 0
        ? console.info(
          "[Ultipro][DegreeTypeahead] captured static candidates",
          { optionCount: degreeOptions.length }
        )
        : console.warn("[Ultipro][DegreeTypeahead] static candidate catalog was unavailable"),
        {
          type: _enums.FIELD_TYPE.SELECT,
          label: labelText,
          required: isRequired,
          $label: labelElement,
          $input: textInput,
          options: degreeOptions,
          optionsMode: "complete"
        }
    }
    let description = "Description" === labelText ? ULTIPRO_DESCRIPTION_FIELD_HINT : undefined;
    return {
      type: _enums.FIELD_TYPE.TEXT,
      label: labelText,
      required: isRequired,
      $label: labelElement,
      $input: textInput,
      ...description ? { description: description } : {}
    }
  }
  return null
}
function isElementHidden(element) {
  if ("none" === element.style.display || element.classList.contains("collapse") && !element.classList.contains("in"))
    return true;
  let hiddenAncestor = element.closest("[style*='display: none'], .collapse:not(.in)");
  return !!hiddenAncestor
}
function isEditableInput(input) {
  if (isElementHidden(input)) return false;
  if (input instanceof HTMLInputElement && ("checkbox" === input.type || "radio" === input.type))
    return !input.disabled;
  let formInput = input,
    isReadonly = input.hasAttribute("readonly")
      && ("readonly" === input.getAttribute("readonly") || "true" === input.getAttribute("readonly"));
  return !isReadonly && !formInput.disabled
}
function findEditableInput(container, selector) {
  return Array.from(container.querySelectorAll(selector)).find(input => isEditableInput(input)) ?? null
}
async function extractSkillsRules() {
  let skillsSection = document.querySelector("#CandidateSkills");
  if (!skillsSection) return [];
  let panelHeading = skillsSection.querySelector("div[class='panel-heading']"),
    addButton = skillsSection.querySelector("button[data-automation='primary-action-button']");
  if (!addButton) return [];
  let skillInput = skillsSection.querySelector("input");
  if (!skillInput) return [];
  let skillRule = {
    label: "Skills",
    type: _enums.FIELD_TYPE.TEXT,
    required: false,
    $label: panelHeading,
    $input: skillInput
  };
  return [skillRule]
}
async function extractMultiSelectOptions(section, addButton) {
  let didOpenEditor = false,
    selectElement = section.querySelector("select");
  selectElement
    || !addButton
    || addButton.disabled
    || (addButton.click(),
      didOpenEditor = true,
      await new Promise(resolve => setTimeout(resolve, 300)),
      selectElement = section.querySelector("select"));
  let options = selectElement
    ? Array
      .from(selectElement.querySelectorAll("option"))
      .map(option => option.textContent?.trim())
      .filter(optionText => !!optionText)
    : [];
  if (didOpenEditor) {
    let cancelButton = section.querySelector("button[data-automation='cancel-button']");
    cancelButton && (cancelButton.click(),
      await new Promise(resolve => setTimeout(resolve, 300)))
  }
  return options
}
async function extractBehaviorRules() {
  let behaviorsSection = document.querySelector("#CandidateBehaviors");
  if (!behaviorsSection) return [];
  let addButton = behaviorsSection.querySelector("button[data-automation='primary-action-button']");
  if (!addButton) return [];
  let panelHeading = behaviorsSection.querySelector("div[class='panel-heading']"),
    options = await extractMultiSelectOptions(behaviorsSection, addButton),
    behaviorRule = {
      label: "Behaviors",
      type: _enums.FIELD_TYPE.MULTI_SELECT,
      required: false,
      $label: panelHeading,
      $input: behaviorsSection,
      options: options
    };
  return [behaviorRule]
}
async function extractMotivationRules() {
  let motivationsSection = document.querySelector("#CandidateMotivations");
  if (!motivationsSection) return [];
  let addButton = motivationsSection.querySelector("button[data-automation='primary-action-button']");
  if (!addButton) return [];
  let panelHeading = motivationsSection.querySelector("div[class='panel-heading']"),
    options = await extractMultiSelectOptions(motivationsSection, addButton),
    motivationRule = {
      label: "Motivations",
      type: _enums.FIELD_TYPE.MULTI_SELECT,
      required: false,
      $input: motivationsSection,
      $label: panelHeading,
      options: options
    };
  return [motivationRule]
}
async function extractCertificationRules() {
  let certificationsSection = document.querySelector("#LicensesAndCertificationsSection");
  if (!certificationsSection || isElementHidden(certificationsSection)) return [];
  let addButton = (0, _xpath.getFirstOrderedNode)("//*[@id='LicensesAndCertificationsSection']//button[@data-automation='primary-action-button']");
  if (!addButton) return [];
  addButton.click(),
    await new Promise(resolve => setTimeout(resolve, 300));
  let fieldContainers = (0, _xpath.getOrderedNodes)("//*[@id='LicensesAndCertificationsSection']//div[contains(@class, 'col-md-16') or contains(@class, 'col-md-8')]"),
    rules = [];
  for (let container of fieldContainers) {
    let collapsePanel = container.closest("div.collapse");
    if (!collapsePanel || collapsePanel.classList.contains("in")) {
      if (container.querySelector("div.form-group")) {
        let formGroup = container.querySelector("div.form-group");
        if (formGroup) {
          let groupRule = extractQuestionRule(formGroup);
          groupRule.label && !groupRule.label.includes("License") && (groupRule.label = "license" + groupRule.label),
            groupRule && (groupRule.__ultiproDialogSection = "certifications",
              rules.push(groupRule))
        }
      } else {
        let containerRule = extractQuestionRule(container);
        containerRule && (containerRule.__ultiproDialogSection = "certifications",
          rules.push(containerRule))
      }
    }
  }
  let cancelButton = (0, _xpath.getFirstOrderedNode)("//*[@id='LicensesAndCertificationsSection']//button[@data-automation='cancel-button']");
  return cancelButton && (cancelButton.click(),
    await new Promise(resolve => setTimeout(resolve, 200))),
    rules
}
async function extractLinkRules() {
  let linksSection = document.querySelector("#CandidateLinkEdit");
  if (!linksSection || isElementHidden(linksSection)) return [];
  let addButton = (0, _xpath.getFirstOrderedNode)("//*[@id='CandidateLinkEdit']//button[@data-automation='primary-action-button' and not(contains(@style, 'display: none'))]");
  if (!addButton) return [];
  addButton.click(),
    await new Promise(resolve => setTimeout(resolve, 300));
  let fieldContainers = (0, _xpath.getOrderedNodes)("//*[@id='CandidateLinkEdit']//div[contains(@class, 'col-sm-14') or contains(@class, 'col-sm-10')]"),
    rules = [];
  for (let container of fieldContainers) {
    let rule = extractQuestionRule(container);
    rule?.label && !rule.label.includes("Link") && (rule.label = "link" + rule.label),
      rule && (rule.__ultiproDialogSection = "links", rules.push(rule))
  }
  let cancelButton = (0, _xpath.getFirstOrderedNode)("//*[@id='CandidateLinkEdit']//button[@data-automation='cancel-button']");
  return cancelButton && (cancelButton.click(),
    await new Promise(resolve => setTimeout(resolve, 200))),
    rules
}
async function extractGeneralQuestionRules() {
  let rules = [],
    formGroups = (0, _xpath.getOrderedNodes)("//*[@id='Questions']//div[contains(@class, 'form-group')]");
  for (let formGroup of formGroups) {
    if (isContainerHidden(formGroup) || formGroup.querySelector("div.form-group")) continue;
    let questionRule = extractQuestionRule(formGroup);
    questionRule && rules.push(questionRule)
  }
  let visibilityBoundGroups = (0, _xpath.getOrderedNodes)('//*[@id="Questions"]//div[@data-bind and contains(@data-bind, "visible:")]//*[contains(@class, "form-group")]');
  for (let boundGroup of visibilityBoundGroups) {
    if (isContainerHidden(boundGroup)) continue;
    let boundRule = extractQuestionRule(boundGroup);
    if (boundRule) {
      let existingBoundRule = rules.find(existing => existing.label === boundRule.label);
      existingBoundRule || rules.push(boundRule)
    }
  }
  let referralGroups = (0, _xpath.getOrderedNodes)('//*[@id="Questions"]//div[@role="radiogroup" and @aria-labelledby="EmployeeReferral"]');
  for (let referralGroup of referralGroups) {
    if (isContainerHidden(referralGroup)) continue;
    let referralRule = extractQuestionRule(referralGroup);
    if (referralRule) {
      let existingReferralRule = rules.find(existing => existing.label === referralRule.label);
      existingReferralRule || rules.push(referralRule)
    }
  }
  return rules
}
async function extractApplicationQuestionRules() {
  let rules = [],
    formGroups = (0, _xpath.getOrderedNodes)("//*[@id='ApplicationQuestions']//div[contains(@class, 'form-group')]");
  for (let formGroup of formGroups) {
    if (isContainerHidden(formGroup) || formGroup.querySelector("div.form-group")) continue;
    let rule = extractQuestionRule(formGroup);
    rule && rules.push(rule)
  }
  return rules
}
async function extractCountryQuestionRules() {
  let rules = [],
    formGroups = (0, _xpath.getOrderedNodes)("//*[@id='CountryQuestions']//div[contains(@class, 'form-group')]");
  for (let formGroup of formGroups) {
    if (isContainerHidden(formGroup)) continue;
    let rule = extractQuestionRule(formGroup);
    rule && rules.push(rule)
  }
  let raceRule = extractRaceRule();
  return raceRule && rules.push(raceRule), rules
}
function extractRaceRule() {
  let raceSelect = document.querySelector('select[data-automation="country-questions-race"]');
  if (!raceSelect) return null;
  let selectId = raceSelect.getAttribute("id"),
    raceLabel = selectId ? document.querySelector(`label[for="${selectId}"]`) : null,
    options = getSelectOptions(raceSelect);
  return {
    type: _enums.FIELD_TYPE.SELECT,
    label: "Race",
    required: true,
    $label: raceLabel,
    options: options,
    $input: raceSelect
  }
}
function extractQuestionRule(container) {
  let labelElement = container.querySelector("label"),
    labelText = "",
    isRequired = false;
  if (labelElement
    && (labelText = labelElement.textContent?.trim() || "",
      labelElement.classList.contains("required") && (isRequired = true)),
    !labelText) {
    let input = container.querySelector("input, select, textarea");
    if (input) {
      let ariaLabel = input.getAttribute("aria-label")?.trim();
      ariaLabel && (labelText = ariaLabel)
    }
  }
  if (!labelText) return null;
  let labelFor = labelElement?.getAttribute("for") || "",
    selectElement = null;
  if (labelFor && (selectElement = container.querySelector(`select#${CSS.escape(labelFor)}`)),
    selectElement || (selectElement = container.querySelector("select")),
    selectElement && !selectElement.disabled) {
    let options = getSelectOptions(selectElement),
      checkboxContainer = container.querySelector("div.checkbox");
    if (checkboxContainer) {
      let checkboxLabel = checkboxContainer.querySelector("label"),
        checkboxSpan = checkboxLabel?.querySelector("span:not(.sr-only)");
      if (checkboxSpan) {
        let checkboxOptionText = checkboxSpan.textContent?.replace(/\s+/g, " ").trim() || "";
        if (checkboxOptionText)
          return options.push(checkboxOptionText),
            {
              type: _enums.FIELD_TYPE.MULTI_SELECT,
              label: labelText,
              required: isRequired,
              $label: labelElement,
              options: options,
              $input: selectElement
            }
      }
    }
    return {
      type: _enums.FIELD_TYPE.SELECT,
      label: labelText,
      required: isRequired,
      $label: labelElement,
      options: options,
      $input: selectElement
    }
  }
  let radioGroup = container.querySelector('[role="radiogroup"]');
  if (radioGroup || "radiogroup" !== container.getAttribute("role") || (radioGroup = container),
    radioGroup) {
    let radioInputs = Array.from(radioGroup.querySelectorAll('input[type="radio"]'));
    if (radioInputs.length > 0) {
      let radioOptions = [];
      for (let radioInput of radioInputs) {
        let radioLabel = radioInput.closest("label") || radioInput.parentElement?.querySelector("label");
        if (radioLabel) {
          let radioText = radioLabel.textContent?.trim() || radioInput.value;
          radioText && radioOptions.push(radioText)
        } else {
          let nextSibling = radioInput.nextElementSibling;
          if (nextSibling && "SPAN" === nextSibling.tagName) {
            let siblingText = nextSibling.textContent?.trim();
            siblingText && radioOptions.push(siblingText)
          }
        }
      }
      return {
        type: _enums.FIELD_TYPE.CHECKBOX,
        label: labelText,
        required: isRequired,
        $label: labelElement,
        options: radioOptions,
        $checkboxs: radioInputs
      }
    }
  }
  let radioLabels = Array.from(container.querySelectorAll("label.radio, div[role='radiogroup'] > div > label"));
  if (radioLabels.length > 0) {
    let labelOptions = radioLabels.map(labelNode => labelNode.textContent?.trim()).filter(optionText => !!optionText),
      radioButtons = radioLabels.map(labelItem => labelItem.querySelector("input[type='radio']"))
        .filter(radioButton => !!radioButton);
    if (radioButtons.length > 0)
      return {
        type: _enums.FIELD_TYPE.CHECKBOX,
        label: labelText,
        required: isRequired,
        $label: labelElement,
        options: labelOptions,
        $checkboxs: radioButtons
      }
  }
  let dateInput = container.querySelector("ukg-date-input-text");
  if (dateInput) return {
    type: _enums.FIELD_TYPE.DATE,
    label: labelText,
    required: isRequired,
    $label: labelElement,
    $input: dateInput
  };
  let textInput = null;
  return (labelFor
    && (textInput = container.querySelector(`input#${CSS.escape(labelFor)}, textarea#${CSS.escape(labelFor)}`)),
    textInput || (textInput = container.querySelector("input[type='text'], textarea")),
    textInput && !textInput.readOnly)
    ? {
      type: _enums.FIELD_TYPE.TEXT,
      label: labelText,
      required: isRequired,
      $label: labelElement,
      $input: textInput
    }
    : null
}
function getSelectOptions(selectElement) {
  let options = Array.from(selectElement.querySelectorAll("option"));
  return options.slice(1).map(option => option.textContent?.trim()).filter(optionText => !!optionText)
}
function isContainerHidden(element) {
  if ("none" === element.style.display || element.classList.contains("collapse") && !element.classList.contains("in"))
    return true;
  let hiddenAncestor = element.closest("[style*='display: none'], .collapse:not(.in)");
  return !!hiddenAncestor
}
let DIALOG_CLOSE_DELAY_MS = 200;
function readContactFieldValue(container) {
  if (isElementHidden(container)) return null;
  let labelElement = container.querySelector("label");
  if (!labelElement) return null;
  let labelText = labelElement.textContent?.trim() || "";
  if (!labelText) return null;
  let labelFor = labelElement.getAttribute("for") || "",
    value = "",
    selectElement = findEditableInput(container, labelFor ? `select#${CSS.escape(labelFor)}` : "select");
  if (selectElement) return {
    label: labelText,
    value: value = selectElement.options[selectElement.selectedIndex]?.textContent?.trim() || ""
  };
  let checkbox = findEditableInput(
    container,
    labelFor ? `input[type='checkbox']#${CSS.escape(labelFor)}` : "input[type='checkbox']"
  );
  if (checkbox) return { label: labelText, value: value = checkbox.checked ? "Yes" : "No" };
  let textInput = findEditableInput(
    container,
    labelFor ? `input#${CSS.escape(labelFor)}, textarea#${CSS.escape(labelFor)}` : "input[type='text'], textarea"
  );
  if (textInput) {
    if ("TEXTAREA" === textInput.tagName) value = textInput.value || "";
    else {
      let inputElement = textInput;
      inputElement.type, value = inputElement.value || ""
    }
    return { label: labelText, value: value }
  }
  let dateInput = container.querySelector("ukg-date-input-text");
  if (dateInput) {
    let monthInput = dateInput.querySelector('input[aria-label="Month"]'),
      dayInput = dateInput.querySelector('input[aria-label="Day"]'),
      yearInput = dateInput.querySelector('input[aria-label="Year"]');
    return monthInput
      && dayInput
      && yearInput
      && (value = [monthInput.value, dayInput.value, yearInput.value].filter(Boolean).join("/") || ""),
      { label: labelText, value: value }
  }
  return null
}
function readQuestionFieldValue(container) {
  let labelElement = container.querySelector("label"),
    labelText = labelElement?.textContent?.trim() || "";
  if (!labelText) {
    let input = container.querySelector("input, select, textarea");
    labelText = input?.getAttribute("aria-label")?.trim() || ""
  }
  if (!labelText) return null;
  let labelFor = labelElement?.getAttribute("for") || "",
    value = "",
    selectElement = (labelFor ? container.querySelector(`select#${CSS.escape(labelFor)}`) : null) || container.querySelector("select");
  if (selectElement && !selectElement.disabled) {
    let selectedOption = selectElement.options[selectElement.selectedIndex];
    value = selectedOption?.textContent?.trim() || "";
    let isPlaceholder = !selectedOption?.value || /choose/i.test(value);
    if (isPlaceholder || !value) {
      let checkedCheckbox = container.querySelector('div.checkbox input[type="checkbox"]:checked');
      if (checkedCheckbox) {
        let checkboxLabel = checkedCheckbox.closest("label")
            || (checkedCheckbox.id ? container.querySelector(`label[for="${checkedCheckbox.id}"]`) : null),
          labelSpan = checkboxLabel?.querySelector("span:not(.sr-only)"),
          checkboxText = (labelSpan?.textContent || checkboxLabel?.textContent || "").replace(/\s+/g, " ").trim();
        checkboxText && (value = checkboxText)
      }
    }
    return { label: labelText, value: value }
  }
  let radioGroup = container.querySelector('[role="radiogroup"]') || ("radiogroup" === container.getAttribute("role") ? container : null);
  if (radioGroup) {
    let checkedRadio = radioGroup.querySelector('input[type="radio"]:checked');
    return checkedRadio && (value = getRadioLabelText(checkedRadio)),
      { label: labelText, value: value }
  }
  let radioInputs = container.querySelectorAll('input[type="radio"]');
  if (radioInputs.length > 0) {
    let selectedRadio = Array.from(radioInputs).find(radio => radio.checked);
    return selectedRadio && (value = getRadioLabelText(selectedRadio)),
      { label: labelText, value: value }
  }
  let dateInput = container.querySelector("ukg-date-input-text");
  if (dateInput) {
    let findDatePartInput = partLabel => {
        let selector = `input[aria-label="${partLabel}"]`;
        return dateInput.querySelector(selector) || dateInput.shadowRoot?.querySelector(selector)
      },
      monthInput = findDatePartInput("Month"),
      dayInput = findDatePartInput("Day"),
      yearInput = findDatePartInput("Year");
    if (monthInput?.value
      && dayInput?.value
      && yearInput?.value
      && (value = `${monthInput.value}/${dayInput.value}/${yearInput.value}`),
      !value) {
      let rawDate = dateInput.value || dateInput.getAttribute("value") || "";
      if (rawDate) {
        let isoDateMatch = rawDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        value = isoDateMatch ? `${isoDateMatch[2]}/${isoDateMatch[3]}/${isoDateMatch[1]}` : rawDate
      }
    }
    return { label: labelText, value: value }
  }
  let textInput = labelFor
    ? container.querySelector(`input#${CSS.escape(labelFor)}, textarea#${CSS.escape(labelFor)}`)
    : container.querySelector("input[type='text'], textarea");
  return textInput && !textInput.readOnly
    ? (textInput.tagName,
      value = textInput.value,
      { label: labelText, value: value?.trim() || "" })
    : null
}
function getContactInformationSnapshot() {
  let snapshot = {},
    excludedSectionIds = [
      "WorkExperienceSection", "EducationSection", "CandidateSkills", "CandidateBehaviors",
      "CandidateMotivations", "LicensesAndCertificationsSection", "CandidateLinkEdit", "Questions",
      "ApplicationQuestions", "CountryQuestions"
    ],
    exclusionConditions = excludedSectionIds.map(sectionId => `not(ancestor::*[@id='${sectionId}'])`).join(" and "),
    fieldContainers = (0, _xpath.getOrderedNodes)(`//div[
      (contains(@class, 'col-md-24') and @data-bind='configurableVisibility: $parent.willingToRelocateConfig')
      or ((contains(@class, 'col-md-8') or contains(@class, 'col-md-16')) and ${exclusionConditions})
    ]`);
  for (let container of fieldContainers) {
    if (isElementHidden(container)) continue;
    let inputs = container.querySelectorAll("input, select, textarea");
    if (0 === inputs.length) continue;
    let fieldValue = readContactFieldValue(container);
    fieldValue && (snapshot[fieldValue.label] = fieldValue.value)
  }
  return snapshot
}
function readSectionFormValues(section) {
  let values = {},
    formGroups = section.querySelectorAll("div.form-group");
  for (let formGroup of formGroups) {
    if (formGroup.closest("div.collapse:not(.in)")) continue;
    let labelElement = formGroup.querySelector("label"),
      labelText = labelElement?.textContent?.trim() || "";
    if (!labelText || "Month" === labelText || "Year (YYYY)" === labelText) continue;
    if ("From" === labelText || "To" === labelText) {
      let monthSelect = formGroup.querySelector("select"),
        yearInput = formGroup.querySelector("input[placeholder='YYYY'], input[maxlength='4']"),
        month = monthSelect?.options[monthSelect.selectedIndex]?.textContent?.trim() || "",
        year = yearInput?.value?.trim() || "";
      values[labelText] = [month, year].filter(Boolean).join(" ");
      continue
    }
    let fieldValue = readQuestionFieldValue(formGroup);
    fieldValue && (values[fieldValue.label] = fieldValue.value)
  }
  return values
}
let EDIT_OPEN_DELAY_MS = 400, EDIT_CANCEL_DELAY_MS = 300;
async function getEmploymentSnapshot() {
  let section = document.querySelector("#WorkExperienceSection");
  if (!section) return [];
  let list = section.querySelector("ul.listtype");
  if (!list) return [];
  let items = Array.from(list.querySelectorAll("li.row, li[data-automation='panel-list-item']")),
    entries = [];
  for (let item of items) {
    let editButton = item.querySelector("button[data-automation='edit-button']");
    if (!editButton || editButton.disabled) continue;
    editButton.click(),
      await new Promise(resolve => setTimeout(resolve, EDIT_OPEN_DELAY_MS));
    let editor = item.querySelector("[data-automation='work-experience-item']");
    if (editor) {
      let values = readSectionFormValues(editor),
        isEmpty = Object.values(values).every(value => !String(value).trim());
      isEmpty || entries.push(values)
    }
    let cancelButton = item.querySelector("button[data-automation='cancel-button']");
    cancelButton && (cancelButton.click(),
      await new Promise(resolve => setTimeout(resolve, EDIT_CANCEL_DELAY_MS)))
  }
  return entries
}
async function getEducationSnapshot() {
  let section = document.querySelector("#EducationSection");
  if (!section) return [];
  let list = section.querySelector("ul.listtype");
  if (!list) return [];
  let items = Array.from(list.querySelectorAll("li.row, li[data-automation='panel-list-item']")),
    entries = [];
  for (let item of items) {
    let editButton = item.querySelector("button[data-automation='edit-button']");
    if (!editButton || editButton.disabled) continue;
    editButton.click(),
      await new Promise(resolve => setTimeout(resolve, EDIT_OPEN_DELAY_MS));
    let editor = item.querySelector("[data-automation='work-experience-item'], [data-automation='education-panel']") || item,
      values = readSectionFormValues(editor),
      isEmpty = Object.values(values).every(value => !String(value).trim());
    isEmpty || entries.push(values);
    let cancelButton = item.querySelector("button[data-automation='cancel-button']");
    cancelButton && (cancelButton.click(),
      await new Promise(resolve => setTimeout(resolve, EDIT_CANCEL_DELAY_MS)))
  }
  return entries
}
async function getSelectedItemsText(sectionId) {
  let section = document.querySelector(`#${sectionId}`);
  if (!section) return "";
  let collectSelectedItems = () => {
      let items = [],
        itemNodes = section.querySelectorAll("ul li span div strong, [data-automation='selected-item'] strong[data-automation='skill-label'], ul.listtype > li[data-automation='selected-item'] strong, ul.listtype > li[data-automation='selected-item']");
      if (itemNodes.forEach(node => {
        let text = (node.textContent || node.innerText || "").trim();
        (text = (text = text.replace(/\s*[\r\n]+\s*/g, ", "))
            .split(",")
            .map(part => part.trim())
            .filter(part => "not specified" !== part.toLowerCase())
            .join(", "))
          && items.push(text)
      }),
        items.length)
        return [...new Set(items)];
      let fallbackNodes = section.querySelectorAll("ul li strong, ul li span");
      return fallbackNodes.forEach(node => {
        let text = (node.textContent || "").trim();
        (text = (text = text.replace(/\s*[\r\n]+\s*/g, ", "))
            .split(",")
            .map(part => part.trim())
            .filter(part => "not specified" !== part.toLowerCase())
            .join(", "))
          && items.push(text)
      }),
        [...new Set(items)]
    },
    selectedItems = collectSelectedItems();
  if (selectedItems.length > 0) return selectedItems.join(", ");
  let addButton = section.querySelector("button[data-automation='primary-action-button']");
  if (addButton) {
    addButton.click(),
      await new Promise(resolve => setTimeout(resolve, 300)),
      selectedItems = collectSelectedItems();
    let cancelButton = section.querySelector("button[data-automation='cancel-button']");
    cancelButton && (cancelButton.click(),
      await new Promise(resolve => setTimeout(resolve, DIALOG_CLOSE_DELAY_MS)))
  }
  return selectedItems.join(", ")
}
async function getCertificationsSnapshot() {
  let section = document.querySelector("#LicensesAndCertificationsSection");
  if (!section) return null;
  let list = section.querySelector("ul");
  if (!list) return null;
  let items = Array.from(list.querySelectorAll("li.row, li[data-automation='panel-list-item'], li")),
    entries = [];
  for (let item of items) {
    let editTrigger = item.querySelector("button[data-automation='edit-button']")
      || item.querySelector("div.presence-section-header-label.clickable-header")
      || item.querySelector("strong");
    if (!editTrigger || editTrigger instanceof HTMLButtonElement && editTrigger.disabled) continue;
    editTrigger.click(),
      await new Promise(resolve => setTimeout(resolve, EDIT_OPEN_DELAY_MS));
    let values = {},
      formGroups = item.querySelectorAll("div.form-group");
    for (let formGroup of formGroups) {
      if (isContainerHidden(formGroup) || formGroup.querySelector("div.form-group")) continue;
      let fieldValue = readQuestionFieldValue(formGroup);
      if (fieldValue) {
        let key = fieldValue.label.includes("License") ? fieldValue.label : "license" + fieldValue.label;
        values[key] = fieldValue.value
      }
    }
    let isEmpty = Object.values(values).every(value => !String(value).trim());
    isEmpty || entries.push(values);
    let cancelButton = item.querySelector("button[data-automation='cancel-button']");
    cancelButton && (cancelButton.click(),
      await new Promise(resolve => setTimeout(resolve, EDIT_CANCEL_DELAY_MS)))
  }
  return entries.length ? entries : null
}
async function getLinksSnapshot() {
  let section = document.querySelector("#CandidateLinkEdit");
  if (!section) return null;
  let addButton = (0, _xpath.getFirstOrderedNode)("//*[@id='CandidateLinkEdit']//button[@data-automation='primary-action-button' and not(contains(@style, 'display: none'))]");
  if (!addButton) return null;
  addButton.click(),
    await new Promise(resolve => setTimeout(resolve, 300));
  let fieldContainers = (0, _xpath.getOrderedNodes)("//*[@id='CandidateLinkEdit']//div[contains(@class, 'col-sm-14') or contains(@class, 'col-sm-10')]"),
    links = {};
  for (let container of fieldContainers) {
    let fieldValue = readQuestionFieldValue(container);
    if (fieldValue) {
      let key = fieldValue.label.includes("Link") ? fieldValue.label : "link" + fieldValue.label;
      links[key] = fieldValue.value
    }
  }
  let cancelButton = (0, _xpath.getFirstOrderedNode)("//*[@id='CandidateLinkEdit']//button[@data-automation='cancel-button']");
  cancelButton && (cancelButton.click(),
    await new Promise(resolve => setTimeout(resolve, DIALOG_CLOSE_DELAY_MS)));
  let isEmpty = Object.values(links).every(value => !String(value).trim());
  return isEmpty && Object.keys(links).length > 0 ? null : Object.keys(links).length ? links : null
}
function getGeneralQuestionsSnapshot() {
  let answers = {},
    formGroups = (0, _xpath.getOrderedNodes)("//*[@id='Questions']//div[contains(@class, 'form-group')]");
  for (let formGroup of formGroups) {
    if (isContainerHidden(formGroup) || formGroup.querySelector("div.form-group")) continue;
    let fieldValue = readQuestionFieldValue(formGroup);
    fieldValue && (answers[fieldValue.label] = fieldValue.value)
  }
  let visibilityBoundGroups = (0, _xpath.getOrderedNodes)('//*[@id="Questions"]//div[@data-bind and contains(@data-bind, "visible:")]//*[contains(@class, "form-group")]');
  for (let boundGroup of visibilityBoundGroups) {
    if (isContainerHidden(boundGroup)) continue;
    let boundValue = readQuestionFieldValue(boundGroup);
    boundValue && undefined === answers[boundValue.label] && (answers[boundValue.label] = boundValue.value)
  }
  let referralGroups = (0, _xpath.getOrderedNodes)('//*[@id="Questions"]//div[@role="radiogroup" and @aria-labelledby="EmployeeReferral"]');
  for (let referralGroup of referralGroups) {
    if (isContainerHidden(referralGroup)) continue;
    let referralValue = readQuestionFieldValue(referralGroup);
    referralValue && undefined === answers[referralValue.label] && (answers[referralValue.label] = referralValue.value)
  }
  return answers
}
function getApplicationQuestionsSnapshot() {
  let answers = {},
    formGroups = (0, _xpath.getOrderedNodes)("//*[@id='ApplicationQuestions']//div[contains(@class, 'form-group')]");
  for (let formGroup of formGroups) {
    if (isContainerHidden(formGroup) || formGroup.querySelector("div.form-group")) continue;
    let fieldValue = readQuestionFieldValue(formGroup);
    fieldValue && (answers[fieldValue.label] = fieldValue.value)
  }
  return answers
}
function getCountryQuestionsSnapshot() {
  let answers = {},
    formGroups = (0, _xpath.getOrderedNodes)("//*[@id='CountryQuestions']//div[contains(@class, 'form-group')]");
  for (let formGroup of formGroups) {
    if (isContainerHidden(formGroup)) continue;
    let fieldValue = readQuestionFieldValue(formGroup);
    fieldValue && (answers[fieldValue.label] = fieldValue.value)
  }
  let raceSelect = document.querySelector('select[data-automation="country-questions-race"]');
  if (raceSelect) {
    let raceLabel = document.querySelector(`label[for="${raceSelect.id}"]`)?.textContent?.trim() || "Race",
      raceValue = raceSelect.options[raceSelect.selectedIndex]?.textContent?.trim() || "";
    answers[raceLabel] = raceValue
  }
  return answers
}
async function getFormSnapshot() {
  let snapshot = {};
  Object.assign(snapshot, getContactInformationSnapshot());
  let employment = await getEmploymentSnapshot();
  employment.length && (snapshot.employment = employment);
  let education = await getEducationSnapshot();
  education.length && (snapshot.education = education);
  let behaviors = await getSelectedItemsText("CandidateBehaviors");
  behaviors && (snapshot.Behaviors = behaviors);
  let motivations = await getSelectedItemsText("CandidateMotivations");
  motivations && (snapshot.Motivations = motivations);
  let certifications = await getCertificationsSnapshot();
  certifications && (snapshot.licensesAndCertifications = certifications);
  let links = await getLinksSnapshot();
  return links && (snapshot.links = links),
    Object.assign(snapshot, getGeneralQuestionsSnapshot()),
    Object.assign(snapshot, getApplicationQuestionsSnapshot()),
    Object.assign(snapshot, getCountryQuestionsSnapshot()),
    snapshot
}
function getRadioLabelText(radio) {
  let labelElement = radio.closest("label");
  if (labelElement)
    return Array
      .from(labelElement.childNodes)
      .filter(node => node.nodeType === Node.TEXT_NODE || "INPUT" !== node.tagName)
      .map(node => node.textContent?.trim())
      .filter(Boolean)
      .join(" ")
      .trim();
  if (radio.id) {
    let forLabel = document.querySelector(`label[for="${radio.id}"]`);
    if (forLabel) return forLabel.textContent?.trim() || ""
  }
  let nextSibling = radio.nextElementSibling;
  return nextSibling && nextSibling.textContent?.trim() ? nextSibling.textContent.trim() : radio.value || ""
}

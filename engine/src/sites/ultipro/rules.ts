import { FIELD_TYPE } from "../../constants/core-enums";
import { getOrderedNodes, getFirstOrderedNode } from "../../core/xpath";
import { ULTIPRO_DESCRIPTION_FIELD_HINT, DEGREE_FIELD_LABEL, DEGREE_OPTIONS_SOURCE, ULTIPRO_SECTION_SELECTORS, DIALOG_CLOSE_DELAY_MS, EDIT_OPEN_DELAY_MS, EDIT_CANCEL_DELAY_MS, DECLARATION_PATTERN, EXCLUDED_SECTION_IDS, DATE_DESCRIPTION } from "../../constants/sites/ultipro";
export { ULTIPRO_DESCRIPTION_FIELD_HINT };
function getTypeaheadSourceName(input) {
  const dataBind = input.getAttribute("data-bind") || "";
  const sourceMatch = dataBind.match(/\btypeahead\s*:\s*\{[\s\S]*?\bsource\s*:\s*(?:[\w$]+(?:\[[^\]]+\])?\.)*([A-Za-z_$][\w$]*)/);
  return sourceMatch?.[1] || "";
}
export function extractUltiproTypeaheadOptions(input, scripts = document.scripts) {
  if (getTypeaheadSourceName(input) !== DEGREE_OPTIONS_SOURCE) return [];
  for (const script of scripts) {
    const scriptText = script.textContent || "";
    const optionsJson = scriptText.match(DECLARATION_PATTERN)?.[1];
    if (optionsJson) try {
      const parsedOptions = JSON.parse(optionsJson);
      return Array.from(new Set(parsedOptions.map(option => typeof option?.Name === "string" ? option.Name.trim() : "").filter(Boolean)));
    } catch {
      console.warn("[Ultipro][DegreeTypeahead] could not parse static options");
      break;
    }
  }
  return [];
}
function isDegreeTypeahead(labelText, input) {
  return labelText === DEGREE_FIELD_LABEL && input.getAttribute("role") === "combobox" && input.getAttribute("aria-autocomplete") === "list" && getTypeaheadSourceName(input) === DEGREE_OPTIONS_SOURCE;
}
export async function extractRules(hooks: Record<string, any> = {}) {
  const rules = [];
  let countryQuestionRules = [];
  let generalQuestionRules = [];
  let applicationQuestionRules = [];
  try {
    await hooks.beforeContactInformationExtraction?.();
    const contactRules = await extractContactInformationRules();
    rules.push(...contactRules);
    countryQuestionRules = await extractCountryQuestionRules();
    generalQuestionRules = await extractGeneralQuestionRules();
    applicationQuestionRules = await extractApplicationQuestionRules();
    console.info(`[Ultipro][Questions] captured before Contact Information cancel; contact=${contactRules.length}; country=${countryQuestionRules.length}; general=${generalQuestionRules.length}; application=${applicationQuestionRules.length}`);
  } finally {
    await hooks.afterQuestionExtraction?.();
  }
  const employmentRules = await extractEmploymentRules();
  rules.push(...employmentRules);
  const educationRules = await extractEducationRules();
  rules.push(...educationRules);
  const skillRules = await extractSkillsRules();
  rules.push(...skillRules);
  const behaviorRules = await extractBehaviorRules();
  rules.push(...behaviorRules);
  const motivationRules = await extractMotivationRules();
  rules.push(...motivationRules);
  const certificationRules = await extractCertificationRules();
  rules.push(...certificationRules);
  const linkRules = await extractLinkRules();
  rules.push(...linkRules);
  rules.push(...generalQuestionRules);
  rules.push(...applicationQuestionRules);
  rules.push(...countryQuestionRules);
  return rules;
}
async function extractContactInformationRules() {
  const rules = [];
  const exclusionConditions = EXCLUDED_SECTION_IDS.map(sectionId => `not(ancestor::*[@id='${sectionId}'])`).join(" and ");
  const fieldContainers = getOrderedNodes(`//div[
      (contains(@class, 'col-md-24') and @data-bind='configurableVisibility: $parent.willingToRelocateConfig')
      or ((contains(@class, 'col-md-8') or contains(@class, 'col-md-16')) and ${exclusionConditions})
    ]`);
  for (const container of fieldContainers) {
    if (isElementHidden(container)) continue;
    const inputs = container.querySelectorAll("input, select, textarea");
    if (inputs.length === 0) continue;
    const hasEditableInput = Array.from(inputs).some(input => isEditableInput(input));
    if (hasEditableInput) {
      const rule = extractContactFieldRule(container);
      if (rule) rules.push(rule);
    }
  }
  return rules;
}
function extractContactFieldRule(container) {
  if (isElementHidden(container)) return null;
  const labelElement = container.querySelector("label");
  if (!labelElement) return null;
  const labelText = labelElement.textContent?.trim() || "";
  if (!labelText) return null;
  const isRequired = labelElement.classList.contains("required");
  const labelFor = labelElement.getAttribute("for") || "";
  const selectElement = findEditableInput(container, labelFor ? `select#${CSS.escape(labelFor)}` : "select");
  if (selectElement) {
    const options = Array.from(selectElement.querySelectorAll("option")).slice(1).map(option => option.textContent?.trim()).filter(optionText => !!optionText);
    return {
      type: FIELD_TYPE.SELECT,
      label: labelText,
      required: isRequired,
      $label: labelElement,
      options,
      $input: selectElement
    };
  }
  const checkbox = findEditableInput(container, labelFor ? `input[type='checkbox']#${CSS.escape(labelFor)}` : "input[type='checkbox']");
  if (checkbox) return {
    type: FIELD_TYPE.CHECKBOX,
    label: labelText,
    required: isRequired,
    $label: labelElement,
    $input: checkbox
  };
  const textInput = findEditableInput(container, labelFor ? `input#${CSS.escape(labelFor)}, textarea#${CSS.escape(labelFor)}` : "input[type='text'], textarea");
  return textInput ? {
    type: FIELD_TYPE.TEXT,
    label: labelText,
    required: isRequired,
    $label: labelElement,
    $input: textInput
  } : null;
}
export function getUltiproVisibleSection(sectionKey) {
  for (const selector of ULTIPRO_SECTION_SELECTORS[sectionKey]) {
    const section = Array.from(document.querySelectorAll(selector)).find(element => !isElementHidden(element));
    if (section) return section;
  }
  return null;
}
export function isUltiproReviewCopyLayout(section) {
  return !section.querySelector("ul.listtype");
}
export function getUltiproSectionEditors(section) {
  const listItems = Array.from(section.querySelectorAll('ul.listtype > li[data-automation="panel-list-item"]'));
  if (listItems.length > 0) return listItems;
  const editors = Array.from(section.querySelectorAll("[data-automation='work-experience-item'], [data-automation='education-panel'], [data-automation='panel-list-item']")).filter(item => item !== section).map(editor => editor.closest("[data-automation='panel-list-item']") ?? editor);
  return Array.from(new Set(editors));
}
export function getUltiproSectionEditor(section, excludedEditors = []) {
  const editors = getUltiproSectionEditors(section);
  return excludedEditors.length > 0 ? editors.find(editor => !excludedEditors.includes(editor)) ?? null : editors[0] ?? null;
}
function getPrimaryActionButton(section) {
  return section.querySelector("button[data-automation='primary-action-button']");
}
async function extractSectionChildRules(section, addButton, fieldXpath) {
  const extractRulesFromElements = elements => elements.filter(element => !isElementHidden(element)).map(extractExpAndEduRuleFromElement).filter(rule => !!rule);
  if (isUltiproReviewCopyLayout(section)) return extractRulesFromElements(Array.from(section.querySelectorAll("div.form-group")).filter(formGroup => !formGroup.querySelector("div.form-group")));
  addButton.click();
  await new Promise(resolve => setTimeout(resolve, 200));
  const childRules = extractRulesFromElements(getOrderedNodes(fieldXpath));
  const cancelButton = section.querySelector("button[data-automation='cancel-button']");
  if (cancelButton) {
    cancelButton.click();
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  return childRules;
}
async function extractSectionRule(sectionKey, label, fieldType, fieldXpath) {
  const section = getUltiproVisibleSection(sectionKey);
  if (!section) return [];
  const addButton = getPrimaryActionButton(section);
  if (!addButton) return [];
  const childRules = await extractSectionChildRules(section, addButton, fieldXpath);
  const sectionRule = {
    label,
    type: fieldType,
    required: true,
    $input: addButton,
    children: childRules,
    options: childRules.map(childRule => {
      const optionSummary: Record<string, any> = {
        type: childRule.type,
        label: childRule.label
      };
      if (childRule.options && childRule.options.length > 0) optionSummary.options = childRule.options;
      if (childRule.description) optionSummary.description = childRule.description;
      return optionSummary;
    })
  };
  return [sectionRule];
}
function extractEmploymentRules() {
  return extractSectionRule("employment", "Employment", FIELD_TYPE.EMPLOYMENT, "//*[@id='WorkExperienceSection']//*[@data-automation='work-experience-item']//div[contains(@class, 'col-md-12') or contains(@class, 'col-md-24')][not(ancestor::div[contains(@class, 'collapse') and @aria-expanded='false'])]");
}
function extractEducationRules() {
  return extractSectionRule("education", "Education", FIELD_TYPE.EDUCATION, "//*[@data-automation='education-panel']//div[contains(@class, 'col-md-12') or contains(@class, 'col-md-24')]");
}
export function extractExpAndEduRuleFromElement(element) {
  const labelElement = element.querySelector("label");
  if (!labelElement) return null;
  const labelText = labelElement.textContent?.trim() || "";
  if (!labelText) return null;
  const isRequired = labelElement.classList.contains("required");
  const selectElement = element.querySelector("select");
  const yearInput = element.querySelector("input[type='text']");
  if (selectElement && yearInput && (labelText === "To" || labelText === "From")) {
    return {
      type: FIELD_TYPE.DATE,
      label: labelText,
      required: isRequired,
      $label: labelElement,
      $input: element,
      description: DATE_DESCRIPTION
    };
  }
  if (selectElement && !selectElement.disabled) {
    const options = Array.from(selectElement.querySelectorAll("option")).slice(1).map(option => option.textContent?.trim()).filter(optionText => !!optionText);
    return {
      type: FIELD_TYPE.SELECT,
      label: labelText,
      required: isRequired,
      $label: labelElement,
      options,
      $input: selectElement
    };
  }
  const dateInput = element.querySelector("ukg-date-input-text");
  if (dateInput) return {
    type: FIELD_TYPE.TEXT,
    label: labelText,
    required: isRequired,
    $label: labelElement,
    $input: dateInput
  };
  const textInput = element.querySelector("input[type='text'], textarea");
  if (textInput && !textInput.readOnly && !textInput.disabled) {
    if (textInput.tagName === "INPUT" && isDegreeTypeahead(labelText, textInput)) {
      const degreeOptions = extractUltiproTypeaheadOptions(textInput);
      if (degreeOptions.length > 0) console.info("[Ultipro][DegreeTypeahead] captured static candidates", {
        optionCount: degreeOptions.length
      });else console.warn("[Ultipro][DegreeTypeahead] static candidate catalog was unavailable");
      return {
        type: FIELD_TYPE.SELECT,
        label: labelText,
        required: isRequired,
        $label: labelElement,
        $input: textInput,
        options: degreeOptions,
        optionsMode: "complete"
      };
    }
    const description = labelText === "Description" ? ULTIPRO_DESCRIPTION_FIELD_HINT : undefined;
    return {
      type: FIELD_TYPE.TEXT,
      label: labelText,
      required: isRequired,
      $label: labelElement,
      $input: textInput,
      ...(description ? {
        description
      } : {})
    };
  }
  return null;
}
export function isElementHidden(element) {
  if (element.style.display === "none" || element.classList.contains("collapse") && !element.classList.contains("in")) return true;
  const hiddenAncestor = element.closest("[style*='display: none'], .collapse:not(.in)");
  return !!hiddenAncestor;
}
function isEditableInput(input) {
  if (isElementHidden(input)) return false;
  if (input instanceof HTMLInputElement && (input.type === "checkbox" || input.type === "radio")) return !input.disabled;
  const formInput = input;
  const isReadonly = input.hasAttribute("readonly") && (input.getAttribute("readonly") === "readonly" || input.getAttribute("readonly") === "true");
  return !isReadonly && !formInput.disabled;
}
function findEditableInput(container, selector) {
  return Array.from(container.querySelectorAll(selector)).find(input => isEditableInput(input)) ?? null;
}
async function extractSkillsRules() {
  const skillsSection = document.querySelector("#CandidateSkills");
  if (!skillsSection) return [];
  const panelHeading = skillsSection.querySelector("div[class='panel-heading']");
  const addButton = skillsSection.querySelector("button[data-automation='primary-action-button']");
  if (!addButton) return [];
  const skillInput = skillsSection.querySelector("input");
  if (!skillInput) return [];
  const skillRule = {
    label: "Skills",
    type: FIELD_TYPE.TEXT,
    required: false,
    $label: panelHeading,
    $input: skillInput
  };
  return [skillRule];
}
async function extractMultiSelectOptions(section, addButton) {
  let didOpenEditor = false;
  let selectElement = section.querySelector("select");
  if (!(selectElement || !addButton || addButton.disabled)) {
    addButton.click();
    didOpenEditor = true;
    await new Promise(resolve => setTimeout(resolve, 300));
    selectElement = section.querySelector("select");
  }
  const options = selectElement ? Array.from(selectElement.querySelectorAll("option")).map(option => option.textContent?.trim()).filter(optionText => !!optionText) : [];
  if (didOpenEditor) {
    const cancelButton = section.querySelector("button[data-automation='cancel-button']");
    if (cancelButton) {
      cancelButton.click();
      await new Promise(resolve => setTimeout(resolve, 300));
    }
  }
  return options;
}
async function extractBehaviorRules() {
  const behaviorsSection = document.querySelector("#CandidateBehaviors");
  if (!behaviorsSection) return [];
  const addButton = behaviorsSection.querySelector("button[data-automation='primary-action-button']");
  if (!addButton) return [];
  const panelHeading = behaviorsSection.querySelector("div[class='panel-heading']");
  const options = await extractMultiSelectOptions(behaviorsSection, addButton);
  const behaviorRule = {
    label: "Behaviors",
    type: FIELD_TYPE.MULTI_SELECT,
    required: false,
    $label: panelHeading,
    $input: behaviorsSection,
    options
  };
  return [behaviorRule];
}
async function extractMotivationRules() {
  const motivationsSection = document.querySelector("#CandidateMotivations");
  if (!motivationsSection) return [];
  const addButton = motivationsSection.querySelector("button[data-automation='primary-action-button']");
  if (!addButton) return [];
  const panelHeading = motivationsSection.querySelector("div[class='panel-heading']");
  const options = await extractMultiSelectOptions(motivationsSection, addButton);
  const motivationRule = {
    label: "Motivations",
    type: FIELD_TYPE.MULTI_SELECT,
    required: false,
    $input: motivationsSection,
    $label: panelHeading,
    options
  };
  return [motivationRule];
}
async function extractCertificationRules() {
  const certificationsSection = document.querySelector("#LicensesAndCertificationsSection");
  if (!certificationsSection || isElementHidden(certificationsSection)) return [];
  const addButton = getFirstOrderedNode("//*[@id='LicensesAndCertificationsSection']//button[@data-automation='primary-action-button']") as HTMLButtonElement;
  if (!addButton) return [];
  addButton.click();
  await new Promise(resolve => setTimeout(resolve, 300));
  const fieldContainers = getOrderedNodes("//*[@id='LicensesAndCertificationsSection']//div[contains(@class, 'col-md-16') or contains(@class, 'col-md-8')]");
  const rules = [];
  for (const container of fieldContainers) {
    const collapsePanel = container.closest("div.collapse");
    if (!collapsePanel || collapsePanel.classList.contains("in")) {
      if (container.querySelector("div.form-group")) {
        const formGroup = container.querySelector("div.form-group");
        if (formGroup) {
          const groupRule: Record<string, any> = extractQuestionRule(formGroup);
          if (groupRule.label && !groupRule.label.includes("License")) groupRule.label = "license" + groupRule.label;
          if (groupRule) {
            groupRule.__ultiproDialogSection = "certifications";
            rules.push(groupRule);
          }
        }
      } else {
        const containerRule: Record<string, any> = extractQuestionRule(container);
        if (containerRule) {
          containerRule.__ultiproDialogSection = "certifications";
          rules.push(containerRule);
        }
      }
    }
  }
  const cancelButton = getFirstOrderedNode("//*[@id='LicensesAndCertificationsSection']//button[@data-automation='cancel-button']") as HTMLButtonElement;
  if (cancelButton) {
    cancelButton.click();
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  return rules;
}
async function extractLinkRules() {
  const linksSection = document.querySelector("#CandidateLinkEdit");
  if (!linksSection || isElementHidden(linksSection)) return [];
  const addButton = getFirstOrderedNode("//*[@id='CandidateLinkEdit']//button[@data-automation='primary-action-button' and not(contains(@style, 'display: none'))]") as HTMLButtonElement;
  if (!addButton) return [];
  addButton.click();
  await new Promise(resolve => setTimeout(resolve, 300));
  const fieldContainers = getOrderedNodes("//*[@id='CandidateLinkEdit']//div[contains(@class, 'col-sm-14') or contains(@class, 'col-sm-10')]");
  const rules = [];
  for (const container of fieldContainers) {
    const rule: Record<string, any> = extractQuestionRule(container);
    if (rule?.label && !rule.label.includes("Link")) rule.label = "link" + rule.label;
    if (rule) {
      rule.__ultiproDialogSection = "links";
      rules.push(rule);
    }
  }
  const cancelButton = getFirstOrderedNode("//*[@id='CandidateLinkEdit']//button[@data-automation='cancel-button']") as HTMLButtonElement;
  if (cancelButton) {
    cancelButton.click();
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  return rules;
}
async function extractGeneralQuestionRules() {
  const rules = [];
  const formGroups = getOrderedNodes("//*[@id='Questions']//div[contains(@class, 'form-group')]");
  for (const formGroup of formGroups) {
    if (isContainerHidden(formGroup) || formGroup.querySelector("div.form-group")) continue;
    const questionRule = extractQuestionRule(formGroup);
    if (questionRule) rules.push(questionRule);
  }
  const visibilityBoundGroups = getOrderedNodes('//*[@id="Questions"]//div[@data-bind and contains(@data-bind, "visible:")]//*[contains(@class, "form-group")]');
  for (const boundGroup of visibilityBoundGroups) {
    if (isContainerHidden(boundGroup)) continue;
    const boundRule = extractQuestionRule(boundGroup);
    if (boundRule) {
      const existingBoundRule = rules.find(existing => existing.label === boundRule.label);
      if (!existingBoundRule) rules.push(boundRule);
    }
  }
  const referralGroups = getOrderedNodes('//*[@id="Questions"]//div[@role="radiogroup" and @aria-labelledby="EmployeeReferral"]');
  for (const referralGroup of referralGroups) {
    if (isContainerHidden(referralGroup)) continue;
    const referralRule = extractQuestionRule(referralGroup);
    if (referralRule) {
      const existingReferralRule = rules.find(existing => existing.label === referralRule.label);
      if (!existingReferralRule) rules.push(referralRule);
    }
  }
  return rules;
}
async function extractApplicationQuestionRules() {
  const rules = [];
  const formGroups = getOrderedNodes("//*[@id='ApplicationQuestions']//div[contains(@class, 'form-group')]");
  for (const formGroup of formGroups) {
    if (isContainerHidden(formGroup) || formGroup.querySelector("div.form-group")) continue;
    const rule = extractQuestionRule(formGroup);
    if (rule) rules.push(rule);
  }
  return rules;
}
async function extractCountryQuestionRules() {
  const rules = [];
  const formGroups = getOrderedNodes("//*[@id='CountryQuestions']//div[contains(@class, 'form-group')]");
  for (const formGroup of formGroups) {
    if (isContainerHidden(formGroup)) continue;
    const rule = extractQuestionRule(formGroup);
    if (rule) rules.push(rule);
  }
  const raceRule = extractRaceRule();
  if (raceRule) rules.push(raceRule);
  return rules;
}
function extractRaceRule() {
  const raceSelect = document.querySelector('select[data-automation="country-questions-race"]');
  if (!raceSelect) return null;
  const selectId = raceSelect.getAttribute("id");
  const raceLabel = selectId ? document.querySelector(`label[for="${selectId}"]`) : null;
  const options = getSelectOptions(raceSelect);
  return {
    type: FIELD_TYPE.SELECT,
    label: "Race",
    required: true,
    $label: raceLabel,
    options,
    $input: raceSelect
  };
}
function extractQuestionRule(container) {
  const labelElement = container.querySelector("label");
  let labelText = "";
  let isRequired = false;
  if (labelElement) {
    labelText = labelElement.textContent?.trim() || "";
    if (labelElement.classList.contains("required")) isRequired = true;
  }
  if (!labelText) {
    const input = container.querySelector("input, select, textarea");
    if (input) {
      const ariaLabel = input.getAttribute("aria-label")?.trim();
      if (ariaLabel) labelText = ariaLabel;
    }
  }
  if (!labelText) return null;
  const labelFor = labelElement?.getAttribute("for") || "";
  let selectElement = null;
  if (labelFor) selectElement = container.querySelector(`select#${CSS.escape(labelFor)}`);
  if (!selectElement) selectElement = container.querySelector("select");
  if (selectElement && !selectElement.disabled) {
    const options = getSelectOptions(selectElement);
    const checkboxContainer = container.querySelector("div.checkbox");
    if (checkboxContainer) {
      const checkboxLabel = checkboxContainer.querySelector("label");
      const checkboxSpan = checkboxLabel?.querySelector("span:not(.sr-only)");
      if (checkboxSpan) {
        const checkboxOptionText = checkboxSpan.textContent?.replace(/\s+/g, " ").trim() || "";
        if (checkboxOptionText) {
          options.push(checkboxOptionText);
          return {
            type: FIELD_TYPE.MULTI_SELECT,
            label: labelText,
            required: isRequired,
            $label: labelElement,
            options,
            $input: selectElement
          };
        }
      }
    }
    return {
      type: FIELD_TYPE.SELECT,
      label: labelText,
      required: isRequired,
      $label: labelElement,
      options,
      $input: selectElement
    };
  }
  let radioGroup = container.querySelector('[role="radiogroup"]');
  if (!(radioGroup || container.getAttribute("role") !== "radiogroup")) radioGroup = container;
  if (radioGroup) {
    const radioInputs = Array.from(radioGroup.querySelectorAll('input[type="radio"]'));
    if (radioInputs.length > 0) {
      const radioOptions = [];
      for (const radioInput of radioInputs) {
        const radioLabel = radioInput.closest("label") || radioInput.parentElement?.querySelector("label");
        if (radioLabel) {
          const radioText = radioLabel.textContent?.trim() || radioInput.value;
          if (radioText) radioOptions.push(radioText);
        } else {
          const nextSibling = radioInput.nextElementSibling;
          if (nextSibling && nextSibling.tagName === "SPAN") {
            const siblingText = nextSibling.textContent?.trim();
            if (siblingText) radioOptions.push(siblingText);
          }
        }
      }
      return {
        type: FIELD_TYPE.CHECKBOX,
        label: labelText,
        required: isRequired,
        $label: labelElement,
        options: radioOptions,
        $checkboxs: radioInputs
      };
    }
  }
  const radioLabels = Array.from(container.querySelectorAll("label.radio, div[role='radiogroup'] > div > label"));
  if (radioLabels.length > 0) {
    const labelOptions = radioLabels.map(labelNode => labelNode.textContent?.trim()).filter(optionText => !!optionText);
    const radioButtons = radioLabels.map(labelItem => labelItem.querySelector("input[type='radio']")).filter(radioButton => !!radioButton);
    if (radioButtons.length > 0) return {
      type: FIELD_TYPE.CHECKBOX,
      label: labelText,
      required: isRequired,
      $label: labelElement,
      options: labelOptions,
      $checkboxs: radioButtons
    };
  }
  const dateInput = container.querySelector("ukg-date-input-text");
  if (dateInput) return {
    type: FIELD_TYPE.DATE,
    label: labelText,
    required: isRequired,
    $label: labelElement,
    $input: dateInput
  };
  let textInput = null;
  return (labelFor && (textInput = container.querySelector(`input#${CSS.escape(labelFor)}, textarea#${CSS.escape(labelFor)}`)), textInput || (textInput = container.querySelector("input[type='text'], textarea")), textInput && !textInput.readOnly) ? {
    type: FIELD_TYPE.TEXT,
    label: labelText,
    required: isRequired,
    $label: labelElement,
    $input: textInput
  } : null;
}
function getSelectOptions(selectElement) {
  const options = Array.from(selectElement.querySelectorAll("option"));
  return options.slice(1).map(option => option.textContent?.trim()).filter(optionText => !!optionText);
}
function isContainerHidden(element) {
  if (element.style.display === "none" || element.classList.contains("collapse") && !element.classList.contains("in")) return true;
  const hiddenAncestor = element.closest("[style*='display: none'], .collapse:not(.in)");
  return !!hiddenAncestor;
}
function readContactFieldValue(container) {
  if (isElementHidden(container)) return null;
  const labelElement = container.querySelector("label");
  if (!labelElement) return null;
  const labelText = labelElement.textContent?.trim() || "";
  if (!labelText) return null;
  const labelFor = labelElement.getAttribute("for") || "";
  let value = "";
  const selectElement = findEditableInput(container, labelFor ? `select#${CSS.escape(labelFor)}` : "select");
  if (selectElement) return {
    label: labelText,
    value: value = selectElement.options[selectElement.selectedIndex]?.textContent?.trim() || ""
  };
  const checkbox = findEditableInput(container, labelFor ? `input[type='checkbox']#${CSS.escape(labelFor)}` : "input[type='checkbox']");
  if (checkbox) return {
    label: labelText,
    value: value = checkbox.checked ? "Yes" : "No"
  };
  const textInput = findEditableInput(container, labelFor ? `input#${CSS.escape(labelFor)}, textarea#${CSS.escape(labelFor)}` : "input[type='text'], textarea");
  if (textInput) {
    if (textInput.tagName === "TEXTAREA") value = textInput.value || "";else {
      const inputElement = textInput;
      inputElement.type;
      value = inputElement.value || "";
    }
    return {
      label: labelText,
      value
    };
  }
  const dateInput = container.querySelector("ukg-date-input-text");
  if (dateInput) {
    const monthInput = dateInput.querySelector('input[aria-label="Month"]');
    const dayInput = dateInput.querySelector('input[aria-label="Day"]');
    const yearInput = dateInput.querySelector('input[aria-label="Year"]');
    if (monthInput && dayInput && yearInput) value = [monthInput.value, dayInput.value, yearInput.value].filter(Boolean).join("/") || "";
    return {
      label: labelText,
      value
    };
  }
  return null;
}
function readQuestionFieldValue(container) {
  const labelElement = container.querySelector("label");
  let labelText = labelElement?.textContent?.trim() || "";
  if (!labelText) {
    const input = container.querySelector("input, select, textarea");
    labelText = input?.getAttribute("aria-label")?.trim() || "";
  }
  if (!labelText) return null;
  const labelFor = labelElement?.getAttribute("for") || "";
  let value = "";
  const selectElement = (labelFor ? container.querySelector(`select#${CSS.escape(labelFor)}`) : null) || container.querySelector("select");
  if (selectElement && !selectElement.disabled) {
    const selectedOption = selectElement.options[selectElement.selectedIndex];
    value = selectedOption?.textContent?.trim() || "";
    const isPlaceholder = !selectedOption?.value || /choose/i.test(value);
    if (isPlaceholder || !value) {
      const checkedCheckbox = container.querySelector('div.checkbox input[type="checkbox"]:checked');
      if (checkedCheckbox) {
        const checkboxLabel = checkedCheckbox.closest("label") || (checkedCheckbox.id ? container.querySelector(`label[for="${checkedCheckbox.id}"]`) : null);
        const labelSpan = checkboxLabel?.querySelector("span:not(.sr-only)");
        const checkboxText = (labelSpan?.textContent || checkboxLabel?.textContent || "").replace(/\s+/g, " ").trim();
        if (checkboxText) value = checkboxText;
      }
    }
    return {
      label: labelText,
      value
    };
  }
  const radioGroup = container.querySelector('[role="radiogroup"]') || (container.getAttribute("role") === "radiogroup" ? container : null);
  if (radioGroup) {
    const checkedRadio = radioGroup.querySelector('input[type="radio"]:checked');
    if (checkedRadio) value = getRadioLabelText(checkedRadio);
    return {
      label: labelText,
      value
    };
  }
  const radioInputs = container.querySelectorAll('input[type="radio"]');
  if (radioInputs.length > 0) {
    const selectedRadio = Array.from(radioInputs).find(radio => radio.checked);
    if (selectedRadio) value = getRadioLabelText(selectedRadio);
    return {
      label: labelText,
      value
    };
  }
  const dateInput = container.querySelector("ukg-date-input-text");
  if (dateInput) {
    const findDatePartInput = partLabel => {
      const selector = `input[aria-label="${partLabel}"]`;
      return dateInput.querySelector(selector) || dateInput.shadowRoot?.querySelector(selector);
    };
    const monthInput = findDatePartInput("Month");
    const dayInput = findDatePartInput("Day");
    const yearInput = findDatePartInput("Year");
    if (monthInput?.value && dayInput?.value && yearInput?.value) value = `${monthInput.value}/${dayInput.value}/${yearInput.value}`;
    if (!value) {
      const rawDate = dateInput.value || dateInput.getAttribute("value") || "";
      if (rawDate) {
        const isoDateMatch = rawDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        value = isoDateMatch ? `${isoDateMatch[2]}/${isoDateMatch[3]}/${isoDateMatch[1]}` : rawDate;
      }
    }
    return {
      label: labelText,
      value
    };
  }
  const textInput = labelFor ? container.querySelector(`input#${CSS.escape(labelFor)}, textarea#${CSS.escape(labelFor)}`) : container.querySelector("input[type='text'], textarea");
  return textInput && !textInput.readOnly ? (textInput.tagName, value = textInput.value, {
    label: labelText,
    value: value?.trim() || ""
  }) : null;
}
function getContactInformationSnapshot() {
  const snapshot = {};
  const exclusionConditions = EXCLUDED_SECTION_IDS.map(sectionId => `not(ancestor::*[@id='${sectionId}'])`).join(" and ");
  const fieldContainers = getOrderedNodes(`//div[
      (contains(@class, 'col-md-24') and @data-bind='configurableVisibility: $parent.willingToRelocateConfig')
      or ((contains(@class, 'col-md-8') or contains(@class, 'col-md-16')) and ${exclusionConditions})
    ]`);
  for (const container of fieldContainers) {
    if (isElementHidden(container)) continue;
    const inputs = container.querySelectorAll("input, select, textarea");
    if (inputs.length === 0) continue;
    const fieldValue = readContactFieldValue(container);
    if (fieldValue) snapshot[fieldValue.label] = fieldValue.value;
  }
  return snapshot;
}
function readSectionFormValues(section) {
  const values = {};
  const formGroups = section.querySelectorAll("div.form-group");
  for (const formGroup of formGroups) {
    if (formGroup.closest("div.collapse:not(.in)")) continue;
    const labelElement = formGroup.querySelector("label");
    const labelText = labelElement?.textContent?.trim() || "";
    if (!labelText || labelText === "Month" || labelText === "Year (YYYY)") continue;
    if (labelText === "From" || labelText === "To") {
      const monthSelect = formGroup.querySelector("select");
      const yearInput = formGroup.querySelector("input[placeholder='YYYY'], input[maxlength='4']");
      const month = monthSelect?.options[monthSelect.selectedIndex]?.textContent?.trim() || "";
      const year = yearInput?.value?.trim() || "";
      values[labelText] = [month, year].filter(Boolean).join(" ");
      continue;
    }
    const fieldValue = readQuestionFieldValue(formGroup);
    if (fieldValue) values[fieldValue.label] = fieldValue.value;
  }
  return values;
}
async function getEmploymentSnapshot() {
  const section = document.querySelector("#WorkExperienceSection");
  if (!section) return [];
  const list = section.querySelector("ul.listtype");
  if (!list) return [];
  const items = Array.from(list.querySelectorAll("li.row, li[data-automation='panel-list-item']"));
  const entries = [];
  for (const item of items) {
    const editButton = item.querySelector<HTMLButtonElement>("button[data-automation='edit-button']");
    if (!editButton || editButton.disabled) continue;
    editButton.click();
    await new Promise(resolve => setTimeout(resolve, EDIT_OPEN_DELAY_MS));
    const editor = item.querySelector("[data-automation='work-experience-item']");
    if (editor) {
      const values = readSectionFormValues(editor);
      const isEmpty = Object.values(values).every(value => !String(value).trim());
      if (!isEmpty) entries.push(values);
    }
    const cancelButton = item.querySelector<HTMLButtonElement>("button[data-automation='cancel-button']");
    if (cancelButton) {
      cancelButton.click();
      await new Promise(resolve => setTimeout(resolve, EDIT_CANCEL_DELAY_MS));
    }
  }
  return entries;
}
async function getEducationSnapshot() {
  const section = document.querySelector("#EducationSection");
  if (!section) return [];
  const list = section.querySelector("ul.listtype");
  if (!list) return [];
  const items = Array.from(list.querySelectorAll("li.row, li[data-automation='panel-list-item']"));
  const entries = [];
  for (const item of items) {
    const editButton = item.querySelector<HTMLButtonElement>("button[data-automation='edit-button']");
    if (!editButton || editButton.disabled) continue;
    editButton.click();
    await new Promise(resolve => setTimeout(resolve, EDIT_OPEN_DELAY_MS));
    const editor = item.querySelector("[data-automation='work-experience-item'], [data-automation='education-panel']") || item;
    const values = readSectionFormValues(editor);
    const isEmpty = Object.values(values).every(value => !String(value).trim());
    if (!isEmpty) entries.push(values);
    const cancelButton = item.querySelector<HTMLButtonElement>("button[data-automation='cancel-button']");
    if (cancelButton) {
      cancelButton.click();
      await new Promise(resolve => setTimeout(resolve, EDIT_CANCEL_DELAY_MS));
    }
  }
  return entries;
}
async function getSelectedItemsText(sectionId) {
  const section = document.querySelector(`#${sectionId}`);
  if (!section) return "";
  const collectSelectedItems = () => {
    const items = [];
    const itemNodes = section.querySelectorAll<HTMLElement | HTMLLIElement>("ul li span div strong, [data-automation='selected-item'] strong[data-automation='skill-label'], ul.listtype > li[data-automation='selected-item'] strong, ul.listtype > li[data-automation='selected-item']");
    itemNodes.forEach(node => {
      let text = (node.textContent || node.innerText || "").trim();
      if (text = (text = text.replace(/\s*[\r\n]+\s*/g, ", ")).split(",").map(part => part.trim()).filter(part => part.toLowerCase() !== "not specified").join(", ")) items.push(text);
    });
    if (items.length) return [...new Set(items)];
    const fallbackNodes = section.querySelectorAll("ul li strong, ul li span");
    fallbackNodes.forEach(node => {
      let text = (node.textContent || "").trim();
      if (text = (text = text.replace(/\s*[\r\n]+\s*/g, ", ")).split(",").map(part => part.trim()).filter(part => part.toLowerCase() !== "not specified").join(", ")) items.push(text);
    });
    return [...new Set(items)];
  };
  let selectedItems = collectSelectedItems();
  if (selectedItems.length > 0) return selectedItems.join(", ");
  const addButton = section.querySelector<HTMLButtonElement>("button[data-automation='primary-action-button']");
  if (addButton) {
    addButton.click();
    await new Promise(resolve => setTimeout(resolve, 300));
    selectedItems = collectSelectedItems();
    const cancelButton = section.querySelector<HTMLButtonElement>("button[data-automation='cancel-button']");
    if (cancelButton) {
      cancelButton.click();
      await new Promise(resolve => setTimeout(resolve, DIALOG_CLOSE_DELAY_MS));
    }
  }
  return selectedItems.join(", ");
}
async function getCertificationsSnapshot() {
  const section = document.querySelector("#LicensesAndCertificationsSection");
  if (!section) return null;
  const list = section.querySelector("ul");
  if (!list) return null;
  const items = Array.from(list.querySelectorAll("li.row, li[data-automation='panel-list-item'], li"));
  const entries = [];
  for (const item of items) {
    const editTrigger = (item.querySelector("button[data-automation='edit-button']") || item.querySelector("div.presence-section-header-label.clickable-header") || item.querySelector("strong")) as HTMLElement;
    if (!editTrigger || editTrigger instanceof HTMLButtonElement && editTrigger.disabled) continue;
    editTrigger.click();
    await new Promise(resolve => setTimeout(resolve, EDIT_OPEN_DELAY_MS));
    const values = {};
    const formGroups = item.querySelectorAll("div.form-group");
    for (const formGroup of formGroups) {
      if (isContainerHidden(formGroup) || formGroup.querySelector("div.form-group")) continue;
      const fieldValue = readQuestionFieldValue(formGroup);
      if (fieldValue) {
        const key = fieldValue.label.includes("License") ? fieldValue.label : "license" + fieldValue.label;
        values[key] = fieldValue.value;
      }
    }
    const isEmpty = Object.values(values).every(value => !String(value).trim());
    if (!isEmpty) entries.push(values);
    const cancelButton = item.querySelector<HTMLButtonElement>("button[data-automation='cancel-button']");
    if (cancelButton) {
      cancelButton.click();
      await new Promise(resolve => setTimeout(resolve, EDIT_CANCEL_DELAY_MS));
    }
  }
  return entries.length ? entries : null;
}
async function getLinksSnapshot() {
  const section = document.querySelector("#CandidateLinkEdit");
  if (!section) return null;
  const addButton = getFirstOrderedNode("//*[@id='CandidateLinkEdit']//button[@data-automation='primary-action-button' and not(contains(@style, 'display: none'))]") as HTMLButtonElement;
  if (!addButton) return null;
  addButton.click();
  await new Promise(resolve => setTimeout(resolve, 300));
  const fieldContainers = getOrderedNodes("//*[@id='CandidateLinkEdit']//div[contains(@class, 'col-sm-14') or contains(@class, 'col-sm-10')]");
  const links = {};
  for (const container of fieldContainers) {
    const fieldValue = readQuestionFieldValue(container);
    if (fieldValue) {
      const key = fieldValue.label.includes("Link") ? fieldValue.label : "link" + fieldValue.label;
      links[key] = fieldValue.value;
    }
  }
  const cancelButton = getFirstOrderedNode("//*[@id='CandidateLinkEdit']//button[@data-automation='cancel-button']") as HTMLButtonElement;
  if (cancelButton) {
    cancelButton.click();
    await new Promise(resolve => setTimeout(resolve, DIALOG_CLOSE_DELAY_MS));
  }
  const isEmpty = Object.values(links).every(value => !String(value).trim());
  return isEmpty && Object.keys(links).length > 0 ? null : Object.keys(links).length ? links : null;
}
function getGeneralQuestionsSnapshot() {
  const answers = {};
  const formGroups = getOrderedNodes("//*[@id='Questions']//div[contains(@class, 'form-group')]");
  for (const formGroup of formGroups) {
    if (isContainerHidden(formGroup) || formGroup.querySelector("div.form-group")) continue;
    const fieldValue = readQuestionFieldValue(formGroup);
    if (fieldValue) answers[fieldValue.label] = fieldValue.value;
  }
  const visibilityBoundGroups = getOrderedNodes('//*[@id="Questions"]//div[@data-bind and contains(@data-bind, "visible:")]//*[contains(@class, "form-group")]');
  for (const boundGroup of visibilityBoundGroups) {
    if (isContainerHidden(boundGroup)) continue;
    const boundValue = readQuestionFieldValue(boundGroup);
    if (boundValue && answers[boundValue.label] === undefined) answers[boundValue.label] = boundValue.value;
  }
  const referralGroups = getOrderedNodes('//*[@id="Questions"]//div[@role="radiogroup" and @aria-labelledby="EmployeeReferral"]');
  for (const referralGroup of referralGroups) {
    if (isContainerHidden(referralGroup)) continue;
    const referralValue = readQuestionFieldValue(referralGroup);
    if (referralValue && answers[referralValue.label] === undefined) answers[referralValue.label] = referralValue.value;
  }
  return answers;
}
function getApplicationQuestionsSnapshot() {
  const answers = {};
  const formGroups = getOrderedNodes("//*[@id='ApplicationQuestions']//div[contains(@class, 'form-group')]");
  for (const formGroup of formGroups) {
    if (isContainerHidden(formGroup) || formGroup.querySelector("div.form-group")) continue;
    const fieldValue = readQuestionFieldValue(formGroup);
    if (fieldValue) answers[fieldValue.label] = fieldValue.value;
  }
  return answers;
}
function getCountryQuestionsSnapshot() {
  const answers = {};
  const formGroups = getOrderedNodes("//*[@id='CountryQuestions']//div[contains(@class, 'form-group')]");
  for (const formGroup of formGroups) {
    if (isContainerHidden(formGroup)) continue;
    const fieldValue = readQuestionFieldValue(formGroup);
    if (fieldValue) answers[fieldValue.label] = fieldValue.value;
  }
  const raceSelect = document.querySelector<HTMLSelectElement>('select[data-automation="country-questions-race"]');
  if (raceSelect) {
    const raceLabel = document.querySelector(`label[for="${raceSelect.id}"]`)?.textContent?.trim() || "Race";
    const raceValue = raceSelect.options[raceSelect.selectedIndex]?.textContent?.trim() || "";
    answers[raceLabel] = raceValue;
  }
  return answers;
}
export async function getFormSnapshot() {
  const snapshot: Record<string, any> = {};
  Object.assign(snapshot, getContactInformationSnapshot());
  const employment = await getEmploymentSnapshot();
  if (employment.length) snapshot.employment = employment;
  const education = await getEducationSnapshot();
  if (education.length) snapshot.education = education;
  const behaviors = await getSelectedItemsText("CandidateBehaviors");
  if (behaviors) snapshot.Behaviors = behaviors;
  const motivations = await getSelectedItemsText("CandidateMotivations");
  if (motivations) snapshot.Motivations = motivations;
  const certifications = await getCertificationsSnapshot();
  if (certifications) snapshot.licensesAndCertifications = certifications;
  const links = await getLinksSnapshot();
  if (links) snapshot.links = links;
  Object.assign(snapshot, getGeneralQuestionsSnapshot());
  Object.assign(snapshot, getApplicationQuestionsSnapshot());
  Object.assign(snapshot, getCountryQuestionsSnapshot());
  return snapshot;
}
function getRadioLabelText(radio) {
  const labelElement = radio.closest("label");
  if (labelElement) return Array.from(labelElement.childNodes).filter(node => node.nodeType === Node.TEXT_NODE || node.tagName !== "INPUT").map(node => node.textContent?.trim()).filter(Boolean).join(" ").trim();
  if (radio.id) {
    const forLabel = document.querySelector(`label[for="${radio.id}"]`);
    if (forLabel) return forLabel.textContent?.trim() || "";
  }
  const nextSibling = radio.nextElementSibling;
  return nextSibling && nextSibling.textContent?.trim() ? nextSibling.textContent.trim() : radio.value || "";
}

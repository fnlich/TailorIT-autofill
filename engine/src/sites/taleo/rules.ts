import { delay } from "../../fill/crawler/utils/executor";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNode, getOrderedNodes, getExactText } from "../../core/xpath";
import { isEmpty } from "../../utils/index";
import { getTaleoDisabilityIframeRules, getDisabilityOptionText } from "./disability";
import { TALEO_HARDCODE_CONFIG } from "./operations";
import { isTaleoCredentialInput } from "./registration-form";
import { mapChildrenToOptions } from "./section-options";
import { E_SIGNATURE_DATE_LABEL } from "../../constants/sites/taleo";
function cleanLabelText(text) {
  return text.replace(/[\u00a0\u200b-\u200d\ufeff]/g, " ").replace(/[\n\r\u21b5]+/g, " ").replace(/\s+/g, " ").replace(/\s*\.\s*required$/i, "").replace(/\s*required$/i, "").trim();
}
function normalizeWhitespace(text) {
  return text.replace(/[\u00a0\u200b-\u200d\ufeff]/g, " ").replace(/[\n\r\u21b5]+/g, " ").replace(/\s+/g, " ").trim();
}
function isRequiredField(input, labelElement) {
  const field = input;
  const labelText = labelElement?.textContent || "";
  const labelTitle = labelElement?.getAttribute("title") || "";
  const hasRequiredMarker = !!labelElement?.querySelector("img.mandatory-img") || /mandatory/i.test(labelTitle) || /\brequired\b/i.test(labelText);
  return !!field.required || field.getAttribute("aria-required") === "true" || hasRequiredMarker;
}
function getFieldsetLegendLabel(input) {
  const fieldset = getFirstOrderedNode("./ancestor::fieldset[1]", input) as HTMLFieldSetElement;
  return fieldset ? fieldset.querySelector("legend label") || fieldset.querySelector("legend") : null;
}
function isFieldsetRequired(input) {
  const legendLabel = getFieldsetLegendLabel(input);
  return !!legendLabel && isRequiredField(input, legendLabel);
}
function isESignatureLanguageSelect(input, label) {
  const inputId = input.id || "";
  const inputName = input.getAttribute("name") || "";
  return !!(label === "Select a language" && (inputId.includes("eSignatureBlock-selectOneMenu_language") || inputName.includes("eSignatureBlock-selectOneMenu_language")));
}
function getTextAboveFieldLabel(input) {
  const formGroup = input.closest(".oracletaleocwsv2-form-group-full");
  if (!formGroup) return "";
  const textAboveLabel = formGroup.querySelector(".oracletaleocwsv2-text-above-field-label");
  return cleanLabelText(textAboveLabel?.textContent || "");
}
function isDateTimeSpan(element) {
  return element.tagName === "SPAN" && element.classList.contains("input-date-time");
}
function getDateRole(dateSpan) {
  const identifiers = [dateSpan.id, dateSpan.getAttribute("name") || "", dateSpan.getAttribute("data-id") || "", ...Array.from(dateSpan.querySelectorAll("[id], [name]")).flatMap(descendant => [descendant.id || "", descendant.getAttribute("name") || ""])].join(" ");
  return /EndDate/i.test(identifiers) ? "end" : /BeginDate/i.test(identifiers) ? "begin" : /graduationDate/i.test(identifiers) ? "graduation" : /startDate/i.test(identifiers) ? "start" : null;
}
function labelMatchesDateRole(labelText, dateRole) {
  const normalizedLabel = cleanLabelText(labelText).toLowerCase();
  return dateRole === "end" ? /\bend(\s+date)?\b/.test(normalizedLabel) || normalizedLabel.includes("date to") : dateRole === "begin" ? /\b(begin|start)(\s+date)?\b/.test(normalizedLabel) || normalizedLabel.includes("date from") : dateRole === "graduation" ? normalizedLabel.includes("graduation") : /\bstart(\s+date)?\b/.test(normalizedLabel);
}
function getCandidateLabels(container) {
  return Array.from(container.querySelectorAll("label, span.entity-label")).filter(labelElement => labelElement instanceof HTMLElement && !isHiddenByMarkup(labelElement) && !isEmpty(cleanLabelText(labelElement.textContent || "")));
}
function findNearestDateLabel(dateSpan, container, dateRole) {
  const candidateLabels = getCandidateLabels(container);
  if (candidateLabels.length === 0) return null;
  const roleMatchingLabels = dateRole === null ? candidateLabels : candidateLabels.filter(label => labelMatchesDateRole(label.textContent || "", dateRole));
  const labelPool = roleMatchingLabels.length > 0 ? roleMatchingLabels : candidateLabels;
  const precedingLabels = labelPool.filter(label => {
    const position = label.compareDocumentPosition(dateSpan);
    return !!(position & Node.DOCUMENT_POSITION_FOLLOWING);
  });
  if (precedingLabels.length > 0) return precedingLabels[precedingLabels.length - 1];
  const followingLabels = labelPool.filter(label => {
    const position = label.compareDocumentPosition(dateSpan);
    return !!(position & Node.DOCUMENT_POSITION_PRECEDING);
  });
  return followingLabels.length > 0 ? followingLabels[0] : null;
}
function getDateSpanLabel(dateSpan) {
  const dateRole = getDateRole(dateSpan);
  const containers = Array.from(new Set([dateSpan.parentElement, dateSpan.closest("td"), dateSpan.closest("fieldset")].filter(candidate => candidate instanceof HTMLElement)));
  for (const container of containers) {
    const dateLabel = findNearestDateLabel(dateSpan, container, dateRole);
    if (dateLabel) return dateLabel;
  }
  return getFirstOrderedNode('./ancestor::td[1]//*[self::label or (self::span and contains(@class, "entity-label"))][1]', dateSpan) || getFirstOrderedNode('./ancestor::fieldset[1]//*[self::label or (self::span and contains(@class, "entity-label"))][1]', dateSpan);
}
function getDateSpanValue(dateSpan) {
  const displayElement = dateSpan.querySelector(".input-date-time-text") || dateSpan.querySelector('[id$=".display"]') || dateSpan;
  const displayText = cleanLabelText(displayElement.textContent || "");
  return displayText && displayText.toLowerCase() !== "not specified" ? displayText : "";
}
function buildDateSpanRule(dateSpan) {
  if (!isDateTimeSpan(dateSpan)) return null;
  const labelElement = getDateSpanLabel(dateSpan);
  const labelText = cleanLabelText(labelElement?.textContent || "");
  return isEmpty(labelText) ? null : {
    type: FIELD_TYPE.DATE,
    label: labelText,
    required: isRequiredField(dateSpan, labelElement),
    $label: labelElement,
    $input: dateSpan
  };
}
function appendDateSpanRules(rules, section) {
  const dateSpans = Array.from(section.querySelectorAll("span.input-date-time")).filter(element => element instanceof HTMLElement);
  for (const dateSpan of dateSpans) {
    const labelElement = getDateSpanLabel(dateSpan);
    const labelText = cleanLabelText(labelElement?.textContent || "");
    const dateRole = getDateRole(dateSpan);
    if (!dateRole && !/\b(begin|start|end|graduation)(\s+date)?\b/i.test(labelText) && !/\bdate\s+(from|to)\b/i.test(labelText)) continue;
    const dateRule = buildDateSpanRule(dateSpan);
    if (dateRule) if (!rules.some(existingRule => getRuleKey(existingRule) === getRuleKey(dateRule))) rules.push(dateRule);
  }
}
function getDatePlaceholderFormat(input) {
  const placeholder = input.getAttribute("placeholder")?.trim();
  if (placeholder && /[MDY]/i.test(placeholder)) return placeholder;
}
function isDateInput(input) {
  if (!(input instanceof HTMLInputElement)) return false;
  const inputType = (input.getAttribute("type") || "").toLowerCase();
  const placeholder = input.getAttribute("placeholder")?.trim() || "";
  return inputType === "date" || input.classList.contains("oracletaleocwsv2-datepicker-trigger") || /[MDY]\s*\/\s*[MDY]\s*\/\s*[Y]{2,4}/i.test(placeholder);
}
function getRuleKey(rule) {
  const optionsKey = "options" in rule && Array.isArray(rule.options) ? [...rule.options].filter(option => typeof option === "string").map(normalizeWhitespace).join("|") : "";
  return `${rule.type}::${cleanLabelText(rule.label)}::${optionsKey}`;
}
function getCheckboxRuleKey(rule) {
  return `${rule.type}::${cleanLabelText(rule.label)}`;
}
function mergeCheckboxRules(targetRule, sourceRule) {
  const mergedOptions = Array.from(new Set([...(targetRule.options || []), ...(sourceRule.options || [])]));
  const mergedCheckboxes = Array.from(new Set([...(targetRule.$checkboxs || []), ...(sourceRule.$checkboxs || [])]));
  targetRule.options = mergedOptions;
  targetRule.$checkboxs = mergedCheckboxes;
  targetRule.required = targetRule.required || sourceRule.required;
}
function addUniqueRule(rules, rule) {
  if (!rule) return;
  if (rule.type === FIELD_TYPE.CHECKBOX) {
    const existingCheckboxRule = rules.find(candidate => candidate.type === FIELD_TYPE.CHECKBOX && getCheckboxRuleKey(candidate) === getCheckboxRuleKey(rule));
    if (existingCheckboxRule) {
      mergeCheckboxRules(existingCheckboxRule, rule);
      return;
    }
  }
  const ruleKey = getRuleKey(rule);
  const isDuplicate = rules.some(existingRule => getRuleKey(existingRule) === ruleKey);
  if (!isDuplicate) rules.push(rule);
}
function getHardcodeConfig(sectionKey) {
  return TALEO_HARDCODE_CONFIG[sectionKey];
}
function isHiddenByMarkup(element) {
  if (!(element instanceof HTMLElement)) return false;
  const inlineStyle = element.getAttribute("style") || "";
  const inputType = element instanceof HTMLInputElement ? element.type.toLowerCase() : "";
  return inputType === "hidden" || /display\s*:\s*none/i.test(inlineStyle) || element.classList.contains("hide");
}
function isRenderedVisible(element) {
  if (!(element instanceof HTMLElement) || isHiddenByMarkup(element)) return false;
  const rect = element.getBoundingClientRect();
  const computedStyle = window.getComputedStyle(element);
  return rect.width > 0 && rect.height > 0 && computedStyle.display !== "none" && computedStyle.visibility !== "hidden";
}
function isVisibleInTree(element) {
  if (!(element instanceof HTMLElement)) return false;
  let current = element;
  while (current) {
    if (current.hidden || isHiddenByMarkup(current)) return false;
    const computedStyle = window.getComputedStyle(current);
    if (computedStyle.display === "none" || computedStyle.visibility === "hidden" || current.getAttribute("aria-hidden") === "true") return false;
    current = current.parentElement;
  }
  return true;
}
function getRelatedChoiceInputs(input, options: Record<string, any> = {}) {
  const inputType = input.getAttribute("type") || "checkbox";
  const inputName = input.getAttribute("name") || "";
  let relatedInputs = [];
  if (inputName) relatedInputs = Array.from(document.querySelectorAll(`input[type="${inputType}"]`)).filter(element => element instanceof HTMLInputElement).filter(candidate => candidate.getAttribute("name") === inputName && (!!options.allowHidden || isVisibleInTree(candidate)));
  if (relatedInputs.length === 0) {
    const inputId = input.getAttribute("id");
    if (!inputId) return [];
    relatedInputs = Array.from(document.querySelectorAll(`input[id="${inputId}"]`)).filter(element => element instanceof HTMLInputElement).filter(candidate => !!options.allowHidden || isVisibleInTree(candidate));
  }
  return relatedInputs;
}
function isInDynamicContentSection(element, sectionType) {
  const containerClass = sectionType === "education" ? "oracletaleocwsv2-dynamic-content-education" : "oracletaleocwsv2-dynamic-content-work";
  return !!element.closest(`div.${containerClass}`);
}
function isCwsV2SectionBlock(element, sectionType) {
  return element instanceof HTMLElement && (element.getAttribute("data-type") === sectionType || !!isInDynamicContentSection(element, sectionType) && !!element.querySelector("input, textarea, select, a.save-edit-trigger, button.save-edit-trigger"));
}
function getSectionWellXpath(sectionType) {
  return sectionType === "work" ? ".//div[contains(@class, 'well') and .//input[contains(@name, 'WORK_HISTORY_')] and .//a[contains(@class, 'save-edit-trigger') and @aria-label='Save']]" : ".//div[contains(@class, 'well') and (.//input[contains(@name, 'EDUCATION_')] or .//input[contains(@name, 'education_')] or .//select[contains(@name, 'education_')]) and .//a[contains(@class, 'save-edit-trigger') and @aria-label='Save']]";
}
function getDataTypeXpath(sectionType) {
  return `.//div[@data-type='${sectionType}']`;
}
function getSectionBlocks(config, typeIndex, sectionType) {
  const snapshotNodes = getOrderedNodes(config.snapshot[typeIndex], document);
  if (typeIndex !== 2) return snapshotNodes;
  const wellNodes = getOrderedNodes(getSectionWellXpath(sectionType), document);
  const dataTypeNodes = getOrderedNodes(getDataTypeXpath(sectionType), document);
  return Array.from(new Set([...snapshotNodes, ...wellNodes, ...dataTypeNodes]));
}
function getFormSections() {
  const tableLists = Array.from(document.querySelectorAll("table.tablelist")).filter(isRenderedVisible);
  let sections = getOrderedNodes("//div[contains(@id, 'step-') and contains(@class, '-active')]", document).filter(isRenderedVisible);
  if (sections.length === 0) sections = Array.from(document.querySelectorAll("form")).filter(isRenderedVisible);
  return {
    sections: sections = Array.from(new Set([...sections, ...tableLists])),
    usingTableListScope: false
  };
}
export function getCwsV2CoverLetterTextarea(options = {}) {
  const {
    requireVisible = true
  } = (options as any);
  const headings = document.querySelectorAll("h2");
  for (const heading of headings) {
    if (heading.textContent?.trim().toLowerCase() !== "cover letter") continue;
    let sibling = heading.nextElementSibling;
    while (sibling && sibling.tagName !== "H1" && sibling.tagName !== "H2") {
      const textarea = sibling.matches("textarea") ? sibling : sibling.querySelector("textarea");
      if (textarea && (!requireVisible || isVisibleInTree(textarea))) return textarea;
      sibling = sibling.nextElementSibling;
    }
  }
  return null;
}
export function getTaleoTypeIndex() {
  for (const sectionKey of Object.keys(TALEO_HARDCODE_CONFIG)) {
    const config = getHardcodeConfig(sectionKey);
    for (let typeIndex = 0; typeIndex < config.container.length; typeIndex++) {
      const container = getFirstOrderedNode(config.container[typeIndex]);
      if (container) return typeIndex;
    }
  }
  return 0;
}
async function clickAddButton(container, addButtonXpath, clickCount) {
  if (clickCount <= 0) return;
  let addButton = null;
  for (let attempt = 0; attempt < 10; attempt++) {
    const button = getFirstOrderedNode(addButtonXpath, container) as HTMLButtonElement;
    if (button && button.getAttribute("disabled") !== "disabled") {
      addButton = button;
      break;
    }
    await delay(200);
  }
  if (addButton) {
    for (let i = 0; i < clickCount; i++) {
      addButton.click();
      await delay(800);
    }
    await delay(500);
  }
}
async function ensureSectionEntries({
  typeIndex
}) {
  const educationConfig = getHardcodeConfig("education");
  const educationContainer = getFirstOrderedNode(educationConfig.container[typeIndex]);
  if (educationContainer) {
    const educationEntries = getOrderedNodes(educationConfig.snapshot[typeIndex], educationContainer);
    if (educationEntries.length === 0) {
      await clickAddButton(educationContainer, educationConfig.addButton[typeIndex], typeIndex === 2 ? 1 : 0);
      await delay(typeIndex === 2 ? 800 : 200);
    }
  }
  const workConfig = getHardcodeConfig("workExperience");
  const workContainer = getFirstOrderedNode(workConfig.container[typeIndex]);
  if (workContainer) {
    const workEntries = getOrderedNodes(workConfig.snapshot[typeIndex], workContainer);
    if (workEntries.length === 0) {
      await clickAddButton(workContainer, workConfig.addButton[typeIndex], typeIndex === 2 ? 1 : 0);
      await delay(typeIndex === 2 ? 800 : 200);
    }
  }
}
export function handleDuplicateHardcodeItemLabel(rules) {
  const rulesByLabel = {};
  for (const rule of rules) {
    if (!rulesByLabel[rule.label]) {
      rulesByLabel[rule.label] = rule;
      continue;
    }
    const existingRule = rulesByLabel[rule.label];
    if (existingRule.label.toLowerCase().includes("date") || existingRule.$input && existingRule.$input.getAttribute("name")?.includes("date")) {
      let isMonthFirst = true;
      if (existingRule.$input && existingRule.$input.getAttribute("name") && existingRule.$input.getAttribute("name")?.includes("month")) isMonthFirst = true;else if (existingRule.options && existingRule.options.length > 0 && existingRule.options.includes("January")) isMonthFirst = true;
      if (isMonthFirst) {
        existingRule.label = existingRule.label + " Month";
        rule.label = rule.label + " Year";
      } else {
        existingRule.label = existingRule.label + " Year";
        rule.label = rule.label + " Month";
      }
    }
  }
}
export async function extractRules({
  typeIndex,
  initializeSections = true
}) {
  if (initializeSections) await ensureSectionEntries({
    typeIndex
  });
  const {
    sections
  } = getFormSections();
  const rules = [];
  let educationAddButton = null;
  let workAddButton = null;
  const educationConfig = getHardcodeConfig("education");
  const educationContainer = getFirstOrderedNode(educationConfig.container[typeIndex]);
  if (educationContainer) educationAddButton = getFirstOrderedNode(educationConfig.addButton[typeIndex], educationContainer);
  const workConfig = getHardcodeConfig("workExperience");
  const workContainer = getFirstOrderedNode(workConfig.container[typeIndex]);
  if (workContainer) workAddButton = getFirstOrderedNode(workConfig.addButton[typeIndex], workContainer);
  const workAddButtonWidth = workAddButton ? workAddButton.getBoundingClientRect().width : 0;
  const educationAddButtonWidth = educationAddButton ? educationAddButton.getBoundingClientRect().width : 0;
  const isEducationAddVisible = typeIndex === 2 && isVisibleInTree(educationAddButton);
  const isWorkAddVisible = typeIndex === 2 && isVisibleInTree(workAddButton);
  const educationBlocks = getSectionBlocks(educationConfig, typeIndex, "education");
  const educationSections = [...educationBlocks].filter(educationBlock => typeIndex === 2 && isCwsV2SectionBlock(educationBlock, "education") || !!educationBlock.querySelector("table") || educationBlock.getAttribute("data-type") === "education");
  const workBlocks = getSectionBlocks(workConfig, typeIndex, "work");
  const workSections = [...workBlocks].filter(workBlock => typeIndex === 2 && isCwsV2SectionBlock(workBlock, "work") || !!workBlock.querySelector("table") || workBlock.getAttribute("data-type") === "work");
  const repeatableSections = [...educationSections, ...workSections];
  let hasESignatureDate = false;
  for (const section of sections) {
    const sectionInputs = getOrderedNodes(".//input | .//textarea | .//select", section);
    for (const sectionInput of sectionInputs) {
      if (repeatableSections.some(repeatableSection => repeatableSection.contains(sectionInput))) continue;
      const sectionRule = await extractInput(sectionInput, {
        typeIndex
      });
      if (sectionRule) {
        if (sectionRule.label === E_SIGNATURE_DATE_LABEL) {
          if (hasESignatureDate) continue;
          hasESignatureDate = true;
        }
        addUniqueRule(rules, sectionRule);
      }
    }
  }
  if (rules.length === 0 && !educationAddButtonWidth && !workAddButtonWidth) {
    const masterPanels = getOrderedNodes("//span[contains(@id, 'mastercontentpanel') and contains(@class, 'mastercontentpanel')]", document);
    for (const panel of masterPanels) {
      const panelInputs = getOrderedNodes(".//input | .//textarea | .//select", panel);
      for (const panelInput of panelInputs) {
        const panelRule = await extractInput(panelInput, {
          typeIndex
        });
        if (!panelRule?.label.includes("Work Experience")) addUniqueRule(rules, panelRule);
      }
    }
  }
  if (typeIndex === 2) {
    const coverLetterTextarea = getCwsV2CoverLetterTextarea();
    if (coverLetterTextarea && !rules.some(existingRule => "$input" in existingRule && existingRule.$input === coverLetterTextarea)) {
      const coverLetterHeading = Array.from(document.querySelectorAll("h2")).find(heading => heading.textContent?.trim().toLowerCase() === "cover letter");
      addUniqueRule(rules, {
        type: FIELD_TYPE.TEXT,
        label: "Cover Letter",
        required: false,
        $label: coverLetterHeading ?? coverLetterTextarea,
        $input: coverLetterTextarea
      });
    }
  }
  for (const educationSection of educationSections) {
    const educationChildren = [];
    const educationInputs = getOrderedNodes(typeIndex === 1 ? ".//input[not(@type='submit') and not(@type='hidden')] | .//textarea | .//select | .//span[contains(@class, 'input-date-time')]" : ".//input[not(@type='submit') and not(@type='hidden')] | .//textarea | .//select", educationSection);
    const educationExtractOptions = isEducationAddVisible && isInDynamicContentSection(educationSection, "education") ? {
      allowHidden: true,
      allowDisabled: true,
      typeIndex
    } : {
      typeIndex
    };
    for (const educationInput of educationInputs) {
      const educationChild = await extractInput(educationInput, educationExtractOptions);
      if (educationChild) if (!educationChildren.some(existingEducationChild => getRuleKey(existingEducationChild) === getRuleKey(educationChild))) educationChildren.push(educationChild);
    }
    if (typeIndex === 1) appendDateSpanRules(educationChildren, educationSection);
    handleDuplicateHardcodeItemLabel(educationChildren);
    if (educationChildren.length !== 0) rules.push({
      type: FIELD_TYPE.EDUCATION,
      label: "Education",
      required: true,
      options: mapChildrenToOptions(educationChildren),
      children: educationChildren
    });
  }
  for (const workSection of workSections) {
    const workChildren = [];
    const workInputs = getOrderedNodes(typeIndex === 1 ? ".//input[not(@type='submit') and not(@type='hidden')] | .//textarea | .//select | .//span[contains(@class, 'input-date-time')]" : ".//input[not(@type='submit') and not(@type='hidden')] | .//textarea | .//select", workSection);
    const workExtractOptions = isWorkAddVisible && isInDynamicContentSection(workSection, "work") ? {
      allowHidden: true,
      allowDisabled: true,
      typeIndex
    } : {
      typeIndex
    };
    for (const workInput of workInputs) {
      const workChild = await extractInput(workInput, workExtractOptions);
      if (!(!workChild || workChild.label.includes("Work Experience"))) if (!workChildren.some(existingWorkChild => getRuleKey(existingWorkChild) === getRuleKey(workChild))) workChildren.push(workChild);
    }
    if (typeIndex === 1) appendDateSpanRules(workChildren, workSection);
    handleDuplicateHardcodeItemLabel(workChildren);
    if (workChildren.length !== 0) rules.push({
      type: FIELD_TYPE.EMPLOYMENT,
      label: "Employment",
      required: true,
      options: mapChildrenToOptions(workChildren),
      children: workChildren
    });
  }
  rules.push(...getTaleoDisabilityIframeRules());
  const searchRoots = [document];
  for (const searchRoot of searchRoots) {
    const questionnaireSteps = getOrderedNodes(".//div[contains(@test-id, 'application-step-questionnaire')]", searchRoot);
    for (const questionnaireStep of questionnaireSteps) {
      const questionInputs = getOrderedNodes(".//input | .//textarea | .//select", questionnaireStep);
      for (const questionInput of questionInputs) {
        const questionRule = await extractInput(questionInput);
        addUniqueRule(rules, questionRule);
      }
    }
  }
  const nextStepButton = getFirstOrderedNode(".//button[@test-id='application-next-step']");
  const saveAndContinueInput = getFirstOrderedNode(".//input[@value='Save and Continue']");
  const submitInput = getFirstOrderedNode(".//input[@value='Submit']");
  const nextButtonText = nextStepButton ? nextStepButton.textContent?.trim() : saveAndContinueInput ? "Save and Continue" : submitInput ? "Submit" : "";
  return [rules.filter(candidateRule => !candidateRule?.label.includes("Work Experience")).reduce((uniqueRules, nextRule) => {
    addUniqueRule(uniqueRules, nextRule);
    return uniqueRules;
  }, []), nextButtonText];
}
export async function extractInput(input, extractOptions: Record<string, any> = {}) {
  if (isTaleoCredentialInput(input) || input.tagName === "INPUT" && ["button", "submit", "reset", "image"].includes(input.type) || !extractOptions.allowHidden && !isVisibleInTree(input)) return null;
  if (extractOptions.typeIndex === 1 && isDateTimeSpan(input)) return buildDateSpanRule(input);
  let formGroupLabel: any = getFirstOrderedNode('./ancestor::div[contains(@class,"form-group")]//label', input);
  const forLabel = document.querySelector<HTMLLabelElement>(`[for="${input.id}"]`);
  const cellLabel = getFirstOrderedNode("./ancestor::td[1]//label", input) as HTMLLabelElement;
  if (input.tagName === "SELECT" && input.getAttribute("name")?.toLowerCase().includes("disability")) {
    (formGroupLabel = document.createElement("label")).textContent = "Disability";
    formGroupLabel.setAttribute("for", input.id);
  }
  if (input.getAttribute("type") === "hidden" || getFirstOrderedNode('./ancestor::div[contains(@class, "tds-form-item")]/ancestor::div[contains(@class, "HiddenFields")]', input) || input.getAttribute("readonly") === "readonly" || !extractOptions.allowDisabled && input.hasAttribute("disabled")) return null;
  if (input.id === "agreeCheckbox" && input.getAttribute("type") === "checkbox") {
    const agreementHeading = getFirstOrderedNode("./ancestor::div[contains(@class, 'submit-information')]//h3", input);
    const agreementLabel = agreementHeading?.textContent?.trim() || "";
    return {
      type: FIELD_TYPE.CHECKBOX,
      label: agreementLabel,
      required: true,
      $label: agreementHeading,
      options: ["I Agree to the Candidate Acknowledgement"],
      $checkboxs: [input]
    };
  }
  if (!formGroupLabel && !forLabel && !cellLabel) return null;
  let labelText = formGroupLabel?.textContent?.trim() || forLabel?.innerText?.trim() || cellLabel?.innerText?.trim() || "";
  labelText = cleanLabelText(labelText);
  const textAboveLabel = getTextAboveFieldLabel(input);
  if (textAboveLabel && ["select one", "please select", "yes/no"].includes(labelText.trim().toLowerCase())) labelText = textAboveLabel;
  const labelElement = (formGroupLabel || forLabel || cellLabel) as HTMLElement;
  if (isESignatureLanguageSelect(input, labelText)) return null;
  if (labelElement.getAttribute("for")?.includes("BeginDate")) labelText = "BeginDate " + labelText;else if (labelElement.getAttribute("for")?.includes("EndDate")) labelText = "EndDate " + labelText;else if (labelElement.getAttribute("for")?.includes("graduationDate") && !labelText.includes("Projected")) labelText = "Graduation Date " + labelText;else if (labelElement.getAttribute("for")?.includes("startDate")) labelText = "StartDate " + labelText;
  const isRequired = isRequiredField(input, labelElement) || isFieldsetRequired(input);
  if (isEmpty(labelText)) return null;
  let options = [];
  if (input.tagName === "INPUT" || input.tagName === "TEXTAREA") {
    if (input.getAttribute("type") === "file") return null;
    const fieldType = ["checkbox", "radio"].includes(input.getAttribute("type") || "") ? FIELD_TYPE.CHECKBOX : isDateInput(input) ? FIELD_TYPE.DATE : FIELD_TYPE.TEXT;
    if (fieldType === FIELD_TYPE.CHECKBOX) {
      const fieldset = getFirstOrderedNode("./ancestor::fieldset[1]", input) as HTMLFieldSetElement;
      if (fieldset) {
        const fieldsetInputs = Array.from(fieldset.querySelectorAll(`input[type="${input.getAttribute("type") || "checkbox"}"]`));
        if (fieldsetInputs[0] !== input) return null;
        const legend = fieldset.querySelector("legend");
        const legendText = cleanLabelText(getExactText(legend?.textContent || ""));
        const checkboxes = fieldsetInputs;
        const checkboxOptions = checkboxes.reduce((optionTexts, checkbox) => {
          const optionLabel = document.querySelector(`[for="${checkbox.id}"]`);
          const optionText = normalizeWhitespace(optionLabel?.textContent || "");
          if (!isEmpty(optionText)) optionTexts.push(optionText);
          return optionTexts;
        }, []);
        return {
          type: FIELD_TYPE.CHECKBOX,
          label: legendText,
          required: !!isRequired,
          $label: legend,
          options: checkboxOptions,
          $checkboxs: checkboxes
        };
      }
      const relatedInputs = getRelatedChoiceInputs(input, extractOptions);
      return relatedInputs[0] !== input || (options = relatedInputs.reduce((relatedTexts, relatedInput) => {
        const relatedLabel = document.querySelector(`[for="${relatedInput.id}"]`);
        const relatedText = normalizeWhitespace(relatedLabel?.textContent || "");
        if (!isEmpty(relatedText)) relatedTexts.push(relatedText);
        return relatedTexts;
      }, [])).length === 0 ? null : {
        type: FIELD_TYPE.CHECKBOX,
        label: labelText,
        required: !!isRequired,
        $label: labelElement,
        options,
        $checkboxs: relatedInputs
      };
    }
    if (input.role === "combobox") {
      const mouseDownEvent = document.createEvent("MouseEvents");
      mouseDownEvent.initEvent("mousedown", true, true);
      input.dispatchEvent(mouseDownEvent);
      await delay(100);
      const listId = input.id + "_list";
      const listElement = document.querySelector(`#${listId}`);
      const listItems = Array.from(listElement?.children || []);
      options = listItems.reduce((itemTexts, listItem) => {
        const itemText = listItem.textContent?.trim();
        if (!isEmpty(itemText)) itemTexts.push(itemText);
        return itemTexts;
      }, []);
      input.blur();
      await delay(200);
      return {
        type: options.length > 0 && labelText !== "State/Province" ? FIELD_TYPE.DROPDOWN : FIELD_TYPE.TEXT,
        label: labelText,
        required: !!isRequired,
        $input: input,
        $label: labelElement,
        options
      };
    }
    const baseRule = {
      label: labelText,
      required: !!isRequired,
      $label: labelElement,
      $input: input
    };
    if (fieldType === FIELD_TYPE.DATE) {
      const dateRule = {
        ...baseRule,
        type: FIELD_TYPE.DATE,
        ...(getDatePlaceholderFormat(input) ? {
          description: getDatePlaceholderFormat(input)
        } : {})
      };
      return dateRule;
    }
    const textRule = {
      ...baseRule,
      type: FIELD_TYPE.TEXT
    };
    return textRule;
  }
  if (input.tagName === "SELECT") {
    const optionNodes = getOrderedNodes("./option", input);
    options = optionNodes.reduce((selectOptions, optionNode) => {
      const optionNodeText = optionNode.textContent?.trim();
      if (!isEmpty(optionNodeText) && optionNode.getAttribute("value")) selectOptions.push(optionNodeText);
      return selectOptions;
    }, []);
    const selectRule = {
      type: FIELD_TYPE.SELECT,
      label: labelText,
      required: !!isRequired,
      $input: input,
      $label: labelElement,
      options
    };
    return selectRule;
  }
  return null;
}
function getCheckboxOptionText(checkbox) {
  const input = checkbox;
  if (input.ownerDocument && input.ownerDocument !== document) return getDisabilityOptionText(input);
  if (!input.id) return "";
  const label = document.querySelector<HTMLLabelElement>(`[for="${input.id}"]`);
  return label?.innerText?.trim() || "";
}
function isCredentialRule(rule) {
  return "$input" in rule && !!(rule.$input && !Array.isArray(rule.$input) && isTaleoCredentialInput(rule.$input));
}
function getRuleValue(rule) {
  if (rule.type === FIELD_TYPE.SECTION || rule.type === FIELD_TYPE.EDUCATION || rule.type === FIELD_TYPE.EMPLOYMENT) {
    const sectionValues = {};
    for (const child of rule.children) if (!isCredentialRule(child)) sectionValues[child.label] = getRuleValue(child);
    return sectionValues;
  }
  if (rule.type === FIELD_TYPE.CHECKBOX) return rule.$checkboxs.filter(checkbox => checkbox.checked).map(getCheckboxOptionText).filter(Boolean);
  if (rule.type === FIELD_TYPE.DATE) {
    const dateInput = rule.$input;
    return isDateTimeSpan(dateInput) ? getDateSpanValue(dateInput) : "value" in dateInput ? dateInput.value ?? dateInput.textContent?.trim() ?? "" : dateInput.textContent?.trim() ?? "";
  }
  if (rule.type === FIELD_TYPE.SELECT) {
    const select = rule.$input;
    return select.selectedOptions?.[0]?.textContent?.trim() || select.value || "";
  }
  if (rule.type === FIELD_TYPE.DROPDOWN) {
    const dropdownInput = rule.$input;
    return dropdownInput.value || dropdownInput.getAttribute("value") || dropdownInput.textContent?.trim() || "";
  }
  if ("$input" in rule && rule.$input) {
    const input = rule.$input;
    return input.value ?? input.textContent?.trim() ?? "";
  }
  return "";
}
export async function getFormSnapshot(rules) {
  const snapshot = {};
  const educationValues = [];
  const employmentValues = [];
  for (const rule of rules) if (!isCredentialRule(rule)) {
    if (rule.type === FIELD_TYPE.EDUCATION) {
      educationValues.push(getRuleValue(rule));
      continue;
    }
    if (rule.type === FIELD_TYPE.EMPLOYMENT) {
      employmentValues.push(getRuleValue(rule));
      continue;
    }
    snapshot[rule.label] = getRuleValue(rule);
  }
  return {
    ...snapshot,
    education: educationValues,
    employment: employmentValues
  };
}

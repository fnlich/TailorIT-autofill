import { isEmpty } from "lodash-es";
import { sendToBackground } from "../../platform/messaging";
import { getCurrentCancelSignal, CancelledError } from "../../fill/methods/cancellation";
import { STATE_MAP } from "../../constants/general";
import { waitForCondition } from "../../fill/methods/observer";
import { isOracleRecruitmentSourceDetailContext, isOraclePhoneCountryCodeField, isOracleLinkRule } from "./answer";
import { addEducation, cancelEducation, addExperience, cancelExperience } from "./operations";
import { isOracleMultiSelectInput, getOracleMultiSelectValues } from "./multi-select";
import { readOraclePillSelection } from "./field-progress";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getOrderedNodes, getFirstOrderedNode } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { getOracleActiveTimelineEditor } from "./timeline-form";
import { qualifyOracleResponseRule } from "./question-label";
import { getOracleEmploymentDraft } from "./employment-resume";
import { PHONE_COUNTRY_CODE_LABEL } from "../../constants/core";
import { PILLS_LIST_XPATH, FIELD_XPATH, SKILLS_RULE_FLAG, ADDITIONAL_SKILLS_ONLY_FLAG, LANGUAGES_RULE_FLAG, TIMELINE_RULES_TIMEOUT_MS, TIMELINE_RULES_POLL_INTERVAL_MS, DEGREE_FALLBACK_OPTIONS, APPLY_FLOW_BLOCK_XPATH, BLOCK_TITLE_XPATH, INPUT_ROW_LABEL_XPATH, SCHOOL_FIELD_LABELS, DEGREE_FIELD_LABELS, DEBUG_KEY, NAME_KEY_MAP, FORM_SELECTOR, OPTION_SELECTORS } from "../../constants/sites/oraclecloud";
import { PHONE_NUMBER_DESCRIPTION } from "../../constants/sites/shared";
function normalizeText(value) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}
function isComboboxDebugEnabled() {
  if (typeof window === "undefined") return false;
  try {
    return new URLSearchParams(window.location?.search ?? "").get(DEBUG_KEY) === "1" || window.localStorage?.getItem(DEBUG_KEY) === "1";
  } catch {
    return false;
  }
}
function isPillsContainer(element) {
  return element.className.includes("cx-select-pills-container");
}
function isQuickApplyHiddenCheckbox(input) {
  if (input.tagName !== "INPUT" || input.getAttribute("type") !== "checkbox" || !input.className.split(/\s+/).includes("input-row__hidden-control") || !input.id) return false;
  const quickApplyBlock = input.closest("quick-apply-flow-block");
  const inputRow = input.closest(".input-row");
  const applyFlowBlock = quickApplyBlock?.querySelector(":scope > .apply-flow-block");
  return !!(inputRow && applyFlowBlock && inputRow.closest("quick-apply-flow-block") === quickApplyBlock && applyFlowBlock.contains(inputRow) && applyFlowBlock.contains(input) && isElementVisible(applyFlowBlock)) && Array.from(inputRow.querySelectorAll("label.apply-flow-input-checkbox")).some(checkboxLabel => checkboxLabel.getAttribute("for") === input.id && checkboxLabel.closest(".input-row") === inputRow && checkboxLabel.closest("quick-apply-flow-block") === quickApplyBlock && applyFlowBlock.contains(checkboxLabel) && isElementVisible(checkboxLabel));
}
function isRuleInputVisible(input) {
  if (input.closest?.(".input-row--invisible")) return false;
  const isVisible = input.checkVisibility({
    checkVisibilityCSS: true
  });
  return !!(isVisible || isQuickApplyHiddenCheckbox(input)) || !!isPillsContainer(input) && (isComboboxDebugEnabled() && console.debug("[OracleCloud][Rules] pills-visibility-bypass", {
    tagName: input.tagName,
    role: input.getAttribute("role")
  }), true);
}
function logStaticComboboxOptions(input, label, options, wasProbed, skipReason) {
  if (isComboboxDebugEnabled()) console.debug("[OracleCloud][Rules] static-combobox-options", {
    label,
    id: input.id,
    name: input.getAttribute("name"),
    probed: wasProbed,
    skipReason,
    optionCount: options.length,
    included: options.length > 0
  });
}
function logDegreeOptions(input, source, options) {
  if (isComboboxDebugEnabled()) console.debug("[OracleCloud][Rules] degree-options", {
    id: input.id,
    name: input.getAttribute("name"),
    source,
    optionCount: options.length
  });
}
function getStaticOptionsSkipReason(input) {
  if (input.getAttribute("aria-expanded") === "true" || typeof document === "undefined" || typeof document.getElementById !== "function") return "expanded-or-unavailable";
  const className = input.className || "";
  if (className.includes("cx-select-input--auto-suggest") || className.includes("oj-searchselect-input")) return "remote-search-class";
  const bindingContainer = input.closest?.("[data-bind]");
  const dataBind = bindingContainer?.getAttribute("data-bind") || "";
  if (/\b(?:searchCriteria|isAutoSuggest|getOptions)\b/.test(dataBind)) return "remote-search-binding";
  const toggleButton = document.getElementById(`${input.id}-toggle-button`);
  return toggleButton ? toggleButton.getAttribute("aria-expanded") === "true" ? "expanded-toggle" : input.getAttribute("aria-invalid") !== "true" || isOracleRecruitmentSourceDetailContext(input) ? null : "invalid-search" : "missing-toggle";
}
function isRaceQuestionLabel(label) {
  const normalizedLabel = normalizeText(label).replace(/[.\u3002]+$/g, "").toLowerCase(); // \u3002 = ideographic full stop
  return normalizedLabel === "select the races you identify with";
}
function isEthnicityLabel(label) {
  return normalizeText(label).toLowerCase() === "ethnicity";
}
export function isOracleEmploymentSectionHeader(header) {
  const normalizedHeader = normalizeText(header).toLowerCase();
  return !(!normalizedHeader || /\bcriminal\s+history\b/.test(normalizedHeader)) && (/\bcurrent\s+employment\b/.test(normalizedHeader) || /^(?:experience|employment)(?:\s+\(optional\))?$/.test(normalizedHeader) || /\bwork\s+and\s+education\s+history\b/.test(normalizedHeader) || /\b(?:professional|work|employment)\s+(?:experience|history)\b/.test(normalizedHeader));
}
function isOracleEducationSectionHeader(header) {
  const normalizedHeader = normalizeText(header).toLowerCase();
  return /education/i.test(normalizedHeader) || /^college\s*\/\s*university$/.test(normalizedHeader);
}
function isOracleLanguagesSectionHeader(header) {
  const normalizedHeader = normalizeText(header).toLowerCase();
  return /\blanguages?\b/.test(normalizedHeader);
}
function isOracleSkillsSectionHeader(header) {
  const normalizedHeader = normalizeText(header).toLowerCase();
  return /\bskills?\b/.test(normalizedHeader) && !isOracleLanguagesSectionHeader(normalizedHeader);
}
function getChoiceLabels(container) {
  return getOrderedNodes(".//label[contains(@class, 'apply-flow-input-checkbox') or contains(@class, 'apply-flow-input-radio')]", container);
}
function getChoiceInputs(container, labels) {
  const inputs = getOrderedNodes(".//input[@type='checkbox' or @type='radio']", container);
  if (inputs.length === labels.length) return inputs;
  const labelInputs = labels.map(label => {
    const forId = label.getAttribute("for");
    if (forId && typeof document !== "undefined") {
      const linkedInput = document.getElementById(forId);
      if (linkedInput) return linkedInput;
    }
    return getFirstOrderedNode(".//input[@type='checkbox' or @type='radio']", label);
  }).filter(labelInput => !!labelInput);
  return labelInputs.length > 0 ? labelInputs : inputs;
}
function getLabelTexts(labels) {
  return labels.map(label => normalizeText(label.textContent)).filter(Boolean);
}
export function isOracleSkillsRule(rule) {
  return !!rule?.[SKILLS_RULE_FLAG];
}
export function isOracleAdditionalSkillsOnlyRule(rule) {
  return !!rule?.[ADDITIONAL_SKILLS_ONLY_FLAG];
}
export function isOracleLanguagesRule(rule) {
  return !!rule?.[LANGUAGES_RULE_FLAG];
}
function findAddProfileItemButton(section, itemName) {
  return getFirstOrderedNode(`.//button[contains(@class, 'apply-flow-profile-item-tile__new-tile') and contains(translate(normalize-space(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), 'add ${itemName}')]`, section);
}
function getRecommendedSkillOptions(section) {
  const recommendationButtons = getOrderedNodes(".//button[contains(concat(' ', normalize-space(@class), ' '), ' skill__recommendation-button ') or contains(concat(' ', normalize-space(@class), ' '), ' skill-desired__button ')]", section);
  const skillOptions = [];
  for (const button of recommendationButtons) {
    const skillName = normalizeText(button.textContent);
    if (skillName && !skillOptions.includes(skillName)) skillOptions.push(skillName);
  }
  return skillOptions;
}
async function buildSkillsRule(section, titleNode) {
  const addSkillButton = findAddProfileItemButton(section, "skill");
  const description = Array.from(section.querySelectorAll?.(".apply-flow-block__header p") || []).filter(paragraph => paragraph.closest("apply-flow-block") === section && isElementVisible(paragraph)).map(headerParagraph => normalizeText(headerParagraph.textContent)).filter(Boolean).join(" ");
  const isAdditionalSkillsOnly = /\bskills\b.{0,120}\b(?:don't|don\u2019t|do not) appear on (?:the|your) (?:cv|resume)\b/i.test(description);
  let skillOptions = getRecommendedSkillOptions(section);
  try {
    const response = await sendToBackground({
      name: "readOracleSkillOptions"
    });
    if (response?.options?.length) skillOptions = response.options;
  } catch {}
  return {
    type: FIELD_TYPE.LISTBOX,
    label: "Skills",
    required: isSectionRequired(section),
    ...(description ? {
      description
    } : {}),
    ...(isAdditionalSkillsOnly ? {
      [ADDITIONAL_SKILLS_ONLY_FLAG]: true
    } : {}),
    $label: titleNode || section,
    $input: section,
    $skillSection: section,
    $skillAddButton: addSkillButton,
    options: skillOptions,
    [SKILLS_RULE_FLAG]: true
  };
}
function buildLanguagesRule(section, titleNode) {
  const addLanguageButton = findAddProfileItemButton(section, "language");
  return {
    type: FIELD_TYPE.LISTBOX,
    label: "Languages",
    required: false,
    $label: titleNode || section,
    $input: section,
    $languageSection: section,
    $languageAddButton: addLanguageButton,
    options: [],
    [LANGUAGES_RULE_FLAG]: true
  };
}
export function createOracleRuleReadContext() {
  return {
    document,
    phoneCountryCodeOptions: new WeakMap(),
    staticMultiSelectOptions: new WeakMap()
  };
}
export async function getRules(readContext?) {
  const blockNodes = getOrderedNodes("//apply-flow-block | //quick-apply-flow-block | .//section[contains(@class, 'email-verification')] | .//section[contains(@class, 'quick-apply-flow__content')][.//quick-email-verification-form]", document);
  const visibleBlocks = Array.from(blockNodes).filter(isElementVisible);
  const rules = [];
  for (const block of visibleBlocks) {
    const isQuickApplyBlock = block.tagName?.toLowerCase() === "quick-apply-flow-block" || block.matches?.("quick-apply-flow-block");
    if (block.matches?.("section[class*='email-verification'], section.quick-apply-flow__content")) {
      const emailInputs = getOrderedNodes(FIELD_XPATH, block);
      const emailRules = [];
      for (const emailInput of emailInputs) {
        const emailRule = await extractInputRule(emailInput, readContext);
        if (emailRule) emailRules.push(emailRule);
      }
      console.info("[OracleCloud][Rules] email-section", {
        inputCount: emailInputs.length,
        ruleCount: emailRules.length,
        types: emailRules.map(emailFieldRule => emailFieldRule.type)
      });
      rules.push(...emailRules);
      continue;
    }
    const titleNode = getFirstOrderedNode(".//*[contains(@class, 'apply-flow-block__header')]/apply-flow-block-title/h3 | .//*[contains(@class, 'apply-flow-block__header')]/apply-flow-block-title/h2 | .//quick-apply-flow-block-title//h2 | .//quick-apply-flow-block-title//h3", block);
    const agreementsRow = getFirstOrderedNode(".//*[contains(@class, 'apply-flow-agreements__row')]", block) || isQuickApplyBlock && getFirstOrderedNode(`.//*[contains(concat(' ', normalize-space(@class), ' '), ' input-row ')]
        [.//input[@type='checkbox'] and .//label[
          contains(@class, 'apply-flow-input-checkbox') or contains(@class, 'input-row__label')
        ]]`, block);
    const title = titleNode?.textContent?.trim();
    if (isEmpty(title) && !agreementsRow) continue;
    if (isQuickApplyBlock && (isOracleEducationSectionHeader(title) || isOracleEmploymentSectionHeader(title))) {
      const isEducation = isOracleEducationSectionHeader(title);
      const recordRule = await getRecordSectionRule(block, isEducation ? FIELD_TYPE.EDUCATION : FIELD_TYPE.EMPLOYMENT, isEducation ? "Education" : "Experience");
      rules.push({
        ...recordRule,
        $quickRecordRoot: block
      });
      continue;
    }
    const timelineContainer = getFirstOrderedNode(".//div[contains(@class, 'apply-flow-block--work-and-education-timeline')]", block);
    if (timelineContainer) {
      const timelineWorkRule = await addAndGetWorkRules(true, block);
      if (timelineWorkRule) rules.push(timelineWorkRule);
      const timelineEducationRule = await addAndGetEduRules(true, block);
      if (timelineEducationRule) rules.push(timelineEducationRule);
      continue;
    }
    if (isOracleEducationSectionHeader(title) && !isEducationQuestionBlock(block)) {
      const educationRule = await addAndGetEduRules(true, block);
      if (educationRule) rules.push(educationRule);
      continue;
    }
    if (isOracleEmploymentSectionHeader(title)) {
      const workRule = await addAndGetWorkRules(true, block);
      if (workRule) rules.push(workRule);
      continue;
    }
    if (isOracleLanguagesSectionHeader(title)) {
      rules.push(buildLanguagesRule(block, titleNode));
      continue;
    }
    if (isOracleSkillsSectionHeader(title)) {
      rules.push(await buildSkillsRule(block, titleNode));
      continue;
    } else {
      const blockInputs = getOrderedNodes(FIELD_XPATH, block);
      for (const blockInput of blockInputs) {
        const blockRule = await extractInputRule(blockInput, readContext);
        if (blockRule) rules.push(qualifyOracleResponseRule(blockRule, block));
      }
    }
  }
  const uniqueRules = rules.filter((candidateRule, candidateIndex, allRules) => candidateRule.label && (candidateRule.$quickRecordRoot || candidateIndex === allRules.findIndex(otherRule => otherRule.label === candidateRule.label)));
  const hasPhoneCountryCode = uniqueRules.some(dedupedRule => dedupedRule.label === PHONE_COUNTRY_CODE_LABEL);
  return uniqueRules.map(outputRule => hasPhoneCountryCode && outputRule.type === FIELD_TYPE.TEXT && normalizeText(outputRule.label).replace(/\*/g, "").toLowerCase() === "phone number" ? {
    ...outputRule,
    description: PHONE_NUMBER_DESCRIPTION
  } : outputRule);
}
function readInputRule(input) {
  let fieldType;
  const inputRow = getFirstOrderedNode('./ancestor-or-self::*[(self::div or self::label) and contains(@class, "input-row")]', input);
  const labelSpan = inputRow ? getFirstOrderedNode(`.//label[contains(@class, "input-row__label")]//span[contains(@class, "input-row__linebreak")] |
       .//label[contains(@class, "input-row__label")]//span[contains(@class, "input-row__label-text")] |
       .//label[contains(@class, "apply-flow-input-checkbox")]//span[contains(@class, "apply-flow-input-checkbox__label")] |
       self::label[contains(@class, "input-row")]//span[contains(@class, "apply-flow-input-checkbox__label")]`, inputRow) : null;
  const selectContainer = getFirstOrderedNode('./ancestor::div[contains(@class, "cx-select-container")]', input);
  const selectFieldLabel = selectContainer ? getFirstOrderedNode('.//span[contains(@class, "input-field__label")]', selectContainer) : null;
  const isRequired = !!(inputRow && getFirstOrderedNode(`./form-element-label/label/span[contains(@class, "input-row__label--required-star")] |
       .//span[contains(@class, "cx-select__label--required")]`, inputRow)) || input.hasAttribute?.("required") || input.getAttribute("aria-required") === "true";
  if (!isRuleInputVisible(input)) return null;
  const isPhoneCountryCode = isOraclePhoneCountryCodeField(input.id || input.getAttribute("id") || input.getAttribute("name")) || normalizeText(selectFieldLabel?.textContent).toLowerCase() === "country code";
  if (isPhoneCountryCode) return {
    type: FIELD_TYPE.SELECT,
    label: PHONE_COUNTRY_CODE_LABEL,
    required: !!isRequired,
    $input: input,
    $label: selectFieldLabel || labelSpan || input,
    options: []
  };
  if (!labelSpan) return null;
  let labelText = labelSpan?.textContent?.replace(/[\n\r*]/g, "").trim();
  if (selectFieldLabel && selectFieldLabel?.textContent?.trim() === "Country code") return null;
  if (isPillsContainer(input)) fieldType = FIELD_TYPE.LISTBOX;
  if (input.tagName === "TEXTAREA") fieldType = FIELD_TYPE.TEXT;
  if (input.tagName === "INPUT") {
    if (input.getAttribute("type") === "file") return null;
    fieldType = ["checkbox", "radio"].includes(input.getAttribute("type")) ? FIELD_TYPE.CHECKBOX : FIELD_TYPE.TEXT;
  }
  if (input.getAttribute("role") === "combobox" || input.className.includes("cx-select-input") || input.className.includes("oj-searchselect-input")) fieldType = FIELD_TYPE.SELECT;
  if (input.className.includes("input-row--radiogroup")) fieldType = FIELD_TYPE.RADIOGROUP;
  if (input.className.includes("datepicker-row")) fieldType = FIELD_TYPE.DATE;
  const siblingCheckboxLabel = getFirstOrderedNode(`./following-sibling::label[contains(@class, "apply-flow-input-checkbox")] |
      ./following-sibling::span[contains(@class, "apply-flow-input-checkbox")]`, input);
  if (siblingCheckboxLabel?.textContent?.trim()) {
    const siblingLabelText = siblingCheckboxLabel.textContent.trim();
    if (!isEthnicityLabel(labelText || "")) labelText = siblingLabelText;
  }
  if (isEmpty(labelText)) return null;
  if (fieldType == FIELD_TYPE.DATE) return {
    type: FIELD_TYPE.DATE,
    label: labelText,
    required: !!isRequired || isOracleLinkRule({
      label: labelText
    }),
    $input: input,
    $label: labelSpan,
    description: "Month / Day / Year"
  };
  if (fieldType == FIELD_TYPE.RADIOGROUP) {
    const choiceLabels = getChoiceLabels(input);
    const choiceInputs = getChoiceInputs(input, choiceLabels);
    const choiceOptions = getLabelTexts(choiceLabels);
    const isCheckboxGroup = choiceInputs.length > 0 && choiceInputs.length === choiceLabels.length && choiceInputs.every(choiceInput => choiceInput.type === "checkbox" && choiceInput.closest?.(".input-row") === input);
    return isRaceQuestionLabel(labelText) || isCheckboxGroup ? {
      type: FIELD_TYPE.CHECKBOX,
      label: labelText,
      required: !!isRequired || isOracleLinkRule({
        label: labelText
      }),
      $input: input,
      $label: labelSpan,
      $checkboxs: choiceInputs,
      options: choiceOptions
    } : {
      type: FIELD_TYPE.RADIOGROUP,
      label: labelText,
      required: !!isRequired || isOracleLinkRule({
        label: labelText
      }),
      $input: input,
      $label: labelSpan,
      options: choiceOptions
    };
  }
  if (fieldType == FIELD_TYPE.CHECKBOX) {
    const checkboxText = siblingCheckboxLabel?.textContent?.replace(/[\n\r*]/g, "").trim() || labelText;
    const isMarketingConsent = !isRequired && /^(?:I agree to receive (?:updates about new job opportunities|marketing communications|job campaign communications|recruiting and job opportunity related marketing communications|e-mail updates on any new job offers published by the Eni Group)\.?|I agree to be included in DNV's Talent Pool to be considered for and be contacted about future career opportunities and to receive \(as defined by you in your system preferences\) automated Job Alerts \(in accordance with the Data Retention & Talent Pool section of our Privacy Statement\)\.)$/i.test(labelText.replace(/\s+/g, " ").trim());
    return {
      type: FIELD_TYPE.CHECKBOX,
      label: labelText,
      required: !!isRequired || isOracleLinkRule({
        label: labelText
      }),
      $checkboxs: [input],
      $input: input,
      $label: labelSpan,
      options: isMarketingConsent ? ["Yes", "No"] : checkboxText ? [checkboxText] : []
    };
  }
  if (fieldType === FIELD_TYPE.TEXT) return {
    type: FIELD_TYPE.TEXT,
    label: labelText,
    required: !!isRequired || isOracleLinkRule({
      label: labelText
    }),
    $input: input,
    $label: labelSpan
  };
  if (fieldType == FIELD_TYPE.SELECT) return {
    type: FIELD_TYPE.SELECT,
    label: labelText,
    required: !!isRequired || isOracleLinkRule({
      label: labelText
    }),
    $input: input,
    $label: labelSpan
  };
  if (input.tagName === "SELECT") {
    let optionNodes = getOrderedNodes('./following-sibling::div[contains(@class, "dropdown-container")]//ul[@role="listbox"]/li', input);
    if (optionNodes.length === 0) optionNodes = getOrderedNodes("./option", input);
    let selectOptions = optionNodes.reduce((optionTexts, optionNode) => {
      const optionText = optionNode.textContent?.trim();
      if (!(isEmpty(optionText) || optionText === "— Make a Selection —" || optionText === "No Results")) optionTexts.push(optionText);
      return optionTexts;
    }, []);
    if (labelText === "State/Province" && selectOptions.length === 0) selectOptions = Object.values(STATE_MAP);
    return {
      type: FIELD_TYPE.SELECT,
      label: labelText,
      required: !!isRequired || isOracleLinkRule({
        label: labelText
      }),
      $label: labelSpan,
      $input: input,
      options: selectOptions
    };
  }
  if (fieldType === FIELD_TYPE.LISTBOX) {
    const pillNameNodes = input.querySelectorAll(".cx-select-pill-name");
    const pillOptions = [];
    pillNameNodes.forEach((pillName, _index) => {
      pillOptions.push(pillName.textContent?.trim());
    }, []);
    return {
      type: FIELD_TYPE.LISTBOX,
      label: labelText,
      required: !!isRequired || isOracleLinkRule({
        label: labelText
      }),
      $label: labelSpan,
      $input: input,
      options: pillOptions
    };
  }
  return null;
}
function isSectionRequired(element) {
  const block = element?.closest?.("apply-flow-block, quick-apply-flow-block");
  if (!block) return true;
  const blockTitle = getFirstOrderedNode(`${BLOCK_TITLE_XPATH} | .//quick-apply-flow-block-title//h2 | .//quick-apply-flow-block-title//h3`, block) as HTMLElement;
  return !blockTitle || blockTitle.classList.contains("apply-flow-block__title--required") || blockTitle.getAttribute("aria-required") === "true" || !!blockTitle.querySelector(".apply-flow-block__title--required-star");
}
async function extractInputRule(input, readContext?) {
  let options;
  const baseRule = readInputRule(input);
  if (!baseRule || baseRule.type !== FIELD_TYPE.SELECT) return baseRule;
  if (baseRule.label === PHONE_COUNTRY_CODE_LABEL) return {
    ...baseRule,
    options: await getPhoneCountryCodeOptions(input, readContext)
  };
  if (input.tagName === "SELECT") return baseRule;
  const label = baseRule.label;
  if (input.getAttribute("name") == "US-STANDARD-ORA_GENDER-STANDARD" || input.getAttribute("name") == "US-STANDARD-ORA_VETERAN_STATUS-STANDARD") options = await probeComboboxOptions(input);
  if (options === undefined && input.getAttribute("role") === "combobox") {
    const combobox = input;
    const skipReason = getStaticOptionsSkipReason(combobox);
    const isStaticCombobox = skipReason === null;
    const shouldProbeInvalidSearch = skipReason === "invalid-search" && baseRule.required && combobox.value === "" && !isOracleMultiSelectInput(combobox);
    const multiSelectOptionsCache = readContext?.document === document && isOracleMultiSelectInput(combobox) ? readContext.staticMultiSelectOptions : undefined;
    const cachedOptions = isStaticCombobox && getOracleMultiSelectValues(combobox).length > 0 ? multiSelectOptionsCache?.get(combobox) : undefined;
    const shouldProbe = (isStaticCombobox || shouldProbeInvalidSearch) && !cachedOptions?.length;
    const comboboxOptions = cachedOptions?.length ? [...cachedOptions] : shouldProbe ? await readStaticComboboxOptions(combobox, shouldProbeInvalidSearch) : [];
    if (isStaticCombobox && shouldProbe && comboboxOptions.length > 0 && combobox.isConnected !== false) multiSelectOptionsCache?.set(combobox, [...comboboxOptions]);
    logStaticComboboxOptions(combobox, label, comboboxOptions, shouldProbe, skipReason);
    if (comboboxOptions.length > 0) options = comboboxOptions;
  }
  if (label === "Degree") {
    const degreeOptions = options?.length ? options : DEGREE_FALLBACK_OPTIONS;
    options = degreeOptions;
    logDegreeOptions(input, degreeOptions === DEGREE_FALLBACK_OPTIONS ? "fallback" : "live-menu", degreeOptions);
  }
  return {
    ...baseRule,
    options
  };
}
async function getRecordSectionRule(section, recordType, recordLabel) {
  const inputNodes = section ? getOrderedNodes(FIELD_XPATH, section) : [];
  const childRules = [];
  if (inputNodes && inputNodes.length > 0) for (const inputNode of inputNodes) try {
    const childRule = await extractInputRule(inputNode);
    if (childRule && childRules.findIndex(existingRule => existingRule.label === childRule.label) < 0) {
      if (recordType === FIELD_TYPE.EDUCATION) {
        const inputName = childRule.$input?.getAttribute?.("name");
        const locationKind = inputName === "countryCode" ? "Country" : inputName === "city" ? "City" : null;
        if (locationKind) childRule.description = `${locationKind} where the school or university in this education record is located. This is not the applicant's home address.`;
      }
      childRules.push(childRule);
    }
  } catch (error) {
    console.error("Error extracting input:", error);
  } else console.warn(`No input elements found for ${recordLabel} section`);
  return {
    type: recordType,
    label: recordLabel,
    required: isSectionRequired(section),
    children: childRules,
    options: [...childRules.map(child => ({
      type: child.type,
      label: child.label,
      required: child.required,
      ...(child.description ? {
        description: child.description
      } : {}),
      options: child.options
    }))]
  };
}
function hasEmploymentFieldKeys(fieldKeys) {
  return fieldKeys.has("employer name") && fieldKeys.has("job title");
}
function hasEducationFieldKeys(fieldKeys) {
  return SCHOOL_FIELD_LABELS.some(schoolLabel => fieldKeys.has(schoolLabel)) && DEGREE_FIELD_LABELS.some(degreeLabel => fieldKeys.has(degreeLabel)) || ["native:degreeName", "native:major", "qualification", "subject"].every(nativeKey => fieldKeys.has(nativeKey)) || ["native:degree-picker", "native:areaOfStudy", "degree", "area of study"].every(pickerKey => fieldKeys.has(pickerKey));
}
function getFieldNameKey(input) {
  return NAME_KEY_MAP[input?.getAttribute?.("name") || ""] || "";
}
function getNativeLabelKey(input, label) {
  const inputName = input?.getAttribute?.("name");
  const expectedLabel = inputName === "degreeName" ? "qualification" : inputName === "major" ? "subject" : "";
  return expectedLabel && normalizeText(label).toLowerCase() === expectedLabel ? `native:${inputName}` : "";
}
function getNativePickerKey(input, label) {
  const normalizedLabel = normalizeText(label).toLowerCase();
  return input?.tagName === "INPUT" && input.getAttribute("name") === "areaOfStudy" && normalizedLabel === "area of study" ? "native:areaOfStudy" : normalizedLabel === "degree" && input?.tagName === "UL" && input.classList?.contains("cx-select-pills-container") && input.closest?.(".profile-item-content--form") ? "native:degree-picker" : "";
}
function getRuleFieldKeys(sectionRule) {
  return new Set((sectionRule.children || []).flatMap(child => [normalizeText(child.label).toLowerCase(), getFieldNameKey(child.$input), getNativeLabelKey(child.$input, child.label), getNativePickerKey(child.$input, child.label)]).filter(Boolean));
}
function isEmploymentRuleComplete(sectionRule) {
  return hasEmploymentFieldKeys(getRuleFieldKeys(sectionRule));
}
function isEducationRuleComplete(sectionRule) {
  return hasEducationFieldKeys(getRuleFieldKeys(sectionRule));
}
function findTimelineSection(kind) {
  if (document.querySelector?.("timeline-form-inline input, timeline-form-inline textarea, timeline-form-inline select")) {
    const activeEditor = getOracleActiveTimelineEditor(kind);
    if (activeEditor.present) return activeEditor.scope;
  }
  const blocks = getOrderedNodes(APPLY_FLOW_BLOCK_XPATH, document);
  let matchedSection = null;
  for (const block of blocks) {
    if (!isElementVisible(block)) continue;
    const titleNode = getFirstOrderedNode(BLOCK_TITLE_XPATH, block);
    const title = titleNode?.textContent?.trim();
    const isMatch = kind === "education" ? isOracleEducationSectionHeader(title) && !isEducationQuestionBlock(block) : isOracleEmploymentSectionHeader(title);
    if (isMatch) matchedSection = block;
  }
  return matchedSection;
}
function getInputRowLabel(input) {
  const inputRow = getFirstOrderedNode('./ancestor-or-self::*[(self::div or self::label) and contains(@class, "input-row")]', input);
  if (!inputRow) return "";
  const labelNode = getFirstOrderedNode(INPUT_ROW_LABEL_XPATH, inputRow);
  return normalizeText(labelNode?.textContent?.replace(/[\n\r*]/g, "")).toLowerCase();
}
function isTimelineSectionReady(section, kind) {
  const fieldKeys = new Set(getOrderedNodes(FIELD_XPATH, section).filter(inputNode => inputNode.isConnected !== false && isRuleInputVisible(inputNode)).flatMap(visibleInput => [getInputRowLabel(visibleInput), getFieldNameKey(visibleInput), getNativeLabelKey(visibleInput, getInputRowLabel(visibleInput)), getNativePickerKey(visibleInput, getInputRowLabel(visibleInput))]).filter(Boolean));
  const hasAnchorFields = kind === "education" ? hasEducationFieldKeys(fieldKeys) : hasEmploymentFieldKeys(fieldKeys);
  return !!hasAnchorFields && getOrderedNodes(PILLS_LIST_XPATH, section).every(pillsList => {
    if (!isRuleInputVisible(pillsList)) return true;
    const inputRow = pillsList.closest(".input-row");
    const isRequired = pillsList.getAttribute("aria-required") === "true" || !!inputRow?.querySelector(".input-row__label--required-star, label.input-row__label--required");
    return !isRequired || Array.from(pillsList.querySelectorAll(".cx-select-pill-name")).some(pillName => !!normalizeText(pillName.textContent));
  });
}
function isEducationQuestionBlock(block) {
  if (block.querySelector?.("timeline-form-inline, timeline-form-builder, .profile-item-container, .profile-add-item, " + ".apply-flow-block--work-and-education-timeline, .timeline-education-add-button, [id*='timeline-add-education-button']")) return false;
  const visibleInputs = getOrderedNodes(FIELD_XPATH, block).filter(inputNode => isRuleInputVisible(inputNode));
  return visibleInputs.length > 0 && !isTimelineSectionReady(block, "education");
}
function isAnchorFieldKey(key, kind) {
  return kind === "experience" ? key === "employer name" || key === "job title" : SCHOOL_FIELD_LABELS.includes(key) || DEGREE_FIELD_LABELS.includes(key);
}
function areAnchorInputsInSection(sectionRule, section, kind) {
  if (section.isConnected === false) return false;
  const anchorChildren = (sectionRule.children || []).filter(child => kind === "education" && !!getNativePickerKey(child.$input, child.label) || isAnchorFieldKey(getFieldNameKey(child.$input), kind) || isAnchorFieldKey(normalizeText(child.label).toLowerCase(), kind));
  return anchorChildren.every(anchorChild => {
    const anchorInput = anchorChild.$input;
    if (!anchorInput || anchorInput.isConnected === false) return false;
    if (typeof section.contains === "function") try {
      return section.contains(anchorInput);
    } catch {
      return false;
    }
    return true;
  });
}
function logRuleReadiness(kind, diagnostic) {
  console.debug("[OracleCloud][Timeline] rule readiness", {
    kind,
    outcome: diagnostic.outcome,
    trigger: diagnostic.trigger,
    requestedTimeoutMs: diagnostic.requestedTimeoutMs,
    elapsedMs: diagnostic.elapsedMs,
    visibilityState: diagnostic.visibilityState,
    timerDriftMs: diagnostic.timerDriftMs
  });
}
async function waitForTimelineRule(kind) {
  const deadline = Date.now() + TIMELINE_RULES_TIMEOUT_MS;
  let rejectedSection = null;
  while (Date.now() < deadline) {
    const remainingMs = deadline - Date.now();
    let candidateSection = null;
    let checkCount = 0;
    const isReady = await waitForCondition(() => {
      candidateSection = findTimelineSection(kind);
      return ((checkCount += 1) !== 1 || !candidateSection || candidateSection !== rejectedSection) && !!candidateSection && isTimelineSectionReady(candidateSection, kind);
    }, {
      timeout: remainingMs,
      interval: TIMELINE_RULES_POLL_INTERVAL_MS,
      observeTarget: document.body,
      onDiagnostic: diagnostic => logRuleReadiness(kind, diagnostic)
    });
    if (!isReady) break;
    const section = findTimelineSection(kind);
    if (!section || !isTimelineSectionReady(section, kind)) {
      rejectedSection = section;
      continue;
    }
    const sectionRule: Record<string, any> = await getRecordSectionRule(section, kind === "education" ? FIELD_TYPE.EDUCATION : FIELD_TYPE.EMPLOYMENT, kind === "education" ? "Education" : "Experience");
    const isComplete = kind === "education" ? isEducationRuleComplete(sectionRule) : isEmploymentRuleComplete(sectionRule);
    if (kind === "education") {
      const fieldKeys = getRuleFieldKeys(sectionRule);
      if (!SCHOOL_FIELD_LABELS.some(schoolLabel => fieldKeys.has(schoolLabel)) && fieldKeys.has("native:degree-picker") && fieldKeys.has("native:areaOfStudy")) try {
        const savedEducation = await sendToBackground({
          name: "readOracleSavedEducation"
        });
        if (savedEducation?.activeDegreeStudySchema !== true) return null;
        sectionRule.__oracleDegreeStudyOnly = true;
      } catch {
        break;
      }
    }
    const currentSection = findTimelineSection(kind);
    if (Date.now() < deadline && currentSection === section && isComplete && isTimelineSectionReady(section, kind) && areAnchorInputsInSection(sectionRule, section, kind)) return sectionRule;
    rejectedSection = section;
  }
  return null;
}
export function getSubmitButtonText() {
  const nextButton = getFirstOrderedNode('//button[@data-automation-id="pageFooterNextButton"] | //button[@data-automation-id="bottom-navigation-next-button"]');
  const buttonText = nextButton ? nextButton.textContent?.trim() : "";
  return buttonText;
}
function normalizeSnapshotText(value) {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}
function readElementText(element) {
  if (!element) return "";
  if (element.selectedOptions?.length) {
    const selectedText = normalizeSnapshotText(element.selectedOptions[0]?.textContent);
    if (selectedText) return selectedText;
  }
  const valueText = normalizeSnapshotText(element.value);
  if (valueText) return valueText;
  const ariaText = normalizeSnapshotText(element.getAttribute?.("aria-valuetext") || element.getAttribute?.("aria-label"));
  return ariaText || normalizeSnapshotText(element.textContent);
}
function isChoiceChecked(element) {
  return element?.checked === true || element?.getAttribute?.("aria-checked") === "true" || element?.classList?.contains?.("oj-selected") === true;
}
function getCheckboxSnapshotValue(rule) {
  const checkboxes = rule.$checkboxs || [rule.$input];
  const options = rule.options || [];
  const checkedValues = checkboxes.map((checkbox, index) => isChoiceChecked(checkbox) ? normalizeSnapshotText(options[index]) || normalizeSnapshotText(checkbox.closest?.("label")?.textContent) || readElementText(checkbox) : "").filter(Boolean);
  return checkedValues.length > 0 ? checkedValues.join(", ") : "No";
}
function getRadioSnapshotValue(rule) {
  const radioParent = rule.$radioParent || rule.$input;
  const radios = Array.from(radioParent?.querySelectorAll?.('input[type="radio"]') || []);
  const options = rule.options || [];
  const checkedIndex = radios.findIndex(isChoiceChecked);
  return checkedIndex >= 0 ? normalizeSnapshotText(options[checkedIndex]) || normalizeSnapshotText(radios[checkedIndex].closest?.("label")?.textContent) || readElementText(radios[checkedIndex]) : isChoiceChecked(rule.$input) ? readElementText(rule.$input) : "";
}
function getListboxSnapshotValue(rule) {
  const pillSelection = readOraclePillSelection(rule.$input);
  return pillSelection?.committed ? pillSelection.selectedValues.join(", ") : "";
}
function getDateSnapshotValue(rule) {
  const dateInputs = Array.from(rule.$input?.querySelectorAll?.("input, select") || []);
  const dateParts = dateInputs.map(readElementText).filter(Boolean);
  return dateParts.length > 0 ? dateParts.join(" / ") : readElementText(rule.$input);
}
function resolveLiveElement(element) {
  if (!element || element.isConnected !== false) return element;
  if (!element.id) return null;
  const ownerDoc = element.ownerDocument || (typeof document !== "undefined" ? document : null);
  const elementsWithId = Array.from(ownerDoc?.querySelectorAll?.("[id]") || []);
  const sameIdElements = elementsWithId.filter(candidate => candidate.id === element.id && candidate.isConnected !== false && (!element.tagName || candidate.tagName === element.tagName) && (!element.getAttribute?.("name") || candidate.getAttribute?.("name") === element.getAttribute("name")));
  return sameIdElements.length === 1 ? sameIdElements[0] : null;
}
function getRuleSnapshotValue(rule) {
  return (rule = {
    ...rule,
    $input: resolveLiveElement(rule.$input),
    ...(rule.$checkboxs ? {
      $checkboxs: rule.$checkboxs.map(resolveLiveElement).filter(Boolean)
    } : {}),
    ...(rule.$radioParent ? {
      $radioParent: resolveLiveElement(rule.$radioParent)
    } : {})
  }).type === FIELD_TYPE.CHECKBOX ? getCheckboxSnapshotValue(rule) : rule.type === FIELD_TYPE.RADIOGROUP ? getRadioSnapshotValue(rule) : rule.type === FIELD_TYPE.LISTBOX ? getListboxSnapshotValue(rule) : rule.type === FIELD_TYPE.DATE ? getDateSnapshotValue(rule) : rule.type === FIELD_TYPE.SELECT && isOracleMultiSelectInput(rule.$input) ? getOracleMultiSelectValues(rule.$input).join(", ") : readElementText(rule.$input);
}
export function getFormSnapshot(rules = []) {
  const snapshot = {};
  for (const rule of rules) if (rule?.label && rule.type !== FIELD_TYPE.EDUCATION && rule.type !== FIELD_TYPE.EMPLOYMENT) snapshot[rule.label] = getRuleSnapshotValue(rule);
  return snapshot;
}
export function getCurrentOracleFormSnapshot() {
  const rules = [];
  for (const block of document.querySelectorAll("apply-flow-block, quick-apply-flow-block")) {
    if (!isElementVisible(block)) continue;
    const titleNode = block.querySelector(".apply-flow-block__header h2, .apply-flow-block__header h3, quick-apply-flow-block-title h2, quick-apply-flow-block-title h3");
    const title = normalizeText(titleNode?.textContent);
    if (!(isOracleEducationSectionHeader(title) && !isEducationQuestionBlock(block) || isOracleEmploymentSectionHeader(title))) for (const inputNode of getOrderedNodes(FIELD_XPATH, block)) {
      const rule = readInputRule(inputNode);
      if (rule) rules.push(qualifyOracleResponseRule(rule, block));
    }
  }
  return getFormSnapshot(rules);
}
export function getSectionRowSnapshot(sectionRule) {
  const snapshot = {};
  for (const child of sectionRule?.children || []) if (child?.label) snapshot[child.label] = getRuleSnapshotValue(child);
  return snapshot;
}
function isElementVisible(element) {
  if (element.isConnected === false) return false;
  const measuredElement = element.tagName?.toLowerCase() === "quick-apply-flow-block" && element.querySelector?.(":scope > .apply-flow-block") || element;
  const rect = measuredElement.getBoundingClientRect();
  const style = window.getComputedStyle(measuredElement);
  return rect.width > 0 && rect.height > 0 && style.display !== "none" && style.visibility !== "hidden" && style.opacity !== "0";
}
function findEducationBlock() {
  const blocks = getOrderedNodes("//apply-flow-block", document);
  return blocks.find(block => {
    if (!isElementVisible(block)) return false;
    const titleNode = getFirstOrderedNode(".//*[contains(@class, 'apply-flow-block__header')]/apply-flow-block-title/h3 | .//*[contains(@class, 'apply-flow-block__header')]/apply-flow-block-title/h2", block);
    return isOracleEducationSectionHeader(titleNode?.textContent) && !isEducationQuestionBlock(block);
  }) || null;
}
export function hasOracleEducationSection() {
  return !!findEducationBlock() || getOrderedNodes("//button[contains(@class, 'timeline-education-add-button') or contains(@id, 'timeline-add-education-button')]", document).some(isElementVisible);
}
export async function getOracleEducationDependentFields(educationRule) {
  if (educationRule.type !== FIELD_TYPE.EDUCATION) return [];
  const children = educationRule.children || [];
  const forms = [...new Set(children.map(child => child.$input?.closest?.(FORM_SELECTOR)).filter(Boolean))];
  if (!forms.length) return [];
  if (forms.length !== 1) return null;
  const form = forms[0];
  if (!form.isConnected || !isElementVisible(form)) return null;
  const anchorChildren = children.filter(child => /^(educationalEstablishment|educator|school|major)$/i.test(child.$input?.getAttribute?.("name") || ""));
  if (anchorChildren.some(anchorChild => !anchorChild.$input?.isConnected || anchorChild.$input.closest(FORM_SELECTOR) !== form)) return null;
  const getInputKey = element => element.getAttribute("name") || element.querySelector("input[name]")?.getAttribute("name") || element.id;
  const knownInputKeys = new Set(children.map(child => child.$input && getInputKey(child.$input)).filter(Boolean));
  const dependentRules = [];
  for (const inputNode of getOrderedNodes(FIELD_XPATH, form)) {
    if (children.some(child => child.$input === inputNode) || knownInputKeys.has(getInputKey(inputNode))) continue;
    const rule = await extractInputRule(inputNode);
    if (!(!rule || children.some(child => child.label === rule.label))) {
      if (dependentRules.some(dependentRule => dependentRule.label === rule.label)) return null;
      dependentRules.push(rule);
    }
  }
  return form.isConnected && anchorChildren.every(anchorChild => anchorChild.$input?.isConnected && anchorChild.$input.closest(FORM_SELECTOR) === form) ? dependentRules : null;
}
export async function getOracleExistingEducationRules() {
  return (await waitForCondition(() => !!getOracleActiveTimelineEditor("education").scope, {
    timeout: TIMELINE_RULES_TIMEOUT_MS,
    interval: TIMELINE_RULES_POLL_INTERVAL_MS,
    observeTarget: document.body
  })) ? waitForTimelineRule("education") : null;
}
export async function addAndGetEduRules(autoClose = false, section?) {
  if (!hasOracleEducationSection()) return null;
  const isRequired = isSectionRequired(section || findEducationBlock() || findTimelineSection("education"));
  if ((await addEducation()) === false) return null;
  const educationRule = await waitForTimelineRule("education");
  console.info("[OracleCloud][Education] identity-check", JSON.stringify({
    autoClose,
    ready: !!educationRule,
    fieldLabels: educationRule?.children?.map(child => child.label) || []
  }));
  if (!educationRule) console.warn("[OracleCloud][Education] timeline rules not ready", {
    autoClose
  });
  if (autoClose) {
    const isClosed = await cancelEducation();
    if (!isClosed) throw Error("OracleCloud Education dialog did not close");
  }
  return educationRule ? {
    ...educationRule,
    required: isRequired
  } : null;
}
export function hasOracleExperienceSection() {
  return !!findTimelineSection("experience") || getOrderedNodes("//button[contains(@class, 'timeline-work-add-button') or contains(@id, 'timeline-add-experience-button')]", document).some(isElementVisible);
}
export async function addAndGetWorkRules(autoClose = false, section?) {
  if (!hasOracleExperienceSection()) return null;
  const isRequired = isSectionRequired(section || findTimelineSection("experience"));
  const employmentDraft = getOracleEmploymentDraft();
  if (!employmentDraft && (await addExperience()) === false) return null;
  const employmentRule = await waitForTimelineRule("experience");
  if (employmentDraft && getOracleEmploymentDraft() !== employmentDraft) return null;
  if (autoClose && !employmentDraft) {
    const isClosed = await cancelExperience();
    if (!isClosed) throw Error("OracleCloud Experience dialog did not close");
  }
  return employmentRule ? {
    ...employmentRule,
    required: isRequired
  } : null;
}
async function getPhoneCountryCodeOptions(input, readContext) {
  const resolveInput = () => {
    const inputById = document.getElementById(input.id);
    return inputById?.tagName === "INPUT" ? inputById : input.isConnected === false ? null : input;
  };
  const optionsCache = readContext?.document === document ? readContext.phoneCountryCodeOptions : undefined;
  const initialInput = resolveInput();
  const cachedOptions = initialInput && optionsCache?.get(initialInput);
  if (cachedOptions?.length) return [...cachedOptions];
  const toggleButton = document.getElementById(`${input.id}-toggle-button`);
  const wasExpanded = input.getAttribute("aria-expanded") === "true" || toggleButton?.getAttribute("aria-expanded") === "true";
  try {
    for (let attempt = 0; attempt < 4; attempt++) {
      if (attempt > 0) await delay(250);
      const attemptInput = resolveInput();
      if (!attemptInput) continue;
      const options = await probeComboboxOptions(attemptInput, true);
      if (options.length > 0) {
        if (resolveInput() === attemptInput) optionsCache?.set(attemptInput, [...options]);
        return options;
      }
    }
    return [];
  } finally {
    const latestInput = resolveInput();
    const latestToggleButton = document.getElementById(`${input.id}-toggle-button`);
    if (!(wasExpanded || latestInput?.getAttribute("aria-expanded") !== "true" && latestToggleButton?.getAttribute("aria-expanded") !== "true")) latestToggleButton?.click();
  }
}
async function readStaticComboboxOptions(input, isInvalidSearch = false) {
  const {
    id: inputId,
    name: inputName,
    ownerDocument: ownerDoc
  } = input;
  const bindingContainer = isInvalidSearch ? input.closest("[data-bind]") : null;
  const dataBind = bindingContainer?.getAttribute("data-bind");
  const toggleButton = isInvalidSearch ? ownerDoc.getElementById(`${inputId}-toggle-button`) : null;
  const documentUrl = ownerDoc?.URL;
  const isStateUnchanged = () => !!inputId && !!inputName && !!bindingContainer && !!toggleButton && input.isConnected && input.ownerDocument === ownerDoc && ownerDoc.URL === documentUrl && ownerDoc.getElementById(inputId) === input && ownerDoc.getElementById(`${inputId}-toggle-button`) === toggleButton && input.id === inputId && input.name === inputName && input.closest("[data-bind]") === bindingContainer && bindingContainer.getAttribute("data-bind") === dataBind && input.value === "" && input.getAttribute("role") === "combobox" && input.getAttribute("aria-expanded") === "false" && toggleButton.getAttribute("aria-expanded") === "false" && ![input, bindingContainer, toggleButton].some(element => element.getAttribute("aria-busy") === "true") && getStaticOptionsSkipReason(input) === "invalid-search";
  if (isInvalidSearch && !isStateUnchanged()) return [];
  if (typeof chrome !== "undefined" && chrome.runtime?.id) {
    let timeoutId;
    let handleAbort;
    const cancelSignal = getCurrentCancelSignal();
    if (cancelSignal?.aborted) throw new CancelledError();
    try {
      const response = await new Promise((resolve, reject) => {
        timeoutId = setTimeout(() => resolve({}), 1000);
        handleAbort = () => reject(new CancelledError());
        cancelSignal?.addEventListener("abort", handleAbort, {
          once: true
        });
        Promise.resolve().then(() => sendToBackground({
          name: "readOracleStaticSelectOptions",
          body: {
            id: input.id,
            name: input.name || input.getAttribute("name") || "",
            ...(isInvalidSearch ? {
              blankInvalidCatalog: true
            } : {})
          }
        })).then(resolve, reject);
      });
      if (cancelSignal?.aborted) throw new CancelledError();
      if ((!isInvalidSearch || isStateUnchanged()) && Array.isArray(response?.options) && response.options.length > 0 && response.options.every(option => typeof option === "string" && option.trim())) return response.options;
    } catch (error) {
      if (error instanceof CancelledError) throw error;
    } finally {
      clearTimeout(timeoutId);
      if (handleAbort) cancelSignal?.removeEventListener("abort", handleAbort);
    }
  }
  return isInvalidSearch ? [] : probeComboboxOptions(input, false, 15, true);
}
async function probeComboboxOptions(input, shouldScroll = false, maxAttempts = 10, waitForStable = false) {
  if (typeof document === "undefined" || typeof document.getElementById !== "function") return [];
  const toggleButton = document.getElementById(`${input.id}-toggle-button`);
  if (!toggleButton) return [];
  const wasExpanded = input.getAttribute("aria-expanded") === "true" || toggleButton.getAttribute("aria-expanded") === "true";
  if (waitForStable && (wasExpanded || input.getAttribute("aria-invalid") === "true")) return [];
  if (!wasExpanded) {
    toggleButton.click();
    await new Promise(resolve => setTimeout(resolve, waitForStable ? 50 : 350));
  }
  try {
    const optionTexts = new Set();
    let previousSnapshot = "";
    let stableCount = 0;
    const collectOptions = container => {
      for (const selector of OPTION_SELECTORS) {
        const optionNodes = container.querySelectorAll(selector);
        if (optionNodes.length !== 0) {
          for (const optionNode of optionNodes) {
            const optionText = normalizeText(optionNode.textContent);
            if (optionText && optionText !== "No Results" && optionText !== "— Make a Selection —") optionTexts.add(optionText);
          }
          break;
        }
      }
    };
    let listbox = null;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      if (waitForStable && getCurrentCancelSignal()?.aborted) throw new CancelledError();
      if (waitForStable) optionTexts.clear();
      const listboxId = input.getAttribute("aria-controls") || toggleButton.getAttribute("aria-controls");
      if ((listbox = listboxId ? document.getElementById(listboxId) : null) && listbox.getAttribute("aria-busy") !== "true") collectOptions(listbox);
      if (!waitForStable && optionTexts.size > 0) break;
      if (waitForStable) {
        const snapshot = JSON.stringify([...optionTexts]);
        stableCount = optionTexts.size > 0 && snapshot === previousSnapshot ? stableCount + 1 : 0;
        previousSnapshot = snapshot;
        const isOnlyCurrentValue = optionTexts.size === 1 && normalizeText(input.value) === [...optionTexts][0];
        const hasMoreOptions = listbox && Array.from(listbox.querySelectorAll("[aria-setsize]")).some(sizedOption => Number(sizedOption.getAttribute("aria-setsize")) > optionTexts.size);
        if (stableCount >= 4 && !isOnlyCurrentValue && !hasMoreOptions) break;
        if (attempt === maxAttempts - 1) return [];
      }
      if (attempt + 1 < maxAttempts) await delay(waitForStable ? 50 : 100);
    }
    if (shouldScroll && listbox && optionTexts.size < 200) for (const scrollContainer of getScrollableElements(listbox)) {
      const originalScrollTop = scrollContainer.scrollTop;
      const maxScrollTop = Math.max(0, scrollContainer.scrollHeight - scrollContainer.clientHeight);
      const scrollStep = Math.max(100, Math.floor(0.8 * scrollContainer.clientHeight));
      for (let offset = 0; offset <= maxScrollTop; offset += scrollStep) {
        scrollContainer.scrollTop = Math.min(offset, maxScrollTop);
        scrollContainer.dispatchEvent(new Event("scroll", {
          bubbles: true
        }));
        await delay(100);
        collectOptions(listbox);
      }
      if (maxScrollTop > 0 && scrollContainer.scrollTop !== maxScrollTop) {
        scrollContainer.scrollTop = maxScrollTop;
        scrollContainer.dispatchEvent(new Event("scroll", {
          bubbles: true
        }));
        await delay(100);
        collectOptions(listbox);
      }
      scrollContainer.scrollTop = originalScrollTop;
      scrollContainer.dispatchEvent(new Event("scroll", {
        bubbles: true
      }));
    }
    return [...optionTexts];
  } finally {
    if (!wasExpanded) toggleButton.click();
  }
}
function getScrollableElements(root) {
  const candidates = [root, ...Array.from(root.querySelectorAll("*"))];
  return candidates.filter((element, index) => candidates.indexOf(element) === index && typeof element.scrollTop === "number" && typeof element.scrollHeight === "number" && typeof element.clientHeight === "number" && element.scrollHeight > element.clientHeight + 20);
}

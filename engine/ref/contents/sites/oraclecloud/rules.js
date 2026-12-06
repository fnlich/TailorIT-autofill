var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isOracleEmploymentSectionHeader",
    () => isOracleEmploymentSectionHeader
  ),
  parcelHelpers.export(exports, "isOracleSkillsRule", () => isOracleSkillsRule),
  parcelHelpers.export(
    exports,
    "isOracleAdditionalSkillsOnlyRule",
    () => isOracleAdditionalSkillsOnlyRule
  ),
  parcelHelpers.export(exports, "isOracleLanguagesRule", () => isOracleLanguagesRule),
  parcelHelpers.export(
    exports,
    "createOracleRuleReadContext",
    () => createOracleRuleReadContext
  ),
  parcelHelpers.export(exports, "getRules", () => getRules),
  parcelHelpers.export(exports, "getSubmitButtonText", () => getSubmitButtonText),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot),
  parcelHelpers.export(
    exports,
    "getCurrentOracleFormSnapshot",
    () => getCurrentOracleFormSnapshot
  ),
  parcelHelpers.export(exports, "getSectionRowSnapshot", () => getSectionRowSnapshot),
  parcelHelpers.export(exports, "hasOracleEducationSection", () => hasOracleEducationSection),
  parcelHelpers.export(
    exports,
    "getOracleEducationDependentFields",
    () => getOracleEducationDependentFields
  ),
  parcelHelpers.export(
    exports,
    "getOracleExistingEducationRules",
    () => getOracleExistingEducationRules
  ),
  parcelHelpers.export(exports, "addAndGetEduRules", () => addAndGetEduRules),
  parcelHelpers.export(exports, "hasOracleExperienceSection", () => hasOracleExperienceSection),
  parcelHelpers.export(exports, "addAndGetWorkRules", () => addAndGetWorkRules);
var _lodashEs = require("lodash-es"),
  _messaging = require("@plasmohq/messaging"),
  _cancellation = require("~contents/methods/cancellation"),
  _constants = require("~constants"),
  _observer = require("~contents/methods/observer"),
  _answer = require("~contents/sites/oraclecloud/answer"),
  _operations = require("~contents/sites/oraclecloud/operations"),
  _multiSelect = require("~contents/sites/oraclecloud/multi-select"),
  _fieldProgress = require("~contents/sites/oraclecloud/field-progress"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _timelineForm = require("~contents/sites/oraclecloud/timeline-form"),
  _questionLabel = require("./question-label"),
  _employmentResume = require("./employment-resume");
let RADIO_GROUP_XPATH = ".//div[contains(@class, 'input-row--radiogroup')]",
  INPUT_XPATH = ".//input[not(@type='submit') and not(@type='hidden') and not(ancestor::*[contains(@class, 'input-row--radiogroup')]) and not(ancestor::*[contains(@class, 'quick-apply-flow-datepicker-row')]) and not(ancestor::*[contains(@class, 'datepicker-row')])  and not(contains(@class, 'oj-component-initnode'))]",
  TEXTAREA_XPATH = ".//textarea[not(contains(@class, 'input-row__control--helper'))]",
  SELECT_XPATH = ".//select",
  PILLS_LIST_XPATH = ".//ul[(@role='list' or @role='radiogroup') and contains(@class, 'cx-select-pills-container')]",
  DATEPICKER_ROW_XPATH = ".//div[contains(@class, 'quick-apply-flow-datepicker-row')] | .//div[contains(@class, 'datepicker-row')]",
  FIELD_XPATH = `${DATEPICKER_ROW_XPATH} | ${RADIO_GROUP_XPATH} | ${INPUT_XPATH} | ${TEXTAREA_XPATH} | ${SELECT_XPATH} | ${PILLS_LIST_XPATH}`,
  SKILLS_RULE_FLAG = "__oracleCloudSkillsRule",
  ADDITIONAL_SKILLS_ONLY_FLAG = "__oracleCloudAdditionalSkillsOnly",
  LANGUAGES_RULE_FLAG = "__oracleCloudLanguagesRule",
  PHONE_COUNTRY_CODE_LABEL = "Phone Country Code",
  PHONE_NUMBER_DESCRIPTION = "Return only the phone number without the country calling code. Do not include the phone country code because it is provided separately.",
  TIMELINE_RULES_TIMEOUT_MS = 6e3,
  TIMELINE_RULES_POLL_INTERVAL_MS = 250,
  DEGREE_FALLBACK_OPTIONS = ["High School", "None", "GED", "Associate", "Master", "Bachelor", "Doctor", "J.D.", "Other", "Trade"],
  APPLY_FLOW_BLOCK_XPATH = "//apply-flow-block",
  BLOCK_TITLE_XPATH = ".//*[contains(@class, 'apply-flow-block__header')]/apply-flow-block-title/h3 | .//*[contains(@class, 'apply-flow-block__header')]/apply-flow-block-title/h2",
  INPUT_ROW_LABEL_XPATH = `.//label[contains(@class, "input-row__label")]//span[contains(@class, "input-row__linebreak")] |
   .//label[contains(@class, "input-row__label")]//span[contains(@class, "input-row__label-text")] |
   .//label[contains(@class, "apply-flow-input-checkbox")]//span[contains(@class, "apply-flow-input-checkbox__label")]`,
  SCHOOL_FIELD_LABELS = [
    "school", "school name", "school or university", "university", "university name", "institution",
    "educator", "awarding body", "college", "educational establishment"
  ],
  DEGREE_FIELD_LABELS = [
    "degree", "qualification", "degree type", "education level", "highest degree", "accreditation",
    "major", "major or area of concentration", "field of study", "study", "discipline"
  ];
function normalizeText(value) {
  return "string" == typeof value ? value.replace(/\s+/g, " ").trim() : ""
}
function isComboboxDebugEnabled() {
  if ("undefined" == typeof window) return false;
  try {
    let debugFlagKey = "tailorit_oraclecloud_combobox_debug";
    return "1" === new URLSearchParams(window.location?.search ?? "").get(debugFlagKey)
      || window.localStorage?.getItem(debugFlagKey) === "1"
  } catch {
    return false
  }
}
function isPillsContainer(element) {
  return element.className.includes("cx-select-pills-container")
}
function isQuickApplyHiddenCheckbox(input) {
  if ("INPUT" !== input.tagName
    || "checkbox" !== input.getAttribute("type")
    || !input.className.split(/\s+/).includes("input-row__hidden-control")
    || !input.id)
    return false;
  let quickApplyBlock = input.closest("quick-apply-flow-block"),
    inputRow = input.closest(".input-row"),
    applyFlowBlock = quickApplyBlock?.querySelector(":scope > .apply-flow-block");
  return !!(inputRow
      && applyFlowBlock
      && inputRow.closest("quick-apply-flow-block") === quickApplyBlock
      && applyFlowBlock.contains(inputRow)
      && applyFlowBlock.contains(input)
      && isElementVisible(applyFlowBlock))
    && Array.from(inputRow.querySelectorAll("label.apply-flow-input-checkbox"))
      .some(checkboxLabel => checkboxLabel.getAttribute("for") === input.id
        && checkboxLabel.closest(".input-row") === inputRow
        && checkboxLabel.closest("quick-apply-flow-block") === quickApplyBlock
        && applyFlowBlock.contains(checkboxLabel)
        && isElementVisible(checkboxLabel))
}
function isRuleInputVisible(input) {
  if (input.closest?.(".input-row--invisible")) return false;
  let isVisible = input.checkVisibility({ checkVisibilityCSS: true });
  return !!(isVisible || isQuickApplyHiddenCheckbox(input))
    || !!isPillsContainer(input)
      && (isComboboxDebugEnabled()
        && console.debug(
          "[OracleCloud][Rules] pills-visibility-bypass",
          { tagName: input.tagName, role: input.getAttribute("role") }
        ),
        true)
}
function logStaticComboboxOptions(input, label, options, wasProbed, skipReason) {
  isComboboxDebugEnabled()
    && console.debug("[OracleCloud][Rules] static-combobox-options", {
      label: label,
      id: input.id,
      name: input.getAttribute("name"),
      probed: wasProbed,
      skipReason: skipReason,
      optionCount: options.length,
      included: options.length > 0
    })
}
function logDegreeOptions(input, source, options) {
  isComboboxDebugEnabled()
    && console.debug("[OracleCloud][Rules] degree-options", {
      id: input.id,
      name: input.getAttribute("name"),
      source: source,
      optionCount: options.length
    })
}
function getStaticOptionsSkipReason(input) {
  if ("true" === input.getAttribute("aria-expanded")
    || "undefined" == typeof document
    || "function" != typeof document.getElementById)
    return "expanded-or-unavailable";
  let className = input.className || "";
  if (className.includes("cx-select-input--auto-suggest") || className.includes("oj-searchselect-input"))
    return "remote-search-class";
  let bindingContainer = input.closest?.("[data-bind]"),
    dataBind = bindingContainer?.getAttribute("data-bind") || "";
  if (/\b(?:searchCriteria|isAutoSuggest|getOptions)\b/.test(dataBind))
    return "remote-search-binding";
  let toggleButton = document.getElementById(`${input.id}-toggle-button`);
  return toggleButton
    ? "true" === toggleButton.getAttribute("aria-expanded")
      ? "expanded-toggle"
      : "true" !== input.getAttribute("aria-invalid") || (0, _answer.isOracleRecruitmentSourceDetailContext)(input)
        ? null
        : "invalid-search"
    : "missing-toggle"
}
function isRaceQuestionLabel(label) {
  let normalizedLabel = normalizeText(label).replace(/[.\u3002]+$/g, "").toLowerCase();  // \u3002 = ideographic full stop
  return "select the races you identify with" === normalizedLabel
}
function isEthnicityLabel(label) {
  return "ethnicity" === normalizeText(label).toLowerCase()
}
function isOracleEmploymentSectionHeader(header) {
  let normalizedHeader = normalizeText(header).toLowerCase();
  return !(!normalizedHeader || /\bcriminal\s+history\b/.test(normalizedHeader))
    && (/\bcurrent\s+employment\b/.test(normalizedHeader)
      || /^(?:experience|employment)(?:\s+\(optional\))?$/.test(normalizedHeader)
      || /\bwork\s+and\s+education\s+history\b/.test(normalizedHeader)
      || /\b(?:professional|work|employment)\s+(?:experience|history)\b/.test(normalizedHeader))
}
function isOracleEducationSectionHeader(header) {
  let normalizedHeader = normalizeText(header).toLowerCase();
  return /education/i.test(normalizedHeader) || /^college\s*\/\s*university$/.test(normalizedHeader)
}
function isOracleLanguagesSectionHeader(header) {
  let normalizedHeader = normalizeText(header).toLowerCase();
  return /\blanguages?\b/.test(normalizedHeader)
}
function isOracleSkillsSectionHeader(header) {
  let normalizedHeader = normalizeText(header).toLowerCase();
  return /\bskills?\b/.test(normalizedHeader) && !isOracleLanguagesSectionHeader(normalizedHeader)
}
function getChoiceLabels(container) {
  return (0, _xpath.getOrderedNodes)(
    ".//label[contains(@class, 'apply-flow-input-checkbox') or contains(@class, 'apply-flow-input-radio')]",
    container
  )
}
function getChoiceInputs(container, labels) {
  let inputs = (0, _xpath.getOrderedNodes)(".//input[@type='checkbox' or @type='radio']", container);
  if (inputs.length === labels.length) return inputs;
  let labelInputs = labels.map(label => {
      let forId = label.getAttribute("for");
      if (forId && "undefined" != typeof document) {
        let linkedInput = document.getElementById(forId);
        if (linkedInput) return linkedInput
      }
      return (0, _xpath.getFirstOrderedNode)(".//input[@type='checkbox' or @type='radio']", label)
    })
    .filter(labelInput => !!labelInput);
  return labelInputs.length > 0 ? labelInputs : inputs
}
function getLabelTexts(labels) {
  return labels.map(label => normalizeText(label.textContent)).filter(Boolean)
}
function isOracleSkillsRule(rule) {
  return !!rule?.[SKILLS_RULE_FLAG]
}
function isOracleAdditionalSkillsOnlyRule(rule) {
  return !!rule?.[ADDITIONAL_SKILLS_ONLY_FLAG]
}
function isOracleLanguagesRule(rule) {
  return !!rule?.[LANGUAGES_RULE_FLAG]
}
function findAddProfileItemButton(section, itemName) {
  return (0, _xpath.getFirstOrderedNode)(
    `.//button[contains(@class, 'apply-flow-profile-item-tile__new-tile') and contains(translate(normalize-space(), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 'abcdefghijklmnopqrstuvwxyz'), 'add ${itemName}')]`,
    section
  )
}
function getRecommendedSkillOptions(section) {
  let recommendationButtons = (0, _xpath.getOrderedNodes)(
      ".//button[contains(concat(' ', normalize-space(@class), ' '), ' skill__recommendation-button ') or contains(concat(' ', normalize-space(@class), ' '), ' skill-desired__button ')]",
      section
    ),
    skillOptions = [];
  for (let button of recommendationButtons) {
    let skillName = normalizeText(button.textContent);
    skillName && !skillOptions.includes(skillName) && skillOptions.push(skillName)
  }
  return skillOptions
}
async function buildSkillsRule(section, titleNode) {
  let addSkillButton = findAddProfileItemButton(section, "skill"),
    description = Array
      .from(section.querySelectorAll?.(".apply-flow-block__header p") || [])
      .filter(paragraph => paragraph.closest("apply-flow-block") === section && isElementVisible(paragraph))
      .map(headerParagraph => normalizeText(headerParagraph.textContent))
      .filter(Boolean)
      .join(" "),
    isAdditionalSkillsOnly = /\bskills\b.{0,120}\b(?:don't|don\u2019t|do not) appear on (?:the|your) (?:cv|resume)\b/i.test(description),
    skillOptions = getRecommendedSkillOptions(section);
  try {
    let response = await (0, _messaging.sendToBackground)({ name: "readOracleSkillOptions" });
    response?.options?.length && (skillOptions = response.options)
  } catch {}
  return {
    type: _enums.FIELD_TYPE.LISTBOX,
    label: "Skills",
    required: isSectionRequired(section),
    ...description ? { description: description } : {},
    ...isAdditionalSkillsOnly ? { [ADDITIONAL_SKILLS_ONLY_FLAG]: true } : {},
    $label: titleNode || section,
    $input: section,
    $skillSection: section,
    $skillAddButton: addSkillButton,
    options: skillOptions,
    [SKILLS_RULE_FLAG]: true
  }
}
function buildLanguagesRule(section, titleNode) {
  let addLanguageButton = findAddProfileItemButton(section, "language");
  return {
    type: _enums.FIELD_TYPE.LISTBOX,
    label: "Languages",
    required: false,
    $label: titleNode || section,
    $input: section,
    $languageSection: section,
    $languageAddButton: addLanguageButton,
    options: [],
    [LANGUAGES_RULE_FLAG]: true
  }
}
function createOracleRuleReadContext() {
  return {
    document,
    phoneCountryCodeOptions: new WeakMap,
    staticMultiSelectOptions: new WeakMap
  }
}
async function getRules(readContext) {
  let blockNodes = (0, _xpath.getOrderedNodes)(
      "//apply-flow-block | //quick-apply-flow-block | .//section[contains(@class, 'email-verification')] | .//section[contains(@class, 'quick-apply-flow__content')][.//quick-email-verification-form]",
      document
    ),
    visibleBlocks = Array.from(blockNodes).filter(isElementVisible),
    rules = [];
  for (let block of visibleBlocks) {
    let isQuickApplyBlock = block.tagName?.toLowerCase() === "quick-apply-flow-block" || block.matches?.("quick-apply-flow-block");
    if (block.matches?.("section[class*='email-verification'], section.quick-apply-flow__content")) {
      let emailInputs = (0, _xpath.getOrderedNodes)(FIELD_XPATH, block),
        emailRules = [];
      for (let emailInput of emailInputs) {
        let emailRule = await extractInputRule(emailInput, readContext);
        emailRule && emailRules.push(emailRule)
      }
      console.info("[OracleCloud][Rules] email-section", {
        inputCount: emailInputs.length,
        ruleCount: emailRules.length,
        types: emailRules.map(emailFieldRule => emailFieldRule.type)
      }),
        rules.push(...emailRules);
      continue
    }
    let titleNode = (0, _xpath.getFirstOrderedNode)(
        ".//*[contains(@class, 'apply-flow-block__header')]/apply-flow-block-title/h3 | .//*[contains(@class, 'apply-flow-block__header')]/apply-flow-block-title/h2 | .//quick-apply-flow-block-title//h2 | .//quick-apply-flow-block-title//h3",
        block
      ),
      agreementsRow = (0, _xpath.getFirstOrderedNode)(
          ".//*[contains(@class, 'apply-flow-agreements__row')]",
          block
        )
        || isQuickApplyBlock
          && (0, _xpath.getFirstOrderedNode)(
            `.//*[contains(concat(' ', normalize-space(@class), ' '), ' input-row ')]
        [.//input[@type='checkbox'] and .//label[
          contains(@class, 'apply-flow-input-checkbox') or contains(@class, 'input-row__label')
        ]]`,
            block
          ),
      title = titleNode?.textContent?.trim();
    if ((0, _lodashEs.isEmpty)(title) && !agreementsRow) continue;
    if (isQuickApplyBlock && (isOracleEducationSectionHeader(title) || isOracleEmploymentSectionHeader(title))) {
      let isEducation = isOracleEducationSectionHeader(title),
        recordRule = await getRecordSectionRule(
          block,
          isEducation ? _enums.FIELD_TYPE.EDUCATION : _enums.FIELD_TYPE.EMPLOYMENT,
          isEducation ? "Education" : "Experience"
        );
      rules.push({ ...recordRule, $quickRecordRoot: block });
      continue
    }
    let timelineContainer = (0, _xpath.getFirstOrderedNode)(
      ".//div[contains(@class, 'apply-flow-block--work-and-education-timeline')]",
      block
    );
    if (timelineContainer) {
      let timelineWorkRule = await addAndGetWorkRules(true, block);
      timelineWorkRule && rules.push(timelineWorkRule);
      let timelineEducationRule = await addAndGetEduRules(true, block);
      timelineEducationRule && rules.push(timelineEducationRule);
      continue
    }
    if (isOracleEducationSectionHeader(title) && !isEducationQuestionBlock(block)) {
      let educationRule = await addAndGetEduRules(true, block);
      educationRule && rules.push(educationRule);
      continue
    }
    if (isOracleEmploymentSectionHeader(title)) {
      let workRule = await addAndGetWorkRules(true, block);
      workRule && rules.push(workRule);
      continue
    }
    if (isOracleLanguagesSectionHeader(title)) {
      rules.push(buildLanguagesRule(block, titleNode));
      continue
    }
    if (isOracleSkillsSectionHeader(title)) {
      rules.push(await buildSkillsRule(block, titleNode));
      continue
    } else {
      let blockInputs = (0, _xpath.getOrderedNodes)(FIELD_XPATH, block);
      for (let blockInput of blockInputs) {
        let blockRule = await extractInputRule(blockInput, readContext);
        blockRule && rules.push((0, _questionLabel.qualifyOracleResponseRule)(blockRule, block))
      }
    }
  }
  let uniqueRules = rules.filter((candidateRule, candidateIndex, allRules) => candidateRule.label
      && (candidateRule.$quickRecordRoot
        || candidateIndex === allRules.findIndex(otherRule => otherRule.label === candidateRule.label))),
    hasPhoneCountryCode = uniqueRules.some(dedupedRule => dedupedRule.label === PHONE_COUNTRY_CODE_LABEL);
  return uniqueRules.map(outputRule => hasPhoneCountryCode
    && outputRule.type === _enums.FIELD_TYPE.TEXT
    && "phone number" === normalizeText(outputRule.label).replace(/\*/g, "").toLowerCase()
    ? { ...outputRule, description: PHONE_NUMBER_DESCRIPTION }
    : outputRule)
}
function readInputRule(input) {
  let fieldType;
  let inputRow = (0, _xpath.getFirstOrderedNode)(
      './ancestor-or-self::*[(self::div or self::label) and contains(@class, "input-row")]',
      input
    ),
    labelSpan = inputRow
      ? (0, _xpath.getFirstOrderedNode)(
        `.//label[contains(@class, "input-row__label")]//span[contains(@class, "input-row__linebreak")] |
       .//label[contains(@class, "input-row__label")]//span[contains(@class, "input-row__label-text")] |
       .//label[contains(@class, "apply-flow-input-checkbox")]//span[contains(@class, "apply-flow-input-checkbox__label")] |
       self::label[contains(@class, "input-row")]//span[contains(@class, "apply-flow-input-checkbox__label")]`,
        inputRow
      )
      : null,
    selectContainer = (0, _xpath.getFirstOrderedNode)(
      './ancestor::div[contains(@class, "cx-select-container")]',
      input
    ),
    selectFieldLabel = selectContainer
      ? (0, _xpath.getFirstOrderedNode)(
        './/span[contains(@class, "input-field__label")]',
        selectContainer
      )
      : null,
    isRequired = !!(inputRow
        && (0, _xpath.getFirstOrderedNode)(
          `./form-element-label/label/span[contains(@class, "input-row__label--required-star")] |
       .//span[contains(@class, "cx-select__label--required")]`,
          inputRow
        ))
      || input.hasAttribute?.("required")
      || "true" === input.getAttribute("aria-required");
  if (!isRuleInputVisible(input)) return null;
  let isPhoneCountryCode = (0, _answer.isOraclePhoneCountryCodeField)(input.id || input.getAttribute("id") || input.getAttribute("name"))
    || "country code" === normalizeText(selectFieldLabel?.textContent).toLowerCase();
  if (isPhoneCountryCode)
    return {
      type: _enums.FIELD_TYPE.SELECT,
      label: PHONE_COUNTRY_CODE_LABEL,
      required: !!isRequired,
      $input: input,
      $label: selectFieldLabel || labelSpan || input,
      options: []
    };
  if (!labelSpan) return null;
  let labelText = labelSpan?.textContent?.replace(/[\n\r*]/g, "").trim();
  if (selectFieldLabel && selectFieldLabel?.textContent?.trim() === "Country code") return null;
  if (isPillsContainer(input) && (fieldType = _enums.FIELD_TYPE.LISTBOX),
    "TEXTAREA" === input.tagName && (fieldType = _enums.FIELD_TYPE.TEXT),
    "INPUT" === input.tagName) {
    if ("file" === input.getAttribute("type")) return null;
    fieldType = ["checkbox", "radio"].includes(input.getAttribute("type")) ? _enums.FIELD_TYPE.CHECKBOX : _enums.FIELD_TYPE.TEXT
  }
  ("combobox" === input.getAttribute("role")
      || input.className.includes("cx-select-input")
      || input.className.includes("oj-searchselect-input"))
    && (fieldType = _enums.FIELD_TYPE.SELECT),
    input.className.includes("input-row--radiogroup") && (fieldType = _enums.FIELD_TYPE.RADIOGROUP),
    input.className.includes("datepicker-row") && (fieldType = _enums.FIELD_TYPE.DATE);
  let siblingCheckboxLabel = (0, _xpath.getFirstOrderedNode)(
    `./following-sibling::label[contains(@class, "apply-flow-input-checkbox")] |
      ./following-sibling::span[contains(@class, "apply-flow-input-checkbox")]`,
    input
  );
  if (siblingCheckboxLabel?.textContent?.trim()) {
    let siblingLabelText = siblingCheckboxLabel.textContent.trim();
    isEthnicityLabel(labelText || "") || (labelText = siblingLabelText)
  }
  if ((0, _lodashEs.isEmpty)(labelText)) return null;
  if (fieldType == _enums.FIELD_TYPE.DATE)
    return {
      type: _enums.FIELD_TYPE.DATE,
      label: labelText,
      required: !!isRequired || (0, _answer.isOracleLinkRule)({ label: labelText }),
      $input: input,
      $label: labelSpan,
      description: "Month / Day / Year"
    };
  if (fieldType == _enums.FIELD_TYPE.RADIOGROUP) {
    let choiceLabels = getChoiceLabels(input),
      choiceInputs = getChoiceInputs(input, choiceLabels),
      choiceOptions = getLabelTexts(choiceLabels),
      isCheckboxGroup = choiceInputs.length > 0
        && choiceInputs.length === choiceLabels.length
        && choiceInputs.every(choiceInput => "checkbox" === choiceInput.type && choiceInput.closest?.(".input-row") === input);
    return isRaceQuestionLabel(labelText) || isCheckboxGroup
      ? {
        type: _enums.FIELD_TYPE.CHECKBOX,
        label: labelText,
        required: !!isRequired || (0, _answer.isOracleLinkRule)({ label: labelText }),
        $input: input,
        $label: labelSpan,
        $checkboxs: choiceInputs,
        options: choiceOptions
      }
      : {
        type: _enums.FIELD_TYPE.RADIOGROUP,
        label: labelText,
        required: !!isRequired || (0, _answer.isOracleLinkRule)({ label: labelText }),
        $input: input,
        $label: labelSpan,
        options: choiceOptions
      }
  }
  if (fieldType == _enums.FIELD_TYPE.CHECKBOX) {
    let checkboxText = siblingCheckboxLabel?.textContent?.replace(/[\n\r*]/g, "").trim() || labelText,
      isMarketingConsent = !isRequired
        && /^(?:I agree to receive (?:updates about new job opportunities|marketing communications|job campaign communications|recruiting and job opportunity related marketing communications|e-mail updates on any new job offers published by the Eni Group)\.?|I agree to be included in DNV's Talent Pool to be considered for and be contacted about future career opportunities and to receive \(as defined by you in your system preferences\) automated Job Alerts \(in accordance with the Data Retention & Talent Pool section of our Privacy Statement\)\.)$/i.test(labelText.replace(/\s+/g, " ").trim());
    return {
      type: _enums.FIELD_TYPE.CHECKBOX,
      label: labelText,
      required: !!isRequired || (0, _answer.isOracleLinkRule)({ label: labelText }),
      $checkboxs: [input],
      $input: input,
      $label: labelSpan,
      options: isMarketingConsent ? ["Yes", "No"] : checkboxText ? [checkboxText] : []
    }
  }
  if (fieldType === _enums.FIELD_TYPE.TEXT)
    return {
      type: _enums.FIELD_TYPE.TEXT,
      label: labelText,
      required: !!isRequired || (0, _answer.isOracleLinkRule)({ label: labelText }),
      $input: input,
      $label: labelSpan
    };
  if (fieldType == _enums.FIELD_TYPE.SELECT)
    return {
      type: _enums.FIELD_TYPE.SELECT,
      label: labelText,
      required: !!isRequired || (0, _answer.isOracleLinkRule)({ label: labelText }),
      $input: input,
      $label: labelSpan
    };
  if ("SELECT" === input.tagName) {
    let optionNodes = (0, _xpath.getOrderedNodes)(
      './following-sibling::div[contains(@class, "dropdown-container")]//ul[@role="listbox"]/li',
      input
    );
    0 === optionNodes.length && (optionNodes = (0, _xpath.getOrderedNodes)("./option", input));
    let selectOptions = optionNodes.reduce(
      (optionTexts, optionNode) => {
        let optionText = optionNode.textContent?.trim();
        return (0, _lodashEs.isEmpty)(optionText)
          || "— Make a Selection —" === optionText
          || "No Results" === optionText
          || optionTexts.push(optionText),
          optionTexts
      },
      []
    );
    return "State/Province" === labelText && 0 === selectOptions.length && (selectOptions = Object.values(_constants.STATE_MAP)),
      {
        type: _enums.FIELD_TYPE.SELECT,
        label: labelText,
        required: !!isRequired || (0, _answer.isOracleLinkRule)({ label: labelText }),
        $label: labelSpan,
        $input: input,
        options: selectOptions
      }
  }
  if (fieldType === _enums.FIELD_TYPE.LISTBOX) {
    let pillNameNodes = input.querySelectorAll(".cx-select-pill-name"),
      pillOptions = [];
    return pillNameNodes.forEach(
      (pillName, _index) => {
        pillOptions.push(pillName.textContent?.trim())
      },
      []
    ),
      {
        type: _enums.FIELD_TYPE.LISTBOX,
        label: labelText,
        required: !!isRequired || (0, _answer.isOracleLinkRule)({ label: labelText }),
        $label: labelSpan,
        $input: input,
        options: pillOptions
      }
  }
  return null
}
function isSectionRequired(element) {
  let block = element?.closest?.("apply-flow-block, quick-apply-flow-block");
  if (!block) return true;
  let blockTitle = (0, _xpath.getFirstOrderedNode)(
    `${BLOCK_TITLE_XPATH} | .//quick-apply-flow-block-title//h2 | .//quick-apply-flow-block-title//h3`,
    block
  );
  return !blockTitle
    || blockTitle.classList.contains("apply-flow-block__title--required")
    || "true" === blockTitle.getAttribute("aria-required")
    || !!blockTitle.querySelector(".apply-flow-block__title--required-star")
}
async function extractInputRule(input, readContext) {
  let options;
  let baseRule = readInputRule(input);
  if (!baseRule || baseRule.type !== _enums.FIELD_TYPE.SELECT) return baseRule;
  if (baseRule.label === PHONE_COUNTRY_CODE_LABEL) return {
    ...baseRule,
    options: await getPhoneCountryCodeOptions(input, readContext)
  };
  if ("SELECT" === input.tagName) return baseRule;
  let label = baseRule.label;
  if (("US-STANDARD-ORA_GENDER-STANDARD" == input.getAttribute("name")
      || "US-STANDARD-ORA_VETERAN_STATUS-STANDARD" == input.getAttribute("name"))
    && (options = await probeComboboxOptions(input)),
    undefined === options && "combobox" === input.getAttribute("role")) {
    let combobox = input,
      skipReason = getStaticOptionsSkipReason(combobox),
      isStaticCombobox = null === skipReason,
      shouldProbeInvalidSearch = "invalid-search" === skipReason
        && baseRule.required
        && "" === combobox.value
        && !(0, _multiSelect.isOracleMultiSelectInput)(combobox),
      multiSelectOptionsCache = readContext?.document === document && (0, _multiSelect.isOracleMultiSelectInput)(combobox)
        ? readContext.staticMultiSelectOptions
        : undefined,
      cachedOptions = isStaticCombobox && (0, _multiSelect.getOracleMultiSelectValues)(combobox).length > 0
        ? multiSelectOptionsCache?.get(combobox)
        : undefined,
      shouldProbe = (isStaticCombobox || shouldProbeInvalidSearch) && !cachedOptions?.length,
      comboboxOptions = cachedOptions?.length
        ? [...cachedOptions]
        : shouldProbe ? await readStaticComboboxOptions(combobox, shouldProbeInvalidSearch) : [];
    isStaticCombobox
      && shouldProbe
      && comboboxOptions.length > 0
      && false !== combobox.isConnected
      && multiSelectOptionsCache?.set(combobox, [...comboboxOptions]),
      logStaticComboboxOptions(combobox, label, comboboxOptions, shouldProbe, skipReason),
      comboboxOptions.length > 0 && (options = comboboxOptions)
  }
  if ("Degree" === label) {
    let degreeOptions = options?.length ? options : DEGREE_FALLBACK_OPTIONS;
    options = degreeOptions,
      logDegreeOptions(
        input,
        degreeOptions === DEGREE_FALLBACK_OPTIONS ? "fallback" : "live-menu",
        degreeOptions
      )
  }
  return { ...baseRule, options: options }
}
async function getRecordSectionRule(section, recordType, recordLabel) {
  let inputNodes = section ? (0, _xpath.getOrderedNodes)(FIELD_XPATH, section) : [],
    childRules = [];
  if (inputNodes && inputNodes.length > 0)
    for (let inputNode of inputNodes)
      try {
        let childRule = await extractInputRule(inputNode);
        if (childRule && 0 > childRules.findIndex(existingRule => existingRule.label === childRule.label)) {
          if (recordType === _enums.FIELD_TYPE.EDUCATION) {
            let inputName = childRule.$input?.getAttribute?.("name"),
              locationKind = "countryCode" === inputName ? "Country" : "city" === inputName ? "City" : null;
            locationKind
              && (childRule.description = `${locationKind} where the school or university in this education record is located. This is not the applicant's home address.`)
          }
          childRules.push(childRule)
        }
      } catch (error) {
        console.error("Error extracting input:", error)
      }
  else console.warn(`No input elements found for ${recordLabel} section`);
  return {
    type: recordType,
    label: recordLabel,
    required: isSectionRequired(section),
    children: childRules,
    options: [
      ...childRules.map(child => ({
        type: child.type,
        label: child.label,
        required: child.required,
        ...child.description ? { description: child.description } : {},
        options: child.options
      }))
    ]
  }
}
function hasEmploymentFieldKeys(fieldKeys) {
  return fieldKeys.has("employer name") && fieldKeys.has("job title")
}
function hasEducationFieldKeys(fieldKeys) {
  return SCHOOL_FIELD_LABELS.some(schoolLabel => fieldKeys.has(schoolLabel))
      && DEGREE_FIELD_LABELS.some(degreeLabel => fieldKeys.has(degreeLabel))
    || ["native:degreeName", "native:major", "qualification", "subject"].every(nativeKey => fieldKeys.has(nativeKey))
    || ["native:degree-picker", "native:areaOfStudy", "degree", "area of study"].every(pickerKey => fieldKeys.has(pickerKey))
}
function getFieldNameKey(input) {
  let nameKeyMap = {
    educationalEstablishment: "school",
    educator: "school",
    schoolName: "school",
    degree: "degree",
    major: "major",
    educationLevel: "education level",
    employerName: "employer name",
    jobTitle: "job title"
  };
  return nameKeyMap[input?.getAttribute?.("name") || ""] || ""
}
function getNativeLabelKey(input, label) {
  let inputName = input?.getAttribute?.("name"),
    expectedLabel = "degreeName" === inputName ? "qualification" : "major" === inputName ? "subject" : "";
  return expectedLabel && normalizeText(label).toLowerCase() === expectedLabel ? `native:${inputName}` : ""
}
function getNativePickerKey(input, label) {
  let normalizedLabel = normalizeText(label).toLowerCase();
  return input?.tagName === "INPUT" && "areaOfStudy" === input.getAttribute("name") && "area of study" === normalizedLabel
    ? "native:areaOfStudy"
    : "degree" === normalizedLabel
      && input?.tagName === "UL"
      && input.classList?.contains("cx-select-pills-container")
      && input.closest?.(".profile-item-content--form")
      ? "native:degree-picker"
      : ""
}
function getRuleFieldKeys(sectionRule) {
  return new Set((sectionRule.children || []).flatMap(child => [
      normalizeText(child.label).toLowerCase(),
      getFieldNameKey(child.$input),
      getNativeLabelKey(child.$input, child.label),
      getNativePickerKey(child.$input, child.label)
    ])
    .filter(Boolean))
}
function isEmploymentRuleComplete(sectionRule) {
  return hasEmploymentFieldKeys(getRuleFieldKeys(sectionRule))
}
function isEducationRuleComplete(sectionRule) {
  return hasEducationFieldKeys(getRuleFieldKeys(sectionRule))
}
function findTimelineSection(kind) {
  if (document.querySelector?.("timeline-form-inline input, timeline-form-inline textarea, timeline-form-inline select")) {
    let activeEditor = (0, _timelineForm.getOracleActiveTimelineEditor)(kind);
    if (activeEditor.present) return activeEditor.scope
  }
  let blocks = (0, _xpath.getOrderedNodes)(APPLY_FLOW_BLOCK_XPATH, document),
    matchedSection = null;
  for (let block of blocks) {
    if (!isElementVisible(block)) continue;
    let titleNode = (0, _xpath.getFirstOrderedNode)(BLOCK_TITLE_XPATH, block),
      title = titleNode?.textContent?.trim(),
      isMatch = "education" === kind
        ? isOracleEducationSectionHeader(title) && !isEducationQuestionBlock(block)
        : isOracleEmploymentSectionHeader(title);
    isMatch && (matchedSection = block)
  }
  return matchedSection
}
function getInputRowLabel(input) {
  let inputRow = (0, _xpath.getFirstOrderedNode)(
    './ancestor-or-self::*[(self::div or self::label) and contains(@class, "input-row")]',
    input
  );
  if (!inputRow) return "";
  let labelNode = (0, _xpath.getFirstOrderedNode)(INPUT_ROW_LABEL_XPATH, inputRow);
  return normalizeText(labelNode?.textContent?.replace(/[\n\r*]/g, "")).toLowerCase()
}
function isTimelineSectionReady(section, kind) {
  let fieldKeys = new Set((0, _xpath.getOrderedNodes)(FIELD_XPATH, section)
      .filter(inputNode => false !== inputNode.isConnected && isRuleInputVisible(inputNode))
      .flatMap(visibleInput => [
        getInputRowLabel(visibleInput),
        getFieldNameKey(visibleInput),
        getNativeLabelKey(visibleInput, getInputRowLabel(visibleInput)),
        getNativePickerKey(visibleInput, getInputRowLabel(visibleInput))
      ])
      .filter(Boolean)),
    hasAnchorFields = "education" === kind ? hasEducationFieldKeys(fieldKeys) : hasEmploymentFieldKeys(fieldKeys);
  return !!hasAnchorFields
    && (0, _xpath.getOrderedNodes)(PILLS_LIST_XPATH, section)
      .every(pillsList => {
        if (!isRuleInputVisible(pillsList)) return true;
        let inputRow = pillsList.closest(".input-row"),
          isRequired = "true" === pillsList.getAttribute("aria-required")
            || !!inputRow?.querySelector(".input-row__label--required-star, label.input-row__label--required");
        return !isRequired
          || Array.from(pillsList.querySelectorAll(".cx-select-pill-name"))
            .some(pillName => !!normalizeText(pillName.textContent))
      })
}
function isEducationQuestionBlock(block) {
  if (block.querySelector?.("timeline-form-inline, timeline-form-builder, .profile-item-container, .profile-add-item, "
    + ".apply-flow-block--work-and-education-timeline, .timeline-education-add-button, [id*='timeline-add-education-button']"))
    return false;
  let visibleInputs = (0, _xpath.getOrderedNodes)(FIELD_XPATH, block).filter(inputNode => isRuleInputVisible(inputNode));
  return visibleInputs.length > 0 && !isTimelineSectionReady(block, "education")
}
function isAnchorFieldKey(key, kind) {
  return "experience" === kind
    ? "employer name" === key || "job title" === key
    : SCHOOL_FIELD_LABELS.includes(key) || DEGREE_FIELD_LABELS.includes(key)
}
function areAnchorInputsInSection(sectionRule, section, kind) {
  if (false === section.isConnected) return false;
  let anchorChildren = (sectionRule.children || []).filter(child => "education" === kind && !!getNativePickerKey(child.$input, child.label)
    || isAnchorFieldKey(getFieldNameKey(child.$input), kind)
    || isAnchorFieldKey(normalizeText(child.label).toLowerCase(), kind));
  return anchorChildren.every(anchorChild => {
    let anchorInput = anchorChild.$input;
    if (!anchorInput || false === anchorInput.isConnected) return false;
    if ("function" == typeof section.contains) try {
      return section.contains(anchorInput)
    } catch {
      return false
    }
    return true
  })
}
function logRuleReadiness(kind, diagnostic) {
  console.debug("[OracleCloud][Timeline] rule readiness", {
    kind: kind,
    outcome: diagnostic.outcome,
    trigger: diagnostic.trigger,
    requestedTimeoutMs: diagnostic.requestedTimeoutMs,
    elapsedMs: diagnostic.elapsedMs,
    visibilityState: diagnostic.visibilityState,
    timerDriftMs: diagnostic.timerDriftMs
  })
}
async function waitForTimelineRule(kind) {
  let deadline = Date.now() + TIMELINE_RULES_TIMEOUT_MS,
    rejectedSection = null;
  for (; Date.now() < deadline;) {
    let remainingMs = deadline - Date.now(),
      candidateSection = null,
      checkCount = 0,
      isReady = await (0, _observer.waitForCondition)(() => (candidateSection = findTimelineSection(kind),
        (1 !== (checkCount += 1) || !candidateSection || candidateSection !== rejectedSection)
          && !!candidateSection
          && isTimelineSectionReady(candidateSection, kind)), {
        timeout: remainingMs,
        interval: TIMELINE_RULES_POLL_INTERVAL_MS,
        observeTarget: document.body,
        onDiagnostic: diagnostic => logRuleReadiness(kind, diagnostic)
      });
    if (!isReady) break;
    let section = findTimelineSection(kind);
    if (!section || !isTimelineSectionReady(section, kind)) {
      rejectedSection = section;
      continue
    }
    let sectionRule = await getRecordSectionRule(
        section,
        "education" === kind ? _enums.FIELD_TYPE.EDUCATION : _enums.FIELD_TYPE.EMPLOYMENT,
        "education" === kind ? "Education" : "Experience"
      ),
      isComplete = "education" === kind ? isEducationRuleComplete(sectionRule) : isEmploymentRuleComplete(sectionRule);
    if ("education" === kind) {
      let fieldKeys = getRuleFieldKeys(sectionRule);
      if (!SCHOOL_FIELD_LABELS.some(schoolLabel => fieldKeys.has(schoolLabel))
        && fieldKeys.has("native:degree-picker")
        && fieldKeys.has("native:areaOfStudy"))
        try {
          let savedEducation = await (0, _messaging.sendToBackground)({ name: "readOracleSavedEducation" });
          if (savedEducation?.activeDegreeStudySchema !== true) return null;
          sectionRule.__oracleDegreeStudyOnly = true
        } catch {
          break
        }
    }
    let currentSection = findTimelineSection(kind);
    if (Date.now() < deadline
      && currentSection === section
      && isComplete
      && isTimelineSectionReady(section, kind)
      && areAnchorInputsInSection(sectionRule, section, kind)) return sectionRule;
    rejectedSection = section
  }
  return null
}
function getSubmitButtonText() {
  let nextButton = (0, _xpath.getFirstOrderedNode)('//button[@data-automation-id="pageFooterNextButton"] | //button[@data-automation-id="bottom-navigation-next-button"]'),
    buttonText = nextButton ? nextButton.textContent?.trim() : "";
  return buttonText
}
function normalizeSnapshotText(value) {
  return "string" == typeof value ? value.replace(/\s+/g, " ").trim() : ""
}
function readElementText(element) {
  if (!element) return "";
  if (element.selectedOptions?.length) {
    let selectedText = normalizeSnapshotText(element.selectedOptions[0]?.textContent);
    if (selectedText) return selectedText
  }
  let valueText = normalizeSnapshotText(element.value);
  if (valueText) return valueText;
  let ariaText = normalizeSnapshotText(element.getAttribute?.("aria-valuetext") || element.getAttribute?.("aria-label"));
  return ariaText || normalizeSnapshotText(element.textContent)
}
function isChoiceChecked(element) {
  return element?.checked === true
    || element?.getAttribute?.("aria-checked") === "true"
    || element?.classList?.contains?.("oj-selected") === true
}
function getCheckboxSnapshotValue(rule) {
  let checkboxes = rule.$checkboxs || [rule.$input],
    options = rule.options || [],
    checkedValues = checkboxes.map((checkbox, index) => isChoiceChecked(checkbox)
        ? normalizeSnapshotText(options[index])
          || normalizeSnapshotText(checkbox.closest?.("label")?.textContent)
          || readElementText(checkbox)
        : "")
      .filter(Boolean);
  return checkedValues.length > 0 ? checkedValues.join(", ") : "No"
}
function getRadioSnapshotValue(rule) {
  let radioParent = rule.$radioParent || rule.$input,
    radios = Array.from(radioParent?.querySelectorAll?.('input[type="radio"]') || []),
    options = rule.options || [],
    checkedIndex = radios.findIndex(isChoiceChecked);
  return checkedIndex >= 0
    ? normalizeSnapshotText(options[checkedIndex])
      || normalizeSnapshotText(radios[checkedIndex].closest?.("label")?.textContent)
      || readElementText(radios[checkedIndex])
    : isChoiceChecked(rule.$input) ? readElementText(rule.$input) : ""
}
function getListboxSnapshotValue(rule) {
  let pillSelection = (0, _fieldProgress.readOraclePillSelection)(rule.$input);
  return pillSelection?.committed ? pillSelection.selectedValues.join(", ") : ""
}
function getDateSnapshotValue(rule) {
  let dateInputs = Array.from(rule.$input?.querySelectorAll?.("input, select") || []),
    dateParts = dateInputs.map(readElementText).filter(Boolean);
  return dateParts.length > 0 ? dateParts.join(" / ") : readElementText(rule.$input)
}
function resolveLiveElement(element) {
  if (!element || false !== element.isConnected) return element;
  if (!element.id) return null;
  let ownerDoc = element.ownerDocument || ("undefined" != typeof document ? document : null),
    elementsWithId = Array.from(ownerDoc?.querySelectorAll?.("[id]") || []),
    sameIdElements = elementsWithId.filter(candidate => candidate.id === element.id
      && false !== candidate.isConnected
      && (!element.tagName || candidate.tagName === element.tagName)
      && (!element.getAttribute?.("name") || candidate.getAttribute?.("name") === element.getAttribute("name")));
  return 1 === sameIdElements.length ? sameIdElements[0] : null
}
function getRuleSnapshotValue(rule) {
  return (rule = {
    ...rule,
    $input: resolveLiveElement(rule.$input),
    ...rule.$checkboxs ? { $checkboxs: rule.$checkboxs.map(resolveLiveElement).filter(Boolean) } : {},
    ...rule.$radioParent ? { $radioParent: resolveLiveElement(rule.$radioParent) } : {}
  }).type === _enums.FIELD_TYPE.CHECKBOX
    ? getCheckboxSnapshotValue(rule)
    : rule.type === _enums.FIELD_TYPE.RADIOGROUP
      ? getRadioSnapshotValue(rule)
      : rule.type === _enums.FIELD_TYPE.LISTBOX
        ? getListboxSnapshotValue(rule)
        : rule.type === _enums.FIELD_TYPE.DATE
          ? getDateSnapshotValue(rule)
          : rule.type === _enums.FIELD_TYPE.SELECT && (0, _multiSelect.isOracleMultiSelectInput)(rule.$input)
            ? (0, _multiSelect.getOracleMultiSelectValues)(rule.$input).join(", ")
            : readElementText(rule.$input)
}
function getFormSnapshot(rules = []) {
  let snapshot = {};
  for (let rule of rules)
    rule?.label
      && rule.type !== _enums.FIELD_TYPE.EDUCATION
      && rule.type !== _enums.FIELD_TYPE.EMPLOYMENT
      && (snapshot[rule.label] = getRuleSnapshotValue(rule));
  return snapshot
}
function getCurrentOracleFormSnapshot() {
  let rules = [];
  for (let block of document.querySelectorAll("apply-flow-block, quick-apply-flow-block")) {
    if (!isElementVisible(block)) continue;
    let titleNode = block.querySelector(".apply-flow-block__header h2, .apply-flow-block__header h3, quick-apply-flow-block-title h2, quick-apply-flow-block-title h3"),
      title = normalizeText(titleNode?.textContent);
    if (!(isOracleEducationSectionHeader(title) && !isEducationQuestionBlock(block)
      || isOracleEmploymentSectionHeader(title)))
      for (let inputNode of (0, _xpath.getOrderedNodes)(FIELD_XPATH, block)) {
        let rule = readInputRule(inputNode);
        rule && rules.push((0, _questionLabel.qualifyOracleResponseRule)(rule, block))
      }
  }
  return getFormSnapshot(rules)
}
function getSectionRowSnapshot(sectionRule) {
  let snapshot = {};
  for (let child of sectionRule?.children || [])
    child?.label && (snapshot[child.label] = getRuleSnapshotValue(child));
  return snapshot
}
function isElementVisible(element) {
  if (false === element.isConnected) return false;
  let measuredElement = element.tagName?.toLowerCase() === "quick-apply-flow-block"
        && element.querySelector?.(":scope > .apply-flow-block")
      || element,
    rect = measuredElement.getBoundingClientRect(),
    style = window.getComputedStyle(measuredElement);
  return rect.width > 0 && rect.height > 0 && "none" !== style.display && "hidden" !== style.visibility && "0" !== style.opacity
}
function findEducationBlock() {
  let blocks = (0, _xpath.getOrderedNodes)("//apply-flow-block", document);
  return blocks.find(block => {
      if (!isElementVisible(block)) return false;
      let titleNode = (0, _xpath.getFirstOrderedNode)(
        ".//*[contains(@class, 'apply-flow-block__header')]/apply-flow-block-title/h3 | .//*[contains(@class, 'apply-flow-block__header')]/apply-flow-block-title/h2",
        block
      );
      return isOracleEducationSectionHeader(titleNode?.textContent) && !isEducationQuestionBlock(block)
    })
    || null
}
function hasOracleEducationSection() {
  return !!findEducationBlock()
    || (0, _xpath.getOrderedNodes)(
        "//button[contains(@class, 'timeline-education-add-button') or contains(@id, 'timeline-add-education-button')]",
        document
      )
      .some(isElementVisible)
}
async function getOracleEducationDependentFields(educationRule) {
  if (educationRule.type !== _enums.FIELD_TYPE.EDUCATION) return [];
  let children = educationRule.children || [],
    formSelector = ".profile-item-content--form, timeline-form-builder.timeline-form-dialog__content",
    forms = [...new Set(children.map(child => child.$input?.closest?.(formSelector)).filter(Boolean))];
  if (!forms.length) return [];
  if (1 !== forms.length) return null;
  let form = forms[0];
  if (!form.isConnected || !isElementVisible(form)) return null;
  let anchorChildren = children.filter(child => /^(educationalEstablishment|educator|school|major)$/i.test(child.$input?.getAttribute?.("name") || ""));
  if (anchorChildren.some(anchorChild => !anchorChild.$input?.isConnected || anchorChild.$input.closest(formSelector) !== form)) return null;
  let getInputKey = element => element.getAttribute("name") || element.querySelector("input[name]")?.getAttribute("name") || element.id,
    knownInputKeys = new Set(children.map(child => child.$input && getInputKey(child.$input)).filter(Boolean)),
    dependentRules = [];
  for (let inputNode of (0, _xpath.getOrderedNodes)(FIELD_XPATH, form)) {
    if (children.some(child => child.$input === inputNode) || knownInputKeys.has(getInputKey(inputNode))) continue;
    let rule = await extractInputRule(inputNode);
    if (!(!rule || children.some(child => child.label === rule.label))) {
      if (dependentRules.some(dependentRule => dependentRule.label === rule.label)) return null;
      dependentRules.push(rule)
    }
  }
  return form.isConnected
    && anchorChildren.every(anchorChild => anchorChild.$input?.isConnected && anchorChild.$input.closest(formSelector) === form)
    ? dependentRules
    : null
}
async function getOracleExistingEducationRules() {
  return await (0, _observer.waitForCondition)(() => !!(0, _timelineForm.getOracleActiveTimelineEditor)("education").scope, {
    timeout: TIMELINE_RULES_TIMEOUT_MS,
    interval: TIMELINE_RULES_POLL_INTERVAL_MS,
    observeTarget: document.body
  })
    ? waitForTimelineRule("education")
    : null
}
async function addAndGetEduRules(autoClose = false, section) {
  if (!hasOracleEducationSection()) return null;
  let isRequired = isSectionRequired(section || findEducationBlock() || findTimelineSection("education"));
  if (await (0, _operations.addEducation)() === false) return null;
  let educationRule = await waitForTimelineRule("education");
  if (console.info(
    "[OracleCloud][Education] identity-check",
    JSON.stringify({
      autoClose: autoClose,
      ready: !!educationRule,
      fieldLabels: educationRule?.children?.map(child => child.label) || []
    })
  ),
    educationRule || console.warn("[OracleCloud][Education] timeline rules not ready", { autoClose: autoClose }),
    autoClose) {
    let isClosed = await (0, _operations.cancelEducation)();
    if (!isClosed) throw Error("OracleCloud Education dialog did not close")
  }
  return educationRule ? { ...educationRule, required: isRequired } : null
}
function hasOracleExperienceSection() {
  return !!findTimelineSection("experience")
    || (0, _xpath.getOrderedNodes)(
        "//button[contains(@class, 'timeline-work-add-button') or contains(@id, 'timeline-add-experience-button')]",
        document
      )
      .some(isElementVisible)
}
async function addAndGetWorkRules(autoClose = false, section) {
  if (!hasOracleExperienceSection()) return null;
  let isRequired = isSectionRequired(section || findTimelineSection("experience")),
    employmentDraft = (0, _employmentResume.getOracleEmploymentDraft)();
  if (!employmentDraft && await (0, _operations.addExperience)() === false) return null;
  let employmentRule = await waitForTimelineRule("experience");
  if (employmentDraft && (0, _employmentResume.getOracleEmploymentDraft)() !== employmentDraft) return null;
  if (autoClose && !employmentDraft) {
    let isClosed = await (0, _operations.cancelExperience)();
    if (!isClosed) throw Error("OracleCloud Experience dialog did not close")
  }
  return employmentRule ? { ...employmentRule, required: isRequired } : null
}
async function getPhoneCountryCodeOptions(input, readContext) {
  let resolveInput = () => {
      let inputById = document.getElementById(input.id);
      return inputById?.tagName === "INPUT" ? inputById : false === input.isConnected ? null : input
    },
    optionsCache = readContext?.document === document ? readContext.phoneCountryCodeOptions : undefined,
    initialInput = resolveInput(),
    cachedOptions = initialInput && optionsCache?.get(initialInput);
  if (cachedOptions?.length) return [...cachedOptions];
  let toggleButton = document.getElementById(`${input.id}-toggle-button`),
    wasExpanded = "true" === input.getAttribute("aria-expanded") || toggleButton?.getAttribute("aria-expanded") === "true";
  try {
    for (let attempt = 0; attempt < 4; attempt++) {
      attempt > 0 && await (0, _delay.delay)(250);
      let attemptInput = resolveInput();
      if (!attemptInput) continue;
      let options = await probeComboboxOptions(attemptInput, true);
      if (options.length > 0) return resolveInput() === attemptInput && optionsCache?.set(attemptInput, [...options]),
        options
    }
    return []
  } finally {
    let latestInput = resolveInput(),
      latestToggleButton = document.getElementById(`${input.id}-toggle-button`);
    wasExpanded
      || latestInput?.getAttribute("aria-expanded") !== "true"
        && latestToggleButton?.getAttribute("aria-expanded") !== "true"
      || latestToggleButton?.click()
  }
}
async function readStaticComboboxOptions(input, isInvalidSearch = false) {
  let{ id: inputId, name: inputName, ownerDocument: ownerDoc } = input,
    bindingContainer = isInvalidSearch ? input.closest("[data-bind]") : null,
    dataBind = bindingContainer?.getAttribute("data-bind"),
    toggleButton = isInvalidSearch ? ownerDoc.getElementById(`${inputId}-toggle-button`) : null,
    documentUrl = ownerDoc?.URL,
    isStateUnchanged = () => !!inputId
      && !!inputName
      && !!bindingContainer
      && !!toggleButton
      && input.isConnected
      && input.ownerDocument === ownerDoc
      && ownerDoc.URL === documentUrl
      && ownerDoc.getElementById(inputId) === input
      && ownerDoc.getElementById(`${inputId}-toggle-button`) === toggleButton
      && input.id === inputId
      && input.name === inputName
      && input.closest("[data-bind]") === bindingContainer
      && bindingContainer.getAttribute("data-bind") === dataBind
      && "" === input.value
      && "combobox" === input.getAttribute("role")
      && "false" === input.getAttribute("aria-expanded")
      && "false" === toggleButton.getAttribute("aria-expanded")
      && ![input, bindingContainer, toggleButton].some(element => "true" === element.getAttribute("aria-busy"))
      && "invalid-search" === getStaticOptionsSkipReason(input);
  if (isInvalidSearch && !isStateUnchanged()) return [];
  if ("undefined" != typeof chrome && chrome.runtime?.id) {
    let timeoutId, handleAbort;
    let cancelSignal = (0, _cancellation.getCurrentCancelSignal)();
    if (cancelSignal?.aborted) throw new _cancellation.CancelledError;
    try {
      let response = await new Promise((resolve, reject) => {
        timeoutId = setTimeout(() => resolve({}), 1e3),
          handleAbort = () => reject(new _cancellation.CancelledError),
          cancelSignal?.addEventListener("abort", handleAbort, { once: true }),
          Promise
            .resolve()
            .then(() => (0, _messaging.sendToBackground)({
              name: "readOracleStaticSelectOptions",
              body: {
                id: input.id,
                name: input.name || input.getAttribute("name") || "",
                ...isInvalidSearch ? { blankInvalidCatalog: true } : {}
              }
            }))
            .then(
              resolve,
              reject
            )
      });
      if (cancelSignal?.aborted) throw new _cancellation.CancelledError;
      if ((!isInvalidSearch || isStateUnchanged())
        && Array.isArray(response?.options)
        && response.options.length > 0
        && response.options.every(option => "string" == typeof option && option.trim()))
        return response.options
    } catch (error) {
      if (error instanceof _cancellation.CancelledError) throw error
    } finally {
      clearTimeout(timeoutId),
        handleAbort && cancelSignal?.removeEventListener("abort", handleAbort)
    }
  }
  return isInvalidSearch ? [] : probeComboboxOptions(input, false, 15, true)
}
async function probeComboboxOptions(input, shouldScroll = false, maxAttempts = 10, waitForStable = false) {
  if ("undefined" == typeof document || "function" != typeof document.getElementById) return [];
  let toggleButton = document.getElementById(`${input.id}-toggle-button`);
  if (!toggleButton) return [];
  let wasExpanded = "true" === input.getAttribute("aria-expanded") || "true" === toggleButton.getAttribute("aria-expanded");
  if (waitForStable && (wasExpanded || "true" === input.getAttribute("aria-invalid"))) return [];
  wasExpanded || (toggleButton.click(),
    await new Promise(resolve => setTimeout(resolve, waitForStable ? 50 : 350)));
  try {
    let optionSelectors = ["[role='gridcell']", "[role='option']", "[role='listitem']", "li"],
      optionTexts = new Set,
      previousSnapshot = "",
      stableCount = 0,
      collectOptions = container => {
        for (let selector of optionSelectors) {
          let optionNodes = container.querySelectorAll(selector);
          if (0 !== optionNodes.length) {
            for (let optionNode of optionNodes) {
              let optionText = normalizeText(optionNode.textContent);
              optionText
                && "No Results" !== optionText
                && "— Make a Selection —" !== optionText
                && optionTexts.add(optionText)
            }
            break
          }
        }
      },
      listbox = null;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      if (waitForStable && _cancellation.getCurrentCancelSignal()?.aborted) throw new _cancellation.CancelledError;
      waitForStable && optionTexts.clear();
      let listboxId = input.getAttribute("aria-controls") || toggleButton.getAttribute("aria-controls");
      if ((listbox = listboxId ? document.getElementById(listboxId) : null)
        && "true" !== listbox.getAttribute("aria-busy")
        && collectOptions(listbox),
        !waitForStable && optionTexts.size > 0)
        break;
      if (waitForStable) {
        let snapshot = JSON.stringify([...optionTexts]);
        stableCount = optionTexts.size > 0 && snapshot === previousSnapshot ? stableCount + 1 : 0,
          previousSnapshot = snapshot;
        let isOnlyCurrentValue = 1 === optionTexts.size && normalizeText(input.value) === [...optionTexts][0],
          hasMoreOptions = listbox
            && Array.from(listbox.querySelectorAll("[aria-setsize]"))
              .some(sizedOption => Number(sizedOption.getAttribute("aria-setsize")) > optionTexts.size);
        if (stableCount >= 4 && !isOnlyCurrentValue && !hasMoreOptions) break;
        if (attempt === maxAttempts - 1) return []
      }
      attempt + 1 < maxAttempts && await (0, _delay.delay)(waitForStable ? 50 : 100)
    }
    if (shouldScroll && listbox && optionTexts.size < 200)
      for (let scrollContainer of getScrollableElements(listbox)) {
        let originalScrollTop = scrollContainer.scrollTop,
          maxScrollTop = Math.max(0, scrollContainer.scrollHeight - scrollContainer.clientHeight),
          scrollStep = Math.max(100, Math.floor(.8 * scrollContainer.clientHeight));
        for (let offset = 0; offset <= maxScrollTop; offset += scrollStep)
          scrollContainer.scrollTop = Math.min(offset, maxScrollTop),
            scrollContainer.dispatchEvent(new Event("scroll", { bubbles: true })),
            await (0, _delay.delay)(100),
            collectOptions(listbox);
        maxScrollTop > 0
          && scrollContainer.scrollTop !== maxScrollTop
          && (scrollContainer.scrollTop = maxScrollTop,
            scrollContainer.dispatchEvent(new Event("scroll", { bubbles: true })),
            await (0, _delay.delay)(100),
            collectOptions(listbox)),
          scrollContainer.scrollTop = originalScrollTop,
          scrollContainer.dispatchEvent(new Event("scroll", { bubbles: true }))
      }
    return [...optionTexts]
  } finally {
    wasExpanded || toggleButton.click()
  }
}
function getScrollableElements(root) {
  let candidates = [root, ...Array.from(root.querySelectorAll("*"))];
  return candidates.filter((element, index) => candidates.indexOf(element) === index
    && "number" == typeof element.scrollTop
    && "number" == typeof element.scrollHeight
    && "number" == typeof element.clientHeight
    && element.scrollHeight > element.clientHeight + 20)
}

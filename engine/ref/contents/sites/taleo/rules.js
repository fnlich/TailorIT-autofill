var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getCwsV2CoverLetterTextarea",
    () => getCwsV2CoverLetterTextarea
  ),
  parcelHelpers.export(exports, "getTaleoTypeIndex", () => getTaleoTypeIndex),
  parcelHelpers.export(
    exports,
    "handleDuplicateHardcodeItemLabel",
    () => handleDuplicateHardcodeItemLabel
  ),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "extractInput", () => extractInput),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _executor = require("~contents/crawler/utils/executor"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _utils = require("~utils"),
  _disability = require("./disability"),
  _operations = require("./operations"),
  _registrationForm = require("./registration-form"),
  _sectionOptions = require("./section-options");
function cleanLabelText(text) {
  return text
    .replace(/[\u00a0\u200b-\u200d\ufeff]/g, " ")
    .replace(/[\n\r\u21b5]+/g, " ")
    .replace(
      /\s+/g,
      " "
    )
    .replace(
      /\s*\.\s*required$/i,
      ""
    )
    .replace(
      /\s*required$/i,
      ""
    )
    .trim()
}
function normalizeWhitespace(text) {
  return text
    .replace(/[\u00a0\u200b-\u200d\ufeff]/g, " ")
    .replace(/[\n\r\u21b5]+/g, " ")
    .replace(
      /\s+/g,
      " "
    )
    .trim()
}
function isRequiredField(input, labelElement) {
  let field = input,
    labelText = labelElement?.textContent || "",
    labelTitle = labelElement?.getAttribute("title") || "",
    hasRequiredMarker = !!labelElement?.querySelector("img.mandatory-img")
      || /mandatory/i.test(labelTitle)
      || /\brequired\b/i.test(labelText);
  return !!field.required || "true" === field.getAttribute("aria-required") || hasRequiredMarker
}
function getFieldsetLegendLabel(input) {
  let fieldset = (0, _xpath.getFirstOrderedNode)("./ancestor::fieldset[1]", input);
  return fieldset ? fieldset.querySelector("legend label") || fieldset.querySelector("legend") : null
}
function isFieldsetRequired(input) {
  let legendLabel = getFieldsetLegendLabel(input);
  return !!legendLabel && isRequiredField(input, legendLabel)
}
function isESignatureLanguageSelect(input, label) {
  let inputId = input.id || "",
    inputName = input.getAttribute("name") || "";
  return !!("Select a language" === label
    && (inputId.includes("eSignatureBlock-selectOneMenu_language")
      || inputName.includes("eSignatureBlock-selectOneMenu_language")))
}
function getTextAboveFieldLabel(input) {
  let formGroup = input.closest(".oracletaleocwsv2-form-group-full");
  if (!formGroup) return "";
  let textAboveLabel = formGroup.querySelector(".oracletaleocwsv2-text-above-field-label");
  return cleanLabelText(textAboveLabel?.textContent || "")
}
function isDateTimeSpan(element) {
  return "SPAN" === element.tagName && element.classList.contains("input-date-time")
}
function getDateRole(dateSpan) {
  let identifiers = [
    dateSpan.id,
    dateSpan.getAttribute("name") || "",
    dateSpan.getAttribute("data-id") || "",
    ...Array.from(dateSpan.querySelectorAll("[id], [name]"))
      .flatMap(descendant => [descendant.id || "", descendant.getAttribute("name") || ""])
  ].join(" ");
  return /EndDate/i.test(identifiers)
    ? "end"
    : /BeginDate/i.test(identifiers)
      ? "begin"
      : /graduationDate/i.test(identifiers) ? "graduation" : /startDate/i.test(identifiers) ? "start" : null
}
function labelMatchesDateRole(labelText, dateRole) {
  let normalizedLabel = cleanLabelText(labelText).toLowerCase();
  return "end" === dateRole
    ? /\bend(\s+date)?\b/.test(normalizedLabel) || normalizedLabel.includes("date to")
    : "begin" === dateRole
      ? /\b(begin|start)(\s+date)?\b/.test(normalizedLabel) || normalizedLabel.includes("date from")
      : "graduation" === dateRole ? normalizedLabel.includes("graduation") : /\bstart(\s+date)?\b/.test(normalizedLabel)
}
function getCandidateLabels(container) {
  return Array.from(container.querySelectorAll("label, span.entity-label"))
    .filter(labelElement => labelElement instanceof HTMLElement
      && !isHiddenByMarkup(labelElement)
      && !(0, _utils.isEmpty)(cleanLabelText(labelElement.textContent || "")))
}
function findNearestDateLabel(dateSpan, container, dateRole) {
  let candidateLabels = getCandidateLabels(container);
  if (0 === candidateLabels.length) return null;
  let roleMatchingLabels = null === dateRole
      ? candidateLabels
      : candidateLabels.filter(label => labelMatchesDateRole(label.textContent || "", dateRole)),
    labelPool = roleMatchingLabels.length > 0 ? roleMatchingLabels : candidateLabels,
    precedingLabels = labelPool.filter(label => {
      let position = label.compareDocumentPosition(dateSpan);
      return !!(position & Node.DOCUMENT_POSITION_FOLLOWING)
    });
  if (precedingLabels.length > 0) return precedingLabels[precedingLabels.length - 1];
  let followingLabels = labelPool.filter(label => {
    let position = label.compareDocumentPosition(dateSpan);
    return !!(position & Node.DOCUMENT_POSITION_PRECEDING)
  });
  return followingLabels.length > 0 ? followingLabels[0] : null
}
function getDateSpanLabel(dateSpan) {
  let dateRole = getDateRole(dateSpan),
    containers = Array.from(new Set([dateSpan.parentElement, dateSpan.closest("td"), dateSpan.closest("fieldset")].filter(candidate => candidate instanceof HTMLElement)));
  for (let container of containers) {
    let dateLabel = findNearestDateLabel(dateSpan, container, dateRole);
    if (dateLabel) return dateLabel
  }
  return (0, _xpath.getFirstOrderedNode)(
      './ancestor::td[1]//*[self::label or (self::span and contains(@class, "entity-label"))][1]',
      dateSpan
    )
    || (0, _xpath.getFirstOrderedNode)(
      './ancestor::fieldset[1]//*[self::label or (self::span and contains(@class, "entity-label"))][1]',
      dateSpan
    )
}
function getDateSpanValue(dateSpan) {
  let displayElement = dateSpan.querySelector(".input-date-time-text") || dateSpan.querySelector('[id$=".display"]') || dateSpan,
    displayText = cleanLabelText(displayElement.textContent || "");
  return displayText && "not specified" !== displayText.toLowerCase() ? displayText : ""
}
function buildDateSpanRule(dateSpan) {
  if (!isDateTimeSpan(dateSpan)) return null;
  let labelElement = getDateSpanLabel(dateSpan),
    labelText = cleanLabelText(labelElement?.textContent || "");
  return (0, _utils.isEmpty)(labelText)
    ? null
    : {
      type: _enums.FIELD_TYPE.DATE,
      label: labelText,
      required: isRequiredField(dateSpan, labelElement),
      $label: labelElement,
      $input: dateSpan
    }
}
function appendDateSpanRules(rules, section) {
  let dateSpans = Array.from(section.querySelectorAll("span.input-date-time"))
    .filter(element => element instanceof HTMLElement);
  for (let dateSpan of dateSpans) {
    let labelElement = getDateSpanLabel(dateSpan),
      labelText = cleanLabelText(labelElement?.textContent || ""),
      dateRole = getDateRole(dateSpan);
    if (!dateRole
      && !/\b(begin|start|end|graduation)(\s+date)?\b/i.test(labelText)
      && !/\bdate\s+(from|to)\b/i.test(labelText))
      continue;
    let dateRule = buildDateSpanRule(dateSpan);
    dateRule && (rules.some(existingRule => getRuleKey(existingRule) === getRuleKey(dateRule)) || rules.push(dateRule))
  }
}
function getDatePlaceholderFormat(input) {
  let placeholder = input.getAttribute("placeholder")?.trim();
  if (placeholder && /[MDY]/i.test(placeholder)) return placeholder
}
function isDateInput(input) {
  if (!(input instanceof HTMLInputElement)) return false;
  let inputType = (input.getAttribute("type") || "").toLowerCase(),
    placeholder = input.getAttribute("placeholder")?.trim() || "";
  return "date" === inputType
    || input.classList.contains("oracletaleocwsv2-datepicker-trigger")
    || /[MDY]\s*\/\s*[MDY]\s*\/\s*[Y]{2,4}/i.test(placeholder)
}
function getRuleKey(rule) {
  let optionsKey = "options" in rule && Array.isArray(rule.options)
    ? [...rule.options].filter(option => "string" == typeof option).map(normalizeWhitespace).join("|")
    : "";
  return`${rule.type}::${cleanLabelText(rule.label)}::${optionsKey}`
}
function getCheckboxRuleKey(rule) {
  return`${rule.type}::${cleanLabelText(rule.label)}`
}
function mergeCheckboxRules(targetRule, sourceRule) {
  let mergedOptions = Array.from(new Set([...targetRule.options || [], ...sourceRule.options || []])),
    mergedCheckboxes = Array.from(new Set([...targetRule.$checkboxs || [], ...sourceRule.$checkboxs || []]));
  targetRule.options = mergedOptions,
    targetRule.$checkboxs = mergedCheckboxes,
    targetRule.required = targetRule.required || sourceRule.required
}
function addUniqueRule(rules, rule) {
  if (!rule) return;
  if (rule.type === _enums.FIELD_TYPE.CHECKBOX) {
    let existingCheckboxRule = rules.find(candidate => candidate.type === _enums.FIELD_TYPE.CHECKBOX && getCheckboxRuleKey(candidate) === getCheckboxRuleKey(rule));
    if (existingCheckboxRule) {
      mergeCheckboxRules(existingCheckboxRule, rule);
      return
    }
  }
  let ruleKey = getRuleKey(rule),
    isDuplicate = rules.some(existingRule => getRuleKey(existingRule) === ruleKey);
  isDuplicate || rules.push(rule)
}
function getHardcodeConfig(sectionKey) {
  return _operations.TALEO_HARDCODE_CONFIG[sectionKey]
}
function isHiddenByMarkup(element) {
  if (!(element instanceof HTMLElement)) return false;
  let inlineStyle = element.getAttribute("style") || "",
    inputType = element instanceof HTMLInputElement ? element.type.toLowerCase() : "";
  return "hidden" === inputType || /display\s*:\s*none/i.test(inlineStyle) || element.classList.contains("hide")
}
function isRenderedVisible(element) {
  if (!(element instanceof HTMLElement) || isHiddenByMarkup(element)) return false;
  let rect = element.getBoundingClientRect(),
    computedStyle = window.getComputedStyle(element);
  return rect.width > 0 && rect.height > 0 && "none" !== computedStyle.display && "hidden" !== computedStyle.visibility
}
function isVisibleInTree(element) {
  if (!(element instanceof HTMLElement)) return false;
  let current = element;
  for (; current;) {
    if (current.hidden || isHiddenByMarkup(current)) return false;
    let computedStyle = window.getComputedStyle(current);
    if ("none" === computedStyle.display
      || "hidden" === computedStyle.visibility
      || "true" === current.getAttribute("aria-hidden"))
      return false;
    current = current.parentElement
  }
  return true
}
function getRelatedChoiceInputs(input, options = {}) {
  let inputType = input.getAttribute("type") || "checkbox",
    inputName = input.getAttribute("name") || "",
    relatedInputs = [];
  if (inputName
    && (relatedInputs = Array
      .from(document.querySelectorAll(`input[type="${inputType}"]`))
      .filter(element => element instanceof HTMLInputElement)
      .filter(candidate => candidate.getAttribute("name") === inputName && (!!options.allowHidden || isVisibleInTree(candidate)))),
    0 === relatedInputs.length) {
    let inputId = input.getAttribute("id");
    if (!inputId) return [];
    relatedInputs = Array
      .from(document.querySelectorAll(`input[id="${inputId}"]`))
      .filter(element => element instanceof HTMLInputElement)
      .filter(candidate => !!options.allowHidden || isVisibleInTree(candidate))
  }
  return relatedInputs
}
function isInDynamicContentSection(element, sectionType) {
  let containerClass = "education" === sectionType ? "oracletaleocwsv2-dynamic-content-education" : "oracletaleocwsv2-dynamic-content-work";
  return !!element.closest(`div.${containerClass}`)
}
function isCwsV2SectionBlock(element, sectionType) {
  return element instanceof HTMLElement
    && (element.getAttribute("data-type") === sectionType
      || !!isInDynamicContentSection(element, sectionType)
        && !!element.querySelector("input, textarea, select, a.save-edit-trigger, button.save-edit-trigger"))
}
function getSectionWellXpath(sectionType) {
  return "work" === sectionType
    ? ".//div[contains(@class, 'well') and .//input[contains(@name, 'WORK_HISTORY_')] and .//a[contains(@class, 'save-edit-trigger') and @aria-label='Save']]"
    : ".//div[contains(@class, 'well') and (.//input[contains(@name, 'EDUCATION_')] or .//input[contains(@name, 'education_')] or .//select[contains(@name, 'education_')]) and .//a[contains(@class, 'save-edit-trigger') and @aria-label='Save']]"
}
function getDataTypeXpath(sectionType) {
  return`.//div[@data-type='${sectionType}']`
}
function getSectionBlocks(config, typeIndex, sectionType) {
  let snapshotNodes = (0, _xpath.getOrderedNodes)(config.snapshot[typeIndex], document);
  if (2 !== typeIndex) return snapshotNodes;
  let wellNodes = (0, _xpath.getOrderedNodes)(getSectionWellXpath(sectionType), document),
    dataTypeNodes = (0, _xpath.getOrderedNodes)(getDataTypeXpath(sectionType), document);
  return Array.from(new Set([...snapshotNodes, ...wellNodes, ...dataTypeNodes]))
}
function getFormSections() {
  let tableLists = Array.from(document.querySelectorAll("table.tablelist")).filter(isRenderedVisible),
    sections = (0, _xpath.getOrderedNodes)(
        "//div[contains(@id, 'step-') and contains(@class, '-active')]",
        document
      )
      .filter(isRenderedVisible);
  return 0 === sections.length && (sections = Array.from(document.querySelectorAll("form")).filter(isRenderedVisible)),
    {
      sections: sections = Array.from(new Set([...sections, ...tableLists])),
      usingTableListScope: false
    }
}
function getCwsV2CoverLetterTextarea(options = {}) {
  let{ requireVisible: requireVisible = true } = options,
    headings = document.querySelectorAll("h2");
  for (let heading of headings) {
    if (heading.textContent?.trim().toLowerCase() !== "cover letter") continue;
    let sibling = heading.nextElementSibling;
    for (; sibling && "H1" !== sibling.tagName && "H2" !== sibling.tagName;) {
      let textarea = sibling.matches("textarea") ? sibling : sibling.querySelector("textarea");
      if (textarea && (!requireVisible || isVisibleInTree(textarea))) return textarea;
      sibling = sibling.nextElementSibling
    }
  }
  return null
}
function getTaleoTypeIndex() {
  for (let sectionKey of Object.keys(_operations.TALEO_HARDCODE_CONFIG)) {
    let config = getHardcodeConfig(sectionKey);
    for (let typeIndex = 0; typeIndex < config.container.length; typeIndex++) {
      let container = (0, _xpath.getFirstOrderedNode)(config.container[typeIndex]);
      if (container) return typeIndex
    }
  }
  return 0
}
async function clickAddButton(container, addButtonXpath, clickCount) {
  if (clickCount <= 0) return;
  let addButton = null;
  for (let attempt = 0; attempt < 10; attempt++) {
    let button = (0, _xpath.getFirstOrderedNode)(addButtonXpath, container);
    if (button && "disabled" !== button.getAttribute("disabled")) {
      addButton = button;
      break
    }
    await (0, _executor.delay)(200)
  }
  if (addButton) {
    for (let i = 0; i < clickCount; i++) addButton.click(), await (0, _executor.delay)(800);
    await (0, _executor.delay)(500)
  }
}
async function ensureSectionEntries({ typeIndex: typeIndex }) {
  let educationConfig = getHardcodeConfig("education"),
    educationContainer = (0, _xpath.getFirstOrderedNode)(educationConfig.container[typeIndex]);
  if (educationContainer) {
    let educationEntries = (0, _xpath.getOrderedNodes)(educationConfig.snapshot[typeIndex], educationContainer);
    0 === educationEntries.length
      && (await clickAddButton(educationContainer, educationConfig.addButton[typeIndex], 2 === typeIndex ? 1 : 0),
        await (0, _executor.delay)(2 === typeIndex ? 800 : 200))
  }
  let workConfig = getHardcodeConfig("workExperience"),
    workContainer = (0, _xpath.getFirstOrderedNode)(workConfig.container[typeIndex]);
  if (workContainer) {
    let workEntries = (0, _xpath.getOrderedNodes)(workConfig.snapshot[typeIndex], workContainer);
    0 === workEntries.length
      && (await clickAddButton(workContainer, workConfig.addButton[typeIndex], 2 === typeIndex ? 1 : 0),
        await (0, _executor.delay)(2 === typeIndex ? 800 : 200))
  }
}
function handleDuplicateHardcodeItemLabel(rules) {
  let rulesByLabel = {};
  for (let rule of rules) {
    if (!rulesByLabel[rule.label]) {
      rulesByLabel[rule.label] = rule;
      continue
    }
    let existingRule = rulesByLabel[rule.label];
    if (existingRule.label.toLowerCase().includes("date")
      || existingRule.$input && existingRule.$input.getAttribute("name")?.includes("date")) {
      let isMonthFirst = true;
      existingRule.$input
        && existingRule.$input.getAttribute("name")
        && existingRule.$input.getAttribute("name")?.includes("month")
        ? isMonthFirst = true
        : existingRule.options
          && existingRule.options.length > 0
          && existingRule.options.includes("January")
          && (isMonthFirst = true),
        isMonthFirst
          ? (existingRule.label = existingRule.label + " Month",
            rule.label = rule.label + " Year")
          : (existingRule.label = existingRule.label + " Year",
            rule.label = rule.label + " Month")
    }
  }
}
async function extractRules({ typeIndex: typeIndex, initializeSections: initializeSections = true }) {
  initializeSections && await ensureSectionEntries({ typeIndex: typeIndex });
  let{ sections: sections } = getFormSections(),
    rules = [],
    educationAddButton = null,
    workAddButton = null,
    educationConfig = getHardcodeConfig("education"),
    educationContainer = (0, _xpath.getFirstOrderedNode)(educationConfig.container[typeIndex]);
  educationContainer
    && (educationAddButton = (0, _xpath.getFirstOrderedNode)(educationConfig.addButton[typeIndex], educationContainer));
  let workConfig = getHardcodeConfig("workExperience"),
    workContainer = (0, _xpath.getFirstOrderedNode)(workConfig.container[typeIndex]);
  workContainer && (workAddButton = (0, _xpath.getFirstOrderedNode)(workConfig.addButton[typeIndex], workContainer));
  let workAddButtonWidth = workAddButton ? workAddButton.getBoundingClientRect().width : 0,
    educationAddButtonWidth = educationAddButton ? educationAddButton.getBoundingClientRect().width : 0,
    isEducationAddVisible = 2 === typeIndex && isVisibleInTree(educationAddButton),
    isWorkAddVisible = 2 === typeIndex && isVisibleInTree(workAddButton),
    educationBlocks = getSectionBlocks(educationConfig, typeIndex, "education"),
    educationSections = [...educationBlocks].filter(educationBlock => 2 === typeIndex && isCwsV2SectionBlock(educationBlock, "education")
      || !!educationBlock.querySelector("table")
      || "education" === educationBlock.getAttribute("data-type")),
    workBlocks = getSectionBlocks(workConfig, typeIndex, "work"),
    workSections = [...workBlocks].filter(workBlock => 2 === typeIndex && isCwsV2SectionBlock(workBlock, "work")
      || !!workBlock.querySelector("table")
      || "work" === workBlock.getAttribute("data-type")),
    repeatableSections = [...educationSections, ...workSections],
    eSignatureDateLabel = "Candidate eSignature Date",
    hasESignatureDate = false;
  for (let section of sections) {
    let sectionInputs = (0, _xpath.getOrderedNodes)(".//input | .//textarea | .//select", section);
    for (let sectionInput of sectionInputs) {
      if (repeatableSections.some(repeatableSection => repeatableSection.contains(sectionInput))) continue;
      let sectionRule = await extractInput(sectionInput, { typeIndex: typeIndex });
      if (sectionRule) {
        if (sectionRule.label === eSignatureDateLabel) {
          if (hasESignatureDate) continue;
          hasESignatureDate = true
        }
        addUniqueRule(rules, sectionRule)
      }
    }
  }
  if (0 === rules.length && !educationAddButtonWidth && !workAddButtonWidth) {
    let masterPanels = (0, _xpath.getOrderedNodes)(
      "//span[contains(@id, 'mastercontentpanel') and contains(@class, 'mastercontentpanel')]",
      document
    );
    for (let panel of masterPanels) {
      let panelInputs = (0, _xpath.getOrderedNodes)(".//input | .//textarea | .//select", panel);
      for (let panelInput of panelInputs) {
        let panelRule = await extractInput(panelInput, { typeIndex: typeIndex });
        panelRule?.label.includes("Work Experience") || addUniqueRule(rules, panelRule)
      }
    }
  }
  if (2 === typeIndex) {
    let coverLetterTextarea = getCwsV2CoverLetterTextarea();
    if (coverLetterTextarea
      && !rules.some(existingRule => "$input" in existingRule && existingRule.$input === coverLetterTextarea)) {
      let coverLetterHeading = Array.from(document.querySelectorAll("h2"))
        .find(heading => heading.textContent?.trim().toLowerCase() === "cover letter");
      addUniqueRule(rules, {
        type: _enums.FIELD_TYPE.TEXT,
        label: "Cover Letter",
        required: false,
        $label: coverLetterHeading ?? coverLetterTextarea,
        $input: coverLetterTextarea
      })
    }
  }
  for (let educationSection of educationSections) {
    let educationChildren = [],
      educationInputs = (0, _xpath.getOrderedNodes)(
        1 === typeIndex
          ? ".//input[not(@type='submit') and not(@type='hidden')] | .//textarea | .//select | .//span[contains(@class, 'input-date-time')]"
          : ".//input[not(@type='submit') and not(@type='hidden')] | .//textarea | .//select",
        educationSection
      ),
      educationExtractOptions = isEducationAddVisible && isInDynamicContentSection(educationSection, "education")
        ? { allowHidden: true, allowDisabled: true, typeIndex: typeIndex }
        : { typeIndex: typeIndex };
    for (let educationInput of educationInputs) {
      let educationChild = await extractInput(educationInput, educationExtractOptions);
      educationChild
        && (educationChildren.some(existingEducationChild => getRuleKey(existingEducationChild) === getRuleKey(educationChild))
          || educationChildren.push(educationChild))
    }
    1 === typeIndex && appendDateSpanRules(educationChildren, educationSection),
      handleDuplicateHardcodeItemLabel(educationChildren),
      0 !== educationChildren.length
        && rules.push({
          type: _enums.FIELD_TYPE.EDUCATION,
          label: "Education",
          required: true,
          options: (0, _sectionOptions.mapChildrenToOptions)(educationChildren),
          children: educationChildren
        })
  }
  for (let workSection of workSections) {
    let workChildren = [],
      workInputs = (0, _xpath.getOrderedNodes)(
        1 === typeIndex
          ? ".//input[not(@type='submit') and not(@type='hidden')] | .//textarea | .//select | .//span[contains(@class, 'input-date-time')]"
          : ".//input[not(@type='submit') and not(@type='hidden')] | .//textarea | .//select",
        workSection
      ),
      workExtractOptions = isWorkAddVisible && isInDynamicContentSection(workSection, "work")
        ? { allowHidden: true, allowDisabled: true, typeIndex: typeIndex }
        : { typeIndex: typeIndex };
    for (let workInput of workInputs) {
      let workChild = await extractInput(workInput, workExtractOptions);
      !(!workChild || workChild.label.includes("Work Experience"))
        && (workChildren.some(existingWorkChild => getRuleKey(existingWorkChild) === getRuleKey(workChild))
          || workChildren.push(workChild))
    }
    1 === typeIndex && appendDateSpanRules(workChildren, workSection),
      handleDuplicateHardcodeItemLabel(workChildren),
      0 !== workChildren.length
        && rules.push({
          type: _enums.FIELD_TYPE.EMPLOYMENT,
          label: "Employment",
          required: true,
          options: (0, _sectionOptions.mapChildrenToOptions)(workChildren),
          children: workChildren
        })
  }
  rules.push(...(0, _disability.getTaleoDisabilityIframeRules)());
  let searchRoots = [document];
  for (let searchRoot of searchRoots) {
    let questionnaireSteps = (0, _xpath.getOrderedNodes)(
      ".//div[contains(@test-id, 'application-step-questionnaire')]",
      searchRoot
    );
    for (let questionnaireStep of questionnaireSteps) {
      let questionInputs = (0, _xpath.getOrderedNodes)(".//input | .//textarea | .//select", questionnaireStep);
      for (let questionInput of questionInputs) {
        let questionRule = await extractInput(questionInput);
        addUniqueRule(rules, questionRule)
      }
    }
  }
  let nextStepButton = (0, _xpath.getFirstOrderedNode)(".//button[@test-id='application-next-step']"),
    saveAndContinueInput = (0, _xpath.getFirstOrderedNode)(".//input[@value='Save and Continue']"),
    submitInput = (0, _xpath.getFirstOrderedNode)(".//input[@value='Submit']"),
    nextButtonText = nextStepButton
      ? nextStepButton.textContent?.trim()
      : saveAndContinueInput ? "Save and Continue" : submitInput ? "Submit" : "";
  return [
    rules.filter(candidateRule => !candidateRule?.label.includes("Work Experience"))
      .reduce(
        (uniqueRules, nextRule) => (addUniqueRule(uniqueRules, nextRule), uniqueRules),
        []
      ),
    nextButtonText
  ]
}
async function extractInput(input, extractOptions = {}) {
  if ((0, _registrationForm.isTaleoCredentialInput)(input)
    || "INPUT" === input.tagName && ["button", "submit", "reset", "image"].includes(input.type)
    || !extractOptions.allowHidden && !isVisibleInTree(input))
    return null;
  if (1 === extractOptions.typeIndex && isDateTimeSpan(input)) return buildDateSpanRule(input);
  let formGroupLabel = (0, _xpath.getFirstOrderedNode)(
      './ancestor::div[contains(@class,"form-group")]//label',
      input
    ),
    forLabel = document.querySelector(`[for="${input.id}"]`),
    cellLabel = (0, _xpath.getFirstOrderedNode)("./ancestor::td[1]//label", input);
  if ("SELECT" === input.tagName
    && input.getAttribute("name")?.toLowerCase().includes("disability")
    && ((formGroupLabel = document.createElement("label")).textContent = "Disability",
      formGroupLabel.setAttribute("for", input.id)),
    "hidden" === input.getAttribute("type")
      || (0, _xpath.getFirstOrderedNode)(
        './ancestor::div[contains(@class, "tds-form-item")]/ancestor::div[contains(@class, "HiddenFields")]',
        input
      )
      || "readonly" === input.getAttribute("readonly")
      || !extractOptions.allowDisabled && input.hasAttribute("disabled"))
    return null;
  if ("agreeCheckbox" === input.id && "checkbox" === input.getAttribute("type")) {
    let agreementHeading = (0, _xpath.getFirstOrderedNode)(
        "./ancestor::div[contains(@class, 'submit-information')]//h3",
        input
      ),
      agreementLabel = agreementHeading?.textContent?.trim() || "";
    return {
      type: _enums.FIELD_TYPE.CHECKBOX,
      label: agreementLabel,
      required: true,
      $label: agreementHeading,
      options: ["I Agree to the Candidate Acknowledgement"],
      $checkboxs: [input]
    }
  }
  if (!formGroupLabel && !forLabel && !cellLabel) return null;
  let labelText = formGroupLabel?.textContent?.trim() || forLabel?.innerText?.trim() || cellLabel?.innerText?.trim() || "";
  labelText = cleanLabelText(labelText);
  let textAboveLabel = getTextAboveFieldLabel(input);
  textAboveLabel
    && ["select one", "please select", "yes/no"].includes(labelText.trim().toLowerCase())
    && (labelText = textAboveLabel);
  let labelElement = formGroupLabel || forLabel || cellLabel;
  if (isESignatureLanguageSelect(input, labelText)) return null;
  labelElement.getAttribute("for")?.includes("BeginDate")
    ? labelText = "BeginDate " + labelText
    : labelElement.getAttribute("for")?.includes("EndDate")
      ? labelText = "EndDate " + labelText
      : labelElement.getAttribute("for")?.includes("graduationDate") && !labelText.includes("Projected")
        ? labelText = "Graduation Date " + labelText
        : labelElement.getAttribute("for")?.includes("startDate") && (labelText = "StartDate " + labelText);
  let isRequired = isRequiredField(input, labelElement) || isFieldsetRequired(input);
  if ((0, _utils.isEmpty)(labelText)) return null;
  let options = [];
  if ("INPUT" === input.tagName || "TEXTAREA" === input.tagName) {
    if ("file" === input.getAttribute("type")) return null;
    let fieldType = ["checkbox", "radio"].includes(input.getAttribute("type") || "")
      ? _enums.FIELD_TYPE.CHECKBOX
      : isDateInput(input) ? _enums.FIELD_TYPE.DATE : _enums.FIELD_TYPE.TEXT;
    if (fieldType === _enums.FIELD_TYPE.CHECKBOX) {
      let fieldset = (0, _xpath.getFirstOrderedNode)("./ancestor::fieldset[1]", input);
      if (fieldset) {
        let fieldsetInputs = Array.from(fieldset.querySelectorAll(`input[type="${input.getAttribute("type") || "checkbox"}"]`));
        if (fieldsetInputs[0] !== input) return null;
        let legend = fieldset.querySelector("legend"),
          legendText = cleanLabelText((0, _xpath.getExactText)(legend?.textContent || "")),
          checkboxes = fieldsetInputs,
          checkboxOptions = checkboxes.reduce(
            (optionTexts, checkbox) => {
              let optionLabel = document.querySelector(`[for="${checkbox.id}"]`),
                optionText = normalizeWhitespace(optionLabel?.textContent || "");
              return (0, _utils.isEmpty)(optionText) || optionTexts.push(optionText),
                optionTexts
            },
            []
          );
        return {
          type: _enums.FIELD_TYPE.CHECKBOX,
          label: legendText,
          required: !!isRequired,
          $label: legend,
          options: checkboxOptions,
          $checkboxs: checkboxes
        }
      }
      let relatedInputs = getRelatedChoiceInputs(input, extractOptions);
      return relatedInputs[0] !== input
        || 0 === (options = relatedInputs.reduce(
          (relatedTexts, relatedInput) => {
            let relatedLabel = document.querySelector(`[for="${relatedInput.id}"]`),
              relatedText = normalizeWhitespace(relatedLabel?.textContent || "");
            return (0, _utils.isEmpty)(relatedText) || relatedTexts.push(relatedText),
              relatedTexts
          },
          []
        )).length
        ? null
        : {
          type: _enums.FIELD_TYPE.CHECKBOX,
          label: labelText,
          required: !!isRequired,
          $label: labelElement,
          options: options,
          $checkboxs: relatedInputs
        }
    }
    if ("combobox" === input.role) {
      let mouseDownEvent = document.createEvent("MouseEvents");
      mouseDownEvent.initEvent("mousedown", true, true),
        input.dispatchEvent(mouseDownEvent),
        await (0, _executor.delay)(100);
      let listId = input.id + "_list",
        listElement = document.querySelector(`#${listId}`),
        listItems = Array.from(listElement?.children || []);
      return options = listItems.reduce(
        (itemTexts, listItem) => {
          let itemText = listItem.textContent?.trim();
          return (0, _utils.isEmpty)(itemText) || itemTexts.push(itemText),
            itemTexts
        },
        []
      ),
        input.blur(),
        await (0, _executor.delay)(200),
        {
          type: options.length > 0 && "State/Province" !== labelText ? _enums.FIELD_TYPE.DROPDOWN : _enums.FIELD_TYPE.TEXT,
          label: labelText,
          required: !!isRequired,
          $input: input,
          $label: labelElement,
          options: options
        }
    }
    let baseRule = { label: labelText, required: !!isRequired, $label: labelElement, $input: input };
    if (fieldType === _enums.FIELD_TYPE.DATE) {
      let dateRule = {
        ...baseRule,
        type: _enums.FIELD_TYPE.DATE,
        ...getDatePlaceholderFormat(input) ? { description: getDatePlaceholderFormat(input) } : {}
      };
      return dateRule
    }
    let textRule = { ...baseRule, type: _enums.FIELD_TYPE.TEXT };
    return textRule
  }
  if ("SELECT" === input.tagName) {
    let optionNodes = (0, _xpath.getOrderedNodes)("./option", input);
    options = optionNodes.reduce(
      (selectOptions, optionNode) => {
        let optionNodeText = optionNode.textContent?.trim();
        return !(0, _utils.isEmpty)(optionNodeText) && optionNode.getAttribute("value") && selectOptions.push(optionNodeText),
          selectOptions
      },
      []
    );
    let selectRule = {
      type: _enums.FIELD_TYPE.SELECT,
      label: labelText,
      required: !!isRequired,
      $input: input,
      $label: labelElement,
      options: options
    };
    return selectRule
  }
  return null
}
function getCheckboxOptionText(checkbox) {
  let input = checkbox;
  if (input.ownerDocument && input.ownerDocument !== document) return (0, _disability.getDisabilityOptionText)(input);
  if (!input.id) return "";
  let label = document.querySelector(`[for="${input.id}"]`);
  return label?.innerText?.trim() || ""
}
function isCredentialRule(rule) {
  return "$input" in rule
    && !!(rule.$input && !Array.isArray(rule.$input) && (0, _registrationForm.isTaleoCredentialInput)(rule.$input))
}
function getRuleValue(rule) {
  if (rule.type === _enums.FIELD_TYPE.SECTION
    || rule.type === _enums.FIELD_TYPE.EDUCATION
    || rule.type === _enums.FIELD_TYPE.EMPLOYMENT) {
    let sectionValues = {};
    for (let child of rule.children)
      isCredentialRule(child) || (sectionValues[child.label] = getRuleValue(child));
    return sectionValues
  }
  if (rule.type === _enums.FIELD_TYPE.CHECKBOX)
    return rule.$checkboxs.filter(checkbox => checkbox.checked).map(getCheckboxOptionText).filter(Boolean);
  if (rule.type === _enums.FIELD_TYPE.DATE) {
    let dateInput = rule.$input;
    return isDateTimeSpan(dateInput)
      ? getDateSpanValue(dateInput)
      : "value" in dateInput ? dateInput.value ?? dateInput.textContent?.trim() ?? "" : dateInput.textContent?.trim() ?? ""
  }
  if (rule.type === _enums.FIELD_TYPE.SELECT) {
    let select = rule.$input;
    return select.selectedOptions?.[0]?.textContent?.trim() || select.value || ""
  }
  if (rule.type === _enums.FIELD_TYPE.DROPDOWN) {
    let dropdownInput = rule.$input;
    return dropdownInput.value || dropdownInput.getAttribute("value") || dropdownInput.textContent?.trim() || ""
  }
  if ("$input" in rule && rule.$input) {
    let input = rule.$input;
    return input.value ?? input.textContent?.trim() ?? ""
  }
  return ""
}
async function getFormSnapshot(rules) {
  let snapshot = {}, educationValues = [], employmentValues = [];
  for (let rule of rules)
    if (!isCredentialRule(rule)) {
      if (rule.type === _enums.FIELD_TYPE.EDUCATION) {
        educationValues.push(getRuleValue(rule));
        continue
      }
      if (rule.type === _enums.FIELD_TYPE.EMPLOYMENT) {
        employmentValues.push(getRuleValue(rule));
        continue
      }
      snapshot[rule.label] = getRuleValue(rule)
    }
  return { ...snapshot, education: educationValues, employment: employmentValues }
}

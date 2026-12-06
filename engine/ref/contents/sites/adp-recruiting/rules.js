var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "ADP_RECRUITING_PAGER_NEXT_ATTACH",
    () => ADP_RECRUITING_PAGER_NEXT_ATTACH
  ),
  parcelHelpers.export(exports, "getRules", () => getRules),
  parcelHelpers.export(
    exports,
    "isAdpRecruitingVsidRaceRule",
    () => isAdpRecruitingVsidRaceRule
  ),
  parcelHelpers.export(
    exports,
    "hasAdpRecruitingVsidRaceDependency",
    () => hasAdpRecruitingVsidRaceDependency
  ),
  parcelHelpers.export(
    exports,
    "isAdpRecruitingVsidRaceRequiredAfterEthnicity",
    () => isAdpRecruitingVsidRaceRequiredAfterEthnicity
  ),
  parcelHelpers.export(
    exports,
    "partitionAdpRecruitingVsidRaceRules",
    () => partitionAdpRecruitingVsidRaceRules
  ),
  parcelHelpers.export(
    exports,
    "getEnabledAdpRecruitingVsidRaceRule",
    () => getEnabledAdpRecruitingVsidRaceRule
  ),
  parcelHelpers.export(exports, "getEduRules", () => getEduRules),
  parcelHelpers.export(exports, "getExpRules", () => getExpRules),
  parcelHelpers.export(exports, "getSubmitButtonText", () => getSubmitButtonText),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot),
  parcelHelpers.export(exports, "submitHandler", () => submitHandler);
var _dom = require("~contents/methods/dom"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _autofillAnswerPair = require("~utils/autofill-answer-pair"),
  _autofillAnswerPairTracking = require("~contents/sites/autofill-answer-pair-tracking"),
  _url = require("~store/url"),
  _vsidRace = require("../adp-shared/vsid-race"),
  _operations = require("./operations");
let ADP_RECRUITING_PAGER_NEXT_ATTACH = "thePagerDualNext",
  VSID_CONTAINER_SELECTOR = ".vdl-accordian-panel.applicationvsid-main-container, .applicationvsid-main-container",
  FIELD_CONTAINER_XPATH = `
  .//div[contains(@class, "element") and (
    .//label or
    .//*[contains(@class, "mdf-label")]
  )]
  | .//*[contains(@class, "mdf-validated-field") and child::*[contains(@class, "mdf-label")]]
`;
async function getRules(options = {}) {
  let rules = [],
    extractOptions = { splitMultiControl: true, optionCache: options.optionCache },
    employmentRules = await getEmploymentRules(),
    handledElements = new Set;
  employmentRules
    && employmentRules.length > 0
    && (rules.push(...employmentRules),
      employmentRules.forEach(employmentRule => {
        employmentRule.children
          && employmentRule.children.forEach(childRule => {
            "$input" in childRule && childRule.$input && handledElements.add(childRule.$input),
              "$label" in childRule && childRule.$label && handledElements.add(childRule.$label)
          })
      }));
  let fieldContainers = getFieldContainers(document);
  for (let fieldContainer of fieldContainers) {
    if (handledElements.has(fieldContainer)) continue;
    let repeatBlock = fieldContainer.closest('div[id^="_eformrender_repeat_"]');
    if (repeatBlock) {
      let hasEmployerInput = Array.from(fieldContainer.querySelectorAll("input, select, textarea"))
        .some(control => {
          let controlElement = control,
            controlName = controlElement.getAttribute("name") || "";
          return controlName.includes("employer")
        });
      if (hasEmployerInput) continue
    }
    let fieldRule = await getFieldRule(fieldContainer, extractOptions);
    fieldRule && appendRules(rules, fieldRule)
  }
  let questionsContainer = document.querySelector(".quesitions-container, .questions-container");
  if (questionsContainer) {
    let questionBlocks = (0, _xpath.getOrderedNodesSafe)('.//div[contains(@class, "qMainDiv")]', questionsContainer);
    for (let questionBlock of questionBlocks) {
      let questionRules = await getQuestionRules(questionBlock);
      questionRules && rules.push(...questionRules)
    }
  }
  let vsidContainer = getVsidContainer();
  if (vsidContainer) {
    let vsidRules = await getVsidRules(vsidContainer);
    vsidRules && rules.push(...vsidRules)
  }
  return dedupeRules(rules)
}
function dedupeRules(rules) {
  let seenInputs = new Set,
    uniqueRules = rules.filter(rule => {
      let input = rule.$input;
      return !input || !seenInputs.has(input) && (seenInputs.add(input), true)
    }),
    hasTextCity = uniqueRules.some(uniqueRule => /^city$/i.test(uniqueRule.label) && uniqueRule.type === _enums.FIELD_TYPE.TEXT);
  return hasTextCity
    ? uniqueRules.filter(cityRule => !/^city$/i.test(cityRule.label) || cityRule.type === _enums.FIELD_TYPE.TEXT)
    : uniqueRules
}
function findVsidRaceInput(container) {
  return container.querySelector('input#vsidRace, input[aria-label="Race"]')
}
function findVsidEthnicityInput(container) {
  return container.querySelector('input#vsidEthinicity, input[aria-label="Ethnicity"]')
}
let vsidRaceHelpers = (0, _vsidRace.createAdpVsidRaceHelpers)({
    containerSelector: VSID_CONTAINER_SELECTOR,
    findEthnicityInput: findVsidEthnicityInput
  }),
  getVsidContainer = vsidRaceHelpers.getContainer,
  isVsidControlDisabled = vsidRaceHelpers.isControlDisabled,
  isAdpRecruitingVsidRaceRule = vsidRaceHelpers.isRaceRule,
  hasAdpRecruitingVsidRaceDependency = vsidRaceHelpers.hasRaceDependency,
  isAdpRecruitingVsidRaceRequiredAfterEthnicity = vsidRaceHelpers.isRaceRequiredAfterEthnicity,
  partitionAdpRecruitingVsidRaceRules = vsidRaceHelpers.partitionRaceRules;
async function buildVsidRaceRule(container, raceInput = findVsidRaceInput(container)) {
  if (!raceInput) return null;
  let raceLabel = container.querySelector("label#race_vsid_label")
      || Array.from(container.querySelectorAll("label"))
        .find(label => label.textContent?.trim().includes("Race"))
      || null,
    labelText = raceLabel ? getLabelText(raceLabel) : raceInput.getAttribute("aria-label") || "Race";
  if (!labelText) return null;
  let isRequired = !!raceLabel && isLabelRequired(raceLabel),
    optionElements = isVsidControlDisabled(raceInput) ? null : await (0, _operations.getSelectOptionsElement)(raceInput, false),
    options = optionElements ? optionElements.map(optionElement => optionElement.textContent?.trim() || "").filter(Boolean) : [];
  return {
    type: _enums.FIELD_TYPE.SELECT,
    label: labelText,
    required: isRequired,
    $input: raceInput,
    options: options,
    $label: raceLabel || raceInput
  }
}
async function getEnabledAdpRecruitingVsidRaceRule() {
  let container = getVsidContainer();
  if (!container) return null;
  let raceInput = findVsidRaceInput(container);
  return !raceInput || isVsidControlDisabled(raceInput) ? null : await buildVsidRaceRule(container, raceInput)
}
function appendRules(rules, ruleOrRules) {
  if (ruleOrRules) {
    if (Array.isArray(ruleOrRules)) {
      rules.push(...ruleOrRules);
      return
    }
    rules.push(ruleOrRules)
  }
}
async function getEduRules() {
  let sectionChildren = Array.from(document.querySelectorAll("section[data-ui='section']>[data-ui='section-fields']"))
      .flatMap(sectionFields => Array.from(sectionFields?.children).filter(child => child instanceof HTMLElement)),
    rules = [];
  for (let sectionChild of sectionChildren)
    if ("education" === sectionChild.dataset.ui) {
      let educationRules = await getEducationSectionRules(sectionChild);
      educationRules && rules.push(...educationRules)
    }
  return rules
}
async function getExpRules() {
  let rules = [],
    sectionChildren = Array.from(document.querySelectorAll("section[data-ui='section']>[data-ui='section-fields']"))
      .flatMap(sectionFields => Array.from(sectionFields?.children).filter(child => child instanceof HTMLElement));
  for (let sectionChild of sectionChildren)
    if ("experience" === sectionChild.dataset.ui) {
      let experienceRules = await getExperienceSectionRules(sectionChild);
      experienceRules && rules.push(...experienceRules)
    }
  let employmentRules = await getEmploymentRules();
  return employmentRules && employmentRules.length > 0 && rules.push(...employmentRules),
    rules
}
function buildChildOptions(childRules) {
  return childRules.map(childRule => {
    let childOption = { type: String(childRule.type), label: childRule.label };
    if ("options" in childRule && Array.isArray(childRule.options) && childRule.options.length) {
      let stringOptions = Array.from(childRule.options).filter(option => "string" == typeof option);
      return stringOptions.length ? { ...childOption, options: stringOptions } : childOption
    }
    return childOption
  })
}
async function getEducationSectionRules(sectionElement) {
  if ("education" !== sectionElement.dataset.ui) return null;
  let editors = Array.from(sectionElement.querySelectorAll("ul>li [data-ui='editor']"))
    .filter(node => node instanceof HTMLElement);
  if (!editors?.length) return null;
  let rules = [];
  for (let editor of editors) {
    let fieldElements = Array.from(editor.children).filter(child => child instanceof HTMLElement),
      children = [];
    for (let fieldElement of fieldElements) {
      let fieldRule = await getFieldRule(fieldElement);
      fieldRule && appendRules(children, fieldRule)
    }
    children.length
      && rules.push({
        type: _enums.FIELD_TYPE.EDUCATION,
        label: "education",
        children: children,
        options: buildChildOptions(children),
        $input: editor,
        $label: editor,
        required: false
      })
  }
  return rules
}
async function getExperienceSectionRules(sectionElement) {
  if ("experience" !== sectionElement.dataset.ui) return null;
  let editors = Array.from(sectionElement.querySelectorAll("ul>li [data-ui='editor']"))
    .filter(node => node instanceof HTMLElement);
  if (!editors?.length) return null;
  let rules = [];
  for (let editor of editors) {
    let fieldElements = Array.from(editor.children).filter(child => child instanceof HTMLElement),
      children = [];
    for (let fieldElement of fieldElements) {
      let fieldRule = await getFieldRule(fieldElement);
      fieldRule && appendRules(children, fieldRule)
    }
    children.length
      && rules.push({
        type: _enums.FIELD_TYPE.EMPLOYMENT,
        label: "experience",
        children: children,
        options: buildChildOptions(children),
        $input: editor,
        $label: editor,
        required: false
      })
  }
  return rules
}
async function getFieldRule(fieldElement, extractOptions = {}) {
  return fieldElement instanceof HTMLElement
    ? isElementVisible(fieldElement)
      ? getCheckableRules(fieldElement)
        || await getDropdownRule(fieldElement)
        || (extractOptions.splitMultiControl ? await getMultiControlRules(fieldElement, extractOptions) : null)
        || await getDijitSelectRule(fieldElement, extractOptions)
        || getNativeSelectRule(fieldElement)
        || getTextRule(fieldElement)
      : (console.debug("[ADP Recruiting extraction] skipped hidden normal field"),
        null)
    : null
}
function getCheckableRules(fieldElement) {
  let label = fieldElement.querySelector("label");
  if (!label) return null;
  let checkableInputs = (0, _xpath.getOrderedNodesSafe)(".//input[@type='checkbox' or @type='radio']", fieldElement);
  if (!checkableInputs.length) return null;
  let inputGroups = groupCheckableInputs(checkableInputs),
    rules = [];
  for (let group of inputGroups) {
    let options = group.inputs.map(getCheckableOptionLabel).filter(Boolean);
    if (!options.length) continue;
    let groupLabel = resolveCheckableGroupLabel(fieldElement, getLabelText(label), options, group.inputs[0], label);
    if (!groupLabel) continue;
    let isRequired = isCheckableGroupRequired(fieldElement, label, group.inputs);
    "radio" === group.kind
      ? rules.push({
        type: _enums.FIELD_TYPE.RADIOGROUP,
        label: groupLabel,
        required: isRequired,
        options: options,
        $radios: group.inputs,
        $input: group.inputs[0],
        $label: fieldElement,
        $radioParent: fieldElement
      })
      : rules.push({
        type: _enums.FIELD_TYPE.CHECKBOX,
        label: groupLabel,
        required: isRequired,
        $checkboxs: group.inputs,
        options: options,
        $input: group.inputs[0],
        $label: fieldElement
      })
  }
  return rules.length > 0 ? rules : null
}
function groupCheckableInputs(inputs) {
  let groups = [], radiosByName = new Map, checkboxes = [];
  for (let radios of (inputs.forEach((input, index) => {
    let inputType = (input.getAttribute("type") || input.type || "").toLowerCase();
    if ("radio" === inputType) {
      let radioName = input.getAttribute("name") || input.name || `__radio_${index}`;
      radiosByName.has(radioName) || radiosByName.set(radioName, []),
        radiosByName.get(radioName)?.push(input);
      return
    }
    checkboxes.push(input)
  }),
    radiosByName.values()))
    groups.push({ kind: "radio", inputs: radios });
  return checkboxes.length > 0 && groups.push({ kind: "checkbox", inputs: checkboxes }),
    groups.sort((groupA, groupB) => inputs.indexOf(groupA.inputs[0]) - inputs.indexOf(groupB.inputs[0]))
}
function getCheckableOptionLabel(input) {
  let label = (0, _xpath.getFirstOrderedNodeSafe)("./ancestor-or-self::label", input);
  return label?.textContent?.trim() || ""
}
function isCheckableGroupRequired(fieldElement, label, inputs) {
  return label.classList.contains("required")
    || !!fieldElement.querySelector(".mdf-required-indicator")
    || inputs.some(input => input.hasAttribute("required") || "true" === input.getAttribute("aria-required"))
}
function resolveCheckableGroupLabel(fieldElement, labelText, optionLabels, firstInput = fieldElement.querySelector('input[type="checkbox"], input[type="radio"]'), label) {
  let normalizedOptionLabels = optionLabels.map(optionLabel => normalizeText(optionLabel)).filter(Boolean),
    normalizedLabelText = normalizeText(labelText);
  if (normalizedLabelText
    && !normalizedOptionLabels.includes(normalizedLabelText)
    && label
    && !label.querySelector('input[type="checkbox"], input[type="radio"]'))
    return labelText;
  let questionTextSelectors = [
      "legend", "h1, h2, h3, h4, h5, h6", ".preamble", ".bold", ".qLabel", '[class*="question"]',
      '[class*="Question"]', '[class*="title"]', '[class*="Title"]', "p"
    ],
    bestCandidate = null,
    visitedElements = new Set;
  for (let selector of questionTextSelectors) {
    let candidates = Array.from(fieldElement.querySelectorAll(selector));
    for (let candidate of candidates) {
      if (visitedElements.has(candidate)
        || (visitedElements.add(candidate),
          candidate.closest("label") || candidate.querySelector('input[type="checkbox"], input[type="radio"]')))
        continue;
      if (firstInput) {
        let position = candidate.compareDocumentPosition(firstInput),
          isBeforeInput = candidate.contains(firstInput) || !!(position & Node.DOCUMENT_POSITION_FOLLOWING);
        if (!isBeforeInput) continue
      }
      let candidateText = getLabelText(candidate),
        normalizedCandidateText = normalizeText(candidateText);
      normalizedCandidateText
        && !normalizedOptionLabels.includes(normalizedCandidateText)
        && (!bestCandidate || bestCandidate.compareDocumentPosition(candidate) & Node.DOCUMENT_POSITION_FOLLOWING)
        && (bestCandidate = candidate)
    }
  }
  if (bestCandidate) return getLabelText(bestCandidate);
  let precedingText = findPrecedingQuestionText(fieldElement, firstInput);
  return precedingText || labelText
}
function findPrecedingQuestionText(fieldElement, firstInput) {
  if (!firstInput) return "";
  let walker = document.createTreeWalker(fieldElement, NodeFilter.SHOW_ELEMENT),
    currentNode = walker.currentNode;
  for (; currentNode && currentNode !== firstInput;) {
    let element = currentNode;
    if (element !== fieldElement
      && !element.closest("label")
      && !element.querySelector('input[type="checkbox"], input[type="radio"]')) {
      let text = getLabelText(element);
      if (text && normalizeText(text).length > 8) return text
    }
    currentNode = walker.nextNode()
  }
  return ""
}
function normalizeText(text) {
  return text.replace(/\s+/g, " ").replace(/[\u200B-\u200D\uFEFF]/g, "").trim().toLowerCase()
}
async function getDropdownRule(sectionElement) {
  let label = findFieldLabel(sectionElement),
    labelText = getLabelText(label);
  if (!labelText) return null;
  let isRequired = isLabelRequired(label),
    inputId = label.getAttribute("for") || label.getAttribute("id"),
    selectInput = (0, _xpath.getFirstOrderedNodeSafe)(
      `.//*[@aria-labelledby="${inputId}"]
  | .//*[contains(@class, "vdl-dropdown-list__input-container")]
  | .//*[contains(@class, "MDFSelectBox__input-container")]//*[contains(@class, "MDFSelectBox__input")]`,
      sectionElement
    );
  if (!selectInput) return null;
  let optionElements = await (0, _operations.getSelectOptionsElement)(selectInput);
  if (!optionElements)
    return console.error(
      "No options element found for select input:",
      labelText,
      "inputId:",
      inputId,
      "sectionElement:",
      sectionElement
    ),
      null;
  let options = optionElements.map(optionElement => {
    let optionText = optionElement.textContent?.trim();
    return optionText || null
  });
  return {
    type: _enums.FIELD_TYPE.SELECT,
    label: labelText,
    required: isRequired,
    $input: selectInput,
    options: options,
    $label: label
  }
}
async function getCachedDijitSelectOptions(selectTable, extractOptions = {}) {
  let cachedOptions = extractOptions.optionCache?.get(selectTable);
  if (cachedOptions && hasMeaningfulOptions(cachedOptions)) return cachedOptions;
  let options = await readDijitSelectOptions(selectTable);
  return hasMeaningfulOptions(options)
    ? extractOptions.optionCache?.set(selectTable, options)
    : extractOptions.optionCache?.delete(selectTable),
    options
}
function hasMeaningfulOptions(options) {
  return options.some(option => {
    let normalizedOption = normalizeText(option || "");
    return normalizedOption.length > 0
      && !/^[\s\u2014\u2013-]*(?:please\s+(?:specify|select)|select(?:\s+an?\s+option)?|day|month|year)[\s\u2014\u2013-]*$/i.test(normalizedOption)
  })
}
async function readDijitSelectOptions(selectTable) {
  let selectId = selectTable.getAttribute("id");
  try {
    "true" !== selectTable.getAttribute("aria-expanded") && (0, _dom.triggerEvents)(selectTable, ["mousedown"]),
      await (0, _delay.delay)(100);
    let previousSignature = "";
    for (let attempt = 0; attempt < 30 && false !== selectTable.isConnected; attempt++) {
      let optionNodes = (0, _xpath.getOrderedNodesSafe)(
        `.//table[@aria-labelledby="${selectId}"]/tbody/tr/td[contains(@class, "dijitMenuItemLabel")]/span[@class="label"]`,
        document
      );
      0 === optionNodes.length
        && (optionNodes = (0, _xpath.getOrderedNodesSafe)(
          `.//table[@aria-labelledby="${selectId}"]/tbody/tr/td[contains(@class, "dijitMenuItemLabel")]`,
          document
        ));
      let options = optionNodes.map(optionNode => optionNode.textContent?.trim() || null),
        signature = hasMeaningfulOptions(options) ? JSON.stringify(options) : "";
      if (signature && signature === previousSignature) return options;
      previousSignature = signature,
        !signature
          && attempt > 0
          && attempt % 5 == 0
          && ("true" === selectTable.getAttribute("aria-expanded")
            && (0, _dom.triggerEvents)(selectTable, ["mousedown", "mouseup"]),
            (0, _dom.triggerEvents)(selectTable, ["mousedown"])),
        await (0, _delay.delay)(50)
    }
    return []
  } finally {
    "true" === selectTable.getAttribute("aria-expanded")
      && ((0, _dom.triggerEvents)(selectTable, ["mousedown", "mouseup"]),
        await (0, _delay.delay)(50))
  }
}
let DASH_WRAPPED_TEXT_REGEX = /^[\s\u200B\u2014\u2013-]+(.+?)[\s\u200B\u2014\u2013-]+$/;
function getDijitSelectPartLabel(selectTable, options, index) {
  let selectId = selectTable.getAttribute("id"),
    firstMenuItemText = selectId
      ? document.querySelector(`table[aria-labelledby="${selectId}"] td.dijitMenuItemLabel`)?.textContent?.trim()
      : "",
    placeholderText = [firstMenuItemText, options[0]].map(text => text?.match(DASH_WRAPPED_TEXT_REGEX)?.[1]?.trim())
      .find(Boolean);
  if (placeholderText) return placeholderText;
  let hiddenInputName = selectTable.querySelector('input[type="hidden"][name]')?.name?.replace(/^_+/, "");
  return hiddenInputName || String(index + 1)
}
async function getDijitSelectRule(fieldElement, extractOptions = {}) {
  let label = findFieldLabel(fieldElement),
    labelText = getLabelText(label);
  if (!labelText) return null;
  let isRequired = isLabelRequired(label),
    selectTable = findDijitSelects(fieldElement).find(table => getOwningFieldLabel(table, fieldElement) === label);
  if (!selectTable) return null;
  let isStateField = /^State(\s|\/|$)/i.test(labelText),
    options = isStateField ? [] : await getCachedDijitSelectOptions(selectTable, extractOptions);
  return {
    type: _enums.FIELD_TYPE.SELECT,
    label: labelText,
    required: isRequired,
    $input: selectTable,
    options: options,
    $label: label
  }
}
let TEXT_INPUT_SELECTOR = 'input:not([type]), input[type="text"], input[type="email"], input[type="tel"], input[type="number"], textarea';
function isFieldContainer(element) {
  let className = String(element.className || "");
  return className.includes("mdf-validated-field")
    ? Array.from(element.children).some(child => String(child.className || "").includes("mdf-label"))
    : className.includes("element") && !!findFieldLabel(element)
}
function getOwningFieldLabel(control, rootElement) {
  let ancestor = control.parentElement;
  for (; ancestor;) {
    if (ancestor === rootElement || isFieldContainer(ancestor)) return findFieldLabel(ancestor);
    ancestor = ancestor.parentElement
  }
  return null
}
function getFieldControls(fieldElement, label) {
  let dijitSelects = findDijitSelects(fieldElement),
    nativeSelects = Array.from(fieldElement.querySelectorAll("select"))
      .filter(select => !select.closest("table.dijitSelect, table[role='listbox']")),
    textInputs = Array.from(fieldElement.querySelectorAll(TEXT_INPUT_SELECTOR))
      .filter(input => "presentation" !== input.getAttribute("role")
        && null === input.getAttribute("readonly")
        && !input.closest("table.dijitSelect, table[role='listbox']"));
  return [...dijitSelects, ...nativeSelects, ...textInputs].filter(control => isElementVisible(control) && getOwningFieldLabel(control, fieldElement) === label)
    .sort((controlA, controlB) => controlA.compareDocumentPosition(controlB) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)
}
function getTextControlPartLabel(input, index) {
  let partLabel = (input.getAttribute("placeholder")
      || input.getAttribute("aria-label")
      || input.getAttribute("title")
      || input.getAttribute("name")
      || "").replace(
      /^_+/,
      ""
    )
    .trim();
  return partLabel || String(index + 1)
}
function isPlaceholderOption(option) {
  let optionText = option.text.trim();
  return !option.value
    || !optionText
    || DASH_WRAPPED_TEXT_REGEX.test(optionText)
    || /^please (select|specify)/i.test(optionText)
}
function getNativeSelectOptions(select) {
  return Array
    .from(select.options)
    .filter(option => !option.disabled && !isPlaceholderOption(option))
    .map(enabledOption => enabledOption.text.trim())
}
function getNativeSelectPartLabel(select, index) {
  let placeholderText = select.options[0]?.text?.trim().match(DASH_WRAPPED_TEXT_REGEX)?.[1]?.trim();
  return placeholderText && !/^please specify$/i.test(placeholderText)
    ? placeholderText
    : getTextControlPartLabel(select, index)
}
function buildNativeSelectRule(select, labelText, isRequired, label) {
  return {
    type: select.multiple ? _enums.FIELD_TYPE.MULTI_SELECT : _enums.FIELD_TYPE.SELECT,
    label: labelText,
    required: isRequired,
    $input: select,
    options: getNativeSelectOptions(select),
    $label: label
  }
}
function getNativeSelectRule(fieldElement) {
  let label = findFieldLabel(fieldElement),
    labelText = getLabelText(label);
  if (!label || !labelText) return null;
  let select = Array.from(fieldElement.querySelectorAll("select"))
    .find(candidate => !candidate.closest("table.dijitSelect, table[role='listbox']")
      && isElementVisible(candidate)
      && getOwningFieldLabel(candidate, fieldElement) === label);
  return select ? buildNativeSelectRule(select, labelText, isLabelRequired(label), label) : null
}
async function getMultiControlRules(fieldElement, extractOptions) {
  let label = findFieldLabel(fieldElement),
    labelText = getLabelText(label);
  if (!label || !labelText) return null;
  let controls = getFieldControls(fieldElement, label);
  if (controls.length < 2) return null;
  let isRequired = isLabelRequired(label), rules = [];
  for (let[index, control]of controls.entries())
    if ("SELECT" === control.tagName) rules.push(buildNativeSelectRule(
      control,
      `${labelText} (${getNativeSelectPartLabel(control, index)})`,
      isRequired,
      label
    ));
    else if ("TABLE" === control.tagName) {
      let selectTable = control,
        options = await getCachedDijitSelectOptions(selectTable, extractOptions);
      rules.push({
        type: _enums.FIELD_TYPE.SELECT,
        label: `${labelText} (${getDijitSelectPartLabel(selectTable, options, index)})`,
        required: isRequired,
        $input: control,
        options: options,
        $label: label
      })
    } else
      rules.push({
        type: _enums.FIELD_TYPE.TEXT,
        label: `${labelText} (${getTextControlPartLabel(control, index)})`,
        required: isRequired,
        $input: control,
        $label: label
      });
  return console.debug(
    "[ADP Recruiting extraction] split multi-control field",
    { controlCount: controls.length }
  ),
    rules
}
function getTextRule(fieldElement) {
  let label = findFieldLabel(fieldElement);
  if (!label) return null;
  let labelText = getLabelText(label);
  if (!labelText) return null;
  let isRequired = isLabelRequired(label),
    input = Array.from(fieldElement.querySelectorAll('input:not([readonly="readonly"]), textarea'))
      .find(candidate => getOwningFieldLabel(candidate, fieldElement) === label);
  if (!input || "file" === input.type) return null;
  let isDateField = null !== fieldElement.querySelector(".dijitDateTextBox") || /Start Date|End Date/i.test(labelText),
    rule = {
      type: _enums.FIELD_TYPE.TEXT,
      label: labelText,
      required: isRequired,
      $input: input,
      $label: label
    };
  return isDateField && (rule.description = "mm/dd/yyyy"), rule
}
function getLabelText(element) {
  let text = element?.textContent || "";
  return text.replaceAll("*", "").replace(/[\u200B-\u200D\uFEFF]/g, "").trim() || ""
}
function isLabelRequired(label) {
  return label.classList.contains("required") || !!label.querySelector(".required, .mdf-required-indicator")
}
async function getQuestionRules(questionBlock) {
  let rules = [];
  if (!isElementVisible(questionBlock))
    return console.debug("[ADP Recruiting extraction] skipped hidden question block"),
      null;
  let questionLabel = questionBlock.querySelector("label.qLabel"),
    questionText = questionLabel ? getLabelText(questionLabel) : "",
    isRequired = !!questionLabel && isLabelRequired(questionLabel),
    radioGroup = questionBlock.querySelector("sdf-radio-group");
  if (radioGroup) {
    let groupLabel = radioGroup.getAttribute("label") || "";
    !questionText && groupLabel && (questionText = groupLabel);
    let radioButtons = Array.from(radioGroup.querySelectorAll("sdf-radio-button"));
    if (radioButtons.length > 0) {
      let options = [], radioInputs = [];
      for (let radioButton of radioButtons) {
        let optionLabel = radioButton.getAttribute("label") || "",
          optionValue = radioButton.getAttribute("value") || "";
        (optionLabel || optionValue) && options.push(optionLabel || optionValue);
        let radioInput = radioButton.querySelector('input[type="radio"]');
        radioInput && radioInputs.push(radioInput)
      }
      options.length > 0
        && questionText
        && rules.push({
          type: _enums.FIELD_TYPE.RADIOGROUP,
          label: questionText,
          required: isRequired,
          options: options,
          $radios: radioInputs.length > 0 ? radioInputs : undefined,
          $input: radioInputs[0] || radioButtons[0],
          $label: questionLabel || radioGroup,
          $radioParent: questionBlock
        })
    }
  }
  let textarea = questionBlock.querySelector("textarea.qTextArea");
  if (textarea) {
    let textareaLabel = textarea.getAttribute("aria-label") || questionText;
    textareaLabel
      && rules.push({
        type: _enums.FIELD_TYPE.TEXT,
        label: textareaLabel,
        required: isRequired || "true" === textarea.getAttribute("aria-required"),
        $input: textarea,
        $label: questionLabel || textarea
      })
  }
  let numberInput = questionBlock.querySelector("input.question__number, input.additional-info-salary-textBox");
  if (numberInput) {
    let numberLabel = numberInput.getAttribute("aria-label")
      || ("desiredSalaryId" === numberInput.id ? "What is your desired salary?" : questionText);
    numberLabel
      && rules.push({
        type: _enums.FIELD_TYPE.TEXT,
        label: numberLabel,
        required: isRequired || "true" === numberInput.getAttribute("aria-required"),
        $input: numberInput,
        $label: questionLabel || numberInput
      })
  }
  let currencySelect = questionBlock.querySelector("sdf-select-simple");
  if (currencySelect) {
    let currencyInput = currencySelect.querySelector("input");
    if (currencyInput) {
      let currencyLabel = currencyInput.getAttribute("aria-label") || currencySelect.getAttribute("aria-label") || "Select currency type";
      rules.push({
        type: _enums.FIELD_TYPE.SELECT,
        label: currencyLabel,
        required: isRequired
          || "true" === currencySelect.getAttribute("required")
          || "required" === currencySelect.getAttribute("required-state"),
        $input: currencyInput,
        options: [],
        $label: questionLabel || currencySelect
      })
    }
  }
  return rules.length > 0 ? rules : null
}
async function getVsidRules(container) {
  let rules = [],
    genderInput = container.querySelector('input#vsidGender, input[aria-label="Gender"]');
  if (genderInput) {
    let genderLabel = container.querySelector("label.vsid-title");
    if (!genderLabel || !genderLabel.textContent?.includes("Gender")) {
      let allLabels = Array.from(container.querySelectorAll("label"));
      genderLabel = allLabels.find(label => label.textContent?.trim().includes("Gender")) || null
    }
    let genderLabelText = genderLabel ? getLabelText(genderLabel) : genderInput.getAttribute("aria-label") || "Gender";
    if (genderLabelText) {
      let isGenderRequired = !!genderLabel && isLabelRequired(genderLabel),
        genderOptionElements = await (0, _operations.getSelectOptionsElement)(genderInput, false),
        genderOptions = genderOptionElements
          ? genderOptionElements.map(genderOptionElement => genderOptionElement.textContent?.trim() || "")
            .filter(Boolean)
          : [];
      rules.push({
        type: _enums.FIELD_TYPE.SELECT,
        label: genderLabelText,
        required: isGenderRequired,
        $input: genderInput,
        options: genderOptions,
        $label: genderLabel || genderInput
      })
    }
  }
  let declineRaceCheckbox = container.querySelector('input[type="checkbox"][name="enthinicityAndRaceId"]');
  if (declineRaceCheckbox) {
    let declineRaceLabel = container.querySelector(`label[for="${declineRaceCheckbox.id}"]`);
    if (declineRaceLabel) {
      let declineRaceLabelText = declineRaceLabel.textContent?.trim() || "";
      declineRaceLabelText
        && rules.push({
          type: _enums.FIELD_TYPE.CHECKBOX,
          label: declineRaceLabelText,
          required: false,
          $checkboxs: [declineRaceCheckbox],
          options: [declineRaceLabelText],
          $input: declineRaceCheckbox,
          $label: declineRaceLabel
        })
    }
  }
  let ethnicityInput = container.querySelector('input#vsidEthinicity, input[aria-label="Ethnicity"]');
  if (ethnicityInput) {
    let ethnicityLabelCandidates = Array.from(container.querySelectorAll("label.upperCaseTextLable, label")),
      ethnicityLabel = ethnicityLabelCandidates.find(labelCandidate => labelCandidate.textContent?.trim().includes("Ethnicity")),
      ethnicityLabelText = ethnicityLabel ? getLabelText(ethnicityLabel) : ethnicityInput.getAttribute("aria-label") || "Ethnicity";
    if (ethnicityLabelText) {
      let isEthnicityRequired = !!ethnicityLabel && isLabelRequired(ethnicityLabel),
        ethnicityOptionElements = await (0, _operations.getSelectOptionsElement)(ethnicityInput, false),
        ethnicityOptions = ethnicityOptionElements
          ? ethnicityOptionElements.map(ethnicityOptionElement => ethnicityOptionElement.textContent?.trim() || "")
            .filter(Boolean)
          : [];
      rules.push({
        type: _enums.FIELD_TYPE.SELECT,
        label: ethnicityLabelText,
        required: isEthnicityRequired,
        $input: ethnicityInput,
        options: ethnicityOptions,
        $label: ethnicityLabel || ethnicityInput
      })
    }
  }
  let raceRule = await buildVsidRaceRule(container);
  raceRule && rules.push(raceRule);
  let veteranHeading = Array.from(container.querySelectorAll("h4"))
    .find(heading => heading.textContent?.includes("Protected Veteran Status"));
  if (veteranHeading) {
    let sibling = veteranHeading.nextElementSibling,
      radioGroup = null;
    for (; sibling && !radioGroup;)
      (radioGroup = sibling.querySelector("sdf-radio-group")) || (sibling = sibling.nextElementSibling);
    if (radioGroup || (radioGroup = container.querySelector("sdf-radio-group")),
      radioGroup) {
      let radioButtons = Array.from(radioGroup.querySelectorAll("sdf-radio-button"));
      if (radioButtons.length > 0) {
        let veteranOptions = [], radioInputs = [];
        for (let radioButton of radioButtons) {
          let optionLabel = radioButton.getAttribute("label") || "",
            optionValue = radioButton.getAttribute("value") || "";
          (optionLabel || optionValue) && veteranOptions.push(optionLabel || optionValue);
          let radioInput = radioButton.querySelector('input[type="radio"]');
          radioInput && radioInputs.push(radioInput)
        }
        if (veteranOptions.length > 0) {
          let veteranLabel = radioGroup.getAttribute("label") || "Protected Veteran Status",
            veteranRule = {
              type: _enums.FIELD_TYPE.RADIOGROUP,
              label: veteranLabel,
              required: false,
              options: veteranOptions,
              $radios: radioInputs.length > 0 ? radioInputs : undefined,
              $input: radioInputs[0] || radioButtons[0],
              $label: veteranHeading || radioGroup,
              $radioParent: container
            };
          rules.push(veteranRule)
        }
      }
    }
  }
  let disabilityCheckbox = container.querySelector('input[type="checkbox"][name="disabilityStatusCheck"]');
  if (disabilityCheckbox) {
    let disabilityLabel = container.querySelector(`label[for="${disabilityCheckbox.id}"]`);
    if (disabilityLabel) {
      let disabilityLabelText = disabilityLabel.textContent?.trim() || "";
      if (disabilityLabelText) {
        let isDisabilityRequired = isLabelRequired(disabilityLabel) || "true" === disabilityCheckbox.getAttribute("aria-required");
        rules.push({
          type: _enums.FIELD_TYPE.CHECKBOX,
          label: disabilityLabelText,
          required: isDisabilityRequired,
          $checkboxs: [disabilityCheckbox],
          options: [disabilityLabelText],
          $input: disabilityCheckbox,
          $label: disabilityLabel
        })
      }
    }
  }
  return rules.length > 0 ? rules : null
}
function hasEmployerField(repeatBlock) {
  return Array.from(repeatBlock.querySelectorAll("input, select, textarea"))
    .some(control => {
      let controlElement = control,
        controlName = controlElement.getAttribute("name") || "";
      return controlName.includes("employer")
    })
}
function getEmploymentRepeatBlocks() {
  return (0, _xpath.getOrderedNodesSafe)(
      './/div[starts-with(@id, "_eformrender_repeat_")]',
      document
    )
    .filter(repeatBlock => isElementVisible(repeatBlock) && hasEmployerField(repeatBlock))
}
async function getEmploymentRules() {
  let repeatBlocks = getEmploymentRepeatBlocks();
  if (0 === repeatBlocks.length) return null;
  let rules = [];
  for (let repeatBlock of repeatBlocks) {
    let fieldElements = (0, _xpath.getOrderedNodesSafe)('.//div[contains(@class, "element")]', repeatBlock),
      children = [];
    for (let fieldElement of fieldElements) {
      let fieldRule = await getFieldRule(fieldElement);
      fieldRule && appendRules(children, fieldRule)
    }
    if (children.length > 0) {
      let employmentRule = {
        type: _enums.FIELD_TYPE.EMPLOYMENT,
        label: "employment",
        children: children,
        options: [
          ...children.map(childRule => ({
            type: childRule.type,
            label: childRule.label,
            options: childRule.options || [],
            ...childRule.description ? { description: childRule.description } : {}
          }))
        ],
        required: false
      };
      rules.push(employmentRule)
    }
  }
  return rules.length > 0 ? rules : null
}
function getSubmitButtonText() {
  return "Submit application"
}
function stripZeroWidthChars(text) {
  return text.replace(/[\u200B-\u200D\uFEFF]/g, "").trim()
}
function normalizeSnapshotKey(text) {
  return stripZeroWidthChars(text).replace(/\*+/g, "").replace(/\s+/g, " ").trim()
}
function setSnapshotValue(snapshot, label, value) {
  let baseKey = normalizeSnapshotKey(label);
  if (!baseKey) return;
  let key = baseKey, suffix = 2;
  for (; Object.prototype.hasOwnProperty.call(snapshot, key);) key = `${baseKey} (${suffix++})`;
  snapshot[key] = stripZeroWidthChars(value)
}
function isElementVisible(element) {
  let current = element;
  for (; current;) {
    if (current.hasAttribute("hidden")
      || current.hasAttribute("inert")
      || current.getAttribute("aria-hidden")?.toLowerCase() === "true")
      return false;
    let computedStyle = window.getComputedStyle(current);
    if ("none" === computedStyle.display || "hidden" === computedStyle.visibility) return false;
    current = current.parentElement
  }
  return true
}
function getSelectDisplayValue(control) {
  if ("SELECT" === control.tagName) {
    let select = control,
      selectedOption = select.options[select.selectedIndex];
    return (selectedOption?.textContent ?? selectedOption?.value ?? "").trim()
  }
  for (let singleValueElement of control.querySelectorAll(".MDFSelectBox__single-value, .single-value, [class*='SingleValue']")) {
    let singleValueText = singleValueElement.textContent?.trim();
    if (singleValueText) return singleValueText
  }
  let textInput = control.querySelector('input[type="text"], input[readonly]');
  if (textInput?.value?.trim()) return textInput.value.trim();
  let ariaLabel = control.getAttribute("aria-label")?.trim();
  if (ariaLabel) return ariaLabel;
  let fallbackText = control.textContent?.trim() ?? "";
  return fallbackText.length > 400 ? `${fallbackText.slice(0, 400)}…` : fallbackText
}
function getDijitSelectDisplayValue(selectTable) {
  let buttonContents = selectTable.querySelector(".dijitButtonContents, .dijitReset.dijitInline"),
    text = (buttonContents?.textContent ?? selectTable.textContent ?? "").trim();
  return text.replace(/\s+/g, " ").slice(0, 320)
}
function getSdfRadioGroupValue(radioGroup) {
  for (let radioButton of radioGroup.querySelectorAll("sdf-radio-button")) {
    let radioButtonElement = radioButton;
    if (radioButtonElement.hasAttribute("selected") || "true" === radioButtonElement.getAttribute("aria-checked"))
      return radioButtonElement.getAttribute("label")
        || radioButtonElement.getAttribute("value")
        || radioButtonElement.textContent?.trim()
        || "";
    let radioInput = radioButton.querySelector('input[type="radio"]');
    if (radioInput?.checked) return radioButtonElement.getAttribute("label") || radioButtonElement.getAttribute("value") || radioInput.value || ""
  }
  return ""
}
function findFieldLabel(fieldElement) {
  return fieldElement.querySelector(".mdf-label")
    || fieldElement.querySelector(".mdf-label label")
    || fieldElement.querySelector("label")
}
function getFieldContainers(root) {
  return (0, _xpath.getOrderedNodesSafe)(FIELD_CONTAINER_XPATH, root)
    .filter(node => {
      if (!(node instanceof HTMLElement)) return false;
      let parentField = node.parentElement?.closest(".mdf-validated-field, div.element");
      if (parentField instanceof HTMLElement && parentField !== node) {
        let parentLabel = findFieldLabel(parentField);
        if (parentLabel) return false
      }
      return !!findFieldLabel(node)
    })
}
function findDijitSelect(fieldElement) {
  return fieldElement.querySelector('table.dijitSelect, table[role="listbox"], table[aria-haspopup="true"]')
}
function findDijitSelects(fieldElement) {
  return Array.from(fieldElement.querySelectorAll('table.dijitSelect, table[role="listbox"], table[aria-haspopup="true"]'))
}
function findDropdownInput(fieldElement, label) {
  let inputId = label.getAttribute("for") || label.getAttribute("id");
  return (0, _xpath.getFirstOrderedNodeSafe)(
    `.//*[@aria-labelledby="${inputId}"]
  | .//*[contains(@class, "vdl-dropdown-list__input-container")]
  | .//*[contains(@class, "MDFSelectBox__input-container")]//*[contains(@class, "MDFSelectBox__input")]`,
    fieldElement
  )
}
function hasSelectControl(fieldElement, label) {
  return !!findDijitSelect(fieldElement) || !!findDropdownInput(fieldElement, label)
}
function isTextField(fieldElement) {
  let label = findFieldLabel(fieldElement);
  return !(!label || hasSelectControl(fieldElement, label))
    && !!fieldElement.querySelector('input:not([readonly="readonly"]), textarea')
}
function isCityField(fieldElement) {
  let label = findFieldLabel(fieldElement);
  return !!label && /^city$/i.test(normalizeSnapshotKey(getLabelText(label)))
}
function shouldSkipDuplicateCityField(fieldElement, context) {
  return !!(context.hasTextCity && isCityField(fieldElement)) && !isTextField(fieldElement)
}
function snapshotField(fieldElement, snapshot) {
  let label = findFieldLabel(fieldElement);
  if (!label) return;
  let checkableInputs = (0, _xpath.getOrderedNodesSafe)(".//input[@type='checkbox' or @type='radio']", fieldElement);
  if (checkableInputs.length > 0) {
    let inputGroups = groupCheckableInputs(checkableInputs);
    for (let group of inputGroups) {
      let optionLabels = group.inputs.map(getCheckableOptionLabel).filter(Boolean),
        groupLabel = resolveCheckableGroupLabel(
          fieldElement,
          getLabelText(label),
          optionLabels,
          group.inputs[0],
          label
        );
      if (!groupLabel) continue;
      let checkedLabels = [];
      for (let input of group.inputs) {
        if (!input.checked) continue;
        let checkedLabel = getCheckableOptionLabel(input);
        checkedLabel && checkedLabels.push(checkedLabel)
      }
      setSnapshotValue(
        snapshot,
        groupLabel,
        checkedLabels.length ? checkedLabels.join("; ") : "false"
      )
    }
    return
  }
  let labelText = getLabelText(label);
  if (!labelText) return;
  let dropdownInput = findDropdownInput(fieldElement, label),
    table = fieldElement.querySelector("table");
  if (table && !dropdownInput) {
    setSnapshotValue(snapshot, labelText, getDijitSelectDisplayValue(table));
    return
  }
  if (dropdownInput) {
    setSnapshotValue(
      snapshot,
      labelText,
      getSelectDisplayValue(dropdownInput.closest(".mdf-validated-field") || dropdownInput)
    );
    return
  }
  if (table) {
    setSnapshotValue(snapshot, labelText, getDijitSelectDisplayValue(table));
    return
  }
  let textInput = fieldElement.querySelector('input:not([readonly="readonly"]), textarea');
  textInput && setSnapshotValue(snapshot, labelText, textInput.value ?? "")
}
function isInsideAnyContainer(element, containers) {
  return containers.some(container => container.contains(element))
}
function snapshotEmploymentBlocks(repeatBlocks) {
  let snapshots = [];
  for (let repeatBlock of repeatBlocks) {
    let blockSnapshot = {},
      fieldContainers = getFieldContainers(repeatBlock);
    for (let fieldContainer of fieldContainers)
      isElementVisible(fieldContainer) && snapshotField(fieldContainer, blockSnapshot);
    Object.keys(blockSnapshot).length > 0 && snapshots.push(blockSnapshot)
  }
  return snapshots
}
function snapshotQuestion(questionBlock, snapshot) {
  let questionLabel = questionBlock.querySelector("label.qLabel"),
    questionText = questionLabel ? getLabelText(questionLabel) : "",
    radioGroup = questionBlock.querySelector("sdf-radio-group");
  if (radioGroup) {
    let groupLabel = radioGroup.getAttribute("label") || "";
    !questionText && groupLabel && (questionText = groupLabel),
      questionText && setSnapshotValue(snapshot, questionText, getSdfRadioGroupValue(radioGroup));
    return
  }
  let textarea = questionBlock.querySelector("textarea.qTextArea");
  if (textarea) {
    let textareaLabel = textarea.getAttribute("aria-label") || questionText;
    textareaLabel && setSnapshotValue(snapshot, textareaLabel, textarea.value ?? "");
    return
  }
  let numberInput = questionBlock.querySelector("input.question__number, input.additional-info-salary-textBox");
  if (numberInput) {
    let numberLabel = numberInput.getAttribute("aria-label")
      || ("desiredSalaryId" === numberInput.id ? "What is your desired salary?" : questionText);
    numberLabel && setSnapshotValue(snapshot, numberLabel, numberInput.value ?? "");
    return
  }
  let currencySelect = questionBlock.querySelector("sdf-select-simple");
  if (currencySelect) {
    let currencyInput = currencySelect.querySelector("input"),
      currencyLabel = currencyInput?.getAttribute("aria-label") || currencySelect.getAttribute("aria-label") || "Select currency type";
    setSnapshotValue(snapshot, currencyLabel, getSelectDisplayValue(currencySelect))
  }
}
function snapshotQuestions(snapshot) {
  let questionsContainer = document.querySelector(".quesitions-container, .questions-container");
  if (!questionsContainer) return;
  let questionBlocks = (0, _xpath.getOrderedNodesSafe)('.//div[contains(@class, "qMainDiv")]', questionsContainer);
  for (let questionBlock of questionBlocks)
    isElementVisible(questionBlock) && snapshotQuestion(questionBlock, snapshot)
}
function snapshotVsidSection(snapshot) {
  let container = document.querySelector(".vdl-accordian-panel.applicationvsid-main-container, .applicationvsid-main-container");
  if (!container || !isElementVisible(container)) return;
  let genderInput = container.querySelector('input#vsidGender, input[aria-label="Gender"]');
  if (genderInput) {
    let genderLabel = container.querySelector("label.vsid-title");
    genderLabel && genderLabel.textContent?.includes("Gender")
      || (genderLabel = Array.from(container.querySelectorAll("label"))
          .find(label => label.textContent?.trim().includes("Gender"))
        || null);
    let genderLabelText = (genderLabel ? getLabelText(genderLabel) : "") || genderInput.getAttribute("aria-label") || "Gender";
    genderLabelText && setSnapshotValue(snapshot, genderLabelText, getSelectDisplayValue(genderInput))
  }
  let declineRaceCheckbox = container.querySelector('input[type="checkbox"][name="enthinicityAndRaceId"]');
  if (declineRaceCheckbox) {
    let declineRaceLabel = container.querySelector(`label[for="${declineRaceCheckbox.id}"]`),
      declineRaceLabelText = declineRaceLabel?.textContent?.trim() || "Decline race/ethnicity";
    setSnapshotValue(
      snapshot,
      declineRaceLabelText,
      declineRaceCheckbox.checked ? declineRaceLabelText : "false"
    )
  }
  let ethnicityInput = container.querySelector('input#vsidEthinicity, input[aria-label="Ethnicity"]');
  if (ethnicityInput) {
    let ethnicityLabelCandidates = Array.from(container.querySelectorAll("label.upperCaseTextLable, label")),
      ethnicityLabel = ethnicityLabelCandidates.find(labelCandidate => labelCandidate.textContent?.trim().includes("Ethnicity")),
      ethnicityLabelText = (ethnicityLabel ? getLabelText(ethnicityLabel) : "") || ethnicityInput.getAttribute("aria-label") || "Ethnicity";
    setSnapshotValue(snapshot, ethnicityLabelText, getSelectDisplayValue(ethnicityInput))
  }
  let raceInput = container.querySelector('input#vsidRace, input[aria-label="Race"]');
  if (raceInput) {
    let raceLabel = container.querySelector("label#race_vsid_label")
        || Array.from(container.querySelectorAll("label"))
          .find(raceLabelCandidate => raceLabelCandidate.textContent?.trim().includes("Race")),
      raceLabelText = (raceLabel ? getLabelText(raceLabel) : "") || raceInput.getAttribute("aria-label") || "Race";
    setSnapshotValue(snapshot, raceLabelText, getSelectDisplayValue(raceInput))
  }
  let veteranHeading = Array.from(container.querySelectorAll("h4"))
    .find(heading => heading.textContent?.includes("Protected Veteran Status"));
  if (veteranHeading) {
    let sibling = veteranHeading.nextElementSibling,
      radioGroup = null;
    for (; sibling && !radioGroup;)
      (radioGroup = sibling.querySelector("sdf-radio-group")) || (sibling = sibling.nextElementSibling);
    if (radioGroup || (radioGroup = container.querySelector("sdf-radio-group")),
      radioGroup) {
      let veteranLabel = radioGroup.getAttribute("label") || "Protected Veteran Status";
      setSnapshotValue(snapshot, veteranLabel, getSdfRadioGroupValue(radioGroup))
    }
  }
  let disabilityCheckbox = container.querySelector('input[type="checkbox"][name="disabilityStatusCheck"]');
  if (disabilityCheckbox) {
    let disabilityLabel = container.querySelector(`label[for="${disabilityCheckbox.id}"]`),
      disabilityLabelText = disabilityLabel?.textContent?.trim() || "Disability Status";
    setSnapshotValue(
      snapshot,
      disabilityLabelText,
      disabilityCheckbox.checked ? disabilityLabelText : "false"
    )
  }
}
function getFormSnapshot() {
  let snapshot = {},
    employmentBlocks = getEmploymentRepeatBlocks(),
    employmentSnapshots = snapshotEmploymentBlocks(employmentBlocks),
    fieldContainers = getFieldContainers(document),
    hasTextCity = fieldContainers.some(container => isCityField(container) && isTextField(container));
  for (let fieldContainer of fieldContainers)
    !(!isElementVisible(fieldContainer) || isInsideAnyContainer(fieldContainer, employmentBlocks))
      && (shouldSkipDuplicateCityField(fieldContainer, { hasTextCity: hasTextCity }) || snapshotField(fieldContainer, snapshot));
  return snapshotQuestions(snapshot),
    snapshotVsidSection(snapshot),
    {
      ...snapshot,
      ...employmentSnapshots.length > 0 ? { employment: employmentSnapshots } : {}
    }
}
function mergeFalconNormalSnapshot(falconData, normalSnapshot) {
  let filteredSnapshot = (0, _autofillAnswerPair.filterAutofillAnswerPairNormalSnapshot)(normalSnapshot),
    falconNormalSnapshot = falconData?.normal && "object" == typeof falconData.normal && !Array.isArray(falconData.normal)
      ? (0, _autofillAnswerPair.filterAutofillAnswerPairNormalSnapshot)(falconData.normal)
      : {},
    mergedNormalSnapshot = { ...filteredSnapshot, ...falconNormalSnapshot };
  if (falconData || 0 !== Object.keys(mergedNormalSnapshot).length) return {
    ...falconData || {},
    ...Object.keys(mergedNormalSnapshot).length > 0 ? { normal: mergedNormalSnapshot } : {}
  }
}
function submitHandler(autofillSnapshot, answer, fields) {
  let formSnapshot = getFormSnapshot(),
    { education: submitEducation, employment: submitEmployment, ...submitSnapshot } = formSnapshot,
    { education: autofillEducation, employment: autofillEmployment, ...normalAutofillSnapshot } = autofillSnapshot,
    falconData = mergeFalconNormalSnapshot(
      (0,
        _autofillAnswerPairTracking.buildFalconAutofillAnswerPairData)(answer),
      normalAutofillSnapshot
    );
  (0, _autofillAnswerPairTracking.sendAutofillAnswerPairEvent)({
    ...fields ? { fields: fields } : {},
    formUrl: (0, _url.useUrlStore).getState().currentTabUrl,
    autofillSnapshot: normalAutofillSnapshot,
    submitSnapshot: submitSnapshot,
    additionalAutofillData: { education: autofillEducation, employment: autofillEmployment },
    additionalSubmitData: { education: submitEducation, employment: submitEmployment },
    ...falconData ? { extraData: { falcon: falconData } } : {},
    source: "adp-recruiting"
  })
}

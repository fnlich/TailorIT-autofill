import { triggerEvents } from "../../fill/methods/dom";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getOrderedNodesSafe, getFirstOrderedNodeSafe } from "../../core/xpath";
import { delay } from "../../utils/delay";
import { filterAutofillAnswerPairNormalSnapshot } from "../../utils/autofill-answer-pair";
import { buildFalconAutofillAnswerPairData, sendAutofillAnswerPairEvent } from "../autofill-answer-pair-tracking";
import { useUrlStore } from "../../store/url";
import { createAdpVsidRaceHelpers } from "../adp-shared/vsid-race";
import { getSelectOptionsElement } from "./operations";
import { ADP_RECRUITING_PAGER_NEXT_ATTACH, VSID_CONTAINER_SELECTOR, FIELD_CONTAINER_XPATH, DASH_WRAPPED_TEXT_REGEX, TEXT_INPUT_SELECTOR, QUESTION_TEXT_SELECTORS } from "../../constants/sites/adp-recruiting";
export { ADP_RECRUITING_PAGER_NEXT_ATTACH };
export async function getRules(options: Record<string, any> = {}) {
  const rules = [];
  const extractOptions = {
    splitMultiControl: true,
    optionCache: options.optionCache
  };
  const employmentRules = await getEmploymentRules();
  const handledElements = new Set();
  if (employmentRules && employmentRules.length > 0) {
    rules.push(...employmentRules);
    employmentRules.forEach(employmentRule => {
      if (employmentRule.children) employmentRule.children.forEach(childRule => {
        if ("$input" in childRule && childRule.$input) handledElements.add(childRule.$input);
        if ("$label" in childRule && childRule.$label) handledElements.add(childRule.$label);
      });
    });
  }
  const fieldContainers = getFieldContainers(document);
  for (const fieldContainer of fieldContainers) {
    if (handledElements.has(fieldContainer)) continue;
    const repeatBlock = fieldContainer.closest('div[id^="_eformrender_repeat_"]');
    if (repeatBlock) {
      const hasEmployerInput = Array.from(fieldContainer.querySelectorAll("input, select, textarea")).some(control => {
        const controlElement = control;
        const controlName = controlElement.getAttribute("name") || "";
        return controlName.includes("employer");
      });
      if (hasEmployerInput) continue;
    }
    const fieldRule = await getFieldRule(fieldContainer, extractOptions);
    if (fieldRule) appendRules(rules, fieldRule);
  }
  const questionsContainer = document.querySelector(".quesitions-container, .questions-container");
  if (questionsContainer) {
    const questionBlocks = getOrderedNodesSafe('.//div[contains(@class, "qMainDiv")]', questionsContainer);
    for (const questionBlock of questionBlocks) {
      const questionRules = await getQuestionRules(questionBlock);
      if (questionRules) rules.push(...questionRules);
    }
  }
  const vsidContainer = getVsidContainer();
  if (vsidContainer) {
    const vsidRules = await getVsidRules(vsidContainer);
    if (vsidRules) rules.push(...vsidRules);
  }
  return dedupeRules(rules);
}
function dedupeRules(rules) {
  const seenInputs = new Set();
  const uniqueRules = rules.filter(rule => {
    const input = rule.$input;
    return !input || !seenInputs.has(input) && (seenInputs.add(input), true);
  });
  const hasTextCity = uniqueRules.some(uniqueRule => /^city$/i.test(uniqueRule.label) && uniqueRule.type === FIELD_TYPE.TEXT);
  return hasTextCity ? uniqueRules.filter(cityRule => !/^city$/i.test(cityRule.label) || cityRule.type === FIELD_TYPE.TEXT) : uniqueRules;
}
function findVsidRaceInput(container) {
  return container.querySelector('input#vsidRace, input[aria-label="Race"]');
}
function findVsidEthnicityInput(container) {
  return container.querySelector('input#vsidEthinicity, input[aria-label="Ethnicity"]');
}
const vsidRaceHelpers = createAdpVsidRaceHelpers({
  containerSelector: VSID_CONTAINER_SELECTOR,
  findEthnicityInput: findVsidEthnicityInput
});
const getVsidContainer = vsidRaceHelpers.getContainer;
const isVsidControlDisabled = vsidRaceHelpers.isControlDisabled;
export const isAdpRecruitingVsidRaceRule = vsidRaceHelpers.isRaceRule;
export const hasAdpRecruitingVsidRaceDependency = vsidRaceHelpers.hasRaceDependency;
export const isAdpRecruitingVsidRaceRequiredAfterEthnicity = vsidRaceHelpers.isRaceRequiredAfterEthnicity;
export const partitionAdpRecruitingVsidRaceRules = vsidRaceHelpers.partitionRaceRules;
async function buildVsidRaceRule(container, raceInput = findVsidRaceInput(container)) {
  if (!raceInput) return null;
  const raceLabel = container.querySelector("label#race_vsid_label") || Array.from(container.querySelectorAll("label")).find(label => label.textContent?.trim().includes("Race")) || null;
  const labelText = raceLabel ? getLabelText(raceLabel) : raceInput.getAttribute("aria-label") || "Race";
  if (!labelText) return null;
  const isRequired = !!raceLabel && isLabelRequired(raceLabel);
  const optionElements = isVsidControlDisabled(raceInput) ? null : await getSelectOptionsElement(raceInput, false);
  const options = optionElements ? optionElements.map(optionElement => optionElement.textContent?.trim() || "").filter(Boolean) : [];
  return {
    type: FIELD_TYPE.SELECT,
    label: labelText,
    required: isRequired,
    $input: raceInput,
    options,
    $label: raceLabel || raceInput
  };
}
export async function getEnabledAdpRecruitingVsidRaceRule() {
  const container = getVsidContainer();
  if (!container) return null;
  const raceInput = findVsidRaceInput(container);
  return !raceInput || isVsidControlDisabled(raceInput) ? null : await buildVsidRaceRule(container, raceInput);
}
function appendRules(rules, ruleOrRules) {
  if (ruleOrRules) {
    if (Array.isArray(ruleOrRules)) {
      rules.push(...ruleOrRules);
      return;
    }
    rules.push(ruleOrRules);
  }
}
export async function getEduRules() {
  const sectionChildren = Array.from(document.querySelectorAll("section[data-ui='section']>[data-ui='section-fields']")).flatMap(sectionFields => Array.from(sectionFields?.children).filter(child => child instanceof HTMLElement));
  const rules = [];
  for (const sectionChild of sectionChildren) if (sectionChild.dataset.ui === "education") {
    const educationRules = await getEducationSectionRules(sectionChild);
    if (educationRules) rules.push(...educationRules);
  }
  return rules;
}
export async function getExpRules() {
  const rules = [];
  const sectionChildren = Array.from(document.querySelectorAll("section[data-ui='section']>[data-ui='section-fields']")).flatMap(sectionFields => Array.from(sectionFields?.children).filter(child => child instanceof HTMLElement));
  for (const sectionChild of sectionChildren) if (sectionChild.dataset.ui === "experience") {
    const experienceRules = await getExperienceSectionRules(sectionChild);
    if (experienceRules) rules.push(...experienceRules);
  }
  const employmentRules = await getEmploymentRules();
  if (employmentRules && employmentRules.length > 0) rules.push(...employmentRules);
  return rules;
}
function buildChildOptions(childRules) {
  return childRules.map(childRule => {
    const childOption = {
      type: String(childRule.type),
      label: childRule.label
    };
    if ("options" in childRule && Array.isArray(childRule.options) && childRule.options.length) {
      const stringOptions = Array.from(childRule.options).filter(option => typeof option === "string");
      return stringOptions.length ? {
        ...childOption,
        options: stringOptions
      } : childOption;
    }
    return childOption;
  });
}
async function getEducationSectionRules(sectionElement) {
  if (sectionElement.dataset.ui !== "education") return null;
  const editors = Array.from(sectionElement.querySelectorAll("ul>li [data-ui='editor']")).filter(node => node instanceof HTMLElement);
  if (!editors?.length) return null;
  const rules = [];
  for (const editor of editors) {
    const fieldElements = Array.from(editor.children).filter(child => child instanceof HTMLElement);
    const children = [];
    for (const fieldElement of fieldElements) {
      const fieldRule = await getFieldRule(fieldElement);
      if (fieldRule) appendRules(children, fieldRule);
    }
    if (children.length) rules.push({
      type: FIELD_TYPE.EDUCATION,
      label: "education",
      children,
      options: buildChildOptions(children),
      $input: editor,
      $label: editor,
      required: false
    });
  }
  return rules;
}
async function getExperienceSectionRules(sectionElement) {
  if (sectionElement.dataset.ui !== "experience") return null;
  const editors = Array.from(sectionElement.querySelectorAll("ul>li [data-ui='editor']")).filter(node => node instanceof HTMLElement);
  if (!editors?.length) return null;
  const rules = [];
  for (const editor of editors) {
    const fieldElements = Array.from(editor.children).filter(child => child instanceof HTMLElement);
    const children = [];
    for (const fieldElement of fieldElements) {
      const fieldRule = await getFieldRule(fieldElement);
      if (fieldRule) appendRules(children, fieldRule);
    }
    if (children.length) rules.push({
      type: FIELD_TYPE.EMPLOYMENT,
      label: "experience",
      children,
      options: buildChildOptions(children),
      $input: editor,
      $label: editor,
      required: false
    });
  }
  return rules;
}
async function getFieldRule(fieldElement, extractOptions: Record<string, any> = {}) {
  return fieldElement instanceof HTMLElement ? isElementVisible(fieldElement) ? getCheckableRules(fieldElement) || (await getDropdownRule(fieldElement)) || (extractOptions.splitMultiControl ? await getMultiControlRules(fieldElement, extractOptions) : null) || (await getDijitSelectRule(fieldElement, extractOptions)) || getNativeSelectRule(fieldElement) || getTextRule(fieldElement) : (console.debug("[ADP Recruiting extraction] skipped hidden normal field"), null) : null;
}
function getCheckableRules(fieldElement) {
  const label = fieldElement.querySelector("label");
  if (!label) return null;
  const checkableInputs = getOrderedNodesSafe(".//input[@type='checkbox' or @type='radio']", fieldElement);
  if (!checkableInputs.length) return null;
  const inputGroups = groupCheckableInputs(checkableInputs);
  const rules = [];
  for (const group of inputGroups) {
    const options = group.inputs.map(getCheckableOptionLabel).filter(Boolean);
    if (!options.length) continue;
    const groupLabel = resolveCheckableGroupLabel(fieldElement, getLabelText(label), options, group.inputs[0], label);
    if (!groupLabel) continue;
    const isRequired = isCheckableGroupRequired(fieldElement, label, group.inputs);
    if (group.kind === "radio") rules.push({
      type: FIELD_TYPE.RADIOGROUP,
      label: groupLabel,
      required: isRequired,
      options,
      $radios: group.inputs,
      $input: group.inputs[0],
      $label: fieldElement,
      $radioParent: fieldElement
    });else rules.push({
      type: FIELD_TYPE.CHECKBOX,
      label: groupLabel,
      required: isRequired,
      $checkboxs: group.inputs,
      options,
      $input: group.inputs[0],
      $label: fieldElement
    });
  }
  return rules.length > 0 ? rules : null;
}
function groupCheckableInputs(inputs) {
  const groups = [];
  const radiosByName = new Map();
  const checkboxes = [];
  for (const radios of (inputs.forEach((input, index) => {
    const inputType = (input.getAttribute("type") || input.type || "").toLowerCase();
    if (inputType === "radio") {
      const radioName = input.getAttribute("name") || input.name || `__radio_${index}`;
      if (!radiosByName.has(radioName)) radiosByName.set(radioName, []);
      radiosByName.get(radioName)?.push(input);
      return;
    }
    checkboxes.push(input);
  }), radiosByName.values())) groups.push({
    kind: "radio",
    inputs: radios
  });
  if (checkboxes.length > 0) groups.push({
    kind: "checkbox",
    inputs: checkboxes
  });
  return groups.sort((groupA, groupB) => inputs.indexOf(groupA.inputs[0]) - inputs.indexOf(groupB.inputs[0]));
}
function getCheckableOptionLabel(input) {
  const label = getFirstOrderedNodeSafe("./ancestor-or-self::label", input);
  return label?.textContent?.trim() || "";
}
function isCheckableGroupRequired(fieldElement, label, inputs) {
  return label.classList.contains("required") || !!fieldElement.querySelector(".mdf-required-indicator") || inputs.some(input => input.hasAttribute("required") || input.getAttribute("aria-required") === "true");
}
function resolveCheckableGroupLabel(fieldElement, labelText, optionLabels, firstInput = fieldElement.querySelector('input[type="checkbox"], input[type="radio"]'), label) {
  const normalizedOptionLabels = optionLabels.map(optionLabel => normalizeText(optionLabel)).filter(Boolean);
  const normalizedLabelText = normalizeText(labelText);
  if (normalizedLabelText && !normalizedOptionLabels.includes(normalizedLabelText) && label && !label.querySelector('input[type="checkbox"], input[type="radio"]')) return labelText;
  let bestCandidate = null;
  const visitedElements = new Set();
  for (const selector of QUESTION_TEXT_SELECTORS) {
    const candidates = Array.from(fieldElement.querySelectorAll(selector));
    for (const candidate of candidates) {
      if (visitedElements.has(candidate) || (visitedElements.add(candidate), candidate.closest("label") || candidate.querySelector('input[type="checkbox"], input[type="radio"]'))) continue;
      if (firstInput) {
        const position = candidate.compareDocumentPosition(firstInput);
        const isBeforeInput = candidate.contains(firstInput) || !!(position & Node.DOCUMENT_POSITION_FOLLOWING);
        if (!isBeforeInput) continue;
      }
      const candidateText = getLabelText(candidate);
      const normalizedCandidateText = normalizeText(candidateText);
      if (normalizedCandidateText && !normalizedOptionLabels.includes(normalizedCandidateText) && (!bestCandidate || bestCandidate.compareDocumentPosition(candidate) & Node.DOCUMENT_POSITION_FOLLOWING)) bestCandidate = candidate;
    }
  }
  if (bestCandidate) return getLabelText(bestCandidate);
  const precedingText = findPrecedingQuestionText(fieldElement, firstInput);
  return precedingText || labelText;
}
function findPrecedingQuestionText(fieldElement, firstInput) {
  if (!firstInput) return "";
  const walker = document.createTreeWalker(fieldElement, NodeFilter.SHOW_ELEMENT);
  let currentNode = walker.currentNode;
  while (currentNode && currentNode !== firstInput) {
    const element = currentNode as HTMLElement;
    if (element !== fieldElement && !element.closest("label") && !element.querySelector('input[type="checkbox"], input[type="radio"]')) {
      const text = getLabelText(element);
      if (text && normalizeText(text).length > 8) return text;
    }
    currentNode = walker.nextNode();
  }
  return "";
}
function normalizeText(text) {
  return text.replace(/\s+/g, " ").replace(/[\u200B-\u200D\uFEFF]/g, "").trim().toLowerCase();
}
async function getDropdownRule(sectionElement) {
  const label = findFieldLabel(sectionElement);
  const labelText = getLabelText(label);
  if (!labelText) return null;
  const isRequired = isLabelRequired(label);
  const inputId = label.getAttribute("for") || label.getAttribute("id");
  const selectInput = getFirstOrderedNodeSafe(`.//*[@aria-labelledby="${inputId}"]
  | .//*[contains(@class, "vdl-dropdown-list__input-container")]
  | .//*[contains(@class, "MDFSelectBox__input-container")]//*[contains(@class, "MDFSelectBox__input")]`, sectionElement);
  if (!selectInput) return null;
  const optionElements = await getSelectOptionsElement(selectInput);
  if (!optionElements) {
    console.error("No options element found for select input:", labelText, "inputId:", inputId, "sectionElement:", sectionElement);
    return null;
  }
  const options = optionElements.map(optionElement => {
    const optionText = optionElement.textContent?.trim();
    return optionText || null;
  });
  return {
    type: FIELD_TYPE.SELECT,
    label: labelText,
    required: isRequired,
    $input: selectInput,
    options,
    $label: label
  };
}
async function getCachedDijitSelectOptions(selectTable, extractOptions: Record<string, any> = {}) {
  const cachedOptions = extractOptions.optionCache?.get(selectTable);
  if (cachedOptions && hasMeaningfulOptions(cachedOptions)) return cachedOptions;
  const options = await readDijitSelectOptions(selectTable);
  if (hasMeaningfulOptions(options)) extractOptions.optionCache?.set(selectTable, options);else extractOptions.optionCache?.delete(selectTable);
  return options;
}
function hasMeaningfulOptions(options) {
  return options.some(option => {
    const normalizedOption = normalizeText(option || "");
    return normalizedOption.length > 0 && !/^[\s\u2014\u2013-]*(?:please\s+(?:specify|select)|select(?:\s+an?\s+option)?|day|month|year)[\s\u2014\u2013-]*$/i.test(normalizedOption);
  });
}
async function readDijitSelectOptions(selectTable) {
  const selectId = selectTable.getAttribute("id");
  try {
    if (selectTable.getAttribute("aria-expanded") !== "true") triggerEvents(selectTable, ["mousedown"]);
    await delay(100);
    let previousSignature = "";
    for (let attempt = 0; attempt < 30 && selectTable.isConnected !== false; attempt++) {
      let optionNodes = getOrderedNodesSafe(`.//table[@aria-labelledby="${selectId}"]/tbody/tr/td[contains(@class, "dijitMenuItemLabel")]/span[@class="label"]`, document);
      if (optionNodes.length === 0) optionNodes = getOrderedNodesSafe(`.//table[@aria-labelledby="${selectId}"]/tbody/tr/td[contains(@class, "dijitMenuItemLabel")]`, document);
      const options = optionNodes.map(optionNode => optionNode.textContent?.trim() || null);
      const signature = hasMeaningfulOptions(options) ? JSON.stringify(options) : "";
      if (signature && signature === previousSignature) return options;
      previousSignature = signature;
      if (!signature && attempt > 0 && attempt % 5 == 0) {
        if (selectTable.getAttribute("aria-expanded") === "true") triggerEvents(selectTable, ["mousedown", "mouseup"]);
        triggerEvents(selectTable, ["mousedown"]);
      }
      await delay(50);
    }
    return [];
  } finally {
    if (selectTable.getAttribute("aria-expanded") === "true") {
      triggerEvents(selectTable, ["mousedown", "mouseup"]);
      await delay(50);
    }
  }
}
function getDijitSelectPartLabel(selectTable, options, index) {
  const selectId = selectTable.getAttribute("id");
  const firstMenuItemText = selectId ? document.querySelector(`table[aria-labelledby="${selectId}"] td.dijitMenuItemLabel`)?.textContent?.trim() : "";
  const placeholderText = [firstMenuItemText, options[0]].map(text => text?.match(DASH_WRAPPED_TEXT_REGEX)?.[1]?.trim()).find(Boolean);
  if (placeholderText) return placeholderText;
  const hiddenInputName = selectTable.querySelector('input[type="hidden"][name]')?.name?.replace(/^_+/, "");
  return hiddenInputName || String(index + 1);
}
async function getDijitSelectRule(fieldElement, extractOptions = {}) {
  const label = findFieldLabel(fieldElement);
  const labelText = getLabelText(label);
  if (!labelText) return null;
  const isRequired = isLabelRequired(label);
  const selectTable = findDijitSelects(fieldElement).find(table => getOwningFieldLabel(table, fieldElement) === label);
  if (!selectTable) return null;
  const isStateField = /^State(\s|\/|$)/i.test(labelText);
  const options = isStateField ? [] : await getCachedDijitSelectOptions(selectTable, extractOptions);
  return {
    type: FIELD_TYPE.SELECT,
    label: labelText,
    required: isRequired,
    $input: selectTable,
    options,
    $label: label
  };
}
function isFieldContainer(element) {
  const className = String(element.className || "");
  return className.includes("mdf-validated-field") ? Array.from(element.children).some(child => String(child.className || "").includes("mdf-label")) : className.includes("element") && !!findFieldLabel(element);
}
function getOwningFieldLabel(control, rootElement) {
  let ancestor = control.parentElement;
  while (ancestor) {
    if (ancestor === rootElement || isFieldContainer(ancestor)) return findFieldLabel(ancestor);
    ancestor = ancestor.parentElement;
  }
  return null;
}
function getFieldControls(fieldElement, label) {
  const dijitSelects = findDijitSelects(fieldElement);
  const nativeSelects = Array.from(fieldElement.querySelectorAll("select")).filter(select => !select.closest("table.dijitSelect, table[role='listbox']"));
  const textInputs = Array.from(fieldElement.querySelectorAll(TEXT_INPUT_SELECTOR)).filter(input => input.getAttribute("role") !== "presentation" && input.getAttribute("readonly") === null && !input.closest("table.dijitSelect, table[role='listbox']"));
  return [...dijitSelects, ...nativeSelects, ...textInputs].filter(control => isElementVisible(control) && getOwningFieldLabel(control, fieldElement) === label).sort((controlA, controlB) => controlA.compareDocumentPosition(controlB) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
}
function getTextControlPartLabel(input, index) {
  const partLabel = (input.getAttribute("placeholder") || input.getAttribute("aria-label") || input.getAttribute("title") || input.getAttribute("name") || "").replace(/^_+/, "").trim();
  return partLabel || String(index + 1);
}
function isPlaceholderOption(option) {
  const optionText = option.text.trim();
  return !option.value || !optionText || DASH_WRAPPED_TEXT_REGEX.test(optionText) || /^please (select|specify)/i.test(optionText);
}
function getNativeSelectOptions(select) {
  return Array.from(select.options).filter(option => !option.disabled && !isPlaceholderOption(option)).map(enabledOption => enabledOption.text.trim());
}
function getNativeSelectPartLabel(select, index) {
  const placeholderText = select.options[0]?.text?.trim().match(DASH_WRAPPED_TEXT_REGEX)?.[1]?.trim();
  return placeholderText && !/^please specify$/i.test(placeholderText) ? placeholderText : getTextControlPartLabel(select, index);
}
function buildNativeSelectRule(select, labelText, isRequired, label) {
  return {
    type: select.multiple ? FIELD_TYPE.MULTI_SELECT : FIELD_TYPE.SELECT,
    label: labelText,
    required: isRequired,
    $input: select,
    options: getNativeSelectOptions(select),
    $label: label
  };
}
function getNativeSelectRule(fieldElement) {
  const label = findFieldLabel(fieldElement);
  const labelText = getLabelText(label);
  if (!label || !labelText) return null;
  const select = Array.from(fieldElement.querySelectorAll("select")).find(candidate => !candidate.closest("table.dijitSelect, table[role='listbox']") && isElementVisible(candidate) && getOwningFieldLabel(candidate, fieldElement) === label);
  return select ? buildNativeSelectRule(select, labelText, isLabelRequired(label), label) : null;
}
async function getMultiControlRules(fieldElement, extractOptions) {
  const label = findFieldLabel(fieldElement);
  const labelText = getLabelText(label);
  if (!label || !labelText) return null;
  const controls = getFieldControls(fieldElement, label);
  if (controls.length < 2) return null;
  const isRequired = isLabelRequired(label);
  const rules = [];
  for (const [index, control] of controls.entries()) if (control.tagName === "SELECT") rules.push(buildNativeSelectRule(control, `${labelText} (${getNativeSelectPartLabel(control, index)})`, isRequired, label));else if (control.tagName === "TABLE") {
    const selectTable = control;
    const options = await getCachedDijitSelectOptions(selectTable, extractOptions);
    rules.push({
      type: FIELD_TYPE.SELECT,
      label: `${labelText} (${getDijitSelectPartLabel(selectTable, options, index)})`,
      required: isRequired,
      $input: control,
      options,
      $label: label
    });
  } else rules.push({
    type: FIELD_TYPE.TEXT,
    label: `${labelText} (${getTextControlPartLabel(control, index)})`,
    required: isRequired,
    $input: control,
    $label: label
  });
  console.debug("[ADP Recruiting extraction] split multi-control field", {
    controlCount: controls.length
  });
  return rules;
}
function getTextRule(fieldElement) {
  const label = findFieldLabel(fieldElement);
  if (!label) return null;
  const labelText = getLabelText(label);
  if (!labelText) return null;
  const isRequired = isLabelRequired(label);
  const input = Array.from(fieldElement.querySelectorAll('input:not([readonly="readonly"]), textarea')).find(candidate => getOwningFieldLabel(candidate, fieldElement) === label);
  if (!input || input.type === "file") return null;
  const isDateField = fieldElement.querySelector(".dijitDateTextBox") !== null || /Start Date|End Date/i.test(labelText);
  const rule: Record<string, any> = {
    type: FIELD_TYPE.TEXT,
    label: labelText,
    required: isRequired,
    $input: input,
    $label: label
  };
  if (isDateField) rule.description = "mm/dd/yyyy";
  return rule;
}
function getLabelText(element) {
  const text = element?.textContent || "";
  return text.replaceAll("*", "").replace(/[\u200B-\u200D\uFEFF]/g, "").trim() || "";
}
function isLabelRequired(label) {
  return label.classList.contains("required") || !!label.querySelector(".required, .mdf-required-indicator");
}
async function getQuestionRules(questionBlock) {
  const rules = [];
  if (!isElementVisible(questionBlock)) {
    console.debug("[ADP Recruiting extraction] skipped hidden question block");
    return null;
  }
  const questionLabel = questionBlock.querySelector("label.qLabel");
  let questionText = questionLabel ? getLabelText(questionLabel) : "";
  const isRequired = !!questionLabel && isLabelRequired(questionLabel);
  const radioGroup = questionBlock.querySelector("sdf-radio-group");
  if (radioGroup) {
    const groupLabel = radioGroup.getAttribute("label") || "";
    if (!questionText && groupLabel) questionText = groupLabel;
    const radioButtons = Array.from(radioGroup.querySelectorAll("sdf-radio-button"));
    if (radioButtons.length > 0) {
      const options = [];
      const radioInputs = [];
      for (const radioButton of radioButtons) {
        const optionLabel = radioButton.getAttribute("label") || "";
        const optionValue = radioButton.getAttribute("value") || "";
        if (optionLabel || optionValue) options.push(optionLabel || optionValue);
        const radioInput = radioButton.querySelector('input[type="radio"]');
        if (radioInput) radioInputs.push(radioInput);
      }
      if (options.length > 0 && questionText) rules.push({
        type: FIELD_TYPE.RADIOGROUP,
        label: questionText,
        required: isRequired,
        options,
        $radios: radioInputs.length > 0 ? radioInputs : undefined,
        $input: radioInputs[0] || radioButtons[0],
        $label: questionLabel || radioGroup,
        $radioParent: questionBlock
      });
    }
  }
  const textarea = questionBlock.querySelector("textarea.qTextArea");
  if (textarea) {
    const textareaLabel = textarea.getAttribute("aria-label") || questionText;
    if (textareaLabel) rules.push({
      type: FIELD_TYPE.TEXT,
      label: textareaLabel,
      required: isRequired || textarea.getAttribute("aria-required") === "true",
      $input: textarea,
      $label: questionLabel || textarea
    });
  }
  const numberInput = questionBlock.querySelector("input.question__number, input.additional-info-salary-textBox");
  if (numberInput) {
    const numberLabel = numberInput.getAttribute("aria-label") || (numberInput.id === "desiredSalaryId" ? "What is your desired salary?" : questionText);
    if (numberLabel) rules.push({
      type: FIELD_TYPE.TEXT,
      label: numberLabel,
      required: isRequired || numberInput.getAttribute("aria-required") === "true",
      $input: numberInput,
      $label: questionLabel || numberInput
    });
  }
  const currencySelect = questionBlock.querySelector("sdf-select-simple");
  if (currencySelect) {
    const currencyInput = currencySelect.querySelector("input");
    if (currencyInput) {
      const currencyLabel = currencyInput.getAttribute("aria-label") || currencySelect.getAttribute("aria-label") || "Select currency type";
      rules.push({
        type: FIELD_TYPE.SELECT,
        label: currencyLabel,
        required: isRequired || currencySelect.getAttribute("required") === "true" || currencySelect.getAttribute("required-state") === "required",
        $input: currencyInput,
        options: [],
        $label: questionLabel || currencySelect
      });
    }
  }
  return rules.length > 0 ? rules : null;
}
async function getVsidRules(container) {
  const rules = [];
  const genderInput = container.querySelector('input#vsidGender, input[aria-label="Gender"]');
  if (genderInput) {
    let genderLabel = container.querySelector("label.vsid-title");
    if (!genderLabel || !genderLabel.textContent?.includes("Gender")) {
      const allLabels = Array.from(container.querySelectorAll("label"));
      genderLabel = allLabels.find(label => label.textContent?.trim().includes("Gender")) || null;
    }
    const genderLabelText = genderLabel ? getLabelText(genderLabel) : genderInput.getAttribute("aria-label") || "Gender";
    if (genderLabelText) {
      const isGenderRequired = !!genderLabel && isLabelRequired(genderLabel);
      const genderOptionElements = await getSelectOptionsElement(genderInput, false);
      const genderOptions = genderOptionElements ? genderOptionElements.map(genderOptionElement => genderOptionElement.textContent?.trim() || "").filter(Boolean) : [];
      rules.push({
        type: FIELD_TYPE.SELECT,
        label: genderLabelText,
        required: isGenderRequired,
        $input: genderInput,
        options: genderOptions,
        $label: genderLabel || genderInput
      });
    }
  }
  const declineRaceCheckbox = container.querySelector('input[type="checkbox"][name="enthinicityAndRaceId"]');
  if (declineRaceCheckbox) {
    const declineRaceLabel = container.querySelector(`label[for="${declineRaceCheckbox.id}"]`);
    if (declineRaceLabel) {
      const declineRaceLabelText = declineRaceLabel.textContent?.trim() || "";
      if (declineRaceLabelText) rules.push({
        type: FIELD_TYPE.CHECKBOX,
        label: declineRaceLabelText,
        required: false,
        $checkboxs: [declineRaceCheckbox],
        options: [declineRaceLabelText],
        $input: declineRaceCheckbox,
        $label: declineRaceLabel
      });
    }
  }
  const ethnicityInput = container.querySelector('input#vsidEthinicity, input[aria-label="Ethnicity"]');
  if (ethnicityInput) {
    const ethnicityLabelCandidates = Array.from(container.querySelectorAll("label.upperCaseTextLable, label"));
    const ethnicityLabel = ethnicityLabelCandidates.find(labelCandidate => labelCandidate.textContent?.trim().includes("Ethnicity"));
    const ethnicityLabelText = ethnicityLabel ? getLabelText(ethnicityLabel) : ethnicityInput.getAttribute("aria-label") || "Ethnicity";
    if (ethnicityLabelText) {
      const isEthnicityRequired = !!ethnicityLabel && isLabelRequired(ethnicityLabel);
      const ethnicityOptionElements = await getSelectOptionsElement(ethnicityInput, false);
      const ethnicityOptions = ethnicityOptionElements ? ethnicityOptionElements.map(ethnicityOptionElement => ethnicityOptionElement.textContent?.trim() || "").filter(Boolean) : [];
      rules.push({
        type: FIELD_TYPE.SELECT,
        label: ethnicityLabelText,
        required: isEthnicityRequired,
        $input: ethnicityInput,
        options: ethnicityOptions,
        $label: ethnicityLabel || ethnicityInput
      });
    }
  }
  const raceRule = await buildVsidRaceRule(container);
  if (raceRule) rules.push(raceRule);
  const veteranHeading = Array.from(container.querySelectorAll("h4")).find(heading => heading.textContent?.includes("Protected Veteran Status"));
  if (veteranHeading) {
    let sibling = veteranHeading.nextElementSibling;
    let radioGroup = null;
    while (sibling && !radioGroup) if (!(radioGroup = sibling.querySelector("sdf-radio-group"))) sibling = sibling.nextElementSibling;
    if (!radioGroup) radioGroup = container.querySelector("sdf-radio-group");
    if (radioGroup) {
      const radioButtons = Array.from(radioGroup.querySelectorAll("sdf-radio-button"));
      if (radioButtons.length > 0) {
        const veteranOptions = [];
        const radioInputs = [];
        for (const radioButton of radioButtons) {
          const optionLabel = radioButton.getAttribute("label") || "";
          const optionValue = radioButton.getAttribute("value") || "";
          if (optionLabel || optionValue) veteranOptions.push(optionLabel || optionValue);
          const radioInput = radioButton.querySelector('input[type="radio"]');
          if (radioInput) radioInputs.push(radioInput);
        }
        if (veteranOptions.length > 0) {
          const veteranLabel = radioGroup.getAttribute("label") || "Protected Veteran Status";
          const veteranRule = {
            type: FIELD_TYPE.RADIOGROUP,
            label: veteranLabel,
            required: false,
            options: veteranOptions,
            $radios: radioInputs.length > 0 ? radioInputs : undefined,
            $input: radioInputs[0] || radioButtons[0],
            $label: veteranHeading || radioGroup,
            $radioParent: container
          };
          rules.push(veteranRule);
        }
      }
    }
  }
  const disabilityCheckbox = container.querySelector('input[type="checkbox"][name="disabilityStatusCheck"]');
  if (disabilityCheckbox) {
    const disabilityLabel = container.querySelector(`label[for="${disabilityCheckbox.id}"]`);
    if (disabilityLabel) {
      const disabilityLabelText = disabilityLabel.textContent?.trim() || "";
      if (disabilityLabelText) {
        const isDisabilityRequired = isLabelRequired(disabilityLabel) || disabilityCheckbox.getAttribute("aria-required") === "true";
        rules.push({
          type: FIELD_TYPE.CHECKBOX,
          label: disabilityLabelText,
          required: isDisabilityRequired,
          $checkboxs: [disabilityCheckbox],
          options: [disabilityLabelText],
          $input: disabilityCheckbox,
          $label: disabilityLabel
        });
      }
    }
  }
  return rules.length > 0 ? rules : null;
}
function hasEmployerField(repeatBlock) {
  return Array.from(repeatBlock.querySelectorAll("input, select, textarea")).some(control => {
    const controlElement = control;
    const controlName = controlElement.getAttribute("name") || "";
    return controlName.includes("employer");
  });
}
function getEmploymentRepeatBlocks() {
  return getOrderedNodesSafe('.//div[starts-with(@id, "_eformrender_repeat_")]', document).filter(repeatBlock => isElementVisible(repeatBlock) && hasEmployerField(repeatBlock));
}
async function getEmploymentRules() {
  const repeatBlocks = getEmploymentRepeatBlocks();
  if (repeatBlocks.length === 0) return null;
  const rules = [];
  for (const repeatBlock of repeatBlocks) {
    const fieldElements = getOrderedNodesSafe('.//div[contains(@class, "element")]', repeatBlock);
    const children = [];
    for (const fieldElement of fieldElements) {
      const fieldRule = await getFieldRule(fieldElement);
      if (fieldRule) appendRules(children, fieldRule);
    }
    if (children.length > 0) {
      const employmentRule = {
        type: FIELD_TYPE.EMPLOYMENT,
        label: "employment",
        children,
        options: [...children.map(childRule => ({
          type: childRule.type,
          label: childRule.label,
          options: childRule.options || [],
          ...(childRule.description ? {
            description: childRule.description
          } : {})
        }))],
        required: false
      };
      rules.push(employmentRule);
    }
  }
  return rules.length > 0 ? rules : null;
}
export function getSubmitButtonText() {
  return "Submit application";
}
function stripZeroWidthChars(text) {
  return text.replace(/[\u200B-\u200D\uFEFF]/g, "").trim();
}
function normalizeSnapshotKey(text) {
  return stripZeroWidthChars(text).replace(/\*+/g, "").replace(/\s+/g, " ").trim();
}
function setSnapshotValue(snapshot, label, value) {
  const baseKey = normalizeSnapshotKey(label);
  if (!baseKey) return;
  let key = baseKey;
  let suffix = 2;
  while (Object.prototype.hasOwnProperty.call(snapshot, key)) key = `${baseKey} (${suffix++})`;
  snapshot[key] = stripZeroWidthChars(value);
}
function isElementVisible(element) {
  let current = element;
  while (current) {
    if (current.hasAttribute("hidden") || current.hasAttribute("inert") || current.getAttribute("aria-hidden")?.toLowerCase() === "true") return false;
    const computedStyle = window.getComputedStyle(current);
    if (computedStyle.display === "none" || computedStyle.visibility === "hidden") return false;
    current = current.parentElement;
  }
  return true;
}
function getSelectDisplayValue(control) {
  if (control.tagName === "SELECT") {
    const select = control;
    const selectedOption = select.options[select.selectedIndex];
    return (selectedOption?.textContent ?? selectedOption?.value ?? "").trim();
  }
  for (const singleValueElement of control.querySelectorAll(".MDFSelectBox__single-value, .single-value, [class*='SingleValue']")) {
    const singleValueText = singleValueElement.textContent?.trim();
    if (singleValueText) return singleValueText;
  }
  const textInput = control.querySelector('input[type="text"], input[readonly]');
  if (textInput?.value?.trim()) return textInput.value.trim();
  const ariaLabel = control.getAttribute("aria-label")?.trim();
  if (ariaLabel) return ariaLabel;
  const fallbackText = control.textContent?.trim() ?? "";
  return fallbackText.length > 400 ? `${fallbackText.slice(0, 400)}…` : fallbackText;
}
function getDijitSelectDisplayValue(selectTable) {
  const buttonContents = selectTable.querySelector(".dijitButtonContents, .dijitReset.dijitInline");
  const text = (buttonContents?.textContent ?? selectTable.textContent ?? "").trim();
  return text.replace(/\s+/g, " ").slice(0, 320);
}
function getSdfRadioGroupValue(radioGroup) {
  for (const radioButton of radioGroup.querySelectorAll("sdf-radio-button")) {
    const radioButtonElement = radioButton;
    if (radioButtonElement.hasAttribute("selected") || radioButtonElement.getAttribute("aria-checked") === "true") return radioButtonElement.getAttribute("label") || radioButtonElement.getAttribute("value") || radioButtonElement.textContent?.trim() || "";
    const radioInput = radioButton.querySelector('input[type="radio"]');
    if (radioInput?.checked) return radioButtonElement.getAttribute("label") || radioButtonElement.getAttribute("value") || radioInput.value || "";
  }
  return "";
}
function findFieldLabel(fieldElement) {
  return fieldElement.querySelector(".mdf-label") || fieldElement.querySelector(".mdf-label label") || fieldElement.querySelector("label");
}
function getFieldContainers(root) {
  return getOrderedNodesSafe(FIELD_CONTAINER_XPATH, root).filter(node => {
    if (!(node instanceof HTMLElement)) return false;
    const parentField = node.parentElement?.closest(".mdf-validated-field, div.element");
    if (parentField instanceof HTMLElement && parentField !== node) {
      const parentLabel = findFieldLabel(parentField);
      if (parentLabel) return false;
    }
    return !!findFieldLabel(node);
  });
}
function findDijitSelect(fieldElement) {
  return fieldElement.querySelector('table.dijitSelect, table[role="listbox"], table[aria-haspopup="true"]');
}
function findDijitSelects(fieldElement) {
  return Array.from(fieldElement.querySelectorAll('table.dijitSelect, table[role="listbox"], table[aria-haspopup="true"]'));
}
function findDropdownInput(fieldElement, label) {
  const inputId = label.getAttribute("for") || label.getAttribute("id");
  return getFirstOrderedNodeSafe(`.//*[@aria-labelledby="${inputId}"]
  | .//*[contains(@class, "vdl-dropdown-list__input-container")]
  | .//*[contains(@class, "MDFSelectBox__input-container")]//*[contains(@class, "MDFSelectBox__input")]`, fieldElement);
}
function hasSelectControl(fieldElement, label) {
  return !!findDijitSelect(fieldElement) || !!findDropdownInput(fieldElement, label);
}
function isTextField(fieldElement) {
  const label = findFieldLabel(fieldElement);
  return !(!label || hasSelectControl(fieldElement, label)) && !!fieldElement.querySelector('input:not([readonly="readonly"]), textarea');
}
function isCityField(fieldElement) {
  const label = findFieldLabel(fieldElement);
  return !!label && /^city$/i.test(normalizeSnapshotKey(getLabelText(label)));
}
function shouldSkipDuplicateCityField(fieldElement, context) {
  return !!(context.hasTextCity && isCityField(fieldElement)) && !isTextField(fieldElement);
}
function snapshotField(fieldElement, snapshot) {
  const label = findFieldLabel(fieldElement);
  if (!label) return;
  const checkableInputs = getOrderedNodesSafe(".//input[@type='checkbox' or @type='radio']", fieldElement);
  if (checkableInputs.length > 0) {
    const inputGroups = groupCheckableInputs(checkableInputs);
    for (const group of inputGroups) {
      const optionLabels = group.inputs.map(getCheckableOptionLabel).filter(Boolean);
      const groupLabel = resolveCheckableGroupLabel(fieldElement, getLabelText(label), optionLabels, group.inputs[0], label);
      if (!groupLabel) continue;
      const checkedLabels = [];
      for (const input of group.inputs) {
        if (!input.checked) continue;
        const checkedLabel = getCheckableOptionLabel(input);
        if (checkedLabel) checkedLabels.push(checkedLabel);
      }
      setSnapshotValue(snapshot, groupLabel, checkedLabels.length ? checkedLabels.join("; ") : "false");
    }
    return;
  }
  const labelText = getLabelText(label);
  if (!labelText) return;
  const dropdownInput = findDropdownInput(fieldElement, label) as HTMLInputElement;
  const table = fieldElement.querySelector("table");
  if (table && !dropdownInput) {
    setSnapshotValue(snapshot, labelText, getDijitSelectDisplayValue(table));
    return;
  }
  if (dropdownInput) {
    setSnapshotValue(snapshot, labelText, getSelectDisplayValue(dropdownInput.closest(".mdf-validated-field") || dropdownInput));
    return;
  }
  if (table) {
    setSnapshotValue(snapshot, labelText, getDijitSelectDisplayValue(table));
    return;
  }
  const textInput = fieldElement.querySelector('input:not([readonly="readonly"]), textarea');
  if (textInput) setSnapshotValue(snapshot, labelText, textInput.value ?? "");
}
function isInsideAnyContainer(element, containers) {
  return containers.some(container => container.contains(element));
}
function snapshotEmploymentBlocks(repeatBlocks) {
  const snapshots = [];
  for (const repeatBlock of repeatBlocks) {
    const blockSnapshot = {};
    const fieldContainers = getFieldContainers(repeatBlock);
    for (const fieldContainer of fieldContainers) if (isElementVisible(fieldContainer)) snapshotField(fieldContainer, blockSnapshot);
    if (Object.keys(blockSnapshot).length > 0) snapshots.push(blockSnapshot);
  }
  return snapshots;
}
function snapshotQuestion(questionBlock, snapshot) {
  const questionLabel = questionBlock.querySelector("label.qLabel");
  let questionText = questionLabel ? getLabelText(questionLabel) : "";
  const radioGroup = questionBlock.querySelector("sdf-radio-group");
  if (radioGroup) {
    const groupLabel = radioGroup.getAttribute("label") || "";
    if (!questionText && groupLabel) questionText = groupLabel;
    if (questionText) setSnapshotValue(snapshot, questionText, getSdfRadioGroupValue(radioGroup));
    return;
  }
  const textarea = questionBlock.querySelector("textarea.qTextArea");
  if (textarea) {
    const textareaLabel = textarea.getAttribute("aria-label") || questionText;
    if (textareaLabel) setSnapshotValue(snapshot, textareaLabel, textarea.value ?? "");
    return;
  }
  const numberInput = questionBlock.querySelector("input.question__number, input.additional-info-salary-textBox");
  if (numberInput) {
    const numberLabel = numberInput.getAttribute("aria-label") || (numberInput.id === "desiredSalaryId" ? "What is your desired salary?" : questionText);
    if (numberLabel) setSnapshotValue(snapshot, numberLabel, numberInput.value ?? "");
    return;
  }
  const currencySelect = questionBlock.querySelector("sdf-select-simple");
  if (currencySelect) {
    const currencyInput = currencySelect.querySelector("input");
    const currencyLabel = currencyInput?.getAttribute("aria-label") || currencySelect.getAttribute("aria-label") || "Select currency type";
    setSnapshotValue(snapshot, currencyLabel, getSelectDisplayValue(currencySelect));
  }
}
function snapshotQuestions(snapshot) {
  const questionsContainer = document.querySelector(".quesitions-container, .questions-container");
  if (!questionsContainer) return;
  const questionBlocks = getOrderedNodesSafe('.//div[contains(@class, "qMainDiv")]', questionsContainer);
  for (const questionBlock of questionBlocks) if (isElementVisible(questionBlock)) snapshotQuestion(questionBlock, snapshot);
}
function snapshotVsidSection(snapshot) {
  const container = document.querySelector(".vdl-accordian-panel.applicationvsid-main-container, .applicationvsid-main-container");
  if (!container || !isElementVisible(container)) return;
  const genderInput = container.querySelector('input#vsidGender, input[aria-label="Gender"]');
  if (genderInput) {
    let genderLabel = container.querySelector("label.vsid-title");
    if (!(genderLabel && genderLabel.textContent?.includes("Gender"))) genderLabel = Array.from(container.querySelectorAll("label")).find(label => label.textContent?.trim().includes("Gender")) || null;
    const genderLabelText = (genderLabel ? getLabelText(genderLabel) : "") || genderInput.getAttribute("aria-label") || "Gender";
    if (genderLabelText) setSnapshotValue(snapshot, genderLabelText, getSelectDisplayValue(genderInput));
  }
  const declineRaceCheckbox = container.querySelector<HTMLInputElement>('input[type="checkbox"][name="enthinicityAndRaceId"]');
  if (declineRaceCheckbox) {
    const declineRaceLabel = container.querySelector(`label[for="${declineRaceCheckbox.id}"]`);
    const declineRaceLabelText = declineRaceLabel?.textContent?.trim() || "Decline race/ethnicity";
    setSnapshotValue(snapshot, declineRaceLabelText, declineRaceCheckbox.checked ? declineRaceLabelText : "false");
  }
  const ethnicityInput = container.querySelector('input#vsidEthinicity, input[aria-label="Ethnicity"]');
  if (ethnicityInput) {
    const ethnicityLabelCandidates = Array.from(container.querySelectorAll("label.upperCaseTextLable, label"));
    const ethnicityLabel = ethnicityLabelCandidates.find(labelCandidate => labelCandidate.textContent?.trim().includes("Ethnicity"));
    const ethnicityLabelText = (ethnicityLabel ? getLabelText(ethnicityLabel) : "") || ethnicityInput.getAttribute("aria-label") || "Ethnicity";
    setSnapshotValue(snapshot, ethnicityLabelText, getSelectDisplayValue(ethnicityInput));
  }
  const raceInput = container.querySelector('input#vsidRace, input[aria-label="Race"]');
  if (raceInput) {
    const raceLabel = container.querySelector("label#race_vsid_label") || Array.from(container.querySelectorAll("label")).find(raceLabelCandidate => raceLabelCandidate.textContent?.trim().includes("Race"));
    const raceLabelText = (raceLabel ? getLabelText(raceLabel) : "") || raceInput.getAttribute("aria-label") || "Race";
    setSnapshotValue(snapshot, raceLabelText, getSelectDisplayValue(raceInput));
  }
  const veteranHeading = Array.from(container.querySelectorAll("h4")).find(heading => heading.textContent?.includes("Protected Veteran Status"));
  if (veteranHeading) {
    let sibling = veteranHeading.nextElementSibling;
    let radioGroup = null;
    while (sibling && !radioGroup) if (!(radioGroup = sibling.querySelector("sdf-radio-group"))) sibling = sibling.nextElementSibling;
    if (!radioGroup) radioGroup = container.querySelector("sdf-radio-group");
    if (radioGroup) {
      const veteranLabel = radioGroup.getAttribute("label") || "Protected Veteran Status";
      setSnapshotValue(snapshot, veteranLabel, getSdfRadioGroupValue(radioGroup));
    }
  }
  const disabilityCheckbox = container.querySelector<HTMLInputElement>('input[type="checkbox"][name="disabilityStatusCheck"]');
  if (disabilityCheckbox) {
    const disabilityLabel = container.querySelector(`label[for="${disabilityCheckbox.id}"]`);
    const disabilityLabelText = disabilityLabel?.textContent?.trim() || "Disability Status";
    setSnapshotValue(snapshot, disabilityLabelText, disabilityCheckbox.checked ? disabilityLabelText : "false");
  }
}
export function getFormSnapshot() {
  const snapshot = {};
  const employmentBlocks = getEmploymentRepeatBlocks();
  const employmentSnapshots = snapshotEmploymentBlocks(employmentBlocks);
  const fieldContainers = getFieldContainers(document);
  const hasTextCity = fieldContainers.some(container => isCityField(container) && isTextField(container));
  for (const fieldContainer of fieldContainers) if (!(!isElementVisible(fieldContainer) || isInsideAnyContainer(fieldContainer, employmentBlocks))) if (!shouldSkipDuplicateCityField(fieldContainer, {
    hasTextCity
  })) snapshotField(fieldContainer, snapshot);
  snapshotQuestions(snapshot);
  snapshotVsidSection(snapshot);
  return {
    ...snapshot,
    ...(employmentSnapshots.length > 0 ? {
      employment: employmentSnapshots
    } : {})
  };
}
function mergeFalconNormalSnapshot(falconData, normalSnapshot) {
  const filteredSnapshot = filterAutofillAnswerPairNormalSnapshot(normalSnapshot);
  const falconNormalSnapshot = falconData?.normal && typeof falconData.normal === "object" && !Array.isArray(falconData.normal) ? filterAutofillAnswerPairNormalSnapshot(falconData.normal) : {};
  const mergedNormalSnapshot = {
    ...filteredSnapshot,
    ...falconNormalSnapshot
  };
  if (falconData || Object.keys(mergedNormalSnapshot).length !== 0) return {
    ...(falconData || {}),
    ...(Object.keys(mergedNormalSnapshot).length > 0 ? {
      normal: mergedNormalSnapshot
    } : {})
  };
}
export function submitHandler(autofillSnapshot, answer, fields) {
  const formSnapshot = getFormSnapshot();
  const {
    education: submitEducation,
    employment: submitEmployment,
    ...submitSnapshot
  } = (formSnapshot as any);
  const {
    education: autofillEducation,
    employment: autofillEmployment,
    ...normalAutofillSnapshot
  } = autofillSnapshot;
  const falconData = mergeFalconNormalSnapshot(buildFalconAutofillAnswerPairData(answer), normalAutofillSnapshot);
  sendAutofillAnswerPairEvent({
    ...(fields ? {
      fields
    } : {}),
    formUrl: useUrlStore.getState().currentTabUrl,
    autofillSnapshot: normalAutofillSnapshot,
    submitSnapshot,
    additionalAutofillData: {
      education: autofillEducation,
      employment: autofillEmployment
    },
    additionalSubmitData: {
      education: submitEducation,
      employment: submitEmployment
    },
    ...(falconData ? {
      extraData: {
        falcon: falconData
      }
    } : {}),
    source: "adp-recruiting"
  });
}

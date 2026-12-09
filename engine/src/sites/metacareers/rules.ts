import { delay } from "../../fill/crawler/utils/executor";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getOrderedNodesSafe, getOrderedNodes, getFirstOrderedNodeSafe } from "../../core/xpath";
import getTargetOrTimeout from "../../utils/get-target-or-timeout";
import { IGNORED_LABELS, SECTION_HEADINGS, STANDALONE_SECTION_LABELS, PHONE_NUMBER_LABEL_XPATH, PHONE_INPUT_SELECTOR, PHONE_CODE_BUTTON_SELECTOR, NAME_FIELD_DESCRIPTIONS, INPUT, GET_WORK_EXPERIENCE_SNAPSHOT_FIELD_XPATHS, GET_EDUCATION_SNAPSHOT_FIELD_XPATHS } from "../../constants/sites/metacareers";
import { TEXT_INPUT_SELECTOR } from "../../constants/sites/shared";
export const getFillingLabels = (container?) => {
  const labels = [];
  let nodes = [];
  for (const node of nodes = container ? getOrderedNodesSafe(`.//span[contains(text(), "Please select one or more locations")] 
    | .//*[(self::div or self::label) and contains(@class, "x1e56ztr") and normalize-space(text())] 
    | .//div[contains(@role, "radiogroup")]/div[1]//span[normalize-space(text())]
    | .//${PHONE_NUMBER_LABEL_XPATH}`, container) : getOrderedNodesSafe(`//span[contains(text(), "Please select one or more locations")] | //*[(self::div or self::label) and contains(@class, "x1e56ztr") and normalize-space(text())] | //div[contains(@role, "radiogroup")]/div[1]//span[normalize-space(text())] | //${PHONE_NUMBER_LABEL_XPATH}`)) {
    const text = node.textContent?.trim() || "";
    if (text) if (!IGNORED_LABELS.some(ignoredLabel => text.includes(ignoredLabel))) labels.push(node);
  }
  return labels;
};
export const extractRules = async () => {
  const headings = getOrderedNodes("//h1");
  let hasSection = false;
  let sectionHeading = null;
  let sectionTitle = "";
  for (const heading of headings) {
    const headingText = heading.textContent?.trim() || "";
    if (SECTION_HEADINGS.includes(headingText)) {
      hasSection = true;
      sectionHeading = heading;
      sectionTitle = headingText;
      break;
    }
  }
  let rules = await collectRules().then(result => result);
  if (hasSection && rules) {
    const sectionRule = buildSectionRule(rules, sectionTitle === "Education");
    const standaloneRules = getStandaloneRules(rules);
    rules = [sectionRule, ...standaloneRules].filter(Boolean);
  }
  return rules;
};
const collectRules = async (container?) => {
  let labels = [];
  labels = container ? getFillingLabels(container) : getFillingLabels();
  const rules = [];
  for (const label of labels) {
    const extracted = await extractRuleFromLabel(label).then(result => result);
    if (Array.isArray(extracted)) rules.push(...extracted);
    if (extracted && !Array.isArray(extracted)) rules.push(extracted);
  }
  return dedupeRadioRules(rules);
};
const dedupeRadioRules = rules => {
  const normalizeText = text => text.replace(/\s+/g, " ").trim().toLowerCase();
  const hasLabelAsOption = candidateRule => (candidateRule.options ?? []).some(option => option && normalizeText(option) === normalizeText(candidateRule.label));
  const radioRuleByParent = new Map();
  for (const rule of rules) {
    if (rule.type !== FIELD_TYPE.RADIO) continue;
    const radioRule = rule;
    const radioParent = radioRule.$radioParent;
    const existingRule = radioRuleByParent.get(radioParent);
    if (!existingRule) {
      radioRuleByParent.set(radioParent, radioRule);
      continue;
    }
    if (hasLabelAsOption(existingRule) && !hasLabelAsOption(radioRule)) radioRuleByParent.set(radioParent, radioRule);
  }
  return rules.filter(rule => {
    if (rule.type !== FIELD_TYPE.RADIO) return true;
    const radioRule = rule;
    return radioRuleByParent.get(radioRule.$radioParent) === radioRule;
  });
};
const extractRuleFromLabel = async label => {
  const phoneRules = extractPhoneRules(label);
  if (phoneRules) return phoneRules;
  const radioRule = extractRadioRule(label);
  if (radioRule) return radioRule;
  const checkboxRule = extractCheckboxRule(label);
  if (checkboxRule) return checkboxRule;
  const selectRule = await extractSelectRule(label).then(result => result);
  if (selectRule) return selectRule;
  const multiSelectRule = extractMultiSelectRule(label);
  if (multiSelectRule) return multiSelectRule;
  const textRule = extractTextRule(label);
  return textRule || null;
};
const extractPhoneRules = label => {
  const labelText = getLabelText(label);
  if (!labelText || !/^phone\s*number$/i.test(labelText)) return null;
  const container = label.nextElementSibling || label.parentElement;
  if (!container) return null;
  const codeButton = container.querySelector(PHONE_CODE_BUTTON_SELECTOR);
  const phoneInput = container.querySelector(PHONE_INPUT_SELECTOR);
  const rules = [];
  if (codeButton) rules.push({
    type: FIELD_TYPE.TEXT,
    label: "Phone code",
    required: isRequired(label),
    $input: codeButton,
    $label: label
  });
  if (phoneInput) rules.push({
    type: FIELD_TYPE.TEXT,
    label: "Phone number",
    required: isRequired(label),
    $input: phoneInput,
    $label: label
  });
  return rules.length > 0 ? rules : null;
};
export const getAllExpOrEduRulesInFill = async isEducation => {
  let sectionAnchor = null;
  let sectionNodes = null;
  const sectionRules = [];
  if (isEducation) sectionAnchor = getFirstOrderedNodeSafe('//span[contains(text(), "Higher education")]');else {
    const applyingSpan = getFirstOrderedNodeSafe('//span[contains(text(), "Are you applying")]');
    sectionAnchor = applyingSpan?.parentElement;
  }
  if (sectionAnchor) sectionNodes = isEducation ? sectionAnchor.parentElement?.querySelectorAll(":scope > div:not([role='button'])") : sectionAnchor.parentElement?.querySelectorAll(":scope > div[class~='xbjudin']");
  if (sectionNodes) for (const sectionNode of sectionNodes) {
    const rules = await collectRules(sectionNode).then(result => result);
    const sectionRule = buildSectionRule(rules, isEducation);
    if (sectionRule) sectionRules.push(sectionRule);
  }
  return sectionRules;
};
const buildSectionRule = (rules, isEducation) => {
  const children = rules.map(rule => {
    if (!STANDALONE_SECTION_LABELS.includes(rule.label)) return rule;
  }).filter(Boolean);
  const options = children.map(child => ({
    label: child.label,
    type: child.type
  }));
  return {
    type: isEducation ? FIELD_TYPE.EDUCATION : FIELD_TYPE.EMPLOYMENT,
    label: isEducation ? "Education" : "workExperience",
    required: true,
    children,
    options
  };
};
const getStandaloneRules = rules => rules.map(rule => {
  if (STANDALONE_SECTION_LABELS.includes(rule.label)) return rule;
}).filter(Boolean);
const extractTextRule = label => {
  const labelText = getLabelText(label);
  if (labelText.toLowerCase().includes("date") || !labelText) return null;
  const required = isRequired(label);
  const input = findInputForLabel(label);
  if (labelText && input) {
    const description = getFieldDescription(labelText);
    return {
      type: FIELD_TYPE.TEXT,
      label: labelText,
      required,
      $input: input,
      $label: label,
      ...(description ? {
        description
      } : {})
    };
  }
  return null;
};
const getFieldDescription = labelText => NAME_FIELD_DESCRIPTIONS[labelText.trim().toLowerCase()];
const extractRadioRule = label => {
  const labelText = getLabelText(label);
  if (!labelText) return null;
  const required = isRequired(label);
  let radioGroup = null;
  let options = [];
  radioGroup = label.closest('[role="radiogroup"]');
  const radios = Array.from(getOrderedNodesSafe(".//input[@type='radio']", radioGroup));
  return radios.length === 0 ? null : (options = radios.map(radio => {
    const optionLabel = radio.parentElement?.nextElementSibling;
    return getLabelText(optionLabel);
  }), radioGroup && options.length > 0) ? {
    type: FIELD_TYPE.RADIO,
    label: labelText,
    required,
    options,
    $input: radios,
    $label: label,
    $radioParent: radioGroup
  } : null;
};
const extractCheckboxRule = label => {
  const labelText = getLabelText(label);
  if (!labelText) return null;
  const required = isRequired(label);
  let container = label.nextElementSibling;
  let checkboxes = Array.from(getOrderedNodesSafe('.//input[@type="checkbox"]', container));
  if (checkboxes.length === 0 && (checkboxes = Array.from(getOrderedNodesSafe('.//input[@type="checkbox"]', label))).length >= 0) container = label;
  if (checkboxes.length === 0) return null;
  let options = checkboxes.map(checkbox => {
    const optionSpan = getFirstOrderedNodeSafe("./ancestor::label//span[normalize-space(text())]", checkbox);
    return getLabelText(optionSpan);
  });
  return (options.length === 1 && options[0] === null && (options = ["yes", "no"]), container) ? {
    type: FIELD_TYPE.CHECKBOX,
    label: labelText,
    required,
    options,
    $label: label,
    $checkboxs: checkboxes
  } : null;
};
const extractSelectRule = async label => {
  const labelText = getLabelText(label);
  if (!labelText) return null;
  const required = isRequired(label);
  const combobox = label.parentElement.nextElementSibling;
  if (combobox) {
    combobox.click();
    const listbox = await getTargetOrTimeout(() => getFirstOrderedNodeSafe("//div[contains(@role, 'listbox') and contains(@aria-label, Degree)]"), () => false, 10);
    if (listbox) {
      const optionNodes = getOrderedNodesSafe('.//div[@role="option"]', listbox);
      const options = optionNodes.map(optionNode => optionNode.textContent?.trim() || "").filter(text => text !== "");
      combobox.click();
      await delay(100);
      return {
        type: FIELD_TYPE.SELECT,
        label: labelText,
        required,
        options,
        $input: INPUT,
        $label: label
      };
    }
  }
  return null;
};
const extractMultiSelectRule = label => {
  const labelText = getLabelText(label);
  if (!labelText) return null;
  const required = isRequired(label);
  let select = null;
  if (label instanceof HTMLLabelElement && label.htmlFor) {
    const labeledElement = document.getElementById(label.htmlFor) as any;
    if (labeledElement && labeledElement.tagName === "SELECT" && labeledElement.multiple) select = labeledElement;
  }
  if (!select) {
    const sibling = label.nextElementSibling;
    if (sibling && sibling.tagName === "SELECT" && sibling.multiple) select = sibling;
  }
  if (!select) {
    const parent = label.parentElement;
    if (parent) select = parent.querySelector("select[multiple]");
  }
  if (select) {
    const options = Array.from(select.options).map(option => option.textContent?.trim() || "").filter(text => text !== "");
    return {
      type: FIELD_TYPE.MULTI_SELECT,
      label: labelText,
      required,
      options,
      $input: select,
      $label: label
    };
  }
  return null;
};
const isRequired = _label => true;
const getLabelText = element => {
  let text = element.textContent?.replace(/\s*\*\s*/g, "").trim() || "";
  return (text = (text = (text = text.replace(/\s*\*\s*$/, "").trim()).replace(/\s*\(required\)\s*$/i, "").trim()).replace(/\s*\(mandatory\)\s*$/i, "").trim()) || null;
};
const findInputForLabel = label => {
  let input = null;
  const labelText = getLabelText(label) || "";
  return /phone/i.test(labelText) && (input = label.querySelector(PHONE_INPUT_SELECTOR) || label.nextElementSibling?.querySelector(PHONE_INPUT_SELECTOR) || label.parentElement?.querySelector(PHONE_INPUT_SELECTOR)) || (input = label.parentElement?.nextElementSibling?.querySelector(TEXT_INPUT_SELECTOR)) ? input : input = getFirstOrderedNodeSafe('./following-sibling::div//button[contains(@aria-controls, "popover")]', label);
};
export async function getFormSnapshot() {
  const snapshot = {};
  const visitedInputs = new Set();
  if (await getWorkExperienceSnapshot()) return await getWorkExperienceSnapshot();
  if (await getEducationSnapshot()) return await getEducationSnapshot();
  const labels = getOrderedNodesSafe(`//*[(self::div or self::label) and contains(@class, "x1e56ztr") and normalize-space(text())] | //${PHONE_NUMBER_LABEL_XPATH}`);
  for (const label of labels) {
    const labelText = getLabelText(label);
    if (!labelText || IGNORED_LABELS.some(ignoredLabel => labelText.includes(ignoredLabel))) continue;
    const input = findInputForLabel(label);
    if (input) {
      if (input.tagName === "INPUT" || input.tagName === "TEXTAREA") {
        const textInput = input;
        if (textInput.type === "hidden" || textInput.type === "file" || textInput.type === "password") continue;
        snapshot[labelText] = textInput.value || "";
        if (textInput instanceof HTMLInputElement) visitedInputs.add(textInput);
      } else if (input.tagName === "BUTTON") {
        const buttonText = input.textContent?.trim() || "";
        if (buttonText && buttonText !== "Select" && buttonText !== "") snapshot[labelText] = buttonText;
      }
    }
  }
  const checkboxGroups = new Map();
  const checkboxes = getOrderedNodesSafe('//input[@type="checkbox"]');
  for (const checkbox of checkboxes) {
    if (visitedInputs.has(checkbox)) continue;
    const labelSpan = getFirstOrderedNodeSafe("./ancestor::label//span[normalize-space(text())][last()]", checkbox);
    const optionText = labelSpan?.textContent?.trim();
    if (!optionText) continue;
    let groupLabel = "Other checkboxes";
    const checkboxLabel = checkbox.closest("label");
    const list = checkboxLabel?.closest('[role="list"]');
    if (list) {
      const listContainer = list.parentElement?.parentElement;
      if (listContainer) {
        const spans = listContainer.querySelectorAll("span");
        for (const span of spans) {
          const spanText = span.textContent?.trim();
          if (spanText && (spanText.length > 10 || spanText.includes("Please") || spanText.includes("select")) && span.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING) {
            groupLabel = getLabelText(span) || groupLabel;
            break;
          }
        }
      }
    }
    if (groupLabel === "Other checkboxes") {
      let ancestor = checkboxLabel?.parentElement;
      while (ancestor && ancestor !== document.body) {
        const previousSiblings = [];
        let previousSibling = ancestor.previousElementSibling;
        while (previousSibling && previousSiblings.length < 5) {
          previousSiblings.push(previousSibling);
          previousSibling = previousSibling.previousElementSibling;
        }
        for (const sibling of previousSiblings) {
          const headingElement = sibling.querySelector ? sibling.querySelector('[class*="x1e56ztr"]') : sibling.matches && sibling.matches('[class*="x1e56ztr"]') ? sibling : null;
          if (headingElement && headingElement.textContent?.trim()) {
            groupLabel = getLabelText(headingElement) || groupLabel;
            break;
          }
        }
        if (groupLabel !== "Other checkboxes") break;
        ancestor = ancestor.parentElement;
      }
    }
    if (checkbox.checked) {
      if (!checkboxGroups.has(groupLabel)) checkboxGroups.set(groupLabel, []);
      checkboxGroups.get(groupLabel).push(optionText);
    }
    visitedInputs.add(checkbox);
  }
  checkboxGroups.forEach((values, groupName) => {
    snapshot[groupName] = values;
  });
  const radioGroups = getOrderedNodesSafe('//div[@role="radiogroup"]');
  for (const radioGroup of radioGroups) {
    const questionSpan = getFirstOrderedNodeSafe(".//span[normalize-space(text())]", radioGroup);
    const question = questionSpan ? getLabelText(questionSpan) : null;
    if (!question) continue;
    const radios = getOrderedNodesSafe('.//input[@type="radio"]', radioGroup);
    for (const radio of radios) if (radio.checked) {
      const optionLabel = radio.parentElement?.nextElementSibling;
      const answer = optionLabel ? getLabelText(optionLabel) : radio.value;
      snapshot[question] = answer || "";
      visitedInputs.add(radio);
      break;
    }
  }
  const selects = getOrderedNodesSafe("//select");
  for (const select of selects) {
    let selectLabel = "";
    if (select.id) {
      const forLabel = document.querySelector(`label[for="${select.id}"]`);
      if (forLabel) selectLabel = getLabelText(forLabel) || "";
    }
    if (!selectLabel && select.name) selectLabel = select.name;
    if (selectLabel) {
      if (select.multiple) {
        const selectedValues = Array.from(select.selectedOptions).map(option => option.textContent?.trim() || option.value);
        snapshot[selectLabel] = selectedValues;
      } else {
        const selectedOption = select.selectedOptions[0];
        snapshot[selectLabel] = selectedOption ? selectedOption.textContent?.trim() || selectedOption.value : "";
      }
    }
  }
  return snapshot;
}
const getWorkExperienceSnapshot = async () => {
  const snapshot = {};
  const sections = getOrderedNodes("//h1[text()='Experience']/following-sibling::div//div[@class[contains(., 'xbjudin')]]");
  if (sections.length === 0) return null;
  for (const section of sections) {
    const entry = {};
    for (const [field, xpath] of Object.entries(GET_WORK_EXPERIENCE_SNAPSHOT_FIELD_XPATHS)) {
      const element = getFirstOrderedNodeSafe(xpath, section) as any;
      if (element) {
        let value = "";
        if (element.tagName === "INPUT" || element.tagName === "TEXTAREA") {
          if (element.type === "checkbox") value = element.checked ? "Yes" : "No";
          value = element.value;
        } else if (element.tagName === "BUTTON") value = element.textContent?.trim() || "";
        entry[field] = value;
      }
    }
    snapshot[`WorkExperience_${Object.keys(snapshot).length + 1}`] = entry;
  }
  return snapshot;
};
const getEducationSnapshot = async () => {
  const snapshot = {};
  const sections = getOrderedNodes("//h1[text()='Education']/following-sibling::div//div[@class[contains(., 'xbjudin')]]");
  if (sections.length === 0) return null;
  for (const section of sections) {
    const entry = {};
    for (const [field, xpath] of Object.entries(GET_EDUCATION_SNAPSHOT_FIELD_XPATHS)) {
      const element = getFirstOrderedNodeSafe(xpath, section) as any;
      if (element) {
        let value = "";
        if (element.tagName === "INPUT" || element.tagName === "TEXTAREA") value = element.value;else if (element.tagName === "BUTTON" || element.tagName === "DIV") value = element.textContent?.trim() || "";
        entry[field] = value;
      }
    }
    snapshot[`Education_${Object.keys(snapshot).length + 1}`] = entry;
  }
  return snapshot;
};

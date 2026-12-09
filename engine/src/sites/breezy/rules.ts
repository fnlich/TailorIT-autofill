import { FIELD_TYPE } from "../../constants/core-enums";
import { getOrderedNodes, getFirstOrderedNode } from "../../core/xpath";
import { buildBreezyPolyglotXpathTextCondition, matchesBreezyLabel, canonicalizeBreezyLabel } from "./polyglot";
import { HARDCODE_KEY } from "../../constants/fill/crawler";
export function getBreezySalaryFieldType(label) {
  return /\b(salary|compensation|pay)\b/i.test(label) ? /\b(range|minimum and maximum|min and max)\b/i.test(label) ? FIELD_TYPE.TEXT : FIELD_TYPE.NUMBER : FIELD_TYPE.TEXT;
}
export { HARDCODE_KEY };
const buildAddButtonXpath = buttonLabel => `.//div[@class="section-footer"]//a[child::span[${buildBreezyPolyglotXpathTextCondition(buttonLabel, phrase => `contains(text(), "${phrase}")`)}]]`;
export const hardCodeConfig = {
  [HARDCODE_KEY.education]: {
    key: HARDCODE_KEY.education,
    container: './/li[@ng-repeat="candidateSchool in candidate.education"]',
    snapshot: '//li[@ng-repeat="candidateSchool in candidate.education"]',
    addButton: buildAddButtonXpath("Add Education"),
    fields: [{
      key: "School",
      xpath: './/input[@ng-model="candidateSchool.school_name"]'
    }, {
      key: "Study",
      xpath: './/input[@ng-model="candidateSchool.field_of_study"]'
    }, {
      key: "Start",
      xpath: './/input[@ng-model="candidateSchool.date_start"]'
    }, {
      key: "End",
      xpath: './/input[@ng-model="candidateSchool.date_end"]'
    }]
  },
  [HARDCODE_KEY.workExperience]: {
    key: HARDCODE_KEY.workExperience,
    container: './/li[@ng-repeat="candidatePosition in candidate.work_history"]',
    snapshot: '//li[@ng-repeat="candidatePosition in candidate.work_history"]',
    addButton: buildAddButtonXpath("Add Position"),
    fields: [{
      key: "Title",
      xpath: './/input[@ng-model="candidatePosition.title"]'
    }, {
      key: "Organization",
      alternateKey: "Company",
      xpath: './/input[@ng-model="candidatePosition.company_name"]'
    }, {
      key: "Start",
      xpath: './/input[@ng-model="candidatePosition.date_start"]'
    }, {
      key: "End",
      xpath: './/input[@ng-model="candidatePosition.date_end"]'
    }, {
      key: "jobDescriptions",
      xpath: './/textarea[@ng-model="candidatePosition.summary"]'
    }]
  }
};
export const getFillingLabels = () => getOrderedNodes(`//h3[contains(@class, "polygot") or child::span[@class="polygot" or contains(@class,"ng-binding")] or @class="polygot" or contains(@class, "ng-binding")]
     | //li[contains(concat(' ', normalize-space(@class), ' '), ' question ')]/descendant::h3[1]`);
export const getRules = async () => {
  const labelNodes = getFillingLabels();
  const rules = [];
  for (const labelNode of labelNodes) {
    const rule = getRuleFromLabel(labelNode);
    if (Array.isArray(rule)) rules.push(...rule);
    if (rule && !Array.isArray(rule)) rules.push(rule);
  }
  return rules;
};
export function findCoverLetterTextarea() {
  const textareas = getOrderedNodes('//textarea[@name="cCoverLetter" or @ng-model="candidate.cover_letter"]');
  if (textareas.length === 0) return null;
  const coverLetterTextarea = textareas.find(textarea => {
    const sectionHeading = textarea.closest?.('div[class*="section"]')?.querySelector("h3");
    return !!sectionHeading && matchesBreezyLabel(getLabelText(sectionHeading), "Cover Letter");
  });
  return coverLetterTextarea ?? textareas[0];
}
const getRuleFromLabel = labelNode => {
  const workHistoryRule = getWorkHistoryRule(labelNode);
  if (workHistoryRule) return workHistoryRule;
  const educationRule = getEducationRule(labelNode);
  if (educationRule) return educationRule;
  const salaryRules = getDesiredSalaryRules(labelNode);
  if (salaryRules) return salaryRules;
  const dateRule = getDateRule(labelNode);
  if (dateRule) return dateRule;
  const inputRule = getInputRule(labelNode);
  if (inputRule) return inputRule;
  const textareaRule = getTextareaRule(labelNode);
  if (textareaRule) return textareaRule;
  const selectRule = getSelectRule(labelNode);
  if (selectRule) return selectRule;
  const radioRule = getRadioRule(labelNode);
  if (radioRule) return radioRule;
  const checkboxRule = getCheckboxRule(labelNode);
  return checkboxRule || null;
};
const getEducationRule = labelNode => {
  const label = getLabelText(labelNode);
  if (label !== "Education") return null;
  const educationItem = getFirstOrderedNode("//h3/parent::div/following-sibling::ul/li", labelNode);
  if (educationItem) {
    const children = [];
    const schoolInput = getFirstOrderedNode('//input[@placeholder="School"]', educationItem);
    const studyInput = getFirstOrderedNode('//input[@placeholder="Study"]', educationItem);
    const summaryTextarea = getFirstOrderedNode('//textarea[@placeholder="Summary"]', educationItem);
    const startDateInput = getFirstOrderedNode('//input[@ng-model="candidateSchool.date_start"]', educationItem);
    const endDateInput = getFirstOrderedNode('//input[@ng-model="candidateSchool.date_end"]', educationItem);
    children.push({
      type: FIELD_TYPE.TEXT,
      label: "School",
      required: true,
      $input: schoolInput,
      $label: labelNode
    });
    children.push({
      type: FIELD_TYPE.TEXT,
      label: "Study",
      required: false,
      $input: studyInput,
      $label: labelNode
    });
    children.push({
      type: FIELD_TYPE.TEXT,
      label: "Summary",
      required: false,
      $input: summaryTextarea,
      $label: labelNode
    });
    children.push({
      type: FIELD_TYPE.DATE,
      label: "Start date",
      required: false,
      $input: startDateInput,
      $label: labelNode
    });
    children.push({
      type: FIELD_TYPE.DATE,
      label: "End date",
      required: false,
      $input: endDateInput,
      $label: labelNode
    });
    const options = children.map(child => ({
      type: child.type,
      label: child.label
    }));
    return {
      label,
      required: false,
      type: FIELD_TYPE.EDUCATION,
      $input: educationItem,
      options,
      children
    };
  }
  return null;
};
const getEduOrWorkExpContainers = isEducation => {
  let containerXpath = "";
  containerXpath = isEducation ? '//li[@ng-repeat="candidateSchool in candidate.education"]' : '//li[@ng-repeat="candidatePosition in candidate.work_history"]';
  const containers = getOrderedNodes(containerXpath, document);
  return containers;
};
export const processEduOrWorkExpRules = isEducation => {
  const containers = getEduOrWorkExpContainers(isEducation);
  let fieldTypes = [];
  let fieldLabels = [];
  if (isEducation) {
    fieldTypes = [FIELD_TYPE.TEXT, FIELD_TYPE.TEXT, FIELD_TYPE.TEXT, FIELD_TYPE.DATE, FIELD_TYPE.DATE];
    fieldLabels = ["School", "Study", "Summary", "Start date", "End date"];
  } else {
    fieldTypes = [FIELD_TYPE.TEXT, FIELD_TYPE.TEXT, FIELD_TYPE.TEXT, FIELD_TYPE.DATE, FIELD_TYPE.DATE];
    fieldLabels = ["Company", "Title", "Summary", "Start date", "End date"];
  }
  if (containers.length > 0) {
    const sectionRules = [];
    for (let i = 0; i < containers.length; i++) {
      const children = [];
      const options = [];
      const container = containers[i];
      const inputs = getOrderedNodes(".//input | .//textarea", container);
      for (let j = 0; j < fieldTypes.length; j++) {
        if (!inputs[j]) continue;
        const fieldType = fieldTypes[j];
        if (fieldType === FIELD_TYPE.TEXT) {
          children.push({
            type: FIELD_TYPE.TEXT,
            label: fieldLabels[j],
            required: false,
            $input: inputs[j],
            $label: container
          });
          options.push({
            type: FIELD_TYPE.TEXT,
            label: fieldLabels[j],
            option: []
          });
        } else if (fieldType === FIELD_TYPE.DATE) {
          children.push({
            type: FIELD_TYPE.DATE,
            label: fieldLabels[j],
            required: false,
            $input: inputs[j],
            $label: container
          });
          options.push({
            type: FIELD_TYPE.DATE,
            label: fieldLabels[j],
            option: []
          });
        } else throw Error(`Unsupported field type: ${fieldType} in Edu/Work Exp processing`);
      }
      sectionRules.push({
        children,
        label: isEducation ? "Education" : "Work History",
        options,
        required: false,
        type: isEducation ? FIELD_TYPE.EDUCATION : FIELD_TYPE.EMPLOYMENT
      });
    }
    return sectionRules;
  }
  return null;
};
const getWorkHistoryRule = labelNode => {
  const label = getLabelText(labelNode);
  if (label !== "Work History") return null;
  const workHistoryItem = getFirstOrderedNode("//h3/parent::div/following-sibling::ul/li", labelNode);
  if (workHistoryItem) {
    const children = [];
    const companyInput = getFirstOrderedNode('//input[@placeholder="School"]', workHistoryItem);
    const titleInput = getFirstOrderedNode('//input[@placeholder="Study"]', workHistoryItem);
    const summaryTextarea = getFirstOrderedNode('//textarea[@placeholder="Summary"]', workHistoryItem);
    const startDateInput = getFirstOrderedNode('//input[@ng-model="candidateSchool.date_start"]', workHistoryItem);
    const endDateInput = getFirstOrderedNode('//input[@ng-model="candidateSchool.date_end"]', workHistoryItem);
    children.push({
      type: FIELD_TYPE.TEXT,
      label: "Company",
      required: true,
      $input: companyInput,
      $label: labelNode
    });
    children.push({
      type: FIELD_TYPE.TEXT,
      label: "Title",
      required: false,
      $input: titleInput,
      $label: labelNode
    });
    children.push({
      type: FIELD_TYPE.TEXT,
      label: "Summary",
      required: false,
      $input: summaryTextarea,
      $label: labelNode
    });
    children.push({
      type: FIELD_TYPE.DATE,
      label: "Start date",
      required: false,
      $input: startDateInput,
      $label: labelNode
    });
    children.push({
      type: FIELD_TYPE.DATE,
      label: "End date",
      required: false,
      $input: endDateInput,
      $label: labelNode
    });
    const options = children.map(child => ({
      type: child.type,
      label: child.label
    }));
    return {
      label,
      required: false,
      type: FIELD_TYPE.EMPLOYMENT,
      $input: workHistoryItem,
      options,
      children
    };
  }
  return null;
};
const getInputRule = labelNode => {
  const label = getLabelText(labelNode);
  const input = getFirstOrderedNode('./following-sibling::input[@type="text" or @type="email"]', labelNode);
  return input ? {
    type: getBreezySalaryFieldType(label),
    label,
    required: isRequired(labelNode),
    $input: input,
    $label: labelNode
  } : null;
};
const getTextareaRule = labelNode => {
  const label = getLabelText(labelNode);
  let textarea = getFirstOrderedNode("../following-sibling::textarea", labelNode);
  return (textarea || (textarea = getFirstOrderedNode("./following-sibling::textarea", labelNode)), textarea) ? {
    type: getBreezySalaryFieldType(label),
    label,
    required: isRequired(labelNode),
    $input: textarea,
    $label: labelNode
  } : null;
};
const getSelectRule = labelNode => {
  const label = getLabelText(labelNode);
  const selectNode = getFirstOrderedNode("./following-sibling::div[@class='dropdown-container']//select | ./following-sibling::select", labelNode);
  if (selectNode) {
    const select = selectNode;
    const options = getSelectOptions(select);
    return {
      type: FIELD_TYPE.SELECT,
      label,
      required: isRequired(labelNode),
      options,
      $input: select,
      $label: labelNode
    };
  }
  return null;
};
const getRadioRule = labelNode => {
  const label = getLabelText(labelNode);
  let radioXpath = './/ancestor::li[contains(@class, "question") or contains(@class, "multiplechoice")]//input[@type="radio"]';
  if (label === "Veteran status") radioXpath = './following-sibling::ul//input[@type="radio" and contains(@id, "vet")]';
  if (label === "Voluntary Self-Identification of Disability") radioXpath = './following-sibling::ul//input[@type="radio" and contains(@id, "disability")]';
  const radios = getOrderedNodes(radioXpath, labelNode);
  if (radios.length > 0) {
    const options = radios.map(radioNode => {
      const radio = radioNode;
      const radioLabel = radio.closest("label") || radio.nextElementSibling;
      return radioLabel?.textContent?.trim() || "";
    });
    return {
      type: FIELD_TYPE.RADIO,
      label,
      required: isRequired(labelNode),
      options,
      $input: radios,
      $label: labelNode,
      $radioParent: labelNode
    };
  }
  return null;
};
const getCheckboxRule = labelNode => {
  const label = getLabelText(labelNode);
  const checkboxes = getOrderedNodes('.//ancestor::li[contains(@class, "question") or contains(@class, "multiplechoice") or contains(@class, "option")]//input[@type="checkbox"]', labelNode);
  if (checkboxes.length > 0) {
    const options = checkboxes.map(checkboxNode => {
      const checkbox = checkboxNode;
      const checkboxLabel = checkbox.closest("label") || checkbox.nextElementSibling;
      return checkboxLabel?.textContent?.trim() || "";
    });
    return {
      type: FIELD_TYPE.CHECKBOX,
      label,
      required: isRequired(labelNode),
      $label: labelNode,
      options,
      $checkboxs: checkboxes
    };
  }
  return null;
};
const getDateRule = labelNode => {
  const label = getLabelText(labelNode);
  const dateInput = getFirstOrderedNode('./following-sibling::input[@type="date"]', labelNode);
  return dateInput ? {
    type: FIELD_TYPE.DATE,
    label,
    required: isRequired(labelNode),
    $input: dateInput,
    $label: labelNode
  } : null;
};
const getDesiredSalaryRules = labelNode => {
  const label = getLabelText(labelNode);
  if (!label.includes("Desired Salary")) return null;
  const rules = [];
  const currencySelect = getFirstOrderedNode("./following::select[@ng-model='candidate.salary.currency']", labelNode);
  const salaryInput = getFirstOrderedNode("./following-sibling::input[@ng-model='candidate.salary.salary']", labelNode);
  const periodSelect = getFirstOrderedNode("./following::select[@ng-model='candidate.salary.period']", labelNode);
  if (currencySelect && salaryInput && periodSelect) {
    const currencyOptions = getSelectOptions(currencySelect);
    const periodOptions = getSelectOptions(periodSelect);
    rules.push({
      type: FIELD_TYPE.SELECT,
      label: "Currency of Desired Salary",
      options: currencyOptions,
      required: isRequired(labelNode),
      $input: currencySelect,
      $label: labelNode
    });
    rules.push({
      type: getBreezySalaryFieldType(label),
      label: /\brange\b/i.test(label) ? "Desired Salary Range" : "Desired Salary Monthly, you must provide a number",
      required: isRequired(labelNode),
      $input: salaryInput,
      $label: labelNode
    });
    rules.push({
      type: FIELD_TYPE.SELECT,
      label: "Period of Desired Salary, must select one, default to Monthly",
      options: periodOptions,
      required: isRequired(labelNode),
      $input: periodSelect,
      $label: labelNode
    });
    return rules;
  }
  return null;
};
const getSelectOptions = select => Array.from(select.options).filter(option => option.value.trim() !== "" && !option.value.trim().startsWith("?")).map(option => option.text.trim());
const getLabelText = labelNode => {
  const labelText = labelNode?.textContent?.replaceAll("*", "").trim() || "";
  return canonicalizeBreezyLabel(labelText);
};
const isRequired = labelNode => {
  const requiredMarker = labelNode.querySelector(".required:not(.ng-hide)");
  return requiredMarker !== null;
};
export const findAndRemoveRule = (rules, label) => {
  const ruleIndex = rules.findIndex(rule => matchesBreezyLabel(rule.label, label));
  return ruleIndex !== -1 ? rules.splice(ruleIndex, 1)[0] : null;
};
export const getSubmitButtonText = () => "Submit";
export const getBreezySubmitButtonXpath = () => `//button[.//span[${buildBreezyPolyglotXpathTextCondition("Submit Application", phrase => `text()="${phrase}"`)}]]`;

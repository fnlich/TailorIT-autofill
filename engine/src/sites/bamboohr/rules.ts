import { clearCustomCheckboxField, clearCustomSelectField, clearInputField, getSelectOptionList } from "./operations";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getOrderedNodesSafe, getFirstOrderedNode } from "../../core/xpath";
import { SHOULD_CLEAR_FIELDS } from "../../constants/sites/bamboohr";
export async function getRules() {
  const formRows = getOrderedNodesSafe(`.//*[@id="careerApplicationForm"]//div[contains(@class, "fab-FormRow")]
    | .//form[@id="job-application-form"]//*[contains(@class, "MuiFormControl-root") or @data-fabric-component="Checkbox"]
    `, document);
  const rules = [];
  const clearHandlers = {
    [FIELD_TYPE.CHECKBOX]: async checkboxRule => {
      await clearCustomCheckboxField(checkboxRule);
    },
    [FIELD_TYPE.SELECT]: async selectRule => {
      await clearCustomSelectField(selectRule.$input);
    },
    [FIELD_TYPE.TEXT]: async textRule => {
      await clearInputField(textRule.$input);
    }
  };
  for (const formRow of formRows) {
    const rule = await getRuleFromRow(formRow);
    if (rule) {
      rules.push(rule);
      const fieldType = rule.type;
      if (SHOULD_CLEAR_FIELDS && clearHandlers[fieldType]) await clearHandlers[fieldType](rule);
    }
  }
  return rules;
}
async function getRuleFromRow(formRow) {
  return formRow instanceof HTMLElement ? (await getCheckboxRule(formRow)) || (await getSelectRule(formRow)) || getTextRule(formRow) || getSpecialRule(formRow) : null;
}
async function getCheckboxRule(formRow) {
  let labelElement = formRow.querySelector("legend");
  let isSingleCheckbox = false;
  if (!labelElement) {
    const checkboxRow = getFirstOrderedNode(`self::*[
        not(child::label)
        and (
          child::div[contains(concat(' ', @class, ' '), ' fab-InputWrapper ')]
          and .//div[contains(concat(' ', @class, ' '), ' fab-Checkbox ')]
        ) or (
          @data-fabric-component="Checkbox"
        )
      ]`, formRow);
    if (!checkboxRow || !(labelElement = formRow.querySelector("label.fab-Checkbox__label") || formRow.querySelector("label.MuiFormControlLabel-root"))) return null;
    isSingleCheckbox = true;
  }
  const label = getLabelText(labelElement);
  if (!label) return null;
  const isRequired = labelElement.classList.contains("fab-RadioGroup__legend--required") || labelElement.classList.contains("fab-CheckboxGroup__legend--required") || isLabelRequired(labelElement) || formRow.getAttribute("aria-required") === "true";
  const optionNodes = getOrderedNodesSafe(`.//*[
      @data-fabric-component="Radio"
      or @data-fabric-component="Checkbox"
      or contains(concat(' ', @class, ' '), ' fab-Radio ')
      or contains(concat(' ', @class, ' '), ' fab-Checkbox ')
    ]`, formRow);
  const checkboxes = [];
  let options = [];
  for (const optionNode of optionNodes) {
    const optionInput = optionNode.querySelector("input[type='radio'], input[type='checkbox']");
    const optionLabel = optionNode.querySelector("label")?.textContent?.trim();
    if (optionInput && optionLabel) {
      checkboxes.push(optionInput);
      options.push(optionLabel);
    }
  }
  if (!checkboxes.length) return null;
  if (label === "Veteran Status") {
    const veteranOptions = await getVeteranStatusOptions();
    if (veteranOptions) options = [...options.slice(0, -1), ...veteranOptions];
  }
  return {
    type: FIELD_TYPE.CHECKBOX,
    label,
    required: isRequired,
    $checkboxs: checkboxes,
    options: isSingleCheckbox ? ["Yes", "No"] : options,
    $input: checkboxes[0],
    $label: labelElement
  };
}
async function getSelectRule(formRow) {
  const selectRow = getFirstOrderedNode("self::*[.//select]", formRow) as HTMLElement;
  if (!selectRow) return null;
  const labelElement = selectRow.querySelector("label");
  if (!labelElement) return null;
  const label = getLabelText(labelElement);
  if (!label) return null;
  const isRequired = isLabelRequired(labelElement);
  const selectToggle = selectRow.querySelector(".fab-Select .fab-SelectToggle");
  const options = await getSelectOptions(selectToggle);
  return options && options.length ? {
    type: FIELD_TYPE.SELECT,
    label,
    required: isRequired,
    options,
    $input: selectToggle,
    $label: labelElement
  } : null;
}
function getTextRule(formRow) {
  const inputRow = getFirstOrderedNode(`self::*[
      .//input[(contains(concat(' ', @class, ' '), ' fabric-') and substring(concat(' ', @class, ' '), string-length(concat(' ', @class, ' ')) - 5) = '-input ') or contains(concat(' ', @class, ' '), ' MuiInputBase-input ')]
      or .//textarea
      or .//label[@for="dateAvailable"]
    ]`, formRow) as HTMLElement;
  if (!inputRow) return null;
  const labelElement = inputRow.querySelector("label");
  if (!labelElement) return null;
  let label = getLabelText(labelElement);
  if (!label) return null;
  let isRequired = isLabelRequired(labelElement);
  if (labelElement.getAttribute("for") === "dateAvailable") {
    isRequired = label.includes("*");
    const labelClone = labelElement.cloneNode(true) as HTMLElement;
    Array.from(labelClone.children).forEach(child => child.remove());
    if (!(label = getLabelText(labelClone))) return null;
  }
  const input = inputRow.querySelector("input, textarea");
  return input ? {
    type: FIELD_TYPE.TEXT,
    label,
    required: isRequired,
    $input: input,
    $label: labelElement
  } : null;
}
async function getSpecialRule(formRow) {
  const labeledRow = getFirstOrderedNode("self::*[.//label[@for and string(@for) != '']]", formRow) as HTMLElement;
  if (!labeledRow) return null;
  const labelElement = labeledRow.querySelector("label");
  if (!labelElement) return null;
  const label = getLabelText(labelElement);
  if (!label) return null;
  const isRequired = isLabelRequired(labelElement);
  return {
    type: FIELD_TYPE.BAMBOOHR_SPECIAL,
    label,
    required: isRequired,
    $label: labelElement
  };
}
async function getVeteranStatusOptions() {
  const veteranStatusField = document.querySelector(".CandidateField--veteranStatuses");
  const selectToggle = veteranStatusField?.querySelector(".fab-Select .fab-SelectToggle") || document.querySelector('[aria-label="Veteran Status –Select–"]');
  if (!selectToggle) return null;
  const options = await getSelectOptions(selectToggle);
  return options;
}
async function getSelectOptions(selectToggle) {
  const optionNodes = await getSelectOptionList(selectToggle);
  const optionTexts = optionNodes.map(optionNode => optionNode?.textContent?.trim());
  return optionTexts;
}
export function findAndRemoveRule(rules, label) {
  const ruleIndex = rules.findIndex(rule => rule.label === label);
  return ruleIndex !== -1 ? rules.splice(ruleIndex, 1)[0] : null;
}
export function getSubmitButtonText() {
  return "Submit Application";
}
function getLabelText(labelElement) {
  return labelElement?.textContent?.replaceAll("*", "").trim();
}
function isLabelRequired(labelElement) {
  return labelElement.classList.contains("fab-Label--required") || !!labelElement.querySelector(".MuiFormLabel-asterisk");
}

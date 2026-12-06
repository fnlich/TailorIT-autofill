var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getRules", () => getRules),
  parcelHelpers.export(exports, "findAndRemoveRule", () => findAndRemoveRule),
  parcelHelpers.export(exports, "getSubmitButtonText", () => getSubmitButtonText);
var _operations = require("~contents/sites/bamboohr/operations"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath");
async function getRules() {
  let formRows = (0, _xpath.getOrderedNodesSafe)(
      `.//*[@id="careerApplicationForm"]//div[contains(@class, "fab-FormRow")]
    | .//form[@id="job-application-form"]//*[contains(@class, "MuiFormControl-root") or @data-fabric-component="Checkbox"]
    `,
      document
    ),
    rules = [],
    shouldClearFields = false,
    clearHandlers = {
      [_enums.FIELD_TYPE.CHECKBOX]: async checkboxRule => {
        await (0, _operations.clearCustomCheckboxField)(checkboxRule)
      },
      [_enums.FIELD_TYPE.SELECT]: async selectRule => {
        await (0, _operations.clearCustomSelectField)(selectRule.$input)
      },
      [_enums.FIELD_TYPE.TEXT]: async textRule => {
        await (0, _operations.clearInputField)(textRule.$input)
      }
    };
  for (let formRow of formRows) {
    let rule = await getRuleFromRow(formRow);
    if (rule) {
      rules.push(rule);
      let fieldType = rule.type;
      shouldClearFields && clearHandlers[fieldType] && await clearHandlers[fieldType](rule)
    }
  }
  return rules
}
async function getRuleFromRow(formRow) {
  return formRow instanceof HTMLElement
    ? await getCheckboxRule(formRow) || await getSelectRule(formRow) || getTextRule(formRow) || getSpecialRule(formRow)
    : null
}
async function getCheckboxRule(formRow) {
  let labelElement = formRow.querySelector("legend"),
    isSingleCheckbox = false;
  if (!labelElement) {
    let checkboxRow = (0, _xpath.getFirstOrderedNode)(
      `self::*[
        not(child::label)
        and (
          child::div[contains(concat(' ', @class, ' '), ' fab-InputWrapper ')]
          and .//div[contains(concat(' ', @class, ' '), ' fab-Checkbox ')]
        ) or (
          @data-fabric-component="Checkbox"
        )
      ]`,
      formRow
    );
    if (!checkboxRow
      || !(labelElement = formRow.querySelector("label.fab-Checkbox__label") || formRow.querySelector("label.MuiFormControlLabel-root")))
      return null;
    isSingleCheckbox = true
  }
  let label = getLabelText(labelElement);
  if (!label) return null;
  let isRequired = labelElement.classList.contains("fab-RadioGroup__legend--required")
      || labelElement.classList.contains("fab-CheckboxGroup__legend--required")
      || isLabelRequired(labelElement)
      || "true" === formRow.getAttribute("aria-required"),
    optionNodes = (0, _xpath.getOrderedNodesSafe)(
      `.//*[
      @data-fabric-component="Radio"
      or @data-fabric-component="Checkbox"
      or contains(concat(' ', @class, ' '), ' fab-Radio ')
      or contains(concat(' ', @class, ' '), ' fab-Checkbox ')
    ]`,
      formRow
    ),
    checkboxes = [],
    options = [];
  for (let optionNode of optionNodes) {
    let optionInput = optionNode.querySelector("input[type='radio'], input[type='checkbox']"),
      optionLabel = optionNode.querySelector("label")?.textContent?.trim();
    optionInput && optionLabel && (checkboxes.push(optionInput), options.push(optionLabel))
  }
  if (!checkboxes.length) return null;
  if ("Veteran Status" === label) {
    let veteranOptions = await getVeteranStatusOptions();
    veteranOptions && (options = [...options.slice(0, -1), ...veteranOptions])
  }
  return {
    type: _enums.FIELD_TYPE.CHECKBOX,
    label: label,
    required: isRequired,
    $checkboxs: checkboxes,
    options: isSingleCheckbox ? ["Yes", "No"] : options,
    $input: checkboxes[0],
    $label: labelElement
  }
}
async function getSelectRule(formRow) {
  let selectRow = (0, _xpath.getFirstOrderedNode)("self::*[.//select]", formRow);
  if (!selectRow) return null;
  let labelElement = selectRow.querySelector("label");
  if (!labelElement) return null;
  let label = getLabelText(labelElement);
  if (!label) return null;
  let isRequired = isLabelRequired(labelElement),
    selectToggle = selectRow.querySelector(".fab-Select .fab-SelectToggle"),
    options = await getSelectOptions(selectToggle);
  return options && options.length
    ? {
      type: _enums.FIELD_TYPE.SELECT,
      label: label,
      required: isRequired,
      options: options,
      $input: selectToggle,
      $label: labelElement
    }
    : null
}
function getTextRule(formRow) {
  let inputRow = (0, _xpath.getFirstOrderedNode)(
    `self::*[
      .//input[(contains(concat(' ', @class, ' '), ' fabric-') and substring(concat(' ', @class, ' '), string-length(concat(' ', @class, ' ')) - 5) = '-input ') or contains(concat(' ', @class, ' '), ' MuiInputBase-input ')]
      or .//textarea
      or .//label[@for="dateAvailable"]
    ]`,
    formRow
  );
  if (!inputRow) return null;
  let labelElement = inputRow.querySelector("label");
  if (!labelElement) return null;
  let label = getLabelText(labelElement);
  if (!label) return null;
  let isRequired = isLabelRequired(labelElement);
  if ("dateAvailable" === labelElement.getAttribute("for")) {
    isRequired = label.includes("*");
    let labelClone = labelElement.cloneNode(true);
    if (Array.from(labelClone.children).forEach(child => child.remove()),
      !(label = getLabelText(labelClone))) return null
  }
  let input = inputRow.querySelector("input, textarea");
  return input ? {
    type: _enums.FIELD_TYPE.TEXT,
    label: label,
    required: isRequired,
    $input: input,
    $label: labelElement
  } : null
}
async function getSpecialRule(formRow) {
  let labeledRow = (0, _xpath.getFirstOrderedNode)("self::*[.//label[@for and string(@for) != '']]", formRow);
  if (!labeledRow) return null;
  let labelElement = labeledRow.querySelector("label");
  if (!labelElement) return null;
  let label = getLabelText(labelElement);
  if (!label) return null;
  let isRequired = isLabelRequired(labelElement);
  return {
    type: _enums.FIELD_TYPE.BAMBOOHR_SPECIAL,
    label: label,
    required: isRequired,
    $label: labelElement
  }
}
async function getVeteranStatusOptions() {
  let veteranStatusField = document.querySelector(".CandidateField--veteranStatuses"),
    selectToggle = veteranStatusField?.querySelector(".fab-Select .fab-SelectToggle")
      || document.querySelector('[aria-label="Veteran Status –Select–"]');
  if (!selectToggle) return null;
  let options = await getSelectOptions(selectToggle);
  return options
}
async function getSelectOptions(selectToggle) {
  let optionNodes = await (0, _operations.getSelectOptionList)(selectToggle),
    optionTexts = optionNodes.map(optionNode => optionNode?.textContent?.trim());
  return optionTexts
}
function findAndRemoveRule(rules, label) {
  let ruleIndex = rules.findIndex(rule => rule.label === label);
  return -1 !== ruleIndex ? rules.splice(ruleIndex, 1)[0] : null
}
function getSubmitButtonText() {
  return "Submit Application"
}
function getLabelText(labelElement) {
  return labelElement?.textContent?.replaceAll("*", "").trim()
}
function isLabelRequired(labelElement) {
  return labelElement.classList.contains("fab-Label--required") || !!labelElement.querySelector(".MuiFormLabel-asterisk")
}

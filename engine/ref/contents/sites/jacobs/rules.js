var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "UPPERCASE_XPATH", () => UPPERCASE_XPATH),
  parcelHelpers.export(exports, "LOWERCASE_XPATH", () => LOWERCASE_XPATH),
  parcelHelpers.export(exports, "getFormContainer", () => getFormContainer),
  parcelHelpers.export(exports, "validateExperienceRow", () => validateExperienceRow),
  parcelHelpers.export(exports, "validateEducationRow", () => validateEducationRow),
  parcelHelpers.export(exports, "validateExperienceSection", () => validateExperienceSection),
  parcelHelpers.export(exports, "validateEducationSection", () => validateEducationSection),
  parcelHelpers.export(exports, "getCleanLabelText", () => getCleanLabelText),
  parcelHelpers.export(exports, "isAutoCompleteSelect", () => isAutoCompleteSelect),
  parcelHelpers.export(exports, "getEducationRules", () => getEducationRules),
  parcelHelpers.export(exports, "getExperienceRules", () => getExperienceRules),
  parcelHelpers.export(exports, "isPasswordRule", () => isPasswordRule),
  parcelHelpers.export(
    exports,
    "isAcceptAcknowledgementRule",
    () => isAcceptAcknowledgementRule
  ),
  parcelHelpers.export(exports, "getLocalOnlyAutofillRules", () => getLocalOnlyAutofillRules),
  parcelHelpers.export(exports, "getAutofillRules", () => getAutofillRules),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot),
  parcelHelpers.export(exports, "jacobsXpaths", () => jacobsXpaths);
var _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _answer = require("./answer");
function classContainsXPath(className) {
  return`contains(concat(" ", normalize-space(@class), " "), " ${className} ")`
}
let UPPERCASE_XPATH = "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  LOWERCASE_XPATH = "abcdefghijklmnopqrstuvwxyz",
  FORM_XPATH = `//form[${classContainsXPath("tpt_wizard")}]`,
  WIZARD_FIELD_HIDDEN_CONDITION = classContainsXPath("WizardFieldHidden"),
  LOWERCASE_TEXT_XPATH = `translate(normalize-space(.), '${UPPERCASE_XPATH}', '${LOWERCASE_XPATH}')`,
  VISIBLE_CONDITION = `not(@hidden) and not(ancestor::*[@hidden]) and not(${WIZARD_FIELD_HIDDEN_CONDITION}) and not(ancestor::*[${WIZARD_FIELD_HIDDEN_CONDITION}])`,
  FILLABLE_CONTROL_CONDITION = `not(@type="hidden") and not(@type="file") and not(@type="button") and not(@type="submit") and not(@type="reset") and not(${WIZARD_FIELD_HIDDEN_CONDITION}) and not(ancestor::*[${WIZARD_FIELD_HIDDEN_CONDITION}])`,
  FIELD_CONTROL_XPATH = `.//*[self::input or self::select or self::textarea][${FILLABLE_CONTROL_CONDITION}][1]`,
  FIELD_CONTROLS_XPATH = `.//*[self::input or self::select or self::textarea][${FILLABLE_CONTROL_CONDITION}]`,
  REGULAR_FIELD_SPECS_XPATH = `.//div[${classContainsXPath("fieldSpec")}][${VISIBLE_CONDITION}][not(ancestor::div[${classContainsXPath("datasetcontent")}])][not(${classContainsXPath("datasetField")})][not(${classContainsXPath("FileField")})][not(${classContainsXPath("ButtonBarField")})][not(${classContainsXPath("formContainer")})][not(ancestor::div[${classContainsXPath("formContainer")}])][not(ancestor::div[${classContainsXPath("schemaFieldContainer")}])][${FIELD_CONTROLS_XPATH}]`,
  JOB_SPECIFIC_FIELD_SPECS_XPATH = `.//div[${classContainsXPath("schemaFieldContainer")}]//div[${classContainsXPath("formfieldSpec")}][${VISIBLE_CONDITION}][not(ancestor::div[${classContainsXPath("datasetcontent")}])][${FIELD_CONTROLS_XPATH}]`,
  VISIBLE_ROW_CONDITION = `${classContainsXPath("datasetField__row")} and not(${classContainsXPath("datasetField__row--sample")}) and not(@hidden) and not(@aria-hidden="true") and not(ancestor::*[@hidden])`,
  DATASET_CONTENT_CONDITION = `${classContainsXPath("datasetcontent")} and @role="group"`,
  EDUCATION_ROW_FIELDS_CONDITION = './/div[@data-schema-field-id="2021"] and .//div[@data-schema-field-id="1865"] and .//div[@data-schema-field-id="2106"]',
  EXPERIENCE_ROW_FIELDS_CONDITION = './/div[@data-schema-field-id="1870"] and .//div[@data-schema-field-id="2108"] and .//div[@data-schema-field-id="3487"]',
  EDUCATION_CONTAINER_XPATH = withinForm(`//div[${DATASET_CONTENT_CONDITION}][.//fieldset[${classContainsXPath("datasetField__row")}][${EDUCATION_ROW_FIELDS_CONDITION}]]`),
  EXPERIENCE_CONTAINER_XPATH = withinForm(`//div[${DATASET_CONTENT_CONDITION}][.//fieldset[${classContainsXPath("datasetField__row")}][${EXPERIENCE_ROW_FIELDS_CONDITION}]]`),
  EDUCATION_ROWS_XPATH = `${EDUCATION_CONTAINER_XPATH}//fieldset[${VISIBLE_ROW_CONDITION}]`,
  EXPERIENCE_ROWS_XPATH = `${EXPERIENCE_CONTAINER_XPATH}//fieldset[${VISIBLE_ROW_CONDITION}]`,
  ROW_FIELD_SPECS_XPATH = `.//div[${classContainsXPath("fieldSpec")} and ${VISIBLE_CONDITION} and ${FIELD_CONTROLS_XPATH}]`,
  FILE_FIELD_XPATH = `//div[${classContainsXPath("FileField")}][${VISIBLE_CONDITION}][.//input[@type="file" and not(@disabled)]]`,
  RESUME_LABEL_CONDITION = `.//label[contains(${LOWERCASE_TEXT_XPATH}, "resume") or contains(${LOWERCASE_TEXT_XPATH}, "cv")]`,
  ADDITIONAL_FILE_LABEL_CONDITION = `.//label[contains(${LOWERCASE_TEXT_XPATH}, "upload additional file")]`,
  RESUME_FILE_INPUT_XPATH = `${FORM_XPATH}${FILE_FIELD_XPATH}[${RESUME_LABEL_CONDITION}]//input[@type="file" and not(@disabled)][1]`,
  ADDITIONAL_FILE_INPUT_XPATH = `${FORM_XPATH}${FILE_FIELD_XPATH}[${ADDITIONAL_FILE_LABEL_CONDITION}]//input[@type="file" and not(@disabled)][1]`,
  ATTACHMENT_FILE_FIELD_XPATH = withinForm(`${FILE_FIELD_XPATH}[${RESUME_LABEL_CONDITION} or ${ADDITIONAL_FILE_LABEL_CONDITION}]`),
  ATTACHMENT_FILE_INPUT_XPATH = `${ATTACHMENT_FILE_FIELD_XPATH}//input[@type="file" and not(@disabled)][1]`,
  EDUCATION_ROW_FIELD_CHECKS = [
    {
      label: "College/university name",
      xpath: './/div[@data-schema-field-id="2021"]//select'
    },
    { label: "Level", xpath: './/div[@data-schema-field-id="1865"]//select' },
    {
      label: "Program/major",
      xpath: './/div[@data-schema-field-id="2106"]//select'
    },
    {
      label: "Start date (Month/Year)",
      xpath: './/div[@data-schema-field-id="1868"]//input[@type="month" and not(@hidden) and not(ancestor::*[@hidden])]'
    },
    {
      label: "End date (Month/Year)",
      xpath: './/div[@data-schema-field-id="1867"]//input[@type="month" and not(@hidden) and not(ancestor::*[@hidden])]'
    },
    {
      label: "Degree received? - Yes",
      xpath: './/div[@data-schema-field-id="3488"]//div[@role="radiogroup"]//input[@type="radio" and (@data-option-name="Yes" or following-sibling::label[contains(normalize-space(.), "Yes")])]'
    },
    {
      label: "Degree received? - No",
      xpath: './/div[@data-schema-field-id="3488"]//div[@role="radiogroup"]//input[@type="radio" and (@data-option-name="No" or following-sibling::label[contains(normalize-space(.), "No")])]'
    }
  ],
  EXPERIENCE_ROW_FIELD_CHECKS = [
    {
      label: "Company",
      xpath: './/div[@data-schema-field-id="1870"]//input[@type="text" and not(@type="hidden") and not(@hidden) and not(ancestor::*[@hidden])]'
    },
    {
      label: "Position title",
      xpath: './/div[@data-schema-field-id="2108"]//input[@type="text" and not(@type="hidden") and not(@hidden) and not(ancestor::*[@hidden])]'
    },
    {
      label: "Start date (Month/Year)",
      xpath: './/div[@data-schema-field-id="1872"]//input[@type="month" and not(@hidden) and not(ancestor::*[@hidden])]'
    },
    {
      label: "End date (Month/Year)",
      xpath: './/div[@data-schema-field-id="1871"]//input[@type="month" and not(@hidden) and not(ancestor::*[@hidden])]'
    },
    {
      label: "Current employer? - Yes",
      xpath: './/div[@data-schema-field-id="3487"]//div[@role="radiogroup"]//input[@type="radio" and (@data-option-name="Yes" or following-sibling::label[contains(normalize-space(.), "Yes")])]'
    },
    {
      label: "Current employer? - No",
      xpath: './/div[@data-schema-field-id="3487"]//div[@role="radiogroup"]//input[@type="radio" and (@data-option-name="No" or following-sibling::label[contains(normalize-space(.), "No")])]'
    }
  ];
function withinForm(relativeXPath) {
  return`${FORM_XPATH}${relativeXPath}`
}
let EXPERIENCE_ADD_BUTTON_XPATH = withinForm(`//div[${DATASET_CONTENT_CONDITION}][.//fieldset[${classContainsXPath("datasetField__row")}][${EXPERIENCE_ROW_FIELDS_CONDITION}]]//div[${classContainsXPath("datasetField__button--add")}]//a[${classContainsXPath("action--add")} and @role="button"]`),
  EDUCATION_ADD_BUTTON_XPATH = withinForm(`//div[${DATASET_CONTENT_CONDITION}][.//fieldset[${classContainsXPath("datasetField__row")}][${EDUCATION_ROW_FIELDS_CONDITION}]]//div[${classContainsXPath("datasetField__button--add")}]//a[${classContainsXPath("action--add")} and @role="button"]`);
function getFormContainer() {
  return (0, _xpath.getFirstOrderedNodeSafe)(FORM_XPATH)
}
function getFieldSpecs(form) {
  let regularFieldSpecs = (0, _xpath.getOrderedNodesSafe)(REGULAR_FIELD_SPECS_XPATH, form),
    jobSpecificFieldSpecs = (0, _xpath.getOrderedNodesSafe)(JOB_SPECIFIC_FIELD_SPECS_XPATH, form);
  return [...regularFieldSpecs, ...jobSpecificFieldSpecs]
}
function getEducationRows() {
  return (0, _xpath.getOrderedNodesSafe)(EDUCATION_ROWS_XPATH)
}
function getExperienceRows() {
  return (0, _xpath.getOrderedNodesSafe)(EXPERIENCE_ROWS_XPATH)
}
function hasXPathNode(xpath, contextNode) {
  return !!(0, _xpath.getFirstOrderedNodeSafe)(xpath, contextNode)
}
function validateExperienceRow(row) {
  let missingFields = [], rowId = row.id || "";
  for (let fieldCheck of ((row.hidden || "true" === row.getAttribute("aria-hidden") || row.classList.contains("datasetField__row--sample"))
    && missingFields.push("Visible experience row"),
    EXPERIENCE_ROW_FIELD_CHECKS))
    hasXPathNode(fieldCheck.xpath, row) || missingFields.push(fieldCheck.label);
  return { rowId: rowId, valid: 0 === missingFields.length, missingFields: missingFields }
}
function getValidExperienceRows() {
  return getExperienceRows().filter(row => validateExperienceRow(row).valid)
}
function validateEducationRow(row) {
  let missingFields = [], rowId = row.id || "";
  for (let fieldCheck of ((row.hidden || "true" === row.getAttribute("aria-hidden") || row.classList.contains("datasetField__row--sample"))
    && missingFields.push("Visible education row"),
    EDUCATION_ROW_FIELD_CHECKS))
    hasXPathNode(fieldCheck.xpath, row) || missingFields.push(fieldCheck.label);
  return { rowId: rowId, valid: 0 === missingFields.length, missingFields: missingFields }
}
function getValidEducationRows() {
  return getEducationRows().filter(row => validateEducationRow(row).valid)
}
function validateExperienceSection(expectedCount) {
  let containerFound = hasXPathNode(EXPERIENCE_CONTAINER_XPATH),
    addButtonFound = hasXPathNode(EXPERIENCE_ADD_BUTTON_XPATH),
    rowResults = getExperienceRows().map(validateExperienceRow),
    rowCount = rowResults.length,
    validRowCount = rowResults.filter(rowResult => rowResult.valid).length,
    countMatched = null == expectedCount ? rowCount > 0 : rowCount === expectedCount;
  return {
    valid: containerFound && addButtonFound && countMatched,
    containerFound: containerFound,
    addButtonFound: addButtonFound,
    countMatched: countMatched,
    actualCount: rowCount,
    rowCount: rowCount,
    validRowCount: validRowCount,
    expectedCount: expectedCount,
    rows: rowResults
  }
}
function validateEducationSection(expectedCount) {
  let containerFound = hasXPathNode(EDUCATION_CONTAINER_XPATH),
    addButtonFound = hasXPathNode(EDUCATION_ADD_BUTTON_XPATH),
    rowResults = getEducationRows().map(validateEducationRow),
    rowCount = rowResults.length,
    validRowCount = rowResults.filter(rowResult => rowResult.valid).length,
    countMatched = null == expectedCount ? rowCount > 0 : rowCount === expectedCount;
  return {
    valid: containerFound && addButtonFound && countMatched,
    containerFound: containerFound,
    addButtonFound: addButtonFound,
    countMatched: countMatched,
    actualCount: rowCount,
    rowCount: rowCount,
    validRowCount: validRowCount,
    expectedCount: expectedCount,
    rows: rowResults
  }
}
function getRowFieldSpecs(row) {
  return (0, _xpath.getOrderedNodesSafe)(ROW_FIELD_SPECS_XPATH, row)
}
function getFieldControl(fieldSpec) {
  return (0, _xpath.getFirstOrderedNodeSafe)(FIELD_CONTROL_XPATH, fieldSpec)
}
function isFillableControl(control) {
  return !(!(control instanceof HTMLInputElement
        || control instanceof HTMLSelectElement
        || control instanceof HTMLTextAreaElement)
      || control.closest(".WizardFieldHidden"))
    && (!(control instanceof HTMLInputElement) || !["hidden", "file", "button", "submit", "reset"].includes(control.type))
}
function getFillableControls(fieldSpec) {
  return Array.from(fieldSpec.querySelectorAll("input, select, textarea")).filter(isFillableControl)
}
function getFieldLabelElement(fieldSpec) {
  return (0, _xpath.getFirstOrderedNodeSafe)(
    "./label[1] | ./fieldset/legend[1] | .//label[1] | .//legend[1]",
    fieldSpec
  )
}
function getPrimaryControl(fieldSpec, labelElement) {
  let controls = getFillableControls(fieldSpec);
  if (!controls.length) return null;
  if (!labelElement) return controls[0];
  let controlAfterLabel = controls.find(control => !!(labelElement.compareDocumentPosition(control) & Node.DOCUMENT_POSITION_FOLLOWING));
  return controlAfterLabel || controls[0] || getFieldControl(fieldSpec)
}
function getCleanLabelText(labelElement) {
  if (!labelElement) return "";
  let ignoredClassNames = new Set(["labelRequiredIcon", "screenReaderVisibility"]),
    labelText = Array
      .from(labelElement.childNodes)
      .filter(childNode => {
        let childElement = childNode,
          classNames = childElement.classList ? Array.from(childElement.classList) : [];
        return !childElement.id?.endsWith("-labelValue") && !classNames.some(className => ignoredClassNames.has(className))
      })
      .map(childNode => childNode.textContent || "")
      .join("");
  return (0, _answer.normalizeText)(labelText).replace(/\s*\*\s*$/, "").trim()
}
function isFieldRequired(fieldSpec, control, labelElement) {
  return fieldSpec.classList.contains("isRequired")
    || control.hasAttribute("required")
    || "true" === control.getAttribute("required")
    || "true" === control.getAttribute("data-required")
    || "true" === control.getAttribute("aria-required")
    || /\*/.test(labelElement?.textContent || "")
}
function isAutoCompleteSelect(select) {
  return select.classList.contains("AutoCompleteField")
    || select.classList.contains("AutocompleteSelectFieldChildHtmlElement")
}
function getSelectOptions(select) {
  return isAutoCompleteSelect(select)
    ? []
    : Array
      .from(select.options)
      .map(option => (0, _answer.normalizeText)(option.textContent || option.value))
      .filter(optionText => optionText && !/^select (an?|a) /i.test(optionText) && !/^not required$/i.test(optionText))
}
function getRadioInputs(fieldSpec) {
  return (0, _xpath.getOrderedNodesSafe)('.//input[@type="radio"]', fieldSpec)
}
function getCheckboxInputs(fieldSpec) {
  return (0, _xpath.getOrderedNodesSafe)('.//input[@type="checkbox"]', fieldSpec)
}
function getOptionLabel(input) {
  let labelElement = (0, _xpath.getFirstOrderedNodeSafe)(
    `./ancestor::form[1]//label[@for=${(0, _xpath.escapeXPath)(input.id)}][1]`,
    input
  );
  return (0, _answer.normalizeText)(labelElement?.textContent || input.getAttribute("data-option-name") || input.value)
}
function summarizeChildRules(childRules) {
  return childRules.map(childRule => ({
    label: childRule.label,
    type: childRule.type,
    options: "options" in childRule ? childRule.options : undefined
  }))
}
async function buildFieldRule(fieldSpec) {
  let labelElement = getFieldLabelElement(fieldSpec),
    control = getPrimaryControl(fieldSpec, labelElement),
    label = getCleanLabelText(labelElement);
  if (!control || !label) return null;
  if (control instanceof HTMLInputElement && "radio" === control.type) {
    let radios = getRadioInputs(fieldSpec);
    return radios.length
      ? {
        label: label,
        type: _enums.FIELD_TYPE.RADIOGROUP,
        required: radios.some(radio => isFieldRequired(fieldSpec, radio, labelElement)),
        options: radios.map(getOptionLabel).filter(Boolean),
        $label: labelElement || fieldSpec,
        $input: radios[0],
        $radioParent: fieldSpec,
        $radios: radios
      }
      : null
  }
  if (control instanceof HTMLInputElement && "checkbox" === control.type) {
    let checkboxes = getCheckboxInputs(fieldSpec),
      checkboxInputs = checkboxes.length ? checkboxes : [control];
    return {
      label: label,
      type: _enums.FIELD_TYPE.CHECKBOX,
      required: checkboxInputs.some(checkbox => isFieldRequired(fieldSpec, checkbox, labelElement)),
      options: checkboxInputs.map(getOptionLabel).filter(Boolean),
      $label: labelElement || fieldSpec,
      $input: control,
      $checkboxs: checkboxInputs
    }
  }
  if (control instanceof HTMLSelectElement) {
    let selectType = control.multiple ? _enums.FIELD_TYPE.MULTI_SELECT : _enums.FIELD_TYPE.SELECT;
    return {
      label: label,
      type: selectType,
      required: isFieldRequired(fieldSpec, control, labelElement),
      options: getSelectOptions(control),
      $label: labelElement || fieldSpec,
      $input: control
    }
  }
  let textRule = {
    label: label,
    type: _enums.FIELD_TYPE.TEXT,
    required: isFieldRequired(fieldSpec, control, labelElement),
    $label: labelElement || fieldSpec,
    $input: control
  };
  return "what is your expected annual salary" === (0, _answer.normalizeText)(label).replace(/[?:.]+$/g, "").toLowerCase()
    && (textRule.description = "Please return a specific number only."),
    textRule
}
async function extractRowRules(row) {
  let rowRules = [];
  for (let fieldSpec of getRowFieldSpecs(row)) {
    let rule = await buildFieldRule(fieldSpec);
    rule && rowRules.push(rule)
  }
  return rowRules
}
async function getEducationRules() {
  let educationRules = [];
  for (let row of getValidEducationRows()) {
    let childRules = await extractRowRules(row);
    childRules.length
      && educationRules.push({
        label: "Education",
        type: _enums.FIELD_TYPE.EDUCATION,
        required: true,
        children: childRules,
        options: summarizeChildRules(childRules),
        $input: row
      })
  }
  return educationRules
}
async function getExperienceRules() {
  let experienceRules = [];
  for (let row of getValidExperienceRows()) {
    let childRules = await extractRowRules(row);
    childRules.length
      && experienceRules.push({
        label: "Employment",
        type: _enums.FIELD_TYPE.EMPLOYMENT,
        required: childRules.some(childRule => childRule.required),
        children: childRules,
        options: summarizeChildRules(childRules),
        $input: row
      })
  }
  return experienceRules
}
function isPasswordRule(rule) {
  let input = rule.$input;
  return rule.type === _enums.FIELD_TYPE.TEXT && "password" === String(input?.type || "").toLowerCase()
}
function getFieldSpecContainer(rule) {
  let input = rule.$input;
  return input
    ? (0, _xpath.getFirstOrderedNodeSafe)(
      './ancestor::div[contains(concat(" ", normalize-space(@class), " "), " fieldSpec ")][1]',
      input
    )
    : null
}
function isAcceptAcknowledgementRule(rule) {
  if (rule.type !== _enums.FIELD_TYPE.CHECKBOX) return false;
  let normalizedLabel = (0, _answer.normalizeText)(rule.label).toLowerCase(),
    input = rule.$input;
  return input?.id === "1577"
    || "i accept and acknowledge" === normalizedLabel
    || normalizedLabel.startsWith("i accept and acknowledge")
    || getFieldSpecContainer(rule)?.id === "fieldSpecContainer1577"
}
function getLocalOnlyAutofillRules(rules) {
  return rules.filter(isAcceptAcknowledgementRule)
}
function getAutofillRules(rules) {
  return rules.filter(rule => !isPasswordRule(rule) && !isAcceptAcknowledgementRule(rule))
}
function isRadioChecked(radio) {
  return radio.checked || "true" === radio.getAttribute("aria-checked")
}
async function extractRules() {
  let form = getFormContainer(), rules = [];
  if (!form) return rules;
  for (let fieldSpec of getFieldSpecs(form)) {
    let rule = await buildFieldRule(fieldSpec);
    rule && rules.push(rule)
  }
  return rules.push(...await getEducationRules()),
    rules.push(...await getExperienceRules()),
    rules
}
function getRuleValue(rule) {
  if (rule.type === _enums.FIELD_TYPE.TEXT) {
    let textRule = rule;
    return textRule.$input.value || ""
  }
  if (rule.type === _enums.FIELD_TYPE.SELECT || rule.type === _enums.FIELD_TYPE.MULTI_SELECT) {
    let selectRule = rule,
      select = selectRule.$input,
      selectedLabels = Array
        .from(select.selectedOptions || [])
        .map(option => (0, _answer.normalizeText)(option.textContent || option.value))
        .filter(optionText => "select an option" !== optionText.toLowerCase())
        .filter(Boolean),
      selectValue = (0, _answer.normalizeText)(select.value);
    return selectedLabels.length ? selectedLabels.join(", ") : "select an option" === selectValue.toLowerCase() ? "" : selectValue
  }
  if (rule.type === _enums.FIELD_TYPE.CHECKBOX) {
    let checkboxRule = rule,
      checkedLabels = (checkboxRule.$checkboxs || [])
        .filter(checkbox => checkbox.checked)
        .map(checkedBox => getOptionLabel(checkedBox))
        .filter(Boolean);
    return checkedLabels.length > 0 ? checkedLabels.join(", ") : checkboxRule.$input?.checked ? "Yes" : "No"
  }
  if (rule.type === _enums.FIELD_TYPE.RADIOGROUP) {
    let radioRule = rule,
      radios = radioRule.$radios || [],
      checkedRadio = radios.find(isRadioChecked);
    return checkedRadio ? getOptionLabel(checkedRadio) : ""
  }
  return ""
}
function snapshotGroupRules(groupRules) {
  return groupRules.map(groupRule => {
    let rowSnapshot = {},
      children = "children" in groupRule ? groupRule.children : [];
    for (let child of children || []) rowSnapshot[child.label] = getRuleValue(child);
    return rowSnapshot
  })
}
async function getFormSnapshot() {
  let snapshot = {},
    rules = getAutofillRules(await extractRules());
  for (let rule of rules)
    rule.type !== _enums.FIELD_TYPE.EDUCATION
      && rule.type !== _enums.FIELD_TYPE.EMPLOYMENT
      && (snapshot[rule.label] = getRuleValue(rule));
  return snapshot.education = snapshotGroupRules(await getEducationRules()),
    snapshot.employment = snapshotGroupRules(await getExperienceRules()),
    snapshot
}
let jacobsXpaths = {
  form: FORM_XPATH,
  regularFieldSpecs: REGULAR_FIELD_SPECS_XPATH,
  jobSpecificFieldSpecs: JOB_SPECIFIC_FIELD_SPECS_XPATH,
  rowFieldSpecs: ROW_FIELD_SPECS_XPATH,
  fieldControl: FIELD_CONTROL_XPATH,
  educationContainer: EDUCATION_CONTAINER_XPATH,
  experienceContainer: EXPERIENCE_CONTAINER_XPATH,
  educationRows: EDUCATION_ROWS_XPATH,
  experienceRows: EXPERIENCE_ROWS_XPATH,
  educationAddButton: EDUCATION_ADD_BUTTON_XPATH,
  experienceAddButton: EXPERIENCE_ADD_BUTTON_XPATH,
  experienceRowFieldChecks: EXPERIENCE_ROW_FIELD_CHECKS,
  resumeFileInput: RESUME_FILE_INPUT_XPATH,
  additionalFileInput: ADDITIONAL_FILE_INPUT_XPATH,
  attachmentFileField: ATTACHMENT_FILE_FIELD_XPATH,
  attachmentFileInput: ATTACHMENT_FILE_INPUT_XPATH,
  submitButton: withinForm('//button[@name="save" and @type="submit" and contains(concat(" ", normalize-space(@class), " "), " saveButton ")]')
}

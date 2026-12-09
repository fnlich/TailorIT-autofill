import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNodeSafe, getOrderedNodesSafe, escapeXPath } from "../../core/xpath";
import { normalizeText } from "./answer";
import { EDUCATION_ROW_FIELDS_CONDITION, EXPERIENCE_ROW_FIELDS_CONDITION, RESUME_LABEL_CONDITION, ADDITIONAL_FILE_LABEL_CONDITION, EDUCATION_ROW_FIELD_CHECKS, EXPERIENCE_ROW_FIELD_CHECKS, IGNORED_CLASS_NAMES } from "../../constants/sites/jacobs";
import { UPPERCASE_ALPHABET, LOWERCASE_ALPHABET } from "../../constants/sites/shared";
function classContainsXPath(className) {
  return `contains(concat(" ", normalize-space(@class), " "), " ${className} ")`;
}
export { UPPERCASE_ALPHABET as UPPERCASE_XPATH };
export { LOWERCASE_ALPHABET as LOWERCASE_XPATH };
const FORM_XPATH = `//form[${classContainsXPath("tpt_wizard")}]`;
const WIZARD_FIELD_HIDDEN_CONDITION = classContainsXPath("WizardFieldHidden");
const VISIBLE_CONDITION = `not(@hidden) and not(ancestor::*[@hidden]) and not(${WIZARD_FIELD_HIDDEN_CONDITION}) and not(ancestor::*[${WIZARD_FIELD_HIDDEN_CONDITION}])`;
const FILLABLE_CONTROL_CONDITION = `not(@type="hidden") and not(@type="file") and not(@type="button") and not(@type="submit") and not(@type="reset") and not(${WIZARD_FIELD_HIDDEN_CONDITION}) and not(ancestor::*[${WIZARD_FIELD_HIDDEN_CONDITION}])`;
const FIELD_CONTROL_XPATH = `.//*[self::input or self::select or self::textarea][${FILLABLE_CONTROL_CONDITION}][1]`;
const FIELD_CONTROLS_XPATH = `.//*[self::input or self::select or self::textarea][${FILLABLE_CONTROL_CONDITION}]`;
const REGULAR_FIELD_SPECS_XPATH = `.//div[${classContainsXPath("fieldSpec")}][${VISIBLE_CONDITION}][not(ancestor::div[${classContainsXPath("datasetcontent")}])][not(${classContainsXPath("datasetField")})][not(${classContainsXPath("FileField")})][not(${classContainsXPath("ButtonBarField")})][not(${classContainsXPath("formContainer")})][not(ancestor::div[${classContainsXPath("formContainer")}])][not(ancestor::div[${classContainsXPath("schemaFieldContainer")}])][${FIELD_CONTROLS_XPATH}]`;
const JOB_SPECIFIC_FIELD_SPECS_XPATH = `.//div[${classContainsXPath("schemaFieldContainer")}]//div[${classContainsXPath("formfieldSpec")}][${VISIBLE_CONDITION}][not(ancestor::div[${classContainsXPath("datasetcontent")}])][${FIELD_CONTROLS_XPATH}]`;
const VISIBLE_ROW_CONDITION = `${classContainsXPath("datasetField__row")} and not(${classContainsXPath("datasetField__row--sample")}) and not(@hidden) and not(@aria-hidden="true") and not(ancestor::*[@hidden])`;
const DATASET_CONTENT_CONDITION = `${classContainsXPath("datasetcontent")} and @role="group"`;
const EDUCATION_CONTAINER_XPATH = withinForm(`//div[${DATASET_CONTENT_CONDITION}][.//fieldset[${classContainsXPath("datasetField__row")}][${EDUCATION_ROW_FIELDS_CONDITION}]]`);
const EXPERIENCE_CONTAINER_XPATH = withinForm(`//div[${DATASET_CONTENT_CONDITION}][.//fieldset[${classContainsXPath("datasetField__row")}][${EXPERIENCE_ROW_FIELDS_CONDITION}]]`);
const EDUCATION_ROWS_XPATH = `${EDUCATION_CONTAINER_XPATH}//fieldset[${VISIBLE_ROW_CONDITION}]`;
const EXPERIENCE_ROWS_XPATH = `${EXPERIENCE_CONTAINER_XPATH}//fieldset[${VISIBLE_ROW_CONDITION}]`;
const ROW_FIELD_SPECS_XPATH = `.//div[${classContainsXPath("fieldSpec")} and ${VISIBLE_CONDITION} and ${FIELD_CONTROLS_XPATH}]`;
const FILE_FIELD_XPATH = `//div[${classContainsXPath("FileField")}][${VISIBLE_CONDITION}][.//input[@type="file" and not(@disabled)]]`;
const RESUME_FILE_INPUT_XPATH = `${FORM_XPATH}${FILE_FIELD_XPATH}[${RESUME_LABEL_CONDITION}]//input[@type="file" and not(@disabled)][1]`;
const ADDITIONAL_FILE_INPUT_XPATH = `${FORM_XPATH}${FILE_FIELD_XPATH}[${ADDITIONAL_FILE_LABEL_CONDITION}]//input[@type="file" and not(@disabled)][1]`;
const ATTACHMENT_FILE_FIELD_XPATH = withinForm(`${FILE_FIELD_XPATH}[${RESUME_LABEL_CONDITION} or ${ADDITIONAL_FILE_LABEL_CONDITION}]`);
const ATTACHMENT_FILE_INPUT_XPATH = `${ATTACHMENT_FILE_FIELD_XPATH}//input[@type="file" and not(@disabled)][1]`;
function withinForm(relativeXPath) {
  return `${FORM_XPATH}${relativeXPath}`;
}
const EXPERIENCE_ADD_BUTTON_XPATH = withinForm(`//div[${DATASET_CONTENT_CONDITION}][.//fieldset[${classContainsXPath("datasetField__row")}][${EXPERIENCE_ROW_FIELDS_CONDITION}]]//div[${classContainsXPath("datasetField__button--add")}]//a[${classContainsXPath("action--add")} and @role="button"]`);
const EDUCATION_ADD_BUTTON_XPATH = withinForm(`//div[${DATASET_CONTENT_CONDITION}][.//fieldset[${classContainsXPath("datasetField__row")}][${EDUCATION_ROW_FIELDS_CONDITION}]]//div[${classContainsXPath("datasetField__button--add")}]//a[${classContainsXPath("action--add")} and @role="button"]`);
export function getFormContainer() {
  return getFirstOrderedNodeSafe(FORM_XPATH);
}
function getFieldSpecs(form) {
  const regularFieldSpecs = getOrderedNodesSafe(REGULAR_FIELD_SPECS_XPATH, form);
  const jobSpecificFieldSpecs = getOrderedNodesSafe(JOB_SPECIFIC_FIELD_SPECS_XPATH, form);
  return [...regularFieldSpecs, ...jobSpecificFieldSpecs];
}
function getEducationRows() {
  return getOrderedNodesSafe(EDUCATION_ROWS_XPATH);
}
function getExperienceRows() {
  return getOrderedNodesSafe(EXPERIENCE_ROWS_XPATH);
}
function hasXPathNode(xpath, contextNode?) {
  return !!getFirstOrderedNodeSafe(xpath, contextNode);
}
export function validateExperienceRow(row) {
  const missingFields = [];
  const rowId = row.id || "";
  for (const fieldCheck of ((row.hidden || row.getAttribute("aria-hidden") === "true" || row.classList.contains("datasetField__row--sample")) && missingFields.push("Visible experience row"), EXPERIENCE_ROW_FIELD_CHECKS)) if (!hasXPathNode(fieldCheck.xpath, row)) missingFields.push(fieldCheck.label);
  return {
    rowId,
    valid: missingFields.length === 0,
    missingFields
  };
}
function getValidExperienceRows() {
  return getExperienceRows().filter(row => validateExperienceRow(row).valid);
}
export function validateEducationRow(row) {
  const missingFields = [];
  const rowId = row.id || "";
  for (const fieldCheck of ((row.hidden || row.getAttribute("aria-hidden") === "true" || row.classList.contains("datasetField__row--sample")) && missingFields.push("Visible education row"), EDUCATION_ROW_FIELD_CHECKS)) if (!hasXPathNode(fieldCheck.xpath, row)) missingFields.push(fieldCheck.label);
  return {
    rowId,
    valid: missingFields.length === 0,
    missingFields
  };
}
function getValidEducationRows() {
  return getEducationRows().filter(row => validateEducationRow(row).valid);
}
export function validateExperienceSection(expectedCount) {
  const containerFound = hasXPathNode(EXPERIENCE_CONTAINER_XPATH);
  const addButtonFound = hasXPathNode(EXPERIENCE_ADD_BUTTON_XPATH);
  const rowResults = getExperienceRows().map(validateExperienceRow);
  const rowCount = rowResults.length;
  const validRowCount = rowResults.filter(rowResult => rowResult.valid).length;
  const countMatched = expectedCount == null ? rowCount > 0 : rowCount === expectedCount;
  return {
    valid: containerFound && addButtonFound && countMatched,
    containerFound,
    addButtonFound,
    countMatched,
    actualCount: rowCount,
    rowCount,
    validRowCount,
    expectedCount,
    rows: rowResults
  };
}
export function validateEducationSection(expectedCount) {
  const containerFound = hasXPathNode(EDUCATION_CONTAINER_XPATH);
  const addButtonFound = hasXPathNode(EDUCATION_ADD_BUTTON_XPATH);
  const rowResults = getEducationRows().map(validateEducationRow);
  const rowCount = rowResults.length;
  const validRowCount = rowResults.filter(rowResult => rowResult.valid).length;
  const countMatched = expectedCount == null ? rowCount > 0 : rowCount === expectedCount;
  return {
    valid: containerFound && addButtonFound && countMatched,
    containerFound,
    addButtonFound,
    countMatched,
    actualCount: rowCount,
    rowCount,
    validRowCount,
    expectedCount,
    rows: rowResults
  };
}
function getRowFieldSpecs(row) {
  return getOrderedNodesSafe(ROW_FIELD_SPECS_XPATH, row);
}
function getFieldControl(fieldSpec) {
  return getFirstOrderedNodeSafe(FIELD_CONTROL_XPATH, fieldSpec);
}
function isFillableControl(control) {
  return !(!(control instanceof HTMLInputElement || control instanceof HTMLSelectElement || control instanceof HTMLTextAreaElement) || control.closest(".WizardFieldHidden")) && (!(control instanceof HTMLInputElement) || !["hidden", "file", "button", "submit", "reset"].includes(control.type));
}
function getFillableControls(fieldSpec) {
  return Array.from(fieldSpec.querySelectorAll("input, select, textarea")).filter(isFillableControl);
}
function getFieldLabelElement(fieldSpec) {
  return getFirstOrderedNodeSafe("./label[1] | ./fieldset/legend[1] | .//label[1] | .//legend[1]", fieldSpec);
}
function getPrimaryControl(fieldSpec, labelElement) {
  const controls = getFillableControls(fieldSpec);
  if (!controls.length) return null;
  if (!labelElement) return controls[0];
  const controlAfterLabel = controls.find(control => !!(labelElement.compareDocumentPosition(control) & Node.DOCUMENT_POSITION_FOLLOWING));
  return controlAfterLabel || controls[0] || getFieldControl(fieldSpec);
}
export function getCleanLabelText(labelElement) {
  if (!labelElement) return "";
  const labelText = Array.from(labelElement.childNodes).filter(childNode => {
    const childElement = childNode;
    const classNames = childElement.classList ? Array.from(childElement.classList) : [];
    return !childElement.id?.endsWith("-labelValue") && !classNames.some(className => IGNORED_CLASS_NAMES.has(className));
  }).map(childNode => childNode.textContent || "").join("");
  return normalizeText(labelText).replace(/\s*\*\s*$/, "").trim();
}
function isFieldRequired(fieldSpec, control, labelElement) {
  return fieldSpec.classList.contains("isRequired") || control.hasAttribute("required") || control.getAttribute("required") === "true" || control.getAttribute("data-required") === "true" || control.getAttribute("aria-required") === "true" || /\*/.test(labelElement?.textContent || "");
}
export function isAutoCompleteSelect(select) {
  return select.classList.contains("AutoCompleteField") || select.classList.contains("AutocompleteSelectFieldChildHtmlElement");
}
function getSelectOptions(select) {
  return isAutoCompleteSelect(select) ? [] : Array.from(select.options).map(option => normalizeText(option.textContent || option.value)).filter(optionText => optionText && !/^select (an?|a) /i.test(optionText) && !/^not required$/i.test(optionText));
}
function getRadioInputs(fieldSpec) {
  return getOrderedNodesSafe('.//input[@type="radio"]', fieldSpec);
}
function getCheckboxInputs(fieldSpec) {
  return getOrderedNodesSafe('.//input[@type="checkbox"]', fieldSpec);
}
function getOptionLabel(input) {
  const labelElement = getFirstOrderedNodeSafe(`./ancestor::form[1]//label[@for=${escapeXPath(input.id)}][1]`, input);
  return normalizeText(labelElement?.textContent || input.getAttribute("data-option-name") || input.value);
}
function summarizeChildRules(childRules) {
  return childRules.map(childRule => ({
    label: childRule.label,
    type: childRule.type,
    options: "options" in childRule ? childRule.options : undefined
  }));
}
async function buildFieldRule(fieldSpec) {
  const labelElement = getFieldLabelElement(fieldSpec);
  const control = getPrimaryControl(fieldSpec, labelElement);
  const label = getCleanLabelText(labelElement);
  if (!control || !label) return null;
  if (control instanceof HTMLInputElement && control.type === "radio") {
    const radios = getRadioInputs(fieldSpec);
    return radios.length ? {
      label,
      type: FIELD_TYPE.RADIOGROUP,
      required: radios.some(radio => isFieldRequired(fieldSpec, radio, labelElement)),
      options: radios.map(getOptionLabel).filter(Boolean),
      $label: labelElement || fieldSpec,
      $input: radios[0],
      $radioParent: fieldSpec,
      $radios: radios
    } : null;
  }
  if (control instanceof HTMLInputElement && control.type === "checkbox") {
    const checkboxes = getCheckboxInputs(fieldSpec);
    const checkboxInputs = checkboxes.length ? checkboxes : [control];
    return {
      label,
      type: FIELD_TYPE.CHECKBOX,
      required: checkboxInputs.some(checkbox => isFieldRequired(fieldSpec, checkbox, labelElement)),
      options: checkboxInputs.map(getOptionLabel).filter(Boolean),
      $label: labelElement || fieldSpec,
      $input: control,
      $checkboxs: checkboxInputs
    };
  }
  if (control instanceof HTMLSelectElement) {
    const selectType = control.multiple ? FIELD_TYPE.MULTI_SELECT : FIELD_TYPE.SELECT;
    return {
      label,
      type: selectType,
      required: isFieldRequired(fieldSpec, control, labelElement),
      options: getSelectOptions(control),
      $label: labelElement || fieldSpec,
      $input: control
    };
  }
  const textRule: Record<string, any> = {
    label,
    type: FIELD_TYPE.TEXT,
    required: isFieldRequired(fieldSpec, control, labelElement),
    $label: labelElement || fieldSpec,
    $input: control
  };
  if (normalizeText(label).replace(/[?:.]+$/g, "").toLowerCase() === "what is your expected annual salary") textRule.description = "Please return a specific number only.";
  return textRule;
}
async function extractRowRules(row) {
  const rowRules = [];
  for (const fieldSpec of getRowFieldSpecs(row)) {
    const rule = await buildFieldRule(fieldSpec);
    if (rule) rowRules.push(rule);
  }
  return rowRules;
}
export async function getEducationRules() {
  const educationRules = [];
  for (const row of getValidEducationRows()) {
    const childRules = await extractRowRules(row);
    if (childRules.length) educationRules.push({
      label: "Education",
      type: FIELD_TYPE.EDUCATION,
      required: true,
      children: childRules,
      options: summarizeChildRules(childRules),
      $input: row
    });
  }
  return educationRules;
}
export async function getExperienceRules() {
  const experienceRules = [];
  for (const row of getValidExperienceRows()) {
    const childRules = await extractRowRules(row);
    if (childRules.length) experienceRules.push({
      label: "Employment",
      type: FIELD_TYPE.EMPLOYMENT,
      required: childRules.some(childRule => childRule.required),
      children: childRules,
      options: summarizeChildRules(childRules),
      $input: row
    });
  }
  return experienceRules;
}
export function isPasswordRule(rule) {
  const input = rule.$input;
  return rule.type === FIELD_TYPE.TEXT && String(input?.type || "").toLowerCase() === "password";
}
function getFieldSpecContainer(rule) {
  const input = rule.$input;
  return input ? getFirstOrderedNodeSafe('./ancestor::div[contains(concat(" ", normalize-space(@class), " "), " fieldSpec ")][1]', input) : null;
}
export function isAcceptAcknowledgementRule(rule) {
  if (rule.type !== FIELD_TYPE.CHECKBOX) return false;
  const normalizedLabel = normalizeText(rule.label).toLowerCase();
  const input = rule.$input;
  return input?.id === "1577" || normalizedLabel === "i accept and acknowledge" || normalizedLabel.startsWith("i accept and acknowledge") || (getFieldSpecContainer(rule) as HTMLElement)?.id === "fieldSpecContainer1577";
}
export function getLocalOnlyAutofillRules(rules) {
  return rules.filter(isAcceptAcknowledgementRule);
}
export function getAutofillRules(rules) {
  return rules.filter(rule => !isPasswordRule(rule) && !isAcceptAcknowledgementRule(rule));
}
function isRadioChecked(radio) {
  return radio.checked || radio.getAttribute("aria-checked") === "true";
}
export async function extractRules() {
  const form = getFormContainer();
  const rules = [];
  if (!form) return rules;
  for (const fieldSpec of getFieldSpecs(form)) {
    const rule = await buildFieldRule(fieldSpec);
    if (rule) rules.push(rule);
  }
  rules.push(...(await getEducationRules()));
  rules.push(...(await getExperienceRules()));
  return rules;
}
function getRuleValue(rule) {
  if (rule.type === FIELD_TYPE.TEXT) {
    const textRule = rule;
    return textRule.$input.value || "";
  }
  if (rule.type === FIELD_TYPE.SELECT || rule.type === FIELD_TYPE.MULTI_SELECT) {
    const selectRule = rule;
    const select = selectRule.$input;
    const selectedLabels = Array.from(select.selectedOptions || []).map(option => normalizeText(option.textContent || option.value)).filter(optionText => optionText.toLowerCase() !== "select an option").filter(Boolean);
    const selectValue = normalizeText(select.value);
    return selectedLabels.length ? selectedLabels.join(", ") : selectValue.toLowerCase() === "select an option" ? "" : selectValue;
  }
  if (rule.type === FIELD_TYPE.CHECKBOX) {
    const checkboxRule = rule;
    const checkedLabels = (checkboxRule.$checkboxs || []).filter(checkbox => checkbox.checked).map(checkedBox => getOptionLabel(checkedBox)).filter(Boolean);
    return checkedLabels.length > 0 ? checkedLabels.join(", ") : checkboxRule.$input?.checked ? "Yes" : "No";
  }
  if (rule.type === FIELD_TYPE.RADIOGROUP) {
    const radioRule = rule;
    const radios = radioRule.$radios || [];
    const checkedRadio = radios.find(isRadioChecked);
    return checkedRadio ? getOptionLabel(checkedRadio) : "";
  }
  return "";
}
function snapshotGroupRules(groupRules) {
  return groupRules.map(groupRule => {
    const rowSnapshot = {};
    const children = "children" in groupRule ? groupRule.children : [];
    for (const child of children || []) rowSnapshot[child.label] = getRuleValue(child);
    return rowSnapshot;
  });
}
export async function getFormSnapshot() {
  const snapshot: Record<string, any> = {};
  const rules = getAutofillRules(await extractRules());
  for (const rule of rules) if (rule.type !== FIELD_TYPE.EDUCATION && rule.type !== FIELD_TYPE.EMPLOYMENT) snapshot[rule.label] = getRuleValue(rule);
  snapshot.education = snapshotGroupRules(await getEducationRules());
  snapshot.employment = snapshotGroupRules(await getExperienceRules());
  return snapshot;
}
export const jacobsXpaths = {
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
};

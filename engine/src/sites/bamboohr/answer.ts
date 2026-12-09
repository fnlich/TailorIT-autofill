import dayjs from "dayjs";
import customParseFormat from "dayjs/plugin/customParseFormat";
import { STATE_MAP } from "../../constants/general";
import { getFirstOrderedNode, getOrderedNodesSafe } from "../../core/xpath";
import { DATE_AVAILABLE_LABEL, DATE_OUTPUT_FORMAT, DATE_INPUT_FORMATS } from "../../constants/sites/bamboohr";
dayjs.extend(customParseFormat);
function formatDateAvailable(value) {
  const firstValue = Array.isArray(value) ? value.find(item => String(item ?? "").trim()) : value;
  const dateText = String(firstValue ?? "").trim();
  if (!dateText) return null;
  let parsedDate = dayjs(dateText, DATE_INPUT_FORMATS, true);
  if (!parsedDate.isValid() && /^\d{4}-\d{2}-\d{2}T/.test(dateText) && dayjs(dateText.slice(0, 10), "YYYY-MM-DD", true).isValid() && dayjs(dateText).isValid()) parsedDate = dayjs(dateText.slice(0, 10), "YYYY-MM-DD", true);
  if (!parsedDate.isValid()) return null;
  const year = parsedDate.year();
  return year < 1900 || year > 2100 ? null : parsedDate.format(DATE_OUTPUT_FORMAT);
}
function getLabelText(labelElement) {
  return labelElement?.textContent?.replaceAll("*", "").trim();
}
export function formatAnswer(answer) {
  if (answer.regular) {
    if (DATE_AVAILABLE_LABEL in answer.regular) answer.regular[DATE_AVAILABLE_LABEL] = formatDateAvailable(answer.regular[DATE_AVAILABLE_LABEL]) ?? dayjs().format(DATE_OUTPUT_FORMAT);
    if (answer.regular?.State) answer.regular.State = STATE_MAP[String(answer.regular.State).trim().toUpperCase()] ?? answer.regular.State;
  }
  return answer;
}
function normalizeCountryName(country) {
  const trimmedCountry = String(country ?? "").trim();
  if (!trimmedCountry) return null;
  const normalizedCountry = trimmedCountry.replace(/\./g, "").replace(/\s+/g, " ").toLowerCase();
  return normalizedCountry === "us" || normalizedCountry === "usa" || normalizedCountry === "united states" || normalizedCountry === "united states of america" ? "United States" : normalizedCountry === "ca" || normalizedCountry === "canada" ? "Canada" : normalizedCountry === "uk" || normalizedCountry === "gb" || normalizedCountry === "great britain" || normalizedCountry === "united kingdom" ? "United Kingdom" : trimmedCountry;
}
export function getBamboohrCountryFillValue(userInfo, answerCountry) {
  return normalizeCountryName(answerCountry) ?? normalizeCountryName(userInfo?.profile_data?.country) ?? normalizeCountryName(userInfo?.profileData?.country) ?? normalizeCountryName(userInfo?.country) ?? "United States";
}
function getFieldSnapshot(node) {
  return node instanceof HTMLElement ? getChoiceFieldSnapshot(node) || getSelectFieldSnapshot(node) || getInputFieldSnapshot(node) || getLabelOnlyFieldSnapshot(node) : null;
}
function getChoiceFieldSnapshot(row) {
  let labelElement = row.querySelector("legend");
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
      ]`, row);
    if (!checkboxRow || !(labelElement = row.querySelector("label.fab-Checkbox__label") || row.querySelector("label.MuiFormControlLabel-root"))) return null;
    isSingleCheckbox = true;
  }
  const label = getLabelText(labelElement);
  if (!label) return null;
  const checkedLabels = [];
  const choiceNodes = getOrderedNodesSafe(`.//*[
      @data-fabric-component="Radio"
      or @data-fabric-component="Checkbox"
      or contains(concat(' ', @class, ' '), ' fab-Radio ')
      or contains(concat(' ', @class, ' '), ' fab-Checkbox ')
    ]`, row);
  for (const choiceNode of choiceNodes) {
    const choiceInput = choiceNode.querySelector("input[type='radio'], input[type='checkbox']");
    const choiceLabel = choiceNode.querySelector("label")?.textContent?.trim();
    if (choiceInput && choiceLabel && choiceInput.checked) checkedLabels.push(choiceLabel);
  }
  return {
    label,
    value: checkedLabels
  };
}
function getSelectFieldSnapshot(row) {
  const selectRow = getFirstOrderedNode("self::*[.//select]", row) as HTMLElement;
  if (!selectRow) return null;
  const labelElement = selectRow.querySelector("label");
  if (!labelElement) return null;
  const label = getLabelText(labelElement);
  if (!label) return null;
  const selectedContent = selectRow?.querySelector(".fab-SelectToggle__content");
  return selectedContent ? {
    label,
    value: selectedContent.textContent?.trim()
  } : null;
}
function getInputFieldSnapshot(row) {
  const inputRow = getFirstOrderedNode(`self::*[
      .//input[(contains(concat(' ', @class, ' '), ' fabric-') and substring(concat(' ', @class, ' '), string-length(concat(' ', @class, ' ')) - 5) = '-input ') or contains(concat(' ', @class, ' '), ' MuiInputBase-input ')]
      or .//textarea
      or .//label[@for="dateAvailable"]
    ]`, row) as HTMLElement;
  if (!inputRow) return null;
  const labelElement = inputRow.querySelector("label");
  if (!labelElement) return null;
  let label = getLabelText(labelElement);
  if (!label) return null;
  if (labelElement.getAttribute("for") === "dateAvailable") {
    const labelClone = labelElement.cloneNode(true) as HTMLElement;
    Array.from(labelClone.children).forEach(child => child.remove());
    if (!(label = getLabelText(labelClone))) return null;
  }
  const input = inputRow.querySelector<HTMLInputElement | HTMLTextAreaElement>("input, textarea");
  return input ? {
    label,
    value: input.value
  } : null;
}
function getLabelOnlyFieldSnapshot(row) {
  const labeledRow = getFirstOrderedNode("self::*[.//label[@for and string(@for) != '']]", row) as HTMLElement;
  if (!labeledRow) return null;
  const labelElement = labeledRow.querySelector("label");
  if (!labelElement) return null;
  const label = getLabelText(labelElement);
  return label ? {
    label,
    value: null
  } : null;
}
export function getFormSnapshot() {
  const snapshot = {};
  const formRows = getOrderedNodesSafe(`.//*[@id="careerApplicationForm"]//div[contains(@class, "fab-FormRow")]
    | .//form[@id="job-application-form"]//*[contains(@class, "MuiFormControl-root") or @data-fabric-component="Checkbox"]
    `, document);
  for (const formRow of formRows) {
    const field = getFieldSnapshot(formRow);
    if (field?.label) snapshot[field.label] = field.value;
  }
  return snapshot;
}

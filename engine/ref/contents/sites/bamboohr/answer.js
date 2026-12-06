var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer),
  parcelHelpers.export(
    exports,
    "getBamboohrCountryFillValue",
    () => getBamboohrCountryFillValue
  ),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _dayjs = require("dayjs"),
  _dayjsDefault = parcelHelpers.interopDefault(_dayjs),
  _customParseFormat = require("dayjs/plugin/customParseFormat"),
  _customParseFormatDefault = parcelHelpers.interopDefault(_customParseFormat),
  _constants = require("~constants"),
  _xpath = require("~core/xpath");
(0, _dayjsDefault.default).extend(_customParseFormatDefault.default);
let DATE_AVAILABLE_LABEL = "Date Available",
  DATE_OUTPUT_FORMAT = "MM/DD/YYYY",
  DATE_INPUT_FORMATS = ["YYYY-MM-DD", "YYYY/MM/DD", "MM/DD/YYYY", "M/D/YYYY"];
function formatDateAvailable(value) {
  let firstValue = Array.isArray(value) ? value.find(item => String(item ?? "").trim()) : value,
    dateText = String(firstValue ?? "").trim();
  if (!dateText) return null;
  let parsedDate = (0, _dayjsDefault.default)(dateText, DATE_INPUT_FORMATS, true);
  if (!parsedDate.isValid()
    && /^\d{4}-\d{2}-\d{2}T/.test(dateText)
    && (0, _dayjsDefault.default)(dateText.slice(0, 10), "YYYY-MM-DD", true).isValid()
    && (0, _dayjsDefault.default)(dateText).isValid()
    && (parsedDate = (0, _dayjsDefault.default)(dateText.slice(0, 10), "YYYY-MM-DD", true)),
    !parsedDate.isValid())
    return null;
  let year = parsedDate.year();
  return year < 1900 || year > 2100 ? null : parsedDate.format(DATE_OUTPUT_FORMAT)
}
function getLabelText(labelElement) {
  return labelElement?.textContent?.replaceAll("*", "").trim()
}
function formatAnswer(answer) {
  return answer.regular
    && (DATE_AVAILABLE_LABEL in answer.regular
      && (answer.regular[DATE_AVAILABLE_LABEL] = formatDateAvailable(answer.regular[DATE_AVAILABLE_LABEL])
        ?? (0, _dayjsDefault.default)().format(DATE_OUTPUT_FORMAT)),
      answer.regular?.State
        && (answer.regular.State = _constants.STATE_MAP[String(answer.regular.State).trim().toUpperCase()] ?? answer.regular.State)),
    answer
}
function normalizeCountryName(country) {
  let trimmedCountry = String(country ?? "").trim();
  if (!trimmedCountry) return null;
  let normalizedCountry = trimmedCountry.replace(/\./g, "").replace(/\s+/g, " ").toLowerCase();
  return "us" === normalizedCountry
    || "usa" === normalizedCountry
    || "united states" === normalizedCountry
    || "united states of america" === normalizedCountry
    ? "United States"
    : "ca" === normalizedCountry || "canada" === normalizedCountry
      ? "Canada"
      : "uk" === normalizedCountry
        || "gb" === normalizedCountry
        || "great britain" === normalizedCountry
        || "united kingdom" === normalizedCountry
        ? "United Kingdom"
        : trimmedCountry
}
function getBamboohrCountryFillValue(userInfo, answerCountry) {
  return normalizeCountryName(answerCountry)
    ?? normalizeCountryName(userInfo?.profile_data?.country)
    ?? normalizeCountryName(userInfo?.profileData?.country)
    ?? normalizeCountryName(userInfo?.country)
    ?? "United States"
}
function getFieldSnapshot(node) {
  return node instanceof HTMLElement
    ? getChoiceFieldSnapshot(node)
      || getSelectFieldSnapshot(node)
      || getInputFieldSnapshot(node)
      || getLabelOnlyFieldSnapshot(node)
    : null
}
function getChoiceFieldSnapshot(row) {
  let labelElement = row.querySelector("legend"),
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
      row
    );
    if (!checkboxRow
      || !(labelElement = row.querySelector("label.fab-Checkbox__label") || row.querySelector("label.MuiFormControlLabel-root")))
      return null;
    isSingleCheckbox = true
  }
  let label = getLabelText(labelElement);
  if (!label) return null;
  let checkedLabels = [],
    choiceNodes = (0, _xpath.getOrderedNodesSafe)(
      `.//*[
      @data-fabric-component="Radio"
      or @data-fabric-component="Checkbox"
      or contains(concat(' ', @class, ' '), ' fab-Radio ')
      or contains(concat(' ', @class, ' '), ' fab-Checkbox ')
    ]`,
      row
    );
  for (let choiceNode of choiceNodes) {
    let choiceInput = choiceNode.querySelector("input[type='radio'], input[type='checkbox']"),
      choiceLabel = choiceNode.querySelector("label")?.textContent?.trim();
    choiceInput && choiceLabel && choiceInput.checked && checkedLabels.push(choiceLabel)
  }
  return { label: label, value: checkedLabels }
}
function getSelectFieldSnapshot(row) {
  let selectRow = (0, _xpath.getFirstOrderedNode)("self::*[.//select]", row);
  if (!selectRow) return null;
  let labelElement = selectRow.querySelector("label");
  if (!labelElement) return null;
  let label = getLabelText(labelElement);
  if (!label) return null;
  let selectedContent = selectRow?.querySelector(".fab-SelectToggle__content");
  return selectedContent ? { label: label, value: selectedContent.textContent?.trim() } : null
}
function getInputFieldSnapshot(row) {
  let inputRow = (0, _xpath.getFirstOrderedNode)(
    `self::*[
      .//input[(contains(concat(' ', @class, ' '), ' fabric-') and substring(concat(' ', @class, ' '), string-length(concat(' ', @class, ' ')) - 5) = '-input ') or contains(concat(' ', @class, ' '), ' MuiInputBase-input ')]
      or .//textarea
      or .//label[@for="dateAvailable"]
    ]`,
    row
  );
  if (!inputRow) return null;
  let labelElement = inputRow.querySelector("label");
  if (!labelElement) return null;
  let label = getLabelText(labelElement);
  if (!label) return null;
  if ("dateAvailable" === labelElement.getAttribute("for")) {
    let labelClone = labelElement.cloneNode(true);
    if (Array.from(labelClone.children).forEach(child => child.remove()),
      !(label = getLabelText(labelClone))) return null
  }
  let input = inputRow.querySelector("input, textarea");
  return input ? { label: label, value: input.value } : null
}
function getLabelOnlyFieldSnapshot(row) {
  let labeledRow = (0, _xpath.getFirstOrderedNode)("self::*[.//label[@for and string(@for) != '']]", row);
  if (!labeledRow) return null;
  let labelElement = labeledRow.querySelector("label");
  if (!labelElement) return null;
  let label = getLabelText(labelElement);
  return label ? { label: label, value: null } : null
}
function getFormSnapshot() {
  let snapshot = {},
    formRows = (0, _xpath.getOrderedNodesSafe)(
      `.//*[@id="careerApplicationForm"]//div[contains(@class, "fab-FormRow")]
    | .//form[@id="job-application-form"]//*[contains(@class, "MuiFormControl-root") or @data-fabric-component="Checkbox"]
    `,
      document
    );
  for (let formRow of formRows) {
    let field = getFieldSnapshot(formRow);
    field?.label && (snapshot[field.label] = field.value)
  }
  return snapshot
}

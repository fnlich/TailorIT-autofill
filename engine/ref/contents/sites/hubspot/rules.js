var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getHubspotLabelText", () => getHubspotLabelText),
  parcelHelpers.export(exports, "isHubspotFieldRequired", () => isHubspotFieldRequired),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums");
let FIELD_SELECTOR = ".hs-form-field",
  normalizeText = text => text?.replace(/\s+/g, " ").replace(/\s+\*/g, "*").trim() || "",
  stripRequiredMark = text => normalizeText(text).replace(/\s*\*$/, "").trim(),
  getLabelElement = field => field.querySelector("label, legend, span"),
  getHubspotLabelText = field => {
    let labeledInput = field.querySelector("input[label], textarea[label], select[label]"),
      labelAttribute = labeledInput?.getAttribute("label");
    if (labelAttribute) return stripRequiredMark(labelAttribute);
    let labelElement = getLabelElement(field);
    return stripRequiredMark(labelElement?.textContent || "")
  },
  isHubspotFieldRequired = field => !!field.querySelector(".hs-form-required")
    || !!field.querySelector("[required]")
    || /\*$/.test(normalizeText(getLabelElement(field)?.textContent || "")),
  getSelectOptions = select => Array
    .from(select.options)
    .map(option => normalizeText(option.textContent))
    .filter(optionText => optionText && !/^[-\s]*select[-\s]*$/i.test(optionText)),
  getChoiceLabel = input => {
    let parentLabel = input.closest("label");
    return normalizeText(parentLabel?.textContent || input.value)
  },
  buildTextRule = (field, label, required) => {
    let input = field.querySelector('textarea, input:not([type="hidden"]):not([type="file"]):not([type="radio"]):not([type="checkbox"]):not([type="button"]):not([type="submit"])');
    return input
      ? {
        type: _enums.FIELD_TYPE.TEXT,
        label: label,
        required: required,
        $input: input,
        $label: getLabelElement(field) || field
      }
      : null
  },
  buildSearchRule = (field, label, required) => {
    let locationInput = field.querySelector('input#gh-apply-location[name="location"], input.autocomplete.pac-target-input');
    return locationInput
      ? {
        type: _enums.FIELD_TYPE.SEARCH,
        label: label,
        required: required,
        $input: locationInput,
        $label: getLabelElement(field) || field,
        description: "City, State/Province, Country"
      }
      : null
  },
  buildSelectRule = (field, label, required) => {
    let select = field.querySelector("select");
    return select
      ? {
        type: _enums.FIELD_TYPE.SELECT,
        label: label,
        required: required,
        options: getSelectOptions(select),
        $input: select,
        $label: getLabelElement(field) || field
      }
      : null
  },
  buildCheckboxRule = (field, label, required) => {
    let checkboxes = Array.from(field.querySelectorAll('input[type="checkbox"]'));
    return checkboxes.length
      ? {
        type: _enums.FIELD_TYPE.CHECKBOX,
        label: label,
        required: required,
        options: checkboxes.map(getChoiceLabel).filter(Boolean),
        $checkboxs: checkboxes,
        $input: checkboxes[0],
        $label: getLabelElement(field) || field
      }
      : null
  },
  buildRadioRule = (field, label, required) => {
    let radios = Array.from(field.querySelectorAll('input[type="radio"]'));
    return radios.length
      ? {
        type: _enums.FIELD_TYPE.RADIO,
        label: label,
        required: required,
        options: radios.map(getChoiceLabel).filter(Boolean),
        $input: radios,
        $radioParent: field,
        $label: getLabelElement(field) || field
      }
      : null
  };
function extractRules(root = document) {
  let fields = Array.from(root.querySelectorAll(FIELD_SELECTOR)),
    rules = [];
  for (let field of fields) {
    if (field.querySelector('input[type="file"]')) continue;
    let label = getHubspotLabelText(field);
    if (!label) continue;
    let required = isHubspotFieldRequired(field),
      rule = buildCheckboxRule(field, label, required)
        || buildRadioRule(field, label, required)
        || buildSelectRule(field, label, required)
        || buildSearchRule(field, label, required)
        || buildTextRule(field, label, required);
    rule && rules.push(rule)
  }
  return rules
}
function getFormSnapshot(root = document) {
  let snapshot = {},
    fields = Array.from(root.querySelectorAll(FIELD_SELECTOR));
  for (let field of fields) {
    let label = getHubspotLabelText(field);
    if (!label) continue;
    let fileInput = field.querySelector('input[type="file"]');
    if (fileInput) {
      let fieldText = normalizeText(field.textContent);
      snapshot[label] = fieldText;
      continue
    }
    let select = field.querySelector("select");
    if (select) {
      let selectedOption = select.selectedOptions?.[0];
      snapshot[label] = normalizeText(selectedOption?.textContent || select.value);
      continue
    }
    let checkedInputs = Array.from(field.querySelectorAll('input[type="checkbox"]:checked, input[type="radio"]:checked'));
    if (field.querySelector('input[type="checkbox"], input[type="radio"]')) {
      snapshot[label] = checkedInputs.map(getChoiceLabel).filter(Boolean);
      continue
    }
    let textInput = field.querySelector('textarea, input:not([type="hidden"]):not([type="file"]):not([type="radio"]):not([type="checkbox"]):not([type="button"]):not([type="submit"])');
    textInput && (snapshot[label] = textInput.value || "")
  }
  return snapshot
}

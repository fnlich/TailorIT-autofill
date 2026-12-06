var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums");
let FORM_SELECTOR = "form#job_application_form",
  FIELD_GROUP_SELECTOR = ".form-group, .field, .control-group, .application-question, .question",
  FIELD_INPUT_SELECTOR = 'textarea, select, input:not([type="hidden"]):not([type="file"]):not([type="submit"]):not([type="button"])',
  FILE_INPUT_SELECTOR = 'input[type="file"]',
  normalizeText = text => text?.replace(/\s+/g, " ").replace(/\s+\*/g, "*").trim() || "",
  cleanLabel = text => normalizeText(text).replace(/\s*\*$/, "").trim(),
  escapeAttributeValue = value => value.replace(/\\/g, "\\\\").replace(/"/g, '\\"'),
  getFormRoot = (root = document) => "querySelector" in root && root.querySelector(FORM_SELECTOR) || root,
  getInputIdentifier = input => input.getAttribute("id") || input.getAttribute("name") || "",
  findLabelElement = (group, input) => {
    let inputKey = getInputIdentifier(input);
    if (inputKey) {
      let label = group.querySelector(`label[for="${escapeAttributeValue(inputKey)}"]`);
      if (label) return label
    }
    return input.closest("label") || group.querySelector("label, legend, .control-label")
  },
  getFieldLabel = (group, input) => {
    let labelElement = findLabelElement(group, input),
      labelText = cleanLabel(labelElement?.textContent);
    if (labelText) return labelText;
    let placeholder = input.getAttribute("placeholder");
    return placeholder ? cleanLabel(placeholder) : cleanLabel(input.getAttribute("aria-label") || input.getAttribute("name"))
  },
  isFieldRequired = (group, input) => input.required
    || "true" === input.getAttribute("aria-required")
    || /\*/.test(findLabelElement(group, input)?.textContent || "")
    || !!group.querySelector(".required, .asterisk, .text-danger"),
  getChoiceLabel = choiceInput => {
    let label = choiceInput.labels?.[0] || choiceInput.closest("label");
    return normalizeText(label?.textContent || choiceInput.value)
  },
  getSelectOptions = select => Array
    .from(select.options)
    .map(option => normalizeText(option.textContent || option.value))
    .filter(optionText => optionText && !/^[-\s]*select[-\s]*$/i.test(optionText)),
  getFileNames = fileInput => Array.from(fileInput.files || []).map(file => file.name).filter(Boolean),
  buildGroupRule = group => {
    if (group.querySelector('input[type="file"]')) return null;
    let checkboxes = Array.from(group.querySelectorAll('input[type="checkbox"]')),
      radios = Array.from(group.querySelectorAll('input[type="radio"]')),
      input = group.querySelector(FIELD_INPUT_SELECTOR);
    if (!input) return null;
    let label = getFieldLabel(group, input);
    if (!label) return null;
    let isRequired = isFieldRequired(group, input),
      labelElement = findLabelElement(group, input) || group;
    return checkboxes.length
      ? {
        type: _enums.FIELD_TYPE.CHECKBOX,
        label: label,
        required: isRequired,
        options: checkboxes.map(getChoiceLabel).filter(Boolean),
        $checkboxs: checkboxes,
        $input: checkboxes[0],
        $label: labelElement
      }
      : radios.length
        ? {
          type: _enums.FIELD_TYPE.RADIO,
          label: label,
          required: isRequired,
          options: radios.map(getChoiceLabel).filter(Boolean),
          $input: radios,
          $radioParent: group,
          $label: labelElement
        }
        : input instanceof HTMLSelectElement
          ? {
            type: _enums.FIELD_TYPE.SELECT,
            label: label,
            required: isRequired,
            options: getSelectOptions(input),
            $input: input,
            $label: labelElement
          }
          : {
            type: _enums.FIELD_TYPE.TEXT,
            label: label,
            required: isRequired,
            $input: input,
            $label: labelElement
          }
  };
function extractRules(root = document) {
  let formRoot = getFormRoot(root),
    groups = Array.from(formRoot.querySelectorAll(FIELD_GROUP_SELECTOR)),
    seenInputs = new Set,
    rules = [];
  for (let group of groups) {
    let input = group.querySelector(FIELD_INPUT_SELECTOR);
    if (!input || seenInputs.has(input)) continue;
    let rule = buildGroupRule(group);
    rule && (seenInputs.add(input), rules.push(rule))
  }
  return rules
}
function getFormSnapshot(root = document) {
  let snapshot = {},
    formRoot = getFormRoot(root),
    groups = Array.from(formRoot.querySelectorAll(FIELD_GROUP_SELECTOR));
  for (let group of groups) {
    let fileInput = group.querySelector(FILE_INPUT_SELECTOR);
    if (fileInput) {
      let fileLabel = getFieldLabel(group, fileInput);
      if (!fileLabel) continue;
      let fileNames = getFileNames(fileInput);
      snapshot[fileLabel] = fileInput.multiple ? fileNames : fileNames[0] || "";
      continue
    }
    let input = group.querySelector(FIELD_INPUT_SELECTOR);
    if (!input) continue;
    let label = getFieldLabel(group, input);
    if (!label) continue;
    let choiceInputs = Array.from(group.querySelectorAll('input[type="checkbox"], input[type="radio"]')),
      checkedInputs = Array.from(group.querySelectorAll('input[type="checkbox"]:checked, input[type="radio"]:checked'));
    if (choiceInputs.length) {
      snapshot[label] = checkedInputs.map(getChoiceLabel).filter(Boolean);
      continue
    }
    if (input instanceof HTMLSelectElement) {
      snapshot[label] = normalizeText(input.selectedOptions?.[0]?.textContent || input.value);
      continue
    }
    snapshot[label] = input.value || ""
  }
  let resumeInput = formRoot.querySelector('input[type="file"][name="resume"], input#id_resume[type="file"]');
  return resumeInput && (snapshot["Resume/CV"] = resumeInput.files?.[0]?.name || ""),
    snapshot
}

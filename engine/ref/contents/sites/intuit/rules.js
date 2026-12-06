var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _operations = require("./operations");
function getDropdownOptionLabels(input) {
  let labels = [];
  try {
    let options = (0, _operations.getIntuitDropdownOptions)(input);
    if (options.length)
      for (let option of options) {
        let labelSpan = (0, _xpath.getFirstOrderedNodeSafe)('.//span[contains(@class, "label")]', option),
          optionText = labelSpan?.textContent?.trim() || option.getAttribute("value")?.trim() || option.textContent?.trim() || "";
        optionText && labels.push(optionText)
      }
  } catch (error) {}
  return labels
}
async function extractRules() {
  let rules = [],
    questionContainers = (0, _xpath.getOrderedNodesSafe)('//div[contains(@class, "question-content")]');
  if (questionContainers) for (let questionContainer of questionContainers) {
    let rule = await extractQuestionRule(questionContainer);
    rule && rules.push(rule)
  }
  return rules
}
async function extractQuestionRule(questionContainer) {
  let labelElement = (0, _xpath.getFirstOrderedNodeSafe)(".//label[@for]", questionContainer),
    rawLabel = questionContainer.previousElementSibling?.textContent || "",
    label = rawLabel.replaceAll("*", "").trim(),
    isRequired = rawLabel.includes("*"),
    lowerLabel = label.toLowerCase(),
    isMultiSelect = lowerLabel.includes("tax returns") && lowerLabel.includes("select all that apply");
  if (labelElement) {
    let inputId = labelElement.getAttribute("for");
    if (!inputId) return null;
    let field = document.getElementById(inputId);
    if (!field) return null;
    if ("true" === field.getAttribute("aria-haspopup") || "combobox" === field.getAttribute("role")) {
      let dropdownInput = field, options = [];
      if (dropdownInput)
        try {
          dropdownInput.click(),
            await new Promise(resolve => setTimeout(resolve, 500)),
            options = getDropdownOptionLabels(dropdownInput),
            dropdownInput.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
            await new Promise(resolve => setTimeout(resolve, 500))
        } catch (error) {}
      return {
        type: isMultiSelect ? _enums.FIELD_TYPE.MULTI_SELECT : _enums.FIELD_TYPE.SELECT,
        label: label,
        required: isRequired,
        options: options,
        $input: dropdownInput,
        $label: labelElement
      }
    }
    if ("INPUT" === field.tagName || "TEXTAREA" === field.tagName) {
      let textInput = field,
        inputType = textInput.getAttribute("type") || "text";
      return "hidden" === inputType || "file" === inputType
        ? null
        : {
          type: _enums.FIELD_TYPE.TEXT,
          label: label,
          required: isRequired,
          $input: textInput,
          $label: labelElement
        }
    }
  }
  let fieldset = (0, _xpath.getFirstOrderedNodeSafe)(".//fieldset", questionContainer);
  if (fieldset) {
    let radios = (0, _xpath.getOrderedNodesSafe)('.//input[@type="radio"]', fieldset);
    if (radios.length > 0) {
      if (!label) return null;
      let optionLabels = radios.map(radio => {
        let radioLabel = radio.closest("label");
        return radioLabel?.textContent?.trim() || radio.value || ""
      });
      return {
        type: _enums.FIELD_TYPE.RADIOGROUP,
        label: label,
        required: isRequired,
        options: optionLabels.filter(optionLabel => optionLabel),
        $radioParent: questionContainer,
        $input: radios[0],
        $label: null
      }
    }
  }
  return null
}
async function getFormSnapshot() {
  let snapshot = {},
    questionContainers = (0, _xpath.getOrderedNodesSafe)('//div[contains(@class, "question-content")]');
  for (let questionContainer of questionContainers) {
    let labelElement = (0, _xpath.getFirstOrderedNodeSafe)(".//label[@for]", questionContainer);
    if (labelElement) {
      let inputId = labelElement.getAttribute("for")?.trim();
      if (!inputId) continue;
      let input = document.getElementById(inputId);
      snapshot[inputId] = input?.value || ""
    }
    let fieldset = (0, _xpath.getFirstOrderedNodeSafe)(".//fieldset", questionContainer);
    if (fieldset) {
      let checkedRadio = fieldset.querySelector('input[type="radio"]:checked'),
        radioLabel = checkedRadio?.closest("label"),
        fieldsetId = fieldset.id;
      radioLabel && (snapshot[fieldsetId] = radioLabel.textContent?.trim())
    }
  }
  return snapshot
}

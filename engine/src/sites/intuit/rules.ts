import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNodeSafe, getOrderedNodesSafe } from "../../core/xpath";
import { getIntuitDropdownOptions } from "./operations";
function getDropdownOptionLabels(input) {
  const labels = [];
  try {
    const options = getIntuitDropdownOptions(input);
    if (options.length) for (const option of options) {
      const labelSpan = getFirstOrderedNodeSafe('.//span[contains(@class, "label")]', option);
      const optionText = labelSpan?.textContent?.trim() || option.getAttribute("value")?.trim() || option.textContent?.trim() || "";
      if (optionText) labels.push(optionText);
    }
  } catch (error) {}
  return labels;
}
export async function extractRules() {
  const rules = [];
  const questionContainers = getOrderedNodesSafe('//div[contains(@class, "question-content")]');
  if (questionContainers) for (const questionContainer of questionContainers) {
    const rule = await extractQuestionRule(questionContainer);
    if (rule) rules.push(rule);
  }
  return rules;
}
async function extractQuestionRule(questionContainer) {
  const labelElement = getFirstOrderedNodeSafe(".//label[@for]", questionContainer) as HTMLLabelElement;
  const rawLabel = questionContainer.previousElementSibling?.textContent || "";
  const label = rawLabel.replaceAll("*", "").trim();
  const isRequired = rawLabel.includes("*");
  const lowerLabel = label.toLowerCase();
  const isMultiSelect = lowerLabel.includes("tax returns") && lowerLabel.includes("select all that apply");
  if (labelElement) {
    const inputId = labelElement.getAttribute("for");
    if (!inputId) return null;
    const field = document.getElementById(inputId);
    if (!field) return null;
    if (field.getAttribute("aria-haspopup") === "true" || field.getAttribute("role") === "combobox") {
      const dropdownInput = field;
      let options = [];
      if (dropdownInput) try {
        dropdownInput.click();
        await new Promise(resolve => setTimeout(resolve, 500));
        options = getDropdownOptionLabels(dropdownInput);
        dropdownInput.dispatchEvent(new KeyboardEvent("keydown", {
          key: "Escape",
          bubbles: true
        }));
        await new Promise(resolve => setTimeout(resolve, 500));
      } catch (error) {}
      return {
        type: isMultiSelect ? FIELD_TYPE.MULTI_SELECT : FIELD_TYPE.SELECT,
        label,
        required: isRequired,
        options,
        $input: dropdownInput,
        $label: labelElement
      };
    }
    if (field.tagName === "INPUT" || field.tagName === "TEXTAREA") {
      const textInput = field;
      const inputType = textInput.getAttribute("type") || "text";
      return inputType === "hidden" || inputType === "file" ? null : {
        type: FIELD_TYPE.TEXT,
        label,
        required: isRequired,
        $input: textInput,
        $label: labelElement
      };
    }
  }
  const fieldset = getFirstOrderedNodeSafe(".//fieldset", questionContainer);
  if (fieldset) {
    const radios = getOrderedNodesSafe('.//input[@type="radio"]', fieldset);
    if (radios.length > 0) {
      if (!label) return null;
      const optionLabels = radios.map(radio => {
        const radioLabel = radio.closest("label");
        return radioLabel?.textContent?.trim() || radio.value || "";
      });
      return {
        type: FIELD_TYPE.RADIOGROUP,
        label,
        required: isRequired,
        options: optionLabels.filter(optionLabel => optionLabel),
        $radioParent: questionContainer,
        $input: radios[0],
        $label: null
      };
    }
  }
  return null;
}
export async function getFormSnapshot() {
  const snapshot = {};
  const questionContainers = getOrderedNodesSafe('//div[contains(@class, "question-content")]');
  for (const questionContainer of questionContainers) {
    const labelElement = getFirstOrderedNodeSafe(".//label[@for]", questionContainer) as HTMLLabelElement;
    if (labelElement) {
      const inputId = labelElement.getAttribute("for")?.trim();
      if (!inputId) continue;
      const input = document.getElementById(inputId) as HTMLInputElement;
      snapshot[inputId] = input?.value || "";
    }
    const fieldset = getFirstOrderedNodeSafe(".//fieldset", questionContainer) as HTMLFieldSetElement;
    if (fieldset) {
      const checkedRadio = fieldset.querySelector('input[type="radio"]:checked');
      const radioLabel = checkedRadio?.closest("label");
      const fieldsetId = fieldset.id;
      if (radioLabel) snapshot[fieldsetId] = radioLabel.textContent?.trim();
    }
  }
  return snapshot;
}

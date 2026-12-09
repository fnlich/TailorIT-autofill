import { FIELD_TYPE } from "../../constants/core-enums";
import { getOrderedNodesSafe, getFirstOrderedNodeSafe } from "../../core/xpath";
import { extraction, labels, pronouns } from "./rules-contract";
function normalizeText(text) {
  return String(text ?? "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
}
function getOptionLabelText(optionLabel) {
  const optionTextElement = optionLabel.querySelector(extraction.eeoOptionTextCss());
  if (optionTextElement) return normalizeText(optionTextElement.textContent);
  const clonedLabel = optionLabel.cloneNode(true);
  clonedLabel.querySelector(extraction.eeoOptionDescCss())?.remove();
  clonedLabel.querySelector("input")?.remove();
  return normalizeText(clonedLabel.textContent);
}
export function extractRules() {
  const rules = [];
  const questionBlocks = getOrderedNodesSafe(extraction.questionBlockXp());
  for (const questionBlock of questionBlocks) {
    const rule = extractRuleFromBlock(questionBlock);
    if (rule) rules.push(rule);
  }
  return rules;
}
function extractRuleFromBlock(questionBlock) {
  const labelElement = getFirstOrderedNodeSafe(extraction.applicationLabelXp(), questionBlock);
  let label = "";
  const isComplexSection = extraction.complexSectionXpList().some(sectionXpath => !!getFirstOrderedNodeSafe(sectionXpath, questionBlock));
  if (isComplexSection) return null;
  const additionalInfoTextarea = questionBlock.querySelector(extraction.additionalInfoTextareaCss());
  if (additionalInfoTextarea) {
    const placeholder = additionalInfoTextarea.getAttribute("placeholder");
    label = normalizeText(placeholder) || labels.additionalInfoFallbackLabel();
  } else if (labelElement) {
    const labelTextDiv = getFirstOrderedNodeSafe(extraction.labelTextDivXp(), labelElement);
    if (labelTextDiv) label = normalizeText(labelTextDiv.textContent);else {
      const firstTextNode = getFirstOrderedNodeSafe(extraction.labelFirstTextNodeXp(), labelElement);
      label = firstTextNode ? normalizeText(firstTextNode.textContent) : normalizeText((labelElement.textContent || "").split("\n")[0]);
    }
    label = normalizeText(label.replace(labels.requiredMarkRegExp(), ""));
  }
  let isRequired = !!getFirstOrderedNodeSafe(extraction.requiredMarkXp(), questionBlock);
  let fieldContainer = null;
  if (!(fieldContainer = questionBlock.classList.contains(extraction.additionalBlockClass()) ? questionBlock : getFirstOrderedNodeSafe(extraction.applicationFieldXp(), questionBlock))) return null;
  isRequired ||= getOrderedNodesSafe(".//input | .//select | .//textarea", fieldContainer).some(node => {
    const field = node;
    return field.required && field.type !== "hidden" && !field.matches(":disabled");
  });
  const checkboxInputs = getOrderedNodesSafe(extraction.checkboxInputXp(), fieldContainer);
  if (checkboxInputs.length > 0) {
    const checkboxOptionLabels = getOrderedNodesSafe(extraction.optionLabelXp(), fieldContainer);
    const checkboxOptions = checkboxInputs.map((checkbox, index) => {
      const optionLabel = checkbox.labels?.[0] || checkbox.closest?.("label") || checkboxOptionLabels[index];
      const optionText = optionLabel ? getOptionLabelText(optionLabel) : "";
      return labels.checkboxIgnoredOptionTexts().includes(optionText) ? "" : optionText;
    });
    const resolvedLabel = label || checkboxInputs.length === 1 && checkboxOptions[0] || "";
    return resolvedLabel ? {
      type: FIELD_TYPE.CHECKBOX,
      label: resolvedLabel,
      required: isRequired,
      options: checkboxOptions,
      $radioParent: fieldContainer,
      $checkboxs: checkboxInputs,
      $input: checkboxInputs[0],
      $label: labelElement
    } : null;
  }
  const textInput = getFirstOrderedNodeSafe(extraction.textInputXp(), fieldContainer) as HTMLInputElement;
  if (textInput) {
    const computedStyle = window.getComputedStyle(textInput);
    if (computedStyle.display === "none" || textInput.id === pronouns.textFieldId())  { /* the reference's empty statement */ }else {
      if (label || textInput.tagName !== "TEXTAREA") {
        if (!label) return null;
      } else {
        const textareaPlaceholder = textInput.getAttribute("placeholder");
        label = normalizeText(textareaPlaceholder) || labels.additionalInfoFallbackLabel();
      }
      return {
        type: FIELD_TYPE.TEXT,
        label,
        required: isRequired,
        $input: textInput,
        $label: labelElement
      };
    }
  }
  if (!label) return null;
  const fileInput = getFirstOrderedNodeSafe(extraction.fileInputXp(), fieldContainer);
  if (fileInput) return {
    type: FIELD_TYPE.TEXT,
    label,
    required: isRequired,
    $input: fileInput,
    $label: labelElement
  };
  const selectElement = getFirstOrderedNodeSafe(extraction.selectXp(), fieldContainer);
  if (selectElement) {
    const optionNodes = getOrderedNodesSafe(extraction.optionXp(), selectElement);
    const selectOptions = optionNodes.map(option => normalizeText(option.textContent)).filter(text => text && !labels.selectIgnoredOptionTexts().includes(text));
    return {
      type: FIELD_TYPE.SELECT,
      label,
      required: isRequired,
      options: selectOptions,
      $input: selectElement,
      $label: labelElement
    };
  }
  const radioInputs = getOrderedNodesSafe(extraction.radioInputXp(), fieldContainer);
  if (radioInputs.length > 0) {
    const radioOptionLabels = getOrderedNodesSafe(extraction.optionLabelXp(), fieldContainer);
    const radioOptions = radioOptionLabels.map(getOptionLabelText);
    return {
      type: FIELD_TYPE.RADIOGROUP,
      label,
      required: isRequired,
      options: radioOptions,
      $input: radioInputs[0],
      $radioParent: fieldContainer,
      $label: labelElement
    };
  }
  return null;
}
export function getFormSnapshot() {
  const snapshot = {};
  const questionBlocks = getOrderedNodesSafe(extraction.questionBlockXp());
  for (const questionBlock of questionBlocks) {
    const labelElement = getFirstOrderedNodeSafe(extraction.applicationLabelXp(), questionBlock);
    if (!labelElement) {
      const additionalInfoTextarea = questionBlock.querySelector(extraction.additionalInfoTextareaCss());
      if (additionalInfoTextarea) {
        const placeholder = additionalInfoTextarea.getAttribute("placeholder");
        snapshot[normalizeText(placeholder) || labels.additionalInfoFallbackLabel()] = additionalInfoTextarea.value;
        continue;
      }
    }
    let labelText = labelElement?.textContent;
    if (labelText != null) for (const requiredMarkRegExp of labels.snapshotRequiredMarkRegExps()) labelText = labelText.replace(requiredMarkRegExp, "");
    const label = normalizeText(labelText);
    if (!label || labels.snapshotSkipLabels().includes(label)) continue;
    const textInput = getFirstOrderedNodeSafe(extraction.snapshotTextInputXp(), questionBlock) as HTMLInputElement;
    if (textInput && textInput.id !== pronouns.textFieldId()) {
      snapshot[label] = textInput.value;
      continue;
    }
    const selectElement = getFirstOrderedNodeSafe(extraction.selectXp(), questionBlock);
    if (selectElement) {
      snapshot[label] = getSelectedOptionText(selectElement);
      continue;
    }
    const radioInputs = getOrderedNodesSafe(extraction.radioInputXp(), questionBlock);
    if (radioInputs.length > 0) {
      const checkedRadio = radioInputs.find(radio => radio.checked);
      if (checkedRadio) {
        const radioTextNode = getFirstOrderedNodeSafe(extraction.optionTextSiblingXp(), checkedRadio);
        if (radioTextNode) snapshot[label] = normalizeText(radioTextNode.textContent);else {
          const radioFallbackNode = getFirstOrderedNodeSafe(extraction.optionTextFallbackXp(), checkedRadio);
          snapshot[label] = radioFallbackNode ? normalizeText(radioFallbackNode.textContent) : checkedRadio.value;
        }
      } else snapshot[label] = "";
      continue;
    }
    const checkboxInputs = getOrderedNodesSafe(extraction.checkboxInputXp(), questionBlock);
    if (checkboxInputs.length > 0) {
      const checkedCheckboxes = checkboxInputs.filter(input => input.checked);
      const selectedTexts = [];
      for (const checkbox of checkedCheckboxes) if (checkbox.id === pronouns.optionId()) {
        const pronounsTextField = getFirstOrderedNodeSafe(pronouns.textFieldXp(), questionBlock) as any;
        selectedTexts.push(pronounsTextField?.value || pronouns.fallbackText());
      } else {
        const checkboxTextNode = getFirstOrderedNodeSafe(extraction.optionTextSiblingXp(), checkbox);
        if (checkboxTextNode) selectedTexts.push(normalizeText(checkboxTextNode.textContent));else {
          const checkboxFallbackNode = getFirstOrderedNodeSafe(extraction.optionTextFallbackXp(), checkbox);
          selectedTexts.push(checkboxFallbackNode ? normalizeText(checkboxFallbackNode.textContent) : checkbox.value);
        }
      }
      snapshot[label] = JSON.stringify(selectedTexts);
      continue;
    }
  }
  return snapshot;
}
function getSelectedOptionText(selectElement) {
  const selectedOption = selectElement.options[selectElement.selectedIndex];
  return normalizeText(selectedOption?.text);
}

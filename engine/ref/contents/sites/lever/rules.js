var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _rulesContract = require("./rules-contract");
function normalizeText(text) {
  return String(text ?? "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim()
}
function getOptionLabelText(optionLabel) {
  let optionTextElement = optionLabel.querySelector((0, _rulesContract.extraction).eeoOptionTextCss());
  if (optionTextElement) return normalizeText(optionTextElement.textContent);
  let clonedLabel = optionLabel.cloneNode(true);
  return clonedLabel.querySelector(_rulesContract.extraction.eeoOptionDescCss())?.remove(),
    clonedLabel.querySelector("input")?.remove(),
    normalizeText(clonedLabel.textContent)
}
function extractRules() {
  let rules = [],
    questionBlocks = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.extraction).questionBlockXp());
  for (let questionBlock of questionBlocks) {
    let rule = extractRuleFromBlock(questionBlock);
    rule && rules.push(rule)
  }
  return rules
}
function extractRuleFromBlock(questionBlock) {
  let labelElement = (0, _xpath.getFirstOrderedNodeSafe)(
      (0, _rulesContract.extraction).applicationLabelXp(),
      questionBlock
    ),
    label = "",
    isComplexSection = (0, _rulesContract.extraction).complexSectionXpList()
      .some(sectionXpath => !!(0, _xpath.getFirstOrderedNodeSafe)(sectionXpath, questionBlock));
  if (isComplexSection) return null;
  let additionalInfoTextarea = questionBlock.querySelector((0, _rulesContract.extraction).additionalInfoTextareaCss());
  if (additionalInfoTextarea) {
    let placeholder = additionalInfoTextarea.getAttribute("placeholder");
    label = normalizeText(placeholder) || (0, _rulesContract.labels).additionalInfoFallbackLabel()
  } else if (labelElement) {
    let labelTextDiv = (0, _xpath.getFirstOrderedNodeSafe)(
      (0, _rulesContract.extraction).labelTextDivXp(),
      labelElement
    );
    if (labelTextDiv) label = normalizeText(labelTextDiv.textContent);
    else {
      let firstTextNode = (0, _xpath.getFirstOrderedNodeSafe)(
        (0, _rulesContract.extraction).labelFirstTextNodeXp(),
        labelElement
      );
      label = firstTextNode
        ? normalizeText(firstTextNode.textContent)
        : normalizeText((labelElement.textContent || "").split("\n")[0])
    }
    label = normalizeText(label.replace((0, _rulesContract.labels).requiredMarkRegExp(), ""))
  }
  let isRequired = !!(0, _xpath.getFirstOrderedNodeSafe)(
      (0, _rulesContract.extraction).requiredMarkXp(),
      questionBlock
    ),
    fieldContainer = null;
  if (!(fieldContainer = questionBlock.classList.contains((0, _rulesContract.extraction).additionalBlockClass())
    ? questionBlock
    : (0, _xpath.getFirstOrderedNodeSafe)(
      (0, _rulesContract.extraction).applicationFieldXp(),
      questionBlock
    )))
    return null;
  isRequired ||= (0, _xpath.getOrderedNodesSafe)(".//input | .//select | .//textarea", fieldContainer)
    .some(node => {
      let field = node;
      return field.required && "hidden" !== field.type && !field.matches(":disabled")
    });
  let checkboxInputs = (0, _xpath.getOrderedNodesSafe)(
    (0, _rulesContract.extraction).checkboxInputXp(),
    fieldContainer
  );
  if (checkboxInputs.length > 0) {
    let checkboxOptionLabels = (0, _xpath.getOrderedNodesSafe)(
        (0, _rulesContract.extraction).optionLabelXp(),
        fieldContainer
      ),
      checkboxOptions = checkboxInputs.map((checkbox, index) => {
        let optionLabel = checkbox.labels?.[0] || checkbox.closest?.("label") || checkboxOptionLabels[index],
          optionText = optionLabel ? getOptionLabelText(optionLabel) : "";
        return (0, _rulesContract.labels).checkboxIgnoredOptionTexts().includes(optionText) ? "" : optionText
      }),
      resolvedLabel = label || 1 === checkboxInputs.length && checkboxOptions[0] || "";
    return resolvedLabel
      ? {
        type: _enums.FIELD_TYPE.CHECKBOX,
        label: resolvedLabel,
        required: isRequired,
        options: checkboxOptions,
        $radioParent: fieldContainer,
        $checkboxs: checkboxInputs,
        $input: checkboxInputs[0],
        $label: labelElement
      }
      : null
  }
  let textInput = (0, _xpath.getFirstOrderedNodeSafe)(
    (0, _rulesContract.extraction).textInputXp(),
    fieldContainer
  );
  if (textInput) {
    let computedStyle = window.getComputedStyle(textInput);
    if ("none" === computedStyle.display || textInput.id === (0, _rulesContract.pronouns).textFieldId()) ;
    else {
      if (label || "TEXTAREA" !== textInput.tagName) {
        if (!label) return null
      } else {
        let textareaPlaceholder = textInput.getAttribute("placeholder");
        label = normalizeText(textareaPlaceholder) || (0, _rulesContract.labels).additionalInfoFallbackLabel()
      }
      return {
        type: _enums.FIELD_TYPE.TEXT,
        label: label,
        required: isRequired,
        $input: textInput,
        $label: labelElement
      }
    }
  }
  if (!label) return null;
  let fileInput = (0, _xpath.getFirstOrderedNodeSafe)(
    (0, _rulesContract.extraction).fileInputXp(),
    fieldContainer
  );
  if (fileInput) return {
    type: _enums.FIELD_TYPE.TEXT,
    label: label,
    required: isRequired,
    $input: fileInput,
    $label: labelElement
  };
  let selectElement = (0, _xpath.getFirstOrderedNodeSafe)(
    (0, _rulesContract.extraction).selectXp(),
    fieldContainer
  );
  if (selectElement) {
    let optionNodes = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.extraction).optionXp(), selectElement),
      selectOptions = optionNodes.map(option => normalizeText(option.textContent))
        .filter(text => text && !(0, _rulesContract.labels).selectIgnoredOptionTexts().includes(text));
    return {
      type: _enums.FIELD_TYPE.SELECT,
      label: label,
      required: isRequired,
      options: selectOptions,
      $input: selectElement,
      $label: labelElement
    }
  }
  let radioInputs = (0, _xpath.getOrderedNodesSafe)(
    (0, _rulesContract.extraction).radioInputXp(),
    fieldContainer
  );
  if (radioInputs.length > 0) {
    let radioOptionLabels = (0, _xpath.getOrderedNodesSafe)(
        (0, _rulesContract.extraction).optionLabelXp(),
        fieldContainer
      ),
      radioOptions = radioOptionLabels.map(getOptionLabelText);
    return {
      type: _enums.FIELD_TYPE.RADIOGROUP,
      label: label,
      required: isRequired,
      options: radioOptions,
      $input: radioInputs[0],
      $radioParent: fieldContainer,
      $label: labelElement
    }
  }
  return null
}
function getFormSnapshot() {
  let snapshot = {},
    questionBlocks = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.extraction).questionBlockXp());
  for (let questionBlock of questionBlocks) {
    let labelElement = (0, _xpath.getFirstOrderedNodeSafe)(
      (0, _rulesContract.extraction).applicationLabelXp(),
      questionBlock
    );
    if (!labelElement) {
      let additionalInfoTextarea = questionBlock.querySelector((0, _rulesContract.extraction).additionalInfoTextareaCss());
      if (additionalInfoTextarea) {
        let placeholder = additionalInfoTextarea.getAttribute("placeholder");
        snapshot[normalizeText(placeholder) || (0, _rulesContract.labels).additionalInfoFallbackLabel()] = additionalInfoTextarea.value;
        continue
      }
    }
    let labelText = labelElement?.textContent;
    if (null != labelText) for (let requiredMarkRegExp of (0, _rulesContract.labels).snapshotRequiredMarkRegExps())
      labelText = labelText.replace(requiredMarkRegExp, "");
    let label = normalizeText(labelText);
    if (!label || (0, _rulesContract.labels).snapshotSkipLabels().includes(label)) continue;
    let textInput = (0, _xpath.getFirstOrderedNodeSafe)(
      (0, _rulesContract.extraction).snapshotTextInputXp(),
      questionBlock
    );
    if (textInput && textInput.id !== (0, _rulesContract.pronouns).textFieldId()) {
      snapshot[label] = textInput.value;
      continue
    }
    let selectElement = (0, _xpath.getFirstOrderedNodeSafe)((0, _rulesContract.extraction).selectXp(), questionBlock);
    if (selectElement) {
      snapshot[label] = getSelectedOptionText(selectElement);
      continue
    }
    let radioInputs = (0, _xpath.getOrderedNodesSafe)((0, _rulesContract.extraction).radioInputXp(), questionBlock);
    if (radioInputs.length > 0) {
      let checkedRadio = radioInputs.find(radio => radio.checked);
      if (checkedRadio) {
        let radioTextNode = (0, _xpath.getFirstOrderedNodeSafe)(
          (0, _rulesContract.extraction).optionTextSiblingXp(),
          checkedRadio
        );
        if (radioTextNode) snapshot[label] = normalizeText(radioTextNode.textContent);
        else {
          let radioFallbackNode = (0, _xpath.getFirstOrderedNodeSafe)(
            (0, _rulesContract.extraction).optionTextFallbackXp(),
            checkedRadio
          );
          snapshot[label] = radioFallbackNode ? normalizeText(radioFallbackNode.textContent) : checkedRadio.value
        }
      } else snapshot[label] = "";
      continue
    }
    let checkboxInputs = (0, _xpath.getOrderedNodesSafe)(
      (0, _rulesContract.extraction).checkboxInputXp(),
      questionBlock
    );
    if (checkboxInputs.length > 0) {
      let checkedCheckboxes = checkboxInputs.filter(input => input.checked),
        selectedTexts = [];
      for (let checkbox of checkedCheckboxes)
        if (checkbox.id === (0, _rulesContract.pronouns).optionId()) {
          let pronounsTextField = (0, _xpath.getFirstOrderedNodeSafe)(
            (0, _rulesContract.pronouns).textFieldXp(),
            questionBlock
          );
          selectedTexts.push(pronounsTextField?.value || (0, _rulesContract.pronouns).fallbackText())
        } else {
          let checkboxTextNode = (0, _xpath.getFirstOrderedNodeSafe)(
            (0, _rulesContract.extraction).optionTextSiblingXp(),
            checkbox
          );
          if (checkboxTextNode) selectedTexts.push(normalizeText(checkboxTextNode.textContent));
          else {
            let checkboxFallbackNode = (0, _xpath.getFirstOrderedNodeSafe)(
              (0, _rulesContract.extraction).optionTextFallbackXp(),
              checkbox
            );
            selectedTexts.push(checkboxFallbackNode ? normalizeText(checkboxFallbackNode.textContent) : checkbox.value)
          }
        }
      snapshot[label] = JSON.stringify(selectedTexts);
      continue
    }
  }
  return snapshot
}
function getSelectedOptionText(selectElement) {
  let selectedOption = selectElement.options[selectElement.selectedIndex];
  return normalizeText(selectedOption?.text)
}

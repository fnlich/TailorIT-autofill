var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "resolveCoverLetterStatus", () => resolveCoverLetterStatus),
  parcelHelpers.export(exports, "getCoverLetterStatus", () => getCoverLetterStatus),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot),
  parcelHelpers.export(exports, "getRule", () => getRule);
var _enums = require("~core/enums"),
  _xpath = require("~core/xpath");
let DISABILITY_DATE_INPUT_ID = "resumator-eeoc_disability_date-value",
  DISABILITY_SIGNATURE_INPUT_ID = "resumator-eeoc_disability_signature-value";
function extractDisabilitySignatureRules() {
  let inputs = Array.from(document.querySelectorAll("#disability-signature-area input")),
    signatureRules = inputs.flatMap(input => {
      if (input.id !== DISABILITY_SIGNATURE_INPUT_ID && input.id !== DISABILITY_DATE_INPUT_ID) return [];
      let labelElement = input.closest("label"),
        labelText = getLabelText(labelElement);
      if (!labelElement || !labelText) return [];
      let isDateField = input.id === DISABILITY_DATE_INPUT_ID;
      return [
        {
          type: isDateField ? _enums.FIELD_TYPE.DATE : _enums.FIELD_TYPE.TEXT,
          label: labelText,
          required: true,
          $input: input,
          $label: labelElement,
          ...isDateField
            ? {
              description: "This is the Voluntary Self-Identification of Disability signature date. Use YYYY-MM-DD format."
            }
            : {}
        }
      ]
    });
  return signatureRules.length > 0
    && console.info("[JazzHR][disability-signature] extracted fields", {
      fieldIds: signatureRules.map(rule => rule.$input.id),
      fieldTypes: signatureRules.map(rule => rule.type)
    }),
    signatureRules
}
function getLabelElement(container) {
  let labelElement = (0, _xpath.getFirstOrderedNodeSafe)(
    './/div[contains(@class, "resumator-label")]',
    container
  );
  if (labelElement
    || (labelElement = (0, _xpath.getFirstOrderedNodeSafe)(
      './/label[contains(@class, "control-label")] | .//label[contains(@for, "resumator-eeo")][not(ancestor::div[contains(@class, "resumator-input")])]',
      container
    )),
    !labelElement) {
    let checkboxes = (0, _xpath.getOrderedNodesSafe)('.//input[@type="checkbox"]', container),
      checkboxLabel = checkboxes[0]?.closest("label");
    1 === checkboxes.length && checkboxLabel && (labelElement = checkboxLabel)
  }
  if (!labelElement) return null;
  let labelText = getLabelText(labelElement);
  if (!labelText && labelElement.classList.contains("resumator-label")) {
    let inputLabel = (0, _xpath.getFirstOrderedNodeSafe)(
      './/div[contains(@class, "resumator-input")]//label',
      container
    );
    if (inputLabel) return inputLabel
  }
  return labelElement
}
function resolveCoverLetterStatus(label, isRequired) {
  return "cover letter" !== label.toLowerCase().trim() ? "" : isRequired ? "required" : "optional"
}
function getCoverLetterStatus() {
  let coverLetterTextarea = document.querySelector('textarea#resumator-coverletter-value[name="resumator-coverletter-value"], textarea#resumator-coverletter-value, textarea[name="resumator-coverletter-value"]');
  if (!coverLetterTextarea) return "";
  let formGroup = coverLetterTextarea.closest(".form-group");
  if (!formGroup) return "";
  let labelElement = getLabelElement(formGroup),
    labelText = getLabelText(labelElement),
    isRequired = !!(0, _xpath.getFirstOrderedNodeSafe)('.//i[contains(@class, "asterisk")]', formGroup)
      || coverLetterTextarea.required
      || "true" === coverLetterTextarea.getAttribute("aria-required")
      || labelElement?.textContent?.includes("*") === true;
  return resolveCoverLetterStatus(labelText, isRequired)
}
function extractRules() {
  let rules = [],
    containers = (0, _xpath.getOrderedNodesSafe)(
      '//div[contains(@class, "form-group")] | //div[contains(@class, "resumator-field-wrapper")] | //div[contains(@id, "disability-input-area")]',
      document.body
    ),
    uniqueContainers = new Set(containers),
    fieldContainers = Array.from(uniqueContainers)
      .filter(container => {
        if (container.classList.contains("resumator-field-wrapper")) {
          let isInsideFormGroup = null !== container.closest(".form-group");
          return !isInsideFormGroup
        }
        return true
      });
  for (let container of fieldContainers) {
    let labelElement = getLabelElement(container);
    if (!labelElement) continue;
    let labelText = getLabelText(labelElement);
    if ("address" === labelText.toLowerCase().trim()) {
      let addressRules = extractAddressRules(container, labelElement);
      rules.push(...addressRules);
      continue
    }
    let normalizedLabel = labelText.toLowerCase().replace(/\s+/g, " ").trim();
    if ("resume" === normalizedLabel || normalizedLabel.includes("human check")) continue;
    let rule = getRule(container, labelElement, labelText);
    rule && rules.push(rule)
  }
  return rules.push(...extractDisabilitySignatureRules()), rules
}
function getInputValue(input) {
  let value = input?.value;
  return "string" == typeof value ? value.trim() : ""
}
function getSelectValue(select) {
  let selectedOption = select.selectedOptions?.[0],
    selectedText = selectedOption?.textContent?.replace(/\s+/g, " ")?.trim();
  return selectedText && "Please Select" !== selectedText ? selectedText : getInputValue(select)
}
function getCheckboxLabel(checkbox, fallbackLabel = "") {
  let ariaLabel = checkbox.getAttribute("aria-label")?.trim();
  if (ariaLabel) return ariaLabel;
  let labelElement = checkbox.closest("label");
  if (labelElement) {
    let labelClone = labelElement.cloneNode(true);
    labelClone.querySelector('input[type="checkbox"]')?.remove();
    let labelText = labelClone.textContent?.replace(/\s+/g, " ").trim();
    if (labelText) return labelText
  }
  return checkbox.value || fallbackLabel
}
function getRuleValue(rule) {
  if (rule.type === _enums.FIELD_TYPE.SELECT) return getSelectValue(rule.$input);
  if (rule.type === _enums.FIELD_TYPE.CHECKBOX) {
    let checkboxes = rule.$checkboxs || [rule.$input],
      checkedLabels = checkboxes.map((checkbox, index) => checkbox?.checked ? getCheckboxLabel(checkbox, rule.options?.[index]) : "")
        .filter(Boolean);
    return 1 === checkedLabels.length && checkedLabels[0] === rule.label
      ? "Yes"
      : checkedLabels.length > 0 ? checkedLabels.join(", ") : "No"
  }
  if (rule.type === _enums.FIELD_TYPE.RADIOGROUP) {
    let radios = Array.from((rule.$radioParent || document).querySelectorAll?.('input[type="radio"]') || []),
      checkedIndex = radios.findIndex(radio => radio.checked);
    if (checkedIndex < 0) return "";
    let optionLabel = rule.options?.[checkedIndex];
    if (optionLabel) return optionLabel;
    let checkedRadio = radios[checkedIndex];
    return checkedRadio.closest("label")?.textContent?.replace(/\s+/g, " ").trim() || checkedRadio.value || ""
  }
  return getInputValue(rule.$input)
}
function getFormSnapshot(rules = extractRules()) {
  let snapshot = {};
  for (let rule of rules) rule.label && (snapshot[rule.label] = getRuleValue(rule));
  return snapshot
}
function hasRequiredInput(inputs) {
  return inputs.some(input => "hidden" !== input.type
    && !input.matches?.(":disabled")
    && (input.required || "true" === input.getAttribute("aria-required")))
}
function getRule(container, labelElement, label) {
  let asterisk = (0, _xpath.getFirstOrderedNodeSafe)('.//i[contains(@class, "asterisk")]', container),
    isRequired = !!asterisk,
    radios = (0, _xpath.getOrderedNodesSafe)('.//input[@type="radio"]', container);
  if (radios.length > 0) {
    let radioParent = (0, _xpath.getFirstOrderedNodeSafe)(
      './/div[contains(@class, "resumator-input")]',
      container
    );
    radioParent || (radioParent = container);
    let radioOptions = radios.map(radio => {
        let radioLabel = radio.closest("label");
        if (radioLabel) {
          let labelClone = radioLabel.cloneNode(true),
            radioInput = labelClone.querySelector('input[type="radio"]');
          return radioInput && radioInput.remove(),
            labelClone.textContent?.trim() || ""
        }
        return radio.value || ""
      })
      .filter(option => option.length > 0);
    if (radioOptions.length > 0)
      return {
        type: _enums.FIELD_TYPE.RADIOGROUP,
        label: label,
        required: isRequired || hasRequiredInput(radios),
        $input: radios[0],
        $label: labelElement,
        $radioParent: radioParent,
        options: radioOptions
      }
  }
  let textInput = (0, _xpath.getFirstOrderedNodeSafe)(
    './/input[contains(@type, "text")] | .//input[contains(@type, "email")] | .//input[contains(@type, "tel")] ',
    container
  );
  if (textInput) return {
    type: _enums.FIELD_TYPE.TEXT,
    label: label,
    required: isRequired || hasRequiredInput([textInput]),
    $input: textInput,
    $label: labelElement
  };
  let textarea = (0, _xpath.getFirstOrderedNodeSafe)(".//textarea", container);
  if (textarea) return {
    type: _enums.FIELD_TYPE.TEXT,
    label: label,
    required: isRequired || hasRequiredInput([textarea]),
    $input: textarea,
    $label: labelElement
  };
  let select = (0, _xpath.getFirstOrderedNodeSafe)(".//select", container);
  if (select) {
    let optionElements = (0, _xpath.getOrderedNodesSafe)(".//option", select),
      options = optionElements.map(optionElement => optionElement.textContent.trim());
    if (options.length > 0)
      return {
        type: _enums.FIELD_TYPE.SELECT,
        label: label,
        required: isRequired || hasRequiredInput([select]),
        $input: select,
        $label: labelElement,
        options: options.filter(option => "Please Select" !== option)
      }
  }
  let checkboxes = (0, _xpath.getOrderedNodesSafe)('.//input[@type="checkbox"]', container);
  if (checkboxes.length > 0) {
    let checkboxOptions = checkboxes.map(checkbox => {
        let ariaLabel = checkbox.getAttribute("aria-label");
        if (ariaLabel) return ariaLabel.trim();
        let checkboxLabel = checkbox.closest("label");
        if (checkboxLabel) {
          let labelClone = checkboxLabel.cloneNode(true),
            checkboxInput = labelClone.querySelector('input[type="checkbox"]');
          return checkboxInput && checkboxInput.remove(),
            labelClone.textContent?.trim() || ""
        }
        return checkbox.value || checkbox.textContent?.trim() || ""
      })
      .filter(option => null !== option && option.length > 0);
    if (checkboxOptions.length > 0)
      return {
        type: _enums.FIELD_TYPE.CHECKBOX,
        label: label,
        required: isRequired || hasRequiredInput(checkboxes),
        $checkboxs: checkboxes,
        $input: checkboxes[0],
        $label: labelElement,
        options: checkboxOptions
      }
  }
}
function getLabelText(labelElement) {
  if (!labelElement) return "";
  let hasNestedControl = null !== labelElement.querySelector("select, input, textarea");
  if (!hasNestedControl) return labelElement.textContent?.trim().replace("*", "") || "";
  {
    let ownText = Array
      .from(labelElement.childNodes)
      .filter(childNode => childNode.nodeType === Node.TEXT_NODE)
      .map(textNode => textNode.textContent.trim())
      .join(" ");
    return ownText
  }
}
function extractAddressRules(container, labelElement) {
  let addressRules = [],
    asterisk = (0, _xpath.getFirstOrderedNodeSafe)('.//i[contains(@class, "asterisk")]', container),
    isRequired = !!asterisk,
    textInputs = (0, _xpath.getOrderedNodesSafe)('.//input[contains(@type, "text")]', container);
  for (let input of textInputs) {
    let placeholder = input.getAttribute("placeholder");
    placeholder
      && addressRules.push({
        type: _enums.FIELD_TYPE.TEXT,
        label: "Address" == placeholder ? "Address Line" : placeholder,
        required: isRequired,
        $input: input,
        $label: labelElement
      })
  }
  return addressRules
}

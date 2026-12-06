var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "isTeslaActiveFormControl", () => isTeslaActiveFormControl),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _lang = require("~utils/lang");
let DATE_FORMAT = "YYYY-MM-DD",
  EEO_DISCLOSURE_LABEL = "equal employee opportunities";
function escapeAttributeValue(value) {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')
}
let FORM_SELECTOR = 'form[class*="job-application-form"]',
  HIDDEN_CONTAINER_SELECTOR = '[hidden], [aria-hidden="true"], [inert], div[class*="HiddenFields"]';
function isTeslaActiveFormControl(element) {
  if (!element.isConnected
    || !element.closest(FORM_SELECTOR)
    || element.closest(HIDDEN_CONTAINER_SELECTOR)
    || element.matches('input[type="hidden"], input[type="file"]'))
    return false;
  let isChoiceInput = element.matches('input[type="checkbox"], input[type="radio"]'),
    visibilityTarget = isChoiceInput ? element.parentElement : element;
  if (!visibilityTarget) return false;
  let isHiddenVisibility = style => "hidden" === style.visibility || "collapse" === style.visibility;
  if (isHiddenVisibility(getComputedStyle(visibilityTarget))) return false;
  for (let node = visibilityTarget; node; node = node.parentElement)
    if ("none" === getComputedStyle(node).display) return false;
  return true
}
function getActiveFormControls() {
  return Array.from(document.querySelectorAll(`${FORM_SELECTOR} :is(input, select, textarea)`))
    .filter(isTeslaActiveFormControl)
}
function getGroupedInputs(input, inputType) {
  let inputName = input.getAttribute("name");
  if (!inputName) return [input];
  let groupContainer = ("radio" === inputType ? input.closest(".tds-form-input-group") : null) || input.closest(FORM_SELECTOR);
  return groupContainer
    ? Array.from(groupContainer.querySelectorAll(`input[type="${inputType}"][name="${escapeAttributeValue(inputName)}"]`))
      .filter(isTeslaActiveFormControl)
    : []
}
function getOptionLabel(input) {
  let forLabel = input.id ? document.querySelector(`label[for="${escapeAttributeValue(input.id)}"]`) : null,
    siblingElement = input.nextElementSibling || input.parentElement?.nextElementSibling,
    getIsolatedText = container => {
      if (!container) return "";
      let controls = Array.from(container.querySelectorAll("input, select, textarea"));
      if (controls.some(control => control !== input) || container.querySelectorAll("label").length > 1) return "";
      let clone = container.cloneNode(true);
      return clone.querySelectorAll("input, select, textarea").forEach(nestedControl => nestedControl.remove()),
        clone.textContent?.trim() || ""
    };
  return getIsolatedText(forLabel)
    || getIsolatedText(input.closest("label"))
    || getIsolatedText(siblingElement)
    || (input.nextSibling?.nodeType === Node.TEXT_NODE ? input.nextSibling.textContent?.trim() : "")
    || input.value
    || ""
}
function getLabelText(labelElement) {
  let clone = labelElement.cloneNode(true);
  return clone.querySelectorAll("input, select, textarea, .tds-form-input-group, .tds-form-input-choice-label")
    .forEach(nestedElement => nestedElement.remove()),
    clone.textContent?.trim() || ""
}
function isEeoDisclosureLabel(label) {
  return label.toLowerCase().includes(EEO_DISCLOSURE_LABEL)
}
function isRequiredField(element, label) {
  let input = element,
    formLabel = element.closest?.(".tds-form-item")?.querySelector?.("label");
  return !!input.required
    || "true" === element.getAttribute("aria-required")
    || formLabel?.classList?.contains("tds-form-label--required")
    || isEeoDisclosureLabel(label)
}
async function extractRules() {
  let rules = [];
  for (let control of getActiveFormControls()) {
    let rule = await extractRule(control);
    rule && rules.push(rule)
  }
  return rules
}
async function extractRule(element) {
  let fieldType, options, checkboxes;
  let labelElement = (0, _xpath.getFirstOrderedNode)(
    './ancestor::div[contains(@class, "tds-form-item")][1]//label',
    element
  );
  if (!labelElement) return null;
  let label = getLabelText(labelElement);
  if ((0, _lang.isEmpty)(label)) return null;
  let isRequired = isRequiredField(element, label);
  if ("TEXTAREA" === element.tagName)
    return fieldType = _enums.FIELD_TYPE.TEXT,
      {
        type: _enums.FIELD_TYPE.TEXT,
        label: label,
        required: !!isRequired,
        $label: labelElement,
        $input: element
      };
  if ("INPUT" === element.tagName || "TEXTAREA" === element.tagName) {
    if ("file" === element.getAttribute("type")) return null;
    let inputType = element.getAttribute("type"),
      isDateInput = "date" === inputType || element.className.includes("tds-form-input-date");
    if (isDateInput) return {
      type: _enums.FIELD_TYPE.DATE,
      label: label,
      required: !!isRequired,
      $label: labelElement,
      $input: element,
      description: DATE_FORMAT
    };
    if ("radio" === inputType) {
      let radios = getGroupedInputs(element, "radio");
      if (options = radios.reduce(
        (optionLabels, radio) => {
          let optionLabel = getOptionLabel(radio);
          return !(0, _lang.isEmpty)(optionLabel) && radio.getAttribute("value") && optionLabels.push(optionLabel),
            optionLabels
        },
        []
      ),
        radios.indexOf(element) >= 1)
        return null;
      let radioParent = element.closest(".tds-form-input-group") || element.closest(".tds-form-item") || element.parentElement;
      return radioParent
        ? {
          type: _enums.FIELD_TYPE.RADIOGROUP,
          label: label,
          required: true,
          $label: labelElement,
          options: options,
          $radioParent: radioParent
        }
        : null
    }
    return "checkbox" === inputType
      ? (options = (checkboxes = getGroupedInputs(element, "checkbox")).reduce(
        (optionLabels, checkbox) => {
          let optionLabel = getOptionLabel(checkbox);
          return !(0, _lang.isEmpty)(optionLabel) && checkbox.getAttribute("value") && optionLabels.push(optionLabel),
            optionLabels
        },
        []
      ),
        checkboxes.indexOf(element) >= 1)
        ? null
        : {
          type: _enums.FIELD_TYPE.CHECKBOX,
          label: label,
          required: !!isRequired,
          $label: labelElement,
          $input: element,
          options: options,
          $checkboxs: checkboxes
        }
      : {
        type: _enums.FIELD_TYPE.TEXT,
        label: label,
        required: !!isRequired,
        $label: labelElement,
        $input: element
      }
  }
  if ("SELECT" === element.tagName) {
    fieldType = _enums.FIELD_TYPE.SELECT;
    let optionNodes = (0, _xpath.getOrderedNodes)("./option", element);
    return options = optionNodes.reduce(
      (optionLabels, option) => {
        let optionText = option.textContent?.trim();
        return !(0, _lang.isEmpty)(optionText) && option.getAttribute("value") && optionLabels.push(optionText),
          optionLabels
      },
      []
    ),
      {
        type: _enums.FIELD_TYPE.SELECT,
        label: label,
        required: !!isRequired,
        $input: element,
        $label: labelElement,
        options: options
      }
  }
  return null
}
function getFormSnapshot() {
  let snapshot = {};
  for (let control of getActiveFormControls()) {
    let labelElement = (0, _xpath.getFirstOrderedNode)(
      './ancestor::div[contains(@class, "tds-form-item")][1]//label',
      control
    );
    if (!labelElement) continue;
    let label = getLabelText(labelElement);
    if (!label) continue;
    let value = "";
    if ("INPUT" === control.tagName) {
      let input = control;
      if ("checkbox" === input.type) value = input.checked ? "Yes" : "No";
      else if ("radio" === input.type) {
        let checkedRadio = getGroupedInputs(input, "radio").find(radio => radio.checked);
        value = checkedRadio?.value || ""
      } else value = input.value || ""
    } else if ("SELECT" === control.tagName) {
      let select = control;
      value = select.options[select.selectedIndex]?.textContent?.trim() || ""
    } else if ("TEXTAREA" === control.tagName) {
      let textarea = control;
      value = textarea.value || ""
    }
    snapshot[label] = value
  }
  return snapshot
}

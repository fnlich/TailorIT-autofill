var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getRule", () => getRule),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums"),
  _xpath = require("~core/xpath");
async function extractRules() {
  let rules = [],
    fieldsets = (0, _xpath.getOrderedNodesSafe)(
      './/fieldset[contains(@class, "ods-fieldset")]',
      document.body
    );
  for (let fieldset of fieldsets) {
    let rule = getRule(fieldset);
    rule && rules.push(rule)
  }
  return rules
}
function getRule(fieldset) {
  let labelElement = (0, _xpath.getFirstOrderedNodeSafe)(".//label[@for]", fieldset),
    label = labelElement?.textContent?.trim() || "",
    excludedLabels = ["Paste", "Upload PDF"];
  if (excludedLabels.some(excludedLabel => label.includes(excludedLabel))) return null;
  let isRequired = labelElement?.classList.contains("form-required") || false,
    radios = (0, _xpath.getOrderedNodesSafe)(".//input[@type='radio']", fieldset);
  if (radios.length > 0) {
    let options = radios.map(radio => {
      let radioLabel = (0, _xpath.getFirstOrderedNodeSafe)(`.//label[@for="${radio.id}"]`, fieldset);
      return radioLabel && radioLabel.textContent?.trim() || radio.value
    });
    return {
      type: _enums.FIELD_TYPE.RADIOGROUP,
      label: label,
      required: isRequired,
      $input: radios[0],
      $label: labelElement,
      $radioParent: fieldset,
      options: options
    }
  }
  let select = (0, _xpath.getFirstOrderedNodeSafe)(".//select", fieldset);
  if (select) {
    let optionNodes = (0, _xpath.getOrderedNodesSafe)("./option", select),
      options = optionNodes.filter(option => option.value && "blank" !== option.value)
        .map(option => option.textContent?.trim() || "");
    return {
      type: _enums.FIELD_TYPE.SELECT,
      label: label,
      required: isRequired,
      $input: select,
      $label: labelElement,
      options: options
    }
  }
  let textarea = (0, _xpath.getFirstOrderedNodeSafe)(".//textarea", fieldset);
  if (textarea) return {
    type: _enums.FIELD_TYPE.TEXT,
    label: label,
    required: isRequired,
    $input: textarea,
    $label: labelElement
  };
  let input = (0, _xpath.getFirstOrderedNodeSafe)(
    ".//input[@type='text'] | .//input[@type='email'] | .//input[@type='tel']",
    fieldset
  );
  return input ? {
    type: _enums.FIELD_TYPE.TEXT,
    label: label,
    required: isRequired,
    $input: input,
    $label: labelElement
  } : null
}
async function getFormSnapshot(rules) {
  return buildFormSnapshot(rules, "okta")
}
function buildFormSnapshot(rules, siteName) {
  let snapshot = {};
  for (let rule of rules) {
    let label = String(rule?.label || "").trim();
    if (!(!label || /captcha/i.test(label))
      && !rule.__machineOnly
      && rule.type !== _enums.FIELD_TYPE.EDUCATION
      && rule.type !== _enums.FIELD_TYPE.EMPLOYMENT)
      try {
        if (rule.type === _enums.FIELD_TYPE.CHECKBOX || rule.type === _enums.FIELD_TYPE.RADIOGROUP) {
          snapshot[label] = getChoiceInputs(rule)
            .filter(input => isSnapshotReadable(input) && input.checked)
            .map(getChoiceLabel)
            .filter(Boolean)
            .join(", ");
          continue
        }
        let input = rule.$input;
        if (!isSnapshotReadable(input)) continue;
        snapshot[label] = readInputValue(input)
      } catch (error) {
        console.warn(`[${siteName}] Failed to read snapshot field "${label}"`, error)
      }
  }
  return snapshot
}
function getChoiceInputs(rule) {
  let checkboxes = rule.$checkboxs;
  if (Array.isArray(checkboxes) && checkboxes.length > 0) return checkboxes;
  let groupInputs = Array.from(rule.$radioParent?.querySelectorAll?.('input[type="radio"], input[type="checkbox"]') || []);
  if (groupInputs.length > 0) return groupInputs;
  let input = rule.$input;
  return input && ["radio", "checkbox"].includes(input.type)
    ? input.name
      ? Array.from(document.getElementsByName(input.name))
        .filter(element => element instanceof HTMLInputElement && element.type === input.type)
      : [input]
    : []
}
function isSnapshotReadable(element) {
  if (!element) return false;
  let inputType = String(element.type || "").toLowerCase();
  return !["hidden", "file", "submit", "button", "image", "reset"].includes(inputType)
    && !element.hidden
    && !element.closest?.('[hidden], [aria-hidden="true"]')
    && !isHiddenByStyle(element)
}
function isHiddenByStyle(element) {
  let view = element.ownerDocument?.defaultView,
    getStyle = view?.getComputedStyle
      ? view.getComputedStyle.bind(view)
      : "undefined" != typeof window && "function" == typeof window.getComputedStyle
        ? window.getComputedStyle.bind(window)
        : null;
  if (!getStyle) return false;
  let current = element;
  for (; current;) {
    let style;
    try {
      style = getStyle(current)
    } catch {
      break
    }
    if ("none" === style.display || "hidden" === style.visibility || "collapse" === style.visibility) return true;
    current = current.parentElement
  }
  return false
}
function getChoiceLabel(input) {
  return String(input.getAttribute("data-label")
      || input.getAttribute("aria-label")
      || input.nextElementSibling?.textContent
      || input.value
      || "")
    .trim()
}
function readInputValue(input) {
  return input instanceof HTMLSelectElement
    ? String(input.selectedOptions?.[0]?.textContent || input.value || "").trim()
    : input instanceof HTMLInputElement && "checkbox" === input.type ? String(input.checked) : String(input.value || "")
}

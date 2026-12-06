var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "selectAmazonCountryIfNeeded",
    () => _country.selectAmazonCountryIfNeeded
  ),
  parcelHelpers.export(exports, "extractRules", () => extractRules),
  parcelHelpers.export(exports, "getFormSnapshot", () => getFormSnapshot);
var _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _utils = require("~utils"),
  _fieldIdentity = require("./field-identity"),
  _country = require("./country");
async function extractRules() {
  let containers = (0, _xpath.getOrderedNodes)("//div[contains(@class, 'application-content')]", document),
    rules = [],
    formTitle = (0, _xpath.getFirstOrderedNode)("//h2[@class='form-title']");
  formTitle
    && "Upload your resume" === formTitle.textContent
    && formTitle.parentElement?.parentElement?.classList.contains("active")
    && rules.push({ _resumeUploadMarker: true }),
    rules.push(...extractRulesFromContainers(containers));
  let submitButton = (0, _xpath.getFirstOrderedNode)('//div[@class="form-group submit-button mt-5"]//button[@type="button"][@class="btn btn-primary"]'),
    submitButtonText = submitButton ? submitButton.textContent?.trim() : "";
  return [rules, submitButtonText]
}
function extractFieldRule(field) {
  let fieldType, options, checkboxes;
  let fieldLabel = (0, _xpath.getFirstOrderedNode)(
      './ancestor::div[contains(@class, "text-field") or contains(@class, "form-group") or contains(@class, "question")][1]//label',
      field
    ),
    questionLabel = (0, _xpath.getFirstOrderedNode)(
      './ancestor::div[contains(@class, "question")][1]//label',
      field
    ),
    outerQuestionLabel = (0, _xpath.getFirstOrderedNode)(
      './ancestor::div[contains(@class, "question")][2]//label',
      field
    ),
    hasRequiredAttribute = field.required;
  if ("hidden" === field.getAttribute("type")) return null;
  let labelElement = fieldLabel || questionLabel || outerQuestionLabel;
  if (!labelElement) return null;
  let afterStyle = window.getComputedStyle(labelElement, "::after"),
    hasAsterisk = afterStyle.content.includes("*"),
    isRequired = hasRequiredAttribute || hasAsterisk,
    labelText = labelElement?.textContent?.trim();
  if ((0, _utils.isEmpty)(labelText)) return null;
  if ("TEXTAREA" === field.tagName && (fieldType = _enums.FIELD_TYPE.TEXT),
    "INPUT" === field.tagName || "TEXTAREA" === field.tagName) {
    if ("file" === field.getAttribute("type")) return null;
    if ((fieldType = ["checkbox", "radio"].includes(field.getAttribute("type")) ? _enums.FIELD_TYPE.CHECKBOX : _enums.FIELD_TYPE.TEXT) === _enums.FIELD_TYPE.CHECKBOX) {
      let groupName = field.getAttribute("name"),
        inputElement = field,
        groupRoot = inputElement.form
          || inputElement.closest(".application-content")
          || inputElement.closest(".question")
          || inputElement.parentElement;
      return (0 === (checkboxes = groupName && groupRoot
          ? Array.from(groupRoot.querySelectorAll("input"))
            .filter(input => input.name === groupName && input.type === inputElement.type && input.form === inputElement.form && isFieldVisible(input))
          : [inputElement]).length
        && (checkboxes = [field]),
        options = checkboxes.reduce(
          (checkboxLabels, checkbox) => {
            let checkboxText = checkbox.nextSibling?.textContent?.trim();
            return !(0, _utils.isEmpty)(checkboxText) && checkbox.getAttribute("value") && checkboxLabels.push(checkboxText),
              checkboxLabels
          },
          []
        ),
        checkboxes.indexOf(field) >= 1)
        ? null
        : {
          type: _enums.FIELD_TYPE.CHECKBOX,
          label: labelText,
          required: !!isRequired,
          $label: labelElement,
          options: options,
          $checkboxs: checkboxes
        }
    }
    return {
      type: _enums.FIELD_TYPE.TEXT,
      label: labelText,
      required: !!isRequired,
      $label: labelElement,
      $input: field
    }
  }
  if ("SELECT" === field.tagName) {
    fieldType = _enums.FIELD_TYPE.SELECT;
    let optionNodes = (0, _xpath.getOrderedNodes)("./option", field);
    return options = optionNodes.reduce(
      (optionLabels, optionNode) => {
        let optionText = optionNode.textContent?.trim();
        return !(0, _utils.isEmpty)(optionText) && optionNode.getAttribute("value") && optionLabels.push(optionText),
          optionLabels
      },
      []
    ),
      {
        type: _enums.FIELD_TYPE.SELECT,
        label: labelText,
        required: !!isRequired,
        $input: field,
        $label: labelElement,
        options: options
      }
  }
  return null
}
function isElementVisible(element, requireLayout = false) {
  if (!element.isConnected) return false;
  for (let current = element; current; current = current.parentElement) {
    if (current.hasAttribute("hidden") || "true" === current.getAttribute("aria-hidden")) return false;
    let computedStyle = current.ownerDocument.defaultView?.getComputedStyle(current);
    if (computedStyle?.display === "none" || computedStyle?.visibility === "hidden" || computedStyle?.visibility === "collapse") return false
  }
  return !requireLayout || element.getClientRects().length > 0
}
function isFieldVisible(field) {
  if ("SELECT" === field.tagName) {
    let nextSibling = field.nextElementSibling,
      select2Selection = nextSibling?.matches(".select2") ? nextSibling.querySelector(".select2-selection") : null;
    if (select2Selection) return !field.hasAttribute("hidden")
      && !!field.parentElement
      && isElementVisible(field.parentElement)
      && isElementVisible(select2Selection, true)
  }
  return isElementVisible(field, true)
}
function extractRulesFromContainers(containers) {
  let rules = [], seenFields = new Set;
  for (let container of containers)
    if (isElementVisible(container))
      for (let field of (0, _xpath.getOrderedNodes)(".//input | .//select | .//textarea", container)) {
        if (seenFields.has(field)
          || (seenFields.add(field),
            !isFieldVisible(field) || field.classList.contains("select2-search__field"))) continue;
        let rule = extractFieldRule(field);
        rule && rules.push(rule)
      }
  return (0, _fieldIdentity.assignAmazonFieldLabels)(rules), rules
}
function getFormSnapshot() {
  let containers = (0, _xpath.getOrderedNodes)("//div[contains(@class, 'application-content')]", document);
  0 === containers.length
    && (containers = (0, _xpath.getOrderedNodes)(
      "//form | //div[contains(@class, 'form')] | //div[contains(@class, 'application')]",
      document
    ));
  let snapshot = {};
  for (let rule of extractRulesFromContainers(containers)) {
    let input = rule.$input, fieldValue = "";
    if (rule.type === _enums.FIELD_TYPE.CHECKBOX) {
      let checkboxes = rule.$checkboxs;
      fieldValue = checkboxes[0]?.type === "radio"
        ? checkboxes.find(checkbox => checkbox.checked)?.value || ""
        : checkboxes[checkboxes.length - 1]?.checked ? "Yes" : "No"
    } else if (input?.tagName === "SELECT") {
      let select = input;
      fieldValue = select.options[select.selectedIndex]?.textContent?.trim() || ""
    } else input && (fieldValue = input.value || "");
    snapshot[rule.label] = fieldValue
  }
  return snapshot
}

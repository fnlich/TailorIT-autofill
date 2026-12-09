import { FIELD_TYPE } from "../../constants/core-enums";
import { getOrderedNodes, getFirstOrderedNode } from "../../core/xpath";
import { isEmpty } from "../../utils/index";
import { assignAmazonFieldLabels } from "./field-identity";
export { selectAmazonCountryIfNeeded } from "./country";
export async function extractRules() {
  const containers = getOrderedNodes("//div[contains(@class, 'application-content')]", document);
  const rules = [];
  const formTitle = getFirstOrderedNode("//h2[@class='form-title']");
  if (formTitle && formTitle.textContent === "Upload your resume" && formTitle.parentElement?.parentElement?.classList.contains("active")) rules.push({
    _resumeUploadMarker: true
  });
  rules.push(...extractRulesFromContainers(containers));
  const submitButton = getFirstOrderedNode('//div[@class="form-group submit-button mt-5"]//button[@type="button"][@class="btn btn-primary"]');
  const submitButtonText = submitButton ? submitButton.textContent?.trim() : "";
  return [rules, submitButtonText];
}
function extractFieldRule(field) {
  let fieldType;
  let options;
  let checkboxes;
  const fieldLabel = getFirstOrderedNode('./ancestor::div[contains(@class, "text-field") or contains(@class, "form-group") or contains(@class, "question")][1]//label', field);
  const questionLabel = getFirstOrderedNode('./ancestor::div[contains(@class, "question")][1]//label', field);
  const outerQuestionLabel = getFirstOrderedNode('./ancestor::div[contains(@class, "question")][2]//label', field);
  const hasRequiredAttribute = field.required;
  if (field.getAttribute("type") === "hidden") return null;
  const labelElement = fieldLabel || questionLabel || outerQuestionLabel;
  if (!labelElement) return null;
  const afterStyle = window.getComputedStyle((labelElement as Element), "::after");
  const hasAsterisk = afterStyle.content.includes("*");
  const isRequired = hasRequiredAttribute || hasAsterisk;
  const labelText = labelElement?.textContent?.trim();
  if (isEmpty(labelText)) return null;
  if (field.tagName === "TEXTAREA") fieldType = FIELD_TYPE.TEXT;
  if (field.tagName === "INPUT" || field.tagName === "TEXTAREA") {
    if (field.getAttribute("type") === "file") return null;
    if ((fieldType = ["checkbox", "radio"].includes(field.getAttribute("type")) ? FIELD_TYPE.CHECKBOX : FIELD_TYPE.TEXT) === FIELD_TYPE.CHECKBOX) {
      const groupName = field.getAttribute("name");
      const inputElement = field;
      const groupRoot = inputElement.form || inputElement.closest(".application-content") || inputElement.closest(".question") || inputElement.parentElement;
      return ((checkboxes = groupName && groupRoot ? Array.from(groupRoot.querySelectorAll("input")).filter(input => input.name === groupName && input.type === inputElement.type && input.form === inputElement.form && isFieldVisible(input)) : [inputElement]).length === 0 && (checkboxes = [field]), options = checkboxes.reduce((checkboxLabels, checkbox) => {
        const checkboxText = checkbox.nextSibling?.textContent?.trim();
        if (!isEmpty(checkboxText) && checkbox.getAttribute("value")) checkboxLabels.push(checkboxText);
        return checkboxLabels;
      }, []), checkboxes.indexOf(field) >= 1) ? null : {
        type: FIELD_TYPE.CHECKBOX,
        label: labelText,
        required: !!isRequired,
        $label: labelElement,
        options,
        $checkboxs: checkboxes
      };
    }
    return {
      type: FIELD_TYPE.TEXT,
      label: labelText,
      required: !!isRequired,
      $label: labelElement,
      $input: field
    };
  }
  if (field.tagName === "SELECT") {
    fieldType = FIELD_TYPE.SELECT;
    const optionNodes = getOrderedNodes("./option", field);
    options = optionNodes.reduce((optionLabels, optionNode) => {
      const optionText = optionNode.textContent?.trim();
      if (!isEmpty(optionText) && optionNode.getAttribute("value")) optionLabels.push(optionText);
      return optionLabels;
    }, []);
    return {
      type: FIELD_TYPE.SELECT,
      label: labelText,
      required: !!isRequired,
      $input: field,
      $label: labelElement,
      options
    };
  }
  return null;
}
function isElementVisible(element, requireLayout = false) {
  if (!element.isConnected) return false;
  for (let current = element; current; current = current.parentElement) {
    if (current.hasAttribute("hidden") || current.getAttribute("aria-hidden") === "true") return false;
    const computedStyle = current.ownerDocument.defaultView?.getComputedStyle(current);
    if (computedStyle?.display === "none" || computedStyle?.visibility === "hidden" || computedStyle?.visibility === "collapse") return false;
  }
  return !requireLayout || element.getClientRects().length > 0;
}
function isFieldVisible(field) {
  if (field.tagName === "SELECT") {
    const nextSibling = field.nextElementSibling;
    const select2Selection = nextSibling?.matches(".select2") ? nextSibling.querySelector(".select2-selection") : null;
    if (select2Selection) return !field.hasAttribute("hidden") && !!field.parentElement && isElementVisible(field.parentElement) && isElementVisible(select2Selection, true);
  }
  return isElementVisible(field, true);
}
function extractRulesFromContainers(containers) {
  const rules = [];
  const seenFields = new Set();
  for (const container of containers) if (isElementVisible(container)) for (const field of getOrderedNodes(".//input | .//select | .//textarea", container)) {
    if (seenFields.has(field) || (seenFields.add(field), !isFieldVisible(field) || field.classList.contains("select2-search__field"))) continue;
    const rule = extractFieldRule(field);
    if (rule) rules.push(rule);
  }
  assignAmazonFieldLabels(rules);
  return rules;
}
export function getFormSnapshot() {
  let containers = getOrderedNodes("//div[contains(@class, 'application-content')]", document);
  if (containers.length === 0) containers = getOrderedNodes("//form | //div[contains(@class, 'form')] | //div[contains(@class, 'application')]", document);
  const snapshot = {};
  for (const rule of extractRulesFromContainers(containers)) {
    const input = rule.$input;
    let fieldValue = "";
    if (rule.type === FIELD_TYPE.CHECKBOX) {
      const checkboxes = rule.$checkboxs;
      fieldValue = checkboxes[0]?.type === "radio" ? checkboxes.find(checkbox => checkbox.checked)?.value || "" : checkboxes[checkboxes.length - 1]?.checked ? "Yes" : "No";
    } else if (input?.tagName === "SELECT") {
      const select = input;
      fieldValue = select.options[select.selectedIndex]?.textContent?.trim() || "";
    } else if (input) fieldValue = input.value || "";
    snapshot[rule.label] = fieldValue;
  }
  return snapshot;
}

import { FIELD_TYPE } from "../../constants/core-enums";
import { getOrderedNodesSafe, getFirstOrderedNodeSafe } from "../../core/xpath";
import { EXCLUDED_LABELS } from "../../constants/sites/okta";
export async function extractRules() {
  const rules = [];
  const fieldsets = getOrderedNodesSafe('.//fieldset[contains(@class, "ods-fieldset")]', document.body);
  for (const fieldset of fieldsets) {
    const rule = getRule(fieldset);
    if (rule) rules.push(rule);
  }
  return rules;
}
export function getRule(fieldset) {
  const labelElement = getFirstOrderedNodeSafe(".//label[@for]", fieldset) as HTMLLabelElement;
  const label = labelElement?.textContent?.trim() || "";
  if (EXCLUDED_LABELS.some(excludedLabel => label.includes(excludedLabel))) return null;
  const isRequired = labelElement?.classList.contains("form-required") || false;
  const radios = getOrderedNodesSafe(".//input[@type='radio']", fieldset);
  if (radios.length > 0) {
    const options = radios.map(radio => {
      const radioLabel = getFirstOrderedNodeSafe(`.//label[@for="${radio.id}"]`, fieldset);
      return radioLabel && radioLabel.textContent?.trim() || radio.value;
    });
    return {
      type: FIELD_TYPE.RADIOGROUP,
      label,
      required: isRequired,
      $input: radios[0],
      $label: labelElement,
      $radioParent: fieldset,
      options
    };
  }
  const select = getFirstOrderedNodeSafe(".//select", fieldset);
  if (select) {
    const optionNodes = getOrderedNodesSafe("./option", select);
    const options = optionNodes.filter(option => option.value && option.value !== "blank").map(option => option.textContent?.trim() || "");
    return {
      type: FIELD_TYPE.SELECT,
      label,
      required: isRequired,
      $input: select,
      $label: labelElement,
      options
    };
  }
  const textarea = getFirstOrderedNodeSafe(".//textarea", fieldset);
  if (textarea) return {
    type: FIELD_TYPE.TEXT,
    label,
    required: isRequired,
    $input: textarea,
    $label: labelElement
  };
  const input = getFirstOrderedNodeSafe(".//input[@type='text'] | .//input[@type='email'] | .//input[@type='tel']", fieldset);
  return input ? {
    type: FIELD_TYPE.TEXT,
    label,
    required: isRequired,
    $input: input,
    $label: labelElement
  } : null;
}
export async function getFormSnapshot(rules) {
  return buildFormSnapshot(rules, "okta");
}
function buildFormSnapshot(rules, siteName) {
  const snapshot = {};
  for (const rule of rules) {
    const label = String(rule?.label || "").trim();
    if (!(!label || /captcha/i.test(label)) && !rule.__machineOnly && rule.type !== FIELD_TYPE.EDUCATION && rule.type !== FIELD_TYPE.EMPLOYMENT) try {
      if (rule.type === FIELD_TYPE.CHECKBOX || rule.type === FIELD_TYPE.RADIOGROUP) {
        snapshot[label] = getChoiceInputs(rule).filter(input => isSnapshotReadable(input) && input.checked).map(getChoiceLabel).filter(Boolean).join(", ");
        continue;
      }
      const input = rule.$input;
      if (!isSnapshotReadable(input)) continue;
      snapshot[label] = readInputValue(input);
    } catch (error) {
      console.warn(`[${siteName}] Failed to read snapshot field "${label}"`, error);
    }
  }
  return snapshot;
}
function getChoiceInputs(rule) {
  const checkboxes = rule.$checkboxs;
  if (Array.isArray(checkboxes) && checkboxes.length > 0) return checkboxes;
  const groupInputs = Array.from(rule.$radioParent?.querySelectorAll?.('input[type="radio"], input[type="checkbox"]') || []);
  if (groupInputs.length > 0) return groupInputs;
  const input = rule.$input;
  return input && ["radio", "checkbox"].includes(input.type) ? input.name ? Array.from(document.getElementsByName(input.name)).filter(element => element instanceof HTMLInputElement && element.type === input.type) : [input] : [];
}
function isSnapshotReadable(element) {
  if (!element) return false;
  const inputType = String(element.type || "").toLowerCase();
  return !["hidden", "file", "submit", "button", "image", "reset"].includes(inputType) && !element.hidden && !element.closest?.('[hidden], [aria-hidden="true"]') && !isHiddenByStyle(element);
}
function isHiddenByStyle(element) {
  const view = element.ownerDocument?.defaultView;
  const getStyle = view?.getComputedStyle ? view.getComputedStyle.bind(view) : typeof window !== "undefined" && typeof window.getComputedStyle === "function" ? window.getComputedStyle.bind(window) : null;
  if (!getStyle) return false;
  let current = element;
  while (current) {
    let style;
    try {
      style = getStyle(current);
    } catch {
      break;
    }
    if (style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse") return true;
    current = current.parentElement;
  }
  return false;
}
function getChoiceLabel(input) {
  return String(input.getAttribute("data-label") || input.getAttribute("aria-label") || input.nextElementSibling?.textContent || input.value || "").trim();
}
function readInputValue(input) {
  return input instanceof HTMLSelectElement ? String(input.selectedOptions?.[0]?.textContent || input.value || "").trim() : input instanceof HTMLInputElement && input.type === "checkbox" ? String(input.checked) : String(input.value || "");
}

import { FIELD_TYPE } from "../../constants/core-enums";
import { getOrderedNodesSafe, getFirstOrderedNodeSafe } from "../../core/xpath";
export function extractRules() {
  const rules = [];
  const formGroups = getOrderedNodesSafe('//div[contains(@class, "form-group") and not(contains(@class, "row"))]', document.body);
  for (const formGroup of formGroups) {
    const label = getFirstOrderedNodeSafe(".//label[@for]", formGroup) as HTMLLabelElement;
    if (!label) continue;
    const labelText = getLabelText(label);
    const salaryInput = formGroup.querySelector('input[name="applicant[desired_salary]"]');
    if (salaryInput) {
      const perHourCheckbox = formGroup.querySelector('input[type="checkbox"][name="applicant[is_per_hour]"]');
      if (perHourCheckbox) rules.push({
        label: `${labelText} - per hour`,
        type: FIELD_TYPE.CHECKBOX,
        required: false,
        $input: perHourCheckbox,
        $checkboxs: [perHourCheckbox],
        options: ["Yes", "No"],
        description: "Is the supplied salary amount an hourly rate? Use the candidate's explicit compensation period; leave unanswered if unknown."
      });
      rules.push({
        label: labelText,
        type: FIELD_TYPE.NUMBER,
        required: label.classList.contains("required"),
        $input: salaryInput,
        $label: label,
        description: "Return one salary amount from 0 through 999999999 without currency symbols or a range. Hourly rates support up to two decimal places; other amounts must be whole numbers. The per-hour checkbox is a separate field."
      });
      continue;
    }
    if (isSkillsGroup(formGroup)) {
      const skillRules = extractSkillRules(formGroup);
      if (skillRules.length > 0) {
        rules.push(...skillRules);
        continue;
      }
    }
    if (labelText.toLowerCase().trim().includes("location")) {
      const locationRules = extractLocationRules(formGroup, label);
      rules.push(...locationRules);
      continue;
    }
    if (labelText.toLowerCase().trim().includes("resume")) continue;
    const workHourRules = extractWorkHourRules(formGroup, label, labelText);
    if (workHourRules.length > 0) {
      rules.push(...workHourRules);
      continue;
    }
    const rule = getRule(formGroup, label, labelText);
    if (rule) rules.push(rule);
  }
  return rules;
}
export async function getFormSnapshot(rules) {
  const snapshot = {};
  for (const rule of rules) {
    const label = String(rule?.label || "").trim();
    if (!(!label || /captcha/i.test(label)) && !rule.__machineOnly && rule.type !== FIELD_TYPE.EDUCATION && rule.type !== FIELD_TYPE.EMPLOYMENT) try {
      const perHourInput = rule.$input;
      if (perHourInput?.name === "applicant[is_per_hour]" && isReadableInput(perHourInput)) {
        snapshot[label] = perHourInput.checked ? "Yes" : "No";
        continue;
      }
      if (rule.type === FIELD_TYPE.CHECKBOX || rule.type === FIELD_TYPE.RADIOGROUP) {
        const choiceInputs = getChoiceInputs(rule);
        if (choiceInputs.length > 0) {
          snapshot[label] = choiceInputs.filter(choiceInput => isReadableInput(choiceInput) && choiceInput.checked).map(getChoiceLabel).filter(Boolean).join(", ");
          continue;
        }
      }
      const input = rule.$input;
      if (!isReadableInput(input)) continue;
      snapshot[label] = readInputValue(input);
    } catch (error) {
      console.warn(`[trinethire] Failed to read snapshot field "${label}"`, error);
    }
  }
  return snapshot;
}
function getChoiceInputs(rule) {
  const checkboxes = rule.$checkboxs || [];
  return checkboxes.length > 0 ? checkboxes : rule.type === FIELD_TYPE.RADIOGROUP ? Array.from(rule.$radioParent?.querySelectorAll('input[type="radio"]') || []) : [];
}
function getChoiceLabel(input) {
  return String(input.getAttribute("data-label") || input.getAttribute("aria-label") || input.nextElementSibling?.textContent || input.value || "").trim();
}
function isReadableInput(input) {
  if (!input) return false;
  const inputType = String(input.type || "").toLowerCase();
  return !["hidden", "file", "submit", "button", "image", "reset"].includes(inputType) && !input.hidden && !input.closest?.('[hidden], [aria-hidden="true"]') && !isHiddenByStyle(input);
}
function isHiddenByStyle(element) {
  let current = element;
  while (current) {
    const style = getComputedStyleSafe(element, current);
    if (style) {
      const display = String(style.display || "").trim().toLowerCase();
      const visibility = String(style.visibility || "").trim().toLowerCase();
      if (display === "none" || visibility === "hidden" || visibility === "collapse") return true;
    }
    current = current.parentElement;
  }
  return false;
}
function getComputedStyleSafe(element, target) {
  let ownerWindow = null;
  try {
    ownerWindow = element.ownerDocument?.defaultView || null;
  } catch {}
  const globalWindow = typeof window !== "undefined" ? window : null;
  const candidateWindows = [ownerWindow, globalWindow];
  for (const view of candidateWindows) if (view && typeof view.getComputedStyle === "function") try {
    return view.getComputedStyle(target);
  } catch {}
  return null;
}
function readInputValue(input) {
  return input instanceof HTMLSelectElement ? String(input.selectedOptions?.[0]?.textContent || input.value || "").trim() : input instanceof HTMLInputElement && input.type === "checkbox" ? String(input.checked) : String(input.value || "");
}
function isSkillsGroup(formGroup) {
  return formGroup.classList?.contains("applicant-skills") || !!formGroup.querySelector(".skill-name");
}
function extractSkillRules(formGroup) {
  const rules = [];
  const skillItems = Array.from(formGroup.querySelectorAll("li"));
  for (const skillItem of skillItems) {
    const skillName = skillItem.querySelector(".skill-name");
    if (!skillName) continue;
    const label = getLabelText(skillName);
    if (!label) continue;
    const radioGroup = skillItem.querySelector(".thire-radio-group") || skillItem;
    const radios = Array.from(radioGroup.querySelectorAll('input[type="radio"]'));
    if (radios.length === 0) continue;
    const options = radios.map(getRadioLabelText).filter(option => option.length > 0);
    if (options.length !== 0) rules.push({
      type: FIELD_TYPE.RADIOGROUP,
      label,
      required: false,
      $input: radios[0],
      $label: skillName,
      $radioParent: skillItem,
      options
    });
  }
  return rules;
}
function getRadioLabelText(radio) {
  const dataLabel = radio.getAttribute("data-label")?.trim();
  if (dataLabel) return dataLabel;
  const label = radio.closest("label");
  if (label) {
    const labelClone = label.cloneNode(true);
    const radioInput = labelClone.querySelector('input[type="radio"]');
    if (radioInput) radioInput.remove();
    return labelClone.textContent?.trim() || "";
  }
  return radio.value || "";
}
export function getRule(formGroup, label, labelText) {
  const requiredLabel = getFirstOrderedNodeSafe('.//label[contains(@class, "required")]', formGroup);
  const isRequired = !!requiredLabel;
  const radios = getOrderedNodesSafe('.//input[@type="radio"]', formGroup);
  if (radios.length > 0) {
    const radioParent = formGroup;
    const radioOptions = radios.map(getRadioLabelText).filter(option => option.length > 0);
    if (radioOptions.length > 0) return {
      type: FIELD_TYPE.RADIOGROUP,
      label: labelText,
      required: isRequired,
      $input: radios[0],
      $label: label,
      $radioParent: radioParent,
      options: radioOptions
    };
  }
  const select = getFirstOrderedNodeSafe(".//select", formGroup);
  if (select) {
    const optionNodes = getOrderedNodesSafe(".//option", select);
    const selectOptions = optionNodes.map(optionNode => optionNode.textContent.trim());
    if (selectOptions.length > 0) return {
      type: FIELD_TYPE.SELECT,
      label: labelText,
      required: isRequired,
      $input: select,
      $label: label,
      options: selectOptions.filter(optionText => optionText !== "")
    };
  }
  const checkboxes = getOrderedNodesSafe('.//input[@type="checkbox"]', formGroup);
  if (checkboxes.length > 0) {
    const checkboxOptions = checkboxes.map(checkbox => {
      const ariaLabel = checkbox.getAttribute("aria-label");
      if (ariaLabel) return ariaLabel.trim();
      const wrapperLabel = checkbox.closest("label");
      if (wrapperLabel) {
        const labelClone = wrapperLabel.cloneNode(true);
        const nestedCheckbox = labelClone.querySelector('input[type="checkbox"]');
        if (nestedCheckbox) nestedCheckbox.remove();
        return labelClone.textContent?.trim() || "";
      }
      return checkbox.value || checkbox.textContent?.trim() || "";
    }).filter(option => option !== null && option.length > 0);
    if (checkboxOptions.length > 0) return {
      type: FIELD_TYPE.CHECKBOX,
      label: labelText,
      required: isRequired,
      $checkboxs: checkboxes,
      $input: checkboxes[0],
      $label: label,
      options: checkboxOptions
    };
  }
  const textInput = getFirstOrderedNodeSafe('.//input[contains(@type, "text")] | .//input[contains(@type, "email")] | .//input[contains(@type, "tel")] ', formGroup);
  if (textInput) return {
    type: FIELD_TYPE.TEXT,
    label: labelText,
    required: isRequired,
    $input: textInput,
    $label: label
  };
  const textarea = getFirstOrderedNodeSafe(".//textarea", formGroup);
  return textarea ? {
    type: FIELD_TYPE.TEXT,
    label: labelText,
    required: isRequired,
    $input: textarea,
    $label: label
  } : null;
}
function extractWorkHourRules(formGroup, label, labelText) {
  const workHourInputs = Array.from(formGroup.querySelectorAll("input.work-hour-text"));
  if (workHourInputs.length < 2) return [];
  const requiredLabel = getFirstOrderedNodeSafe('.//label[contains(@class, "required")]', formGroup);
  const isRequired = !!requiredLabel;
  const rules = [];
  for (const input of workHourInputs) {
    const dayLabel = input.closest("tr")?.querySelector(".display")?.textContent?.trim() || input.name?.match(/\[(\w+)\]/)?.[1] || "";
    if (dayLabel) rules.push({
      type: FIELD_TYPE.TEXT,
      label: `${labelText} - ${dayLabel}`,
      required: isRequired,
      $input: input,
      $label: label
    });
  }
  return rules;
}
function getLabelText(label) {
  const hasNestedControl = label.querySelector("select, input, textarea") !== null;
  if (!hasNestedControl) return label.textContent?.trim().replace("*", "") || "";
  {
    const text = Array.from(label.childNodes).filter(node => node.nodeType === Node.TEXT_NODE).map(node => node.textContent.trim()).join(" ");
    return text;
  }
}
function extractLocationRules(formGroup, label) {
  const rules = [];
  const addressInput = formGroup.querySelector('input[type="text"]');
  if (addressInput) rules.push({
    type: FIELD_TYPE.TEXT,
    label: "Address Line",
    required: !!addressInput.required,
    $input: addressInput,
    $label: label
  });
  const nextRow = formGroup.nextElementSibling;
  if (nextRow?.matches(".row.form-group")) {
    const inputs = Array.from(nextRow.querySelectorAll('input[type="text"]'));
    for (const input of inputs) {
      const placeholder = input.getAttribute("placeholder") || "";
      rules.push({
        type: FIELD_TYPE.TEXT,
        label: placeholder,
        required: !!input.required,
        $input: input,
        $label: label
      });
    }
  }
  return rules;
}

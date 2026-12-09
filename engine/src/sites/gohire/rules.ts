import { FIELD_TYPE } from "../../constants/core-enums";
import { delay } from "../../utils/delay";
import { FIELD_CONTAINER_SELECTOR, POLL_INTERVAL_MS, RULES_STABLE_MS, EXTRACT_TIMEOUT_MS } from "../../constants/sites/gohire";
function cleanText(text) {
  return (text || "").replace(/\*/g, "").replace(/\s+/g, " ").trim();
}
function getFieldContainer(element) {
  return element.closest(FIELD_CONTAINER_SELECTOR) || element.parentElement || element;
}
function getFieldLabel(field) {
  const fieldId = field.getAttribute("id");
  if (fieldId) {
    const labelElement = document.querySelector(`label[for="${CSS.escape(fieldId)}"]`);
    const labelText = cleanText(labelElement?.textContent);
    if (labelText) return labelText;
  }
  const container = getFieldContainer(field);
  const containerLabel = Array.from(container.querySelectorAll("label")).map(label => cleanText(label.textContent)).find(text => text && !/^attach\s+(cv|resume)/i.test(text));
  if (containerLabel) return containerLabel;
  const containerText = cleanText(container.textContent);
  return containerText || cleanText(field.getAttribute("aria-label") || field.getAttribute("placeholder") || field.getAttribute("name") || field.id);
}
function isFieldRequired(field) {
  const container = getFieldContainer(field);
  return field.hasAttribute("required") || container.textContent?.includes("*") || container.classList.contains("coverletterRequired") || false;
}
function isVisible(element) {
  const rect = element.getBoundingClientRect();
  const style = window.getComputedStyle(element);
  return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
}
function buildSelectRule(select) {
  return {
    label: getFieldLabel(select),
    required: isFieldRequired(select),
    type: FIELD_TYPE.SELECT,
    $input: select,
    options: Array.from(select.options).map(option => cleanText(option.textContent || option.value)).filter(Boolean)
  };
}
function buildTextRule(input) {
  return {
    label: getFieldLabel(input),
    required: isFieldRequired(input),
    type: FIELD_TYPE.TEXT,
    $input: input
  };
}
function getChoiceLabel(choiceInput) {
  const labelElement = choiceInput.closest("label") || (choiceInput.id ? document.querySelector(`label[for="${CSS.escape(choiceInput.id)}"]`) : null);
  return cleanText(labelElement?.textContent || choiceInput.getAttribute("aria-label") || choiceInput.value);
}
function isChoiceVisible(choiceInput) {
  if (isVisible(choiceInput)) return true;
  const labelElement = choiceInput.closest("label") || (choiceInput.id ? document.querySelector(`label[for="${CSS.escape(choiceInput.id)}"]`) : null);
  return labelElement instanceof HTMLElement && isVisible(labelElement);
}
function buildChoiceGroupRule(choiceInput, processedInputs) {
  let groupContainer = getFieldContainer(choiceInput);
  const fieldBoundary = choiceInput.closest(`${FIELD_CONTAINER_SELECTOR}, fieldset`);
  for (let ancestor = choiceInput.parentElement; ancestor && ancestor !== document.body; ancestor = ancestor.parentElement) {
    const sameTypeCount = ancestor.querySelectorAll(`input[type="${choiceInput.type}"]`).length;
    if (sameTypeCount >= 2 && sameTypeCount <= 4 || ancestor === fieldBoundary) {
      groupContainer = ancestor;
      break;
    }
  }
  const groupInputs = Array.from(groupContainer.querySelectorAll('input[type="checkbox"], input[type="radio"]')).filter(input => isChoiceVisible(input) && input.type === choiceInput.type);
  if (!groupInputs.length) return null;
  groupInputs.forEach(input => processedInputs.add(input));
  const options = groupInputs.map(getChoiceLabel);
  const questionElement = Array.from(groupContainer.querySelectorAll("legend, label, h1, h2, h3, h4, .question, .title")).find(candidate => !groupInputs.some(input => candidate.contains(input) || candidate.getAttribute("for") === input.id));
  const label = cleanText(questionElement?.textContent) || cleanText(groupContainer.textContent).split(options[0] || "\x00")[0].trim();
  return !label || options.some(option => !option) ? null : {
    label,
    required: groupInputs.some(input => input.required) || isFieldRequired(choiceInput),
    type: FIELD_TYPE.CHECKBOX,
    $label: questionElement || groupContainer,
    options,
    $checkboxs: groupInputs
  };
}
function getRulesSignature(rules) {
  return JSON.stringify(rules.map(rule => ({
    type: rule.type,
    label: rule.label,
    required: rule.required,
    options: "options" in rule ? rule.options : undefined
  })));
}
function extractCustomQuestionRules() {
  return Array.from(document.querySelectorAll(".gh-custom-question")).filter(isVisible).map(question => {
    const header = question.querySelector(".gh-custom-question-header");
    const checkboxWrappers = Array.from(question.querySelectorAll(".gh-widget-checkbox-wrapper")).filter(wrapper => isVisible(wrapper) && !!wrapper.querySelector(".gh-widget-checkbox"));
    const options = checkboxWrappers.map(wrapper => cleanText(wrapper.querySelector(".gh-widget-checkbox-text")?.textContent));
    const label = cleanText(header?.textContent);
    return !header || !label || !checkboxWrappers.length || options.some(option => !option) ? null : {
      label,
      required: !!header.querySelector(".coverletterRequired"),
      type: FIELD_TYPE.CHECKBOX,
      $label: header,
      options,
      $checkboxs: checkboxWrappers
    };
  }).filter(rule => !!rule);
}
function hasSubmitButton() {
  return Array.from(document.querySelectorAll('button, input[type="submit"]')).some(button => {
    const buttonText = cleanText(button.textContent || button.getAttribute("value") || "");
    return isVisible(button) && /^submit$/i.test(buttonText);
  });
}
function collectRules() {
  const rules: any[] = [...extractCustomQuestionRules()];
  const processedInputs = new Set();
  const fields = document.querySelectorAll("input, textarea, select");
  for (const field of fields) if (isVisible(field) || field instanceof HTMLInputElement && isChoiceVisible(field)) {
    if (field instanceof HTMLInputElement) {
      const inputType = field.type.toLowerCase();
      if (inputType === "checkbox" || inputType === "radio") {
        if (!processedInputs.has(field)) {
          const groupRule = buildChoiceGroupRule(field, processedInputs);
          if (groupRule) rules.push(groupRule);
        }
        continue;
      }
      if (inputType === "hidden" || inputType === "file" || inputType === "submit" || inputType === "button") continue;
      rules.push(buildTextRule(field));
      continue;
    }
    if (field instanceof HTMLTextAreaElement) {
      rules.push(buildTextRule(field));
      continue;
    }
    if (field instanceof HTMLSelectElement) rules.push(buildSelectRule(field));
  }
  return rules.filter(rule => !!rule.label);
}
function applyTextareaAriaLabels() {
  document.querySelectorAll("textarea").forEach(textarea => {
    if (textarea.getAttribute("aria-label")) return;
    const label = getFieldLabel(textarea);
    if (label) textarea.setAttribute("aria-label", label);
  });
}
export function installGoHireTextareaLabelObserver() {
  if (window.__tailoritGoHireTextareaLabelObserverInstalled) return;
  window.__tailoritGoHireTextareaLabelObserverInstalled = true;
  applyTextareaAriaLabels();
  const observer = new MutationObserver(() => {
    applyTextareaAriaLabels();
  });
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true
  });
  let tickCount = 0;
  const intervalId = window.setInterval(() => {
    tickCount += 1;
    applyTextareaAriaLabels();
    if (tickCount >= 10) window.clearInterval(intervalId);
  }, 500);
}
export async function extractRules() {
  let lastRules = [];
  let lastSignature = "";
  let lastChangeTime = Date.now();
  const startTime = Date.now();
  while (Date.now() - startTime < EXTRACT_TIMEOUT_MS) {
    const rules = collectRules();
    if (rules.length > 0) lastRules = rules;
    const signature = getRulesSignature(rules);
    if (signature !== lastSignature) {
      lastSignature = signature;
      lastChangeTime = Date.now();
    }
    if (rules.length > 0 && hasSubmitButton() && Date.now() - lastChangeTime >= RULES_STABLE_MS) return rules;
    await delay(POLL_INTERVAL_MS);
  }
  return lastRules;
}
export function getCoverLetterStatus() {
  const coverLetterTextarea = Array.from(document.querySelectorAll("textarea")).find(textarea => {
    if (!isVisible(textarea)) return false;
    const label = cleanText(getFieldLabel(textarea)).toLowerCase();
    return /^cover letter\b/.test(label);
  });
  return coverLetterTextarea ? isFieldRequired(coverLetterTextarea) ? "required" : "optional" : "";
}
function getFieldValue(field) {
  return field instanceof HTMLSelectElement ? cleanText(field.selectedOptions[0]?.textContent || field.value) : field instanceof HTMLInputElement && field.type === "file" ? Array.from(field.files || []).map(file => file.name) : field instanceof HTMLInputElement && (field.type === "checkbox" || field.type === "radio") ? field.checked ? getChoiceLabel(field) : "" : field.value || "";
}
export function getFormSnapshot() {
  const snapshot = {};
  for (const rule of extractCustomQuestionRules()) snapshot[rule.label] = rule.$checkboxs.map((wrapper, index) => wrapper.querySelector(".gh-widget-checkbox")?.classList.contains("gh-widget-checkbox-checked") ? rule.options[index] : null).filter(Boolean);
  const fields = document.querySelectorAll("input, textarea, select");
  for (const field of fields) {
    if (field instanceof HTMLInputElement) {
      const inputType = field.type.toLowerCase();
      if (inputType === "hidden" || inputType === "submit" || inputType === "button" || inputType !== "file" && !isVisible(field) && !((inputType === "checkbox" || inputType === "radio") && isChoiceVisible(field))) continue;
    } else if (!isVisible(field)) continue;
    const label = getFieldLabel(field);
    if (label) {
      if (field instanceof HTMLInputElement && (field.type === "checkbox" || field.type === "radio")) {
        const groupRule = buildChoiceGroupRule(field, new Set());
        if (groupRule) {
          snapshot[groupRule.label] = groupRule.$checkboxs.filter(input => input.checked).map(getChoiceLabel);
          continue;
        }
      }
      snapshot[label] = getFieldValue(field);
    }
  }
  return snapshot;
}

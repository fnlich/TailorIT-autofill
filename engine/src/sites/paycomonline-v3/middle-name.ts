import { fillCheckbox } from "../../fill/crawler/utils/checkbox";
import { isMatched } from "../../fill/methods/answer";
import { FIELD_TYPE } from "../../constants/core-enums";
import { delay } from "../../utils/delay";
import { isRenderedPaycomElement } from "./contact-dialog";
function queryAllIncludingRoot(root, selector) {
  const rootElement = root;
  return [...(rootElement.matches?.(selector) ? [rootElement] : []), ...Array.from(root.querySelectorAll(selector))];
}
function isMiddleNameAnswerEmpty(label, regularAnswers) {
  let answerValue;
  if (regularAnswers == null) return true;
  if (typeof regularAnswers !== "object" || Array.isArray(regularAnswers)) return false;
  const answerMap = regularAnswers;
  if (Object.prototype.hasOwnProperty.call(answerMap, label)) answerValue = answerMap[label];else {
    const matchedKeys = Object.keys(answerMap).filter(key => isMatched(label, key));
    if (matchedKeys.length > 1) return false;
    answerValue = matchedKeys.length ? answerMap[matchedKeys[0]] : undefined;
  }
  return answerValue == null || typeof answerValue === "string" && answerValue.trim() === "" || Array.isArray(answerValue) && answerValue.every(item => typeof item === "string" && item.trim() === "");
}
function isElementInactive(element, allowDisabled = false) {
  if (!element.isConnected || element.closest("fieldset[disabled]") || element.readOnly || !allowDisabled && element.matches(":disabled")) return true;
  for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) if (ancestor.hasAttribute("inert") || ancestor.getAttribute("aria-disabled") === "true" || ancestor.getAttribute("aria-readonly") === "true") return true;
  return false;
}
export async function fillPaycomMissingMiddleName(rules, regularAnswers, root = document) {
  const personalSections = queryAllIncludingRoot(root, "#personal-information-section");
  const middleNameInputs = queryAllIncludingRoot(root, "input#personal-information-legal-middle-name-field");
  const noMiddleNameCheckboxes = queryAllIncludingRoot(root, 'input#i-do-not-have-a-middle-name[type="checkbox"]');
  const noMiddleNameLabels = queryAllIncludingRoot(root, 'label[for="i-do-not-have-a-middle-name"]');
  if (personalSections.length !== 1 || middleNameInputs.length !== 1 || noMiddleNameCheckboxes.length !== 1 || noMiddleNameLabels.length !== 1) return null;
  const [personalSection] = personalSections;
  const [middleNameInput] = middleNameInputs;
  const [noMiddleNameCheckbox] = noMiddleNameCheckboxes;
  const [noMiddleNameLabel] = noMiddleNameLabels;
  if (middleNameInput.type !== "text" || middleNameInput.form !== noMiddleNameCheckbox.form || middleNameInput.closest("#personal-information-section") !== personalSection || noMiddleNameCheckbox.closest("#personal-information-section") !== personalSection || !personalSection.contains(noMiddleNameLabel) || noMiddleNameLabel.control !== noMiddleNameCheckbox || isElementInactive(noMiddleNameCheckbox) || isElementInactive(noMiddleNameLabel) || !isRenderedPaycomElement(noMiddleNameLabel) || isElementInactive(middleNameInput, noMiddleNameCheckbox.checked) || !noMiddleNameCheckbox.checked && !isRenderedPaycomElement(middleNameInput) || middleNameInput.value.trim()) return null;
  const middleNameRules = rules.filter(rule => rule.type === FIELD_TYPE.TEXT && rule.$input === middleNameInput);
  const noMiddleNameRules = rules.filter(rule => {
    if (rule.type !== FIELD_TYPE.CHECKBOX) return false;
    const checkboxes = rule.$checkboxs;
    return Array.isArray(checkboxes) && checkboxes.length === 1 && checkboxes[0] === noMiddleNameCheckbox;
  });
  if (middleNameRules.length !== 1 || noMiddleNameRules.length !== 1 || !middleNameRules[0].label.trim() || !noMiddleNameRules[0].label.trim() || !isMiddleNameAnswerEmpty(middleNameRules[0].label, regularAnswers)) return null;
  const middleNameInputName = middleNameInput.name;
  const checkboxName = noMiddleNameCheckbox.name;
  const parentForm = middleNameInput.form;
  const isStructureIntact = () => queryAllIncludingRoot(root, "#personal-information-section").length === 1 && queryAllIncludingRoot(root, "#personal-information-legal-middle-name-field").length === 1 && queryAllIncludingRoot(root, "#i-do-not-have-a-middle-name").length === 1 && queryAllIncludingRoot(root, 'label[for="i-do-not-have-a-middle-name"]').length === 1 && middleNameInput.id === "personal-information-legal-middle-name-field" && middleNameInput.type === "text" && noMiddleNameCheckbox.id === "i-do-not-have-a-middle-name" && noMiddleNameCheckbox.type === "checkbox" && middleNameInput.name === middleNameInputName && noMiddleNameCheckbox.name === checkboxName && middleNameInput.form === parentForm && noMiddleNameCheckbox.form === parentForm && middleNameInput.closest("#personal-information-section") === personalSection && noMiddleNameCheckbox.closest("#personal-information-section") === personalSection && personalSection.contains(noMiddleNameLabel) && noMiddleNameLabel.control === noMiddleNameCheckbox;
  if (!noMiddleNameCheckbox.checked) await fillCheckbox(noMiddleNameCheckbox);
  for (let attempt = 0; attempt <= 10 && !(!isStructureIntact() || isElementInactive(noMiddleNameCheckbox) || isElementInactive(noMiddleNameLabel) || isElementInactive(middleNameInput, noMiddleNameCheckbox.checked) || middleNameInput.value.trim()); attempt++) {
    if (noMiddleNameCheckbox.checked && (middleNameInput.disabled || !middleNameInput.required) && middleNameInput.checkValidity() && middleNameInput.getAttribute("aria-invalid") !== "true") return {
      middleNameRule: middleNameRules[0],
      noMiddleNameRule: noMiddleNameRules[0]
    };
    if (attempt < 10) await delay(50);
  }
  return null;
}

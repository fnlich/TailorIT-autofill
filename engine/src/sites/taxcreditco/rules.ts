import { visible } from "../native-questionnaire/rules";
import { FIELD_TYPE } from "../../constants/core-enums";
import { isTaxCreditCoUrl } from "./route";
import { MANUAL_ONLY_PATTERN } from "../../constants/sites/taxcreditco";
const getElementText = element => {
  const clone = element.cloneNode(true);
  clone.querySelectorAll("br").forEach(lineBreak => lineBreak.replaceWith(" "));
  return (clone.textContent || "").replace(/\s+/g, " ").trim();
};
export function extractRules(root = document) {
  if (!isTaxCreditCoUrl(root.URL)) return [];
  const rules = [];
  for (const questionContainer of Array.from(root.querySelectorAll("form [data-question-id-text]"))) {
    if (!visible(questionContainer)) continue;
    const textInputs = Array.from(questionContainer.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input[type="text"], input[type="email"], input[type="tel"], textarea')).filter(input => input.closest("[data-question-id-text]") === questionContainer && !input.disabled && visible(input));
    for (const textInput of textInputs) {
      const ownLabel = textInput.labels?.[0];
      const fallbackLabel = questionContainer.querySelector("label:not([for]),legend");
      const labelElement = ownLabel || (textInputs.length === 1 ? fallbackLabel : null);
      if (!labelElement) continue;
      const labelClone = labelElement.cloneNode(true) as HTMLElement;
      labelClone.querySelectorAll("div,p,section,aside,table,fieldset,input,select,textarea").forEach(nestedElement => nestedElement.remove());
      const labelText = getElementText(labelClone) || getElementText(labelElement);
      if (labelText) rules.push({
        label: labelText,
        required: true,
        type: FIELD_TYPE.TEXT,
        $input: textInput,
        $label: labelElement,
        manualOnly: textInput.readOnly || MANUAL_ONLY_PATTERN.test(labelText),
        description: "Use explicitly provided applicant information only. Preserve existing values. Leave unknown answers empty."
      });
    }
    const groupLabels = Array.from(questionContainer.querySelectorAll("label:not([for]),legend")).filter(labelNode => labelNode.closest("[data-question-id-text]") === questionContainer && !labelNode.querySelector("input"));
    const groupLabelText = groupLabels.map(getElementText).filter(Boolean).join(" ");
    if (!groupLabelText) continue;
    const radios = Array.from(questionContainer.querySelectorAll<HTMLInputElement>('input[type="radio"]')).filter(radio => radio.closest("[data-question-id-text]") === questionContainer && !radio.disabled && visible(radio));
    if (!radios.length || new Set(radios.map(radio => radio.name)).size !== 1) continue;
    const radioOptions = radios.map(radio => radio.labels?.[0] ? getElementText(radio.labels[0]) : "");
    if (!(radioOptions.some(optionText => !optionText) || new Set(radioOptions).size !== radioOptions.length)) rules.push({
      label: groupLabelText,
      required: true,
      type: FIELD_TYPE.RADIOGROUP,
      $input: radios[0],
      $label: groupLabels[0],
      $radioParent: questionContainer,
      $checkboxs: radios,
      options: radioOptions,
      manualOnly: MANUAL_ONLY_PATTERN.test(groupLabelText),
      description: "Use only explicitly provided applicant information. Preserve the full scope and time period of every question, including household members and spouses. Do not infer benefits, disability, military history, ethnicity or unemployment from unrelated facts. Leave unknown answers empty."
    });
  }
  return rules;
}
export function getContinueButton(root = document) {
  if (!isTaxCreditCoUrl(root.URL)) return null;
  const nextButtons = Array.from(root.querySelectorAll<HTMLInputElement>('form input[type="submit"]')).filter(button => !button.disabled && visible(button) && /^next$/i.test(button.value.trim()));
  return nextButtons.length !== 1 || /under penalties|electronic signature|i certify/i.test(nextButtons[0].form?.textContent || "") ? null : nextButtons[0];
}
export function getNavigationButton(root = document) {
  if (!isTaxCreditCoUrl(root.URL)) return null;
  const submitButtons = Array.from(root.querySelectorAll<HTMLInputElement>('form input[type="submit"]')).filter(button => visible(button) && !button.disabled && !button.matches(":disabled") && button.getAttribute("aria-disabled") !== "true" && /^submit(?: form| application)?$/i.test(button.value.trim()));
  if (submitButtons.length === 1) return {
    element: submitButtons[0],
    type: "submit"
  };
  if (submitButtons.length > 1) return null;
  const continueButton = getContinueButton(root);
  return continueButton ? {
    element: continueButton,
    type: "continue"
  } : null;
}

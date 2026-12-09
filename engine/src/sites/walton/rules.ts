import { visible } from "../native-questionnaire/rules";
import { FIELD_TYPE } from "../../constants/core-enums";
import { isWaltonQuestionnaire } from "./route";
import { PRESCREENING_FIELD_LABELS } from "../../constants/sites/walton";
export function extractRules(targetDocument = document) {
  if (!isWaltonQuestionnaire(targetDocument.URL)) return [];
  const prescreeningForm = targetDocument.querySelector("form#prescreening_form");
  return prescreeningForm ? Object.entries(PRESCREENING_FIELD_LABELS).flatMap(([fieldId, label]) => {
    const field = prescreeningForm.querySelector<any>(`#${fieldId}`);
    if (!field || !visible(field) || field.disabled || field.matches(":disabled")) return [];
    const fieldContainer = field.closest("p");
    return [{
      label,
      type: field.tagName === "SELECT" ? FIELD_TYPE.SELECT : FIELD_TYPE.TEXT,
      required: field.required || !!fieldContainer?.querySelector(".required"),
      $input: field,
      $label: fieldContainer?.querySelector("strong") || fieldContainer,
      manualOnly: fieldId === "appssn" || field.readOnly,
      description: fieldId === "appdob" ? "Applicant date of birth. Use only an explicitly provided complete birth date (YYYY-MM-DD or MM/DD/YYYY). Never use today's date or infer it from age, education or employment. Leave empty if unknown." : "Use only explicitly provided applicant information. Leave unknown answers empty.",
      ...(field.tagName === "SELECT" ? {
        options: Array.from(field.options).filter(option => option.value && !option.disabled).map(option => option.text)
      } : {})
    }];
  }) : extractQuestionnaireRules(targetDocument);
}
export function getContinueButton(targetDocument = document) {
  if (!isWaltonQuestionnaire(targetDocument.URL)) return null;
  const continueButton = targetDocument.querySelector<HTMLInputElement>('form#prescreening_form input#demographics_submit[type="button"]');
  return continueButton && visible(continueButton) && !continueButton.disabled && !continueButton.matches(":disabled") && continueButton.value.trim() === "Continue To Questionnaire" ? continueButton : null;
}
function extractQuestionnaireRules(targetDocument) {
  const questionnaireForm = targetDocument.querySelector("form#questionnaire");
  if (!questionnaireForm) return [];
  const radiosByName = new Map();
  for (const radio of Array.from(questionnaireForm.querySelectorAll('input[type="radio"][name^="question_"]'))) if (visible(radio) && !radio.disabled) radiosByName.set(radio.name, [...(radiosByName.get(radio.name) || []), radio]);
  return Array.from(radiosByName, ([questionName, radios]) => {
    let ancestor = radios[0].parentElement;
    let questionLabel = null;
    while (ancestor && ancestor !== questionnaireForm && !(questionLabel = ancestor.querySelector("label:not([for])"))) ancestor = ancestor.parentElement;
    return questionLabel ? {
      label: questionLabel.textContent?.replace(/\s+/g, " ").replace(/\s*\*\s*$/, "").trim() || questionName,
      type: FIELD_TYPE.RADIOGROUP,
      required: !!questionLabel.querySelector(".required"),
      $input: radios[0],
      $label: questionLabel,
      $checkboxs: radios,
      options: radios.map(radioOption => radioOption.labels?.[0]?.textContent?.trim() || ""),
      manualOnly: questionName === "question_jurat",
      description: "Use only explicitly provided answers. Leave unknown answers empty."
    } : null;
  }).filter(rule => !!rule);
}
export function getNavigationButton(targetDocument = document) {
  const continueButton = getContinueButton(targetDocument);
  if (continueButton) return {
    element: continueButton,
    type: "continue"
  };
  if (!isWaltonQuestionnaire(targetDocument.URL)) return null;
  const submitButton = targetDocument.querySelector<HTMLInputElement>('form#questionnaire input#questionnaire_submit[type="button"]');
  return submitButton && visible(submitButton) && !submitButton.disabled && submitButton.value.trim() === "Finish Questionnaire" ? {
    element: submitButton,
    type: "submit"
  } : null;
}

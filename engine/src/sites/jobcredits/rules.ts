import { FIELD_TYPE } from "../../constants/core-enums";
import { isJobCreditsQuestionnaire } from "./route";
import { visible } from "../native-questionnaire/rules";
import { LABEL_OVERRIDES, MANUAL_ONLY_PATTERN } from "../../constants/sites/jobcredits";
export { visible, hasValue } from "../native-questionnaire/rules";
export function extractRules(root = document) {
  if (!isJobCreditsQuestionnaire(root.URL)) return [];
  const form = root.querySelector("form#form1");
  if (!form) return [];
  const rules = [];
  const seenGroupNames = new Set();
  for (const input of Array.from(form.querySelectorAll<any>("input, select, textarea"))) {
    if (!visible(input) || input.disabled || input.readOnly || ["hidden", "submit", "button", "image", "reset", "file", "password"].includes(input.type)) continue;
    const isChoiceInput = input.type === "radio" || input.type === "checkbox";
    const groupContainer = isChoiceInput && input.name ? root.getElementById(input.name) || root.getElementById(input.name.replace(/\$/g, "_")) : null;
    if (isChoiceInput && (!groupContainer || seenGroupNames.has(input.name))) continue;
    const fieldId = groupContainer?.id || input.id;
    const labelElement = Array.from(form.querySelectorAll<HTMLLabelElement>("label[for]")).find(candidateLabel => candidateLabel.htmlFor === fieldId);
    const label = LABEL_OVERRIDES[fieldId] || labelElement?.textContent?.trim() || input.getAttribute("aria-label")?.replace(/^(?:Enter|Reenter)\s+/i, "") || input.title?.replace(/^Enter\s+/i, "");
    if (!label) continue;
    const isRequired = input.required || !!root.getElementById(fieldId + "RequiredFieldValidator") || isChoiceInput && !!root.getElementById(fieldId.replace(/_Control_RadioButtonList_Answer$/, "RadioRequiredFieldValidator")) || ["SSN", "SSNConfirm", "UnderFortyRadioButtonList"].includes(fieldId);
    const baseRule = {
      label,
      required: isRequired,
      $input: input,
      $label: labelElement,
      manualOnly: MANUAL_ONLY_PATTERN.test(label + " " + fieldId),
      description: "Use only explicitly provided applicant information. Never infer age, benefit eligibility, disability, or military history from education, employment, name, or other unrelated facts. Leave unknown answers empty."
    };
    if (isChoiceInput && groupContainer) {
      seenGroupNames.add(input.name);
      const choiceInputs = Array.from(groupContainer.querySelectorAll<HTMLInputElement>(`input[type="${input.type}"]`)).filter(visible);
      const options = choiceInputs.map(choiceInput => choiceInput.labels?.[0]?.textContent?.trim() || "");
      if (!options.length || options.some(optionLabel => !optionLabel)) continue;
      rules.push({
        ...baseRule,
        type: input.type === "radio" ? FIELD_TYPE.RADIOGROUP : FIELD_TYPE.CHECKBOX,
        $radioParent: groupContainer,
        $checkboxs: choiceInputs,
        options
      });
    } else if (input.tagName === "SELECT") rules.push({
      ...baseRule,
      type: FIELD_TYPE.SELECT,
      options: Array.from(input.options).map(option => option.textContent?.trim() || "").filter(Boolean)
    });else rules.push({
      ...baseRule,
      type: FIELD_TYPE.TEXT
    });
  }
  return rules.sort((ruleA, ruleB) => Number(ruleA.type === FIELD_TYPE.RADIOGROUP) - Number(ruleB.type === FIELD_TYPE.RADIOGROUP));
}
export function getContinueButton(root = document) {
  if (!isJobCreditsQuestionnaire(root.URL)) return null;
  const continueButton = root.querySelector<HTMLInputElement>('form#form1 input#SubmitButton[type="submit"]');
  return !continueButton || continueButton.disabled || !visible(continueButton) || !/^next$/i.test(continueButton.value.trim()) || /under penalties of perjury|electronic signature|i certify/i.test(root.querySelector("form#form1")?.textContent || "") ? null : continueButton;
}

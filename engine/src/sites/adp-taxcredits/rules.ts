import { getSdfRadioButtonText } from "../adp-myjobs/radio-options";
import { FIELD_TYPE } from "../../constants/core-enums";
import { normalizeDate } from "./date";
import { isAdpTaxCreditsUrl } from "./route";
export function visible(element) {
  return element.isConnected && !!element.getClientRects().length && getComputedStyle(element).visibility !== "hidden" && !element.closest("[hidden], [inert]") && !Array.from(element.ownerDocument.querySelectorAll('[role="dialog"], [aria-modal="true"], dialog[open], mat-dialog-container, sdf-dialog, sdf-modal, sdf-focus-pane[data-sdf-modal]')).some(dialog => !dialog.contains(element) && !!dialog.getClientRects().length && getComputedStyle(dialog).display !== "none" && getComputedStyle(dialog).visibility !== "hidden") && !hasAriaHiddenAncestor(element);
}
function hasAriaHiddenAncestor(element) {
  for (let ancestor = element; ancestor; ancestor = ancestor.parentElement) if (ancestor.getAttribute("aria-hidden") === "true" && ancestor.tagName !== "SDF-WIZARD-LAYOUT") return true;
  return false;
}
export function enabled(element) {
  return visible(element) && !element.hasAttribute("disabled") && element.getAttribute("aria-disabled") !== "true" && !element.disabled;
}
function querySelectorDeep(root, selector) {
  const match = root.querySelector(selector);
  if (match) return match;
  for (const node of root.querySelectorAll("*")) if (node.shadowRoot) {
    const shadowMatch = querySelectorDeep(node.shadowRoot, selector);
    if (shadowMatch) return shadowMatch;
  }
  return null;
}
function getQuestionLabel(questionElement) {
  const labelElement = questionElement.shadowRoot && querySelectorDeep(questionElement.shadowRoot, 'label, [part="label"]') || questionElement.querySelector(".sdf-form-control-wrapper--label, label");
  const labelClone = labelElement?.cloneNode(true);
  labelClone?.querySelectorAll(".sdf-form-control-wrapper--required-hint, .sdf-form-control-wrapper--sr-only, .sr-only").forEach(hint => hint.remove());
  return (labelClone?.textContent || questionElement.getAttribute("aria-label") || "").replace(/\s+/g, " ").replace(/\s*\*\s*$/, "").trim();
}
export function extractRules(doc = document) {
  if (!isAdpTaxCreditsUrl(doc.URL)) return [];
  const rules = extractScreeningRules(doc);
  for (const questionElement of doc.querySelectorAll("form [data-questionid]")) {
    if (!enabled(questionElement)) continue;
    const questionId = questionElement.getAttribute("data-questionid");
    const label = getQuestionLabel(questionElement);
    if (!label) continue;
    const baseRule = {
      label,
      questionId,
      $fieldRow: questionElement,
      required: questionElement.hasAttribute("required") || questionElement.getAttribute("aria-required") === "true",
      manualOnly: /social security|\bssn\b|signature|\bi\s+certify\b|consent|authorize|attest/i.test(label + " " + questionId),
      description: "Use only explicitly supplied applicant information. Never infer age, disability, benefit eligibility, or military history from name, education, employment, or unrelated facts. Leave unknown and non-applicable optional answers empty."
    };
    if (questionElement.tagName === "SDF-RADIO-GROUP") {
      const radios = Array.from(questionElement.querySelectorAll("sdf-radio-button")).filter(enabled);
      const options = radios.map(getSdfRadioButtonText);
      if (!options.length || options.some(option => !option) || new Set(options).size !== options.length) continue;
      rules.push({
        ...baseRule,
        type: FIELD_TYPE.RADIOGROUP,
        $input: questionElement,
        $radioParent: questionElement,
        $radios: radios,
        options
      });
    } else if (["SDF-INPUT", "SDF-TEXTAREA", "SDF-DATE-PICKER"].includes(questionElement.tagName)) {
      const input = questionElement.shadowRoot && querySelectorDeep(questionElement.shadowRoot, "input,textarea");
      if (!input || input.disabled || input.readOnly && !/^(SSN|ConfirmSSN)$/.test(questionId) || ["hidden", "file"].includes(input.type) || input.type === "password" && !/^(SSN|ConfirmSSN)$/.test(questionId)) continue;
      rules.push({
        ...baseRule,
        required: baseRule.required || input.required,
        type: questionElement.tagName === "SDF-DATE-PICKER" ? FIELD_TYPE.DATE : FIELD_TYPE.TEXT,
        description: baseRule.description + (questionElement.tagName === "SDF-DATE-PICKER" ? " Use the explicitly supplied full date in mm/dd/yyyy format. Never infer a date of birth from age." : ""),
        $input: input
      });
    }
  }
  return rules;
}
export function isObfuscatedSsn(rule) {
  const input = rule.$input;
  return /^(SSN|ConfirmSSN)$/.test(rule.questionId) && rule.$fieldRow.hasAttribute("obfuscation") && rule.$fieldRow.classList.contains("ng-valid") && !rule.$fieldRow.classList.contains("ng-invalid") && input?.isConnected && input.type === "password" && input.readOnly && !!input.value;
}
export function hasValue(rule) {
  if (!enabled(rule.$fieldRow)) return false;
  if (rule.type === FIELD_TYPE.RADIOGROUP) return rule.$radios?.filter(radio => enabled(radio) && isChoiceSelected(radio)).length === 1 && !rule.$fieldRow.classList.contains("ng-invalid");
  const input = rule.$input;
  if (!input?.isConnected || !input.value.trim() || !input.validity.valid || rule.$fieldRow.classList.contains("ng-invalid") || input.getAttribute("aria-invalid") === "true") return false;
  if (rule.type === FIELD_TYPE.DATE) return normalizeDate(input.value) !== null;
  if (/^(SSN|ConfirmSSN)$/.test(rule.questionId)) {
    if (isObfuscatedSsn(rule)) return true;
    const ssnDigits = input.value.replace(/[\s-]/g, "");
    if (!/^\d{9}$/.test(ssnDigits)) return false;
    const otherSsnRule = extractRules(input.ownerDocument).find(candidateRule => /^(SSN|ConfirmSSN)$/.test(candidateRule.questionId) && candidateRule.questionId !== rule.questionId);
    if (rule.questionId === "ConfirmSSN" && (!otherSsnRule || !otherSsnRule.$input.value)) return false;
    if (otherSsnRule && !isObfuscatedSsn(otherSsnRule)) {
      const otherSsnDigits = otherSsnRule.$input.value.replace(/[\s-]/g, "");
      if (otherSsnDigits && otherSsnDigits !== ssnDigits) return false;
    }
  }
  return true;
}
export function getContinueButton(doc = document) {
  if (!isAdpTaxCreditsUrl(doc.URL)) return null;
  if (/\/screening\/?$/.test(new URL(doc.URL).pathname)) {
    const dialog = doc.querySelector("mat-dialog-container");
    if (dialog && dialog.getClientRects().length) {
      const dialogContinueButton = dialog.querySelector('button[data-component="Continue-component"]');
      return dialogContinueButton && enabled(dialogContinueButton) ? dialogContinueButton : null;
    }
    const makeSelectionsButton = doc.querySelector('button[data-component="selectgroup-component"]');
    return makeSelectionsButton && enabled(makeSelectionsButton) && /^make selections$/i.test(makeSelectionsButton.textContent?.trim() || "") ? makeSelectionsButton : null;
  }
  const nextButton = doc.querySelector("sdf-button#next-button");
  if (!nextButton || !enabled(nextButton) || !/^next$/i.test((nextButton.getAttribute("aria-label") || nextButton.textContent || "").trim())) return null;
  const form = doc.querySelector("form");
  return !form || /under penalties of perjury|electronic signature|i certify|i authorize|i attest/i.test(form.textContent || "") || extractRules(doc).some(rule => rule.manualOnly && !/ssn|social security/i.test(rule.label + " " + rule.questionId)) ? null : nextButton;
}
export function isChoiceSelected(choice) {
  return choice.getAttribute("aria-checked") === "true" || choice.matches("button.screen-button--action") && choice.classList.contains("isSelected");
}
function extractScreeningRules(doc) {
  if (!/\/screening\/?$/.test(new URL(doc.URL).pathname)) return [];
  const rules = [];
  for (const input of doc.querySelectorAll("input.mat-input-element")) {
    if (!enabled(input) || input.readOnly || /hidden|password|file/.test(input.type)) continue;
    const inputSection = input.closest('section[class*="screen-input__"]');
    const labelElement = inputSection?.querySelector(":scope > label");
    const isDate = !!input.closest("mat-form-field")?.querySelector("mat-datepicker");
    const label = (labelElement?.textContent || input.getAttribute("aria-label") || input.getAttribute("placeholder") || "").trim();
    if (label) rules.push({
      type: isDate ? FIELD_TYPE.DATE : FIELD_TYPE.TEXT,
      label,
      questionId: labelElement?.htmlFor || input.id,
      $input: input,
      $fieldRow: input,
      required: input.required || input.getAttribute("aria-required") === "true" || !!labelElement?.matches(".required, .screen-input__label--required"),
      description: isDate ? "Use the explicitly supplied full date in MM/DD/YYYY format. Never infer a date of birth from age." : undefined,
      screening: true,
      manualOnly: /\bssn\b|social security|signature|\bi\s+certify\b/i.test(label + input.id)
    });
  }
  for (const questionParent of doc.querySelectorAll("[screenmain], .screen-section__question-parent")) {
    const choiceButtons = Array.from(questionParent.querySelectorAll("button.screen-button--action")).filter(enabled);
    if (choiceButtons.length < 2 || !enabled(questionParent)) continue;
    const label = questionParent.querySelector("label, .screen-input__label--required")?.textContent?.trim();
    if (label) rules.push({
      type: FIELD_TYPE.RADIOGROUP,
      label,
      questionId: choiceButtons[0].getAttribute("data-component") || label,
      $input: questionParent,
      $fieldRow: questionParent,
      $radioParent: questionParent,
      $radios: choiceButtons,
      options: choiceButtons.map(getSdfRadioButtonText),
      required: !!questionParent.querySelector(".required, .screen-input__label--required"),
      screening: true,
      description: "Use only explicitly supplied applicant information. Never infer age, disability, benefit eligibility, or military history from unrelated facts. Leave unknown answers empty.",
      manualOnly: /signature|\bi\s+certify\b|consent|authorize|attest/i.test(label)
    });
  }
  return rules;
}
export function getNavigationButton(doc = document) {
  const continueButton = getContinueButton(doc);
  if (continueButton) return {
    element: continueButton,
    type: "continue"
  };
  if (!isAdpTaxCreditsUrl(doc.URL) || !/\/screening\/?$/.test(new URL(doc.URL).pathname)) return null;
  const submitButton = doc.querySelector('button[data-component="submit-component"]');
  return submitButton && enabled(submitButton) ? {
    element: submitButton,
    type: "submit"
  } : null;
}

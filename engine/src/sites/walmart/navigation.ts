import { getVisibleWalmartCompositeDialog, isInWalmartCompositeDialog } from "./composite";
import { ADVANCE_BUTTON_SELECTOR } from "../../constants/sites/walmart";
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase();
}
function getButtonText(button) {
  const inputElement = button;
  return normalizeText(inputElement.innerText || button.textContent || inputElement.value || button.getAttribute("aria-label") || button.getAttribute("title"));
}
function isVisible(element) {
  const hasCheckVisibility = typeof element.checkVisibility === "function";
  if (hasCheckVisibility) return element.checkVisibility() ?? false;
  if (element.hidden || element.getAttribute("aria-hidden") === "true") return false;
  if (typeof window !== "undefined" && window.getComputedStyle) {
    const style = window.getComputedStyle(element);
    if (style.display === "none" || style.visibility === "hidden") return false;
  }
  const rect = element.getBoundingClientRect?.();
  return !rect || rect.width !== 0 || rect.height !== 0;
}
function isDisabled(element) {
  const isNativeDisabled = typeof HTMLButtonElement !== "undefined" && element instanceof HTMLButtonElement && element.disabled || typeof HTMLInputElement !== "undefined" && element instanceof HTMLInputElement && element.disabled;
  return isNativeDisabled || element.getAttribute("aria-disabled") === "true";
}
function isInsideTailoritPlugin(element) {
  return !!element.closest?.("#tailorit-helper-id, #tailorit-helper-plugin, [id='tailorit-helper-id'], [id='tailorit-helper-plugin']");
}
function isExcludedButtonText(text) {
  return text === "back" || text === "search" || text.includes("search by") || text.includes("feedback") || text.includes("get unlimited") || text.includes("add this job") || text.includes("cancel") || text === "save" || text.includes("save for later");
}
export function getWalmartAdvanceButtonType(button, options: Record<string, any> = {}) {
  const buttonText = getButtonText(button);
  const ariaLabel = normalizeText(button.getAttribute("aria-label"));
  const combinedText = `${buttonText} ${ariaLabel}`.trim();
  return !combinedText || isExcludedButtonText(combinedText) ? null : combinedText === "continue" || combinedText === "next" || combinedText === "agree" || /\bcontinue\b/.test(combinedText) || /\bnext\b/.test(combinedText) || /\bagree\b/.test(combinedText) || combinedText.includes("continue") || combinedText.includes("next page") || combinedText.includes("next step") ? options.isSubmitStep ? "submit" : "continue" : combinedText === "submit" || combinedText === "apply" || /\bsubmit\b/.test(combinedText) || /\bapply\b/.test(combinedText) || combinedText.includes("submit") || combinedText.includes("apply") ? "submit" : null;
}
function getVisibleTexts(root, selector) {
  return Array.from(root.querySelectorAll(selector)).filter(isVisible).map(element => normalizeText(element.textContent)).filter(Boolean);
}
export function shouldTreatWalmartPageAsSubmitStep(root = document) {
  const headingText = [...getVisibleTexts(root, "h1, h2, h3"), ...getVisibleTexts(root, '[aria-current="step"], [role="progressbar"], [class*="progress" i], [data-testid*="progress" i], [class*="stepper" i], [data-testid*="stepper" i]')].join(" ").toLowerCase();
  return /\breview\b|\bsubmit\b/.test(headingText);
}
export function hasVisibleWalmartCompositeDialog() {
  return !!getVisibleWalmartCompositeDialog();
}
export function isWalmartAdvanceButtonCandidate(button) {
  return !isInsideTailoritPlugin(button) && !isInWalmartCompositeDialog(button) && !isDisabled(button) && !!getWalmartAdvanceButtonType(button);
}
export function getCurrentAdvanceButton() {
  const isSubmitStep = shouldTreatWalmartPageAsSubmitStep();
  const candidateButtons = Array.from(document.querySelectorAll(ADVANCE_BUTTON_SELECTOR)).filter(button => isVisible(button) && isWalmartAdvanceButtonCandidate(button));
  const typedButtons = candidateButtons.map(button => ({
    element: button,
    type: getWalmartAdvanceButtonType(button, {
      isSubmitStep
    })
  })).filter(candidate => !!candidate.type);
  const continueButton = isSubmitStep ? null : typedButtons.find(candidate => candidate.type === "continue");
  return continueButton ?? typedButtons[0] ?? null;
}
export function clickAdvanceButton(button) {
  if (!button?.isConnected) return;
  button.scrollIntoView?.({
    block: "center",
    inline: "nearest"
  });
  button.focus?.();
  const rect = button.getBoundingClientRect();
  const eventInit = {
    bubbles: true,
    cancelable: true,
    composed: true,
    view: window,
    clientX: rect.left + rect.width / 2,
    clientY: rect.top + rect.height / 2
  };
  button.dispatchEvent(new MouseEvent("pointerdown", eventInit));
  button.dispatchEvent(new MouseEvent("mousedown", eventInit));
  button.dispatchEvent(new MouseEvent("pointerup", eventInit));
  button.dispatchEvent(new MouseEvent("mouseup", eventInit));
  button.click();
}

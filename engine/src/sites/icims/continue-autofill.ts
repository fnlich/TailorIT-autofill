import { isIcimsNonForwardControl, hasIcimsForwardControlIntent } from "./navigation-controls";
import { isIcimsSameContinuationStep } from "./job-detail-continuation";
import { getIcimsNavigationAction } from "./final-submission";
import { isIcimsNativeApplicationPage } from "../../core/icims-native-page";
export function isIcimsPacketContinuationParent(doc) {
  const formFrames = Array.from(doc.querySelectorAll("iframe#icims_formFrame"));
  return formFrames.length === 1 && formFrames[0].isConnected && !!formFrames[0].contentWindow && isIcimsNativeApplicationPage(doc.URL, doc);
}
export function isIcimsAutofillContinue(controlLabel, stepText) {
  return /^(continue|save (?:and|&) continue|next)$/.test(controlLabel.trim().replace(/\s+/g, " ").toLowerCase()) && !/review|submit|complete|confirmation|finish/i.test(stepText);
}
export function getIcimsContinuationSignature(doc) {
  const stepText = doc.querySelector(".iCIMS_PageStepText")?.textContent?.trim() || "";
  if (/review|submit|complete|confirmation|finish/i.test(stepText)) return null;
  const forms = Array.from(doc.querySelectorAll("form"));
  const primaryForm = forms.find(form => form.id === "enterEmailForm" || form.id === "iCIMS_MainForm" || form.id === "profileForm");
  return JSON.stringify([stepText, (primaryForm ? [primaryForm] : forms).map(form => [form.id, Array.from(form.querySelectorAll("input:not([type=hidden]),select,textarea")).map(control => [control.tagName, control.getAttribute("id"), control.getAttribute("name"), control.getAttribute("type")])])]);
}
export function hasIcimsForwardStep(doc) {
  const stepText = doc.querySelector(".iCIMS_PageStepText")?.textContent || "";
  if (/review|submit|complete|confirmation|finish/i.test(stepText)) return false;
  const stepCounterMatch = stepText.match(/\(\s*(\d+)\s*\/\s*(\d+)\s*\)/);
  if (stepCounterMatch && Number(stepCounterMatch[1]) < Number(stepCounterMatch[2])) return true;
  const stepItems = Array.from(doc.querySelectorAll('li[id^="Step_"]'));
  const currentStepIndex = stepItems.findIndex(stepItem => stepItem.classList.contains("iCIMS_Steps_Current") || /current step/i.test(stepItem.getAttribute("title") || "") || /current step/i.test(stepItem.querySelector(".iCIMS_Steps_Content")?.getAttribute("title") || ""));
  return currentStepIndex >= 0 && currentStepIndex < stepItems.length - 1;
}
export function bindIcimsContinueAutofill(doc, isAutofillActive, onContinue, onPageChange) {
  let sawNonForwardClick = false;
  let isArmed = false;
  let baselineSignature = null;
  let baselineStepText = "";
  let baselineForms = [];
  let baselinePathname = "";
  const captureBaseline = () => {
    sawNonForwardClick = false;
    isArmed = true;
    baselineSignature = getIcimsContinuationSignature(doc);
    baselineStepText = doc.querySelector(".iCIMS_PageStepText")?.textContent || "";
    baselineForms = Array.from(doc.querySelectorAll("form"));
    baselinePathname = doc.defaultView?.location.pathname || "";
  };
  const triggerContinue = () => {
    captureBaseline();
    onContinue();
  };
  const isForwardForm = form => !!form?.matches?.("form") && !!form.querySelector("input:not([type=hidden]):not([type=submit]):not([type=button]),select,textarea") && hasIcimsForwardStep(doc);
  const handleNavigationIntent = (target, submittedForm?) => {
    if (!isAutofillActive()) return;
    const control = target?.closest?.("button,input[type=submit],input[type=button],a[role=button]");
    if (!control) {
      if (isForwardForm(submittedForm || null)) triggerContinue();
      return;
    }
    if (control.disabled || control.getAttribute("aria-disabled") === "true") return;
    const controlLabel = (control.tagName === "INPUT" ? control.value : control.textContent || control.getAttribute("aria-label") || "").trim();
    const stepText = doc.querySelector(".iCIMS_PageStepText")?.textContent || "";
    if (isIcimsNonForwardControl(control) || !hasIcimsForwardControlIntent(control)) {
      sawNonForwardClick = true;
      return;
    }
    sawNonForwardClick = false;
    const controlForm = control.form || control.closest("form");
    const isSubmitControl = control.tagName === "INPUT" ? control.type === "submit" : control.tagName === "BUTTON" && control.type === "submit";
    const isForwardSubmit = isSubmitControl && hasIcimsForwardControlIntent(control) && isForwardForm(controlForm);
    const submitStepPatterns = {
      eeop_form_submit_i: /^eeo\b/i,
      quesp_form_submit_i: /^(?:job specific|candidate) questions$/i,
      cp_form_submit_i: /^candidate profile$/i
    };
    const isStepSubmit = !doc.querySelector('li[id^="Step_"]') && controlLabel.toLowerCase() === "submit" && !/review|submit|complete|confirmation|finish/i.test(stepText) && !!submitStepPatterns[control.id]?.test(stepText.trim());
    const navigationAction = !stepText.trim() && doc.defaultView?.location.href ? getIcimsNavigationAction(doc) : null;
    const isNavigationSubmit = !!navigationAction && !navigationAction.final && !!navigationAction.element && isSubmitControl && (navigationAction.element === control || navigationAction.element.form === controlForm && navigationAction.element.name === control.name && navigationAction.element.value === control.value);
    if (isIcimsAutofillContinue(controlLabel, stepText) || isForwardSubmit || isStepSubmit || isNavigationSubmit) triggerContinue();
  };
  doc.addEventListener("click", event => handleNavigationIntent(event.target), true);
  doc.addEventListener("submit", event => handleNavigationIntent(event.submitter, event.target), true);
  doc.addEventListener("formdata", event => {
    if (isArmed && !sawNonForwardClick && isAutofillActive() && isForwardForm(event.target)) triggerContinue();
  }, true);
  doc.addEventListener("keydown", event => {
    const keyboardEvent = event;
    const target = event.target;
    if (!(keyboardEvent.key !== "Enter" || keyboardEvent.isComposing || target?.tagName === "TEXTAREA" || target?.isContentEditable) && isAutofillActive() && isForwardForm(target?.closest?.("form") || null)) triggerContinue();
  }, true);
  if (onPageChange && doc.defaultView) {
    let debounceTimer;
    new doc.defaultView.MutationObserver(() => {
      if (baselineSignature && isAutofillActive()) {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          const signature = getIcimsContinuationSignature(doc);
          const stepText = doc.querySelector(".iCIMS_PageStepText")?.textContent || "";
          const forms = Array.from(doc.querySelectorAll("form"));
          const hasPageChanged = stepText !== baselineStepText || doc.defaultView?.location.pathname !== baselinePathname || forms.some(form => !baselineForms.includes(form));
          if (hasPageChanged && signature && signature !== baselineSignature && (doc.defaultView?.location.pathname !== baselinePathname || !isIcimsSameContinuationStep(baselineSignature, signature)) && (doc.querySelector("form input,form select,form textarea") || isIcimsPacketContinuationParent(doc))) {
            baselineSignature = null;
            onPageChange();
          }
        }, 150);
      }
    }).observe(doc.documentElement, {
      childList: true,
      subtree: true,
      characterData: true
    });
  }
  return captureBaseline;
}

const paginationStateByDocument = new WeakMap();
function getCurrentStep() {
  const steps = Array.from(document.querySelectorAll("#steps .step"));
  const currentIndex = steps.findIndex(step => step.classList.contains("current"));
  if (currentIndex < 0) return null;
  const stepFile = steps[currentIndex].getAttribute("data-file") || "";
  const stepTitle = steps[currentIndex].textContent?.trim().toLowerCase() || "";
  return {
    key: `${currentIndex}:${stepFile || stepTitle}`,
    file: stepFile,
    index: currentIndex,
    title: stepTitle
  };
}
function isElementVisible(element) {
  for (let node = element; node; node = node.parentElement) {
    if (node.getAttribute("hidden") !== null || node.getAttribute("aria-hidden") === "true") return false;
    const style = window.getComputedStyle(node);
    if (style.display === "none" || ["hidden", "collapse"].includes(style.visibility)) return false;
  }
  return true;
}
function isStepContentReady(step) {
  const landingStrip = document.querySelector("#landingStrip");
  if (step.file === "source" || step.title === "source") {
    const fields = landingStrip?.querySelectorAll('input:not([type="hidden"]):not([type="button"]):not([type="submit"]):not([type="file"]):not([type="reset"]):not([type="image"]), select, textarea');
    return Array.from(fields || []).some((field: any) => field.isConnected && isElementVisible(field) && !field.disabled && !field.matches(":disabled") && !("readOnly" in field && field.readOnly) && field.getAttribute("aria-disabled") !== "true" && field.getAttribute("aria-readonly") !== "true" && !field.closest("#job_piper_alerts_widget, #refer-widget, .refer-widget, #refer-widget-form, #faq_bar_form, #clear_cache"));
  }
  if (step.file !== "resume" && step.title !== "resume") return true;
  const resumeFileInput = landingStrip?.querySelector<HTMLInputElement>('form#upload_resume input[type="file"]');
  return !!(resumeFileInput?.isConnected && !resumeFileInput.disabled && resumeFileInput.form?.id === "upload_resume" && isElementVisible(resumeFileInput.form));
}
export function observeIsolvedPagination(onPageChange, isAutofillEnabled) {
  let intervalId;
  let isStopped = false;
  const checkStep = () => {
    if (isStopped) return;
    const currentPath = window.location.pathname;
    const currentStep = getCurrentStep();
    const state = paginationStateByDocument.get(document);
    if (!state || state.path !== currentPath) {
      paginationStateByDocument.set(document, {
        path: currentPath,
        step: currentStep
      });
      return;
    }
    if (!currentStep) return;
    const previousStep = state.step;
    state.step = currentStep;
    if (previousStep) {
      if (previousStep.key !== currentStep.key) state.pending = isAutofillEnabled && currentStep.index > previousStep.index && !/review|submit/.test(currentStep.title) && !/review|submit/.test(currentStep.file) ? currentStep.key : undefined;
      if (!isAutofillEnabled) state.pending = undefined;
      if (state.pending === currentStep.key && isStepContentReady(currentStep)) {
        state.pending = undefined;
        onPageChange({
          delay: currentStep.file === "resume" || currentStep.title === "resume" ? 0 : 1500,
          page_number: currentStep.index + 1,
          page_title: currentStep.title
        });
      }
    }
  };
  return [() => {
    if (!(intervalId !== undefined || isStopped)) {
      checkStep();
      intervalId = setInterval(checkStep, 500);
    }
  }, () => {
    isStopped = true;
    clearInterval(intervalId);
  }];
}

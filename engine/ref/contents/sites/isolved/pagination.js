var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "observeIsolvedPagination", () => observeIsolvedPagination);
let paginationStateByDocument = new WeakMap;
function getCurrentStep() {
  let steps = Array.from(document.querySelectorAll("#steps .step")),
    currentIndex = steps.findIndex(step => step.classList.contains("current"));
  if (currentIndex < 0) return null;
  let stepFile = steps[currentIndex].getAttribute("data-file") || "",
    stepTitle = steps[currentIndex].textContent?.trim().toLowerCase() || "";
  return {
    key: `${currentIndex}:${stepFile || stepTitle}`,
    file: stepFile,
    index: currentIndex,
    title: stepTitle
  }
}
function isElementVisible(element) {
  for (let node = element; node; node = node.parentElement) {
    if (null !== node.getAttribute("hidden") || "true" === node.getAttribute("aria-hidden")) return false;
    let style = window.getComputedStyle(node);
    if ("none" === style.display || ["hidden", "collapse"].includes(style.visibility)) return false
  }
  return true
}
function isStepContentReady(step) {
  let landingStrip = document.querySelector("#landingStrip");
  if ("source" === step.file || "source" === step.title) {
    let fields = landingStrip?.querySelectorAll('input:not([type="hidden"]):not([type="button"]):not([type="submit"]):not([type="file"]):not([type="reset"]):not([type="image"]), select, textarea');
    return Array.from(fields || [])
      .some(field => field.isConnected
        && isElementVisible(field)
        && !field.disabled
        && !field.matches(":disabled")
        && !("readOnly" in field && field.readOnly)
        && "true" !== field.getAttribute("aria-disabled")
        && "true" !== field.getAttribute("aria-readonly")
        && !field.closest("#job_piper_alerts_widget, #refer-widget, .refer-widget, #refer-widget-form, #faq_bar_form, #clear_cache"))
  }
  if ("resume" !== step.file && "resume" !== step.title) return true;
  let resumeFileInput = landingStrip?.querySelector('form#upload_resume input[type="file"]');
  return !!(resumeFileInput?.isConnected
    && !resumeFileInput.disabled
    && resumeFileInput.form?.id === "upload_resume"
    && isElementVisible(resumeFileInput.form))
}
function observeIsolvedPagination(onPageChange, isAutofillEnabled) {
  let intervalId;
  let isStopped = false,
    checkStep = () => {
      if (isStopped) return;
      let currentPath = window.location.pathname,
        currentStep = getCurrentStep(),
        state = paginationStateByDocument.get(document);
      if (!state || state.path !== currentPath) {
        paginationStateByDocument.set(document, { path: currentPath, step: currentStep });
        return
      }
      if (!currentStep) return;
      let previousStep = state.step;
      state.step = currentStep,
        previousStep
          && (previousStep.key !== currentStep.key
            && (state.pending = isAutofillEnabled
              && currentStep.index > previousStep.index
              && !/review|submit/.test(currentStep.title)
              && !/review|submit/.test(currentStep.file)
              ? currentStep.key
              : undefined),
            isAutofillEnabled || (state.pending = undefined),
            state.pending === currentStep.key
              && isStepContentReady(currentStep)
              && (state.pending = undefined,
                onPageChange({
                  delay: "resume" === currentStep.file || "resume" === currentStep.title ? 0 : 1500,
                  page_number: currentStep.index + 1,
                  page_title: currentStep.title
                })))
    };
  return [
    () => {
      undefined !== intervalId || isStopped || (checkStep(), intervalId = setInterval(checkStep, 500))
    },
    () => {
      isStopped = true, clearInterval(intervalId)
    }
  ]
}

function findResumeUploadContainer() {
  return document.querySelector('[aria-labelledby="upload-label-resume"], #resume_fieldset, #s3_upload_for_resume');
}
function isElementVisible(element) {
  return !element.closest('[hidden], [aria-hidden="true"]') && element.getClientRects().length > 0;
}
export function readGreenhouseResumeState() {
  const resumeContainer = findResumeUploadContainer();
  if (!resumeContainer) return {
    present: false,
    required: false,
    filled: false
  };
  const fileInput = resumeContainer.querySelector<HTMLInputElement>('input[type="file"]');
  const isModernUpload = resumeContainer.getAttribute("aria-labelledby") === "upload-label-resume";
  const isRequired = isModernUpload ? resumeContainer.getAttribute("aria-required") !== "false" : resumeContainer.getAttribute("aria-required") === "true" || !!fileInput?.required || fileInput?.getAttribute("aria-required") === "true" || /[*\uff0a]/.test(resumeContainer.querySelector("label, legend")?.textContent ?? "");
  const
  // \uff0a = full-width *
  hasErrorOrBusy = resumeContainer.getAttribute("aria-invalid") === "true" || resumeContainer.getAttribute("aria-busy") === "true" || !!resumeContainer.querySelector('[aria-invalid="true"], [aria-busy="true"]') || Array.from(resumeContainer.querySelectorAll('[role="alert"], [role="progressbar"], .file-upload__error, .helper-text--error')).some(indicator => isElementVisible(indicator) && (indicator.getAttribute("role") === "progressbar" || !!indicator.textContent?.trim()));
  const isFilled = !hasErrorOrBusy && (isModernUpload ? !!resumeContainer.querySelector(".file-upload__filename p")?.textContent?.trim() && !!resumeContainer.querySelector('button[aria-label="Remove file"]') : !!fileInput?.isConnected && !fileInput.disabled && !fileInput.matches(":disabled") && fileInput.checkValidity() && !!fileInput.files?.length);
  return {
    present: true,
    required: isRequired,
    filled: isFilled
  };
}
export function bindGreenhouseResumeProgress(progressTracker) {
  const resumeContainer = findResumeUploadContainer();
  if (!resumeContainer) return () => {};
  const syncResumeProgress = () => {
    const resumeState = readGreenhouseResumeState();
    const requiredStatus = progressTracker.fieldStatus.fieldRequiredStatus.find(status => status.label === "Resume/CV");
    const wasFilled = progressTracker.fieldStatus.filledFields.includes("Resume/CV");
    if (resumeState.present && (!requiredStatus || requiredStatus.required !== resumeState.required)) progressTracker.replaceFieldRequiredStatus({
      label: "Resume/CV",
      required: resumeState.required
    });else if (wasFilled === resumeState.filled && (resumeState.filled || progressTracker.fieldStatus.missingFields.includes("Resume/CV"))) return;
    if (resumeState.filled) progressTracker.updateFilledProgress("Resume/CV");else progressTracker.updateMissedProgress("Resume/CV");
    progressTracker.syncProgress();
  };
  const parentElement = resumeContainer.parentElement;
  const observeTarget = parentElement && !["BODY", "HTML"].includes(parentElement.tagName) ? parentElement : resumeContainer;
  const abortController = new AbortController();
  const observer = new MutationObserver(syncResumeProgress);
  observer.observe(observeTarget, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["aria-invalid", "aria-busy", "aria-required", "aria-hidden", "hidden", "class", "style", "disabled"]
  });
  observeTarget.addEventListener("input", syncResumeProgress, {
    signal: abortController.signal
  });
  observeTarget.addEventListener("change", syncResumeProgress, {
    signal: abortController.signal
  });
  syncResumeProgress();
  return () => {
    abortController.abort();
    observer.disconnect();
  };
}

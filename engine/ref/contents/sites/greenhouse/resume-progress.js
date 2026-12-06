var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function findResumeUploadContainer() {
  return document.querySelector('[aria-labelledby="upload-label-resume"], #resume_fieldset, #s3_upload_for_resume')
}
function isElementVisible(element) {
  return !element.closest('[hidden], [aria-hidden="true"]') && element.getClientRects().length > 0
}
function readGreenhouseResumeState() {
  let resumeContainer = findResumeUploadContainer();
  if (!resumeContainer) return { present: false, required: false, filled: false };
  let fileInput = resumeContainer.querySelector('input[type="file"]'),
    isModernUpload = "upload-label-resume" === resumeContainer.getAttribute("aria-labelledby"),
    isRequired = isModernUpload
      ? "false" !== resumeContainer.getAttribute("aria-required")
      : "true" === resumeContainer.getAttribute("aria-required")
        || !!fileInput?.required
        || fileInput?.getAttribute("aria-required") === "true"
        || /[*\uff0a]/.test(resumeContainer.querySelector("label, legend")?.textContent ?? ""),  // \uff0a = full-width *
    hasErrorOrBusy = "true" === resumeContainer.getAttribute("aria-invalid")
      || "true" === resumeContainer.getAttribute("aria-busy")
      || !!resumeContainer.querySelector('[aria-invalid="true"], [aria-busy="true"]')
      || Array.from(resumeContainer.querySelectorAll('[role="alert"], [role="progressbar"], .file-upload__error, .helper-text--error'))
        .some(indicator => isElementVisible(indicator) && ("progressbar" === indicator.getAttribute("role") || !!indicator.textContent?.trim())),
    isFilled = !hasErrorOrBusy
      && (isModernUpload
        ? !!resumeContainer.querySelector(".file-upload__filename p")?.textContent?.trim()
          && !!resumeContainer.querySelector('button[aria-label="Remove file"]')
        : !!fileInput?.isConnected
          && !fileInput.disabled
          && !fileInput.matches(":disabled")
          && fileInput.checkValidity()
          && !!fileInput.files?.length);
  return { present: true, required: isRequired, filled: isFilled }
}
function bindGreenhouseResumeProgress(progressTracker) {
  let resumeContainer = findResumeUploadContainer();
  if (!resumeContainer) return () => {};
  let syncResumeProgress = () => {
      let resumeState = readGreenhouseResumeState(),
        requiredStatus = progressTracker.fieldStatus.fieldRequiredStatus.find(status => "Resume/CV" === status.label),
        wasFilled = progressTracker.fieldStatus.filledFields.includes("Resume/CV");
      if (resumeState.present && (!requiredStatus || requiredStatus.required !== resumeState.required))
        progressTracker.replaceFieldRequiredStatus({ label: "Resume/CV", required: resumeState.required });
      else if (wasFilled === resumeState.filled
        && (resumeState.filled || progressTracker.fieldStatus.missingFields.includes("Resume/CV"))) return;
      resumeState.filled
        ? progressTracker.updateFilledProgress("Resume/CV")
        : progressTracker.updateMissedProgress("Resume/CV"),
        progressTracker.syncProgress()
    },
    parentElement = resumeContainer.parentElement,
    observeTarget = parentElement && !["BODY", "HTML"].includes(parentElement.tagName) ? parentElement : resumeContainer,
    abortController = new AbortController,
    observer = new MutationObserver(syncResumeProgress);
  return observer.observe(observeTarget, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["aria-invalid", "aria-busy", "aria-required", "aria-hidden", "hidden", "class", "style", "disabled"]
  }),
    observeTarget.addEventListener("input", syncResumeProgress, { signal: abortController.signal }),
    observeTarget.addEventListener(
      "change",
      syncResumeProgress,
      { signal: abortController.signal }
    ),
    syncResumeProgress(),
    () => {
      abortController.abort(), observer.disconnect()
    }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "readGreenhouseResumeState", () => readGreenhouseResumeState),
  parcelHelpers.export(
    exports,
    "bindGreenhouseResumeProgress",
    () => bindGreenhouseResumeProgress
  )

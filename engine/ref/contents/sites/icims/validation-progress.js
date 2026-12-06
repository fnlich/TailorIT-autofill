var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "bindIcimsValidationProgress",
    () => bindIcimsValidationProgress
  );
var _continueAutofill = require("./continue-autofill");
let VALIDATION_PROGRESS_STORAGE_KEY = "tailorit.icims.validation-progress";
function bindIcimsValidationProgress(progressTracker, onRestore, doc = document) {
  let view = doc.defaultView;
  if (!view) return () => {};
  let getPageIdentity = () => {
      let url = new URL(doc.URL);
      return JSON.stringify([
        url.origin,
        url.pathname,
        ["module", "action", "step", "portalid", "form", "type"].map(paramName => url.searchParams.get(paramName)),
        (0, _continueAutofill.getIcimsContinuationSignature)(doc)
      ])
    },
    persistProgress = () => {
      if (!progressTracker.fieldStatus.fieldRequiredStatus.length) return;
      let fieldStatus = progressTracker.fieldStatus;
      try {
        view.sessionStorage.setItem(
          VALIDATION_PROGRESS_STORAGE_KEY,
          JSON.stringify({
            at: Date.now(),
            identity: getPageIdentity(),
            state: {
              fieldRequiredStatus: fieldStatus.fieldRequiredStatus.map(({ label: label, required: required, type: type }) => ({ label: label, required: required, type: type })),
              filledFields: fieldStatus.filledFields,
              missingFields: fieldStatus.missingFields,
              currentField: null,
              sectionResults: fieldStatus.sectionResults?.map(({ type: sectionType, label: sectionLabel, rows: rows }) => ({
                type: sectionType,
                label: sectionLabel,
                rows: rows.map(({ index: index, status: rowStatus, fields: fields }) => ({
                  index: index,
                  status: rowStatus,
                  fields: fields.map(({ label: label, status: status, required: required }) => ({ label: label, status: status, required: required }))
                }))
              }))
            }
          })
        )
      } catch {}
    },
    restoreProgress = () => {
      if (!progressTracker.fieldStatus.fieldRequiredStatus.length
        && doc.querySelector("#icims-form-error-container")?.textContent?.trim())
        try {
          let savedProgress = JSON.parse(view.sessionStorage.getItem(VALIDATION_PROGRESS_STORAGE_KEY) || "null");
          if (!savedProgress
            || Date.now() - savedProgress.at > 6e5
            || savedProgress.identity !== getPageIdentity()
            || !Array.isArray(savedProgress.state?.fieldRequiredStatus))
            return;
          view.sessionStorage.removeItem(VALIDATION_PROGRESS_STORAGE_KEY),
            progressTracker.fieldStatus = savedProgress.state,
            onRestore(),
            progressTracker.syncProgress()
        } catch {}
    };
  view.addEventListener("pagehide", persistProgress);
  let observer = new view.MutationObserver(restoreProgress);
  return observer.observe(doc.documentElement, { childList: true, subtree: true }),
    restoreProgress(),
    () => {
      view.removeEventListener("pagehide", persistProgress),
        observer.disconnect()
    }
}

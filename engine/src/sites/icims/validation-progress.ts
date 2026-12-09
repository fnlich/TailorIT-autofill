import { getIcimsContinuationSignature } from "./continue-autofill";
import { VALIDATION_PROGRESS_STORAGE_KEY } from "../../constants/sites/icims";
export function bindIcimsValidationProgress(progressTracker, onRestore, doc = document) {
  const view = doc.defaultView;
  if (!view) return () => {};
  const getPageIdentity = () => {
    const url = new URL(doc.URL);
    return JSON.stringify([url.origin, url.pathname, ["module", "action", "step", "portalid", "form", "type"].map(paramName => url.searchParams.get(paramName)), getIcimsContinuationSignature(doc)]);
  };
  const persistProgress = () => {
    if (!progressTracker.fieldStatus.fieldRequiredStatus.length) return;
    const fieldStatus = progressTracker.fieldStatus;
    try {
      view.sessionStorage.setItem(VALIDATION_PROGRESS_STORAGE_KEY, JSON.stringify({
        at: Date.now(),
        identity: getPageIdentity(),
        state: {
          fieldRequiredStatus: fieldStatus.fieldRequiredStatus.map(({
            label,
            required,
            type
          }) => ({
            label,
            required,
            type
          })),
          filledFields: fieldStatus.filledFields,
          missingFields: fieldStatus.missingFields,
          currentField: null,
          sectionResults: fieldStatus.sectionResults?.map(({
            type: sectionType,
            label: sectionLabel,
            rows
          }) => ({
            type: sectionType,
            label: sectionLabel,
            rows: rows.map(({
              index,
              status: rowStatus,
              fields
            }) => ({
              index,
              status: rowStatus,
              fields: fields.map(({
                label,
                status,
                required
              }) => ({
                label,
                status,
                required
              }))
            }))
          }))
        }
      }));
    } catch {}
  };
  const restoreProgress = () => {
    if (!progressTracker.fieldStatus.fieldRequiredStatus.length && doc.querySelector("#icims-form-error-container")?.textContent?.trim()) try {
      const savedProgress = JSON.parse(view.sessionStorage.getItem(VALIDATION_PROGRESS_STORAGE_KEY) || "null");
      if (!savedProgress || Date.now() - savedProgress.at > 600000 || savedProgress.identity !== getPageIdentity() || !Array.isArray(savedProgress.state?.fieldRequiredStatus)) return;
      view.sessionStorage.removeItem(VALIDATION_PROGRESS_STORAGE_KEY);
      progressTracker.fieldStatus = savedProgress.state;
      onRestore();
      progressTracker.syncProgress();
    } catch {}
  };
  view.addEventListener("pagehide", persistProgress);
  const observer = new view.MutationObserver(restoreProgress);
  observer.observe(doc.documentElement, {
    childList: true,
    subtree: true
  });
  restoreProgress();
  return () => {
    view.removeEventListener("pagehide", persistProgress);
    observer.disconnect();
  };
}

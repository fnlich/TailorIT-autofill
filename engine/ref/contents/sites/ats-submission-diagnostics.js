var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "SUBMISSION_DIAGNOSTICS_KEY", () => SUBMISSION_DIAGNOSTICS_KEY),
  parcelHelpers.export(exports, "recordSubmissionDiagnostic", () => recordSubmissionDiagnostic);
let SUBMISSION_DIAGNOSTICS_KEY = "TAILORIT_ATS_SUBMISSION_DIAGNOSTICS_V1";
function recordSubmissionDiagnostic(doc, stage, site, reason) {
  let entry = {
    at: Date.now(),
    stage: stage,
    ...site ? { site: site } : {},
    ...reason ? { reason: reason } : {}
  };
  console.debug("[ats-applied] stage", JSON.stringify(entry));
  try {
    let storage = doc.defaultView.sessionStorage,
      storedEntries = JSON.parse(storage.getItem(SUBMISSION_DIAGNOSTICS_KEY) || "[]"),
      recentEntries = Array.isArray(storedEntries) ? storedEntries.slice(-29) : [];
    storage.setItem(SUBMISSION_DIAGNOSTICS_KEY, JSON.stringify([...recentEntries, entry]))
  } catch {}
}

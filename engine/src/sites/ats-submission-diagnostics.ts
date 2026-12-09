import { SUBMISSION_DIAGNOSTICS_KEY } from "../constants/sites/shared";
export { SUBMISSION_DIAGNOSTICS_KEY };
export function recordSubmissionDiagnostic(doc, stage, site, reason?) {
  const entry = {
    at: Date.now(),
    stage,
    ...(site ? {
      site
    } : {}),
    ...(reason ? {
      reason
    } : {})
  };
  console.debug("[ats-applied] stage", JSON.stringify(entry));
  try {
    const storage = doc.defaultView.sessionStorage;
    const storedEntries = JSON.parse(storage.getItem(SUBMISSION_DIAGNOSTICS_KEY) || "[]");
    const recentEntries = Array.isArray(storedEntries) ? storedEntries.slice(-29) : [];
    storage.setItem(SUBMISSION_DIAGNOSTICS_KEY, JSON.stringify([...recentEntries, entry]));
  } catch {}
}

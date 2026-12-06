var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function createTailorResumeFileNameLoader(loadFileName) {
  let cachedResumeId = null, cachedPromise = null;
  return resumeId => {
    if (!resumeId) return Promise.resolve("");
    if (resumeId === cachedResumeId && cachedPromise) console.debug("[resume-name] filename load", { cacheHit: true });
    else {
      console.debug("[resume-name] filename load", { cacheHit: false }),
        cachedResumeId = resumeId;
      let loadPromise = Promise
        .resolve()
        .then(() => loadFileName(resumeId))
        .catch(() => (console.warn("[resume-name] filename load failed"), ""))
        .then(fileName => (fileName.trim()
          || (cachedPromise === loadPromise && (cachedPromise = null),
            console.debug("[resume-name] empty filename remains retryable")),
          fileName));
      cachedPromise = loadPromise
    }
    return cachedPromise
  }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "createTailorResumeFileNameLoader",
    () => createTailorResumeFileNameLoader
  ),
  parcelHelpers.export(exports, "resolveTailorResumeName", () => resolveTailorResumeName);
let resolveTailorResumeName = ({
  userStage: userStage,
  currentTabJob: currentTabJob,
  firstName: firstName,
  lastName: lastName,
  apiName: apiName
}) => {
  let trimmedApiName = apiName?.trim();
  if (trimmedApiName) return trimmedApiName;
  if (!userStage || !currentTabJob) return null;
  let fallbackName = [firstName, lastName, currentTabJob?.jobResult?.jobTitle].filter(Boolean).join(" ");
  return fallbackName || null
}

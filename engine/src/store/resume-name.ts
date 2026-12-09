export function createTailorResumeFileNameLoader(loadFileName) {
  let cachedResumeId = null;
  let cachedPromise = null;
  return resumeId => {
    if (!resumeId) return Promise.resolve("");
    if (resumeId === cachedResumeId && cachedPromise) console.debug("[resume-name] filename load", {
      cacheHit: true
    });else {
      console.debug("[resume-name] filename load", {
        cacheHit: false
      });
      cachedResumeId = resumeId;
      const loadPromise = Promise.resolve().then(() => loadFileName(resumeId)).catch(() => {
        console.warn("[resume-name] filename load failed");
        return "";
      }).then(fileName => {
        if (!fileName.trim()) {
          if (cachedPromise === loadPromise) cachedPromise = null;
          console.debug("[resume-name] empty filename remains retryable");
        }
        return fileName;
      });
      cachedPromise = loadPromise;
    }
    return cachedPromise;
  };
}
export const resolveTailorResumeName = ({
  userStage,
  currentTabJob,
  firstName,
  lastName,
  apiName
}) => {
  const trimmedApiName = apiName?.trim();
  if (trimmedApiName) return trimmedApiName;
  if (!userStage || !currentTabJob) return null;
  const fallbackName = [firstName, lastName, currentTabJob?.jobResult?.jobTitle].filter(Boolean).join(" ");
  return fallbackName || null;
};

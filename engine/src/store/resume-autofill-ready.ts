import { TAILOR_RESUME_ID_PREFIX } from "../constants/tailorit-web";
export function shouldRefreshResumeBeforeAutofill({
  disableUploadResume,
  userLoggedIn,
  fromAgent,
  agentData,
  lastUsedResume,
  resumeMap,
  resumeCollectionLength
}) {
  return !(!userLoggedIn || disableUploadResume || fromAgent && (agentData?.resumeId || agentData?.tailorId)) && (lastUsedResume ? (lastUsedResume.startsWith(TAILOR_RESUME_ID_PREFIX), !resumeMap[lastUsedResume]) : resumeCollectionLength === 0);
}

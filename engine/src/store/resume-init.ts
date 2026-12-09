import { TAILOR_RESUME_ID_PREFIX } from "../constants/tailorit-web";
const findResumeId = (resumes, resumeId) => resumes.find(resume => resume.resumeId === resumeId)?.resumeId;
export const resolveInitLastUsedResumeState = ({
  isFirstLoad,
  isResumeRefresh,
  disableUploadResume,
  storedLastUsedResume,
  previousLastUsedResumeInState,
  resumeCollection,
  tailorResume,
  agentResumeId,
  agentTailorId
}) => {
  let lastUsedResume = storedLastUsedResume;
  lastUsedResume = agentResumeId || (agentTailorId && tailorResume?.tailorId === agentTailorId ? TAILOR_RESUME_ID_PREFIX + agentTailorId : disableUploadResume ? undefined : (isFirstLoad || isResumeRefresh) && tailorResume?.tailorId ? TAILOR_RESUME_ID_PREFIX + tailorResume.tailorId : findResumeId(resumeCollection, previousLastUsedResumeInState) || findResumeId(resumeCollection, storedLastUsedResume) || resumeCollection.find(resume => resume.primary)?.resumeId);
  const shouldSyncResumeToAutofill = !!(lastUsedResume && (isFirstLoad ? lastUsedResume !== storedLastUsedResume : lastUsedResume !== previousLastUsedResumeInState));
  const shouldPersistLastUsedResume = lastUsedResume !== storedLastUsedResume;
  return {
    lastUsedResume,
    shouldSyncResumeToAutofill,
    shouldPersistLastUsedResume
  };
};

var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "resolveInitLastUsedResumeState",
    () => resolveInitLastUsedResumeState
  );
var _constants = require("../contents/shared/constants");
let findResumeId = (resumes, resumeId) => resumes.find(resume => resume.resumeId === resumeId)?.resumeId,
  resolveInitLastUsedResumeState = ({
    isFirstLoad: isFirstLoad,
    isResumeRefresh: isResumeRefresh,
    disableUploadResume: disableUploadResume,
    storedLastUsedResume: storedLastUsedResume,
    previousLastUsedResumeInState: previousLastUsedResumeInState,
    resumeCollection: resumeCollection,
    tailorResume: tailorResume,
    agentResumeId: agentResumeId,
    agentTailorId: agentTailorId
  }) => {
    let lastUsedResume = storedLastUsedResume;
    lastUsedResume = agentResumeId
      || (agentTailorId && tailorResume?.tailorId === agentTailorId
        ? _constants.TAILOR_RESUME_ID_PREFIX + agentTailorId
        : disableUploadResume
          ? undefined
          : (isFirstLoad || isResumeRefresh) && tailorResume?.tailorId
            ? _constants.TAILOR_RESUME_ID_PREFIX + tailorResume.tailorId
            : findResumeId(resumeCollection, previousLastUsedResumeInState)
              || findResumeId(resumeCollection, storedLastUsedResume)
              || resumeCollection.find(resume => resume.primary)?.resumeId);
    let shouldSyncResumeToAutofill = !!(lastUsedResume
        && (isFirstLoad ? lastUsedResume !== storedLastUsedResume : lastUsedResume !== previousLastUsedResumeInState)),
      shouldPersistLastUsedResume = lastUsedResume !== storedLastUsedResume;
    return {
      lastUsedResume: lastUsedResume,
      shouldSyncResumeToAutofill: shouldSyncResumeToAutofill,
      shouldPersistLastUsedResume: shouldPersistLastUsedResume
    }
  }

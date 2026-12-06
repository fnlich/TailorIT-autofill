var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "shouldRefreshResumeBeforeAutofill",
    () => shouldRefreshResumeBeforeAutofill
  );
var _constants = require("~contents/shared/constants");
function shouldRefreshResumeBeforeAutofill({
  disableUploadResume: disableUploadResume,
  userLoggedIn: userLoggedIn,
  fromAgent: fromAgent,
  agentData: agentData,
  lastUsedResume: lastUsedResume,
  resumeMap: resumeMap,
  resumeCollectionLength: resumeCollectionLength
}) {
  return !(!userLoggedIn || disableUploadResume || fromAgent && (agentData?.resumeId || agentData?.tailorId))
    && (lastUsedResume
      ? (lastUsedResume.startsWith(_constants.TAILOR_RESUME_ID_PREFIX),
        !resumeMap[lastUsedResume])
      : 0 === resumeCollectionLength)
}

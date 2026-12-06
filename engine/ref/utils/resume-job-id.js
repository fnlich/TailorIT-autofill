var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "resolveResumeJobId", () => resolveResumeJobId);
let normalizeJobId = value => {
    if (null == value) return null;
    let normalized = String(value).trim();
    return normalized || null
  },
  resolveResumeJobId = ({
    currentTabJob: currentTabJob,
    fallbackJobId: fallbackJobId,
    currentJobContextId: currentJobContextId
  }) => normalizeJobId(fallbackJobId)
    || normalizeJobId(currentTabJob?.jobResult?.jobId)
    || normalizeJobId(currentJobContextId)

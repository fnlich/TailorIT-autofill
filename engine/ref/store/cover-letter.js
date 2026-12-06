var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "resolveAgentCoverLetterViewRequest",
    () => resolveAgentCoverLetterViewRequest
  ),
  parcelHelpers.export(
    exports,
    "resolveCoverLetterRefreshPlan",
    () => resolveCoverLetterRefreshPlan
  ),
  parcelHelpers.export(exports, "normalizeAgentCoverLetter", () => normalizeAgentCoverLetter);
var _resumeHelpers = require("../api/resume-helpers");
let normalizeId = rawId => {
    if (null == rawId) return;
    let trimmedId = String(rawId).trim();
    return trimmedId || undefined
  },
  resolveAgentCoverLetterViewRequest = ({ url: url, agentCoverLetter: agentCoverLetter }) => {
    let coverLetterId = normalizeId(agentCoverLetter?.coverLetterId)
      || (url ? normalizeId((0, _resumeHelpers.extractAgentCoverLetterId)(url)) : undefined);
    return coverLetterId ? { coverLetterId: coverLetterId } : null
  },
  resolveCoverLetterRefreshPlan = ({ jobId: jobId }) => ({ currentJobId: normalizeId(jobId) }),
  normalizeAgentCoverLetter = rawCoverLetter => {
    let coverLetterId = normalizeId(rawCoverLetter?.coverLetterId);
    return coverLetterId
      ? {
        coverLetterId: coverLetterId,
        coverLetterName: normalizeId(rawCoverLetter?.coverLetterName)
          || normalizeId(rawCoverLetter?.title)
          || normalizeId(rawCoverLetter?.jobTitle)
          || normalizeId(rawCoverLetter?.companyName)
          || "Cover Letter"
      }
      : null
  }

import { extractAgentCoverLetterId } from "../api/resume-helpers";
const normalizeId = rawId => {
  if (rawId == null) return;
  const trimmedId = String(rawId).trim();
  return trimmedId || undefined;
};
export const resolveAgentCoverLetterViewRequest = ({
  url,
  agentCoverLetter
}) => {
  const coverLetterId = normalizeId(agentCoverLetter?.coverLetterId) || (url ? normalizeId(extractAgentCoverLetterId(url)) : undefined);
  return coverLetterId ? {
    coverLetterId
  } : null;
};
export const resolveCoverLetterRefreshPlan = ({
  jobId
}) => ({
  currentJobId: normalizeId(jobId)
});
export const normalizeAgentCoverLetter = rawCoverLetter => {
  const coverLetterId = normalizeId(rawCoverLetter?.coverLetterId);
  return coverLetterId ? {
    coverLetterId,
    coverLetterName: normalizeId(rawCoverLetter?.coverLetterName) || normalizeId(rawCoverLetter?.title) || normalizeId(rawCoverLetter?.jobTitle) || normalizeId(rawCoverLetter?.companyName) || "Cover Letter"
  } : null;
};

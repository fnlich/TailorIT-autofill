const normalizeJobId = value => {
  if (value == null) return null;
  const normalized = String(value).trim();
  return normalized || null;
};
export const resolveResumeJobId = ({
  currentTabJob,
  fallbackJobId,
  currentJobContextId
}) => normalizeJobId(fallbackJobId) || normalizeJobId(currentTabJob?.jobResult?.jobId) || normalizeJobId(currentJobContextId);

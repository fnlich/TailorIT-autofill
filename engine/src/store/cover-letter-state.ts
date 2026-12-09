export function hasValidCoverLetter(coverLetter) {
  return !!coverLetter?.coverLetterId;
}
export function buildDefaultCoverLetterName(fullName, jobTitle) {
  const trimmedFullName = fullName?.trim();
  const trimmedJobTitle = jobTitle?.trim();
  return trimmedFullName && trimmedJobTitle ? `Cover_Letter_${trimmedFullName}_${trimmedJobTitle}` : "Cover Letter";
}
export function getCoverLetterEditableName(fileName) {
  const editableName = fileName.replace(/\.(?:pdf|docx?|rtf|txt)$/i, "");
  console.debug("[cover-letter-name] display normalization", {
    suffixRemoved: editableName !== fileName
  });
  return editableName;
}
export function getCoverLetterDisplayName(coverLetterName, fallbackName) {
  const displayName = coverLetterName?.trim() || fallbackName?.trim() || "Cover Letter";
  return getCoverLetterEditableName(displayName);
}
export function buildEditWithAiCoverLetterSeed(seedSource) {
  const coverLetterId = seedSource?.coverLetterId?.trim();
  const jobId = seedSource?.jobId?.trim();
  return coverLetterId && jobId ? {
    coverLetterId,
    jobId
  } : null;
}
export function resolveEditWithAiCoverLetterSeedId(seed, currentJobId) {
  const trimmedJobId = currentJobId?.trim();
  if (seed && trimmedJobId && seed.jobId === trimmedJobId) return seed.coverLetterId;
}
export function resolveCoverLetterDownloadRequest({
  useLegacyDownload,
  agentCoverLetter = null,
  currentJobCoverLetter = null
}) {
  const activeCoverLetter = hasValidCoverLetter(agentCoverLetter) ? agentCoverLetter : hasValidCoverLetter(currentJobCoverLetter) ? currentJobCoverLetter : null;
  return activeCoverLetter?.coverLetterId ? {
    coverLetterId: activeCoverLetter.coverLetterId,
    markdown: useLegacyDownload ? "" : currentJobCoverLetter?.markdown?.trim() || activeCoverLetter.markdown?.trim() || "",
    useLegacyDownload
  } : null;
}
export function resolveCoverLetterState({
  detectionStatus,
  agentCoverLetter = null,
  currentJobCoverLetter = null
}) {
  const activeCoverLetter = hasValidCoverLetter(agentCoverLetter) ? agentCoverLetter : hasValidCoverLetter(currentJobCoverLetter) ? currentJobCoverLetter : null;
  const hasExistingCoverLetter = !!activeCoverLetter?.coverLetterId;
  const showModule = detectionStatus !== "" || hasExistingCoverLetter;
  return showModule ? {
    showModule,
    hasExistingCoverLetter,
    state: hasExistingCoverLetter ? "existing" : "missing",
    activeCoverLetter
  } : {
    showModule,
    hasExistingCoverLetter,
    state: "hidden",
    activeCoverLetter
  };
}

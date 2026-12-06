var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function hasValidCoverLetter(coverLetter) {
  return !!coverLetter?.coverLetterId
}
function buildDefaultCoverLetterName(fullName, jobTitle) {
  let trimmedFullName = fullName?.trim(),
    trimmedJobTitle = jobTitle?.trim();
  return trimmedFullName && trimmedJobTitle ? `Cover_Letter_${trimmedFullName}_${trimmedJobTitle}` : "Cover Letter"
}
function getCoverLetterEditableName(fileName) {
  let editableName = fileName.replace(/\.(?:pdf|docx?|rtf|txt)$/i, "");
  return console.debug(
    "[cover-letter-name] display normalization",
    { suffixRemoved: editableName !== fileName }
  ),
    editableName
}
function getCoverLetterDisplayName(coverLetterName, fallbackName) {
  let displayName = coverLetterName?.trim() || fallbackName?.trim() || "Cover Letter";
  return getCoverLetterEditableName(displayName)
}
function buildEditWithAiCoverLetterSeed(seedSource) {
  let coverLetterId = seedSource?.coverLetterId?.trim(),
    jobId = seedSource?.jobId?.trim();
  return coverLetterId && jobId ? { coverLetterId: coverLetterId, jobId: jobId } : null
}
function resolveEditWithAiCoverLetterSeedId(seed, currentJobId) {
  let trimmedJobId = currentJobId?.trim();
  if (seed && trimmedJobId && seed.jobId === trimmedJobId) return seed.coverLetterId
}
function resolveCoverLetterDownloadRequest({
  useLegacyDownload: useLegacyDownload,
  agentCoverLetter: agentCoverLetter = null,
  currentJobCoverLetter: currentJobCoverLetter = null
}) {
  let activeCoverLetter = hasValidCoverLetter(agentCoverLetter)
    ? agentCoverLetter
    : hasValidCoverLetter(currentJobCoverLetter) ? currentJobCoverLetter : null;
  return activeCoverLetter?.coverLetterId
    ? {
      coverLetterId: activeCoverLetter.coverLetterId,
      markdown: useLegacyDownload ? "" : currentJobCoverLetter?.markdown?.trim() || activeCoverLetter.markdown?.trim() || "",
      useLegacyDownload: useLegacyDownload
    }
    : null
}
function resolveCoverLetterState({
  detectionStatus: detectionStatus,
  agentCoverLetter: agentCoverLetter = null,
  currentJobCoverLetter: currentJobCoverLetter = null
}) {
  let activeCoverLetter = hasValidCoverLetter(agentCoverLetter)
      ? agentCoverLetter
      : hasValidCoverLetter(currentJobCoverLetter) ? currentJobCoverLetter : null,
    hasExistingCoverLetter = !!activeCoverLetter?.coverLetterId,
    showModule = "" !== detectionStatus || hasExistingCoverLetter;
  return showModule
    ? {
      showModule: showModule,
      hasExistingCoverLetter: hasExistingCoverLetter,
      state: hasExistingCoverLetter ? "existing" : "missing",
      activeCoverLetter: activeCoverLetter
    }
    : {
      showModule: showModule,
      hasExistingCoverLetter: hasExistingCoverLetter,
      state: "hidden",
      activeCoverLetter: activeCoverLetter
    }
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "hasValidCoverLetter", () => hasValidCoverLetter),
  parcelHelpers.export(
    exports,
    "buildDefaultCoverLetterName",
    () => buildDefaultCoverLetterName
  ),
  parcelHelpers.export(exports, "getCoverLetterEditableName", () => getCoverLetterEditableName),
  parcelHelpers.export(exports, "getCoverLetterDisplayName", () => getCoverLetterDisplayName),
  parcelHelpers.export(
    exports,
    "buildEditWithAiCoverLetterSeed",
    () => buildEditWithAiCoverLetterSeed
  ),
  parcelHelpers.export(
    exports,
    "resolveEditWithAiCoverLetterSeedId",
    () => resolveEditWithAiCoverLetterSeedId
  ),
  parcelHelpers.export(
    exports,
    "resolveCoverLetterDownloadRequest",
    () => resolveCoverLetterDownloadRequest
  ),
  parcelHelpers.export(exports, "resolveCoverLetterState", () => resolveCoverLetterState)

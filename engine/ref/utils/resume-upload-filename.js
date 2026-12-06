var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getResumeUploadFilename", () => getResumeUploadFilename);
let RESUME_EXTENSION_REGEX = /(\.(?:pdf|docx?))$/i;
function stripResumeExtension(filename) {
  return filename.replace(RESUME_EXTENSION_REGEX, "")
}
function getResumeExtension(filename) {
  let trimmedFilename = filename?.trim();
  if (!trimmedFilename) return "";
  let extensionMatch = trimmedFilename.match(RESUME_EXTENSION_REGEX);
  return extensionMatch?.[1] ?? ""
}
function buildFilenameWithExtension(baseName, extension) {
  let trimmedName = baseName.trim();
  return trimmedName ? extension ? `${stripResumeExtension(trimmedName)}${extension}` : trimmedName : ""
}
function getResumeUploadFilename({
  selectedResume: selectedResume,
  isTailorResume: isTailorResume,
  tailorResumeName: tailorResumeName = ""
}) {
  let resumeName = selectedResume?.resumeName?.trim() ?? "",
    resumeNameWithSuffix = selectedResume?.resumeNameWithSuffix?.trim() ?? "",
    trimmedTailorName = tailorResumeName.trim(),
    extension = getResumeExtension(resumeNameWithSuffix) || (isTailorResume ? ".pdf" : "");
  return resumeName
    ? buildFilenameWithExtension(resumeName, extension)
    : isTailorResume && trimmedTailorName
      ? buildFilenameWithExtension(trimmedTailorName, extension || ".pdf")
      : resumeNameWithSuffix || (extension ? `resume${extension}` : "resume")
}

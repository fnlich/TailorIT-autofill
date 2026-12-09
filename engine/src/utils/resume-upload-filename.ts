import { RESUME_EXTENSION_REGEX } from "../constants/utils";
function stripResumeExtension(filename) {
  return filename.replace(RESUME_EXTENSION_REGEX, "");
}
function getResumeExtension(filename) {
  const trimmedFilename = filename?.trim();
  if (!trimmedFilename) return "";
  const extensionMatch = trimmedFilename.match(RESUME_EXTENSION_REGEX);
  return extensionMatch?.[1] ?? "";
}
function buildFilenameWithExtension(baseName, extension) {
  const trimmedName = baseName.trim();
  return trimmedName ? extension ? `${stripResumeExtension(trimmedName)}${extension}` : trimmedName : "";
}
export function getResumeUploadFilename({
  selectedResume,
  isTailorResume,
  tailorResumeName = ""
}) {
  const resumeName = selectedResume?.resumeName?.trim() ?? "";
  const resumeNameWithSuffix = selectedResume?.resumeNameWithSuffix?.trim() ?? "";
  const trimmedTailorName = tailorResumeName.trim();
  const extension = getResumeExtension(resumeNameWithSuffix) || (isTailorResume ? ".pdf" : "");
  return resumeName ? buildFilenameWithExtension(resumeName, extension) : isTailorResume && trimmedTailorName ? buildFilenameWithExtension(trimmedTailorName, extension || ".pdf") : resumeNameWithSuffix || (extension ? `resume${extension}` : "resume");
}

var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function readTeamtailorResumeUploadState(resumeOwner) {
  if (!resumeOwner?.isConnected) return { committed: false, reason: "owner_missing" };
  let form = resumeOwner.closest("form");
  if (!form) return { committed: false, reason: "form_missing" };
  let previews = resumeOwner.querySelectorAll('[data-controller~="forms--inputs--upload-preview"][data-forms--inputs--upload-preview-name-value="resume_remote_url"]');
  if (1 !== previews.length) return { committed: false, reason: "preview_not_unique" };
  let preview = previews[0];
  if (preview.classList.contains("dz-error")) return { committed: false, reason: "upload_error" };
  if (!preview.classList.contains("dz-success") || !preview.classList.contains("dz-complete"))
    return { committed: false, reason: "upload_pending" };
  let urlInputs = preview.querySelectorAll('input[name="candidate[resume_remote_url]"][data-forms--inputs--upload-preview-target="urlInput"]');
  if (1 !== urlInputs.length) return { committed: false, reason: "reference_not_unique" };
  let urlInput = urlInputs[0],
    previewUrl = preview.getAttribute("data-forms--inputs--upload-preview-url-value") || "",
    isSecureUrl = false;
  try {
    let parsedUrl = new URL(previewUrl);
    isSecureUrl = "https:" === parsedUrl.protocol && !!parsedUrl.hostname && !parsedUrl.username && !parsedUrl.password
  } catch {}
  if (!isSecureUrl
    || !urlInput.isConnected
    || urlInput.form !== form
    || urlInput.disabled
    || urlInput.matches(":disabled")
    || urlInput.value !== previewUrl)
    return { committed: false, reason: "reference_uncommitted" };
  let deleteResumeInput = resumeOwner.querySelector('input[name="candidate[delete_resume_remote_url]"]:not(:disabled)');
  return deleteResumeInput?.value === "1"
    ? { committed: false, reason: "resume_deleted" }
    : { committed: true, reason: "upload_reference_committed" }
}
function isTeamtailorResumeUploadCommitted(resumeOwner) {
  return readTeamtailorResumeUploadState(resumeOwner).committed
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isTeamtailorResumeUploadCommitted",
    () => isTeamtailorResumeUploadCommitted
  ),
  parcelHelpers.export(
    exports,
    "readTeamtailorResumeUploadState",
    () => readTeamtailorResumeUploadState
  )

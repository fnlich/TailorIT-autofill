export function readTeamtailorResumeUploadState(resumeOwner) {
  if (!resumeOwner?.isConnected) return {
    committed: false,
    reason: "owner_missing"
  };
  const form = resumeOwner.closest("form");
  if (!form) return {
    committed: false,
    reason: "form_missing"
  };
  const previews = resumeOwner.querySelectorAll('[data-controller~="forms--inputs--upload-preview"][data-forms--inputs--upload-preview-name-value="resume_remote_url"]');
  if (previews.length !== 1) return {
    committed: false,
    reason: "preview_not_unique"
  };
  const preview = previews[0];
  if (preview.classList.contains("dz-error")) return {
    committed: false,
    reason: "upload_error"
  };
  if (!preview.classList.contains("dz-success") || !preview.classList.contains("dz-complete")) return {
    committed: false,
    reason: "upload_pending"
  };
  const urlInputs = preview.querySelectorAll('input[name="candidate[resume_remote_url]"][data-forms--inputs--upload-preview-target="urlInput"]');
  if (urlInputs.length !== 1) return {
    committed: false,
    reason: "reference_not_unique"
  };
  const urlInput = urlInputs[0];
  const previewUrl = preview.getAttribute("data-forms--inputs--upload-preview-url-value") || "";
  let isSecureUrl = false;
  try {
    const parsedUrl = new URL(previewUrl);
    isSecureUrl = parsedUrl.protocol === "https:" && !!parsedUrl.hostname && !parsedUrl.username && !parsedUrl.password;
  } catch {}
  if (!isSecureUrl || !urlInput.isConnected || urlInput.form !== form || urlInput.disabled || urlInput.matches(":disabled") || urlInput.value !== previewUrl) return {
    committed: false,
    reason: "reference_uncommitted"
  };
  const deleteResumeInput = resumeOwner.querySelector('input[name="candidate[delete_resume_remote_url]"]:not(:disabled)');
  return deleteResumeInput?.value === "1" ? {
    committed: false,
    reason: "resume_deleted"
  } : {
    committed: true,
    reason: "upload_reference_committed"
  };
}
export function isTeamtailorResumeUploadCommitted(resumeOwner) {
  return readTeamtailorResumeUploadState(resumeOwner).committed;
}

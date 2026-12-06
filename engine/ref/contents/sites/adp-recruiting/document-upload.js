var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function getRecruitingDocumentUploadSlot(documentType, root = document) {
  let headerPattern = "resume" === documentType ? /^resume(?:\s*\/\s*cv)?$/i : /^cover\s+letter$/i,
    docBoxes = Array.from(root.querySelectorAll(".docBox"));
  for (let docBox of docBoxes) {
    let headerText = docBox.querySelector(".docBoxHeader span")?.textContent?.replace(/\s+/g, " ").trim() || "";
    if (!headerPattern.test(headerText)) continue;
    let fileInput = docBox.querySelector('input[type="file"]');
    if (fileInput && !fileInput.disabled) return { container: docBox, input: fileInput }
  }
  if ("resume" === documentType) {
    let resumeContainer = root.querySelector("#resumeUploadContainer, .resume-upload-container"),
      resumeInput = resumeContainer?.querySelector('input[type="file"]');
    if (resumeContainer && resumeInput && !resumeInput.disabled) return { container: resumeContainer, input: resumeInput }
  }
  return null
}
function getRecruitingCoverLetterStatus(root = document) {
  let slot = getRecruitingDocumentUploadSlot("cover-letter", root);
  if (!slot) return "";
  let panel = slot.container.closest(".appPanel") || slot.container;
  return slot.input.required
    || "true" === slot.input.getAttribute("aria-required")
    || panel.querySelector(".documentRequired")
    ? "required"
    : "optional"
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getRecruitingDocumentUploadSlot",
    () => getRecruitingDocumentUploadSlot
  ),
  parcelHelpers.export(
    exports,
    "getRecruitingCoverLetterStatus",
    () => getRecruitingCoverLetterStatus
  )

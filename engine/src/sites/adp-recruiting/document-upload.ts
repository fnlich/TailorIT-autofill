export function getRecruitingDocumentUploadSlot(documentType, root = document) {
  const headerPattern = documentType === "resume" ? /^resume(?:\s*\/\s*cv)?$/i : /^cover\s+letter$/i;
  const docBoxes = Array.from(root.querySelectorAll(".docBox"));
  for (const docBox of docBoxes) {
    const headerText = docBox.querySelector(".docBoxHeader span")?.textContent?.replace(/\s+/g, " ").trim() || "";
    if (!headerPattern.test(headerText)) continue;
    const fileInput = docBox.querySelector<HTMLInputElement>('input[type="file"]');
    if (fileInput && !fileInput.disabled) return {
      container: docBox,
      input: fileInput
    };
  }
  if (documentType === "resume") {
    const resumeContainer = root.querySelector("#resumeUploadContainer, .resume-upload-container");
    const resumeInput = resumeContainer?.querySelector<HTMLInputElement>('input[type="file"]');
    if (resumeContainer && resumeInput && !resumeInput.disabled) return {
      container: resumeContainer,
      input: resumeInput
    };
  }
  return null;
}
export function getRecruitingCoverLetterStatus(root = document) {
  const slot = getRecruitingDocumentUploadSlot("cover-letter", root);
  if (!slot) return "";
  const panel = slot.container.closest(".appPanel") || slot.container;
  return (slot.input as HTMLInputElement).required || slot.input.getAttribute("aria-required") === "true" || panel.querySelector(".documentRequired") ? "required" : "optional";
}

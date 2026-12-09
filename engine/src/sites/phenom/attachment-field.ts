import { COVER_LETTER_PATTERN, FIELD_CONTAINER_SELECTOR, ATTACHMENT_FILES_SELECTOR } from "../../constants/sites/phenom";
function isCoverLetterText(text) {
  return COVER_LETTER_PATTERN.test((text || "").replace(/([a-z])([A-Z])/g, "$1 $2"));
}
function getContainerTextWithoutFiles(container) {
  let text = container.textContent || "";
  for (const fileElement of Array.from(container.querySelectorAll(ATTACHMENT_FILES_SELECTOR))) if (fileElement.textContent) text = text.replace(fileElement.textContent, "");
  return text;
}
function isHidden(element) {
  for (let node = element; node; node = node.parentElement) {
    if (node.hasAttribute("hidden") || node.getAttribute("aria-hidden") === "true" || node.getAttribute("class")?.split(/\s+/).includes("hidden")) return true;
    const computedStyle = window.getComputedStyle(node);
    if (computedStyle.display === "none" || computedStyle.visibility === "hidden") return true;
  }
  return false;
}
function getLabelledByElements(element) {
  return (element.getAttribute("aria-labelledby") || "").split(/\s+/).filter(Boolean).map(labelId => document.getElementById(labelId)).filter(labelElement => !!labelElement);
}
function getLabelledByText(element) {
  return getLabelledByElements(element).map(labelElement => labelElement.textContent || "").join(" ");
}
function isAttachmentRequired(input, container) {
  const attachmentWrapper = input.closest(".attachment-wrapper");
  if (input.required || input.hasAttribute("required")) return true;
  for (let node = input; node; node = node.parentElement) {
    if (node.getAttribute("aria-required") === "true") return true;
    if (node === container) break;
  }
  return [...Array.from(input.labels || []), ...getLabelledByElements(input), ...getLabelledByElements(container), ...(attachmentWrapper ? getLabelledByElements(attachmentWrapper) : []), ...Array.from(container.querySelectorAll("label, legend"))].some(labelElement => !!labelElement.querySelector(".required, .asterisk") || /\*/.test(labelElement.textContent || ""));
}
export function getPhenomCoverLetterField() {
  for (const fileInput of Array.from(document.querySelectorAll<HTMLInputElement>('input[type="file"]'))) {
    if (!fileInput.isConnected || fileInput.disabled || fileInput.closest(".resume-upload-wrapper")) continue;
    const attachmentWrapper = fileInput.closest(".attachment-wrapper");
    const container = fileInput.closest(FIELD_CONTAINER_SELECTOR) || attachmentWrapper || fileInput.parentElement;
    if (!container || container === document.body || isHidden(attachmentWrapper || container) || container.querySelectorAll('input[type="file"]').length !== 1) continue;
    const labels = [...Array.from(fileInput.labels || []), ...Array.from(container.querySelectorAll("label.control-label, legend"))];
    const labelText = labels.map(label => label.textContent || "").join(" ");
    const ariaText = [fileInput, attachmentWrapper, container].filter(element => !!element).map(element => `${element.getAttribute("aria-label") || ""} ${getLabelledByText(element)}`).join(" ");
    const containerText = getContainerTextWithoutFiles(container);
    const hasCoverLetterId = [fileInput.id, fileInput.name, attachmentWrapper?.id, container.id].some(isCoverLetterText);
    if ((!/\b(?:attachments?|documents?)\b/i.test(`${labelText} ${ariaText} ${containerText}`) || isCoverLetterText(`${labelText} ${ariaText} ${containerText}`)) && (isCoverLetterText(`${labelText} ${containerText} ${ariaText}`) || hasCoverLetterId)) return {
      input: fileInput,
      container,
      required: isAttachmentRequired(fileInput, container)
    };
  }
  return null;
}

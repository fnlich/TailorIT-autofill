var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getPhenomCoverLetterField", () => getPhenomCoverLetterField);
let COVER_LETTER_PATTERN = /\b(?:cover|motivation)[\s_-]*letter\b/i,
  FIELD_CONTAINER_SELECTOR = "#additionalAttachment, .row.form-group.additional-attachment-v2, .form-group, .form-field, .field, .question-item, section",
  ATTACHMENT_FILES_SELECTOR = "#cover-letter-files-div, .attachment-files, .file-placeholder";
function isCoverLetterText(text) {
  return COVER_LETTER_PATTERN.test((text || "").replace(/([a-z])([A-Z])/g, "$1 $2"))
}
function getContainerTextWithoutFiles(container) {
  let text = container.textContent || "";
  for (let fileElement of Array.from(container.querySelectorAll(ATTACHMENT_FILES_SELECTOR)))
    fileElement.textContent && (text = text.replace(fileElement.textContent, ""));
  return text
}
function isHidden(element) {
  for (let node = element; node; node = node.parentElement) {
    if (node.hasAttribute("hidden")
      || "true" === node.getAttribute("aria-hidden")
      || node.getAttribute("class")?.split(/\s+/).includes("hidden"))
      return true;
    let computedStyle = window.getComputedStyle(node);
    if ("none" === computedStyle.display || "hidden" === computedStyle.visibility) return true
  }
  return false
}
function getLabelledByElements(element) {
  return (element.getAttribute("aria-labelledby") || "")
    .split(/\s+/)
    .filter(Boolean)
    .map(labelId => document.getElementById(labelId))
    .filter(labelElement => !!labelElement)
}
function getLabelledByText(element) {
  return getLabelledByElements(element).map(labelElement => labelElement.textContent || "").join(" ")
}
function isAttachmentRequired(input, container) {
  let attachmentWrapper = input.closest(".attachment-wrapper");
  if (input.required || input.hasAttribute("required")) return true;
  for (let node = input; node; node = node.parentElement) {
    if ("true" === node.getAttribute("aria-required")) return true;
    if (node === container) break
  }
  return [
    ...Array.from(input.labels || []),
    ...getLabelledByElements(input),
    ...getLabelledByElements(container),
    ...attachmentWrapper ? getLabelledByElements(attachmentWrapper) : [],
    ...Array.from(container.querySelectorAll("label, legend"))
  ].some(labelElement => !!labelElement.querySelector(".required, .asterisk") || /\*/.test(labelElement.textContent || ""))
}
function getPhenomCoverLetterField() {
  for (let fileInput of Array.from(document.querySelectorAll('input[type="file"]'))) {
    if (!fileInput.isConnected || fileInput.disabled || fileInput.closest(".resume-upload-wrapper")) continue;
    let attachmentWrapper = fileInput.closest(".attachment-wrapper"),
      container = fileInput.closest(FIELD_CONTAINER_SELECTOR) || attachmentWrapper || fileInput.parentElement;
    if (!container
      || container === document.body
      || isHidden(attachmentWrapper || container)
      || 1 !== container.querySelectorAll('input[type="file"]').length)
      continue;
    let labels = [
        ...Array.from(fileInput.labels || []),
        ...Array.from(container.querySelectorAll("label.control-label, legend"))
      ],
      labelText = labels.map(label => label.textContent || "").join(" "),
      ariaText = [fileInput, attachmentWrapper, container]
        .filter(element => !!element)
        .map(element => `${element.getAttribute("aria-label") || ""} ${getLabelledByText(element)}`)
        .join(" "),
      containerText = getContainerTextWithoutFiles(container),
      hasCoverLetterId = [fileInput.id, fileInput.name, attachmentWrapper?.id, container.id].some(isCoverLetterText);
    if ((!/\b(?:attachments?|documents?)\b/i.test(`${labelText} ${ariaText} ${containerText}`)
        || isCoverLetterText(`${labelText} ${ariaText} ${containerText}`))
      && (isCoverLetterText(`${labelText} ${containerText} ${ariaText}`) || hasCoverLetterId))
      return {
        input: fileInput,
        container: container,
        required: isAttachmentRequired(fileInput, container)
      }
  }
  return null
}

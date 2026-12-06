var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "findUploaderInput", () => findUploaderInput),
  parcelHelpers.export(exports, "getPolymerResumeProgress", () => getPolymerResumeProgress),
  parcelHelpers.export(
    exports,
    "getPolymerCoverLetterStatus",
    () => getPolymerCoverLetterStatus
  ),
  parcelHelpers.export(exports, "simulateUserClick", () => simulateUserClick),
  parcelHelpers.export(exports, "fillTextField", () => fillTextField),
  parcelHelpers.export(exports, "fillReactSelect", () => fillReactSelect),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter);
var _delay = require("~utils/delay"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom");
let UPLOADER_LABELS = {
  resume: { field: "resume", action: "attach resume/cv" },
  "cover-letter": { field: "cover letter", action: "attach file" }
};
function hasVisibleElement(root, selector, requireText = false) {
  return Array.from(root.querySelectorAll(selector))
    .some(element => {
      if (requireText && !element.textContent?.trim()) return false;
      for (let node = element; node; node = node.parentElement) {
        if (node.hasAttribute("hidden") || "true" === node.getAttribute("aria-hidden")) return false;
        let style = window.getComputedStyle(node);
        if ("none" === style.display || "hidden" === style.visibility) return false
      }
      return true
    })
}
function isUploaderFilled(container, input) {
  if (false === input.isConnected
    || "true" === input.getAttribute("aria-invalid")
    || "true" === container.getAttribute("aria-busy")
    || hasVisibleElement(container, '[aria-busy="true"], [role="progressbar"]')
    || hasVisibleElement(
      container,
      '[role="alert"], [class*="FormLabel_Error"], [class*="FormUploader_Error"]',
      true
    ))
    return false;
  let uploadStatus = normalizeText(container.querySelector('[class*="FormUploader_UploadStatus"]')?.textContent);
  if ("attached" !== uploadStatus && "uploaded" !== uploadStatus) return false;
  let uploadButtonLabel = container.querySelector('[class*="FormUploader_UploadButtonLabel"]')?.textContent?.trim();
  return !!uploadButtonLabel
    && normalizeText(uploadButtonLabel) !== UPLOADER_LABELS.resume.action
    && ("uploaded" === uploadStatus
      || !input.disabled
        && !input.matches(":disabled")
        && input.checkValidity()
        && input.files?.length === 1
        && input.files[0].size > 0
        && input.files[0].name === uploadButtonLabel)
}
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase()
}
function findUploader(kind) {
  let uploaders = Array.from(document.querySelectorAll('div[class*="FormUploader"]'));
  for (let uploader of uploaders) {
    let fileInput = uploader.querySelector('input[type="file"]');
    if (!fileInput) continue;
    let labels = Array.from(uploader.querySelectorAll("label")),
      fieldLabel = labels.find(label => label.getAttribute("for") !== fileInput.id),
      actionLabel = labels.find(label => label.getAttribute("for") === fileInput.id),
      fieldText = normalizeText(fieldLabel?.textContent),
      actionText = normalizeText(actionLabel?.textContent),
      expectedLabels = UPLOADER_LABELS[kind];
    if (fieldText !== expectedLabels.field
      || actionText !== expectedLabels.action
        && !("resume" === kind && uploader.querySelector('[class*="FormUploader_UploadStatus"]') && actionText))
      continue;
    let requiredLabel = uploader.querySelector('[class*="FormLabel_RequiredLabel"]');
    return {
      input: fileInput,
      container: uploader,
      required: fileInput.required || normalizeText(requiredLabel?.textContent).includes("required")
    }
  }
  return null
}
function findUploaderInput(kind) {
  return findUploader(kind)?.input || null
}
function getPolymerResumeProgress() {
  let uploader = findUploader("resume");
  return uploader ? {
    required: uploader.required,
    filled: isUploaderFilled(uploader.container, uploader.input)
  } : null
}
function getPolymerCoverLetterStatus() {
  let uploader = findUploader("cover-letter");
  return uploader ? uploader.required ? "required" : "optional" : ""
}
async function simulateUserClick(element, shouldFocus = false) {
  element.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true, view: window })),
    await (0, _delay.delay)(50),
    element.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true, view: window })),
    element.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window })),
    shouldFocus && element.focus()
}
async function fillTextField(input, value) {
  let isEditable = () => input?.isConnected && !input.disabled && !input.readOnly && !input.matches(":disabled");
  if (!isEditable() || "string" != typeof value || !value.trim()) return false;
  let probe = input.cloneNode(false);
  if (probe.value = value,
    input.maxLength >= 0 && value.length > input.maxLength
      || probe.value !== value
      || !probe.checkValidity()
      || (input.focus(), await (0, _delay.delay)(100), !isEditable()))
    return false;
  let prototype = input instanceof HTMLTextAreaElement ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype,
    valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  return valueSetter ? valueSetter.call(input, value) : input.value = value,
    input.dispatchEvent(new Event("input", { bubbles: true })),
    input.dispatchEvent(new Event("change", { bubbles: true })),
    input.dispatchEvent(new Event("blur", { bubbles: true })),
    await (0, _delay.delay)(100),
    !!(isEditable() && input.value === value && input.checkValidity())
}
async function fillReactSelect(input, answer) {
  let isEnabled = () => input?.isConnected && !input.disabled && !input.matches(":disabled") && "true" !== input.getAttribute("aria-disabled"),
    targetValue = Array.isArray(answer) ? answer[0] : answer;
  if (!isEnabled() || "string" != typeof targetValue || !targetValue.trim()) return false;
  let normalizedTarget = targetValue.trim().toLowerCase(),
    control = input.closest(".form-select-ui__control"),
    isSelected = () => control?.querySelector(".form-select-ui__single-value")?.textContent?.trim().toLowerCase() === normalizedTarget;
  try {
    if (isSelected()) return true;
    await simulateUserClick(input, true),
      await (0, _delay.delay)(500);
    let menuId = input.getAttribute("aria-controls") || input.getAttribute("aria-owns"),
      visibleMenus = Array.from(document.querySelectorAll(".form-select-ui__menu")).filter(menu => menu.checkVisibility()),
      ownMenus = visibleMenus.filter(menu => control?.parentElement?.contains(menu)),
      menu = menuId
        ? document.getElementById(menuId)
        : 1 === ownMenus.length ? ownMenus[0] : 1 === visibleMenus.length ? visibleMenus[0] : null,
      matchingOptions = Array.from(menu?.querySelectorAll(".form-select-ui__option") || [])
        .filter(option => option.textContent?.trim().toLowerCase() === normalizedTarget);
    if (1 !== matchingOptions.length
      || "true" === matchingOptions[0].getAttribute("aria-disabled")
      || matchingOptions[0].classList.contains("form-select-ui__option--is-disabled"))
      return await simulateUserClick(document.body), false;
    return await simulateUserClick(matchingOptions[0]),
      await (0, _delay.delay)(300),
      !!(isEnabled() && isSelected())
  } catch {
    return false
  }
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let uploader = findUploader("resume"),
    fileInput = uploader?.input;
  if (!fileInput) {
    console.warn("[Polymer uploadResume] File input not found");
    return
  }
  try {
    await (0, _dom.uploadFiles)(
      fileInput,
      await (0, _answer.fetchPdfAsBlob)(resumeInfo),
      updateFieldRequiredStatus,
      updateFilledProgress,
      "Resume/CV",
      uploader.required
    )
  } catch (error) {
    console.error("[Polymer uploadResume] Error:", error)
  }
}
async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  let uploader = findUploader("cover-letter");
  if (!uploader) return console.warn("[Polymer uploadCoverLetter] File input not found"),
    false;
  try {
    let isUploaded = false;
    return await (0, _dom.uploadFiles)(
      uploader.input,
      await (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetter),
      updateFieldRequiredStatus,
      label => {
        updateFilledProgress(label), isUploaded = true
      },
      "Cover Letter",
      uploader.required
    ),
      isUploaded
  } catch (error) {
    return console.error("[Polymer uploadCoverLetter] Error:", error),
      false
  }
}

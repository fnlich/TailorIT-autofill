import { delay } from "../../utils/delay";
import { fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { uploadFiles } from "../../fill/methods/dom";
import { UPLOADER_LABELS } from "../../constants/sites/polymer";
function hasVisibleElement(root, selector, requireText = false) {
  return Array.from(root.querySelectorAll(selector)).some(element => {
    if (requireText && !element.textContent?.trim()) return false;
    for (let node = element; node; node = node.parentElement) {
      if (node.hasAttribute("hidden") || node.getAttribute("aria-hidden") === "true") return false;
      const style = window.getComputedStyle(node);
      if (style.display === "none" || style.visibility === "hidden") return false;
    }
    return true;
  });
}
function isUploaderFilled(container, input) {
  if (input.isConnected === false || input.getAttribute("aria-invalid") === "true" || container.getAttribute("aria-busy") === "true" || hasVisibleElement(container, '[aria-busy="true"], [role="progressbar"]') || hasVisibleElement(container, '[role="alert"], [class*="FormLabel_Error"], [class*="FormUploader_Error"]', true)) return false;
  const uploadStatus = normalizeText(container.querySelector('[class*="FormUploader_UploadStatus"]')?.textContent);
  if (uploadStatus !== "attached" && uploadStatus !== "uploaded") return false;
  const uploadButtonLabel = container.querySelector('[class*="FormUploader_UploadButtonLabel"]')?.textContent?.trim();
  return !!uploadButtonLabel && normalizeText(uploadButtonLabel) !== UPLOADER_LABELS.resume.action && (uploadStatus === "uploaded" || !input.disabled && !input.matches(":disabled") && input.checkValidity() && input.files?.length === 1 && input.files[0].size > 0 && input.files[0].name === uploadButtonLabel);
}
function normalizeText(text) {
  return (text || "").replace(/\s+/g, " ").trim().toLowerCase();
}
function findUploader(kind) {
  const uploaders = Array.from(document.querySelectorAll('div[class*="FormUploader"]'));
  for (const uploader of uploaders) {
    const fileInput = uploader.querySelector<HTMLInputElement>('input[type="file"]');
    if (!fileInput) continue;
    const labels = Array.from(uploader.querySelectorAll("label"));
    const fieldLabel = labels.find(label => label.getAttribute("for") !== fileInput.id);
    const actionLabel = labels.find(label => label.getAttribute("for") === fileInput.id);
    const fieldText = normalizeText(fieldLabel?.textContent);
    const actionText = normalizeText(actionLabel?.textContent);
    const expectedLabels = UPLOADER_LABELS[kind];
    if (fieldText !== expectedLabels.field || actionText !== expectedLabels.action && !(kind === "resume" && uploader.querySelector('[class*="FormUploader_UploadStatus"]') && actionText)) continue;
    const requiredLabel = uploader.querySelector('[class*="FormLabel_RequiredLabel"]');
    return {
      input: fileInput,
      container: uploader,
      required: fileInput.required || normalizeText(requiredLabel?.textContent).includes("required")
    };
  }
  return null;
}
export function findUploaderInput(kind) {
  return findUploader(kind)?.input || null;
}
export function getPolymerResumeProgress() {
  const uploader = findUploader("resume");
  return uploader ? {
    required: uploader.required,
    filled: isUploaderFilled(uploader.container, uploader.input)
  } : null;
}
export function getPolymerCoverLetterStatus() {
  const uploader = findUploader("cover-letter");
  return uploader ? uploader.required ? "required" : "optional" : "";
}
export async function simulateUserClick(element, shouldFocus = false) {
  element.dispatchEvent(new MouseEvent("mousedown", {
    bubbles: true,
    cancelable: true,
    view: window
  }));
  await delay(50);
  element.dispatchEvent(new MouseEvent("mouseup", {
    bubbles: true,
    cancelable: true,
    view: window
  }));
  element.dispatchEvent(new MouseEvent("click", {
    bubbles: true,
    cancelable: true,
    view: window
  }));
  if (shouldFocus) element.focus();
}
export async function fillTextField(input, value) {
  const isEditable = () => input?.isConnected && !input.disabled && !input.readOnly && !input.matches(":disabled");
  if (!isEditable() || typeof value !== "string" || !value.trim()) return false;
  const probe = input.cloneNode(false);
  probe.value = value;
  if (input.maxLength >= 0 && value.length > input.maxLength || probe.value !== value || !probe.checkValidity() || (input.focus(), await delay(100), !isEditable())) return false;
  const prototype = input instanceof HTMLTextAreaElement ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
  const valueSetter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
  if (valueSetter) valueSetter.call(input, value);else input.value = value;
  input.dispatchEvent(new Event("input", {
    bubbles: true
  }));
  input.dispatchEvent(new Event("change", {
    bubbles: true
  }));
  input.dispatchEvent(new Event("blur", {
    bubbles: true
  }));
  await delay(100);
  return !!(isEditable() && input.value === value && input.checkValidity());
}
export async function fillReactSelect(input, answer) {
  const isEnabled = () => input?.isConnected && !input.disabled && !input.matches(":disabled") && input.getAttribute("aria-disabled") !== "true";
  const targetValue = Array.isArray(answer) ? answer[0] : answer;
  if (!isEnabled() || typeof targetValue !== "string" || !targetValue.trim()) return false;
  const normalizedTarget = targetValue.trim().toLowerCase();
  const control = input.closest(".form-select-ui__control");
  const isSelected = () => control?.querySelector(".form-select-ui__single-value")?.textContent?.trim().toLowerCase() === normalizedTarget;
  try {
    if (isSelected()) return true;
    await simulateUserClick(input, true);
    await delay(500);
    const menuId = input.getAttribute("aria-controls") || input.getAttribute("aria-owns");
    const visibleMenus = Array.from(document.querySelectorAll(".form-select-ui__menu")).filter(menu => menu.checkVisibility());
    const ownMenus = visibleMenus.filter(menu => control?.parentElement?.contains(menu));
    const menu = menuId ? document.getElementById(menuId) : ownMenus.length === 1 ? ownMenus[0] : visibleMenus.length === 1 ? visibleMenus[0] : null;
    const matchingOptions = Array.from(menu?.querySelectorAll(".form-select-ui__option") || []).filter(option => option.textContent?.trim().toLowerCase() === normalizedTarget);
    if (matchingOptions.length !== 1 || matchingOptions[0].getAttribute("aria-disabled") === "true" || matchingOptions[0].classList.contains("form-select-ui__option--is-disabled")) {
      await simulateUserClick(document.body);
      return false;
    }
    await simulateUserClick(matchingOptions[0]);
    await delay(300);
    return !!(isEnabled() && isSelected());
  } catch {
    return false;
  }
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  const uploader = findUploader("resume");
  const fileInput = uploader?.input;
  if (!fileInput) {
    console.warn("[Polymer uploadResume] File input not found");
    return;
  }
  try {
    await uploadFiles(fileInput, await fetchPdfAsBlob(resumeInfo), updateFieldRequiredStatus, updateFilledProgress, "Resume/CV", uploader.required);
  } catch (error) {
    console.error("[Polymer uploadResume] Error:", error);
  }
}
export async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  const uploader = findUploader("cover-letter");
  if (!uploader) {
    console.warn("[Polymer uploadCoverLetter] File input not found");
    return false;
  }
  try {
    let isUploaded = false;
    await uploadFiles(uploader.input, await fetchCoverLetterPdfAsBlob(coverLetter), updateFieldRequiredStatus, label => {
      updateFilledProgress(label);
      isUploaded = true;
    }, "Cover Letter", uploader.required);
    return isUploaded;
  } catch (error) {
    console.error("[Polymer uploadCoverLetter] Error:", error);
    return false;
  }
}

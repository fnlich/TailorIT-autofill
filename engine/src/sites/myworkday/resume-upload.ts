import { fetchPdfAsBlob } from "../../fill/methods/answer";
import { updateCurrentField, withSkip, checkpoint, CancelledError, SkippedError } from "../../fill/methods/cancellation";
import { uploadFiles } from "../../fill/methods/dom";
import { waitForCondition } from "../../fill/methods/observer";
import { getFirstOrderedNode } from "../../core/xpath";
import { delay } from "./delay";
import { ATTACHMENTS_FILE_UPLOAD_SELECTOR, FILE_UPLOAD_ITEM_SELECTOR, APPLY_FLOW_AUTOFILL_PAGE_SELECTOR, RESUME_UPLOAD_SELECTOR, FILE_UPLOAD_ERROR_SELECTOR, FILE_INPUT_SELECTOR, MAX_DELETE_ATTEMPTS } from "../../constants/sites/myworkday";
function createUploadContainerResolver(fileInput) {
  const resumeSection = fileInput.closest('[aria-labelledby="Resume/CV-section"]');
  const attachmentsUpload = fileInput.closest(ATTACHMENTS_FILE_UPLOAD_SELECTOR);
  const autofillPage = fileInput.closest(APPLY_FLOW_AUTOFILL_PAGE_SELECTOR);
  const resumeUpload = fileInput.closest(RESUME_UPLOAD_SELECTOR);
  const initialUrl = window.location.href;
  const initialForm = fileInput.closest('form, [role="form"]');
  const inputForm = fileInput.form;
  const applyFlowPage = fileInput.closest(`[data-automation-id="applyFlowPage"], ${APPLY_FLOW_AUTOFILL_PAGE_SELECTOR}`);
  const getActiveStepText = () => document.querySelector('[data-automation-id="progressBarActiveStep"]')?.textContent?.replace(/\s+/g, " ").trim() ?? null;
  const initialStepText = getActiveStepText();
  const verifyContainer = container => {
    if (!container?.isConnected || window.location.href !== initialUrl || getActiveStepText() !== initialStepText || container.closest('form, [role="form"]') !== initialForm || initialForm && !initialForm.isConnected || inputForm && !inputForm.isConnected || applyFlowPage && (!applyFlowPage.isConnected || !applyFlowPage.contains(container))) return null;
    const containerFileInput = container.querySelector('input[type="file"]');
    return containerFileInput && containerFileInput.form !== inputForm ? null : container;
  };
  return resumeSection ? () => {
    const resumeSections = document.querySelectorAll('[aria-labelledby="Resume/CV-section"]');
    if (resumeSections.length !== 1) return null;
    const uploadContainers = resumeSections[0].querySelectorAll(ATTACHMENTS_FILE_UPLOAD_SELECTOR);
    return uploadContainers.length === 1 ? verifyContainer(uploadContainers[0]) : uploadContainers.length ? null : verifyContainer(resumeSections[0]);
  } : autofillPage ? resumeUpload && autofillPage.contains(resumeUpload) ? () => {
    if (!autofillPage.isConnected || !autofillPage.matches(APPLY_FLOW_AUTOFILL_PAGE_SELECTOR)) return null;
    const resumeUploads = autofillPage.querySelectorAll(RESUME_UPLOAD_SELECTOR);
    return resumeUploads.length === 1 && resumeUploads[0].closest(APPLY_FLOW_AUTOFILL_PAGE_SELECTOR) === autofillPage ? verifyContainer(resumeUploads[0]) : null;
  } : () => null : attachmentsUpload ? () => {
    if (attachmentsUpload.isConnected) return verifyContainer(attachmentsUpload);
    const fileUploads = document.querySelectorAll(ATTACHMENTS_FILE_UPLOAD_SELECTOR);
    return fileUploads.length === 1 ? verifyContainer(fileUploads[0]) : null;
  } : () => null;
}
function isElementVisible(element) {
  if (element.closest('[hidden], [aria-hidden="true"]')) return false;
  const computedStyle = getComputedStyle(element);
  return computedStyle.display !== "none" && computedStyle.visibility !== "hidden" && computedStyle.visibility !== "collapse" && element.getClientRects().length > 0;
}
function isInteractableControl(control) {
  return !!control?.isConnected && !control.disabled && isElementVisible(control) && !control.matches(":disabled") && !control.closest('[inert], [aria-disabled="true"]');
}
function isVisuallyHiddenLiveRegion(liveRegion) {
  if (liveRegion.getAttribute("aria-live") !== "polite" || !liveRegion.closest(FILE_UPLOAD_ITEM_SELECTOR) || liveRegion.closest(FILE_UPLOAD_ERROR_SELECTOR)) return false;
  const computedStyle = getComputedStyle(liveRegion);
  return computedStyle.position === "absolute" && computedStyle.overflow === "hidden" && computedStyle.width === "1px" && computedStyle.height === "1px" && /^rect\(\s*0px(?:\s*,?\s*0px){3}\s*\)$/.test(computedStyle.clip);
}
function getUploadState(container, fileName) {
  if (!container?.isConnected) return "pending";
  const errorNodes = container.querySelectorAll(FILE_UPLOAD_ERROR_SELECTOR);
  if (Array.from(errorNodes).some(errorNode => isElementVisible(errorNode) && (errorNode.getAttribute("data-automation-id") !== "errorMessage" || !!errorNode.textContent?.trim()))) return "rejected";
  const alerts = container.querySelectorAll('[role="alert"]');
  if (Array.from(alerts).some(alertNode => isElementVisible(alertNode) && !!alertNode.textContent?.trim() && !isVisuallyHiddenLiveRegion(alertNode))) return "rejected";
  if (container.getAttribute("aria-busy") === "true" || Array.from(container.querySelectorAll('[role="progressbar"], [aria-busy="true"], [data-automation-id="file-upload-progress"]')).some(isElementVisible)) return "pending";
  const uploadItems = container.querySelectorAll(FILE_UPLOAD_ITEM_SELECTOR);
  if (uploadItems.length !== 1) return "pending";
  const uploadItem = uploadItems[0];
  const uploadedFileName = uploadItem.querySelector('[data-automation-id="file-upload-item-name"]')?.textContent?.normalize("NFC").trim();
  const successIndicator = uploadItem.querySelector('[data-automation-id="file-upload-successful"]');
  const deleteButton = uploadItem.querySelector('[data-automation-id="delete-file"]');
  return isElementVisible(uploadItem) && uploadedFileName === fileName.normalize("NFC").trim() && successIndicator && isElementVisible(successIndicator) && isInteractableControl(deleteButton) ? "accepted" : "pending";
}
function matchesAcceptAttribute(fileInput, file) {
  const acceptedTypes = fileInput.accept.toLowerCase().split(",").map(acceptToken => acceptToken.trim()).filter(acceptToken => /^\.[a-z0-9][a-z0-9._+-]*$/.test(acceptToken) || /^(?:audio|video|image)\/\*$/.test(acceptToken) || /^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/.test(acceptToken));
  return !acceptedTypes.length || acceptedTypes.some(acceptedType => acceptedType.startsWith(".") ? file.name.toLowerCase().endsWith(acceptedType) : acceptedType.endsWith("/*") ? file.type.toLowerCase().startsWith(acceptedType.slice(0, -1)) : file.type.toLowerCase() === acceptedType);
}
export function getWorkdayResumeUploadInput() {
  const resumeInput = getFirstOrderedNode('//div[@aria-labelledby="Resume/CV-section"]//input[@type="file"]');
  if (resumeInput) return resumeInput;
  if (typeof document.querySelectorAll === "function") {
    const fileInputs = document.querySelectorAll(FILE_INPUT_SELECTOR);
    return fileInputs.length === 1 ? fileInputs[0] : null;
  }
  return document.querySelector(FILE_INPUT_SELECTOR);
}
export function hasWorkdayResumeUploadInput() {
  return !!getWorkdayResumeUploadInput();
}
export async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress, updateMissedProgress: (...args: any[]) => any = () => {}, options: Record<string, any> = {}) {
  const fileInput = getWorkdayResumeUploadInput();
  if (!fileInput) return "not-applicable";
  const resolveUploadContainer = createUploadContainerResolver(fileInput);
  const timeoutMs = options.timeoutMs ?? 15000;
  const pollIntervalMs = options.pollIntervalMs ?? 100;
  const settleMs = options.settleMs ?? 150;
  const fail = () => {
    updateMissedProgress("Resume/CV");
    return "failed";
  };
  updateFieldRequiredStatus({
    label: "Resume/CV",
    required: true
  });
  updateCurrentField("Resume/CV");
  try {
    return await withSkip(async () => {
      checkpoint();
      if (!resolveUploadContainer()) return fail();
      const dataTransfer = await fetchPdfAsBlob(resumeInfo);
      checkpoint();
      const files = Array.from(dataTransfer.files);
      if (files.length !== 1 || !(files[0].size > 0) || !matchesAcceptAttribute(fileInput, files[0])) return fail();
      const resumeFile = files[0];
      let deleteAttempts = 0;
      while (resolveUploadContainer()?.querySelector(FILE_UPLOAD_ITEM_SELECTOR)) {
        checkpoint();
        if (deleteAttempts++ >= MAX_DELETE_ATTEMPTS) return fail();
        const currentContainer = resolveUploadContainer();
        const existingItem = currentContainer?.querySelector(FILE_UPLOAD_ITEM_SELECTOR);
        const deleteButton = existingItem?.querySelector('[data-automation-id="delete-file"]');
        if (!existingItem || !isInteractableControl(deleteButton ?? null)) return fail();
        deleteButton.click();
        const isRemoved = await waitForCondition(() => {
          checkpoint();
          return !existingItem.isConnected || !resolveUploadContainer()?.contains(existingItem);
        }, {
          timeout: timeoutMs,
          interval: pollIntervalMs,
          observeTarget: document.body
        });
        if (!isRemoved) return fail();
      }
      const uploadContainer = resolveUploadContainer();
      const fileInputs = uploadContainer?.querySelectorAll('input[type="file"]');
      const uploadInput = fileInputs?.length === 1 ? fileInputs[0] : null;
      if (!uploadInput) return fail();
      checkpoint();
      const uploadResult = await uploadFiles(uploadInput, dataTransfer, updateFieldRequiredStatus, () => {}, "Resume/CV");
      checkpoint();
      if (!uploadResult || uploadResult.status !== "assigned" && uploadResult.status !== "unconfirmed" || !uploadResult.dispatched) return fail();
      let uploadState = getUploadState(resolveUploadContainer(), resumeFile.name);
      const isSettled = await waitForCondition(() => {
        checkpoint();
        uploadState = getUploadState(resolveUploadContainer(), resumeFile.name);
        return uploadState !== "pending";
      }, {
        timeout: timeoutMs,
        interval: pollIntervalMs,
        observeTarget: document.body
      });
      return isSettled && uploadState === "accepted" ? (await delay(settleMs), checkpoint(), getUploadState(resolveUploadContainer(), resumeFile.name) !== "accepted") ? fail() : (updateFilledProgress("Resume/CV"), "uploaded") : fail();
    });
  } catch (error) {
    if (error instanceof CancelledError) throw error;
    fail();
    if (error instanceof SkippedError) return "failed";
    throw error;
  } finally {
    updateCurrentField(null);
  }
}

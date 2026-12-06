var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getWorkdayResumeUploadInput",
    () => getWorkdayResumeUploadInput
  ),
  parcelHelpers.export(
    exports,
    "hasWorkdayResumeUploadInput",
    () => hasWorkdayResumeUploadInput
  ),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume);
var _answer = require("~contents/methods/answer"),
  _cancellation = require("~contents/methods/cancellation"),
  _dom = require("~contents/methods/dom"),
  _observer = require("~contents/methods/observer"),
  _xpath = require("~core/xpath"),
  _delay = require("./delay");
let ATTACHMENTS_FILE_UPLOAD_SELECTOR = '[data-automation-id="attachments-FileUpload"]',
  FILE_UPLOAD_ITEM_SELECTOR = '[data-automation-id="file-upload-item"]',
  APPLY_FLOW_AUTOFILL_PAGE_SELECTOR = '[data-automation-id="applyFlowAutoFillPage"]',
  RESUME_UPLOAD_SELECTOR = '[data-automation-id="resumeUpload"]',
  FILE_UPLOAD_ERROR_SELECTOR = '[data-automation-id="file-upload-error"], [data-automation-id="file-upload-failed"], [data-automation-id="errorMessage"]';
function createUploadContainerResolver(fileInput) {
  let resumeSection = fileInput.closest('[aria-labelledby="Resume/CV-section"]'),
    attachmentsUpload = fileInput.closest(ATTACHMENTS_FILE_UPLOAD_SELECTOR),
    autofillPage = fileInput.closest(APPLY_FLOW_AUTOFILL_PAGE_SELECTOR),
    resumeUpload = fileInput.closest(RESUME_UPLOAD_SELECTOR),
    initialUrl = window.location.href,
    initialForm = fileInput.closest('form, [role="form"]'),
    inputForm = fileInput.form,
    applyFlowPage = fileInput.closest(`[data-automation-id="applyFlowPage"], ${APPLY_FLOW_AUTOFILL_PAGE_SELECTOR}`),
    getActiveStepText = () => document.querySelector('[data-automation-id="progressBarActiveStep"]')?.textContent?.replace(
          /\s+/g,
          " "
        )
        .trim()
      ?? null,
    initialStepText = getActiveStepText(),
    verifyContainer = container => {
      if (!container?.isConnected
        || window.location.href !== initialUrl
        || getActiveStepText() !== initialStepText
        || container.closest('form, [role="form"]') !== initialForm
        || initialForm && !initialForm.isConnected
        || inputForm && !inputForm.isConnected
        || applyFlowPage && (!applyFlowPage.isConnected || !applyFlowPage.contains(container)))
        return null;
      let containerFileInput = container.querySelector('input[type="file"]');
      return containerFileInput && containerFileInput.form !== inputForm ? null : container
    };
  return resumeSection
    ? () => {
      let resumeSections = document.querySelectorAll('[aria-labelledby="Resume/CV-section"]');
      if (1 !== resumeSections.length) return null;
      let uploadContainers = resumeSections[0].querySelectorAll(ATTACHMENTS_FILE_UPLOAD_SELECTOR);
      return 1 === uploadContainers.length
        ? verifyContainer(uploadContainers[0])
        : uploadContainers.length ? null : verifyContainer(resumeSections[0])
    }
    : autofillPage
      ? resumeUpload && autofillPage.contains(resumeUpload)
        ? () => {
          if (!autofillPage.isConnected || !autofillPage.matches(APPLY_FLOW_AUTOFILL_PAGE_SELECTOR)) return null;
          let resumeUploads = autofillPage.querySelectorAll(RESUME_UPLOAD_SELECTOR);
          return 1 === resumeUploads.length && resumeUploads[0].closest(APPLY_FLOW_AUTOFILL_PAGE_SELECTOR) === autofillPage
            ? verifyContainer(resumeUploads[0])
            : null
        }
        : () => null
      : attachmentsUpload
        ? () => {
          if (attachmentsUpload.isConnected) return verifyContainer(attachmentsUpload);
          let fileUploads = document.querySelectorAll(ATTACHMENTS_FILE_UPLOAD_SELECTOR);
          return 1 === fileUploads.length ? verifyContainer(fileUploads[0]) : null
        }
        : () => null
}
function isElementVisible(element) {
  if (element.closest('[hidden], [aria-hidden="true"]')) return false;
  let computedStyle = getComputedStyle(element);
  return "none" !== computedStyle.display
    && "hidden" !== computedStyle.visibility
    && "collapse" !== computedStyle.visibility
    && element.getClientRects().length > 0
}
function isInteractableControl(control) {
  return !!control?.isConnected
    && !control.disabled
    && isElementVisible(control)
    && !control.matches(":disabled")
    && !control.closest('[inert], [aria-disabled="true"]')
}
function isVisuallyHiddenLiveRegion(liveRegion) {
  if ("polite" !== liveRegion.getAttribute("aria-live")
    || !liveRegion.closest(FILE_UPLOAD_ITEM_SELECTOR)
    || liveRegion.closest(FILE_UPLOAD_ERROR_SELECTOR)) return false;
  let computedStyle = getComputedStyle(liveRegion);
  return "absolute" === computedStyle.position
    && "hidden" === computedStyle.overflow
    && "1px" === computedStyle.width
    && "1px" === computedStyle.height
    && /^rect\(\s*0px(?:\s*,?\s*0px){3}\s*\)$/.test(computedStyle.clip)
}
function getUploadState(container, fileName) {
  if (!container?.isConnected) return "pending";
  let errorNodes = container.querySelectorAll(FILE_UPLOAD_ERROR_SELECTOR);
  if (Array.from(errorNodes)
    .some(errorNode => isElementVisible(errorNode)
      && ("errorMessage" !== errorNode.getAttribute("data-automation-id") || !!errorNode.textContent?.trim())))
    return "rejected";
  let alerts = container.querySelectorAll('[role="alert"]');
  if (Array.from(alerts)
    .some(alertNode => isElementVisible(alertNode) && !!alertNode.textContent?.trim() && !isVisuallyHiddenLiveRegion(alertNode))) return "rejected";
  if ("true" === container.getAttribute("aria-busy")
    || Array.from(container.querySelectorAll('[role="progressbar"], [aria-busy="true"], [data-automation-id="file-upload-progress"]'))
      .some(isElementVisible))
    return "pending";
  let uploadItems = container.querySelectorAll(FILE_UPLOAD_ITEM_SELECTOR);
  if (1 !== uploadItems.length) return "pending";
  let uploadItem = uploadItems[0],
    uploadedFileName = uploadItem.querySelector('[data-automation-id="file-upload-item-name"]')?.textContent?.normalize("NFC")
      .trim(),
    successIndicator = uploadItem.querySelector('[data-automation-id="file-upload-successful"]'),
    deleteButton = uploadItem.querySelector('[data-automation-id="delete-file"]');
  return isElementVisible(uploadItem)
    && uploadedFileName === fileName.normalize("NFC").trim()
    && successIndicator
    && isElementVisible(successIndicator)
    && isInteractableControl(deleteButton)
    ? "accepted"
    : "pending"
}
function matchesAcceptAttribute(fileInput, file) {
  let acceptedTypes = fileInput.accept
    .toLowerCase()
    .split(",")
    .map(acceptToken => acceptToken.trim())
    .filter(acceptToken => /^\.[a-z0-9][a-z0-9._+-]*$/.test(acceptToken)
      || /^(?:audio|video|image)\/\*$/.test(acceptToken)
      || /^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/.test(acceptToken));
  return !acceptedTypes.length
    || acceptedTypes.some(acceptedType => acceptedType.startsWith(".")
      ? file.name.toLowerCase().endsWith(acceptedType)
      : acceptedType.endsWith("/*")
        ? file.type.toLowerCase().startsWith(acceptedType.slice(0, -1))
        : file.type.toLowerCase() === acceptedType)
}
function getWorkdayResumeUploadInput() {
  let resumeInput = (0, _xpath.getFirstOrderedNode)('//div[@aria-labelledby="Resume/CV-section"]//input[@type="file"]');
  if (resumeInput) return resumeInput;
  let fileInputSelector = 'input[type="file"][data-automation-id="file-upload-input-ref"]';
  if ("function" == typeof document.querySelectorAll) {
    let fileInputs = document.querySelectorAll(fileInputSelector);
    return 1 === fileInputs.length ? fileInputs[0] : null
  }
  return document.querySelector(fileInputSelector)
}
function hasWorkdayResumeUploadInput() {
  return !!getWorkdayResumeUploadInput()
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress, updateMissedProgress = () => {}, options = {}) {
  let fileInput = getWorkdayResumeUploadInput();
  if (!fileInput) return "not-applicable";
  let resolveUploadContainer = createUploadContainerResolver(fileInput),
    timeoutMs = options.timeoutMs ?? 15e3,
    pollIntervalMs = options.pollIntervalMs ?? 100,
    settleMs = options.settleMs ?? 150,
    fail = () => (updateMissedProgress("Resume/CV"), "failed");
  updateFieldRequiredStatus({ label: "Resume/CV", required: true }),
    (0, _cancellation.updateCurrentField)("Resume/CV");
  try {
    return await (0, _cancellation.withSkip)(async() => {
      if ((0, _cancellation.checkpoint)(), !resolveUploadContainer()) return fail();
      let dataTransfer = await (0, _answer.fetchPdfAsBlob)(resumeInfo);
      (0, _cancellation.checkpoint)();
      let files = Array.from(dataTransfer.files);
      if (1 !== files.length || !(files[0].size > 0) || !matchesAcceptAttribute(fileInput, files[0])) return fail();
      let resumeFile = files[0],
        maxDeleteAttempts = 15,
        deleteAttempts = 0;
      for (; resolveUploadContainer()?.querySelector(FILE_UPLOAD_ITEM_SELECTOR);) {
        if ((0, _cancellation.checkpoint)(),
          deleteAttempts++ >= maxDeleteAttempts) return fail();
        let currentContainer = resolveUploadContainer(),
          existingItem = currentContainer?.querySelector(FILE_UPLOAD_ITEM_SELECTOR),
          deleteButton = existingItem?.querySelector('[data-automation-id="delete-file"]');
        if (!existingItem || !isInteractableControl(deleteButton ?? null)) return fail();
        deleteButton.click();
        let isRemoved = await (0, _observer.waitForCondition)(
          () => ((0, _cancellation.checkpoint)(),
            !existingItem.isConnected || !resolveUploadContainer()?.contains(existingItem)),
          { timeout: timeoutMs, interval: pollIntervalMs, observeTarget: document.body }
        );
        if (!isRemoved) return fail()
      }
      let uploadContainer = resolveUploadContainer(),
        fileInputs = uploadContainer?.querySelectorAll('input[type="file"]'),
        uploadInput = fileInputs?.length === 1 ? fileInputs[0] : null;
      if (!uploadInput) return fail();
      (0, _cancellation.checkpoint)();
      let uploadResult = await (0, _dom.uploadFiles)(
        uploadInput,
        dataTransfer,
        updateFieldRequiredStatus,
        () => {},
        "Resume/CV"
      );
      if ((0, _cancellation.checkpoint)(),
        !uploadResult || "assigned" !== uploadResult.status && "unconfirmed" !== uploadResult.status || !uploadResult.dispatched)
        return fail();
      let uploadState = getUploadState(resolveUploadContainer(), resumeFile.name),
        isSettled = await (0, _observer.waitForCondition)(
          () => ((0, _cancellation.checkpoint)(),
            uploadState = getUploadState(resolveUploadContainer(), resumeFile.name),
            "pending" !== uploadState),
          { timeout: timeoutMs, interval: pollIntervalMs, observeTarget: document.body }
        );
      return isSettled && "accepted" === uploadState
        ? (await (0, _delay.delay)(settleMs),
          (0, _cancellation.checkpoint)(),
          "accepted" !== getUploadState(resolveUploadContainer(), resumeFile.name))
          ? fail()
          : (updateFilledProgress("Resume/CV"), "uploaded")
        : fail()
    })
  } catch (error) {
    if (error instanceof _cancellation.CancelledError) throw error;
    if (fail(), error instanceof _cancellation.SkippedError) return "failed";
    throw error
  } finally {
    (0, _cancellation.updateCurrentField)(null)
  }
}

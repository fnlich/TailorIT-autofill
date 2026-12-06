var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "consumeJobScoreImportedResume",
    () => consumeJobScoreImportedResume
  ),
  parcelHelpers.export(exports, "getJobScoreResumeEntry", () => getJobScoreResumeEntry),
  parcelHelpers.export(
    exports,
    "isJobScoreResumeUploadReady",
    () => isJobScoreResumeUploadReady
  ),
  parcelHelpers.export(exports, "openJobScoreResumeFlow", () => openJobScoreResumeFlow),
  parcelHelpers.export(exports, "observeJobScoreResumeFlow", () => observeJobScoreResumeFlow);
var _cancellation = require("~contents/methods/cancellation"),
  _messaging = require("@plasmohq/messaging"),
  _answer = require("~contents/methods/answer");
let sendResumeFlowMessage = body => (0, _messaging.sendToBackground)({ name: "jobscoreResumeFlow", body: body }),
  importedResumeInfo = null;
function consumeJobScoreImportedResume() {
  let resumeInfo = importedResumeInfo;
  return importedResumeInfo = null, resumeInfo
}
function getJobScoreResumeEntry(doc = document) {
  if (doc.querySelector("#resume_document")) return null;
  let resumeLinks = Array.from(doc.querySelectorAll(".js-section-resume a#resume[href]")),
    pageUrl = new URL(doc.location.href),
    matchingLinks = resumeLinks.filter(link => {
      let linkUrl = new URL(link.href);
      return linkUrl.origin === pageUrl.origin
        && "https://careers.jobscore.com" === linkUrl.origin
        && "/apply_flow/resume_import/new" === linkUrl.pathname
        && "unregistered_apply" === linkUrl.searchParams.get("from")
        && 1 === linkUrl.searchParams.getAll("job_id").length
        && linkUrl.searchParams.get("job_id") === pageUrl.searchParams.get("job_id")
    });
  return 1 === matchingLinks.length ? matchingLinks[0] : null
}
function isJobScoreResumeUploadReady(doc = document) {
  let loadResumeForm = doc.querySelector("form#loadResume"),
    continueButton = loadResumeForm?.querySelector('button#next[type="submit"]'),
    documentInput = loadResumeForm?.querySelector('.files-list input[name="document"]');
  return !!(documentInput?.value
    && continueButton
    && !continueButton.disabled
    && continueButton.getClientRects().length
    && continueButton.textContent?.trim().toLowerCase() === "continue")
}
async function openJobScoreResumeFlow(url, resumeInfo) {
  let cancelPromise;
  let cancelSignal = (0, _cancellation.getCurrentCancelSignal)();
  if (cancelSignal?.aborted) throw Error("JobScore resume upload cancelled");
  let isCancelled = false,
    isOpened = false,
    cancelFlow = () => cancelPromise ??= sendResumeFlowMessage({ action: "cancel" }),
    handleCancel = () => {
      isCancelled = true, isOpened && cancelFlow().catch(() => {})
    },
    throwIfCancelled = () => {
      if (isCancelled || cancelSignal?.aborted) throw Error("JobScore resume upload cancelled")
    };
  cancelSignal?.addEventListener("abort", handleCancel, { once: true }),
    document.addEventListener("CancelAutoFill", handleCancel);
  try {
    throwIfCancelled();
    let openResponse = await sendResumeFlowMessage({ action: "open", url: url, resumeInfo: resumeInfo });
    if (isOpened = openResponse.ok, throwIfCancelled(), !isOpened) throw Error("JobScore resume page could not be opened");
    let deadline = Date.now() + 12e4;
    for (; Date.now() < deadline;) {
      await new Promise(resolve => setTimeout(resolve, 500)),
        throwIfCancelled();
      let statusResponse = await sendResumeFlowMessage({ action: "status" });
      if (throwIfCancelled(),
        statusResponse.ok && statusResponse.completed) return;
      if (!statusResponse.ok) throw Error("JobScore resume upload stopped")
    }
    throw Error("JobScore resume upload timed out")
  } finally {
    cancelSignal?.removeEventListener("abort", handleCancel),
      document.removeEventListener("CancelAutoFill", handleCancel),
      isOpened && await cancelFlow()
  }
}
function observeJobScoreResumeFlow(onResumeImported, shouldFinishApplication = () => true) {
  let isDisposed = false,
    isChecking = false,
    checkResumeFlow = async() => {
      if (!isDisposed && !isChecking && "complete" === document.readyState) {
        isChecking = true;
        try {
          let status = await sendResumeFlowMessage({ action: "status" });
          if (!status.ok || "child" !== status.role || status.completed || !status.resumeInfo) return;
          if (document.querySelector("form#loadResume #resume_document")) {
            let resumeDataTransfer = await (0, _answer.fetchPdfAsBlob)(status.resumeInfo);
            if (isDisposed || !(await sendResumeFlowMessage({ action: "status" })).pending) return;
            let uploadClaim = await sendResumeFlowMessage({ action: "claim", stage: "upload" });
            if (!uploadClaim.ok || isDisposed) return;
            let resumeInput = document.querySelector("form#loadResume #resume_document");
            resumeInput.files = resumeDataTransfer.files,
              resumeInput.dispatchEvent(new Event("change", { bubbles: true }));
            let uploadDeadline = Date.now() + 6e4;
            for (; !isDisposed && Date.now() < uploadDeadline && !isJobScoreResumeUploadReady();)
              await new Promise(resolve => setTimeout(resolve, 250));
            if (isDisposed || !isJobScoreResumeUploadReady()) throw Error("JobScore did not confirm the resume upload");
            (await sendResumeFlowMessage({ action: "claim", stage: "continue" })).ok
              && !isDisposed
              && document.querySelector("form#loadResume button#next").click()
          } else if (shouldFinishApplication()
            && document.querySelector("form#newApplication")
            && document.querySelector(".js-section-resume input#resume_id")?.value) {
            let applicationClaim = await sendResumeFlowMessage({ action: "claim", stage: "application" });
            if (!applicationClaim.ok || isDisposed) return;
            let finishResponse = await sendResumeFlowMessage({ action: "finish" });
            if (!finishResponse.ok || isDisposed) return;
            finishResponse.applicationUrl && history.replaceState(history.state, "", finishResponse.applicationUrl),
              importedResumeInfo = status.resumeInfo,
              await onResumeImported()
          }
        } catch (error) {
          console.warn("[JobScore][ResumeFlow] stopped", { reason: String(error) })
        } finally {
          isChecking = false
        }
      }
    },
    intervalId = window.setInterval(() => {
      checkResumeFlow()
    }, 500);
  return checkResumeFlow(),
    () => {
      isDisposed = true, window.clearInterval(intervalId)
    }
}

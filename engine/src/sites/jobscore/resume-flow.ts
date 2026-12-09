import { getCurrentCancelSignal } from "../../fill/methods/cancellation";
import { sendToBackground } from "../../platform/messaging";
import { fetchPdfAsBlob } from "../../fill/methods/answer";
const sendResumeFlowMessage = body => sendToBackground({
  name: "jobscoreResumeFlow",
  body
});
let importedResumeInfo = null;
export function consumeJobScoreImportedResume() {
  const resumeInfo = importedResumeInfo;
  importedResumeInfo = null;
  return resumeInfo;
}
export function getJobScoreResumeEntry(doc = document) {
  if (doc.querySelector("#resume_document")) return null;
  const resumeLinks = Array.from(doc.querySelectorAll<HTMLAnchorElement>(".js-section-resume a#resume[href]"));
  const pageUrl = new URL(doc.location.href);
  const matchingLinks = resumeLinks.filter(link => {
    const linkUrl = new URL(link.href);
    return linkUrl.origin === pageUrl.origin && linkUrl.origin === "https://careers.jobscore.com" && linkUrl.pathname === "/apply_flow/resume_import/new" && linkUrl.searchParams.get("from") === "unregistered_apply" && linkUrl.searchParams.getAll("job_id").length === 1 && linkUrl.searchParams.get("job_id") === pageUrl.searchParams.get("job_id");
  });
  return matchingLinks.length === 1 ? matchingLinks[0] : null;
}
export function isJobScoreResumeUploadReady(doc = document) {
  const loadResumeForm = doc.querySelector("form#loadResume");
  const continueButton = loadResumeForm?.querySelector<HTMLButtonElement>('button#next[type="submit"]');
  const documentInput = loadResumeForm?.querySelector<HTMLInputElement>('.files-list input[name="document"]');
  return !!(documentInput?.value && continueButton && !continueButton.disabled && continueButton.getClientRects().length && continueButton.textContent?.trim().toLowerCase() === "continue");
}
export async function openJobScoreResumeFlow(url, resumeInfo) {
  let cancelPromise;
  const cancelSignal = getCurrentCancelSignal();
  if (cancelSignal?.aborted) throw Error("JobScore resume upload cancelled");
  let isCancelled = false;
  let isOpened = false;
  const cancelFlow = () => cancelPromise ??= sendResumeFlowMessage({
    action: "cancel"
  });
  const handleCancel = () => {
    isCancelled = true;
    if (isOpened) cancelFlow().catch(() => {});
  };
  const throwIfCancelled = () => {
    if (isCancelled || cancelSignal?.aborted) throw Error("JobScore resume upload cancelled");
  };
  cancelSignal?.addEventListener("abort", handleCancel, {
    once: true
  });
  document.addEventListener("CancelAutoFill", handleCancel);
  try {
    throwIfCancelled();
    const openResponse = await sendResumeFlowMessage({
      action: "open",
      url,
      resumeInfo
    });
    isOpened = openResponse.ok;
    throwIfCancelled();
    if (!isOpened) throw Error("JobScore resume page could not be opened");
    const deadline = Date.now() + 120000;
    while (Date.now() < deadline) {
      await new Promise(resolve => setTimeout(resolve, 500));
      throwIfCancelled();
      const statusResponse = await sendResumeFlowMessage({
        action: "status"
      });
      throwIfCancelled();
      if (statusResponse.ok && statusResponse.completed) return;
      if (!statusResponse.ok) throw Error("JobScore resume upload stopped");
    }
    throw Error("JobScore resume upload timed out");
  } finally {
    cancelSignal?.removeEventListener("abort", handleCancel);
    document.removeEventListener("CancelAutoFill", handleCancel);
    if (isOpened) await cancelFlow();
  }
}
export function observeJobScoreResumeFlow(onResumeImported, shouldFinishApplication = () => true) {
  let isDisposed = false;
  let isChecking = false;
  const checkResumeFlow = async () => {
    if (!isDisposed && !isChecking && document.readyState === "complete") {
      isChecking = true;
      try {
        const status = await sendResumeFlowMessage({
          action: "status"
        });
        if (!status.ok || status.role !== "child" || status.completed || !status.resumeInfo) return;
        if (document.querySelector("form#loadResume #resume_document")) {
          const resumeDataTransfer = await fetchPdfAsBlob(status.resumeInfo);
          if (isDisposed || !(await sendResumeFlowMessage({
            action: "status"
          })).pending) return;
          const uploadClaim = await sendResumeFlowMessage({
            action: "claim",
            stage: "upload"
          });
          if (!uploadClaim.ok || isDisposed) return;
          const resumeInput = document.querySelector<HTMLInputElement>("form#loadResume #resume_document");
          resumeInput.files = resumeDataTransfer.files;
          resumeInput.dispatchEvent(new Event("change", {
            bubbles: true
          }));
          const uploadDeadline = Date.now() + 60000;
          while (!isDisposed && Date.now() < uploadDeadline && !isJobScoreResumeUploadReady()) await new Promise(resolve => setTimeout(resolve, 250));
          if (isDisposed || !isJobScoreResumeUploadReady()) throw Error("JobScore did not confirm the resume upload");
          if ((await sendResumeFlowMessage({
            action: "claim",
            stage: "continue"
          })).ok && !isDisposed) document.querySelector<HTMLButtonElement>("form#loadResume button#next").click();
        } else if (shouldFinishApplication() && document.querySelector("form#newApplication") && document.querySelector<HTMLInputElement>(".js-section-resume input#resume_id")?.value) {
          const applicationClaim = await sendResumeFlowMessage({
            action: "claim",
            stage: "application"
          });
          if (!applicationClaim.ok || isDisposed) return;
          const finishResponse = await sendResumeFlowMessage({
            action: "finish"
          });
          if (!finishResponse.ok || isDisposed) return;
          if (finishResponse.applicationUrl) history.replaceState(history.state, "", finishResponse.applicationUrl);
          importedResumeInfo = status.resumeInfo;
          await onResumeImported();
        }
      } catch (error) {
        console.warn("[JobScore][ResumeFlow] stopped", {
          reason: String(error)
        });
      } finally {
        isChecking = false;
      }
    }
  };
  const intervalId = window.setInterval(() => {
    checkResumeFlow();
  }, 500);
  checkResumeFlow();
  return () => {
    isDisposed = true;
    window.clearInterval(intervalId);
  };
}

import { isIcimsNativeApplicationPage } from "../core/icims-native-page";
import { isIcimsChildFrame } from "../sites/icims/child-frame";
import { getIcimsJobFrameIdentity, sameIcimsJobFrame } from "../core/icims-submit-request";
export function isVisibleIcimsNavigationFrame(frame) {
  if (!frame.isConnected || frame.closest("[hidden], [inert], noscript, .iCIMS_NoDisplay") || frame.getClientRects().length === 0) return false;
  const view = frame.ownerDocument.defaultView;
  if (!view) return false;
  for (let ancestor = frame; ancestor; ancestor = ancestor.parentElement) {
    const computedStyle = view.getComputedStyle(ancestor);
    if (computedStyle.display === "none" || computedStyle.visibility === "hidden" || computedStyle.visibility === "collapse" || computedStyle.opacity === "0") return false;
  }
  return true;
}
export function hasIcimsSubmissionBinding(pageUrl) {
  const frameIdentity = getIcimsJobFrameIdentity(pageUrl);
  const jobIds = frameIdentity?.url.searchParams.getAll("ti_id") || [];
  return !!(frameIdentity && jobIds.length === 1 && /^[A-Za-z0-9_-]{1,128}$/.test(jobIds[0]));
}
export function isIcimsSidebarSubmission(submission, frameUrls) {
  return submission.site === "icims" && typeof submission.attemptId === "string" && !!submission.attemptId && typeof submission.jobId === "string" && !!submission.jobId && frameUrls.some(frameUrl => {
    if (!sameIcimsJobFrame(frameUrl, submission.applicationUrl)) return false;
    const jobIds = new URL(frameUrl).searchParams.getAll("ti_id");
    return jobIds.length <= 1 && (!jobIds.length || jobIds[0] === submission.jobId);
  });
}
export async function requestIcimsSidebarSubmit(event, sendSubmitRequest, pageUrl, submitState) {
  if (!event.isTrusted || submitState?.active) return false;
  if (submitState) {
    submitState.active = true;
    submitState.startedAt = Date.now();
  }
  try {
    const response = await sendSubmitRequest({
      pageUrl,
      source: "sidebar",
      requestId: crypto.randomUUID(),
      requestedAt: Date.now()
    });
    if (response.success !== true) {
      const reason = typeof response.reason === "string" && /^[a-z_-]{1,64}$/.test(response.reason) ? response.reason : "unknown";
      const senderIssue = typeof response.senderIssue === "string" && /^[a-z_]{1,32}$/.test(response.senderIssue) ? response.senderIssue : undefined;
      console.warn(`[IcimsSubmit] ${JSON.stringify({
        reason,
        senderIssue
      })}`);
      if (submitState) submitState.active = false;
    } else if (response.reason === "initial_top_document_verified") console.info('[IcimsSubmit] {"reason":"initial_top_document_verified"}');
    return response.success === true;
  } catch (error) {
    if (submitState) submitState.active = false;
    throw error;
  }
}
export function dispatchIcimsContinueRequest(doc = document, win = window) {
  const message = {
    type: "tailorit:icims:continue-request",
    data: {
      fromAgent: false,
      timestamp: Date.now()
    },
    url: win.location.href
  };
  if (isIcimsNativeApplicationPage(win.location.href, doc)) {
    win.postMessage(message, {
      targetOrigin: win.location.origin
    });
    return true;
  }
  let dispatched = false;
  for (const iframe of Array.from(doc.querySelectorAll("iframe"))) if (isVisibleIcimsNavigationFrame(iframe) && iframe.contentWindow && isIcimsChildFrame(iframe.src)) {
    iframe.contentWindow.postMessage({
      ...message,
      url: iframe.src
    }, {
      targetOrigin: new URL(iframe.src).origin
    });
    dispatched = true;
  }
  return dispatched;
}

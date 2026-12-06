var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "isVisibleIcimsNavigationFrame",
    () => isVisibleIcimsNavigationFrame
  ),
  parcelHelpers.export(exports, "hasIcimsSubmissionBinding", () => hasIcimsSubmissionBinding),
  parcelHelpers.export(exports, "isIcimsSidebarSubmission", () => isIcimsSidebarSubmission),
  parcelHelpers.export(exports, "requestIcimsSidebarSubmit", () => requestIcimsSidebarSubmit),
  parcelHelpers.export(
    exports,
    "dispatchIcimsContinueRequest",
    () => dispatchIcimsContinueRequest
  );
var _icimsNativePage = require("../../core/icims-native-page"),
  _childFrame = require("../../contents/sites/icims/child-frame"),
  _icimsSubmitRequest = require("../../core/icims-submit-request");
function isVisibleIcimsNavigationFrame(frame) {
  if (!frame.isConnected
    || frame.closest("[hidden], [inert], noscript, .iCIMS_NoDisplay")
    || 0 === frame.getClientRects().length)
    return false;
  let view = frame.ownerDocument.defaultView;
  if (!view) return false;
  for (let ancestor = frame; ancestor; ancestor = ancestor.parentElement) {
    let computedStyle = view.getComputedStyle(ancestor);
    if ("none" === computedStyle.display
      || "hidden" === computedStyle.visibility
      || "collapse" === computedStyle.visibility
      || "0" === computedStyle.opacity)
      return false
  }
  return true
}
function hasIcimsSubmissionBinding(pageUrl) {
  let frameIdentity = (0, _icimsSubmitRequest.getIcimsJobFrameIdentity)(pageUrl),
    jobIds = frameIdentity?.url.searchParams.getAll("ti_id") || [];
  return !!(frameIdentity && 1 === jobIds.length && /^[A-Za-z0-9_-]{1,128}$/.test(jobIds[0]))
}
function isIcimsSidebarSubmission(submission, frameUrls) {
  return "icims" === submission.site
    && "string" == typeof submission.attemptId
    && !!submission.attemptId
    && "string" == typeof submission.jobId
    && !!submission.jobId
    && frameUrls.some(frameUrl => {
      if (!(0, _icimsSubmitRequest.sameIcimsJobFrame)(frameUrl, submission.applicationUrl)) return false;
      let jobIds = new URL(frameUrl).searchParams.getAll("ti_id");
      return jobIds.length <= 1 && (!jobIds.length || jobIds[0] === submission.jobId)
    })
}
async function requestIcimsSidebarSubmit(event, sendSubmitRequest, pageUrl, submitState) {
  if (!event.isTrusted || submitState?.active) return false;
  submitState && (submitState.active = true, submitState.startedAt = Date.now());
  try {
    let response = await sendSubmitRequest({
      pageUrl: pageUrl,
      source: "sidebar",
      requestId: crypto.randomUUID(),
      requestedAt: Date.now()
    });
    if (true !== response.success) {
      let reason = "string" == typeof response.reason && /^[a-z_-]{1,64}$/.test(response.reason) ? response.reason : "unknown",
        senderIssue = "string" == typeof response.senderIssue && /^[a-z_]{1,32}$/.test(response.senderIssue)
          ? response.senderIssue
          : undefined;
      console.warn(`[IcimsSubmit] ${JSON.stringify({ reason: reason, senderIssue: senderIssue })}`),
        submitState && (submitState.active = false)
    } else
      "initial_top_document_verified" === response.reason
        && console.info('[IcimsSubmit] {"reason":"initial_top_document_verified"}');
    return true === response.success
  } catch (error) {
    throw submitState && (submitState.active = false), error
  }
}
function dispatchIcimsContinueRequest(doc = document, win = window) {
  let message = {
    type: "tailorit:icims:continue-request",
    data: { fromAgent: false, timestamp: Date.now() },
    url: win.location.href
  };
  if ((0, _icimsNativePage.isIcimsNativeApplicationPage)(win.location.href, doc))
    return win.postMessage(message, { targetOrigin: win.location.origin }),
      true;
  let dispatched = false;
  for (let iframe of Array.from(doc.querySelectorAll("iframe")))
    isVisibleIcimsNavigationFrame(iframe)
      && iframe.contentWindow
      && (0, _childFrame.isIcimsChildFrame)(iframe.src)
      && (iframe.contentWindow.postMessage(
        { ...message, url: iframe.src },
        { targetOrigin: new URL(iframe.src).origin }
      ),
        dispatched = true);
  return dispatched
}

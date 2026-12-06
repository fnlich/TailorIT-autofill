let disposeAttributionCache;
var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "initializeAtsJobApplied", () => initializeAtsJobApplied),
  parcelHelpers.export(exports, "resumeAtsJobApplied", () => resumeAtsJobApplied),
  parcelHelpers.export(
    exports,
    "prepareIcimsProxySubmission",
    () => prepareIcimsProxySubmission2
  ),
  parcelHelpers.export(
    exports,
    "cancelIcimsProxySubmission",
    () => _atsJobAppliedClick.cancelIcimsProxySubmission
  ),
  parcelHelpers.export(
    exports,
    "subscribeToAtsSubmissionSuccess",
    () => subscribeToAtsSubmissionSuccess
  );
var _jacobsSubmissionAttribution = require("../../core/jacobs-submission-attribution"),
  _messaging = require("@plasmohq/messaging"),
  _submissionAttributionCache = require("./JobScore/submission-attribution-cache"),
  _gohireSubmissionAttribution = require("../../core/gohire-submission-attribution"),
  _comeetSubmissionAttribution = require("../../core/comeet-submission-attribution"),
  _atsJobAppliedClick = require("./ats-job-applied-click"),
  _atsSubmissionRules = require("./ats-submission-rules");
let sendAtsJobAppliedMessage = body => (0, _messaging.sendToBackground)({ name: "markAtsJobApplied", body: body });
function initializeAtsJobApplied(target) {
  let site = (0, _atsSubmissionRules.submissionSiteForTarget)(target);
  if (site && "undefined" != typeof document && "function" == typeof document.addEventListener)
    try {
      disposeAttributionCache?.(),
        disposeAttributionCache = undefined;
      let initialUrl = window.location.href,
        embeddedJobId = null,
        jobScoreCache = "jobscore" === site && window.top !== window.self
          ? (0,
            _submissionAttributionCache.createJobScoreSubmissionAttributionCache)({
            getUrl: () => window.location.href,
            resolve: url => sendAtsJobAppliedMessage({ action: "resolve-embedded", site: site, pageUrl: url })
          })
          : null;
      if (jobScoreCache) {
        let disposeCache = () => jobScoreCache.dispose();
        window.addEventListener("pagehide", disposeCache, { once: true }),
          disposeAttributionCache = () => {
            disposeCache(),
              window.removeEventListener("pagehide", disposeCache)
          }
      }
      "greenhouse" !== site && "gohire" !== site && "paycor" !== site
        || window.top === window.self
        || new URL(initialUrl).searchParams.has("ti_id")
        || sendAtsJobAppliedMessage({ action: "resolve-embedded", site: site, pageUrl: initialUrl })
          .then(response => {
            response.success && (embeddedJobId = response.jobId || null)
          })
          .catch(() => {}),
        (0, _atsJobAppliedClick.bindAtsJobAppliedClick)(document, site, sendAtsJobAppliedMessage, {
          resolveEmbeddedJobId: "comeet" === site
            ? url => _comeetSubmissionAttribution.resolveComeetSubmissionParent(url)?.jobId || null
            : "jobscore" === site
              ? url => jobScoreCache?.getJobId(url) || null
              : "greenhouse" === site || "gohire" === site || "paycor" === site
                ? url => {
                  let matchesInitialUrl = "gohire" === site ? (0, _gohireSubmissionAttribution.matchesGoHireFrameUrl)(url, initialUrl) : url === initialUrl;
                  return matchesInitialUrl ? embeddedJobId : null
                }
                : undefined
        })
    } catch {
      console.warn("[ats-applied] listener initialization failed", { site: site })
    }
}
function resumeAtsJobApplied() {
  if ("undefined" != typeof window
    && window.top === window.self
    && (0, _jacobsSubmissionAttribution.getJacobsSuccessUrlJobId)(window.location.href)) {
    sendAtsJobAppliedMessage({ action: "jacobs-url-confirm", pageUrl: window.location.href })
      .catch(() => console.warn("[ats-applied] Jacobs URL confirmation failed"));
    return
  }
  "undefined" != typeof document
    && (0, _atsJobAppliedClick.resumeAtsSubmission)(document, sendAtsJobAppliedMessage)
      .catch(() => console.warn("[ats-applied] resume failed"))
}
async function prepareIcimsProxySubmission2(doc, packetTicket) {
  if (packetTicket)
    try {
      let verifyResponse = await (0, _messaging.sendToBackground)({ name: "submitIcimsPacketLeaf", body: { stage: "verify", ...packetTicket } });
      if (verifyResponse?.success !== true || verifyResponse?.ticket?.token !== packetTicket.token) return false
    } catch {
      return false
    }
  return (0, _atsJobAppliedClick.prepareIcimsProxySubmission)(
    doc,
    sendAtsJobAppliedMessage,
    packetTicket
  )
}
function subscribeToAtsSubmissionSuccess(onSuccess) {
  let handleMessage = (message, sender) => {
    if (sender.id === chrome.runtime.id
      && message?.type === "atsSubmissionConfirmed"
      && message.event?.attemptId
      && (message.event?.site !== "icims" || undefined === sender.tab))
      try {
        onSuccess(message.event)
      } catch {
        console.warn("[ats-applied] success subscriber failed")
      }
  };
  return chrome.runtime.onMessage.addListener(handleMessage),
    () => chrome.runtime.onMessage.removeListener(handleMessage)
}

import { getJacobsSuccessUrlJobId } from "../core/jacobs-submission-attribution";
import { sendToBackground } from "../platform/messaging";
import { createJobScoreSubmissionAttributionCache } from "./jobscore/submission-attribution-cache";
import { matchesGoHireFrameUrl } from "../core/gohire-submission-attribution";
import { resolveComeetSubmissionParent } from "../core/comeet-submission-attribution";
import { bindAtsJobAppliedClick, resumeAtsSubmission, prepareIcimsProxySubmission } from "./ats-job-applied-click";
export { cancelIcimsProxySubmission } from "./ats-job-applied-click";
import { submissionSiteForTarget } from "./ats-submission-rules";
let disposeAttributionCache;
const sendAtsJobAppliedMessage = body => sendToBackground({
  name: "markAtsJobApplied",
  body
});
export function initializeAtsJobApplied(target) {
  const site = submissionSiteForTarget(target);
  if (site && typeof document !== "undefined" && typeof document.addEventListener === "function") try {
    disposeAttributionCache?.();
    disposeAttributionCache = undefined;
    const initialUrl = window.location.href;
    let embeddedJobId = null;
    const jobScoreCache = site === "jobscore" && window.top !== window.self ? createJobScoreSubmissionAttributionCache({
      getUrl: () => window.location.href,
      resolve: url => sendAtsJobAppliedMessage({
        action: "resolve-embedded",
        site,
        pageUrl: url
      })
    }) : null;
    if (jobScoreCache) {
      const disposeCache = () => jobScoreCache.dispose();
      window.addEventListener("pagehide", disposeCache, {
        once: true
      });
      disposeAttributionCache = () => {
        disposeCache();
        window.removeEventListener("pagehide", disposeCache);
      };
    }
    if (!(site !== "greenhouse" && site !== "gohire" && site !== "paycor" || window.top === window.self || new URL(initialUrl).searchParams.has("ti_id"))) sendAtsJobAppliedMessage({
      action: "resolve-embedded",
      site,
      pageUrl: initialUrl
    }).then(response => {
      if (response.success) embeddedJobId = response.jobId || null;
    }).catch(() => {});
    bindAtsJobAppliedClick(document, site, sendAtsJobAppliedMessage, {
      resolveEmbeddedJobId: site === "comeet" ? url => resolveComeetSubmissionParent(url)?.jobId || null : site === "jobscore" ? url => jobScoreCache?.getJobId(url) || null : site === "greenhouse" || site === "gohire" || site === "paycor" ? url => {
        const matchesInitialUrl = site === "gohire" ? matchesGoHireFrameUrl(url, initialUrl) : url === initialUrl;
        return matchesInitialUrl ? embeddedJobId : null;
      } : undefined
    });
  } catch {
    console.warn("[ats-applied] listener initialization failed", {
      site
    });
  }
}
export function resumeAtsJobApplied() {
  if (typeof window !== "undefined" && window.top === window.self && getJacobsSuccessUrlJobId(window.location.href)) {
    sendAtsJobAppliedMessage({
      action: "jacobs-url-confirm",
      pageUrl: window.location.href
    }).catch(() => console.warn("[ats-applied] Jacobs URL confirmation failed"));
    return;
  }
  if (typeof document !== "undefined") resumeAtsSubmission(document, sendAtsJobAppliedMessage).catch(() => console.warn("[ats-applied] resume failed"));
}
async function prepareIcimsProxySubmission2(doc, packetTicket) {
  if (packetTicket) try {
    const verifyResponse = await sendToBackground({
      name: "submitIcimsPacketLeaf",
      body: {
        stage: "verify",
        ...packetTicket
      }
    });
    if (verifyResponse?.success !== true || verifyResponse?.ticket?.token !== packetTicket.token) return false;
  } catch {
    return false;
  }
  return prepareIcimsProxySubmission(doc, sendAtsJobAppliedMessage, packetTicket);
}
export function subscribeToAtsSubmissionSuccess(onSuccess) {
  const handleMessage = (message, sender) => {
    if (sender.id === chrome.runtime.id && message?.type === "atsSubmissionConfirmed" && message.event?.attemptId && (message.event?.site !== "icims" || sender.tab === undefined)) try {
      onSuccess(message.event);
    } catch {
      console.warn("[ats-applied] success subscriber failed");
    }
  };
  chrome.runtime.onMessage.addListener(handleMessage);
  return () => chrome.runtime.onMessage.removeListener(handleMessage);
}
export { prepareIcimsProxySubmission2 as prepareIcimsProxySubmission };

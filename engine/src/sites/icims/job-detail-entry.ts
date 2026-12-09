import { readIcimsBrandedJob } from "../../core/icims-branded";
import { CLICK_PENDING_WINDOW_MS, ICIMS_JOB_DETAIL_PATH_PATTERN } from "../../constants/sites/icims";
const pendingClicksByDocument = new WeakMap();
function logEntry(reason, candidateCount = 0) {
  console.info(`[IcimsJobDetailEntry] ${JSON.stringify({
    reason,
    candidateCount
  })}`);
}
function isVisibleApplyControl(element) {
  if (element.closest('[hidden], [inert], [disabled], [aria-disabled="true"], .iCIMS_NoDisplay')) return false;
  if (typeof element.checkVisibility === "function") return element.checkVisibility({
    checkOpacity: true,
    checkVisibilityCSS: true
  });
  const computedStyle = element.ownerDocument.defaultView?.getComputedStyle(element);
  return element.getClientRects().length > 0 && computedStyle?.visibility !== "hidden" && computedStyle?.visibility !== "collapse" && computedStyle?.opacity !== "0";
}
export function proceedIcimsJobDetailToApply(doc = document, onBeforeClick, now = Date.now()) {
  let currentUrl;
  let observedClickEvent;
  try {
    currentUrl = new URL(doc.location.href);
  } catch {
    logEntry("invalid-current-url");
    return false;
  }
  const brandedJob = readIcimsBrandedJob(doc, currentUrl.href);
  const jobId = brandedJob?.jobId ?? currentUrl.pathname.match(ICIMS_JOB_DETAIL_PATH_PATTERN)?.[1];
  if (!brandedJob && !currentUrl.hostname.endsWith(".icims.com") || !jobId || currentUrl.searchParams.get("mode") === "apply" || currentUrl.searchParams.get("apply") === "yes") {
    logEntry("not-job-detail");
    return false;
  }
  const pendingClick = pendingClicksByDocument.get(doc);
  if (pendingClick && (pendingClick.clicking || pendingClick.source === currentUrl.href && now - pendingClick.startedAt >= 0 && now - pendingClick.startedAt < CLICK_PENDING_WINDOW_MS)) {
    logEntry("click-pending");
    return true;
  }
  const visibleAnchors = Array.from(doc.querySelectorAll(brandedJob ? "a#link-apply[href]" : "a.iCIMS_ApplyOnlineButton[href]")).filter(isVisibleApplyControl);
  const applyTargets = [];
  for (const anchor of visibleAnchors) try {
    const targetUrl = new URL(anchor.getAttribute("href") || "", currentUrl);
    if (brandedJob) {
      const expectedApplyUrl = new URL(brandedJob.applyUrl);
      const actualApplyUrl = new URL(targetUrl);
      expectedApplyUrl.searchParams.delete("ti_id");
      actualApplyUrl.searchParams.delete("ti_id");
      expectedApplyUrl.searchParams.sort();
      actualApplyUrl.searchParams.sort();
      if (actualApplyUrl.href !== expectedApplyUrl.href) {
        logEntry("unexpected-branded-apply-target", visibleAnchors.length);
        return false;
      }
    } else if (targetUrl.origin !== currentUrl.origin || targetUrl.pathname.match(ICIMS_JOB_DETAIL_PATH_PATTERN)?.[1] !== jobId || targetUrl.searchParams.get("mode") !== "apply" || targetUrl.searchParams.get("apply") !== "yes") {
      logEntry("unexpected-apply-target", visibleAnchors.length);
      return false;
    }
    targetUrl.searchParams.sort();
    applyTargets.push({
      anchor,
      destination: targetUrl.href
    });
  } catch {
    logEntry("invalid-apply-target", visibleAnchors.length);
    return false;
  }
  if (!applyTargets.length) {
    logEntry("no-visible-apply-control", visibleAnchors.length);
    return false;
  }
  if (new Set(applyTargets.map(({
    destination
  }) => destination)).size !== 1) {
    logEntry("ambiguous-apply-targets", applyTargets.length);
    return false;
  }
  const clickState = {
    startedAt: now,
    source: currentUrl.href,
    clicking: true
  };
  pendingClicksByDocument.set(doc, clickState);
  const handleClick = event => {
    observedClickEvent = event;
  };
  const applyAnchor = applyTargets[0].anchor;
  const view = doc.defaultView;
  let hasNavigationStarted = false;
  const handleBeforeUnload = () => {
    hasNavigationStarted = true;
  };
  view?.addEventListener("beforeunload", handleBeforeUnload, {
    once: true
  });
  applyAnchor.addEventListener?.("click", handleClick, {
    capture: true,
    once: true
  });
  try {
    if (!brandedJob) onBeforeClick?.();
    logEntry("click-apply", applyTargets.length);
    applyAnchor.click();
    console.info(`[IcimsJobDetailEntry] ${JSON.stringify({
      reason: "click-dispatched",
      observed: !!observedClickEvent,
      defaultPrevented: observedClickEvent?.defaultPrevented ?? null
    })}`);
    if (view && !brandedJob && observedClickEvent && !observedClickEvent.defaultPrevented) view.setTimeout(() => {
      view.removeEventListener("beforeunload", handleBeforeUnload);
      if (hasNavigationStarted) {
        logEntry("navigation-started");
        return;
      }
      logEntry("navigation-not-observed");
    }, 1500);else view?.removeEventListener("beforeunload", handleBeforeUnload);
  } catch (error) {
    pendingClicksByDocument.delete(doc);
    view?.removeEventListener("beforeunload", handleBeforeUnload);
    throw error;
  } finally {
    clickState.clicking = false;
    applyAnchor.removeEventListener?.("click", handleClick, true);
  }
  return true;
}

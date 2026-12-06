var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "proceedIcimsJobDetailToApply",
    () => proceedIcimsJobDetailToApply
  );
var _icimsBranded = require("../../../core/icims-branded");
let pendingClicksByDocument = new WeakMap,
  CLICK_PENDING_WINDOW_MS = 5e3,
  ICIMS_JOB_DETAIL_PATH_PATTERN = /^\/jobs\/(\d+)\/(?:[^/]+\/)?job\/?$/i;
function logEntry(reason, candidateCount = 0) {
  console.info(`[IcimsJobDetailEntry] ${JSON.stringify({ reason: reason, candidateCount: candidateCount })}`)
}
function isVisibleApplyControl(element) {
  if (element.closest('[hidden], [inert], [disabled], [aria-disabled="true"], .iCIMS_NoDisplay'))
    return false;
  if ("function" == typeof element.checkVisibility)
    return element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
  let computedStyle = element.ownerDocument.defaultView?.getComputedStyle(element);
  return element.getClientRects().length > 0
    && computedStyle?.visibility !== "hidden"
    && computedStyle?.visibility !== "collapse"
    && computedStyle?.opacity !== "0"
}
function proceedIcimsJobDetailToApply(doc = document, onBeforeClick, now = Date.now()) {
  let currentUrl, observedClickEvent;
  try {
    currentUrl = new URL(doc.location.href)
  } catch {
    return logEntry("invalid-current-url"), false
  }
  let brandedJob = (0, _icimsBranded.readIcimsBrandedJob)(doc, currentUrl.href),
    jobId = brandedJob?.jobId ?? currentUrl.pathname.match(ICIMS_JOB_DETAIL_PATH_PATTERN)?.[1];
  if (!brandedJob && !currentUrl.hostname.endsWith(".icims.com")
    || !jobId
    || "apply" === currentUrl.searchParams.get("mode")
    || "yes" === currentUrl.searchParams.get("apply"))
    return logEntry("not-job-detail"), false;
  let pendingClick = pendingClicksByDocument.get(doc);
  if (pendingClick
    && (pendingClick.clicking
      || pendingClick.source === currentUrl.href
        && now - pendingClick.startedAt >= 0
        && now - pendingClick.startedAt < CLICK_PENDING_WINDOW_MS))
    return logEntry("click-pending"), true;
  let visibleAnchors = Array.from(doc.querySelectorAll(brandedJob ? "a#link-apply[href]" : "a.iCIMS_ApplyOnlineButton[href]"))
      .filter(isVisibleApplyControl),
    applyTargets = [];
  for (let anchor of visibleAnchors)
    try {
      let targetUrl = new URL(anchor.getAttribute("href") || "", currentUrl);
      if (brandedJob) {
        let expectedApplyUrl = new URL(brandedJob.applyUrl),
          actualApplyUrl = new URL(targetUrl);
        if (expectedApplyUrl.searchParams.delete("ti_id"),
          actualApplyUrl.searchParams.delete("ti_id"),
          expectedApplyUrl.searchParams.sort(),
          actualApplyUrl.searchParams.sort(),
          actualApplyUrl.href !== expectedApplyUrl.href)
          return logEntry("unexpected-branded-apply-target", visibleAnchors.length),
            false
      } else if (targetUrl.origin !== currentUrl.origin
        || targetUrl.pathname.match(ICIMS_JOB_DETAIL_PATH_PATTERN)?.[1] !== jobId
        || "apply" !== targetUrl.searchParams.get("mode")
        || "yes" !== targetUrl.searchParams.get("apply"))
        return logEntry("unexpected-apply-target", visibleAnchors.length),
          false;
      targetUrl.searchParams.sort(),
        applyTargets.push({ anchor: anchor, destination: targetUrl.href })
    } catch {
      return logEntry("invalid-apply-target", visibleAnchors.length), false
    }
  if (!applyTargets.length) return logEntry("no-visible-apply-control", visibleAnchors.length),
    false;
  if (1 !== new Set(applyTargets.map(({ destination: destination }) => destination)).size)
    return logEntry("ambiguous-apply-targets", applyTargets.length),
      false;
  let clickState = { startedAt: now, source: currentUrl.href, clicking: true };
  pendingClicksByDocument.set(doc, clickState);
  let handleClick = event => {
      observedClickEvent = event
    },
    applyAnchor = applyTargets[0].anchor,
    view = doc.defaultView,
    hasNavigationStarted = false,
    handleBeforeUnload = () => {
      hasNavigationStarted = true
    };
  view?.addEventListener("beforeunload", handleBeforeUnload, { once: true }),
    applyAnchor.addEventListener?.("click", handleClick, { capture: true, once: true });
  try {
    brandedJob || onBeforeClick?.(),
      logEntry("click-apply", applyTargets.length),
      applyAnchor.click(),
      console.info(`[IcimsJobDetailEntry] ${JSON.stringify({
        reason: "click-dispatched",
        observed: !!observedClickEvent,
        defaultPrevented: observedClickEvent?.defaultPrevented ?? null
      })}`),
      view && !brandedJob && observedClickEvent && !observedClickEvent.defaultPrevented
        ? view.setTimeout(
          () => {
            if (view.removeEventListener("beforeunload", handleBeforeUnload),
              hasNavigationStarted) {
              logEntry("navigation-started");
              return
            }
            logEntry("navigation-not-observed")
          },
          1500
        )
        : view?.removeEventListener("beforeunload", handleBeforeUnload)
  } catch (error) {
    throw pendingClicksByDocument.delete(doc),
      view?.removeEventListener("beforeunload", handleBeforeUnload),
      error
  } finally {
    clickState.clicking = false,
      applyAnchor.removeEventListener?.("click", handleClick, true)
  }
  return true
}

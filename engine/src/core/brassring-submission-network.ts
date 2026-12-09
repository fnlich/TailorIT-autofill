import { BRASSRING_FINAL_SUBMIT_SELECTOR, BRASSRING_SUBMISSION_ARM_EVENT, BRASSRING_SUBMISSION_DISARM_EVENT, BRASSRING_SUBMISSION_RESULT_EVENT } from "../constants/core";
export { BRASSRING_FINAL_SUBMIT_SELECTOR };
const isPlainObject = value => !!value && typeof value === "object" && !Array.isArray(value);
const asNumericId = value => typeof value === "string" && /^\d+$/.test(value) ? value : null;
const isFalseFlag = value => value === false || value === "false" || value === "False";
const parseBrassringUrl = rawUrl => {
  const url = new URL(rawUrl);
  return url.protocol === "https:" && !url.port && !url.username && !url.password && /^(?:sjobs|krb-sjobs)\.brassring\.com$/.test(url.hostname) ? url : null;
};
const getSingleIdParam = (url, paramName) => {
  const values = [...url.searchParams].filter(([key]) => key.toLowerCase() === paramName).map(([, paramValue]) => paramValue);
  return values.length === 1 ? asNumericId(values[0]) : null;
};
export function parseBrassringSubmissionRequest(requestUrl, method, pageUrl, body) {
  try {
    const parsedPageUrl = parseBrassringUrl(pageUrl);
    const parsedRequestUrl = parseBrassringUrl(requestUrl);
    if (!parsedPageUrl || !parsedRequestUrl || parsedPageUrl.origin !== parsedRequestUrl.origin || method.toUpperCase() !== "POST" || parsedRequestUrl.hash || parsedRequestUrl.pathname !== "/GQWeb/SaveAndNextPage" || !/^\/TGnewUI\/Search\/home\/HomeWithPreLoad$/i.test(parsedPageUrl.pathname)) return null;
    const partnerId = getSingleIdParam(parsedPageUrl, "partnerid");
    const siteId = getSingleIdParam(parsedPageUrl, "siteid");
    const jobId = getSingleIdParam(parsedPageUrl, "jobid");
    if (!partnerId || !siteId || !jobId || getSingleIdParam(parsedRequestUrl, "partnerid") !== partnerId || getSingleIdParam(parsedRequestUrl, "siteid") !== siteId) return null;
    const payload = typeof body === "string" ? JSON.parse(body) : body;
    if (!isPlainObject(payload) || typeof payload.serializedRequest !== "string") return null;
    const serializedRequest = JSON.parse(payload.serializedRequest);
    if (!isPlainObject(serializedRequest) || serializedRequest.Submit !== true || String(serializedRequest.PreviousPageType) !== "3" || !isFalseFlag(serializedRequest.DraftMode) || !isFalseFlag(serializedRequest.WBMode) || !isFalseFlag(serializedRequest.GoingBack) || String(serializedRequest.Knockedout) !== "0" || String(serializedRequest.ClientID) !== partnerId || String(serializedRequest.SiteId) !== siteId || serializedRequest.ReqId !== jobId) return null;
    return {
      origin: parsedPageUrl.origin,
      partnerId,
      siteId,
      reqId: jobId
    };
  } catch {
    return null;
  }
}
export function parseBrassringSubmissionResponse(html, request) {
  if (!request || typeof html !== "string" || html.length > 5000000 || typeof DOMParser === "undefined") return false;
  try {
    const parsedDocument = new DOMParser().parseFromString(html, "text/html");
    const metadataInputs = parsedDocument.querySelectorAll("input#pagemetadata");
    if (metadataInputs.length !== 1 || metadataInputs[0].getAttribute("type") !== "hidden") return false;
    return validateBrassringSubmissionMetadata(JSON.parse(metadataInputs[0].getAttribute("value") || ""), request);
  } catch {
    return false;
  }
}
export function validateBrassringSubmissionMetadata(metadata, request) {
  if (!request) return false;
  try {
    if (!isPlainObject(metadata) || String(metadata.pagetype) !== "4" || metadata.partnerid !== request.partnerId || metadata.siteid !== request.siteId || metadata.reqid !== request.reqId || String(metadata.knockedout) !== "0" || !["wbpreview", "wbpagepreview", "viewSubmittedApplication", "SubmissionFailedDueToDuplicateCheck", "PartiallySubmittedDueToDuplicateCheck", "isErrorPage", "IsGeneralJobSubmission"].every(flagKey => isFalseFlag(metadata[flagKey]))) return false;
    return ["AllJobsExpired", "ExpiredJobsAndJobTitles", "wotcError"].every(errorKey => metadata[errorKey] === "" || metadata[errorKey] === null);
  } catch {
    return false;
  }
}
export function brassringSubmissionJob(pageUrl) {
  try {
    const url = parseBrassringUrl(pageUrl);
    if (!url || !/^\/TGnewUI\/Search\/home\/HomeWithPreLoad$/i.test(url.pathname)) return null;
    const partnerId = getSingleIdParam(url, "partnerid");
    const siteId = getSingleIdParam(url, "siteid");
    const jobId = getSingleIdParam(url, "jobid");
    return partnerId && siteId && jobId ? {
      origin: url.origin,
      partnerId,
      siteId,
      reqId: jobId
    } : null;
  } catch {
    return null;
  }
}
export function isSameBrassringApplicationUrl(leftUrl, rightUrl) {
  const leftJob = brassringSubmissionJob(leftUrl);
  const rightJob = brassringSubmissionJob(rightUrl);
  return !!leftJob && !!rightJob && leftJob.origin === rightJob.origin && leftJob.partnerId === rightJob.partnerId && leftJob.siteId === rightJob.siteId && leftJob.reqId === rightJob.reqId;
}
export { BRASSRING_SUBMISSION_ARM_EVENT };
export { BRASSRING_SUBMISSION_DISARM_EVENT };
export { BRASSRING_SUBMISSION_RESULT_EVENT };
export function validateBrassringSubmissionResult(result, arm, now) {
  const job = brassringSubmissionJob(arm.pageUrl);
  return !!job && isPlainObject(result) && result.attemptId === arm.attemptId && result.pageUrl === arm.pageUrl && result.origin === job.origin && result.partnerId === job.partnerId && result.siteId === job.siteId && result.reqId === job.reqId && result.pageType === 4 && typeof result.startedAt === "number" && Number.isFinite(result.startedAt) && typeof result.completedAt === "number" && Number.isFinite(result.completedAt) && result.startedAt >= arm.createdAt && result.completedAt >= result.startedAt && now >= result.completedAt && now - arm.createdAt <= 300000;
}
export function installBrassringSubmissionCapture(pageWindow) {
  const flaggedWindow = pageWindow;
  if (flaggedWindow.__jrBrassringSubmissionCapture) return;
  flaggedWindow.__jrBrassringSubmissionCapture = true;
  let lastSubmitClickAt = 0;
  let armedAttempt = null;
  let requestClaimed = false;
  pageWindow.document.addEventListener("click", event => {
    if (!event.isTrusted || event.button !== 0) return;
    const submitButton = event.composedPath().find(pathNode => pathNode instanceof pageWindow.Element && pathNode.matches(BRASSRING_FINAL_SUBMIT_SELECTOR));
    if (submitButton && !submitButton.disabled && submitButton.getAttribute("ng-if") === "page.showSubmit()") lastSubmitClickAt = Date.now();
  }, true);
  pageWindow.addEventListener(BRASSRING_SUBMISSION_ARM_EVENT, armEvent => {
    try {
      const armDetail = JSON.parse(armEvent.detail);
      if (!isPlainObject(armDetail) || !lastSubmitClickAt || Date.now() - lastSubmitClickAt > 1000 || typeof armDetail.attemptId !== "string" || !armDetail.attemptId || armDetail.attemptId.length > 128 || typeof armDetail.pageUrl !== "string" || !isSameBrassringApplicationUrl(armDetail.pageUrl, pageWindow.location.href) || typeof armDetail.createdAt !== "number" || !Number.isFinite(armDetail.createdAt) || Math.abs(Date.now() - armDetail.createdAt) > 1000) return;
      armedAttempt = {
        attemptId: armDetail.attemptId,
        pageUrl: armDetail.pageUrl,
        createdAt: armDetail.createdAt
      };
      requestClaimed = false;
    } catch {}
  });
  pageWindow.addEventListener(BRASSRING_SUBMISSION_DISARM_EVENT, disarmEvent => {
    if (disarmEvent.detail === armedAttempt?.attemptId) armedAttempt = null;
  });
  const beginCapture = (url, method, body) => {
    if (!armedAttempt || Date.now() - armedAttempt.createdAt > 300000 || !isSameBrassringApplicationUrl(armedAttempt.pageUrl, pageWindow.location.href)) return null;
    const parsedRequest = parseBrassringSubmissionRequest(new URL(url, pageWindow.location.href).href, method, armedAttempt.pageUrl, body);
    return parsedRequest ? requestClaimed ? (armedAttempt = null, null) : (requestClaimed = true, {
      arm: armedAttempt,
      request: parsedRequest,
      startedAt: Date.now(),
      url: new URL(url, pageWindow.location.href).href
    }) : null;
  };
  const completeCapture = (capture, status, responseText) => {
    if (!armedAttempt || capture.arm !== armedAttempt || !isSameBrassringApplicationUrl(armedAttempt.pageUrl, pageWindow.location.href) || status < 200 || status >= 300 || !parseBrassringSubmissionResponse(responseText, capture.request)) return;
    const result = {
      ...capture.request,
      attemptId: armedAttempt.attemptId,
      pageUrl: armedAttempt.pageUrl,
      startedAt: capture.startedAt,
      completedAt: Date.now(),
      pageType: 4
    };
    if (validateBrassringSubmissionResult(result, armedAttempt, Date.now())) {
      armedAttempt = null;
      pageWindow.dispatchEvent(new pageWindow.CustomEvent(BRASSRING_SUBMISSION_RESULT_EVENT, {
        detail: JSON.stringify(result)
      }));
    }
  };
  const originalFetch = pageWindow.fetch;
  pageWindow.fetch = function (input, init) {
    let capture = null;
    try {
      capture = beginCapture(input instanceof pageWindow.Request ? input.url : String(input), init?.method || (input instanceof pageWindow.Request ? input.method : "GET"), init?.body);
    } catch {}
    const responsePromise = originalFetch.call(this, input, init);
    if (capture) {
      const pendingCapture = capture;
      responsePromise.then(async response => {
        if (response.redirected || !response.headers.get("content-type")?.includes("text/html")) return;
        const reader = response.clone().body?.getReader();
        if (!reader) return;
        let byteCount = 0;
        let responseText = "";
        const decoder = new pageWindow.TextDecoder();
        const cancelTimer = pageWindow.setTimeout(() => {
          reader.cancel().catch(() => {});
        }, 2000);
        try {
          for (;;) {
            const {
              done,
              value: chunk
            } = await reader.read();
            if (done) break;
            if ((byteCount += chunk.byteLength) > 5000000) {
              reader.cancel().catch(() => {});
              return;
            }
            responseText += decoder.decode(chunk, {
              stream: true
            });
          }
          completeCapture(pendingCapture, response.status, responseText + decoder.decode());
        } catch {} finally {
          pageWindow.clearTimeout(cancelTimer);
          reader.releaseLock();
        }
      }).catch(() => {});
    }
    return responsePromise;
  };
  const xhrPrototype = pageWindow.XMLHttpRequest.prototype;
  const originalOpen = xhrPrototype.open;
  const originalSend = xhrPrototype.send;
  const xhrRequests = new WeakMap();
  xhrPrototype.open = function (...openArgs) {
    xhrRequests.set(this, {
      url: String(openArgs[1]),
      method: String(openArgs[0])
    });
    return originalOpen.apply(this, openArgs);
  };
  xhrPrototype.send = function (body) {
    let capture = null;
    const requestInfo = xhrRequests.get(this);
    try {
      if (requestInfo) capture = beginCapture(requestInfo.url, requestInfo.method, body);
    } catch {}
    if (capture) {
      const pendingCapture = capture;
      this.addEventListener("load", () => {
        try {
          if (this.responseURL && new URL(this.responseURL).href !== pendingCapture.url) return;
          if ((!this.responseType || this.responseType === "text") && this.getResponseHeader("content-type")?.includes("text/html")) completeCapture(pendingCapture, this.status, this.responseText);
        } catch {}
      }, {
        once: true
      });
    }
    return originalSend.call(this, body);
  };
}

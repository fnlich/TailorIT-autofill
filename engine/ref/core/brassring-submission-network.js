var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "BRASSRING_FINAL_SUBMIT_SELECTOR",
    () => BRASSRING_FINAL_SUBMIT_SELECTOR
  ),
  parcelHelpers.export(
    exports,
    "parseBrassringSubmissionRequest",
    () => parseBrassringSubmissionRequest
  ),
  parcelHelpers.export(
    exports,
    "parseBrassringSubmissionResponse",
    () => parseBrassringSubmissionResponse
  ),
  parcelHelpers.export(
    exports,
    "validateBrassringSubmissionMetadata",
    () => validateBrassringSubmissionMetadata
  ),
  parcelHelpers.export(exports, "brassringSubmissionJob", () => brassringSubmissionJob),
  parcelHelpers.export(
    exports,
    "isSameBrassringApplicationUrl",
    () => isSameBrassringApplicationUrl
  ),
  parcelHelpers.export(
    exports,
    "BRASSRING_SUBMISSION_ARM_EVENT",
    () => BRASSRING_SUBMISSION_ARM_EVENT
  ),
  parcelHelpers.export(
    exports,
    "BRASSRING_SUBMISSION_DISARM_EVENT",
    () => BRASSRING_SUBMISSION_DISARM_EVENT
  ),
  parcelHelpers.export(
    exports,
    "BRASSRING_SUBMISSION_RESULT_EVENT",
    () => BRASSRING_SUBMISSION_RESULT_EVENT
  ),
  parcelHelpers.export(
    exports,
    "validateBrassringSubmissionResult",
    () => validateBrassringSubmissionResult
  ),
  parcelHelpers.export(
    exports,
    "installBrassringSubmissionCapture",
    () => installBrassringSubmissionCapture
  );
let BRASSRING_FINAL_SUBMIT_SELECTOR = 'button#save[ng-click="page.goNext($event);"]',
  isPlainObject = value => !!value && "object" == typeof value && !Array.isArray(value),
  asNumericId = value => "string" == typeof value && /^\d+$/.test(value) ? value : null,
  isFalseFlag = value => false === value || "false" === value || "False" === value,
  parseBrassringUrl = rawUrl => {
    let url = new URL(rawUrl);
    return "https:" === url.protocol
      && !url.port
      && !url.username
      && !url.password
      && /^(?:sjobs|krb-sjobs)\.brassring\.com$/.test(url.hostname)
      ? url
      : null
  },
  getSingleIdParam = (url, paramName) => {
    let values = [...url.searchParams].filter(([key]) => key.toLowerCase() === paramName)
      .map(([, paramValue]) => paramValue);
    return 1 === values.length ? asNumericId(values[0]) : null
  };
function parseBrassringSubmissionRequest(requestUrl, method, pageUrl, body) {
  try {
    let parsedPageUrl = parseBrassringUrl(pageUrl),
      parsedRequestUrl = parseBrassringUrl(requestUrl);
    if (!parsedPageUrl
      || !parsedRequestUrl
      || parsedPageUrl.origin !== parsedRequestUrl.origin
      || "POST" !== method.toUpperCase()
      || parsedRequestUrl.hash
      || "/GQWeb/SaveAndNextPage" !== parsedRequestUrl.pathname
      || !/^\/TGnewUI\/Search\/home\/HomeWithPreLoad$/i.test(parsedPageUrl.pathname))
      return null;
    let partnerId = getSingleIdParam(parsedPageUrl, "partnerid"),
      siteId = getSingleIdParam(parsedPageUrl, "siteid"),
      jobId = getSingleIdParam(parsedPageUrl, "jobid");
    if (!partnerId
      || !siteId
      || !jobId
      || getSingleIdParam(parsedRequestUrl, "partnerid") !== partnerId
      || getSingleIdParam(parsedRequestUrl, "siteid") !== siteId) return null;
    let payload = "string" == typeof body ? JSON.parse(body) : body;
    if (!isPlainObject(payload) || "string" != typeof payload.serializedRequest) return null;
    let serializedRequest = JSON.parse(payload.serializedRequest);
    if (!isPlainObject(serializedRequest)
      || true !== serializedRequest.Submit
      || "3" !== String(serializedRequest.PreviousPageType)
      || !isFalseFlag(serializedRequest.DraftMode)
      || !isFalseFlag(serializedRequest.WBMode)
      || !isFalseFlag(serializedRequest.GoingBack)
      || "0" !== String(serializedRequest.Knockedout)
      || String(serializedRequest.ClientID) !== partnerId
      || String(serializedRequest.SiteId) !== siteId
      || serializedRequest.ReqId !== jobId)
      return null;
    return {
      origin: parsedPageUrl.origin,
      partnerId: partnerId,
      siteId: siteId,
      reqId: jobId
    }
  } catch {
    return null
  }
}
function parseBrassringSubmissionResponse(html, request) {
  if (!request || "string" != typeof html || html.length > 5e6 || "undefined" == typeof DOMParser) return false;
  try {
    let parsedDocument = new DOMParser().parseFromString(html, "text/html"),
      metadataInputs = parsedDocument.querySelectorAll("input#pagemetadata");
    if (1 !== metadataInputs.length || "hidden" !== metadataInputs[0].getAttribute("type")) return false;
    return validateBrassringSubmissionMetadata(
      JSON.parse(metadataInputs[0].getAttribute("value") || ""),
      request
    )
  } catch {
    return false
  }
}
function validateBrassringSubmissionMetadata(metadata, request) {
  if (!request) return false;
  try {
    if (!isPlainObject(metadata)
      || "4" !== String(metadata.pagetype)
      || metadata.partnerid !== request.partnerId
      || metadata.siteid !== request.siteId
      || metadata.reqid !== request.reqId
      || "0" !== String(metadata.knockedout)
      || ![
        "wbpreview", "wbpagepreview", "viewSubmittedApplication", "SubmissionFailedDueToDuplicateCheck",
        "PartiallySubmittedDueToDuplicateCheck", "isErrorPage", "IsGeneralJobSubmission"
      ].every(flagKey => isFalseFlag(metadata[flagKey])))
      return false;
    return ["AllJobsExpired", "ExpiredJobsAndJobTitles", "wotcError"].every(errorKey => "" === metadata[errorKey] || null === metadata[errorKey])
  } catch {
    return false
  }
}
function brassringSubmissionJob(pageUrl) {
  try {
    let url = parseBrassringUrl(pageUrl);
    if (!url || !/^\/TGnewUI\/Search\/home\/HomeWithPreLoad$/i.test(url.pathname)) return null;
    let partnerId = getSingleIdParam(url, "partnerid"),
      siteId = getSingleIdParam(url, "siteid"),
      jobId = getSingleIdParam(url, "jobid");
    return partnerId && siteId && jobId ? { origin: url.origin, partnerId: partnerId, siteId: siteId, reqId: jobId } : null
  } catch {
    return null
  }
}
function isSameBrassringApplicationUrl(leftUrl, rightUrl) {
  let leftJob = brassringSubmissionJob(leftUrl),
    rightJob = brassringSubmissionJob(rightUrl);
  return !!leftJob
    && !!rightJob
    && leftJob.origin === rightJob.origin
    && leftJob.partnerId === rightJob.partnerId
    && leftJob.siteId === rightJob.siteId
    && leftJob.reqId === rightJob.reqId
}
let BRASSRING_SUBMISSION_ARM_EVENT = "tailorit:brassring-submission-arm",
  BRASSRING_SUBMISSION_DISARM_EVENT = "tailorit:brassring-submission-disarm",
  BRASSRING_SUBMISSION_RESULT_EVENT = "tailorit:brassring-submission-result";
function validateBrassringSubmissionResult(result, arm, now) {
  let job = brassringSubmissionJob(arm.pageUrl);
  return !!job
    && isPlainObject(result)
    && result.attemptId === arm.attemptId
    && result.pageUrl === arm.pageUrl
    && result.origin === job.origin
    && result.partnerId === job.partnerId
    && result.siteId === job.siteId
    && result.reqId === job.reqId
    && 4 === result.pageType
    && "number" == typeof result.startedAt
    && Number.isFinite(result.startedAt)
    && "number" == typeof result.completedAt
    && Number.isFinite(result.completedAt)
    && result.startedAt >= arm.createdAt
    && result.completedAt >= result.startedAt
    && now >= result.completedAt
    && now - arm.createdAt <= 3e5
}
function installBrassringSubmissionCapture(pageWindow) {
  let flaggedWindow = pageWindow;
  if (flaggedWindow.__jrBrassringSubmissionCapture) return;
  flaggedWindow.__jrBrassringSubmissionCapture = true;
  let lastSubmitClickAt = 0,
    armedAttempt = null,
    requestClaimed = false;
  pageWindow.document.addEventListener(
    "click",
    event => {
      if (!event.isTrusted || 0 !== event.button) return;
      let submitButton = event.composedPath()
        .find(pathNode => pathNode instanceof pageWindow.Element && pathNode.matches(BRASSRING_FINAL_SUBMIT_SELECTOR));
      submitButton
        && !submitButton.disabled
        && "page.showSubmit()" === submitButton.getAttribute("ng-if")
        && (lastSubmitClickAt = Date.now())
    },
    true
  ),
    pageWindow.addEventListener(BRASSRING_SUBMISSION_ARM_EVENT, armEvent => {
      try {
        let armDetail = JSON.parse(armEvent.detail);
        if (!isPlainObject(armDetail)
          || !lastSubmitClickAt
          || Date.now() - lastSubmitClickAt > 1e3
          || "string" != typeof armDetail.attemptId
          || !armDetail.attemptId
          || armDetail.attemptId.length > 128
          || "string" != typeof armDetail.pageUrl
          || !isSameBrassringApplicationUrl(armDetail.pageUrl, pageWindow.location.href)
          || "number" != typeof armDetail.createdAt
          || !Number.isFinite(armDetail.createdAt)
          || Math.abs(Date.now() - armDetail.createdAt) > 1e3)
          return;
        armedAttempt = {
          attemptId: armDetail.attemptId,
          pageUrl: armDetail.pageUrl,
          createdAt: armDetail.createdAt
        },
          requestClaimed = false
      } catch {}
    }),
    pageWindow.addEventListener(BRASSRING_SUBMISSION_DISARM_EVENT, disarmEvent => {
      disarmEvent.detail === armedAttempt?.attemptId && (armedAttempt = null)
    });
  let beginCapture = (url, method, body) => {
      if (!armedAttempt
        || Date.now() - armedAttempt.createdAt > 3e5
        || !isSameBrassringApplicationUrl(armedAttempt.pageUrl, pageWindow.location.href)) return null;
      let parsedRequest = parseBrassringSubmissionRequest(
        new URL(url, pageWindow.location.href).href,
        method,
        armedAttempt.pageUrl,
        body
      );
      return parsedRequest
        ? requestClaimed
          ? (armedAttempt = null, null)
          : (requestClaimed = true,
            {
              arm: armedAttempt,
              request: parsedRequest,
              startedAt: Date.now(),
              url: new URL(url, pageWindow.location.href).href
            })
        : null
    },
    completeCapture = (capture, status, responseText) => {
      if (!armedAttempt
        || capture.arm !== armedAttempt
        || !isSameBrassringApplicationUrl(armedAttempt.pageUrl, pageWindow.location.href)
        || status < 200
        || status >= 300
        || !parseBrassringSubmissionResponse(responseText, capture.request)) return;
      let result = {
        ...capture.request,
        attemptId: armedAttempt.attemptId,
        pageUrl: armedAttempt.pageUrl,
        startedAt: capture.startedAt,
        completedAt: Date.now(),
        pageType: 4
      };
      validateBrassringSubmissionResult(result, armedAttempt, Date.now())
        && (armedAttempt = null,
          pageWindow.dispatchEvent(new pageWindow.CustomEvent(
            BRASSRING_SUBMISSION_RESULT_EVENT,
            { detail: JSON.stringify(result) }
          )))
    },
    originalFetch = pageWindow.fetch;
  pageWindow.fetch = function (input, init) {
    let capture = null;
    try {
      capture = beginCapture(
        input instanceof pageWindow.Request ? input.url : String(input),
        init?.method || (input instanceof pageWindow.Request ? input.method : "GET"),
        init?.body
      )
    } catch {}
    let responsePromise = originalFetch.call(this, input, init);
    if (capture) {
      let pendingCapture = capture;
      responsePromise.then(async response => {
          if (response.redirected || !response.headers.get("content-type")?.includes("text/html")) return;
          let reader = response.clone().body?.getReader();
          if (!reader) return;
          let byteCount = 0,
            responseText = "",
            decoder = new pageWindow.TextDecoder,
            cancelTimer = pageWindow.setTimeout(() => {
              reader.cancel().catch(() => {})
            }, 2e3);
          try {
            for (;;) {
              let{ done: done, value: chunk } = await reader.read();
              if (done) break;
              if ((byteCount += chunk.byteLength) > 5e6) {
                reader.cancel().catch(() => {});
                return
              }
              responseText += decoder.decode(chunk, { stream: true })
            }
            completeCapture(pendingCapture, response.status, responseText + decoder.decode())
          } catch {} finally {
            pageWindow.clearTimeout(cancelTimer), reader.releaseLock()
          }
        })
        .catch(() => {})
    }
    return responsePromise
  };
  let xhrPrototype = pageWindow.XMLHttpRequest.prototype,
    originalOpen = xhrPrototype.open,
    originalSend = xhrPrototype.send,
    xhrRequests = new WeakMap;
  xhrPrototype.open = function (...openArgs) {
    return xhrRequests.set(this, { url: String(openArgs[1]), method: String(openArgs[0]) }),
      originalOpen.apply(this, openArgs)
  },
    xhrPrototype.send = function (body) {
      let capture = null, requestInfo = xhrRequests.get(this);
      try {
        requestInfo && (capture = beginCapture(requestInfo.url, requestInfo.method, body))
      } catch {}
      if (capture) {
        let pendingCapture = capture;
        this.addEventListener(
          "load",
          () => {
            try {
              if (this.responseURL && new URL(this.responseURL).href !== pendingCapture.url) return;
              (!this.responseType || "text" === this.responseType)
                && this.getResponseHeader("content-type")?.includes("text/html")
                && completeCapture(pendingCapture, this.status, this.responseText)
            } catch {}
          },
          { once: true }
        )
      }
      return originalSend.call(this, body)
    }
}

var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "CLEARCOMPANY_SUBMISSION_ARM_EVENT",
    () => CLEARCOMPANY_SUBMISSION_ARM_EVENT
  ),
  parcelHelpers.export(
    exports,
    "CLEARCOMPANY_SUBMISSION_RESULT_EVENT",
    () => CLEARCOMPANY_SUBMISSION_RESULT_EVENT
  ),
  parcelHelpers.export(
    exports,
    "CLEARCOMPANY_SUBMISSION_DISARM_EVENT",
    () => CLEARCOMPANY_SUBMISSION_DISARM_EVENT
  ),
  parcelHelpers.export(exports, "clearcompanyJobId", () => clearcompanyJobId),
  parcelHelpers.export(
    exports,
    "matchesClearcompanyCapturePage",
    () => matchesClearcompanyCapturePage
  ),
  parcelHelpers.export(
    exports,
    "parseClearcompanySubmissionRequest",
    () => parseClearcompanySubmissionRequest
  ),
  parcelHelpers.export(
    exports,
    "isSuccessfulClearcompanySubmission",
    () => isSuccessfulClearcompanySubmission
  ),
  parcelHelpers.export(
    exports,
    "validateClearcompanySubmissionResult",
    () => validateClearcompanySubmissionResult
  ),
  parcelHelpers.export(
    exports,
    "installClearcompanySubmissionCapture",
    () => installClearcompanySubmissionCapture
  );
let CLEARCOMPANY_SUBMISSION_ARM_EVENT = "tailorit:clearcompany-submission-arm",
  CLEARCOMPANY_SUBMISSION_RESULT_EVENT = "tailorit:clearcompany-submission-result",
  CLEARCOMPANY_SUBMISSION_DISARM_EVENT = "tailorit:clearcompany-submission-disarm",
  UUID_PATTERN = "[a-fA-F0-9]{8}(?:-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}",
  SUBMIT_RESPONSE_PATH_PATTERN = RegExp(`^/api/v1/careers/apply/form/(${UUID_PATTERN})/(${UUID_PATTERN})/responses/(${UUID_PATTERN})$`),
  COMPLETED_MESSAGE_PATH_PATTERN = RegExp(`^/api/v1/careers/apply/form/(${UUID_PATTERN})/message/completedMessage/[a-z]{2}(?:-[A-Za-z]{2})?$`),
  isPlainObject = value => !!value && "object" == typeof value && !Array.isArray(value);
function clearcompanyJobId(pageUrl) {
  try {
    let url = new URL(pageUrl);
    if ("https:" !== url.protocol
      || url.port
      || url.username
      || url.password
      || !/^[a-z0-9-]+\.clearcompany\.com$/.test(url.hostname))
      return null;
    return url.pathname.match(RegExp(`^/careers/jobs/(${UUID_PATTERN})/apply(?:/${UUID_PATTERN})?(?:/\\d+)?/?$`))?.[1]
      || null
  } catch {
    return null
  }
}
function matchesClearcompanyCapturePage(armedUrl, currentUrl) {
  try {
    let armedPageUrl = new URL(armedUrl),
      currentPageUrl = new URL(currentUrl);
    if (!clearcompanyJobId(armedUrl) || !clearcompanyJobId(currentUrl)) return false;
    let armedJrIds = armedPageUrl.searchParams.getAll("ti_id"),
      currentJrIds = currentPageUrl.searchParams.getAll("ti_id");
    if (armedJrIds.length > 1
      || currentJrIds.length > 1
      || 1 === armedJrIds.length && (!armedJrIds[0].trim() || armedJrIds[0] !== armedJrIds[0].trim())
      || currentJrIds.length && (1 !== armedJrIds.length || currentJrIds[0] !== armedJrIds[0]))
      return false;
    return armedPageUrl.searchParams.delete("ti_id"),
      currentPageUrl.searchParams.delete("ti_id"),
      armedPageUrl.href === currentPageUrl.href
  } catch {
    return false
  }
}
function parseClearcompanySubmissionRequest(requestUrl, method, pageUrl) {
  try {
    let reqId = clearcompanyJobId(pageUrl);
    if (!reqId) return null;
    let parsedPageUrl = new URL(pageUrl),
      parsedRequestUrl = new URL(requestUrl, parsedPageUrl);
    if (parsedRequestUrl.origin !== parsedPageUrl.origin
      || parsedRequestUrl.username
      || parsedRequestUrl.password
      || parsedRequestUrl.hash) return null;
    let responsePathMatch = parsedRequestUrl.pathname.match(SUBMIT_RESPONSE_PATH_PATTERN);
    if ("POST" === method.toUpperCase() && responsePathMatch) {
      let allowedPostParams = new Set(["isInternalEdit", "advanceToEnd", "pageNumber"]);
      if ([...parsedRequestUrl.searchParams.keys()].some(paramKey => !allowedPostParams.has(paramKey) || 1 !== parsedRequestUrl.searchParams.getAll(paramKey).length)
        || "false" !== parsedRequestUrl.searchParams.get("isInternalEdit")
        || "false" !== parsedRequestUrl.searchParams.get("advanceToEnd")
        || parsedRequestUrl.searchParams.has("pageNumber")
          && !/^\d+$/.test(parsedRequestUrl.searchParams.get("pageNumber")))
        return null;
      return {
        kind: "post",
        formId: responsePathMatch[1],
        reqId: reqId,
        path: parsedRequestUrl.pathname + parsedRequestUrl.search,
        candidateId: responsePathMatch[3]
      }
    }
    let messagePathMatch = parsedRequestUrl.pathname.match(COMPLETED_MESSAGE_PATH_PATTERN);
    if ("GET" !== method.toUpperCase() || !messagePathMatch) return null;
    let allowedMessageParams = new Set(["reqId", "candidateId", "_"]);
    if ([...parsedRequestUrl.searchParams.keys()].some(paramKey => !allowedMessageParams.has(paramKey) || 1 !== parsedRequestUrl.searchParams.getAll(paramKey).length)
      || parsedRequestUrl.searchParams.get("reqId") !== reqId
      || parsedRequestUrl.searchParams.has("_") && !/^\d+$/.test(parsedRequestUrl.searchParams.get("_")))
      return null;
    let candidateId = parsedRequestUrl.searchParams.get("candidateId");
    if (null !== candidateId && !RegExp(`^${UUID_PATTERN}$`).test(candidateId)) return null;
    return {
      kind: "message",
      formId: messagePathMatch[1],
      reqId: reqId,
      path: parsedRequestUrl.pathname + parsedRequestUrl.search,
      candidateId: candidateId
    }
  } catch {
    return null
  }
}
function isSuccessfulClearcompanySubmission(status, body) {
  return 200 === status
    && isPlainObject(body)
    && "WorkflowEnded" === body.ResponseType
    && !("error" in body)
    && !("errors" in body)
    && (!Array.isArray(body.DataValidationErrors) || 0 === body.DataValidationErrors.length)
}
function validateClearcompanySubmissionResult(result, arm, now) {
  if (!isPlainObject(result)
    || !arm.attemptId
    || result.attemptId !== arm.attemptId
    || result.pageUrl !== arm.pageUrl
    || result.reqId !== clearcompanyJobId(arm.pageUrl)
    || "string" != typeof result.formId
    || !RegExp(`^${UUID_PATTERN}$`).test(result.formId)
    || 200 !== result.status
    || "WorkflowEnded" !== result.responseType)
    return false;
  let timestamps = [
    arm.createdAt,
    result.postStartedAt,
    result.postCompletedAt,
    result.messageStartedAt,
    result.completedAt,
    now
  ];
  return timestamps.every(timestamp => "number" == typeof timestamp && Number.isFinite(timestamp))
    && timestamps.every((timestamp, index) => 0 === index || Number(timestamp) >= Number(timestamps[index - 1]))
    && now - arm.createdAt <= 3e5
}
function installClearcompanySubmissionCapture(pageWindow) {
  let flaggedWindow = pageWindow;
  if (flaggedWindow.__jrClearcompanyCapture) return;
  flaggedWindow.__jrClearcompanyCapture = true;
  let armedAttempt = null,
    lastSubmitClickAt = 0,
    postCapture = null,
    messageCapture = null;
  pageWindow.document.addEventListener(
    "click",
    event => {
      if (!event.isTrusted || 0 !== event.button) return;
      let submitButton = event.composedPath()
        .find(pathNode => pathNode instanceof pageWindow.Element
          && pathNode.matches('form.section-form button.submit-button[type="submit"][data-localized-key="forms.application.submit"]'));
      submitButton && !submitButton.disabled && (lastSubmitClickAt = Date.now())
    },
    true
  ),
    pageWindow.addEventListener(CLEARCOMPANY_SUBMISSION_ARM_EVENT, armEvent => {
      try {
        let armDetail = JSON.parse(armEvent.detail);
        if (!isPlainObject(armDetail)
          || !lastSubmitClickAt
          || Date.now() - lastSubmitClickAt > 1e3
          || "string" != typeof armDetail.attemptId
          || !armDetail.attemptId
          || armDetail.attemptId.length > 128
          || "string" != typeof armDetail.pageUrl
          || !matchesClearcompanyCapturePage(armDetail.pageUrl, pageWindow.location.href)
          || !clearcompanyJobId(armDetail.pageUrl)
          || "number" != typeof armDetail.createdAt
          || !Number.isFinite(armDetail.createdAt)
          || Math.abs(Date.now() - armDetail.createdAt) > 1e3)
          return;
        armedAttempt = {
          attemptId: armDetail.attemptId,
          pageUrl: armDetail.pageUrl,
          createdAt: armDetail.createdAt
        },
          postCapture = messageCapture = null
      } catch {}
    }),
    pageWindow.addEventListener(CLEARCOMPANY_SUBMISSION_DISARM_EVENT, disarmEvent => {
      disarmEvent.detail === armedAttempt?.attemptId && (armedAttempt = null, postCapture = messageCapture = null)
    });
  let beginCapture = (url, method) => {
      if (!armedAttempt
        || Date.now() - armedAttempt.createdAt > 3e5
        || !matchesClearcompanyCapturePage(armedAttempt.pageUrl, pageWindow.location.href)) return null;
      let parsedRequest = parseClearcompanySubmissionRequest(url, method, armedAttempt.pageUrl);
      if (!parsedRequest) return null;
      let capture = { ...parsedRequest, arm: armedAttempt, startedAt: Date.now() };
      if ("post" === capture.kind) {
        if (postCapture) return armedAttempt = null, postCapture = messageCapture = null, null;
        postCapture = capture
      } else {
        if (!postCapture
          || capture.formId !== postCapture.formId
          || capture.candidateId && capture.candidateId !== postCapture.candidateId
          || !postCapture.responseAt
          || capture.startedAt < postCapture.responseAt
          || messageCapture)
          return null;
        messageCapture = capture
      }
      return capture
    },
    dispatchResultIfComplete = () => {
      if (!armedAttempt
        || !postCapture?.success
        || !messageCapture?.success
        || postCapture.arm !== armedAttempt
        || messageCapture.arm !== armedAttempt
        || !postCapture.responseAt
        || !messageCapture.responseAt)
        return;
      let result = {
        attemptId: armedAttempt.attemptId,
        pageUrl: armedAttempt.pageUrl,
        formId: postCapture.formId,
        reqId: postCapture.reqId,
        postStartedAt: postCapture.startedAt,
        postCompletedAt: postCapture.responseAt,
        messageStartedAt: messageCapture.startedAt,
        completedAt: messageCapture.responseAt,
        status: 200,
        responseType: "WorkflowEnded"
      };
      validateClearcompanySubmissionResult(result, armedAttempt, Date.now())
        && (armedAttempt = null,
          postCapture = messageCapture = null,
          pageWindow.dispatchEvent(new pageWindow.CustomEvent(
            CLEARCOMPANY_SUBMISSION_RESULT_EVENT,
            { detail: JSON.stringify(result) }
          )))
    },
    recordResponse = (capture, status, body) => {
      !(capture.arm !== armedAttempt || !armedAttempt || Date.now() - armedAttempt.createdAt > 3e5)
        && matchesClearcompanyCapturePage(armedAttempt.pageUrl, pageWindow.location.href)
        && (capture.success = "post" === capture.kind ? isSuccessfulClearcompanySubmission(status, body) : 200 === status,
          dispatchResultIfComplete())
    },
    readJsonBody = async response => {
      let reader = response.body?.getReader();
      if (!reader) return null;
      let timedOut = false,
        byteCount = 0,
        responseText = "",
        cancelTimer = pageWindow.setTimeout(() => {
          timedOut = true, reader.cancel().catch(() => {})
        }, 2e3),
        decoder = new pageWindow.TextDecoder;
      try {
        for (;;) {
          let{ done: done, value: chunk } = await reader.read();
          if (done) break;
          if ((byteCount += chunk.byteLength) > 65536) return reader.cancel().catch(() => {}), null;
          responseText += decoder.decode(chunk, { stream: true })
        }
        return timedOut ? null : JSON.parse(responseText + decoder.decode())
      } catch {
        return null
      } finally {
        pageWindow.clearTimeout(cancelTimer), reader.releaseLock()
      }
    },
    originalFetch = pageWindow.fetch;
  pageWindow.fetch = function (input, init) {
    let capture = null;
    try {
      capture = beginCapture(
        input instanceof pageWindow.Request ? input.url : String(input),
        init?.method || (input instanceof pageWindow.Request ? input.method : "GET")
      )
    } catch {}
    let responsePromise = originalFetch.call(this, input, init);
    if (!capture) return responsePromise;
    let pendingCapture = capture;
    return responsePromise.then(response => {
      pendingCapture.responseAt = Date.now();
      try {
        let responseRequest = parseClearcompanySubmissionRequest(
          response.url,
          "post" === pendingCapture.kind ? "POST" : "GET",
          pendingCapture.arm.pageUrl
        );
        if (response.redirected || responseRequest?.path !== pendingCapture.path) return response;
        "message" === pendingCapture.kind
          ? recordResponse(pendingCapture, response.status, null)
          : readJsonBody(response.clone())
            .then(responseBody => recordResponse(pendingCapture, response.status, responseBody))
            .catch(() => {})
      } catch {}
      return response
    })
  };
  let xhrPrototype = pageWindow.XMLHttpRequest.prototype,
    originalOpen = xhrPrototype.open,
    originalSend = xhrPrototype.send,
    xhrRequests = new WeakMap;
  xhrPrototype.open = function (...openArgs) {
    try {
      xhrRequests.set(this, { url: String(openArgs[1]), method: String(openArgs[0]) })
    } catch {
      xhrRequests.delete(this)
    }
    return Reflect.apply(originalOpen, this, openArgs)
  },
    xhrPrototype.send = function (...sendArgs) {
      let requestInfo = xhrRequests.get(this),
        capture = requestInfo ? beginCapture(requestInfo.url, requestInfo.method) : null;
      if (capture) {
        let handleReadyStateChange = () => {
          if (4 === this.readyState) {
            this.removeEventListener("readystatechange", handleReadyStateChange, true),
              capture.responseAt = Date.now();
            try {
              let responseRequest = parseClearcompanySubmissionRequest(
                this.responseURL,
                "post" === capture.kind ? "POST" : "GET",
                capture.arm.pageUrl
              );
              if (responseRequest?.path !== capture.path) return;
              let responseBody = "message" === capture.kind
                ? null
                : "json" === this.responseType
                  ? this.response
                  : (!this.responseType || "text" === this.responseType) && this.responseText.length <= 65536
                    ? JSON.parse(this.responseText)
                    : null;
              recordResponse(capture, this.status, responseBody)
            } catch {
              recordResponse(capture, this.status, null)
            }
          }
        };
        this.addEventListener("readystatechange", handleReadyStateChange, true)
      }
      return Reflect.apply(originalSend, this, sendArgs)
    }
}

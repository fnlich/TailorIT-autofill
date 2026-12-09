import { CLEARCOMPANY_SUBMISSION_ARM_EVENT, CLEARCOMPANY_SUBMISSION_RESULT_EVENT, CLEARCOMPANY_SUBMISSION_DISARM_EVENT, UUID_PATTERN, SUBMIT_RESPONSE_PATH_PATTERN, COMPLETED_MESSAGE_PATH_PATTERN, ALLOWED_POST_PARAMS, ALLOWED_MESSAGE_PARAMS } from "../constants/core";
export { CLEARCOMPANY_SUBMISSION_ARM_EVENT };
export { CLEARCOMPANY_SUBMISSION_RESULT_EVENT };
export { CLEARCOMPANY_SUBMISSION_DISARM_EVENT };
const isPlainObject = value => !!value && typeof value === "object" && !Array.isArray(value);
export function clearcompanyJobId(pageUrl) {
  try {
    const url = new URL(pageUrl);
    if (url.protocol !== "https:" || url.port || url.username || url.password || !/^[a-z0-9-]+\.clearcompany\.com$/.test(url.hostname)) return null;
    return url.pathname.match(RegExp(`^/careers/jobs/(${UUID_PATTERN})/apply(?:/${UUID_PATTERN})?(?:/\\d+)?/?$`))?.[1] || null;
  } catch {
    return null;
  }
}
export function matchesClearcompanyCapturePage(armedUrl, currentUrl) {
  try {
    const armedPageUrl = new URL(armedUrl);
    const currentPageUrl = new URL(currentUrl);
    if (!clearcompanyJobId(armedUrl) || !clearcompanyJobId(currentUrl)) return false;
    const armedJrIds = armedPageUrl.searchParams.getAll("ti_id");
    const currentJrIds = currentPageUrl.searchParams.getAll("ti_id");
    if (armedJrIds.length > 1 || currentJrIds.length > 1 || armedJrIds.length === 1 && (!armedJrIds[0].trim() || armedJrIds[0] !== armedJrIds[0].trim()) || currentJrIds.length && (armedJrIds.length !== 1 || currentJrIds[0] !== armedJrIds[0])) return false;
    armedPageUrl.searchParams.delete("ti_id");
    currentPageUrl.searchParams.delete("ti_id");
    return armedPageUrl.href === currentPageUrl.href;
  } catch {
    return false;
  }
}
export function parseClearcompanySubmissionRequest(requestUrl, method, pageUrl) {
  try {
    const reqId = clearcompanyJobId(pageUrl);
    if (!reqId) return null;
    const parsedPageUrl = new URL(pageUrl);
    const parsedRequestUrl = new URL(requestUrl, parsedPageUrl);
    if (parsedRequestUrl.origin !== parsedPageUrl.origin || parsedRequestUrl.username || parsedRequestUrl.password || parsedRequestUrl.hash) return null;
    const responsePathMatch = parsedRequestUrl.pathname.match(SUBMIT_RESPONSE_PATH_PATTERN);
    if (method.toUpperCase() === "POST" && responsePathMatch) {
      if ([...parsedRequestUrl.searchParams.keys()].some(paramKey => !ALLOWED_POST_PARAMS.has(paramKey) || parsedRequestUrl.searchParams.getAll(paramKey).length !== 1) || parsedRequestUrl.searchParams.get("isInternalEdit") !== "false" || parsedRequestUrl.searchParams.get("advanceToEnd") !== "false" || parsedRequestUrl.searchParams.has("pageNumber") && !/^\d+$/.test(parsedRequestUrl.searchParams.get("pageNumber"))) return null;
      return {
        kind: "post",
        formId: responsePathMatch[1],
        reqId,
        path: parsedRequestUrl.pathname + parsedRequestUrl.search,
        candidateId: responsePathMatch[3]
      };
    }
    const messagePathMatch = parsedRequestUrl.pathname.match(COMPLETED_MESSAGE_PATH_PATTERN);
    if (method.toUpperCase() !== "GET" || !messagePathMatch) return null;
    if ([...parsedRequestUrl.searchParams.keys()].some(paramKey => !ALLOWED_MESSAGE_PARAMS.has(paramKey) || parsedRequestUrl.searchParams.getAll(paramKey).length !== 1) || parsedRequestUrl.searchParams.get("reqId") !== reqId || parsedRequestUrl.searchParams.has("_") && !/^\d+$/.test(parsedRequestUrl.searchParams.get("_"))) return null;
    const candidateId = parsedRequestUrl.searchParams.get("candidateId");
    if (candidateId !== null && !RegExp(`^${UUID_PATTERN}$`).test(candidateId)) return null;
    return {
      kind: "message",
      formId: messagePathMatch[1],
      reqId,
      path: parsedRequestUrl.pathname + parsedRequestUrl.search,
      candidateId
    };
  } catch {
    return null;
  }
}
export function isSuccessfulClearcompanySubmission(status, body) {
  return status === 200 && isPlainObject(body) && body.ResponseType === "WorkflowEnded" && !("error" in body) && !("errors" in body) && (!Array.isArray(body.DataValidationErrors) || body.DataValidationErrors.length === 0);
}
export function validateClearcompanySubmissionResult(result, arm, now) {
  if (!isPlainObject(result) || !arm.attemptId || result.attemptId !== arm.attemptId || result.pageUrl !== arm.pageUrl || result.reqId !== clearcompanyJobId(arm.pageUrl) || typeof result.formId !== "string" || !RegExp(`^${UUID_PATTERN}$`).test(result.formId) || result.status !== 200 || result.responseType !== "WorkflowEnded") return false;
  const timestamps = [arm.createdAt, result.postStartedAt, result.postCompletedAt, result.messageStartedAt, result.completedAt, now];
  return timestamps.every(timestamp => typeof timestamp === "number" && Number.isFinite(timestamp)) && timestamps.every((timestamp, index) => index === 0 || Number(timestamp) >= Number(timestamps[index - 1])) && now - arm.createdAt <= 300000;
}
export function installClearcompanySubmissionCapture(pageWindow) {
  const flaggedWindow = pageWindow;
  if (flaggedWindow.__jrClearcompanyCapture) return;
  flaggedWindow.__jrClearcompanyCapture = true;
  let armedAttempt = null;
  let lastSubmitClickAt = 0;
  let postCapture = null;
  let messageCapture = null;
  pageWindow.document.addEventListener("click", event => {
    if (!event.isTrusted || event.button !== 0) return;
    const submitButton = event.composedPath().find(pathNode => pathNode instanceof pageWindow.Element && pathNode.matches('form.section-form button.submit-button[type="submit"][data-localized-key="forms.application.submit"]'));
    if (submitButton && !submitButton.disabled) lastSubmitClickAt = Date.now();
  }, true);
  pageWindow.addEventListener(CLEARCOMPANY_SUBMISSION_ARM_EVENT, armEvent => {
    try {
      const armDetail = JSON.parse(armEvent.detail);
      if (!isPlainObject(armDetail) || !lastSubmitClickAt || Date.now() - lastSubmitClickAt > 1000 || typeof armDetail.attemptId !== "string" || !armDetail.attemptId || armDetail.attemptId.length > 128 || typeof armDetail.pageUrl !== "string" || !matchesClearcompanyCapturePage(armDetail.pageUrl, pageWindow.location.href) || !clearcompanyJobId(armDetail.pageUrl) || typeof armDetail.createdAt !== "number" || !Number.isFinite(armDetail.createdAt) || Math.abs(Date.now() - armDetail.createdAt) > 1000) return;
      armedAttempt = {
        attemptId: armDetail.attemptId,
        pageUrl: armDetail.pageUrl,
        createdAt: armDetail.createdAt
      };
      postCapture = messageCapture = null;
    } catch {}
  });
  pageWindow.addEventListener(CLEARCOMPANY_SUBMISSION_DISARM_EVENT, disarmEvent => {
    if (disarmEvent.detail === armedAttempt?.attemptId) {
      armedAttempt = null;
      postCapture = messageCapture = null;
    }
  });
  const beginCapture = (url, method) => {
    if (!armedAttempt || Date.now() - armedAttempt.createdAt > 300000 || !matchesClearcompanyCapturePage(armedAttempt.pageUrl, pageWindow.location.href)) return null;
    const parsedRequest = parseClearcompanySubmissionRequest(url, method, armedAttempt.pageUrl);
    if (!parsedRequest) return null;
    const capture = {
      ...parsedRequest,
      arm: armedAttempt,
      startedAt: Date.now()
    };
    if (capture.kind === "post") {
      if (postCapture) {
        armedAttempt = null;
        postCapture = messageCapture = null;
        return null;
      }
      postCapture = capture;
    } else {
      if (!postCapture || capture.formId !== postCapture.formId || capture.candidateId && capture.candidateId !== postCapture.candidateId || !postCapture.responseAt || capture.startedAt < postCapture.responseAt || messageCapture) return null;
      messageCapture = capture;
    }
    return capture;
  };
  const dispatchResultIfComplete = () => {
    if (!armedAttempt || !postCapture?.success || !messageCapture?.success || postCapture.arm !== armedAttempt || messageCapture.arm !== armedAttempt || !postCapture.responseAt || !messageCapture.responseAt) return;
    const result = {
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
    if (validateClearcompanySubmissionResult(result, armedAttempt, Date.now())) {
      armedAttempt = null;
      postCapture = messageCapture = null;
      pageWindow.dispatchEvent(new pageWindow.CustomEvent(CLEARCOMPANY_SUBMISSION_RESULT_EVENT, {
        detail: JSON.stringify(result)
      }));
    }
  };
  const recordResponse = (capture, status, body) => {
    if (!(capture.arm !== armedAttempt || !armedAttempt || Date.now() - armedAttempt.createdAt > 300000) && matchesClearcompanyCapturePage(armedAttempt.pageUrl, pageWindow.location.href)) {
      capture.success = capture.kind === "post" ? isSuccessfulClearcompanySubmission(status, body) : status === 200;
      dispatchResultIfComplete();
    }
  };
  const readJsonBody = async response => {
    const reader = response.body?.getReader();
    if (!reader) return null;
    let timedOut = false;
    let byteCount = 0;
    let responseText = "";
    const cancelTimer = pageWindow.setTimeout(() => {
      timedOut = true;
      reader.cancel().catch(() => {});
    }, 2000);
    const decoder = new pageWindow.TextDecoder();
    try {
      for (;;) {
        const {
          done,
          value: chunk
        } = await reader.read();
        if (done) break;
        if ((byteCount += chunk.byteLength) > 65536) {
          reader.cancel().catch(() => {});
          return null;
        }
        responseText += decoder.decode(chunk, {
          stream: true
        });
      }
      return timedOut ? null : JSON.parse(responseText + decoder.decode());
    } catch {
      return null;
    } finally {
      pageWindow.clearTimeout(cancelTimer);
      reader.releaseLock();
    }
  };
  const originalFetch = pageWindow.fetch;
  pageWindow.fetch = function (input, init) {
    let capture = null;
    try {
      capture = beginCapture(input instanceof pageWindow.Request ? input.url : String(input), init?.method || (input instanceof pageWindow.Request ? input.method : "GET"));
    } catch {}
    const responsePromise = originalFetch.call(this, input, init);
    if (!capture) return responsePromise;
    const pendingCapture = capture;
    return responsePromise.then(response => {
      pendingCapture.responseAt = Date.now();
      try {
        const responseRequest = parseClearcompanySubmissionRequest(response.url, pendingCapture.kind === "post" ? "POST" : "GET", pendingCapture.arm.pageUrl);
        if (response.redirected || responseRequest?.path !== pendingCapture.path) return response;
        if (pendingCapture.kind === "message") recordResponse(pendingCapture, response.status, null);else readJsonBody(response.clone()).then(responseBody => recordResponse(pendingCapture, response.status, responseBody)).catch(() => {});
      } catch {}
      return response;
    });
  };
  const xhrPrototype = pageWindow.XMLHttpRequest.prototype;
  const originalOpen = xhrPrototype.open;
  const originalSend = xhrPrototype.send;
  const xhrRequests = new WeakMap();
  xhrPrototype.open = function (...openArgs) {
    try {
      xhrRequests.set(this, {
        url: String(openArgs[1]),
        method: String(openArgs[0])
      });
    } catch {
      xhrRequests.delete(this);
    }
    return Reflect.apply(originalOpen, this, openArgs);
  };
  xhrPrototype.send = function (...sendArgs) {
    const requestInfo = xhrRequests.get(this);
    const capture: Record<string, any> = requestInfo ? beginCapture(requestInfo.url, requestInfo.method) : null;
    if (capture) {
      const handleReadyStateChange = () => {
        if (this.readyState === 4) {
          this.removeEventListener("readystatechange", handleReadyStateChange, true);
          capture.responseAt = Date.now();
          try {
            const responseRequest = parseClearcompanySubmissionRequest(this.responseURL, capture.kind === "post" ? "POST" : "GET", capture.arm.pageUrl);
            if (responseRequest?.path !== capture.path) return;
            const responseBody = capture.kind === "message" ? null : this.responseType === "json" ? this.response : (!this.responseType || this.responseType === "text") && this.responseText.length <= 65536 ? JSON.parse(this.responseText) : null;
            recordResponse(capture, this.status, responseBody);
          } catch {
            recordResponse(capture, this.status, null);
          }
        }
      };
      this.addEventListener("readystatechange", handleReadyStateChange, true);
    }
    return Reflect.apply(originalSend, this, sendArgs);
  };
}

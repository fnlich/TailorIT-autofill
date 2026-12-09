import { ORACLECLOUD_FINAL_SUBMIT_SELECTOR, ORACLECLOUD_SUBMISSION_ARM_EVENT, ORACLECLOUD_SUBMISSION_RESULT_EVENT, ORACLECLOUD_SUBMISSION_DISARM_EVENT, DIAGNOSTICS_KEY } from "../constants/core";
export { ORACLECLOUD_FINAL_SUBMIT_SELECTOR };
const isPlainObject = value => !!value && typeof value === "object" && !Array.isArray(value);
const normalizeOracleIdentifier = value => typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? String(value) : typeof value === "string" && /^[A-Za-z0-9_-]+$/.test(value) ? value : null;
function readConsistentField(record, fieldName) {
  const pascalFieldName = fieldName[0].toUpperCase() + fieldName.slice(1);
  if (!(Object.hasOwn(record, fieldName) && Object.hasOwn(record, pascalFieldName)) || record[fieldName] === record[pascalFieldName]) return Object.hasOwn(record, pascalFieldName) ? record[pascalFieldName] : record[fieldName];
}
export function oraclecloudSubmissionJob(pageUrl) {
  try {
    const parsedUrl = new URL(pageUrl);
    if (parsedUrl.protocol !== "https:" || parsedUrl.username || parsedUrl.password || parsedUrl.port || !/(?:^|\.)(?:oraclecloud\.com|oraclegovcloud\.com)$/.test(parsedUrl.hostname)) return null;
    const pathMatch = parsedUrl.pathname.match(/^\/hcmUI\/CandidateExperience\/([a-z]{2}(?:-[A-Za-z]{2})?)\/sites\/([A-Za-z0-9_-]+)\/(?:job|jobs\/preview)\/([A-Za-z0-9_-]+)\/apply(?:\/(?:section\/\d+|email-verification|confirm-email))?\/?$/);
    return pathMatch ? {
      origin: parsedUrl.origin,
      site: pathMatch[2],
      jobId: pathMatch[3]
    } : null;
  } catch {
    return null;
  }
}
export function parseOraclecloudSubmissionRequest(requestUrl, method, body, pageUrl) {
  try {
    const pageJob = oraclecloudSubmissionJob(pageUrl);
    const parsedRequestUrl = new URL(requestUrl, pageUrl);
    if (!pageJob || method.toUpperCase() !== "POST" || parsedRequestUrl.origin !== pageJob.origin || parsedRequestUrl.username || parsedRequestUrl.password || parsedRequestUrl.hash || parsedRequestUrl.search || !/^\/hcmRestApi\/resources\/(?:\d+(?:\.\d+)*|latest)\/recruitingCEJobApplications\/?$/.test(parsedRequestUrl.pathname)) return null;
    const payload = typeof body === "string" ? JSON.parse(body) : body;
    if (!isPlainObject(payload) || readConsistentField(payload, "action") !== "CREATE" && readConsistentField(payload, "action") !== "CONFIRM" || normalizeOracleIdentifier(readConsistentField(payload, "requisitionNumber")) !== pageJob.jobId || !normalizeOracleIdentifier(readConsistentField(payload, "candidateNumber"))) return null;
    return {
      action: readConsistentField(payload, "action"),
      jobId: pageJob.jobId,
      candidateId: normalizeOracleIdentifier(readConsistentField(payload, "candidateNumber"))
    };
  } catch {
    return null;
  }
}
export function isOraclecloudCreatedApplication(status, responseBody) {
  return status >= 200 && status < 300 && isPlainObject(responseBody) && !!normalizeOracleIdentifier(readConsistentField(responseBody, "submissionId"));
}
export function isOraclecloudConfirmedApplication(status, responseBody, confirmRequest) {
  return status >= 200 && status < 300 && confirmRequest.action === "CONFIRM" && isPlainObject(responseBody) && readConsistentField(responseBody, "confirmedFlag") === true && readConsistentField(responseBody, "activeFlag") === true && normalizeOracleIdentifier(readConsistentField(responseBody, "requisitionNumber")) === confirmRequest.jobId && normalizeOracleIdentifier(readConsistentField(responseBody, "candidateNumber")) === confirmRequest.candidateId;
}
export function matchesOraclecloudCreatedApplication(createRequest, confirmRequest) {
  return createRequest.action === "CREATE" && confirmRequest.action === "CONFIRM" && createRequest.jobId === confirmRequest.jobId && createRequest.candidateId === confirmRequest.candidateId;
}
export { ORACLECLOUD_SUBMISSION_ARM_EVENT };
export { ORACLECLOUD_SUBMISSION_RESULT_EVENT };
export { ORACLECLOUD_SUBMISSION_DISARM_EVENT };
export function validateOraclecloudSubmissionResult(result, arm, now) {
  return isPlainObject(result) && result.attemptId === arm.attemptId && result.pageUrl === arm.pageUrl && result.jobId === oraclecloudSubmissionJob(arm.pageUrl)?.jobId && result.confirmed === true && typeof result.createdAt === "number" && Number.isFinite(result.createdAt) && typeof result.confirmedAt === "number" && Number.isFinite(result.confirmedAt) && result.createdAt >= arm.createdAt && result.confirmedAt >= result.createdAt && now >= result.confirmedAt && now - arm.createdAt <= 300000;
}
export function installOraclecloudSubmissionCapture(targetWindow) {
  const captureWindow = targetWindow;
  if (captureWindow.__jrOraclecloudSubmissionCapture) return;
  captureWindow.__jrOraclecloudSubmissionCapture = true;
  const recordDiagnostic = stage => {
    try {
      const storedEntries = JSON.parse(targetWindow.sessionStorage.getItem(DIAGNOSTICS_KEY) || "[]");
      targetWindow.sessionStorage.setItem(DIAGNOSTICS_KEY, JSON.stringify([...(Array.isArray(storedEntries) ? storedEntries.slice(-29) : []), {
        at: Date.now(),
        stage
      }]));
    } catch {}
  };
  let lastTrustedClickAt = 0;
  let activeArm = null;
  let hasStartedCreate = false;
  let createAttempt = null;
  let confirmAttempt = null;
  const isCurrentApplicationPage = pageUrl => {
    const pageJob = oraclecloudSubmissionJob(pageUrl);
    const currentJob = oraclecloudSubmissionJob(targetWindow.location.href);
    return !!pageJob && !!currentJob && pageJob.origin === currentJob.origin && pageJob.site === currentJob.site && pageJob.jobId === currentJob.jobId;
  };
  targetWindow.addEventListener("click", event => {
    if (!event.isTrusted || event.button !== 0) return;
    const submitButton = event.composedPath().find(pathNode => pathNode instanceof targetWindow.Element && pathNode.matches(ORACLECLOUD_FINAL_SUBMIT_SELECTOR));
    if (submitButton && !submitButton.disabled) {
      lastTrustedClickAt = Date.now();
      recordDiagnostic("trusted_click");
    }
  }, true);
  targetWindow.addEventListener(ORACLECLOUD_SUBMISSION_ARM_EVENT, event => {
    try {
      const armDetail = JSON.parse(event.detail);
      if (!isPlainObject(armDetail) || !lastTrustedClickAt || Date.now() - lastTrustedClickAt > 1000 || typeof armDetail.attemptId !== "string" || !armDetail.attemptId || armDetail.attemptId.length > 128 || typeof armDetail.pageUrl !== "string" || !isCurrentApplicationPage(armDetail.pageUrl) || typeof armDetail.createdAt !== "number" || !Number.isFinite(armDetail.createdAt) || Math.abs(Date.now() - armDetail.createdAt) > 1000) return;
      recordDiagnostic("armed");
      activeArm = {
        attemptId: armDetail.attemptId,
        pageUrl: armDetail.pageUrl,
        createdAt: armDetail.createdAt
      };
      createAttempt = null;
      confirmAttempt = null;
      hasStartedCreate = false;
    } catch {}
  });
  targetWindow.addEventListener(ORACLECLOUD_SUBMISSION_DISARM_EVENT, event => {
    if (event.detail === activeArm?.attemptId) {
      activeArm = null;
      createAttempt = null;
    }
  });
  const beginTrackedRequest = (requestUrl, method, body) => {
    if (!activeArm || Date.now() - activeArm.createdAt > 300000 || !isCurrentApplicationPage(activeArm.pageUrl)) return null;
    const parsedRequest = parseOraclecloudSubmissionRequest(requestUrl, method, body, activeArm.pageUrl);
    if (!parsedRequest || parsedRequest.action === "CONFIRM" && (!createAttempt || !matchesOraclecloudCreatedApplication(createAttempt.request, parsedRequest))) return null;
    if (parsedRequest.action === "CREATE") {
      if (hasStartedCreate) {
        activeArm = null;
        createAttempt = null;
        return null;
      }
      hasStartedCreate = true;
      createAttempt = {
        request: parsedRequest,
        at: Date.now(),
        success: false
      };
      recordDiagnostic("create_started");
    }
    if (parsedRequest.action === "CONFIRM") recordDiagnostic("confirm_started");
    return {
      arm: activeArm,
      request: parsedRequest,
      startedAt: Date.now()
    };
  };
  const handleTrackedResponse = (trackedRequest, status, responseBody) => {
    if (activeArm !== trackedRequest.arm || !activeArm || Date.now() - activeArm.createdAt > 300000 || !createAttempt) return;
    if (trackedRequest.request.action === "CREATE") {
      if (!isOraclecloudCreatedApplication(status, responseBody)) {
        activeArm = null;
        createAttempt = null;
        confirmAttempt = null;
        return;
      }
      createAttempt.success = true;
      recordDiagnostic("create_validated");
    } else {
      if (trackedRequest.startedAt < createAttempt.at || !matchesOraclecloudCreatedApplication(createAttempt.request, trackedRequest.request) || !isOraclecloudConfirmedApplication(status, responseBody, trackedRequest.request)) return;
      confirmAttempt = {
        request: trackedRequest.request,
        at: Date.now()
      };
      recordDiagnostic("confirm_validated");
    }
    if (!createAttempt.success || !confirmAttempt) return;
    const result = {
      attemptId: activeArm.attemptId,
      pageUrl: activeArm.pageUrl,
      jobId: confirmAttempt.request.jobId,
      createdAt: createAttempt.at,
      confirmedAt: confirmAttempt.at,
      confirmed: true
    };
    if (validateOraclecloudSubmissionResult(result, activeArm, Date.now())) {
      activeArm = null;
      createAttempt = null;
      recordDiagnostic("result_emitted");
      targetWindow.dispatchEvent(new targetWindow.CustomEvent(ORACLECLOUD_SUBMISSION_RESULT_EVENT, {
        detail: JSON.stringify(result)
      }));
    }
  };
  const readRequestBodyText = async request => {
    const reader = request.body?.getReader();
    if (!reader) return null;
    const decoder = new targetWindow.TextDecoder();
    let bytesRead = 0;
    let bodyText = "";
    let isTimedOut = false;
    const timeoutId = targetWindow.setTimeout(() => {
      isTimedOut = true;
      reader.cancel().catch(() => {});
    }, 2000);
    try {
      for (;;) {
        const {
          done,
          value: chunk
        } = await reader.read();
        if (isTimedOut) return null;
        if (done) return bodyText + decoder.decode();
        if ((bytesRead += chunk.byteLength) > 65536) {
          reader.cancel().catch(() => {});
          return null;
        }
        bodyText += decoder.decode(chunk, {
          stream: true
        });
      }
    } catch {
      return null;
    } finally {
      targetWindow.clearTimeout(timeoutId);
      reader.releaseLock();
    }
  };
  let bodyReadQueue = Promise.resolve();
  const originalFetch = targetWindow.fetch;
  targetWindow.fetch = function (input, init) {
    let trackedRequest = null;
    let pendingTrackedRequest = null;
    try {
      if (input instanceof targetWindow.Request && init?.body == null && activeArm && isCurrentApplicationPage(activeArm.pageUrl) && input.method.toUpperCase() === "POST" && new URL(input.url).pathname.endsWith("/recruitingCEJobApplications")) {
        const armAtRequest = activeArm;
        const bodyTextPromise = readRequestBodyText(input.clone());
        bodyReadQueue = pendingTrackedRequest = bodyReadQueue.then(async () => {
          const bodyText = await bodyTextPromise;
          return activeArm === armAtRequest && bodyText !== null ? beginTrackedRequest(input.url, init?.method || input.method, bodyText) : null;
        }).catch(() => null);
      } else trackedRequest = beginTrackedRequest(input instanceof targetWindow.Request ? input.url : String(input), init?.method || (input instanceof targetWindow.Request ? input.method : "GET"), init?.body);
    } catch {}
    const responsePromise = originalFetch.call(this, input, init);
    if (!trackedRequest && !pendingTrackedRequest) return responsePromise;
    const responseWithClone = responsePromise.then(response => ({
      response,
      clone: response.clone()
    }));
    Promise.all([responseWithClone, pendingTrackedRequest || Promise.resolve(trackedRequest)]).then(async ([{
      response,
      clone: responseClone
    }, tracked]) => {
      if (!tracked || response.redirected || !response.headers.get("content-type")?.includes("json")) {
        responseClone.body?.cancel().catch(() => {});
        return;
      }
      const reader = responseClone.body?.getReader();
      if (!reader) return;
      let bytesRead = 0;
      let responseText = "";
      const decoder = new targetWindow.TextDecoder();
      const timeoutId = targetWindow.setTimeout(() => {
        reader.cancel().catch(() => {});
      }, 2000);
      try {
        for (;;) {
          const {
            done,
            value: chunk
          } = await reader.read();
          if (done) break;
          if ((bytesRead += chunk.byteLength) > 65536) {
            reader.cancel().catch(() => {});
            return;
          }
          responseText += decoder.decode(chunk, {
            stream: true
          });
        }
        handleTrackedResponse(tracked, response.status, JSON.parse(responseText + decoder.decode()));
      } catch {} finally {
        targetWindow.clearTimeout(timeoutId);
        reader.releaseLock();
      }
    }).catch(() => {});
    return responsePromise;
  };
  const xhrPrototype = targetWindow.XMLHttpRequest.prototype;
  const originalOpen = xhrPrototype.open;
  const originalSend = xhrPrototype.send;
  const xhrRequestInfo = new WeakMap();
  xhrPrototype.open = function (...openArgs) {
    xhrRequestInfo.set(this, {
      url: String(openArgs[1]),
      method: String(openArgs[0])
    });
    return originalOpen.apply(this, openArgs);
  };
  xhrPrototype.send = function (body) {
    const requestInfo = xhrRequestInfo.get(this);
    let trackedRequest = null;
    try {
      if (requestInfo) trackedRequest = beginTrackedRequest(requestInfo.url, requestInfo.method, body);
    } catch {}
    if (trackedRequest) {
      const tracked = trackedRequest;
      this.addEventListener("load", () => {
        try {
          if (this.responseURL && new URL(this.responseURL).href !== new URL(requestInfo.url, targetWindow.location.href).href) return;
          if (this.responseType === "json") handleTrackedResponse(tracked, this.status, this.response);else if (!this.responseType || this.responseType === "text") {
            const responseText = this.responseText;
            if (responseText.length <= 65536) handleTrackedResponse(tracked, this.status, JSON.parse(responseText));
          }
        } catch {}
      }, {
        once: true
      });
    }
    return originalSend.call(this, body);
  };
}
export function isSameOraclecloudApplicationUrl(firstUrl, secondUrl) {
  const getApplicationJob = url => {
    const normalizedUrl = new URL(url.href);
    normalizedUrl.pathname = normalizedUrl.pathname.replace(/\/(?:job|jobs\/preview)\/([A-Za-z0-9_-]+)(?:\/apply(?:\/.*)?)?\/?$/, "/job/$1/apply");
    return oraclecloudSubmissionJob(normalizedUrl.href);
  };
  const firstJob = getApplicationJob(firstUrl);
  const secondJob = getApplicationJob(secondUrl);
  return !!firstJob && !!secondJob && firstJob.origin === secondJob.origin && firstJob.site === secondJob.site && firstJob.jobId === secondJob.jobId;
}
export function isOraclecloudSubmissionConfirmationUrl(applicationUrl, currentUrl) {
  const applicationJob = oraclecloudSubmissionJob(applicationUrl.href);
  if (!applicationJob || currentUrl.origin !== applicationJob.origin || currentUrl.username || currentUrl.password) return false;
  if (isSameOraclecloudApplicationUrl(applicationUrl, currentUrl)) return true;
  const siteBasePath = applicationUrl.pathname.split(/\/(?:job|jobs\/preview)\//)[0];
  return currentUrl.pathname.replace(/\/$/, "") === `${siteBasePath}/my-profile`;
}

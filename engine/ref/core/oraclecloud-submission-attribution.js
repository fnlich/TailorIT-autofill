var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "ORACLECLOUD_FINAL_SUBMIT_SELECTOR",
    () => ORACLECLOUD_FINAL_SUBMIT_SELECTOR
  ),
  parcelHelpers.export(exports, "oraclecloudSubmissionJob", () => oraclecloudSubmissionJob),
  parcelHelpers.export(
    exports,
    "parseOraclecloudSubmissionRequest",
    () => parseOraclecloudSubmissionRequest
  ),
  parcelHelpers.export(
    exports,
    "isOraclecloudCreatedApplication",
    () => isOraclecloudCreatedApplication
  ),
  parcelHelpers.export(
    exports,
    "isOraclecloudConfirmedApplication",
    () => isOraclecloudConfirmedApplication
  ),
  parcelHelpers.export(
    exports,
    "matchesOraclecloudCreatedApplication",
    () => matchesOraclecloudCreatedApplication
  ),
  parcelHelpers.export(
    exports,
    "ORACLECLOUD_SUBMISSION_ARM_EVENT",
    () => ORACLECLOUD_SUBMISSION_ARM_EVENT
  ),
  parcelHelpers.export(
    exports,
    "ORACLECLOUD_SUBMISSION_RESULT_EVENT",
    () => ORACLECLOUD_SUBMISSION_RESULT_EVENT
  ),
  parcelHelpers.export(
    exports,
    "ORACLECLOUD_SUBMISSION_DISARM_EVENT",
    () => ORACLECLOUD_SUBMISSION_DISARM_EVENT
  ),
  parcelHelpers.export(
    exports,
    "validateOraclecloudSubmissionResult",
    () => validateOraclecloudSubmissionResult
  ),
  parcelHelpers.export(
    exports,
    "installOraclecloudSubmissionCapture",
    () => installOraclecloudSubmissionCapture
  ),
  parcelHelpers.export(
    exports,
    "isSameOraclecloudApplicationUrl",
    () => isSameOraclecloudApplicationUrl
  ),
  parcelHelpers.export(
    exports,
    "isOraclecloudSubmissionConfirmationUrl",
    () => isOraclecloudSubmissionConfirmationUrl
  );
let ORACLECLOUD_FINAL_SUBMIT_SELECTOR = 'apply-flow-pagination button.apply-flow-pagination__submit-button[type="button"]',
  isPlainObject = value => !!value && "object" == typeof value && !Array.isArray(value),
  normalizeOracleIdentifier = value => "number" == typeof value && Number.isSafeInteger(value) && value > 0
    ? String(value)
    : "string" == typeof value && /^[A-Za-z0-9_-]+$/.test(value) ? value : null;
function readConsistentField(record, fieldName) {
  let pascalFieldName = fieldName[0].toUpperCase() + fieldName.slice(1);
  if (!(Object.hasOwn(record, fieldName) && Object.hasOwn(record, pascalFieldName))
    || record[fieldName] === record[pascalFieldName])
    return Object.hasOwn(record, pascalFieldName) ? record[pascalFieldName] : record[fieldName]
}
function oraclecloudSubmissionJob(pageUrl) {
  try {
    let parsedUrl = new URL(pageUrl);
    if ("https:" !== parsedUrl.protocol
      || parsedUrl.username
      || parsedUrl.password
      || parsedUrl.port
      || !/(?:^|\.)(?:oraclecloud\.com|oraclegovcloud\.com)$/.test(parsedUrl.hostname))
      return null;
    let pathMatch = parsedUrl.pathname.match(/^\/hcmUI\/CandidateExperience\/([a-z]{2}(?:-[A-Za-z]{2})?)\/sites\/([A-Za-z0-9_-]+)\/(?:job|jobs\/preview)\/([A-Za-z0-9_-]+)\/apply(?:\/(?:section\/\d+|email-verification|confirm-email))?\/?$/);
    return pathMatch ? { origin: parsedUrl.origin, site: pathMatch[2], jobId: pathMatch[3] } : null
  } catch {
    return null
  }
}
function parseOraclecloudSubmissionRequest(requestUrl, method, body, pageUrl) {
  try {
    let pageJob = oraclecloudSubmissionJob(pageUrl),
      parsedRequestUrl = new URL(requestUrl, pageUrl);
    if (!pageJob
      || "POST" !== method.toUpperCase()
      || parsedRequestUrl.origin !== pageJob.origin
      || parsedRequestUrl.username
      || parsedRequestUrl.password
      || parsedRequestUrl.hash
      || parsedRequestUrl.search
      || !/^\/hcmRestApi\/resources\/(?:\d+(?:\.\d+)*|latest)\/recruitingCEJobApplications\/?$/.test(parsedRequestUrl.pathname))
      return null;
    let payload = "string" == typeof body ? JSON.parse(body) : body;
    if (!isPlainObject(payload)
      || "CREATE" !== readConsistentField(payload, "action") && "CONFIRM" !== readConsistentField(payload, "action")
      || normalizeOracleIdentifier(readConsistentField(payload, "requisitionNumber")) !== pageJob.jobId
      || !normalizeOracleIdentifier(readConsistentField(payload, "candidateNumber")))
      return null;
    return {
      action: readConsistentField(payload, "action"),
      jobId: pageJob.jobId,
      candidateId: normalizeOracleIdentifier(readConsistentField(payload, "candidateNumber"))
    }
  } catch {
    return null
  }
}
function isOraclecloudCreatedApplication(status, responseBody) {
  return status >= 200
    && status < 300
    && isPlainObject(responseBody)
    && !!normalizeOracleIdentifier(readConsistentField(responseBody, "submissionId"))
}
function isOraclecloudConfirmedApplication(status, responseBody, confirmRequest) {
  return status >= 200
    && status < 300
    && "CONFIRM" === confirmRequest.action
    && isPlainObject(responseBody)
    && true === readConsistentField(responseBody, "confirmedFlag")
    && true === readConsistentField(responseBody, "activeFlag")
    && normalizeOracleIdentifier(readConsistentField(responseBody, "requisitionNumber")) === confirmRequest.jobId
    && normalizeOracleIdentifier(readConsistentField(responseBody, "candidateNumber")) === confirmRequest.candidateId
}
function matchesOraclecloudCreatedApplication(createRequest, confirmRequest) {
  return "CREATE" === createRequest.action
    && "CONFIRM" === confirmRequest.action
    && createRequest.jobId === confirmRequest.jobId
    && createRequest.candidateId === confirmRequest.candidateId
}
let ORACLECLOUD_SUBMISSION_ARM_EVENT = "tailorit:oraclecloud-submission-arm",
  ORACLECLOUD_SUBMISSION_RESULT_EVENT = "tailorit:oraclecloud-submission-result",
  ORACLECLOUD_SUBMISSION_DISARM_EVENT = "tailorit:oraclecloud-submission-disarm";
function validateOraclecloudSubmissionResult(result, arm, now) {
  return isPlainObject(result)
    && result.attemptId === arm.attemptId
    && result.pageUrl === arm.pageUrl
    && result.jobId === oraclecloudSubmissionJob(arm.pageUrl)?.jobId
    && true === result.confirmed
    && "number" == typeof result.createdAt
    && Number.isFinite(result.createdAt)
    && "number" == typeof result.confirmedAt
    && Number.isFinite(result.confirmedAt)
    && result.createdAt >= arm.createdAt
    && result.confirmedAt >= result.createdAt
    && now >= result.confirmedAt
    && now - arm.createdAt <= 3e5
}
function installOraclecloudSubmissionCapture(targetWindow) {
  let captureWindow = targetWindow;
  if (captureWindow.__jrOraclecloudSubmissionCapture) return;
  captureWindow.__jrOraclecloudSubmissionCapture = true;
  let recordDiagnostic = stage => {
      try {
        let diagnosticsKey = "TAILORIT_ORACLE_SUBMISSION_DIAGNOSTICS_V1",
          storedEntries = JSON.parse(targetWindow.sessionStorage.getItem(diagnosticsKey) || "[]");
        targetWindow.sessionStorage.setItem(
          diagnosticsKey,
          JSON.stringify([...Array.isArray(storedEntries) ? storedEntries.slice(-29) : [], { at: Date.now(), stage: stage }])
        )
      } catch {}
    },
    lastTrustedClickAt = 0,
    activeArm = null,
    hasStartedCreate = false,
    createAttempt = null,
    confirmAttempt = null,
    isCurrentApplicationPage = pageUrl => {
      let pageJob = oraclecloudSubmissionJob(pageUrl),
        currentJob = oraclecloudSubmissionJob(targetWindow.location.href);
      return !!pageJob
        && !!currentJob
        && pageJob.origin === currentJob.origin
        && pageJob.site === currentJob.site
        && pageJob.jobId === currentJob.jobId
    };
  targetWindow.addEventListener(
    "click",
    event => {
      if (!event.isTrusted || 0 !== event.button) return;
      let submitButton = event.composedPath()
        .find(pathNode => pathNode instanceof targetWindow.Element && pathNode.matches(ORACLECLOUD_FINAL_SUBMIT_SELECTOR));
      submitButton && !submitButton.disabled && (lastTrustedClickAt = Date.now(),
        recordDiagnostic("trusted_click"))
    },
    true
  ),
    targetWindow.addEventListener(ORACLECLOUD_SUBMISSION_ARM_EVENT, event => {
      try {
        let armDetail = JSON.parse(event.detail);
        if (!isPlainObject(armDetail)
          || !lastTrustedClickAt
          || Date.now() - lastTrustedClickAt > 1e3
          || "string" != typeof armDetail.attemptId
          || !armDetail.attemptId
          || armDetail.attemptId.length > 128
          || "string" != typeof armDetail.pageUrl
          || !isCurrentApplicationPage(armDetail.pageUrl)
          || "number" != typeof armDetail.createdAt
          || !Number.isFinite(armDetail.createdAt)
          || Math.abs(Date.now() - armDetail.createdAt) > 1e3)
          return;
        recordDiagnostic("armed"),
          activeArm = {
            attemptId: armDetail.attemptId,
            pageUrl: armDetail.pageUrl,
            createdAt: armDetail.createdAt
          },
          createAttempt = null,
          confirmAttempt = null,
          hasStartedCreate = false
      } catch {}
    }),
    targetWindow.addEventListener(ORACLECLOUD_SUBMISSION_DISARM_EVENT, event => {
      event.detail === activeArm?.attemptId && (activeArm = null, createAttempt = null)
    });
  let beginTrackedRequest = (requestUrl, method, body) => {
      if (!activeArm || Date.now() - activeArm.createdAt > 3e5 || !isCurrentApplicationPage(activeArm.pageUrl)) return null;
      let parsedRequest = parseOraclecloudSubmissionRequest(requestUrl, method, body, activeArm.pageUrl);
      if (!parsedRequest
        || "CONFIRM" === parsedRequest.action
          && (!createAttempt || !matchesOraclecloudCreatedApplication(createAttempt.request, parsedRequest))) return null;
      if ("CREATE" === parsedRequest.action) {
        if (hasStartedCreate) return activeArm = null, createAttempt = null, null;
        hasStartedCreate = true,
          createAttempt = { request: parsedRequest, at: Date.now(), success: false },
          recordDiagnostic("create_started")
      }
      return "CONFIRM" === parsedRequest.action && recordDiagnostic("confirm_started"),
        { arm: activeArm, request: parsedRequest, startedAt: Date.now() }
    },
    handleTrackedResponse = (trackedRequest, status, responseBody) => {
      if (activeArm !== trackedRequest.arm || !activeArm || Date.now() - activeArm.createdAt > 3e5 || !createAttempt) return;
      if ("CREATE" === trackedRequest.request.action) {
        if (!isOraclecloudCreatedApplication(status, responseBody)) {
          activeArm = null, createAttempt = null, confirmAttempt = null;
          return
        }
        createAttempt.success = true,
          recordDiagnostic("create_validated")
      } else {
        if (trackedRequest.startedAt < createAttempt.at
          || !matchesOraclecloudCreatedApplication(createAttempt.request, trackedRequest.request)
          || !isOraclecloudConfirmedApplication(status, responseBody, trackedRequest.request)) return;
        confirmAttempt = { request: trackedRequest.request, at: Date.now() },
          recordDiagnostic("confirm_validated")
      }
      if (!createAttempt.success || !confirmAttempt) return;
      let result = {
        attemptId: activeArm.attemptId,
        pageUrl: activeArm.pageUrl,
        jobId: confirmAttempt.request.jobId,
        createdAt: createAttempt.at,
        confirmedAt: confirmAttempt.at,
        confirmed: true
      };
      validateOraclecloudSubmissionResult(result, activeArm, Date.now())
        && (activeArm = null,
          createAttempt = null,
          recordDiagnostic("result_emitted"),
          targetWindow.dispatchEvent(new targetWindow.CustomEvent(
            ORACLECLOUD_SUBMISSION_RESULT_EVENT,
            { detail: JSON.stringify(result) }
          )))
    },
    readRequestBodyText = async request => {
      let reader = request.body?.getReader();
      if (!reader) return null;
      let decoder = new targetWindow.TextDecoder,
        bytesRead = 0,
        bodyText = "",
        isTimedOut = false,
        timeoutId = targetWindow.setTimeout(() => {
          isTimedOut = true, reader.cancel().catch(() => {})
        }, 2e3);
      try {
        for (;;) {
          let{ done: done, value: chunk } = await reader.read();
          if (isTimedOut) return null;
          if (done) return bodyText + decoder.decode();
          if ((bytesRead += chunk.byteLength) > 65536) return reader.cancel().catch(() => {}), null;
          bodyText += decoder.decode(chunk, { stream: true })
        }
      } catch {
        return null
      } finally {
        targetWindow.clearTimeout(timeoutId), reader.releaseLock()
      }
    },
    bodyReadQueue = Promise.resolve(),
    originalFetch = targetWindow.fetch;
  targetWindow.fetch = function (input, init) {
    let trackedRequest = null, pendingTrackedRequest = null;
    try {
      if (input instanceof targetWindow.Request
        && init?.body == null
        && activeArm
        && isCurrentApplicationPage(activeArm.pageUrl)
        && "POST" === input.method.toUpperCase()
        && new URL(input.url).pathname.endsWith("/recruitingCEJobApplications")) {
        let armAtRequest = activeArm,
          bodyTextPromise = readRequestBodyText(input.clone());
        bodyReadQueue = pendingTrackedRequest = bodyReadQueue.then(async() => {
            let bodyText = await bodyTextPromise;
            return activeArm === armAtRequest && null !== bodyText
              ? beginTrackedRequest(input.url, init?.method || input.method, bodyText)
              : null
          })
          .catch(() => null)
      } else
        trackedRequest = beginTrackedRequest(
          input instanceof targetWindow.Request ? input.url : String(input),
          init?.method || (input instanceof targetWindow.Request ? input.method : "GET"),
          init?.body
        )
    } catch {}
    let responsePromise = originalFetch.call(this, input, init);
    if (!trackedRequest && !pendingTrackedRequest) return responsePromise;
    let responseWithClone = responsePromise.then(response => ({ response: response, clone: response.clone() }));
    return Promise
      .all([responseWithClone, pendingTrackedRequest || Promise.resolve(trackedRequest)])
      .then(async([{ response: response, clone: responseClone }, tracked]) => {
        if (!tracked || response.redirected || !response.headers.get("content-type")?.includes("json")) {
          responseClone.body?.cancel().catch(() => {});
          return
        }
        let reader = responseClone.body?.getReader();
        if (!reader) return;
        let bytesRead = 0,
          responseText = "",
          decoder = new targetWindow.TextDecoder,
          timeoutId = targetWindow.setTimeout(() => {
            reader.cancel().catch(() => {})
          }, 2e3);
        try {
          for (;;) {
            let{ done: done, value: chunk } = await reader.read();
            if (done) break;
            if ((bytesRead += chunk.byteLength) > 65536) {
              reader.cancel().catch(() => {});
              return
            }
            responseText += decoder.decode(chunk, { stream: true })
          }
          handleTrackedResponse(tracked, response.status, JSON.parse(responseText + decoder.decode()))
        } catch {} finally {
          targetWindow.clearTimeout(timeoutId), reader.releaseLock()
        }
      })
      .catch(() => {}),
      responsePromise
  };
  let xhrPrototype = targetWindow.XMLHttpRequest.prototype,
    originalOpen = xhrPrototype.open,
    originalSend = xhrPrototype.send,
    xhrRequestInfo = new WeakMap;
  xhrPrototype.open = function (...openArgs) {
    return xhrRequestInfo.set(this, { url: String(openArgs[1]), method: String(openArgs[0]) }),
      originalOpen.apply(this, openArgs)
  },
    xhrPrototype.send = function (body) {
      let requestInfo = xhrRequestInfo.get(this),
        trackedRequest = null;
      try {
        requestInfo && (trackedRequest = beginTrackedRequest(requestInfo.url, requestInfo.method, body))
      } catch {}
      if (trackedRequest) {
        let tracked = trackedRequest;
        this.addEventListener(
          "load",
          () => {
            try {
              if (this.responseURL && new URL(this.responseURL).href !== new URL(requestInfo.url, targetWindow.location.href).href)
                return;
              if ("json" === this.responseType) handleTrackedResponse(tracked, this.status, this.response);
              else if (!this.responseType || "text" === this.responseType) {
                let responseText = this.responseText;
                responseText.length <= 65536 && handleTrackedResponse(tracked, this.status, JSON.parse(responseText))
              }
            } catch {}
          },
          { once: true }
        )
      }
      return originalSend.call(this, body)
    }
}
function isSameOraclecloudApplicationUrl(firstUrl, secondUrl) {
  let getApplicationJob = url => {
      let normalizedUrl = new URL(url.href);
      return normalizedUrl.pathname = normalizedUrl.pathname.replace(
        /\/(?:job|jobs\/preview)\/([A-Za-z0-9_-]+)(?:\/apply(?:\/.*)?)?\/?$/,
        "/job/$1/apply"
      ),
        oraclecloudSubmissionJob(normalizedUrl.href)
    },
    firstJob = getApplicationJob(firstUrl),
    secondJob = getApplicationJob(secondUrl);
  return !!firstJob
    && !!secondJob
    && firstJob.origin === secondJob.origin
    && firstJob.site === secondJob.site
    && firstJob.jobId === secondJob.jobId
}
function isOraclecloudSubmissionConfirmationUrl(applicationUrl, currentUrl) {
  let applicationJob = oraclecloudSubmissionJob(applicationUrl.href);
  if (!applicationJob || currentUrl.origin !== applicationJob.origin || currentUrl.username || currentUrl.password) return false;
  if (isSameOraclecloudApplicationUrl(applicationUrl, currentUrl)) return true;
  let siteBasePath = applicationUrl.pathname.split(/\/(?:job|jobs\/preview)\//)[0];
  return currentUrl.pathname.replace(/\/$/, "") === `${siteBasePath}/my-profile`
}

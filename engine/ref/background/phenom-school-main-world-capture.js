var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "installPhenomSchoolCaptureInMainWorld",
    () => installPhenomSchoolCaptureInMainWorld
  ),
  parcelHelpers.export(
    exports,
    "consumePhenomSchoolCaptureInMainWorld",
    () => consumePhenomSchoolCaptureInMainWorld
  ),
  parcelHelpers.export(
    exports,
    "inspectPhenomSchoolCaptureInMainWorld",
    () => inspectPhenomSchoolCaptureInMainWorld
  ),
  parcelHelpers.export(
    exports,
    "PHENOM_SCHOOL_MAIN_WORLD_CAPTURE_TTL_MS",
    () => PHENOM_SCHOOL_MAIN_WORLD_CAPTURE_TTL_MS
  ),
  parcelHelpers.export(
    exports,
    "preparePhenomSchoolMainWorldCaptureSession",
    () => preparePhenomSchoolMainWorldCaptureSession
  ),
  parcelHelpers.export(
    exports,
    "getPhenomSchoolMainWorldCaptureSession",
    () => getPhenomSchoolMainWorldCaptureSession
  ),
  parcelHelpers.export(
    exports,
    "storePhenomSchoolMainWorldCapture",
    () => storePhenomSchoolMainWorldCapture
  ),
  parcelHelpers.export(
    exports,
    "consumeStoredPhenomSchoolMainWorldCapture",
    () => consumeStoredPhenomSchoolMainWorldCapture
  ),
  parcelHelpers.export(
    exports,
    "sanitizeCapturedPhenomSchoolRequest",
    () => sanitizeCapturedPhenomSchoolRequest
  );
let ALLOWED_HEADER_NAMES = new Set(["accept", "accept-language", "content-type", "x-csrf-token"]);
function installPhenomSchoolCaptureInMainWorld(options) {
  let settledCapture, expiryTimer;
  let captureGlobalKey = "__ti_phenom_school_capture_v1",
    allowedHeaderNames = new Set(["accept", "accept-language", "content-type", "x-csrf-token"]),
    mainWindow = window,
    NativeXMLHttpRequest = mainWindow.XMLHttpRequest,
    requestedTtlMs = Number(options?.ttlMs),
    ttlMs = Number.isFinite(requestedTtlMs) && requestedTtlMs > 0 ? requestedTtlMs : 15e3,
    expiresAt = Date.now() + ttlMs,
    shouldCaptureResponse = options?.captureResponse === true;
  if (!options
    || "string" != typeof options.captureId
    || !options.captureId
    || "string" != typeof options.expectedValue
    || !options.expectedValue.trim()
    || !NativeXMLHttpRequest?.prototype
    || "function" != typeof mainWindow.fetch)
    return false;
  let previousController = mainWindow[captureGlobalKey];
  previousController && "function" == typeof previousController.cancel && previousController.cancel();
  let originalFetch = mainWindow.fetch,
    originalOpen = NativeXMLHttpRequest.prototype.open,
    originalSetRequestHeader = NativeXMLHttpRequest.prototype.setRequestHeader,
    originalSend = NativeXMLHttpRequest.prototype.send,
    xhrRequestInfoMap = new WeakMap,
    consumeWaiters = [],
    isConsumed = false,
    hasMatchedRequest = false,
    isSettled = false;
  function pickAllowedHeaders(rawHeaders) {
    let pickedHeaders = {};
    if (!rawHeaders) return pickedHeaders;
    let addHeader = (headerName, headerValue) => {
      let lowerName = String(headerName).toLowerCase();
      allowedHeaderNames.has(lowerName) && null != headerValue && (pickedHeaders[lowerName] = String(headerValue))
    };
    if (Array.isArray(rawHeaders)) for (let headerPair of rawHeaders)
      Array.isArray(headerPair) && headerPair.length >= 2 && addHeader(headerPair[0], headerPair[1]);
    else if ("function" == typeof rawHeaders.forEach) rawHeaders.forEach((forEachValue, forEachName) => addHeader(forEachName, forEachValue));
    else if ("object" == typeof rawHeaders) for (let[entryName, entryValue]of Object.entries(rawHeaders))
      addHeader(entryName, entryValue);
    return pickedHeaders
  }
  function buildResponseEvidence(rawStatus, rawResponseBody) {
    let httpStatus = Number.isInteger(Number(rawStatus)) ? Number(rawStatus) : 0,
      parsedResponse = rawResponseBody;
    if ("string" == typeof rawResponseBody) try {
      parsedResponse = JSON.parse(rawResponseBody)
    } catch {
      parsedResponse = null
    }
    if (httpStatus < 200 || httpStatus >= 300) return { candidateTexts: [], httpStatus: httpStatus, status: "failed" };
    let isPlainObject = candidate => !!candidate && "object" == typeof candidate && !Array.isArray(candidate);
    if (!isPlainObject(parsedResponse)) return { candidateTexts: [], httpStatus: httpStatus, status: "failed" };
    let applyGetReferences = parsedResponse.applyGetReferences,
      referencesPayload = isPlainObject(applyGetReferences)
        ? applyGetReferences
        : ("status" in parsedResponse || "statusCode" in parsedResponse) && Array.isArray(parsedResponse.data)
          ? parsedResponse
          : null;
    if (!referencesPayload) return { candidateTexts: [], httpStatus: httpStatus, status: "failed" };
    let payloadStatus = referencesPayload.status,
      statusCode = referencesPayload.statusCode,
      schoolItems = referencesPayload.data;
    if ("NO_RECORD_FOUND_ERROR" === statusCode)
      return Array.isArray(schoolItems) && 0 !== schoolItems.length
        ? { candidateTexts: [], httpStatus: httpStatus, status: "failed" }
        : { candidateTexts: [], httpStatus: httpStatus, status: "no-results" };
    if ("string" == typeof payloadStatus && "success" !== payloadStatus.toLowerCase()
      || "string" == typeof statusCode && "SUCCESS" !== statusCode
      || !Array.isArray(schoolItems))
      return { candidateTexts: [], httpStatus: httpStatus, status: "failed" };
    if (0 === schoolItems.length) return { candidateTexts: [], httpStatus: httpStatus, status: "no-results" };
    let candidateTexts = [], seenTextKeys = new Set;
    for (let schoolItem of schoolItems) {
      if (!isPlainObject(schoolItem) || "string" != typeof schoolItem.value) return { candidateTexts: [], httpStatus: httpStatus, status: "failed" };
      let schoolText = schoolItem.value.replace(/\s+/gu, " ").trim();
      if (!schoolText || schoolText.length > 512 || !/[\p{L}\p{N}]/u.test(schoolText))
        return { candidateTexts: [], httpStatus: httpStatus, status: "failed" };
      let textKey = schoolText.normalize("NFKC").toLowerCase();
      !seenTextKeys.has(textKey)
        && candidateTexts.length < 25
        && (seenTextKeys.add(textKey), candidateTexts.push(schoolText))
    }
    return { candidateTexts: candidateTexts, httpStatus: httpStatus, status: "ready" }
  }
  function restoreNativeApis() {
    mainWindow.fetch === patchedFetch && (mainWindow.fetch = originalFetch),
      NativeXMLHttpRequest.prototype.open === patchedOpen && (NativeXMLHttpRequest.prototype.open = originalOpen),
      NativeXMLHttpRequest.prototype.setRequestHeader === patchedSetRequestHeader
        && (NativeXMLHttpRequest.prototype.setRequestHeader = originalSetRequestHeader),
      NativeXMLHttpRequest.prototype.send === patchedSend && (NativeXMLHttpRequest.prototype.send = originalSend)
  }
  function settleCapture(settledValue) {
    if (!isSettled) {
      for (let waiter of (isSettled = true,
        settledCapture = settledValue,
        expiryTimer && clearTimeout(expiryTimer),
        restoreNativeApis(),
        consumeWaiters.splice(0)))
        waiter(settledValue);
      settledValue && !isConsumed
        ? expiryTimer = setTimeout(
          () => {
            settledCapture = null,
              mainWindow[captureGlobalKey] === captureController && delete mainWindow[captureGlobalKey]
          },
          Math.max(0, expiresAt - Date.now())
        )
        : mainWindow[captureGlobalKey] === captureController && delete mainWindow[captureGlobalKey]
    }
  }
  function captureSchoolRequest({ body: body, headers: headers, method: method, url: url }) {
    if (isSettled || "POST" !== String(method).toUpperCase()) return null;
    let submitUrl = function (rawUrl) {
        try {
          let requestUrl = new URL(String(rawUrl), String(mainWindow.location?.href ?? "")),
            locationUrl = new URL(String(mainWindow.location?.href ?? ""));
          if ("https:" !== requestUrl.protocol
            || "https:" !== locationUrl.protocol
            || requestUrl.origin !== locationUrl.origin
            || "/applySubmit" !== requestUrl.pathname
            || requestUrl.username
            || requestUrl.password
            || requestUrl.hash)
            return null;
          return requestUrl.toString()
        } catch {
          return null
        }
      }(url),
      sanitizedBody = function (rawBody) {
        try {
          let parsedBody = "string" == typeof rawBody ? JSON.parse(rawBody) : rawBody;
          if (!parsedBody || "object" != typeof parsedBody || Array.isArray(parsedBody)) return null;
          let formData = parsedBody.formData,
            bodyRefNum = "string" == typeof formData?.refNum ? formData.refNum.trim() : "",
            refNum = bodyRefNum
              || function () {
                let appRefNum = mainWindow.phApp?.refNum;
                if ("string" == typeof appRefNum && /^[A-Za-z0-9_-]{1,80}$/.test(appRefNum.trim())) return appRefNum.trim();
                let scripts = mainWindow.document?.scripts;
                if (!scripts) return "";
                for (let script of Array.from(scripts)) {
                  if (script?.src) continue;
                  let refNumMatch = String(script?.textContent ?? "").match(/["']refNum["']\s*:\s*["']([A-Za-z0-9_-]{1,80})["']/);
                  if (refNumMatch?.[1]) return refNumMatch[1]
                }
                return ""
              }();
          if ("applyGetReferences" !== parsedBody.ddoKey
            || !formData
            || "object" != typeof formData
            || Array.isArray(formData)
            || "getSchools" !== formData.applyddokey
            || !refNum
            || formData.value !== options.expectedValue)
            return null;
          let bodyCopy = JSON.parse(JSON.stringify(parsedBody));
          return bodyCopy.formData.refNum = refNum, bodyCopy
        } catch {
          return null
        }
      }(body);
    if (!submitUrl || !sanitizedBody) return null;
    let capturedRequest = {
      requestId: `main-world:${options.captureId}`,
      method: "POST",
      url: submitUrl,
      pageUrl: String(mainWindow.location?.href ?? ""),
      body: sanitizedBody,
      headers: headers
    };
    return hasMatchedRequest = true,
      shouldCaptureResponse || settleCapture(capturedRequest),
      capturedRequest
  }
  function patchedOpen(xhrMethod, xhrUrl, ...restArgs) {
    return xhrRequestInfoMap.set(this, { headers: {}, method: xhrMethod, url: xhrUrl }),
      originalOpen.call(this, xhrMethod, xhrUrl, ...restArgs)
  }
  function patchedSetRequestHeader(name, value) {
    let headerRequestInfo = xhrRequestInfoMap.get(this);
    return headerRequestInfo && Object.assign(headerRequestInfo.headers, pickAllowedHeaders([[name, value]])),
      originalSetRequestHeader.call(this, name, value)
  }
  function patchedSend(sendBody) {
    let requestInfo = xhrRequestInfoMap.get(this),
      xhrCapture = requestInfo ? captureSchoolRequest({ ...requestInfo, body: sendBody }) : null;
    if (xhrCapture && shouldCaptureResponse) {
      restoreNativeApis();
      let xhr = this;
      "function" == typeof xhr.addEventListener
        ? xhr.addEventListener(
          "loadend",
          () => {
            let responseBody = null;
            try {
              responseBody = "json" === xhr.responseType ? xhr.response : xhr.responseText
            } catch {
              responseBody = null
            }
            settleCapture({
              ...xhrCapture,
              responseEvidence: buildResponseEvidence(xhr.status, responseBody)
            })
          },
          { once: true }
        )
        : settleCapture({
          ...xhrCapture,
          responseEvidence: { candidateTexts: [], httpStatus: 0, status: "failed" }
        })
    }
    return originalSend.call(this, sendBody)
  }
  async function captureFetchRequest(input, init) {
    let request = input && "object" == typeof input && "string" == typeof input.url ? input : null,
      fetchMethod = init?.method ?? request?.method ?? "GET",
      fetchUrl = request?.url ?? input,
      fetchHeaders = {
        ...pickAllowedHeaders(request?.headers),
        ...pickAllowedHeaders(init?.headers)
      },
      fetchBody = init && "body" in init ? init.body : undefined;
    if (null == fetchBody && "function" == typeof request?.clone) try {
      fetchBody = await request.clone().text()
    } catch {
      return null
    }
    return captureSchoolRequest({ body: fetchBody, headers: fetchHeaders, method: fetchMethod, url: fetchUrl })
  }
  function patchedFetch(fetchInput, fetchInit) {
    let responsePromise = originalFetch.call(this, fetchInput, fetchInit);
    return captureFetchRequest(fetchInput, fetchInit)
      .then(async fetchCapture => {
        if (fetchCapture && shouldCaptureResponse) {
          restoreNativeApis();
          try {
            let response = await responsePromise,
              responseText = "function" == typeof response?.clone ? await response.clone().text() : null;
            settleCapture({
              ...fetchCapture,
              responseEvidence: buildResponseEvidence(response?.status, responseText)
            })
          } catch {
            settleCapture({
              ...fetchCapture,
              responseEvidence: { candidateTexts: [], httpStatus: 0, status: "failed" }
            })
          }
        }
      })
      .catch(() => undefined),
      responsePromise
  }
  let captureController = {
    captureId: options.captureId,
    cancel: () => settleCapture(null),
    inspect: () => isSettled ? { captured: settledCapture ?? null, status: "settled" } : { status: hasMatchedRequest ? "pending" : "idle" },
    consume: () => isConsumed
      ? Promise.resolve(null)
      : (isConsumed = true, isSettled)
        ? (mainWindow[captureGlobalKey] === captureController && delete mainWindow[captureGlobalKey],
          Promise.resolve(settledCapture ?? null))
        : new Promise(resolve => {
          consumeWaiters.push(consumedCapture => {
            mainWindow[captureGlobalKey] === captureController && delete mainWindow[captureGlobalKey],
              resolve(consumedCapture)
          })
        })
  };
  return mainWindow[captureGlobalKey] = captureController,
    mainWindow.fetch = patchedFetch,
    NativeXMLHttpRequest.prototype.open = patchedOpen,
    NativeXMLHttpRequest.prototype.setRequestHeader = patchedSetRequestHeader,
    NativeXMLHttpRequest.prototype.send = patchedSend,
    expiryTimer = setTimeout(() => settleCapture(null), Math.max(0, expiresAt - Date.now())),
    true
}
function consumePhenomSchoolCaptureInMainWorld({ captureId: captureId }) {
  let controller = window.__ti_phenom_school_capture_v1;
  return controller && controller.captureId === captureId && "function" == typeof controller.consume
    ? controller.consume()
    : Promise.resolve(null)
}
function inspectPhenomSchoolCaptureInMainWorld({ captureId: captureId }) {
  let controller = window.__ti_phenom_school_capture_v1;
  return controller && controller.captureId === captureId && "function" == typeof controller.inspect
    ? controller.inspect()
    : { captured: null, status: "settled" }
}
let PHENOM_SCHOOL_MAIN_WORLD_CAPTURE_TTL_MS = 15e3,
  captureSessions = new Map;
function findActiveSession(sessionKey) {
  let session = captureSessions.get(sessionKey.captureId);
  return session
    ? Date.now() >= session.expiresAt
      ? (clearTimeout(session.timer),
        captureSessions.delete(session.captureId),
        null)
      : session.tabId === sessionKey.tabId && session.frameId === sessionKey.frameId && session.pageUrl === sessionKey.pageUrl
        ? session
        : null
    : null
}
function preparePhenomSchoolMainWorldCaptureSession({
  captureId: captureId,
  captureResponse: captureResponse = false,
  expectedValue: expectedValue,
  frameId: frameId,
  pageUrl: pageUrl,
  tabId: tabId,
  ttlMs: ttlMs = 15e3
}) {
  for (let existingSession of captureSessions.values())
    existingSession.tabId === tabId
      && existingSession.frameId === frameId
      && (clearTimeout(existingSession.timer),
        captureSessions.delete(existingSession.captureId));
  let expiresAt = Date.now() + ttlMs,
    session = {
      captureId: captureId,
      captureResponse: captureResponse,
      expectedValue: expectedValue,
      expiresAt: expiresAt,
      frameId: frameId,
      pageUrl: pageUrl,
      tabId: tabId,
      timer: setTimeout(
        () => {
          captureSessions.get(captureId) === session && captureSessions.delete(captureId)
        },
        ttlMs
      )
    };
  captureSessions.set(captureId, session)
}
function getPhenomSchoolMainWorldCaptureSession(sessionKey) {
  let session = findActiveSession(sessionKey);
  return session
    ? {
      captureResponse: session.captureResponse,
      expectedValue: session.expectedValue,
      pageUrl: session.pageUrl
    }
    : null
}
function storePhenomSchoolMainWorldCapture(sessionKey, captured) {
  let session = findActiveSession(sessionKey);
  return !!session && (session.captured = JSON.parse(JSON.stringify(captured)), true)
}
function consumeStoredPhenomSchoolMainWorldCapture(sessionKey) {
  let session = findActiveSession(sessionKey);
  return session?.captured
    ? (clearTimeout(session.timer),
      captureSessions.delete(session.captureId),
      JSON.parse(JSON.stringify(session.captured)))
    : null
}
function parseHttpsUrl(rawUrl) {
  try {
    let parsedUrl = new URL(String(rawUrl));
    return "https:" !== parsedUrl.protocol || parsedUrl.username || parsedUrl.password ? null : parsedUrl
  } catch {
    return null
  }
}
function sanitizeCapturedPhenomSchoolRequest({ captureId: captureId, captured: captured, expectedValue: expectedValue, pageUrl: pageUrl }) {
  let responseEvidence;
  if (!captured || "object" != typeof captured || Array.isArray(captured)) return null;
  let parsedPageUrl = parseHttpsUrl(pageUrl),
    requestUrl = parseHttpsUrl(captured.url);
  if (captured.requestId !== `main-world:${captureId}`
    || "POST" !== captured.method
    || !parsedPageUrl
    || !requestUrl
    || requestUrl.origin !== parsedPageUrl.origin
    || "/applySubmit" !== requestUrl.pathname
    || requestUrl.hash)
    return null;
  let body = captured.body, formData = body?.formData;
  if (!body
    || "object" != typeof body
    || Array.isArray(body)
    || "applyGetReferences" !== body.ddoKey
    || !formData
    || "object" != typeof formData
    || Array.isArray(formData)
    || "getSchools" !== formData.applyddokey
    || "string" != typeof formData.refNum
    || !formData.refNum.trim()
    || formData.value !== expectedValue
    || !captured.headers
    || "object" != typeof captured.headers
    || Array.isArray(captured.headers))
    return null;
  let headers = {};
  for (let[headerName, headerValue]of Object.entries(captured.headers)) {
    let lowerName = headerName.toLowerCase();
    if (!ALLOWED_HEADER_NAMES.has(lowerName) || "string" != typeof headerValue) return null;
    headers[lowerName] = headerValue
  }
  if (undefined !== captured.responseEvidence) {
    let rawEvidence = captured.responseEvidence;
    if (!rawEvidence
      || "object" != typeof rawEvidence
      || Array.isArray(rawEvidence)
      || !["ready", "no-results", "failed"].includes(rawEvidence.status)
      || !Number.isInteger(rawEvidence.httpStatus)
      || rawEvidence.httpStatus < 0
      || rawEvidence.httpStatus > 599
      || !Array.isArray(rawEvidence.candidateTexts)
      || rawEvidence.candidateTexts.length > 25
      || rawEvidence.candidateTexts.some(candidateText => "string" != typeof candidateText || !candidateText.trim() || candidateText.length > 512)
      || "ready" === rawEvidence.status
        && (rawEvidence.httpStatus < 200 || rawEvidence.httpStatus >= 300 || 0 === rawEvidence.candidateTexts.length)
      || "no-results" === rawEvidence.status
        && (rawEvidence.httpStatus < 200 || rawEvidence.httpStatus >= 300 || 0 !== rawEvidence.candidateTexts.length)
      || "failed" === rawEvidence.status && 0 !== rawEvidence.candidateTexts.length)
      return null;
    responseEvidence = {
      candidateTexts: [...rawEvidence.candidateTexts],
      httpStatus: rawEvidence.httpStatus,
      status: rawEvidence.status
    }
  }
  return {
    requestId: captured.requestId,
    method: "POST",
    url: requestUrl.toString(),
    pageUrl: parsedPageUrl.toString(),
    body: JSON.parse(JSON.stringify(body)),
    headers: headers,
    ...responseEvidence ? { responseEvidence: responseEvidence } : {}
  }
}

var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "installMetaCareersLocationCaptureInMainWorld",
    () => installMetaCareersLocationCaptureInMainWorld
  ),
  parcelHelpers.export(
    exports,
    "consumeMetaCareersLocationCaptureInMainWorld",
    () => consumeMetaCareersLocationCaptureInMainWorld
  ),
  parcelHelpers.export(
    exports,
    "META_CAREERS_LOCATION_CAPTURE_TTL_MS",
    () => META_CAREERS_LOCATION_CAPTURE_TTL_MS
  ),
  parcelHelpers.export(
    exports,
    "prepareMetaCareersLocationCaptureSession",
    () => prepareMetaCareersLocationCaptureSession
  ),
  parcelHelpers.export(
    exports,
    "takeMetaCareersLocationCaptureSession",
    () => takeMetaCareersLocationCaptureSession
  ),
  parcelHelpers.export(exports, "isMetaCareersPageUrl", () => isMetaCareersPageUrl),
  parcelHelpers.export(
    exports,
    "sanitizeCapturedMetaCareersLocationRequest",
    () => sanitizeCapturedMetaCareersLocationRequest
  );
let ALLOWED_HEADER_NAMES = new Set(["accept", "accept-language", "content-type", "x-asbd-id", "x-fb-lsd", "x-requested-with"]);
function installMetaCareersLocationCaptureInMainWorld(options) {
  let settledCapture, cleanupTimer;
  let captureKey = "__ti_meta_location_capture_v1",
    allowedHeaderNames = new Set(["accept", "accept-language", "content-type", "x-asbd-id", "x-fb-lsd", "x-requested-with"]),
    pageWindow = window,
    XhrConstructor = pageWindow.XMLHttpRequest,
    requestedTtlMs = Number(options?.ttlMs),
    ttlMs = Number.isFinite(requestedTtlMs) && requestedTtlMs > 0 ? requestedTtlMs : 5e3,
    expiresAt = Date.now() + ttlMs;
  if (!options
    || "string" != typeof options.captureId
    || !options.captureId
    || "string" != typeof options.expectedValue
    || !XhrConstructor?.prototype
    || "function" != typeof pageWindow.fetch)
    return false;
  let previousCapture = pageWindow[captureKey];
  previousCapture && "function" == typeof previousCapture.cancel && previousCapture.cancel();
  let originalFetch = pageWindow.fetch,
    originalOpen = XhrConstructor.prototype.open,
    originalSetRequestHeader = XhrConstructor.prototype.setRequestHeader,
    originalSend = XhrConstructor.prototype.send,
    xhrRequestInfo = new WeakMap,
    consumeWaiters = [],
    isConsumed = false,
    isSettled = false;
  function pickAllowedHeaders(headersInit) {
    let pickedHeaders = {};
    if (!headersInit) return pickedHeaders;
    let addHeader = (name, value) => {
      let lowerName = String(name).toLowerCase();
      allowedHeaderNames.has(lowerName) && null != value && (pickedHeaders[lowerName] = String(value))
    };
    if (Array.isArray(headersInit)) for (let headerPair of headersInit)
      Array.isArray(headerPair) && headerPair.length >= 2 && addHeader(headerPair[0], headerPair[1]);
    else if ("function" == typeof headersInit.forEach) headersInit.forEach((headerValue, headerName) => addHeader(headerName, headerValue));
    else if ("object" == typeof headersInit) for (let[entryName, entryValue]of Object.entries(headersInit))
      addHeader(entryName, entryValue);
    return pickedHeaders
  }
  function settleCapture(capturedRequest) {
    if (!isSettled) {
      for (let waiter of (isSettled = true,
        settledCapture = capturedRequest,
        cleanupTimer && clearTimeout(cleanupTimer),
        pageWindow.fetch === patchedFetch && (pageWindow.fetch = originalFetch),
        XhrConstructor.prototype.open === patchedOpen && (XhrConstructor.prototype.open = originalOpen),
        XhrConstructor.prototype.setRequestHeader === patchedSetRequestHeader
          && (XhrConstructor.prototype.setRequestHeader = originalSetRequestHeader),
        XhrConstructor.prototype.send === patchedSend && (XhrConstructor.prototype.send = originalSend),
        consumeWaiters.splice(0)))
        waiter(capturedRequest);
      capturedRequest && !isConsumed
        ? cleanupTimer = setTimeout(
          () => {
            settledCapture = null,
              pageWindow[captureKey] === captureHandle && delete pageWindow[captureKey]
          },
          Math.max(0, expiresAt - Date.now())
        )
        : pageWindow[captureKey] === captureHandle && delete pageWindow[captureKey]
    }
  }
  function inspectRequest({ body: body, headers: headers, method: method, url: url }) {
    if (isSettled || "POST" !== String(method).toUpperCase()) return;
    let typeaheadUrl = function (rawUrl) {
      try {
        let parsedUrl = new URL(String(rawUrl), String(pageWindow.location?.href ?? ""));
        if ("https://www.metacareers.com" !== parsedUrl.origin
          || "/ajax/typeahead/global_cities.php" !== parsedUrl.pathname
          || parsedUrl.username
          || parsedUrl.password
          || parsedUrl.hash)
          return null;
        return parsedUrl.toString()
      } catch {
        return null
      }
    }(url);
    if (!typeaheadUrl) return;
    let formData = function (rawBody) {
      let bodyEntries;
      if ("string" == typeof rawBody) bodyEntries = new URLSearchParams(rawBody);
      else {
        if (!rawBody || "function" != typeof rawBody.entries) return null;
        bodyEntries = rawBody.entries()
      }
      try {
        let formFields = {};
        for (let[fieldName, fieldValue]of bodyEntries) {
          if ("string" != typeof fieldValue) continue;
          let fieldKey = String(fieldName);
          (formFields[fieldKey] ??= []).push(fieldValue)
        }
        return Object.keys(formFields).length > 0 ? formFields : null
      } catch {
        return null
      }
    }(body);
    formData
      && formData.value?.[0] === options.expectedValue
      && settleCapture({
        requestId: `main-world:${options.captureId}`,
        method: "POST",
        url: typeaheadUrl,
        pageUrl: String(pageWindow.location?.href ?? ""),
        formData: formData,
        headers: headers
      })
  }
  function patchedOpen(method, url, ...restArgs) {
    return xhrRequestInfo.set(this, { headers: {}, method: method, url: url }),
      originalOpen.call(this, method, url, ...restArgs)
  }
  function patchedSetRequestHeader(headerName, headerValue) {
    let requestInfo = xhrRequestInfo.get(this);
    return requestInfo && Object.assign(requestInfo.headers, pickAllowedHeaders([[headerName, headerValue]])),
      originalSetRequestHeader.call(this, headerName, headerValue)
  }
  function patchedSend(body) {
    let requestInfo = xhrRequestInfo.get(this);
    return requestInfo && inspectRequest({ ...requestInfo, body: body }),
      originalSend.call(this, body)
  }
  async function inspectFetchRequest(input, init) {
    let request = input && "object" == typeof input && "string" == typeof input.url ? input : null,
      method = init?.method ?? request?.method ?? "GET",
      url = request?.url ?? input,
      headers = {
        ...pickAllowedHeaders(request?.headers),
        ...pickAllowedHeaders(init?.headers)
      },
      body = init && "body" in init ? init.body : undefined;
    if (null == body && "function" == typeof request?.clone) try {
      body = await request.clone().text()
    } catch {
      return
    }
    inspectRequest({ body: body, headers: headers, method: method, url: url })
  }
  function patchedFetch(input, init) {
    return inspectFetchRequest(input, init).catch(() => undefined),
      originalFetch.call(this, input, init)
  }
  let captureHandle = {
    captureId: options.captureId,
    cancel: () => settleCapture(null),
    consume: () => isConsumed
      ? Promise.resolve(null)
      : (isConsumed = true, isSettled)
        ? (pageWindow[captureKey] === captureHandle && delete pageWindow[captureKey],
          Promise.resolve(settledCapture ?? null))
        : new Promise(resolve => {
          consumeWaiters.push(captured => {
            pageWindow[captureKey] === captureHandle && delete pageWindow[captureKey],
              resolve(captured)
          })
        })
  };
  return pageWindow[captureKey] = captureHandle,
    pageWindow.fetch = patchedFetch,
    XhrConstructor.prototype.open = patchedOpen,
    XhrConstructor.prototype.setRequestHeader = patchedSetRequestHeader,
    XhrConstructor.prototype.send = patchedSend,
    cleanupTimer = setTimeout(() => settleCapture(null), Math.max(0, expiresAt - Date.now())),
    true
}
function consumeMetaCareersLocationCaptureInMainWorld({ captureId: captureId }) {
  let pageWindow = window,
    captureHandle = pageWindow.__ti_meta_location_capture_v1;
  return captureHandle && captureHandle.captureId === captureId && "function" == typeof captureHandle.consume
    ? captureHandle.consume()
    : Promise.resolve(null)
}
let META_CAREERS_LOCATION_CAPTURE_TTL_MS = 5e3,
  captureSessions = new Map;
function prepareMetaCareersLocationCaptureSession({
  captureId: captureId,
  expectedValue: expectedValue,
  frameId: frameId,
  pageUrl: pageUrl,
  tabId: tabId,
  ttlMs: ttlMs = 5e3
}) {
  for (let existingSession of captureSessions.values())
    existingSession.tabId === tabId
      && existingSession.frameId === frameId
      && (clearTimeout(existingSession.timer),
        captureSessions.delete(existingSession.captureId));
  let expiresAt = Date.now() + ttlMs,
    session = {
      captureId: captureId,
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
function takeMetaCareersLocationCaptureSession({ captureId: captureId, frameId: frameId, pageUrl: pageUrl, tabId: tabId }) {
  let session = captureSessions.get(captureId);
  return session
    ? Date.now() >= session.expiresAt
      ? (clearTimeout(session.timer),
        captureSessions.delete(captureId),
        null)
      : session.tabId !== tabId || session.frameId !== frameId || session.pageUrl !== pageUrl
        ? null
        : (clearTimeout(session.timer),
          captureSessions.delete(captureId),
          { expectedValue: session.expectedValue, pageUrl: session.pageUrl })
    : null
}
function parseMetaCareersUrl(url, requireTypeaheadPath) {
  try {
    let parsedUrl = new URL(String(url));
    if ("https://www.metacareers.com" !== parsedUrl.origin
      || requireTypeaheadPath && "/ajax/typeahead/global_cities.php" !== parsedUrl.pathname
      || parsedUrl.username
      || parsedUrl.password
      || parsedUrl.hash)
      return null;
    return parsedUrl
  } catch {
    return null
  }
}
function isMetaCareersPageUrl(url) {
  return !!parseMetaCareersUrl(url, false)
}
function sanitizeCapturedMetaCareersLocationRequest({ captureId: captureId, captured: captured, expectedValue: expectedValue, pageUrl: pageUrl }) {
  if (!captured || "object" != typeof captured || Array.isArray(captured)) return null;
  let requestUrl = parseMetaCareersUrl(captured.url, true),
    parsedPageUrl = parseMetaCareersUrl(pageUrl, false);
  if (captured.requestId !== `main-world:${captureId}`
    || "POST" !== captured.method
    || !requestUrl
    || !parsedPageUrl
    || !captured.formData
    || "object" != typeof captured.formData
    || Array.isArray(captured.formData)
    || !captured.headers
    || "object" != typeof captured.headers
    || Array.isArray(captured.headers))
    return null;
  let formData = {};
  for (let[fieldName, fieldValues]of Object.entries(captured.formData)) {
    if (!Array.isArray(fieldValues) || fieldValues.some(fieldValue => "string" != typeof fieldValue)) return null;
    formData[fieldName] = [...fieldValues]
  }
  if (formData.value?.[0] !== expectedValue || !expectedValue) return null;
  let headers = {};
  for (let[headerName, headerValue]of Object.entries(captured.headers)) {
    let lowerHeaderName = headerName.toLowerCase();
    if (!ALLOWED_HEADER_NAMES.has(lowerHeaderName) || "string" != typeof headerValue) return null;
    headers[lowerHeaderName] = headerValue
  }
  return {
    requestId: captured.requestId,
    method: "POST",
    url: requestUrl.toString(),
    pageUrl: parsedPageUrl.toString(),
    formData: formData,
    headers: headers
  }
}

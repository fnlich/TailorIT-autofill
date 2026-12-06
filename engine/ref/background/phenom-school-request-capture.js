var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "createPhenomSchoolRequestCapture",
    () => createPhenomSchoolRequestCapture
  ),
  parcelHelpers.export(exports, "phenomSchoolRequestCapture", () => phenomSchoolRequestCapture),
  parcelHelpers.export(
    exports,
    "installPhenomSchoolRequestCapture",
    () => installPhenomSchoolRequestCapture
  );
let CAPTURED_HEADER_NAMES = new Set(["accept", "accept-language", "content-type", "cookie", "origin", "referer", "x-csrf-token"]);
function isPlainObject(value) {
  return "object" == typeof value && null !== value && !Array.isArray(value)
}
function isSchoolRequestForPage(details, pageUrl, documentId) {
  if ("POST" !== details.method.toUpperCase()) return false;
  try {
    let requestUrl = new URL(details.url),
      parsedPageUrl = new URL(pageUrl);
    if ("https:" !== requestUrl.protocol
      || "https:" !== parsedPageUrl.protocol
      || requestUrl.origin !== parsedPageUrl.origin
      || "/applySubmit" !== requestUrl.pathname
      || requestUrl.username
      || requestUrl.password
      || requestUrl.hash
      || parsedPageUrl.username
      || parsedPageUrl.password
      || undefined !== documentId && undefined !== details.documentId && details.documentId !== documentId)
      return false;
    if (details.initiator) {
      let initiatorUrl = new URL(details.initiator);
      return "https:" === initiatorUrl.protocol
        && !initiatorUrl.username
        && !initiatorUrl.password
        && initiatorUrl.origin === parsedPageUrl.origin
    }
    return true
  } catch {
    return false
  }
}
function cloneJson(value) {
  return JSON.parse(JSON.stringify(value))
}
function toCompletedCapture(capture) {
  return capture.requestId && capture.url && capture.body && capture.headers
    ? {
      requestId: capture.requestId,
      url: capture.url,
      pageUrl: capture.pageUrl,
      body: cloneJson(capture.body),
      headers: { ...capture.headers }
    }
    : null
}
function createPhenomSchoolRequestCapture(options = {}) {
  let now = options.now ?? Date.now,
    ttlMs = options.ttlMs ?? 5e3,
    maxPendingHeadersOption = options.maxPendingHeaders,
    maxPendingHeaders = "number" == typeof maxPendingHeadersOption && Number.isFinite(maxPendingHeadersOption)
      ? Math.max(1, Math.floor(maxPendingHeadersOption))
      : 16,
    createCaptureId = options.createCaptureId ?? (() => crypto.randomUUID()),
    captures = new Map;
  function notifyReadyWaiters(capture, isReady) {
    for (let waiter of capture.readyWaiters) waiter(isReady);
    capture.readyWaiters.clear()
  }
  function removeCapture(capture, reason) {
    captures.get(capture.captureId) === capture
      && (captures.delete(capture.captureId),
        capture.expiryTimer && clearTimeout(capture.expiryTimer),
        notifyReadyWaiters(capture, false),
        "consumed" !== reason
          && options.onIncomplete?.({
            reason: reason,
            tabId: capture.tabId,
            hasRequestBody: !!capture.body,
            hasHeaders: !!capture.headers,
            pendingHeaderCount: capture.pendingHeaders.size
          }),
        capture.pendingHeaders.clear(),
        capture.pendingHeadersOverflowed = false)
  }
  function notifyIfReady(capture) {
    toCompletedCapture(capture) && notifyReadyWaiters(capture, true)
  }
  function pruneExpired() {
    let currentTime = now();
    for (let capture of captures.values())
      currentTime >= capture.expiresAt && removeCapture(capture, "expired")
  }
  return {
    prepare: function ({ tabId: tabId, pageUrl: pageUrl, documentId: documentId, expectedValue: expectedValue }) {
      pruneExpired();
      let captureId = function () {
        for (let attempt = 0; attempt < 8; attempt += 1) {
          let candidateId = createCaptureId();
          if (!captures.has(candidateId)) return candidateId
        }
        throw Error("Failed to create a unique capture ID")
      }();
      for (let existingCapture of captures.values())
        existingCapture.tabId === tabId && removeCapture(existingCapture, "superseded");
      let capture = {
        captureId: captureId,
        tabId: tabId,
        pageUrl: pageUrl,
        documentId: documentId,
        expectedValue: expectedValue,
        expiresAt: now() + ttlMs,
        pendingHeaders: new Map,
        pendingHeadersOverflowed: false,
        readyWaiters: new Set
      };
      return captures.set(captureId, capture),
        capture.expiryTimer = setTimeout(() => removeCapture(capture, "expired"), ttlMs),
        captureId
    },
    onBeforeRequest: function (details) {
      pruneExpired();
      let capture = [...captures.values()].find(candidate => candidate.tabId === details.tabId
        && !candidate.requestId
        && isSchoolRequestForPage(details, candidate.pageUrl, candidate.documentId));
      if (!capture || capture.pendingHeadersOverflowed && !capture.pendingHeaders.has(details.requestId)) return;
      let body = function (requestBody, expectedValue) {
        let parsedBody = function (rawParts) {
          if (!rawParts?.length) return null;
          try {
            let chunks = rawParts.map(({ bytes: bytes }) => bytes ? new Uint8Array(bytes) : null).filter(byteArray => !!byteArray);
            if (0 === chunks.length) return null;
            let totalLength = chunks.reduce((total, part) => total + part.length, 0),
              merged = new Uint8Array(totalLength),
              offset = 0;
            for (let chunk of chunks) merged.set(chunk, offset), offset += chunk.length;
            return JSON.parse(new TextDecoder().decode(merged))
          } catch {
            return null
          }
        }(requestBody?.raw);
        if (!isPlainObject(parsedBody) || !isPlainObject(parsedBody.formData)) return null;
        let formData = parsedBody.formData;
        return "applyGetReferences" !== parsedBody.ddoKey
          || "string" != typeof formData.refNum
          || 0 === formData.refNum.trim().length
          || "getSchools" !== formData.applyddokey
          || formData.value !== expectedValue
          ? null
          : cloneJson(parsedBody)
      }(
        details.requestBody,
        capture.expectedValue
      );
      if (!body) return;
      capture.requestId = details.requestId,
        capture.url = details.url,
        capture.body = body;
      let pendingEntry = capture.pendingHeaders.get(details.requestId);
      pendingEntry?.url === details.url && (capture.headers = { ...pendingEntry.headers }),
        capture.pendingHeaders.clear(),
        capture.pendingHeadersOverflowed = false,
        notifyIfReady(capture)
    },
    onBeforeSendHeaders: function (details) {
      pruneExpired();
      let capture = [...captures.values()].find(candidate => candidate.tabId === details.tabId && isSchoolRequestForPage(details, candidate.pageUrl, candidate.documentId));
      if (!capture) return;
      let headers = function (requestHeaders) {
        let pickedHeaders = {};
        for (let header of requestHeaders ?? []) {
          let lowerName = header.name.toLowerCase();
          CAPTURED_HEADER_NAMES.has(lowerName) && "string" == typeof header.value && (pickedHeaders[lowerName] = header.value)
        }
        return pickedHeaders
      }(details.requestHeaders);
      if (capture.requestId === details.requestId && capture.url === details.url) {
        capture.headers = headers, notifyIfReady(capture);
        return
      }
      if (!capture.requestId) {
        for (capture.pendingHeaders.delete(details.requestId); capture.pendingHeaders.size >= maxPendingHeaders;) {
          let oldestRequestId = capture.pendingHeaders.keys().next().value;
          if ("string" != typeof oldestRequestId) break;
          capture.pendingHeaders.delete(oldestRequestId),
            capture.pendingHeadersOverflowed = true
        }
        capture.pendingHeaders.set(details.requestId, { url: details.url, headers: headers })
      }
    },
    waitUntilReady: async function ({ captureId: captureId, tabId: tabId }) {
      pruneExpired();
      let capture = captures.get(captureId);
      return !!capture
        && capture.tabId === tabId
        && (!!toCompletedCapture(capture) || new Promise(resolve => {
          capture.readyWaiters.add(resolve)
        }))
    },
    consume: function ({ captureId: captureId, tabId: tabId }) {
      pruneExpired();
      let capture = captures.get(captureId);
      if (!capture || capture.tabId !== tabId) return null;
      let completedCapture = toCompletedCapture(capture);
      return completedCapture ? (removeCapture(capture, "consumed"), completedCapture) : null
    },
    getDiagnostics: function () {
      pruneExpired();
      let pendingHeaderRequests = 0;
      for (let capture of captures.values()) pendingHeaderRequests += capture.pendingHeaders.size;
      return {
        activeCaptures: captures.size,
        pendingHeaderRequests: pendingHeaderRequests
      }
    }
  }
}
let phenomSchoolRequestCapture = createPhenomSchoolRequestCapture({
  onIncomplete: lifecycleInfo => console.warn("[Phenom][school-capture] lifecycle", lifecycleInfo)
});
function installPhenomSchoolRequestCapture({ webRequest: webRequest, capture: capture = phenomSchoolRequestCapture }) {
  let requestFilter = { urls: ["https://*/applySubmit*"], types: ["xmlhttprequest"] };
  webRequest.onBeforeRequest.addListener(
    details => capture.onBeforeRequest(details),
    requestFilter,
    ["requestBody"]
  ),
    webRequest.onBeforeSendHeaders.addListener(
      details => capture.onBeforeSendHeaders(details),
      requestFilter,
      ["requestHeaders", "extraHeaders"]
    )
}

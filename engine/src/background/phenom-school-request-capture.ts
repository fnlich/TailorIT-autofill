import { CAPTURED_HEADER_NAMES } from "../constants/background";
function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isSchoolRequestForPage(details, pageUrl, documentId) {
  if (details.method.toUpperCase() !== "POST") return false;
  try {
    const requestUrl = new URL(details.url);
    const parsedPageUrl = new URL(pageUrl);
    if (requestUrl.protocol !== "https:" || parsedPageUrl.protocol !== "https:" || requestUrl.origin !== parsedPageUrl.origin || requestUrl.pathname !== "/applySubmit" || requestUrl.username || requestUrl.password || requestUrl.hash || parsedPageUrl.username || parsedPageUrl.password || documentId !== undefined && details.documentId !== undefined && details.documentId !== documentId) return false;
    if (details.initiator) {
      const initiatorUrl = new URL(details.initiator);
      return initiatorUrl.protocol === "https:" && !initiatorUrl.username && !initiatorUrl.password && initiatorUrl.origin === parsedPageUrl.origin;
    }
    return true;
  } catch {
    return false;
  }
}
function cloneJson(value) {
  return JSON.parse(JSON.stringify(value));
}
function toCompletedCapture(capture) {
  return capture.requestId && capture.url && capture.body && capture.headers ? {
    requestId: capture.requestId,
    url: capture.url,
    pageUrl: capture.pageUrl,
    body: cloneJson(capture.body),
    headers: {
      ...capture.headers
    }
  } : null;
}
export function createPhenomSchoolRequestCapture(options: Record<string, any> = {}) {
  const now = options.now ?? Date.now;
  const ttlMs = options.ttlMs ?? 5000;
  const maxPendingHeadersOption = options.maxPendingHeaders;
  const maxPendingHeaders = typeof maxPendingHeadersOption === "number" && Number.isFinite(maxPendingHeadersOption) ? Math.max(1, Math.floor(maxPendingHeadersOption)) : 16;
  const createCaptureId = options.createCaptureId ?? (() => crypto.randomUUID());
  const captures = new Map();
  function notifyReadyWaiters(capture, isReady) {
    for (const waiter of capture.readyWaiters) waiter(isReady);
    capture.readyWaiters.clear();
  }
  function removeCapture(capture, reason) {
    if (captures.get(capture.captureId) === capture) {
      captures.delete(capture.captureId);
      if (capture.expiryTimer) clearTimeout(capture.expiryTimer);
      notifyReadyWaiters(capture, false);
      if (reason !== "consumed") options.onIncomplete?.({
        reason,
        tabId: capture.tabId,
        hasRequestBody: !!capture.body,
        hasHeaders: !!capture.headers,
        pendingHeaderCount: capture.pendingHeaders.size
      });
      capture.pendingHeaders.clear();
      capture.pendingHeadersOverflowed = false;
    }
  }
  function notifyIfReady(capture) {
    if (toCompletedCapture(capture)) notifyReadyWaiters(capture, true);
  }
  function pruneExpired() {
    const currentTime = now();
    for (const capture of captures.values()) if (currentTime >= capture.expiresAt) removeCapture(capture, "expired");
  }
  return {
    prepare: function ({
      tabId,
      pageUrl,
      documentId,
      expectedValue
    }) {
      pruneExpired();
      const captureId = function () {
        for (let attempt = 0; attempt < 8; attempt += 1) {
          const candidateId = createCaptureId();
          if (!captures.has(candidateId)) return candidateId;
        }
        throw Error("Failed to create a unique capture ID");
      }();
      for (const existingCapture of captures.values()) if (existingCapture.tabId === tabId) removeCapture(existingCapture, "superseded");
      const capture: Record<string, any> = {
        captureId,
        tabId,
        pageUrl,
        documentId,
        expectedValue,
        expiresAt: now() + ttlMs,
        pendingHeaders: new Map(),
        pendingHeadersOverflowed: false,
        readyWaiters: new Set()
      };
      captures.set(captureId, capture);
      capture.expiryTimer = setTimeout(() => removeCapture(capture, "expired"), ttlMs);
      return captureId;
    },
    onBeforeRequest: function (details) {
      pruneExpired();
      const capture = [...captures.values()].find(candidate => candidate.tabId === details.tabId && !candidate.requestId && isSchoolRequestForPage(details, candidate.pageUrl, candidate.documentId));
      if (!capture || capture.pendingHeadersOverflowed && !capture.pendingHeaders.has(details.requestId)) return;
      const body = function (requestBody, expectedValue) {
        const parsedBody = function (rawParts) {
          if (!rawParts?.length) return null;
          try {
            const chunks = rawParts.map(({
              bytes
            }) => bytes ? new Uint8Array(bytes) : null).filter(byteArray => !!byteArray);
            if (chunks.length === 0) return null;
            const totalLength = chunks.reduce((total, part) => total + part.length, 0);
            const merged = new Uint8Array(totalLength);
            let offset = 0;
            for (const chunk of chunks) {
              merged.set(chunk, offset);
              offset += chunk.length;
            }
            return JSON.parse(new TextDecoder().decode(merged));
          } catch {
            return null;
          }
        }(requestBody?.raw);
        if (!isPlainObject(parsedBody) || !isPlainObject(parsedBody.formData)) return null;
        const formData = parsedBody.formData;
        return parsedBody.ddoKey !== "applyGetReferences" || typeof formData.refNum !== "string" || formData.refNum.trim().length === 0 || formData.applyddokey !== "getSchools" || formData.value !== expectedValue ? null : cloneJson(parsedBody);
      }(details.requestBody, capture.expectedValue);
      if (!body) return;
      capture.requestId = details.requestId;
      capture.url = details.url;
      capture.body = body;
      const pendingEntry = capture.pendingHeaders.get(details.requestId);
      if (pendingEntry?.url === details.url) capture.headers = {
        ...pendingEntry.headers
      };
      capture.pendingHeaders.clear();
      capture.pendingHeadersOverflowed = false;
      notifyIfReady(capture);
    },
    onBeforeSendHeaders: function (details) {
      pruneExpired();
      const capture = [...captures.values()].find(candidate => candidate.tabId === details.tabId && isSchoolRequestForPage(details, candidate.pageUrl, candidate.documentId));
      if (!capture) return;
      const headers = function (requestHeaders) {
        const pickedHeaders = {};
        for (const header of requestHeaders ?? []) {
          const lowerName = header.name.toLowerCase();
          if (CAPTURED_HEADER_NAMES.has(lowerName) && typeof header.value === "string") pickedHeaders[lowerName] = header.value;
        }
        return pickedHeaders;
      }(details.requestHeaders);
      if (capture.requestId === details.requestId && capture.url === details.url) {
        capture.headers = headers;
        notifyIfReady(capture);
        return;
      }
      if (!capture.requestId) {
        capture.pendingHeaders.delete(details.requestId);
        while (capture.pendingHeaders.size >= maxPendingHeaders) {
          const oldestRequestId = capture.pendingHeaders.keys().next().value;
          if (typeof oldestRequestId !== "string") break;
          capture.pendingHeaders.delete(oldestRequestId);
          capture.pendingHeadersOverflowed = true;
        }
        capture.pendingHeaders.set(details.requestId, {
          url: details.url,
          headers
        });
      }
    },
    waitUntilReady: async function ({
      captureId,
      tabId
    }) {
      pruneExpired();
      const capture = captures.get(captureId);
      return !!capture && capture.tabId === tabId && (!!toCompletedCapture(capture) || new Promise(resolve => {
        capture.readyWaiters.add(resolve);
      }));
    },
    consume: function ({
      captureId,
      tabId
    }) {
      pruneExpired();
      const capture = captures.get(captureId);
      if (!capture || capture.tabId !== tabId) return null;
      const completedCapture = toCompletedCapture(capture);
      return completedCapture ? (removeCapture(capture, "consumed"), completedCapture) : null;
    },
    getDiagnostics: function () {
      pruneExpired();
      let pendingHeaderRequests = 0;
      for (const capture of captures.values()) pendingHeaderRequests += capture.pendingHeaders.size;
      return {
        activeCaptures: captures.size,
        pendingHeaderRequests
      };
    }
  };
}
export const phenomSchoolRequestCapture = createPhenomSchoolRequestCapture({
  onIncomplete: lifecycleInfo => console.warn("[Phenom][school-capture] lifecycle", lifecycleInfo)
});
export function installPhenomSchoolRequestCapture({
  webRequest,
  capture = phenomSchoolRequestCapture
}) {
  const requestFilter = {
    urls: ["https://*/applySubmit*"],
    types: ["xmlhttprequest"]
  };
  webRequest.onBeforeRequest.addListener(details => capture.onBeforeRequest(details), requestFilter, ["requestBody"]);
  webRequest.onBeforeSendHeaders.addListener(details => capture.onBeforeSendHeaders(details), requestFilter, ["requestHeaders", "extraHeaders"]);
}

import { PHENOM_SCHOOL_MAIN_WORLD_CAPTURE_ALLOWED_HEADER_NAMES, PHENOM_SCHOOL_MAIN_WORLD_CAPTURE_TTL_MS } from "../constants/background";
export function installPhenomSchoolCaptureInMainWorld(options) {
  let settledCapture;
  let expiryTimer;
  const captureGlobalKey = "__ti_phenom_school_capture_v1";
  const allowedHeaderNames = new Set(["accept", "accept-language", "content-type", "x-csrf-token"]);
  const mainWindow = window;
  const NativeXMLHttpRequest = mainWindow.XMLHttpRequest;
  const requestedTtlMs = Number(options?.ttlMs);
  const ttlMs = Number.isFinite(requestedTtlMs) && requestedTtlMs > 0 ? requestedTtlMs : 15000;
  const expiresAt = Date.now() + ttlMs;
  const shouldCaptureResponse = options?.captureResponse === true;
  if (!options || typeof options.captureId !== "string" || !options.captureId || typeof options.expectedValue !== "string" || !options.expectedValue.trim() || !NativeXMLHttpRequest?.prototype || typeof mainWindow.fetch !== "function") return false;
  const previousController = mainWindow[captureGlobalKey];
  if (previousController && typeof previousController.cancel === "function") previousController.cancel();
  const originalFetch = mainWindow.fetch;
  const originalOpen = NativeXMLHttpRequest.prototype.open;
  const originalSetRequestHeader = NativeXMLHttpRequest.prototype.setRequestHeader;
  const originalSend = NativeXMLHttpRequest.prototype.send;
  const xhrRequestInfoMap = new WeakMap();
  const consumeWaiters = [];
  let isConsumed = false;
  let hasMatchedRequest = false;
  let isSettled = false;
  function pickAllowedHeaders(rawHeaders) {
    const pickedHeaders = {};
    if (!rawHeaders) return pickedHeaders;
    const addHeader = (headerName, headerValue) => {
      const lowerName = String(headerName).toLowerCase();
      if (allowedHeaderNames.has(lowerName) && headerValue != null) pickedHeaders[lowerName] = String(headerValue);
    };
    if (Array.isArray(rawHeaders)) {
      for (const headerPair of rawHeaders) if (Array.isArray(headerPair) && headerPair.length >= 2) addHeader(headerPair[0], headerPair[1]);
    } else if (typeof rawHeaders.forEach === "function") rawHeaders.forEach((forEachValue, forEachName) => addHeader(forEachName, forEachValue));else if (typeof rawHeaders === "object") for (const [entryName, entryValue] of Object.entries(rawHeaders)) addHeader(entryName, entryValue);
    return pickedHeaders;
  }
  function buildResponseEvidence(rawStatus, rawResponseBody) {
    const httpStatus = Number.isInteger(Number(rawStatus)) ? Number(rawStatus) : 0;
    let parsedResponse = rawResponseBody;
    if (typeof rawResponseBody === "string") try {
      parsedResponse = JSON.parse(rawResponseBody);
    } catch {
      parsedResponse = null;
    }
    if (httpStatus < 200 || httpStatus >= 300) return {
      candidateTexts: [],
      httpStatus,
      status: "failed"
    };
    const isPlainObject = candidate => !!candidate && typeof candidate === "object" && !Array.isArray(candidate);
    if (!isPlainObject(parsedResponse)) return {
      candidateTexts: [],
      httpStatus,
      status: "failed"
    };
    const applyGetReferences = parsedResponse.applyGetReferences;
    const referencesPayload = isPlainObject(applyGetReferences) ? applyGetReferences : ("status" in parsedResponse || "statusCode" in parsedResponse) && Array.isArray(parsedResponse.data) ? parsedResponse : null;
    if (!referencesPayload) return {
      candidateTexts: [],
      httpStatus,
      status: "failed"
    };
    const payloadStatus = referencesPayload.status;
    const statusCode = referencesPayload.statusCode;
    const schoolItems = referencesPayload.data;
    if (statusCode === "NO_RECORD_FOUND_ERROR") return Array.isArray(schoolItems) && schoolItems.length !== 0 ? {
      candidateTexts: [],
      httpStatus,
      status: "failed"
    } : {
      candidateTexts: [],
      httpStatus,
      status: "no-results"
    };
    if (typeof payloadStatus === "string" && payloadStatus.toLowerCase() !== "success" || typeof statusCode === "string" && statusCode !== "SUCCESS" || !Array.isArray(schoolItems)) return {
      candidateTexts: [],
      httpStatus,
      status: "failed"
    };
    if (schoolItems.length === 0) return {
      candidateTexts: [],
      httpStatus,
      status: "no-results"
    };
    const candidateTexts = [];
    const seenTextKeys = new Set();
    for (const schoolItem of schoolItems) {
      if (!isPlainObject(schoolItem) || typeof schoolItem.value !== "string") return {
        candidateTexts: [],
        httpStatus,
        status: "failed"
      };
      const schoolText = schoolItem.value.replace(/\s+/gu, " ").trim();
      if (!schoolText || schoolText.length > 512 || !/[\p{L}\p{N}]/u.test(schoolText)) return {
        candidateTexts: [],
        httpStatus,
        status: "failed"
      };
      const textKey = schoolText.normalize("NFKC").toLowerCase();
      if (!seenTextKeys.has(textKey) && candidateTexts.length < 25) {
        seenTextKeys.add(textKey);
        candidateTexts.push(schoolText);
      }
    }
    return {
      candidateTexts,
      httpStatus,
      status: "ready"
    };
  }
  function restoreNativeApis() {
    if (mainWindow.fetch === patchedFetch) mainWindow.fetch = originalFetch;
    if (NativeXMLHttpRequest.prototype.open === patchedOpen) NativeXMLHttpRequest.prototype.open = originalOpen;
    if (NativeXMLHttpRequest.prototype.setRequestHeader === patchedSetRequestHeader) NativeXMLHttpRequest.prototype.setRequestHeader = originalSetRequestHeader;
    if (NativeXMLHttpRequest.prototype.send === patchedSend) NativeXMLHttpRequest.prototype.send = originalSend;
  }
  function settleCapture(settledValue) {
    if (!isSettled) {
      for (const waiter of (isSettled = true, settledCapture = settledValue, expiryTimer && clearTimeout(expiryTimer), restoreNativeApis(), consumeWaiters.splice(0))) waiter(settledValue);
      if (settledValue && !isConsumed) expiryTimer = setTimeout(() => {
        settledCapture = null;
        if (mainWindow[captureGlobalKey] === captureController) delete mainWindow[captureGlobalKey];
      }, Math.max(0, expiresAt - Date.now()));else if (mainWindow[captureGlobalKey] === captureController) delete mainWindow[captureGlobalKey];
    }
  }
  function captureSchoolRequest({
    body,
    headers,
    method,
    url
  }) {
    if (isSettled || String(method).toUpperCase() !== "POST") return null;
    const submitUrl = function (rawUrl) {
      try {
        const requestUrl = new URL(String(rawUrl), String(mainWindow.location?.href ?? ""));
        const locationUrl = new URL(String(mainWindow.location?.href ?? ""));
        if (requestUrl.protocol !== "https:" || locationUrl.protocol !== "https:" || requestUrl.origin !== locationUrl.origin || requestUrl.pathname !== "/applySubmit" || requestUrl.username || requestUrl.password || requestUrl.hash) return null;
        return requestUrl.toString();
      } catch {
        return null;
      }
    }(url);
    const sanitizedBody = function (rawBody) {
      try {
        const parsedBody = typeof rawBody === "string" ? JSON.parse(rawBody) : rawBody;
        if (!parsedBody || typeof parsedBody !== "object" || Array.isArray(parsedBody)) return null;
        const formData = parsedBody.formData;
        const bodyRefNum = typeof formData?.refNum === "string" ? formData.refNum.trim() : "";
        const refNum = bodyRefNum || function () {
          const appRefNum = mainWindow.phApp?.refNum;
          if (typeof appRefNum === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(appRefNum.trim())) return appRefNum.trim();
          const scripts = mainWindow.document?.scripts;
          if (!scripts) return "";
          for (const script of Array.from(scripts)) {
            if (script?.src) continue;
            const refNumMatch = String(script?.textContent ?? "").match(/["']refNum["']\s*:\s*["']([A-Za-z0-9_-]{1,80})["']/);
            if (refNumMatch?.[1]) return refNumMatch[1];
          }
          return "";
        }();
        if (parsedBody.ddoKey !== "applyGetReferences" || !formData || typeof formData !== "object" || Array.isArray(formData) || formData.applyddokey !== "getSchools" || !refNum || formData.value !== options.expectedValue) return null;
        const bodyCopy = JSON.parse(JSON.stringify(parsedBody));
        bodyCopy.formData.refNum = refNum;
        return bodyCopy;
      } catch {
        return null;
      }
    }(body);
    if (!submitUrl || !sanitizedBody) return null;
    const capturedRequest = {
      requestId: `main-world:${options.captureId}`,
      method: "POST",
      url: submitUrl,
      pageUrl: String(mainWindow.location?.href ?? ""),
      body: sanitizedBody,
      headers
    };
    hasMatchedRequest = true;
    if (!shouldCaptureResponse) settleCapture(capturedRequest);
    return capturedRequest;
  }
  function patchedOpen(xhrMethod, xhrUrl, ...restArgs) {
    xhrRequestInfoMap.set(this, {
      headers: {},
      method: xhrMethod,
      url: xhrUrl
    });
    return originalOpen.call(this, xhrMethod, xhrUrl, ...restArgs);
  }
  function patchedSetRequestHeader(name, value) {
    const headerRequestInfo = xhrRequestInfoMap.get(this);
    if (headerRequestInfo) Object.assign(headerRequestInfo.headers, pickAllowedHeaders([[name, value]]));
    return originalSetRequestHeader.call(this, name, value);
  }
  function patchedSend(sendBody) {
    const requestInfo = xhrRequestInfoMap.get(this);
    const xhrCapture = requestInfo ? captureSchoolRequest({
      ...requestInfo,
      body: sendBody
    }) : null;
    if (xhrCapture && shouldCaptureResponse) {
      restoreNativeApis();
      const xhr = this;
      if (typeof xhr.addEventListener === "function") xhr.addEventListener("loadend", () => {
        let responseBody = null;
        try {
          responseBody = xhr.responseType === "json" ? xhr.response : xhr.responseText;
        } catch {
          responseBody = null;
        }
        settleCapture({
          ...xhrCapture,
          responseEvidence: buildResponseEvidence(xhr.status, responseBody)
        });
      }, {
        once: true
      });else settleCapture({
        ...xhrCapture,
        responseEvidence: {
          candidateTexts: [],
          httpStatus: 0,
          status: "failed"
        }
      });
    }
    return originalSend.call(this, sendBody);
  }
  async function captureFetchRequest(input, init) {
    const request = input && typeof input === "object" && typeof input.url === "string" ? input : null;
    const fetchMethod = init?.method ?? request?.method ?? "GET";
    const fetchUrl = request?.url ?? input;
    const fetchHeaders = {
      ...pickAllowedHeaders(request?.headers),
      ...pickAllowedHeaders(init?.headers)
    };
    let fetchBody = init && "body" in init ? init.body : undefined;
    if (fetchBody == null && typeof request?.clone === "function") try {
      fetchBody = await request.clone().text();
    } catch {
      return null;
    }
    return captureSchoolRequest({
      body: fetchBody,
      headers: fetchHeaders,
      method: fetchMethod,
      url: fetchUrl
    });
  }
  function patchedFetch(fetchInput, fetchInit) {
    const responsePromise = originalFetch.call(this, fetchInput, fetchInit);
    captureFetchRequest(fetchInput, fetchInit).then(async fetchCapture => {
      if (fetchCapture && shouldCaptureResponse) {
        restoreNativeApis();
        try {
          const response = await responsePromise;
          const responseText = typeof response?.clone === "function" ? await response.clone().text() : null;
          settleCapture({
            ...fetchCapture,
            responseEvidence: buildResponseEvidence(response?.status, responseText)
          });
        } catch {
          settleCapture({
            ...fetchCapture,
            responseEvidence: {
              candidateTexts: [],
              httpStatus: 0,
              status: "failed"
            }
          });
        }
      }
    }).catch(() => undefined);
    return responsePromise;
  }
  const captureController = {
    captureId: options.captureId,
    cancel: () => settleCapture(null),
    inspect: () => isSettled ? {
      captured: settledCapture ?? null,
      status: "settled"
    } : {
      status: hasMatchedRequest ? "pending" : "idle"
    },
    consume: () => isConsumed ? Promise.resolve(null) : (isConsumed = true, isSettled) ? (mainWindow[captureGlobalKey] === captureController && delete mainWindow[captureGlobalKey], Promise.resolve(settledCapture ?? null)) : new Promise(resolve => {
      consumeWaiters.push(consumedCapture => {
        if (mainWindow[captureGlobalKey] === captureController) delete mainWindow[captureGlobalKey];
        resolve(consumedCapture);
      });
    })
  };
  mainWindow[captureGlobalKey] = captureController;
  mainWindow.fetch = patchedFetch;
  NativeXMLHttpRequest.prototype.open = patchedOpen;
  NativeXMLHttpRequest.prototype.setRequestHeader = patchedSetRequestHeader;
  NativeXMLHttpRequest.prototype.send = patchedSend;
  expiryTimer = setTimeout(() => settleCapture(null), Math.max(0, expiresAt - Date.now()));
  return true;
}
export function consumePhenomSchoolCaptureInMainWorld({
  captureId
}) {
  const controller = window.__ti_phenom_school_capture_v1;
  return controller && controller.captureId === captureId && typeof controller.consume === "function" ? controller.consume() : Promise.resolve(null);
}
export function inspectPhenomSchoolCaptureInMainWorld({
  captureId
}) {
  const controller = window.__ti_phenom_school_capture_v1;
  return controller && controller.captureId === captureId && typeof controller.inspect === "function" ? controller.inspect() : {
    captured: null,
    status: "settled"
  };
}
export { PHENOM_SCHOOL_MAIN_WORLD_CAPTURE_TTL_MS };
const captureSessions = new Map();
function findActiveSession(sessionKey) {
  const session = captureSessions.get(sessionKey.captureId);
  return session ? Date.now() >= session.expiresAt ? (clearTimeout(session.timer), captureSessions.delete(session.captureId), null) : session.tabId === sessionKey.tabId && session.frameId === sessionKey.frameId && session.pageUrl === sessionKey.pageUrl ? session : null : null;
}
export function preparePhenomSchoolMainWorldCaptureSession({
  captureId,
  captureResponse = false,
  expectedValue,
  frameId,
  pageUrl,
  tabId,
  ttlMs = 15000
}) {
  for (const existingSession of captureSessions.values()) if (existingSession.tabId === tabId && existingSession.frameId === frameId) {
    clearTimeout(existingSession.timer);
    captureSessions.delete(existingSession.captureId);
  }
  const expiresAt = Date.now() + ttlMs;
  const session = {
    captureId,
    captureResponse,
    expectedValue,
    expiresAt,
    frameId,
    pageUrl,
    tabId,
    timer: setTimeout(() => {
      if (captureSessions.get(captureId) === session) captureSessions.delete(captureId);
    }, ttlMs)
  };
  captureSessions.set(captureId, session);
}
export function getPhenomSchoolMainWorldCaptureSession(sessionKey) {
  const session = findActiveSession(sessionKey);
  return session ? {
    captureResponse: session.captureResponse,
    expectedValue: session.expectedValue,
    pageUrl: session.pageUrl
  } : null;
}
export function storePhenomSchoolMainWorldCapture(sessionKey, captured) {
  const session = findActiveSession(sessionKey);
  return !!session && (session.captured = JSON.parse(JSON.stringify(captured)), true);
}
export function consumeStoredPhenomSchoolMainWorldCapture(sessionKey) {
  const session = findActiveSession(sessionKey);
  return session?.captured ? (clearTimeout(session.timer), captureSessions.delete(session.captureId), JSON.parse(JSON.stringify(session.captured))) : null;
}
function parseHttpsUrl(rawUrl) {
  try {
    const parsedUrl = new URL(String(rawUrl));
    return parsedUrl.protocol !== "https:" || parsedUrl.username || parsedUrl.password ? null : parsedUrl;
  } catch {
    return null;
  }
}
export function sanitizeCapturedPhenomSchoolRequest({
  captureId,
  captured,
  expectedValue,
  pageUrl
}) {
  let responseEvidence;
  if (!captured || typeof captured !== "object" || Array.isArray(captured)) return null;
  const parsedPageUrl = parseHttpsUrl(pageUrl);
  const requestUrl = parseHttpsUrl(captured.url);
  if (captured.requestId !== `main-world:${captureId}` || captured.method !== "POST" || !parsedPageUrl || !requestUrl || requestUrl.origin !== parsedPageUrl.origin || requestUrl.pathname !== "/applySubmit" || requestUrl.hash) return null;
  const body = captured.body;
  const formData = body?.formData;
  if (!body || typeof body !== "object" || Array.isArray(body) || body.ddoKey !== "applyGetReferences" || !formData || typeof formData !== "object" || Array.isArray(formData) || formData.applyddokey !== "getSchools" || typeof formData.refNum !== "string" || !formData.refNum.trim() || formData.value !== expectedValue || !captured.headers || typeof captured.headers !== "object" || Array.isArray(captured.headers)) return null;
  const headers = {};
  for (const [headerName, headerValue] of Object.entries(captured.headers)) {
    const lowerName = headerName.toLowerCase();
    if (!PHENOM_SCHOOL_MAIN_WORLD_CAPTURE_ALLOWED_HEADER_NAMES.has(lowerName) || typeof headerValue !== "string") return null;
    headers[lowerName] = headerValue;
  }
  if (captured.responseEvidence !== undefined) {
    const rawEvidence = captured.responseEvidence;
    if (!rawEvidence || typeof rawEvidence !== "object" || Array.isArray(rawEvidence) || !["ready", "no-results", "failed"].includes(rawEvidence.status) || !Number.isInteger(rawEvidence.httpStatus) || rawEvidence.httpStatus < 0 || rawEvidence.httpStatus > 599 || !Array.isArray(rawEvidence.candidateTexts) || rawEvidence.candidateTexts.length > 25 || rawEvidence.candidateTexts.some(candidateText => typeof candidateText !== "string" || !candidateText.trim() || candidateText.length > 512) || rawEvidence.status === "ready" && (rawEvidence.httpStatus < 200 || rawEvidence.httpStatus >= 300 || rawEvidence.candidateTexts.length === 0) || rawEvidence.status === "no-results" && (rawEvidence.httpStatus < 200 || rawEvidence.httpStatus >= 300 || rawEvidence.candidateTexts.length !== 0) || rawEvidence.status === "failed" && rawEvidence.candidateTexts.length !== 0) return null;
    responseEvidence = {
      candidateTexts: [...rawEvidence.candidateTexts],
      httpStatus: rawEvidence.httpStatus,
      status: rawEvidence.status
    };
  }
  return {
    requestId: captured.requestId,
    method: "POST",
    url: requestUrl.toString(),
    pageUrl: parsedPageUrl.toString(),
    body: JSON.parse(JSON.stringify(body)),
    headers,
    ...(responseEvidence ? {
      responseEvidence
    } : {})
  };
}

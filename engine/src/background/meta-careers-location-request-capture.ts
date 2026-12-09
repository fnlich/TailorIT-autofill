import { META_CAREERS_LOCATION_REQUEST_CAPTURE_ALLOWED_HEADER_NAMES, META_CAREERS_LOCATION_CAPTURE_TTL_MS } from "../constants/background";
export function installMetaCareersLocationCaptureInMainWorld(options) {
  let settledCapture;
  let cleanupTimer;
  const captureKey = "__ti_meta_location_capture_v1";
  const allowedHeaderNames = new Set(["accept", "accept-language", "content-type", "x-asbd-id", "x-fb-lsd", "x-requested-with"]);
  const pageWindow = window;
  const XhrConstructor = pageWindow.XMLHttpRequest;
  const requestedTtlMs = Number(options?.ttlMs);
  const ttlMs = Number.isFinite(requestedTtlMs) && requestedTtlMs > 0 ? requestedTtlMs : 5000;
  const expiresAt = Date.now() + ttlMs;
  if (!options || typeof options.captureId !== "string" || !options.captureId || typeof options.expectedValue !== "string" || !XhrConstructor?.prototype || typeof pageWindow.fetch !== "function") return false;
  const previousCapture = pageWindow[captureKey];
  if (previousCapture && typeof previousCapture.cancel === "function") previousCapture.cancel();
  const originalFetch = pageWindow.fetch;
  const originalOpen = XhrConstructor.prototype.open;
  const originalSetRequestHeader = XhrConstructor.prototype.setRequestHeader;
  const originalSend = XhrConstructor.prototype.send;
  const xhrRequestInfo = new WeakMap();
  const consumeWaiters = [];
  let isConsumed = false;
  let isSettled = false;
  function pickAllowedHeaders(headersInit) {
    const pickedHeaders = {};
    if (!headersInit) return pickedHeaders;
    const addHeader = (name, value) => {
      const lowerName = String(name).toLowerCase();
      if (allowedHeaderNames.has(lowerName) && value != null) pickedHeaders[lowerName] = String(value);
    };
    if (Array.isArray(headersInit)) {
      for (const headerPair of headersInit) if (Array.isArray(headerPair) && headerPair.length >= 2) addHeader(headerPair[0], headerPair[1]);
    } else if (typeof headersInit.forEach === "function") headersInit.forEach((headerValue, headerName) => addHeader(headerName, headerValue));else if (typeof headersInit === "object") for (const [entryName, entryValue] of Object.entries(headersInit)) addHeader(entryName, entryValue);
    return pickedHeaders;
  }
  function settleCapture(capturedRequest) {
    if (!isSettled) {
      for (const waiter of (isSettled = true, settledCapture = capturedRequest, cleanupTimer && clearTimeout(cleanupTimer), pageWindow.fetch === patchedFetch && (pageWindow.fetch = originalFetch), XhrConstructor.prototype.open === patchedOpen && (XhrConstructor.prototype.open = originalOpen), XhrConstructor.prototype.setRequestHeader === patchedSetRequestHeader && (XhrConstructor.prototype.setRequestHeader = originalSetRequestHeader), XhrConstructor.prototype.send === patchedSend && (XhrConstructor.prototype.send = originalSend), consumeWaiters.splice(0))) waiter(capturedRequest);
      if (capturedRequest && !isConsumed) cleanupTimer = setTimeout(() => {
        settledCapture = null;
        if (pageWindow[captureKey] === captureHandle) delete pageWindow[captureKey];
      }, Math.max(0, expiresAt - Date.now()));else if (pageWindow[captureKey] === captureHandle) delete pageWindow[captureKey];
    }
  }
  function inspectRequest({
    body,
    headers,
    method,
    url
  }) {
    if (isSettled || String(method).toUpperCase() !== "POST") return;
    const typeaheadUrl = function (rawUrl) {
      try {
        const parsedUrl = new URL(String(rawUrl), String(pageWindow.location?.href ?? ""));
        if (parsedUrl.origin !== "https://www.metacareers.com" || parsedUrl.pathname !== "/ajax/typeahead/global_cities.php" || parsedUrl.username || parsedUrl.password || parsedUrl.hash) return null;
        return parsedUrl.toString();
      } catch {
        return null;
      }
    }(url);
    if (!typeaheadUrl) return;
    const formData: Record<string, any> = function (rawBody) {
      let bodyEntries;
      if (typeof rawBody === "string") bodyEntries = new URLSearchParams(rawBody);else {
        if (!rawBody || typeof rawBody.entries !== "function") return null;
        bodyEntries = rawBody.entries();
      }
      try {
        const formFields = {};
        for (const [fieldName, fieldValue] of bodyEntries) {
          if (typeof fieldValue !== "string") continue;
          const fieldKey = String(fieldName);
          (formFields[fieldKey] ??= []).push(fieldValue);
        }
        return Object.keys(formFields).length > 0 ? formFields : null;
      } catch {
        return null;
      }
    }(body);
    if (formData && formData.value?.[0] === options.expectedValue) settleCapture({
      requestId: `main-world:${options.captureId}`,
      method: "POST",
      url: typeaheadUrl,
      pageUrl: String(pageWindow.location?.href ?? ""),
      formData,
      headers
    });
  }
  function patchedOpen(method, url, ...restArgs) {
    xhrRequestInfo.set(this, {
      headers: {},
      method,
      url
    });
    return originalOpen.call(this, method, url, ...restArgs);
  }
  function patchedSetRequestHeader(headerName, headerValue) {
    const requestInfo = xhrRequestInfo.get(this);
    if (requestInfo) Object.assign(requestInfo.headers, pickAllowedHeaders([[headerName, headerValue]]));
    return originalSetRequestHeader.call(this, headerName, headerValue);
  }
  function patchedSend(body) {
    const requestInfo = xhrRequestInfo.get(this);
    if (requestInfo) inspectRequest({
      ...requestInfo,
      body
    });
    return originalSend.call(this, body);
  }
  async function inspectFetchRequest(input, init) {
    const request = input && typeof input === "object" && typeof input.url === "string" ? input : null;
    const method = init?.method ?? request?.method ?? "GET";
    const url = request?.url ?? input;
    const headers = {
      ...pickAllowedHeaders(request?.headers),
      ...pickAllowedHeaders(init?.headers)
    };
    let body = init && "body" in init ? init.body : undefined;
    if (body == null && typeof request?.clone === "function") try {
      body = await request.clone().text();
    } catch {
      return;
    }
    inspectRequest({
      body,
      headers,
      method,
      url
    });
  }
  function patchedFetch(input, init) {
    inspectFetchRequest(input, init).catch(() => undefined);
    return originalFetch.call(this, input, init);
  }
  const captureHandle = {
    captureId: options.captureId,
    cancel: () => settleCapture(null),
    consume: () => isConsumed ? Promise.resolve(null) : (isConsumed = true, isSettled) ? (pageWindow[captureKey] === captureHandle && delete pageWindow[captureKey], Promise.resolve(settledCapture ?? null)) : new Promise(resolve => {
      consumeWaiters.push(captured => {
        if (pageWindow[captureKey] === captureHandle) delete pageWindow[captureKey];
        resolve(captured);
      });
    })
  };
  pageWindow[captureKey] = captureHandle;
  pageWindow.fetch = patchedFetch;
  XhrConstructor.prototype.open = patchedOpen;
  XhrConstructor.prototype.setRequestHeader = patchedSetRequestHeader;
  XhrConstructor.prototype.send = patchedSend;
  cleanupTimer = setTimeout(() => settleCapture(null), Math.max(0, expiresAt - Date.now()));
  return true;
}
export function consumeMetaCareersLocationCaptureInMainWorld({
  captureId
}) {
  const pageWindow = window;
  const captureHandle = pageWindow.__ti_meta_location_capture_v1;
  return captureHandle && captureHandle.captureId === captureId && typeof captureHandle.consume === "function" ? captureHandle.consume() : Promise.resolve(null);
}
export { META_CAREERS_LOCATION_CAPTURE_TTL_MS };
const captureSessions = new Map();
export function prepareMetaCareersLocationCaptureSession({
  captureId,
  expectedValue,
  frameId,
  pageUrl,
  tabId,
  ttlMs = 5000
}) {
  for (const existingSession of captureSessions.values()) if (existingSession.tabId === tabId && existingSession.frameId === frameId) {
    clearTimeout(existingSession.timer);
    captureSessions.delete(existingSession.captureId);
  }
  const expiresAt = Date.now() + ttlMs;
  const session = {
    captureId,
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
export function takeMetaCareersLocationCaptureSession({
  captureId,
  frameId,
  pageUrl,
  tabId
}) {
  const session = captureSessions.get(captureId);
  return session ? Date.now() >= session.expiresAt ? (clearTimeout(session.timer), captureSessions.delete(captureId), null) : session.tabId !== tabId || session.frameId !== frameId || session.pageUrl !== pageUrl ? null : (clearTimeout(session.timer), captureSessions.delete(captureId), {
    expectedValue: session.expectedValue,
    pageUrl: session.pageUrl
  }) : null;
}
function parseMetaCareersUrl(url, requireTypeaheadPath) {
  try {
    const parsedUrl = new URL(String(url));
    if (parsedUrl.origin !== "https://www.metacareers.com" || requireTypeaheadPath && parsedUrl.pathname !== "/ajax/typeahead/global_cities.php" || parsedUrl.username || parsedUrl.password || parsedUrl.hash) return null;
    return parsedUrl;
  } catch {
    return null;
  }
}
export function isMetaCareersPageUrl(url) {
  return !!parseMetaCareersUrl(url, false);
}
export function sanitizeCapturedMetaCareersLocationRequest({
  captureId,
  captured,
  expectedValue,
  pageUrl
}) {
  if (!captured || typeof captured !== "object" || Array.isArray(captured)) return null;
  const requestUrl = parseMetaCareersUrl(captured.url, true);
  const parsedPageUrl = parseMetaCareersUrl(pageUrl, false);
  if (captured.requestId !== `main-world:${captureId}` || captured.method !== "POST" || !requestUrl || !parsedPageUrl || !captured.formData || typeof captured.formData !== "object" || Array.isArray(captured.formData) || !captured.headers || typeof captured.headers !== "object" || Array.isArray(captured.headers)) return null;
  const formData: Record<string, any> = {};
  for (const [fieldName, fieldValues] of Object.entries(captured.formData)) {
    if (!Array.isArray(fieldValues) || fieldValues.some(fieldValue => typeof fieldValue !== "string")) return null;
    formData[fieldName] = [...fieldValues];
  }
  if (formData.value?.[0] !== expectedValue || !expectedValue) return null;
  const headers = {};
  for (const [headerName, headerValue] of Object.entries(captured.headers)) {
    const lowerHeaderName = headerName.toLowerCase();
    if (!META_CAREERS_LOCATION_REQUEST_CAPTURE_ALLOWED_HEADER_NAMES.has(lowerHeaderName) || typeof headerValue !== "string") return null;
    headers[lowerHeaderName] = headerValue;
  }
  return {
    requestId: captured.requestId,
    method: "POST",
    url: requestUrl.toString(),
    pageUrl: parsedPageUrl.toString(),
    formData,
    headers
  };
}

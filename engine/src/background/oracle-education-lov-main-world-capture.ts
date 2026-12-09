import { ORACLE_EDUCATION_LOV_CAPTURE_TTL_MS } from "../constants/background";
export { ORACLE_EDUCATION_LOV_CAPTURE_TTL_MS };
const captureSessions = new Map();
function normalizeSearchInput(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}
export function sanitizeOracleEducationLovCapture({
  captureId,
  captured,
  expectedFieldType,
  expectedSearchInput,
  pageUrl
}) {
  if (!captured || typeof captured !== "object" || Array.isArray(captured)) return null;
  const normalizedSearchInput = normalizeSearchInput(expectedSearchInput);
  const isLocalOptionsCapture = captured.captureMode === "local-options";
  if (!captureId || captured.captureId !== captureId || captured.fieldType !== expectedFieldType || !normalizedSearchInput || !isLocalOptionsCapture && !function ({
    expectedFieldType: fieldType,
    expectedSearchInput: searchInput,
    pageUrl: pageHref,
    url: requestHref
  }) {
    if (!function (candidateUrl) {
      if (typeof candidateUrl !== "string") return false;
      try {
        const parsedCandidateUrl = new URL(candidateUrl);
        return parsedCandidateUrl.protocol === "https:" && !parsedCandidateUrl.username && !parsedCandidateUrl.password;
      } catch {
        return false;
      }
    }(pageHref) || typeof requestHref !== "string") return false;
    try {
      var finder;
      const parsedPageUrl = new URL(pageHref);
      const parsedRequestUrl = new URL(requestHref);
      const expectedEndpoint = fieldType === "school" ? {
        path: "/hcmRestApi/resources/latest/recruitingCEDictionaries/1/lov/profileContentItems",
        queryField: "Name"
      } : {
        path: "/hcmRestApi/resources/latest/recruitingCEDictionaries/1/lov/genericHcmLookups",
        queryField: "Meaning"
      };
      return parsedRequestUrl.origin === parsedPageUrl.origin && parsedRequestUrl.pathname === expectedEndpoint.path && !parsedRequestUrl.username && !parsedRequestUrl.password && !parsedRequestUrl.hash && (finder = parsedRequestUrl.searchParams.get("finder"), fieldType === "school" ? /^findByContentTypeId;ContentTypeId=135,ContentValueSetId=\d{1,30}$/.test(finder ?? "") : finder === "findByLookupType;LookupType=CUS_IRC_FIELD_STU") && parsedRequestUrl.searchParams.get("onlyData") === "true" && function (limitParam) {
        if (!limitParam || !/^\d{1,2}$/.test(limitParam)) return false;
        const limitNumber = Number(limitParam);
        return limitNumber >= 1 && limitNumber <= 40 && String(limitNumber) === limitParam;
      }(parsedRequestUrl.searchParams.get("limit")) && function ({
        query,
        queryField,
        searchInput: searchText
      }) {
        const escapedSearchText = searchText.replace(/'/g, "''");
        return query === `UPPER(${queryField}) LIKE UPPER('*${escapedSearchText}*')` || query === `${queryField}='${escapedSearchText}'`;
      }({
        query: parsedRequestUrl.searchParams.get("q"),
        queryField: expectedEndpoint.queryField,
        searchInput
      }) && (fieldType === "major" || parsedRequestUrl.searchParams.get("orderBy") === "Name");
    } catch {
      return false;
    }
  }({
    expectedFieldType,
    expectedSearchInput: normalizedSearchInput,
    pageUrl,
    url: captured.url
  })) return null;
  const sanitizedItems = function (itemFieldType, rawItems) {
    if (!Array.isArray(rawItems) || rawItems.length > 40) return null;
    const cleanItems = [];
    for (const rawItem of rawItems) {
      if (!rawItem || typeof rawItem !== "object" || Array.isArray(rawItem)) return null;
      const itemId = String(itemFieldType === "school" ? rawItem.ContentItemId ?? rawItem.contentItemId ?? "" : rawItem.LookupCode ?? rawItem.lookupCode ?? "").trim();
      const itemLabel = String(itemFieldType === "school" ? rawItem.Name ?? rawItem.name ?? "" : rawItem.Meaning ?? rawItem.meaning ?? "").replace(/\s+/g, " ").trim();
      if (!itemId || !itemLabel || itemId.length > 256 || itemLabel.length > 512) return null;
      cleanItems.push(itemFieldType === "school" ? {
        ContentItemId: itemId,
        Name: itemLabel
      } : {
        LookupCode: itemId,
        Meaning: itemLabel
      });
    }
    return cleanItems;
  }(expectedFieldType, captured.items);
  return sanitizedItems ? {
    fieldType: expectedFieldType,
    items: sanitizedItems
  } : null;
}
export function installOracleEducationLovCaptureInMainWorld({
  captureId,
  fieldType,
  searchInput,
  inputId,
  ttlMs = ORACLE_EDUCATION_LOV_CAPTURE_TTL_MS
}) {
  let timeoutId;
  let performanceObserver;
  let requestDiagnostic;
  const captureStateKey = "__ti_oracle_education_lov_capture_v1";
  const mainWindow = window;
  const XhrConstructor = mainWindow.XMLHttpRequest;
  const normalizedSearchInput = String(searchInput ?? "").replace(/\s+/g, " ").trim();
  const ttlNumber = Number(ttlMs);
  const effectiveTtlMs = Number.isFinite(ttlNumber) && ttlNumber > 0 ? ttlNumber : 6000;
  if (typeof captureId !== "string" || !captureId || fieldType !== "school" && fieldType !== "major" || !normalizedSearchInput || !XhrConstructor?.prototype || typeof mainWindow.fetch !== "function") return false;
  const previousCapture = mainWindow[captureStateKey];
  if (previousCapture && typeof previousCapture.cancel === "function") previousCapture.cancel();
  const originalFetch = mainWindow.fetch;
  const originalXhrOpen = XhrConstructor.prototype.open;
  const originalXhrSend = XhrConstructor.prototype.send;
  const originalArrayFilter = Array.prototype.filter;
  const xhrRequestInfoMap = new WeakMap();
  const pendingConsumers = [];
  let isSettled = false;
  let capturedResult = null;
  let status = "idle";
  let hasRefetchedFromPerformanceEntry = false;
  const getExpectedLovEndpoint = lovFieldType => lovFieldType === "school" ? {
    path: "/hcmRestApi/resources/latest/recruitingCEDictionaries/1/lov/profileContentItems",
    queryField: "Name"
  } : {
    path: "/hcmRestApi/resources/latest/recruitingCEDictionaries/1/lov/genericHcmLookups",
    queryField: "Meaning"
  };
  const describeLovRequest = (method, url, transport) => {
    try {
      const pageLocation = new URL(String(mainWindow.location?.href ?? ""));
      const requestUrl = new URL(String(url), pageLocation);
      const expectedEndpoint = getExpectedLovEndpoint(fieldType);
      const escapedSearchInput = normalizedSearchInput.replace(/'/g, "''");
      const finderParam = requestUrl.searchParams.get("finder");
      const limitParam = requestUrl.searchParams.get("limit");
      const queryParam = requestUrl.searchParams.get("q");
      const matchesExpectedFinder = fieldType === "school" ? /^findByContentTypeId;ContentTypeId=135,ContentValueSetId=\d{1,30}$/.test(finderParam ?? "") : finderParam === "findByLookupType;LookupType=CUS_IRC_FIELD_STU";
      const matchesExpectedLimit = !!limitParam && /^\d{1,2}$/.test(limitParam) && Number(limitParam) >= 1 && Number(limitParam) <= 40 && String(Number(limitParam)) === limitParam;
      const matchesExpectedQuery = queryParam === `UPPER(${expectedEndpoint.queryField}) LIKE UPPER('*${escapedSearchInput}*')` || queryParam === `${expectedEndpoint.queryField}='${escapedSearchInput}'`;
      if (requestUrl.protocol !== "https:" || requestUrl.origin !== pageLocation.origin || requestUrl.username || requestUrl.password || requestUrl.hash || !requestUrl.pathname.includes("/hcmRestApi/resources/latest/recruitingCEDictionaries/1/lov/")) return null;
      const queryShape = /^UPPER\((Name|Meaning)\) LIKE UPPER\('\*.*\*'\)$/.test(queryParam ?? "") ? "upper-like" : /^(Name|Meaning)='.*'$/.test(queryParam ?? "") ? "exact" : "other";
      return {
        diagnostic: {
          transport,
          method: String(method).toUpperCase() === "GET" ? "GET" : "other",
          lovEndpoint: requestUrl.pathname.endsWith("/profileContentItems") ? "profile-content-items" : requestUrl.pathname.endsWith("/genericHcmLookups") ? "generic-hcm-lookups" : "other",
          matchesExpectedPath: requestUrl.pathname === expectedEndpoint.path,
          matchesExpectedFinder,
          matchesExpectedOnlyData: requestUrl.searchParams.get("onlyData") === "true",
          matchesExpectedLimit,
          queryShape,
          matchesExpectedQuery,
          matchesExpectedOrderBy: fieldType === "major" || requestUrl.searchParams.get("orderBy") === "Name"
        },
        url: requestUrl
      };
    } catch {
      return null;
    }
  };
  const matchLovRequestUrl = (requestMethod, requestTarget, requestTransport) => {
    const requestInfo = describeLovRequest(requestMethod, requestTarget, requestTransport);
    if (!requestInfo) return null;
    requestDiagnostic = requestInfo.diagnostic;
    const isExpectedRequest = requestInfo.diagnostic.method === "GET" && requestInfo.diagnostic.matchesExpectedPath && requestInfo.diagnostic.matchesExpectedFinder && requestInfo.diagnostic.matchesExpectedOnlyData && requestInfo.diagnostic.matchesExpectedLimit && requestInfo.diagnostic.matchesExpectedQuery && requestInfo.diagnostic.matchesExpectedOrderBy;
    return isExpectedRequest ? requestInfo.url.toString() : null;
  };
  const sanitizeItems = (payload, maxItems = 40) => {
    const rawItems = Array.isArray(payload) ? payload : payload && typeof payload === "object" ? payload.items : null;
    if (!Array.isArray(rawItems) || rawItems.length > maxItems) return null;
    const sanitizedItems = [];
    for (const rawItem of rawItems) {
      if (!rawItem || typeof rawItem !== "object" || Array.isArray(rawItem)) return null;
      const itemId = String(fieldType === "school" ? rawItem.ContentItemId ?? rawItem.contentItemId ?? "" : rawItem.LookupCode ?? rawItem.lookupCode ?? "").trim();
      const itemLabel = String(fieldType === "school" ? rawItem.Name ?? rawItem.name ?? "" : rawItem.Meaning ?? rawItem.meaning ?? "").replace(/\s+/g, " ").trim();
      if (!itemId || !itemLabel || itemId.length > 256 || itemLabel.length > 512) return null;
      sanitizedItems.push(fieldType === "school" ? {
        ContentItemId: itemId,
        Name: itemLabel
      } : {
        LookupCode: itemId,
        Meaning: itemLabel
      });
    }
    return sanitizedItems;
  };
  const restoreHooks = () => {
    if (mainWindow.fetch === patchedFetch) mainWindow.fetch = originalFetch;
    if (XhrConstructor.prototype.open === patchedXhrOpen) XhrConstructor.prototype.open = originalXhrOpen;
    if (XhrConstructor.prototype.send === patchedXhrSend) XhrConstructor.prototype.send = originalXhrSend;
    if (Array.prototype.filter === patchedArrayFilter) Array.prototype.filter = originalArrayFilter;
    performanceObserver?.disconnect?.();
    performanceObserver = undefined;
  };
  const settleCapture = (result, finalStatus) => {
    if (!isSettled) for (const resolveConsumer of (isSettled = true, capturedResult = result, status = finalStatus, timeoutId && clearTimeout(timeoutId), restoreHooks(), pendingConsumers.splice(0))) resolveConsumer(result);
  };
  const handleLovResponse = (matchedUrl, statusCode, responseBody) => {
    const statusNumber = Number(statusCode);
    const responseItems = Number.isInteger(statusNumber) && statusNumber >= 200 && statusNumber < 300 ? sanitizeItems(responseBody) : null;
    settleCapture(responseItems ? {
      captureId,
      fieldType,
      items: responseItems,
      url: matchedUrl
    } : null, responseItems ? "captured" : "invalid-response");
  };
  function patchedArrayFilter(predicate, thisArg) {
    const filteredArray = originalArrayFilter.call(this, predicate, thisArg);
    if (inputId) {
      const inputElement = mainWindow.document?.getElementById(inputId) as any;
      const inputName = String(inputElement?.getAttribute?.("name") ?? "").toLowerCase();
      const isExpectedInput = fieldType === "school" ? /^(school|schoolname|educator|educationalestablishment(?:id)?)$/.test(inputName) : inputName === "major";
      const inputValue = String(inputElement?.value ?? "").replace(/\s+/g, " ").trim();
      if (!inputElement?.isConnected || !isExpectedInput || inputValue !== normalizedSearchInput) return filteredArray;
      if (fieldType === "major") {
        const unwrapObservable = observable => typeof observable === "function" ? observable.peek?.() : observable;
        const majorElementModels = new Set();
        for (let ancestor = inputElement, depth = 0; ancestor && depth < 12; ancestor = ancestor.parentElement, depth++) for (const propertyKey of Object.keys(ancestor)) {
          if (!propertyKey.startsWith("__ko__")) continue;
          const koData = Object.getOwnPropertyDescriptor(ancestor, propertyKey)?.value;
          for (const descriptor of Object.values(Object.getOwnPropertyDescriptors(koData || {}))) {
            const bindingContext = descriptor.value?.context;
            for (const candidateModel of [bindingContext?.element, bindingContext?.$data?.element, bindingContext?.$data, bindingContext?.$component?.element]) if (unwrapObservable(candidateModel?.name) === "major" && unwrapObservable(candidateModel?.id) === inputId) majorElementModels.add(candidateModel);
          }
        }
        if (majorElementModels.size !== 1) return filteredArray;
        const majorElementModel = majorElementModels.values().next().value;
        const optionsKeys = unwrapObservable(majorElementModel.optionsKeys);
        if (optionsKeys?.value !== "lookupCode" || optionsKeys?.label !== "meaning" || unwrapObservable(majorElementModel.options) !== this && unwrapObservable(majorElementModel.currentOptions) !== this) return filteredArray;
      }
    }
    const filteredItems = sanitizeItems(filteredArray);
    const sourceItems = filteredItems?.length ? sanitizeItems(this, 10000) : null;
    const searchNeedle = normalizedSearchInput.normalize("NFKC").toLowerCase();
    const expectedMatches = sourceItems && originalArrayFilter.call(sourceItems, sourceItem => (fieldType === "school" ? sourceItem.Name : sourceItem.Meaning).normalize("NFKC").toLowerCase().includes(searchNeedle));
    const isLocalOptionsFilter = filteredItems?.length && expectedMatches?.length === filteredItems.length && filteredItems.every((filteredItem, index) => {
      const expectedItem = expectedMatches[index];
      return fieldType === "school" ? filteredItem.ContentItemId === expectedItem.ContentItemId && filteredItem.Name === expectedItem.Name : filteredItem.LookupCode === expectedItem.LookupCode && filteredItem.Meaning === expectedItem.Meaning;
    });
    if (isLocalOptionsFilter) settleCapture({
      captureId,
      fieldType,
      items: filteredItems,
      captureMode: "local-options"
    }, "captured-local-options");
    return filteredArray;
  }
  function patchedXhrOpen(xhrMethod, xhrUrl, ...restArgs) {
    xhrRequestInfoMap.set(this, {
      method: xhrMethod,
      url: xhrUrl
    });
    return originalXhrOpen.call(this, xhrMethod, xhrUrl, ...restArgs);
  }
  function patchedXhrSend(body) {
    const xhrRequestInfo = xhrRequestInfoMap.get(this);
    const matchedXhrUrl = xhrRequestInfo && matchLovRequestUrl(xhrRequestInfo.method, xhrRequestInfo.url, "xhr");
    if (matchedXhrUrl) {
      status = "pending";
      const xhr = this;
      if (typeof xhr.addEventListener === "function") xhr.addEventListener("loadend", () => {
        let parsedResponse = null;
        try {
          parsedResponse = xhr.responseType === "json" ? xhr.response : JSON.parse(xhr.responseText);
        } catch {
          parsedResponse = null;
        }
        handleLovResponse(matchedXhrUrl, xhr.status, parsedResponse);
      }, {
        once: true
      });else settleCapture(null, "response-read-failed");
      restoreHooks();
    }
    return originalXhrSend.call(this, body);
  }
  function patchedFetch(input, init) {
    const requestObject = input && typeof input === "object" && typeof input.url === "string" ? input : null;
    const fetchMethod = init?.method ?? requestObject?.method ?? "GET";
    const fetchTarget = requestObject?.url ?? input;
    const matchedFetchUrl = matchLovRequestUrl(fetchMethod, fetchTarget, "fetch");
    const fetchPromise = originalFetch.call(this, input, init);
    if (matchedFetchUrl) {
      status = "pending";
      restoreHooks();
      Promise.resolve(fetchPromise).then(async response => {
        try {
          const responseClone = typeof response?.clone === "function" ? response.clone() : response;
          const responseJson = typeof responseClone?.json === "function" ? await responseClone.json() : JSON.parse(await responseClone.text());
          handleLovResponse(matchedFetchUrl, response?.status, responseJson);
        } catch {
          settleCapture(null, "response-read-failed");
        }
      }).catch(() => settleCapture(null, "response-read-failed"));
    }
    return fetchPromise;
  }
  const handlePerformanceEntry = entry => {
    if (hasRefetchedFromPerformanceEntry || !entry || typeof entry !== "object") return;
    const entryName = entry.name;
    const entryStartTime = Number(entry.startTime);
    if (typeof entryName !== "string" || !Number.isFinite(entryStartTime) || entryStartTime < installTime) return;
    const matchedEntryUrl = matchLovRequestUrl("GET", entryName, "performance");
    if (matchedEntryUrl) {
      hasRefetchedFromPerformanceEntry = true;
      status = "pending";
      restoreHooks();
      Promise.resolve(originalFetch.call(mainWindow, matchedEntryUrl, {
        credentials: "same-origin"
      })).then(async refetchResponse => {
        try {
          const refetchJson = typeof refetchResponse?.json === "function" ? await refetchResponse.json() : JSON.parse(await refetchResponse.text());
          handleLovResponse(matchedEntryUrl, refetchResponse?.status, refetchJson);
        } catch {
          settleCapture(null, "response-read-failed");
        }
      }).catch(() => settleCapture(null, "response-read-failed"));
    }
  };
  const performanceApi = mainWindow.performance;
  const installTime = Number(performanceApi?.now?.()) || 0;
  const PerformanceObserverConstructor = mainWindow.PerformanceObserver;
  if (typeof PerformanceObserverConstructor === "function") try {
    performanceObserver = new PerformanceObserverConstructor(entryList => {
      const entries = entryList && typeof entryList.getEntries === "function" ? entryList.getEntries() : [];
      for (const resourceEntry of entries) handlePerformanceEntry(resourceEntry);
    });
    performanceObserver.observe?.({
      type: "resource",
      buffered: true
    });
  } catch {
    performanceObserver = undefined;
  }
  mainWindow[captureStateKey] = {
    captureId,
    cancel: () => settleCapture(null, "cancelled"),
    inspect: () => ({
      status,
      ...(requestDiagnostic ? {
        requestDiagnostic
      } : {})
    }),
    consume: () => isSettled ? Promise.resolve(capturedResult) : new Promise(resolve => pendingConsumers.push(resolve))
  };
  mainWindow.fetch = patchedFetch;
  XhrConstructor.prototype.open = patchedXhrOpen;
  XhrConstructor.prototype.send = patchedXhrSend;
  Array.prototype.filter = patchedArrayFilter;
  timeoutId = setTimeout(() => settleCapture(null, status === "pending" ? "timed-out-after-matching-request" : "timed-out-no-matching-request"), effectiveTtlMs);
  return true;
}
export function inspectOracleEducationLovCaptureInMainWorld({
  captureId
}) {
  const captureState = window.__ti_oracle_education_lov_capture_v1;
  return captureState && captureState.captureId === captureId && typeof captureState.inspect === "function" ? captureState.inspect() : {
    status: "unavailable"
  };
}
export function consumeOracleEducationLovCaptureInMainWorld({
  captureId
}) {
  const captureState = window.__ti_oracle_education_lov_capture_v1;
  return captureState && captureState.captureId === captureId && typeof captureState.consume === "function" ? captureState.consume() : Promise.resolve(null);
}
export function registerOracleEducationLovCaptureSession({
  captureId,
  fieldType,
  frameId,
  pageUrl,
  searchInput,
  tabId
}) {
  const existingSession = captureSessions.get(captureId);
  if (existingSession) clearTimeout(existingSession.timer);
  const timer = setTimeout(() => {
    captureSessions.delete(captureId);
  }, ORACLE_EDUCATION_LOV_CAPTURE_TTL_MS);
  captureSessions.set(captureId, {
    captureId,
    fieldType,
    frameId,
    pageUrl,
    searchInput: normalizeSearchInput(searchInput),
    tabId,
    timer
  });
}
export function takeOracleEducationLovCaptureSession({
  captureId,
  frameId,
  pageUrl,
  tabId
}) {
  const session = captureSessions.get(captureId);
  if (!session || session.frameId !== frameId || session.pageUrl !== pageUrl || session.tabId !== tabId) return null;
  clearTimeout(session.timer);
  captureSessions.delete(captureId);
  const {
    timer: _timer,
    ...sessionData
  } = session;
  return sessionData;
}

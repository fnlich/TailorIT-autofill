var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "sanitizeOracleEducationLovCapture",
    () => sanitizeOracleEducationLovCapture
  ),
  parcelHelpers.export(
    exports,
    "installOracleEducationLovCaptureInMainWorld",
    () => installOracleEducationLovCaptureInMainWorld
  ),
  parcelHelpers.export(
    exports,
    "inspectOracleEducationLovCaptureInMainWorld",
    () => inspectOracleEducationLovCaptureInMainWorld
  ),
  parcelHelpers.export(
    exports,
    "consumeOracleEducationLovCaptureInMainWorld",
    () => consumeOracleEducationLovCaptureInMainWorld
  ),
  parcelHelpers.export(
    exports,
    "registerOracleEducationLovCaptureSession",
    () => registerOracleEducationLovCaptureSession
  ),
  parcelHelpers.export(
    exports,
    "takeOracleEducationLovCaptureSession",
    () => takeOracleEducationLovCaptureSession
  ),
  parcelHelpers.export(
    exports,
    "ORACLE_EDUCATION_LOV_CAPTURE_TTL_MS",
    () => ORACLE_EDUCATION_LOV_CAPTURE_TTL_MS
  );
let ORACLE_EDUCATION_LOV_CAPTURE_TTL_MS = 6e3,
  captureSessions = new Map;
function normalizeSearchInput(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim()
}
function sanitizeOracleEducationLovCapture({
  captureId: captureId,
  captured: captured,
  expectedFieldType: expectedFieldType,
  expectedSearchInput: expectedSearchInput,
  pageUrl: pageUrl
}) {
  if (!captured || "object" != typeof captured || Array.isArray(captured)) return null;
  let normalizedSearchInput = normalizeSearchInput(expectedSearchInput),
    isLocalOptionsCapture = "local-options" === captured.captureMode;
  if (!captureId
    || captured.captureId !== captureId
    || captured.fieldType !== expectedFieldType
    || !normalizedSearchInput
    || !isLocalOptionsCapture
      && !function ({
        expectedFieldType: fieldType,
        expectedSearchInput: searchInput,
        pageUrl: pageHref,
        url: requestHref
      }) {
        if (!function (candidateUrl) {
            if ("string" != typeof candidateUrl) return false;
            try {
              let parsedCandidateUrl = new URL(candidateUrl);
              return "https:" === parsedCandidateUrl.protocol && !parsedCandidateUrl.username && !parsedCandidateUrl.password
            } catch {
              return false
            }
          }(pageHref)
          || "string" != typeof requestHref)
          return false;
        try {
          var finder;
          let parsedPageUrl = new URL(pageHref),
            parsedRequestUrl = new URL(requestHref),
            expectedEndpoint = "school" === fieldType
              ? {
                path: "/hcmRestApi/resources/latest/recruitingCEDictionaries/1/lov/profileContentItems",
                queryField: "Name"
              }
              : {
                path: "/hcmRestApi/resources/latest/recruitingCEDictionaries/1/lov/genericHcmLookups",
                queryField: "Meaning"
              };
          return parsedRequestUrl.origin === parsedPageUrl.origin
            && parsedRequestUrl.pathname === expectedEndpoint.path
            && !parsedRequestUrl.username
            && !parsedRequestUrl.password
            && !parsedRequestUrl.hash
            && (finder = parsedRequestUrl.searchParams.get("finder"),
              "school" === fieldType
                ? /^findByContentTypeId;ContentTypeId=135,ContentValueSetId=\d{1,30}$/.test(finder ?? "")
                : "findByLookupType;LookupType=CUS_IRC_FIELD_STU" === finder)
            && "true" === parsedRequestUrl.searchParams.get("onlyData")
            && function (limitParam) {
              if (!limitParam || !/^\d{1,2}$/.test(limitParam)) return false;
              let limitNumber = Number(limitParam);
              return limitNumber >= 1 && limitNumber <= 40 && String(limitNumber) === limitParam
            }(parsedRequestUrl.searchParams.get("limit"))
            && function ({ query: query, queryField: queryField, searchInput: searchText }) {
              let escapedSearchText = searchText.replace(/'/g, "''");
              return query === `UPPER(${queryField}) LIKE UPPER('*${escapedSearchText}*')`
                || query === `${queryField}='${escapedSearchText}'`
            }({
              query: parsedRequestUrl.searchParams.get("q"),
              queryField: expectedEndpoint.queryField,
              searchInput: searchInput
            })
            && ("major" === fieldType || "Name" === parsedRequestUrl.searchParams.get("orderBy"))
        } catch {
          return false
        }
      }({
        expectedFieldType: expectedFieldType,
        expectedSearchInput: normalizedSearchInput,
        pageUrl: pageUrl,
        url: captured.url
      }))
    return null;
  let sanitizedItems = function (itemFieldType, rawItems) {
    if (!Array.isArray(rawItems) || rawItems.length > 40) return null;
    let cleanItems = [];
    for (let rawItem of rawItems) {
      if (!rawItem || "object" != typeof rawItem || Array.isArray(rawItem)) return null;
      let itemId = String("school" === itemFieldType
            ? rawItem.ContentItemId ?? rawItem.contentItemId ?? ""
            : rawItem.LookupCode ?? rawItem.lookupCode ?? "")
          .trim(),
        itemLabel = String("school" === itemFieldType ? rawItem.Name ?? rawItem.name ?? "" : rawItem.Meaning ?? rawItem.meaning ?? "")
          .replace(
            /\s+/g,
            " "
          )
          .trim();
      if (!itemId || !itemLabel || itemId.length > 256 || itemLabel.length > 512) return null;
      cleanItems.push("school" === itemFieldType ? { ContentItemId: itemId, Name: itemLabel } : { LookupCode: itemId, Meaning: itemLabel })
    }
    return cleanItems
  }(
    expectedFieldType,
    captured.items
  );
  return sanitizedItems ? { fieldType: expectedFieldType, items: sanitizedItems } : null
}
function installOracleEducationLovCaptureInMainWorld({
  captureId: captureId,
  fieldType: fieldType,
  searchInput: searchInput,
  inputId: inputId,
  ttlMs: ttlMs = ORACLE_EDUCATION_LOV_CAPTURE_TTL_MS
}) {
  let timeoutId, performanceObserver, requestDiagnostic;
  let captureStateKey = "__ti_oracle_education_lov_capture_v1",
    mainWindow = window,
    XhrConstructor = mainWindow.XMLHttpRequest,
    normalizedSearchInput = String(searchInput ?? "").replace(/\s+/g, " ").trim(),
    ttlNumber = Number(ttlMs),
    effectiveTtlMs = Number.isFinite(ttlNumber) && ttlNumber > 0 ? ttlNumber : 6e3;
  if ("string" != typeof captureId
    || !captureId
    || "school" !== fieldType && "major" !== fieldType
    || !normalizedSearchInput
    || !XhrConstructor?.prototype
    || "function" != typeof mainWindow.fetch)
    return false;
  let previousCapture = mainWindow[captureStateKey];
  previousCapture && "function" == typeof previousCapture.cancel && previousCapture.cancel();
  let originalFetch = mainWindow.fetch,
    originalXhrOpen = XhrConstructor.prototype.open,
    originalXhrSend = XhrConstructor.prototype.send,
    originalArrayFilter = Array.prototype.filter,
    xhrRequestInfoMap = new WeakMap,
    pendingConsumers = [],
    isSettled = false,
    capturedResult = null,
    status = "idle",
    hasRefetchedFromPerformanceEntry = false,
    getExpectedLovEndpoint = lovFieldType => "school" === lovFieldType
      ? {
        path: "/hcmRestApi/resources/latest/recruitingCEDictionaries/1/lov/profileContentItems",
        queryField: "Name"
      }
      : {
        path: "/hcmRestApi/resources/latest/recruitingCEDictionaries/1/lov/genericHcmLookups",
        queryField: "Meaning"
      },
    describeLovRequest = (method, url, transport) => {
      try {
        let pageLocation = new URL(String(mainWindow.location?.href ?? "")),
          requestUrl = new URL(String(url), pageLocation),
          expectedEndpoint = getExpectedLovEndpoint(fieldType),
          escapedSearchInput = normalizedSearchInput.replace(/'/g, "''"),
          finderParam = requestUrl.searchParams.get("finder"),
          limitParam = requestUrl.searchParams.get("limit"),
          queryParam = requestUrl.searchParams.get("q"),
          matchesExpectedFinder = "school" === fieldType
            ? /^findByContentTypeId;ContentTypeId=135,ContentValueSetId=\d{1,30}$/.test(finderParam ?? "")
            : "findByLookupType;LookupType=CUS_IRC_FIELD_STU" === finderParam,
          matchesExpectedLimit = !!limitParam
            && /^\d{1,2}$/.test(limitParam)
            && Number(limitParam) >= 1
            && 40 >= Number(limitParam)
            && String(Number(limitParam)) === limitParam,
          matchesExpectedQuery = queryParam === `UPPER(${expectedEndpoint.queryField}) LIKE UPPER('*${escapedSearchInput}*')`
            || queryParam === `${expectedEndpoint.queryField}='${escapedSearchInput}'`;
        if ("https:" !== requestUrl.protocol
          || requestUrl.origin !== pageLocation.origin
          || requestUrl.username
          || requestUrl.password
          || requestUrl.hash
          || !requestUrl.pathname.includes("/hcmRestApi/resources/latest/recruitingCEDictionaries/1/lov/"))
          return null;
        let queryShape = /^UPPER\((Name|Meaning)\) LIKE UPPER\('\*.*\*'\)$/.test(queryParam ?? "")
          ? "upper-like"
          : /^(Name|Meaning)='.*'$/.test(queryParam ?? "") ? "exact" : "other";
        return {
          diagnostic: {
            transport: transport,
            method: "GET" === String(method).toUpperCase() ? "GET" : "other",
            lovEndpoint: requestUrl.pathname.endsWith("/profileContentItems")
              ? "profile-content-items"
              : requestUrl.pathname.endsWith("/genericHcmLookups") ? "generic-hcm-lookups" : "other",
            matchesExpectedPath: requestUrl.pathname === expectedEndpoint.path,
            matchesExpectedFinder: matchesExpectedFinder,
            matchesExpectedOnlyData: "true" === requestUrl.searchParams.get("onlyData"),
            matchesExpectedLimit: matchesExpectedLimit,
            queryShape: queryShape,
            matchesExpectedQuery: matchesExpectedQuery,
            matchesExpectedOrderBy: "major" === fieldType || "Name" === requestUrl.searchParams.get("orderBy")
          },
          url: requestUrl
        }
      } catch {
        return null
      }
    },
    matchLovRequestUrl = (requestMethod, requestTarget, requestTransport) => {
      let requestInfo = describeLovRequest(requestMethod, requestTarget, requestTransport);
      if (!requestInfo) return null;
      requestDiagnostic = requestInfo.diagnostic;
      let isExpectedRequest = "GET" === requestInfo.diagnostic.method
        && requestInfo.diagnostic.matchesExpectedPath
        && requestInfo.diagnostic.matchesExpectedFinder
        && requestInfo.diagnostic.matchesExpectedOnlyData
        && requestInfo.diagnostic.matchesExpectedLimit
        && requestInfo.diagnostic.matchesExpectedQuery
        && requestInfo.diagnostic.matchesExpectedOrderBy;
      return isExpectedRequest ? requestInfo.url.toString() : null
    },
    sanitizeItems = (payload, maxItems = 40) => {
      let rawItems = Array.isArray(payload) ? payload : payload && "object" == typeof payload ? payload.items : null;
      if (!Array.isArray(rawItems) || rawItems.length > maxItems) return null;
      let sanitizedItems = [];
      for (let rawItem of rawItems) {
        if (!rawItem || "object" != typeof rawItem || Array.isArray(rawItem)) return null;
        let itemId = String("school" === fieldType
              ? rawItem.ContentItemId ?? rawItem.contentItemId ?? ""
              : rawItem.LookupCode ?? rawItem.lookupCode ?? "")
            .trim(),
          itemLabel = String("school" === fieldType ? rawItem.Name ?? rawItem.name ?? "" : rawItem.Meaning ?? rawItem.meaning ?? "")
            .replace(
              /\s+/g,
              " "
            )
            .trim();
        if (!itemId || !itemLabel || itemId.length > 256 || itemLabel.length > 512) return null;
        sanitizedItems.push("school" === fieldType ? { ContentItemId: itemId, Name: itemLabel } : { LookupCode: itemId, Meaning: itemLabel })
      }
      return sanitizedItems
    },
    restoreHooks = () => {
      mainWindow.fetch === patchedFetch && (mainWindow.fetch = originalFetch),
        XhrConstructor.prototype.open === patchedXhrOpen && (XhrConstructor.prototype.open = originalXhrOpen),
        XhrConstructor.prototype.send === patchedXhrSend && (XhrConstructor.prototype.send = originalXhrSend),
        Array.prototype.filter === patchedArrayFilter && (Array.prototype.filter = originalArrayFilter),
        performanceObserver?.disconnect?.(),
        performanceObserver = undefined
    },
    settleCapture = (result, finalStatus) => {
      if (!isSettled) for (let resolveConsumer of (isSettled = true,
        capturedResult = result,
        status = finalStatus,
        timeoutId && clearTimeout(timeoutId),
        restoreHooks(),
        pendingConsumers.splice(0)))
        resolveConsumer(result)
    },
    handleLovResponse = (matchedUrl, statusCode, responseBody) => {
      let statusNumber = Number(statusCode),
        responseItems = Number.isInteger(statusNumber) && statusNumber >= 200 && statusNumber < 300 ? sanitizeItems(responseBody) : null;
      settleCapture(
        responseItems ? {
          captureId: captureId,
          fieldType: fieldType,
          items: responseItems,
          url: matchedUrl
        } : null,
        responseItems ? "captured" : "invalid-response"
      )
    };
  function patchedArrayFilter(predicate, thisArg) {
    let filteredArray = originalArrayFilter.call(this, predicate, thisArg);
    if (inputId) {
      let inputElement = mainWindow.document?.getElementById(inputId),
        inputName = String(inputElement?.getAttribute?.("name") ?? "").toLowerCase(),
        isExpectedInput = "school" === fieldType
          ? /^(school|schoolname|educator|educationalestablishment(?:id)?)$/.test(inputName)
          : "major" === inputName,
        inputValue = String(inputElement?.value ?? "").replace(/\s+/g, " ").trim();
      if (!inputElement?.isConnected || !isExpectedInput || inputValue !== normalizedSearchInput) return filteredArray;
      if ("major" === fieldType) {
        let unwrapObservable = observable => "function" == typeof observable ? observable.peek?.() : observable,
          majorElementModels = new Set;
        for (let ancestor = inputElement, depth = 0; ancestor && depth < 12; ancestor = ancestor.parentElement, depth++)
          for (let propertyKey of Object.keys(ancestor)) {
            if (!propertyKey.startsWith("__ko__")) continue;
            let koData = Object.getOwnPropertyDescriptor(ancestor, propertyKey)?.value;
            for (let descriptor of Object.values(Object.getOwnPropertyDescriptors(koData || {}))) {
              let bindingContext = descriptor.value?.context;
              for (let candidateModel of [
                bindingContext?.element,
                bindingContext?.$data?.element,
                bindingContext?.$data,
                bindingContext?.$component?.element
              ])
                "major" === unwrapObservable(candidateModel?.name)
                  && unwrapObservable(candidateModel?.id) === inputId
                  && majorElementModels.add(candidateModel)
            }
          }
        if (1 !== majorElementModels.size) return filteredArray;
        let majorElementModel = majorElementModels.values().next().value,
          optionsKeys = unwrapObservable(majorElementModel.optionsKeys);
        if (optionsKeys?.value !== "lookupCode"
          || optionsKeys?.label !== "meaning"
          || unwrapObservable(majorElementModel.options) !== this && unwrapObservable(majorElementModel.currentOptions) !== this)
          return filteredArray
      }
    }
    let filteredItems = sanitizeItems(filteredArray),
      sourceItems = filteredItems?.length ? sanitizeItems(this, 1e4) : null,
      searchNeedle = normalizedSearchInput.normalize("NFKC").toLowerCase(),
      expectedMatches = sourceItems
        && originalArrayFilter.call(
          sourceItems,
          sourceItem => ("school" === fieldType ? sourceItem.Name : sourceItem.Meaning)
            .normalize("NFKC")
            .toLowerCase()
            .includes(searchNeedle)
        ),
      isLocalOptionsFilter = filteredItems?.length
        && expectedMatches?.length === filteredItems.length
        && filteredItems.every((filteredItem, index) => {
          let expectedItem = expectedMatches[index];
          return "school" === fieldType
            ? filteredItem.ContentItemId === expectedItem.ContentItemId && filteredItem.Name === expectedItem.Name
            : filteredItem.LookupCode === expectedItem.LookupCode && filteredItem.Meaning === expectedItem.Meaning
        });
    return isLocalOptionsFilter
      && settleCapture(
        {
          captureId: captureId,
          fieldType: fieldType,
          items: filteredItems,
          captureMode: "local-options"
        },
        "captured-local-options"
      ),
      filteredArray
  }
  function patchedXhrOpen(xhrMethod, xhrUrl, ...restArgs) {
    return xhrRequestInfoMap.set(this, { method: xhrMethod, url: xhrUrl }),
      originalXhrOpen.call(this, xhrMethod, xhrUrl, ...restArgs)
  }
  function patchedXhrSend(body) {
    let xhrRequestInfo = xhrRequestInfoMap.get(this),
      matchedXhrUrl = xhrRequestInfo && matchLovRequestUrl(xhrRequestInfo.method, xhrRequestInfo.url, "xhr");
    if (matchedXhrUrl) {
      status = "pending";
      let xhr = this;
      "function" == typeof xhr.addEventListener
        ? xhr.addEventListener(
          "loadend",
          () => {
            let parsedResponse = null;
            try {
              parsedResponse = "json" === xhr.responseType ? xhr.response : JSON.parse(xhr.responseText)
            } catch {
              parsedResponse = null
            }
            handleLovResponse(matchedXhrUrl, xhr.status, parsedResponse)
          },
          { once: true }
        )
        : settleCapture(null, "response-read-failed"),
        restoreHooks()
    }
    return originalXhrSend.call(this, body)
  }
  function patchedFetch(input, init) {
    let requestObject = input && "object" == typeof input && "string" == typeof input.url ? input : null,
      fetchMethod = init?.method ?? requestObject?.method ?? "GET",
      fetchTarget = requestObject?.url ?? input,
      matchedFetchUrl = matchLovRequestUrl(fetchMethod, fetchTarget, "fetch"),
      fetchPromise = originalFetch.call(this, input, init);
    return matchedFetchUrl
      && (status = "pending",
        restoreHooks(),
        Promise
          .resolve(fetchPromise)
          .then(async response => {
            try {
              let responseClone = "function" == typeof response?.clone ? response.clone() : response,
                responseJson = "function" == typeof responseClone?.json ? await responseClone.json() : JSON.parse(await responseClone.text());
              handleLovResponse(matchedFetchUrl, response?.status, responseJson)
            } catch {
              settleCapture(null, "response-read-failed")
            }
          })
          .catch(() => settleCapture(null, "response-read-failed"))),
      fetchPromise
  }
  let handlePerformanceEntry = entry => {
      if (hasRefetchedFromPerformanceEntry || !entry || "object" != typeof entry) return;
      let entryName = entry.name,
        entryStartTime = Number(entry.startTime);
      if ("string" != typeof entryName || !Number.isFinite(entryStartTime) || entryStartTime < installTime) return;
      let matchedEntryUrl = matchLovRequestUrl("GET", entryName, "performance");
      matchedEntryUrl
        && (hasRefetchedFromPerformanceEntry = true,
          status = "pending",
          restoreHooks(),
          Promise
            .resolve(originalFetch.call(mainWindow, matchedEntryUrl, { credentials: "same-origin" }))
            .then(async refetchResponse => {
              try {
                let refetchJson = "function" == typeof refetchResponse?.json ? await refetchResponse.json() : JSON.parse(await refetchResponse.text());
                handleLovResponse(matchedEntryUrl, refetchResponse?.status, refetchJson)
              } catch {
                settleCapture(null, "response-read-failed")
              }
            })
            .catch(() => settleCapture(null, "response-read-failed")))
    },
    performanceApi = mainWindow.performance,
    installTime = Number(performanceApi?.now?.()) || 0,
    PerformanceObserverConstructor = mainWindow.PerformanceObserver;
  if ("function" == typeof PerformanceObserverConstructor)
    try {
      performanceObserver = new PerformanceObserverConstructor(entryList => {
        let entries = entryList && "function" == typeof entryList.getEntries ? entryList.getEntries() : [];
        for (let resourceEntry of entries) handlePerformanceEntry(resourceEntry)
      }),
        performanceObserver.observe?.({ type: "resource", buffered: true })
    } catch {
      performanceObserver = undefined
    }
  return mainWindow[captureStateKey] = {
    captureId: captureId,
    cancel: () => settleCapture(null, "cancelled"),
    inspect: () => ({
      status: status,
      ...requestDiagnostic ? { requestDiagnostic: requestDiagnostic } : {}
    }),
    consume: () => isSettled ? Promise.resolve(capturedResult) : new Promise(resolve => pendingConsumers.push(resolve))
  },
    mainWindow.fetch = patchedFetch,
    XhrConstructor.prototype.open = patchedXhrOpen,
    XhrConstructor.prototype.send = patchedXhrSend,
    Array.prototype.filter = patchedArrayFilter,
    timeoutId = setTimeout(
      () => settleCapture(
        null,
        "pending" === status ? "timed-out-after-matching-request" : "timed-out-no-matching-request"
      ),
      effectiveTtlMs
    ),
    true
}
function inspectOracleEducationLovCaptureInMainWorld({ captureId: captureId }) {
  let captureState = window.__ti_oracle_education_lov_capture_v1;
  return captureState && captureState.captureId === captureId && "function" == typeof captureState.inspect
    ? captureState.inspect()
    : { status: "unavailable" }
}
function consumeOracleEducationLovCaptureInMainWorld({ captureId: captureId }) {
  let captureState = window.__ti_oracle_education_lov_capture_v1;
  return captureState && captureState.captureId === captureId && "function" == typeof captureState.consume
    ? captureState.consume()
    : Promise.resolve(null)
}
function registerOracleEducationLovCaptureSession({
  captureId: captureId,
  fieldType: fieldType,
  frameId: frameId,
  pageUrl: pageUrl,
  searchInput: searchInput,
  tabId: tabId
}) {
  let existingSession = captureSessions.get(captureId);
  existingSession && clearTimeout(existingSession.timer);
  let timer = setTimeout(() => {
    captureSessions.delete(captureId)
  }, ORACLE_EDUCATION_LOV_CAPTURE_TTL_MS);
  captureSessions.set(captureId, {
    captureId: captureId,
    fieldType: fieldType,
    frameId: frameId,
    pageUrl: pageUrl,
    searchInput: normalizeSearchInput(searchInput),
    tabId: tabId,
    timer: timer
  })
}
function takeOracleEducationLovCaptureSession({ captureId: captureId, frameId: frameId, pageUrl: pageUrl, tabId: tabId }) {
  let session = captureSessions.get(captureId);
  if (!session || session.frameId !== frameId || session.pageUrl !== pageUrl || session.tabId !== tabId) return null;
  clearTimeout(session.timer),
    captureSessions.delete(captureId);
  let{ timer: _timer, ...sessionData } = session;
  return sessionData
}

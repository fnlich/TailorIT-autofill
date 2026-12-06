var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
function ashbySaveCommitInMainWorld() {
  let globalWindow = window;
  if (globalWindow.__ti_ashby_save_commit?.version === 4) return;
  for (let legacyEventName of ["__ti_ashby_save_request", "__ti_ashby_save_request_v3"])
    document.dispatchEvent(new CustomEvent(legacyEventName, { detail: { action: "end" } }));
  let TEXTING_CONSENT_PATH = "candidateTextingConsent",
    originalFetch = window.fetch,
    isSessionActive = false,
    pendingSaveCount = 0,
    saveQueue = Promise.resolve(),
    sessionError = "",
    lastRequestErrorKind = "unknown",
    lastHttpStatus = 0,
    lastSaveSettledAt = 0,
    sessionGeneration = 0,
    sessionRoute = "",
    routeLeftAt = null;
  function getCurrentRoute() {
    let{ origin: origin, pathname: pathname } = new URL(location.href);
    return origin + (pathname.replace(/\/+$/, "") || "/")
  }
  let formStates = new Map,
    failedRequests = new Map,
    makeFieldKey = (formId, path, isTextingConsent = false) => JSON.stringify(isTextingConsent ? [formId, "texting-consent", path] : [formId, path]),
    isConsentValue = value => "given" === value || "notGiven" === value;
  function getFormState(formId) {
    let formState = formStates.get(formId);
    return formState
      || (formState = {
        expected: new Map,
        written: new Set,
        serverValues: new Map,
        hasServerSnapshot: false,
        checked: new Map,
        textingConsent: { written: false }
      },
        formStates.set(formId, formState)),
      formState
  }
  function deepEqual(left, right) {
    if (Object.is(left, right)) return true;
    if (!left || !right || "object" != typeof left || "object" != typeof right || Array.isArray(left) !== Array.isArray(right))
      return false;
    let leftKeys = Object.keys(left);
    return leftKeys.length === Object.keys(right).length
      && leftKeys.every(key => Object.prototype.hasOwnProperty.call(right, key) && deepEqual(left[key], right[key]))
  }
  function readSavedFieldState(element) {
    if (!element || false === element.isConnected) return null;
    let fiberKey = Object.keys(element).find(key => key.startsWith("__reactFiber$")),
      rootFiber = fiberKey ? element[fiberKey] : null;
    for (; rootFiber?.return;) rootFiber = rootFiber.return;
    let fiberRoot = rootFiber?.stateNode,
      currentRootFiber = fiberRoot?.current;
    if (!currentRootFiber) return null;
    let fiberPath = null,
      stack = [{ fiber: currentRootFiber, ancestors: [] }];
    for (; stack.length;) {
      let entry = stack.pop(),
        pathToFiber = [...entry.ancestors, entry.fiber];
      if (entry.fiber.stateNode === element) {
        fiberPath = pathToFiber;
        break
      }
      for (let childFiber = entry.fiber.child; childFiber; childFiber = childFiber.sibling)
        stack.push({ fiber: childFiber, ancestors: pathToFiber })
    }
    if (!fiberPath || fiberRoot.current !== currentRootFiber) return null;
    let ancestorFibers = fiberPath.reverse(),
      formId = ancestorFibers.map(fiber => fiber.memoizedProps?.formRenderId ?? fiber.memoizedProps?.formRender?.id)
        .find(renderId => "string" == typeof renderId && renderId.length > 0);
    if (!formId) return null;
    if ("INPUT" === element.tagName && "radio" === element.type && "communicationConsent" === element.name) {
      let consentFiber = ancestorFibers.find(fiber => Object.prototype.hasOwnProperty.call(fiber.memoizedProps ?? {}, "consent"));
      if (!consentFiber) return null;
      let localConsent = consentFiber.memoizedState?.memoizedState;
      return {
        formId: formId,
        path: TEXTING_CONSENT_PATH,
        consent: true,
        file: false,
        value: consentFiber.memoizedProps.consent,
        local: localConsent,
        hasLocal: !!consentFiber.memoizedState && isConsentValue(localConsent)
      }
    }
    for (let fieldFiber of ancestorFibers) {
      let props = fieldFiber.memoizedProps;
      if (!props?.field?.path) continue;
      let hasSavedFile = Object.prototype.hasOwnProperty.call(props, "savedFile"),
        hasSavedFiles = Object.prototype.hasOwnProperty.call(props, "savedFiles");
      if (!hasSavedFile && !hasSavedFiles && !Object.prototype.hasOwnProperty.call(props, "savedValue")) continue;
      if (fiberRoot.current !== currentRootFiber || false === element.isConnected) break;
      let domFieldPath = element.closest?.("[data-field-path]")?.getAttribute("data-field-path");
      if (domFieldPath && domFieldPath !== props.field.path) break;
      let localValue = fieldFiber.memoizedState?.memoizedState,
        isLocalValueSupported = null == localValue
          || ["string", "boolean", "number"].includes(typeof localValue)
          || Array.isArray(localValue)
          || "object" == typeof localValue && "string" == typeof localValue.text && "providerLocationId" in localValue;
      return {
        formId: formId,
        path: props.field.path,
        consent: false,
        value: hasSavedFile ? props.savedFile : hasSavedFiles ? props.savedFiles : props.savedValue,
        file: hasSavedFile || hasSavedFiles,
        local: localValue,
        hasLocal: !!fieldFiber.memoizedState && isLocalValueSupported
      }
    }
    return null
  }
  function hasPendingSaveMutation() {
    let fieldInput = document.querySelector(".ashby-application-form-field-entry input, .ashby-application-form-field-entry textarea");
    if (!fieldInput) return false;
    let fiberKey = Object.keys(fieldInput).find(key => key.startsWith("__reactFiber$")),
      rootFiber = fiberKey ? fieldInput[fiberKey] : null;
    for (; rootFiber?.return;) rootFiber = rootFiber.return;
    let stack = [rootFiber?.stateNode?.current];
    for (; stack.length;) {
      let fiber = stack.pop();
      if (fiber) {
        if (fiber.memoizedProps?.isUploading === true) return true;
        for (let hook = fiber.memoizedState, hookIndex = 0; hook && hookIndex++ < 100; hook = hook.next) {
          let mutationState = hook.memoizedState?.current;
          if (!mutationState?.result?.loading) continue;
          let operationName = mutationState.mutation?.definitions?.find(definition => "OperationDefinition" === definition.kind)?.name?.value;
          if ([
            "ApiSetFormValue", "ApiSetFormValueToFile", "ApiAutofillApplicationFormWithUploadedResume",
            "ApiSubmitCandidateTextingConsent"
          ].includes(operationName))
            return true
        }
        for (let childFiber = fiber.child; childFiber; childFiber = childFiber.sibling)
          stack.push(childFiber)
      }
    }
    return false
  }
  function readDomValue(element, fieldState) {
    if (fieldState.consent) {
      let consentContainer = element.closest?.(".ashby-application-form-texting-consent-description"),
        checkedRadios = Array.from(consentContainer?.querySelectorAll?.('input[name="communicationConsent"]:checked') ?? []);
      return 1 === checkedRadios.length && isConsentValue(checkedRadios[0].value) ? checkedRadios[0].value : undefined
    }
    let fieldEntry = element.closest?.(".ashby-application-form-field-entry") ?? element;
    if (fieldState.file) {
      let file = element.files?.[0];
      return file ? { filename: file.name } : undefined
    }
    let pressedOption = fieldEntry.querySelector?.('[aria-pressed="true"][data-option]')?.getAttribute("data-option");
    return "no" !== pressedOption
      && ("yes" === pressedOption
        || (fieldState.hasLocal
          ? fieldState.local
          : "INPUT" !== element.tagName && "TEXTAREA" !== element.tagName
            || ["hidden", "radio", "checkbox"].includes(element.type)
            || element.getAttribute?.("role")?.includes("combobox")
            ? undefined
            : element.value))
  }
  function valuesMatch(actual, expected, isFile) {
    return null != actual && (isFile && expected?.filename ? actual?.filename === expected.filename : deepEqual(actual, expected))
  }
  function isConsentCommitted(element, fieldState, formState, expectedConsent) {
    return fieldState?.consent
      && isConsentValue(expectedConsent)
      && fieldState.hasLocal
      && fieldState.local === expectedConsent
      && readDomValue(element, fieldState) === expectedConsent
      && (formState.textingConsent.written
        ? formState.textingConsent.acknowledged === expectedConsent
        : fieldState.value === expectedConsent)
  }
  function collectMismatches(shouldCheckDom = true) {
    let mismatchByKey = new Map;
    for (let[failedKey, failedRequest]of failedRequests)
      mismatchByKey.set(failedKey, failedRequest.path);
    for (let[formId, formState]of formStates) {
      for (let[path, expectedValue]of formState.expected)
        (shouldCheckDom || formState.hasServerSnapshot)
          && (!formState.serverValues.has(path) || !deepEqual(formState.serverValues.get(path), expectedValue))
          && mismatchByKey.set(makeFieldKey(formId, path), path);
      for (let[checkedPath, checkedEntry]of formState.checked) {
        let expectedCheckedValue = !checkedEntry.file && formState.expected.has(checkedPath) ? formState.expected.get(checkedPath) : checkedEntry.value;
        if (shouldCheckDom) {
          let liveState = readSavedFieldState(document.querySelector(checkedEntry.selector));
          liveState && liveState.formId !== formId && (sessionError = "save-form-changed"),
            liveState
                && liveState.formId === formId
                && liveState.path === checkedPath
                && valuesMatch(liveState.value, expectedCheckedValue, checkedEntry.file)
              || mismatchByKey.set(makeFieldKey(formId, checkedPath), checkedPath)
        }
        (formState.hasServerSnapshot || shouldCheckDom && formState.written.has(checkedPath))
          && (!formState.serverValues.has(checkedPath)
            || !valuesMatch(
              formState.serverValues.get(checkedPath),
              expectedCheckedValue,
              checkedEntry.file
            ))
          && mismatchByKey.set(makeFieldKey(formId, checkedPath), checkedPath)
      }
      let textingConsent = formState.textingConsent,
        consentKey = makeFieldKey(formId, TEXTING_CONSENT_PATH, true);
      if (textingConsent.written
        && (shouldCheckDom || undefined !== textingConsent.acknowledged)
        && (!isConsentValue(textingConsent.expected) || textingConsent.acknowledged !== textingConsent.expected)
        && mismatchByKey.set(consentKey, TEXTING_CONSENT_PATH),
        shouldCheckDom && textingConsent.checked) {
        let consentElement = document.querySelector(textingConsent.checked.selector),
          consentState = readSavedFieldState(consentElement);
        consentState && consentState.formId !== formId && (sessionError = "save-form-changed"),
          consentState
              && consentState.formId === formId
              && isConsentCommitted(
                consentElement,
                consentState,
                formState,
                textingConsent.expected ?? textingConsent.checked.value
              )
            || mismatchByKey.set(consentKey, TEXTING_CONSENT_PATH)
      }
    }
    return {
      mismatches: [...new Set(mismatchByKey.values())],
      mismatchKeys: [...mismatchByKey.keys()],
      confirmedKeys: shouldCheckDom
        ? [...formStates].flatMap(([confirmedFormId, confirmedFormState]) => [...confirmedFormState.checked.keys()]
          .map(confirmedPath => makeFieldKey(confirmedFormId, confirmedPath))
          .concat(confirmedFormState.textingConsent.checked ? [makeFieldKey(confirmedFormId, TEXTING_CONSENT_PATH, true)] : [])
          .filter(confirmedKey => !mismatchByKey.has(confirmedKey)))
        : []
    }
  }
  function buildFailureResult() {
    let firstFailedRequest = failedRequests.values().next().value,
      mismatchResult = collectMismatches(false);
    return firstFailedRequest
      ? {
        ...mismatchResult,
        error: "save-request-failed",
        requestErrorKind: firstFailedRequest.requestErrorKind,
        httpStatus: firstFailedRequest.httpStatus
      }
      : sessionError
        ? { ...mismatchResult, error: sessionError }
        : pendingSaveCount || hasPendingSaveMutation()
          ? { error: "save-timeout" }
          : {
            ...mismatchResult,
            error: mismatchResult.mismatchKeys.length ? "saved-value-mismatch" : "verification-route-left"
          }
  }
  window.fetch = async function (input, init) {
    let requestBody, requestUrl;
    try {
      if (requestUrl = new URL(
        "string" == typeof input ? input : input instanceof URL ? input.href : input.url,
        location.href
      ),
        !isSessionActive) {
        if (pendingSaveCount && requestUrl.origin === location.origin && requestUrl.pathname.includes("/api/non-user-graphql"))
          return saveQueue.then(() => originalFetch.call(this, input, init));
        return originalFetch.call(this, input, init)
      }
      if (requestUrl.origin !== location.origin || !requestUrl.pathname.includes("/api/non-user-graphql"))
        return originalFetch.call(this, input, init);
      let rawBody = init?.body ?? ("undefined" != typeof Request && input instanceof Request ? await input.clone().text() : null);
      requestBody = "string" == typeof rawBody ? JSON.parse(rawBody) : null
    } catch {
      return originalFetch.call(this, input, init)
    }
    let operationName = requestBody?.operationName ?? requestUrl.searchParams.get("op");
    if (![
      "ApiSetFormValue", "ApiSetFormValueToFile", "ApiAutofillApplicationFormWithUploadedResume",
      "ApiSubmitCandidateTextingConsent"
    ].includes(operationName))
      return originalFetch.call(this, input, init);
    let variables = requestBody?.variables,
      formRenderIdentifier = variables?.formRenderIdentifier;
    if ("string" != typeof formRenderIdentifier || !formRenderIdentifier) return sessionError = "save-form-unavailable",
      originalFetch.call(this, input, init);
    let formState = getFormState(formRenderIdentifier),
      isTextingConsent = "ApiSubmitCandidateTextingConsent" === operationName,
      fieldPath = isTextingConsent ? TEXTING_CONSENT_PATH : variables.path;
    pendingSaveCount++,
      isTextingConsent
        ? (formState.textingConsent.written = true,
          formState.textingConsent.expected = isConsentValue(variables.consent) ? variables.consent : undefined)
        : fieldPath && formState.written.add(fieldPath);
    let requestGeneration = sessionGeneration,
      fieldKey = "string" == typeof fieldPath && fieldPath ? makeFieldKey(formRenderIdentifier, fieldPath, isTextingConsent) : null,
      hasRecordedFailure = false,
      recordFailure = (errorKind, httpStatus = 0) => {
        hasRecordedFailure
          || (hasRecordedFailure = true,
            fieldKey
              ? failedRequests.set(
                fieldKey,
                { path: fieldPath, requestErrorKind: errorKind, httpStatus: httpStatus }
              )
              : (sessionError = "save-request-failed",
                function (kind, status = 0) {
                  "unknown" === lastRequestErrorKind
                    && (lastRequestErrorKind = kind,
                      lastHttpStatus = Number.isInteger(status) && status >= 100 && status <= 599 ? status : 0)
                }(
                  errorKind,
                  httpStatus
                )))
      };
    "ApiSetFormValue" === operationName
      && variables?.path
      && formState.expected.set(variables.path, variables.value ?? null);
    let savePromise = saveQueue.then(async() => {
      try {
        let response, responseJson;
        if (!isSessionActive || sessionGeneration !== requestGeneration || sessionError) {
          recordFailure("session_stopped");
          let abortError = Error("Ashby save session stopped");
          throw abortError.name = "AbortError", abortError
        }
        try {
          response = await originalFetch.call(this, input, init)
        } catch (networkError) {
          throw recordFailure("network"), networkError
        }
        try {
          responseJson = await response.clone().json()
        } catch (parseError) {
          throw recordFailure(response.ok ? "response_parse" : "http", response.status),
            parseError
        }
        if (!response.ok || responseJson.errors?.length) recordFailure(response.ok ? "graphql" : "http", response.status);
        else {
          let hasAppliedSnapshot = function (payload, targetFormId) {
            let hasFoundForm = false,
              visitNode = (node, depth) => {
                if (node && "object" == typeof node && !(depth > 12)) {
                  if (Array.isArray(node.sections)) {
                    if (node.id !== targetFormId) return;
                    hasFoundForm = true;
                    let snapshotFormState = getFormState(targetFormId);
                    for (let section of (snapshotFormState.serverValues.clear(),
                      snapshotFormState.hasServerSnapshot = true,
                      node.sections))
                      for (let fieldEntry of section.fieldEntries ?? []) {
                        if (!fieldEntry.field?.path) continue;
                        let fieldValue = fieldEntry.fieldValue;
                        snapshotFormState.serverValues.set(
                          fieldEntry.field.path,
                          fieldValue && Object.prototype.hasOwnProperty.call(fieldValue, "value")
                            ? fieldValue.value
                            : Array.isArray(fieldValue?.files) ? fieldValue.files : fieldValue
                        )
                      }
                    return
                  }
                  for (let child of Object.values(node)) visitNode(child, depth + 1)
                }
              };
            return visitNode(payload, 0), hasFoundForm
          }(
            isTextingConsent ? responseJson.data?.submitCandidateTextingConsent : responseJson,
            formRenderIdentifier
          );
          isTextingConsent
            && hasAppliedSnapshot
            && isConsentValue(variables.consent)
            && (formState.textingConsent.acknowledged = variables.consent),
            fieldKey && hasAppliedSnapshot && failedRequests.delete(fieldKey)
        }
        return response
      } catch (error) {
        throw recordFailure("unknown"), error
      } finally {
        pendingSaveCount--, lastSaveSettledAt = Date.now()
      }
    });
    return saveQueue = savePromise.catch(() => undefined), savePromise
  },
    globalWindow.__ti_ashby_save_commit = { version: 4 },
    document.addEventListener("__ti_ashby_save_request_v4", async event => {
      let detail = event.detail ?? {},
        respond = result => document.dispatchEvent(new CustomEvent("__ti_ashby_save_response_v4", {
          detail: {
            requestId: detail.requestId,
            ...result,
            ...result.success
              ? {}
              : {
                requestErrorKind: result.requestErrorKind ?? lastRequestErrorKind,
                httpStatus: result.httpStatus ?? lastHttpStatus
              }
          }
        }));
      if ("end" === detail.action) {
        isSessionActive = false,
          sessionGeneration++,
          respond({ success: true });
        return
      }
      if ("reset" === detail.action) {
        if (pendingSaveCount) {
          respond({ success: false, error: "save-still-pending" });
          return
        }
        formStates.clear(),
          failedRequests.clear(),
          sessionError = "",
          lastRequestErrorKind = "unknown",
          lastHttpStatus = 0,
          sessionRoute = getCurrentRoute(),
          routeLeftAt = null,
          isSessionActive = true,
          sessionGeneration++,
          respond({ success: true });
        return
      }
      if (!["idle", "check", "verify", "reconcile", "continue"].includes(detail.action) || !isSessionActive) {
        respond({ success: false, error: "save-session-unavailable" });
        return
      }
      let deadline = Date.now() + Math.min(Math.max(detail.timeoutMs ?? 15e3, 0), 3e4),
        requestGeneration = sessionGeneration,
        timeoutError = "save-timeout";
      do {
        if (!isSessionActive || sessionGeneration !== requestGeneration) {
          respond({ success: false, error: "save-session-ended" });
          return
        }
        if (("verify" === detail.action || "reconcile" === detail.action)
          && (getCurrentRoute() === sessionRoute ? routeLeftAt = null : routeLeftAt ??= Date.now(),
            null !== routeLeftAt)) {
          if (!pendingSaveCount && !hasPendingSaveMutation() && Date.now() - lastSaveSettledAt >= 100 && Date.now() - routeLeftAt >= 400
            || Date.now() >= deadline) {
            respond({ success: false, verificationRouteLeft: true, ...buildFailureResult() });
            return
          }
          await new Promise(resolve => setTimeout(resolve, 50));
          continue
        }
        if (sessionError && !["reconcile", "continue"].includes(detail.action)) {
          respond({ success: false, error: sessionError });
          return
        }
        if (!pendingSaveCount && "check" === detail.action) {
          let checkedFieldState = readSavedFieldState(document.querySelector(detail.selector)),
            failedRequest = checkedFieldState
              && failedRequests.get(makeFieldKey(checkedFieldState.formId, checkedFieldState.path, checkedFieldState.consent));
          if (failedRequest) {
            respond({
              success: false,
              error: "save-request-failed",
              requestErrorKind: failedRequest.requestErrorKind,
              httpStatus: failedRequest.httpStatus
            });
            return
          }
        }
        if (!pendingSaveCount && !hasPendingSaveMutation() && Date.now() - lastSaveSettledAt >= 100) {
          if ("continue" === detail.action) {
            sessionError = "",
              lastRequestErrorKind = "unknown",
              lastHttpStatus = 0,
              respond({ success: true });
            return
          }
          if ("reconcile" === detail.action) {
            respond({ success: true, ...collectMismatches() });
            return
          }
          if ("idle" === detail.action) {
            respond({ success: true });
            return
          }
          if ("verify" === detail.action) {
            let verification = collectMismatches();
            if (sessionError) {
              respond({ success: false, error: sessionError, ...verification });
              return
            }
            if (!verification.mismatchKeys.length) {
              respond({ success: true });
              return
            }
            timeoutError = "saved-value-mismatch"
          } else {
            let element = document.querySelector(detail.selector),
              fieldState = readSavedFieldState(element);
            if (fieldState) {
              for (let[otherFormId, otherFormState]of formStates)
                otherFormId !== fieldState.formId
                  && [
                    ...otherFormState.checked.values(),
                    ...otherFormState.textingConsent.checked ? [otherFormState.textingConsent.checked] : []
                  ].some(checkedEntry => checkedEntry.selector === detail.selector || document.querySelector(checkedEntry.selector) === element)
                  && (sessionError = "save-form-changed");
              if (sessionError) {
                respond({ success: false, error: sessionError });
                return
              }
              let formState = getFormState(fieldState.formId),
                expectedValue = detail.hasExpected
                  ? detail.expected
                  : fieldState.consent
                    ? formState.textingConsent.expected ?? readDomValue(element, fieldState)
                    : formState.expected.has(fieldState.path)
                      ? formState.expected.get(fieldState.path)
                      : readDomValue(element, fieldState),
                isServerConfirmed = !formState.hasServerSnapshot && !formState.written.has(fieldState.path)
                  || formState.serverValues.has(fieldState.path)
                    && valuesMatch(formState.serverValues.get(fieldState.path), expectedValue, fieldState.file);
              if (fieldState.consent
                ? isConsentCommitted(element, fieldState, formState, expectedValue)
                : valuesMatch(fieldState.value, expectedValue, fieldState.file) && isServerConfirmed) {
                fieldState.consent
                  ? formState.textingConsent.checked = { selector: detail.selector, value: expectedValue }
                  : formState.checked.set(
                    fieldState.path,
                    { selector: detail.selector, value: expectedValue, file: fieldState.file }
                  ),
                  respond({
                    success: true,
                    path: fieldState.path,
                    formId: fieldState.formId,
                    fieldKey: makeFieldKey(fieldState.formId, fieldState.path, fieldState.consent)
                  });
                return
              }
              timeoutError = "saved-value-mismatch"
            } else timeoutError = "saved-state-unavailable"
          }
        }
        await new Promise(resolve => setTimeout(resolve, 50))
      } while (Date.now() < deadline)
      if (("verify" === detail.action || "reconcile" === detail.action) && getCurrentRoute() !== sessionRoute) {
        respond({ success: false, verificationRouteLeft: true, ...buildFailureResult() });
        return
      }
      let finalResult = collectMismatches();
      respond({ success: false, error: sessionError || timeoutError, ...finalResult })
    })
}
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "ashbySaveCommitInMainWorld", () => ashbySaveCommitInMainWorld);
let _default = async(req, res) => {
  try {
    let tabId = req.sender?.tab?.id;
    if ("number" != typeof tabId) {
      res.send({ success: false });
      return
    }
    let senderUrl = req.sender?.url ?? req.sender?.tab?.url ?? "";
    if (!/^https:\/\/[^/]*ashbyhq\.com\//i.test(senderUrl)) {
      res.send({ success: false });
      return
    }
    await chrome.scripting.executeScript({
      target: { tabId: tabId, frameIds: [req.sender?.frameId ?? 0] },
      func: ashbySaveCommitInMainWorld,
      world: "MAIN"
    }),
      res.send({ success: true })
  } catch {
    res.send({ success: false })
  }
};
exports.default = _default

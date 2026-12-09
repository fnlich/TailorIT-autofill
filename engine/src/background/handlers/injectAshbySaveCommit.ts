export function ashbySaveCommitInMainWorld() {
  const globalWindow = window;
  if (globalWindow.__ti_ashby_save_commit?.version === 4) return;
  for (const legacyEventName of ["__ti_ashby_save_request", "__ti_ashby_save_request_v3"]) document.dispatchEvent(new CustomEvent(legacyEventName, {
    detail: {
      action: "end"
    }
  }));
  const TEXTING_CONSENT_PATH = "candidateTextingConsent";
  const originalFetch = window.fetch;
  let isSessionActive = false;
  let pendingSaveCount = 0;
  let saveQueue = Promise.resolve();
  let sessionError = "";
  let lastRequestErrorKind = "unknown";
  let lastHttpStatus = 0;
  let lastSaveSettledAt = 0;
  let sessionGeneration = 0;
  let sessionRoute = "";
  let routeLeftAt = null;
  function getCurrentRoute() {
    const {
      origin,
      pathname
    } = new URL(location.href);
    return origin + (pathname.replace(/\/+$/, "") || "/");
  }
  const formStates = new Map();
  const failedRequests = new Map();
  const makeFieldKey = (formId, path, isTextingConsent = false) => JSON.stringify(isTextingConsent ? [formId, "texting-consent", path] : [formId, path]);
  const isConsentValue = value => value === "given" || value === "notGiven";
  function getFormState(formId) {
    let formState = formStates.get(formId);
    if (!formState) {
      formState = {
        expected: new Map(),
        written: new Set(),
        serverValues: new Map(),
        hasServerSnapshot: false,
        checked: new Map(),
        textingConsent: {
          written: false
        }
      };
      formStates.set(formId, formState);
    }
    return formState;
  }
  function deepEqual(left, right) {
    if (Object.is(left, right)) return true;
    if (!left || !right || typeof left !== "object" || typeof right !== "object" || Array.isArray(left) !== Array.isArray(right)) return false;
    const leftKeys = Object.keys(left);
    return leftKeys.length === Object.keys(right).length && leftKeys.every(key => Object.prototype.hasOwnProperty.call(right, key) && deepEqual(left[key], right[key]));
  }
  function readSavedFieldState(element) {
    if (!element || element.isConnected === false) return null;
    const fiberKey = Object.keys(element).find(key => key.startsWith("__reactFiber$"));
    let rootFiber = fiberKey ? element[fiberKey] : null;
    while (rootFiber?.return) rootFiber = rootFiber.return;
    const fiberRoot = rootFiber?.stateNode;
    const currentRootFiber = fiberRoot?.current;
    if (!currentRootFiber) return null;
    let fiberPath = null;
    const stack = [{
      fiber: currentRootFiber,
      ancestors: []
    }];
    while (stack.length) {
      const entry = stack.pop();
      const pathToFiber = [...entry.ancestors, entry.fiber];
      if (entry.fiber.stateNode === element) {
        fiberPath = pathToFiber;
        break;
      }
      for (let childFiber = entry.fiber.child; childFiber; childFiber = childFiber.sibling) stack.push({
        fiber: childFiber,
        ancestors: pathToFiber
      });
    }
    if (!fiberPath || fiberRoot.current !== currentRootFiber) return null;
    const ancestorFibers = fiberPath.reverse();
    const formId = ancestorFibers.map(fiber => fiber.memoizedProps?.formRenderId ?? fiber.memoizedProps?.formRender?.id).find(renderId => typeof renderId === "string" && renderId.length > 0);
    if (!formId) return null;
    if (element.tagName === "INPUT" && element.type === "radio" && element.name === "communicationConsent") {
      const consentFiber = ancestorFibers.find(fiber => Object.prototype.hasOwnProperty.call(fiber.memoizedProps ?? {}, "consent"));
      if (!consentFiber) return null;
      const localConsent = consentFiber.memoizedState?.memoizedState;
      return {
        formId,
        path: TEXTING_CONSENT_PATH,
        consent: true,
        file: false,
        value: consentFiber.memoizedProps.consent,
        local: localConsent,
        hasLocal: !!consentFiber.memoizedState && isConsentValue(localConsent)
      };
    }
    for (const fieldFiber of ancestorFibers) {
      const props = fieldFiber.memoizedProps;
      if (!props?.field?.path) continue;
      const hasSavedFile = Object.prototype.hasOwnProperty.call(props, "savedFile");
      const hasSavedFiles = Object.prototype.hasOwnProperty.call(props, "savedFiles");
      if (!hasSavedFile && !hasSavedFiles && !Object.prototype.hasOwnProperty.call(props, "savedValue")) continue;
      if (fiberRoot.current !== currentRootFiber || element.isConnected === false) break;
      const domFieldPath = element.closest?.("[data-field-path]")?.getAttribute("data-field-path");
      if (domFieldPath && domFieldPath !== props.field.path) break;
      const localValue = fieldFiber.memoizedState?.memoizedState;
      const isLocalValueSupported = localValue == null || ["string", "boolean", "number"].includes(typeof localValue) || Array.isArray(localValue) || typeof localValue === "object" && typeof localValue.text === "string" && "providerLocationId" in localValue;
      return {
        formId,
        path: props.field.path,
        consent: false,
        value: hasSavedFile ? props.savedFile : hasSavedFiles ? props.savedFiles : props.savedValue,
        file: hasSavedFile || hasSavedFiles,
        local: localValue,
        hasLocal: !!fieldFiber.memoizedState && isLocalValueSupported
      };
    }
    return null;
  }
  function hasPendingSaveMutation() {
    const fieldInput = document.querySelector(".ashby-application-form-field-entry input, .ashby-application-form-field-entry textarea");
    if (!fieldInput) return false;
    const fiberKey = Object.keys(fieldInput).find(key => key.startsWith("__reactFiber$"));
    let rootFiber = fiberKey ? fieldInput[fiberKey] : null;
    while (rootFiber?.return) rootFiber = rootFiber.return;
    const stack = [rootFiber?.stateNode?.current];
    while (stack.length) {
      const fiber = stack.pop();
      if (fiber) {
        if (fiber.memoizedProps?.isUploading === true) return true;
        for (let hook = fiber.memoizedState, hookIndex = 0; hook && hookIndex++ < 100; hook = hook.next) {
          const mutationState = hook.memoizedState?.current;
          if (!mutationState?.result?.loading) continue;
          const operationName = mutationState.mutation?.definitions?.find(definition => definition.kind === "OperationDefinition")?.name?.value;
          if (["ApiSetFormValue", "ApiSetFormValueToFile", "ApiAutofillApplicationFormWithUploadedResume", "ApiSubmitCandidateTextingConsent"].includes(operationName)) return true;
        }
        for (let childFiber = fiber.child; childFiber; childFiber = childFiber.sibling) stack.push(childFiber);
      }
    }
    return false;
  }
  function readDomValue(element, fieldState) {
    if (fieldState.consent) {
      const consentContainer = element.closest?.(".ashby-application-form-texting-consent-description");
      const checkedRadios = Array.from(consentContainer?.querySelectorAll?.('input[name="communicationConsent"]:checked') ?? []);
      return checkedRadios.length === 1 && isConsentValue(checkedRadios[0].value) ? checkedRadios[0].value : undefined;
    }
    const fieldEntry = element.closest?.(".ashby-application-form-field-entry") ?? element;
    if (fieldState.file) {
      const file = element.files?.[0];
      return file ? {
        filename: file.name
      } : undefined;
    }
    const pressedOption = fieldEntry.querySelector?.('[aria-pressed="true"][data-option]')?.getAttribute("data-option");
    return pressedOption !== "no" && (pressedOption === "yes" || (fieldState.hasLocal ? fieldState.local : element.tagName !== "INPUT" && element.tagName !== "TEXTAREA" || ["hidden", "radio", "checkbox"].includes(element.type) || element.getAttribute?.("role")?.includes("combobox") ? undefined : element.value));
  }
  function valuesMatch(actual, expected, isFile) {
    return actual != null && (isFile && expected?.filename ? actual?.filename === expected.filename : deepEqual(actual, expected));
  }
  function isConsentCommitted(element, fieldState, formState, expectedConsent) {
    return fieldState?.consent && isConsentValue(expectedConsent) && fieldState.hasLocal && fieldState.local === expectedConsent && readDomValue(element, fieldState) === expectedConsent && (formState.textingConsent.written ? formState.textingConsent.acknowledged === expectedConsent : fieldState.value === expectedConsent);
  }
  function collectMismatches(shouldCheckDom = true) {
    const mismatchByKey = new Map();
    for (const [failedKey, failedRequest] of failedRequests) mismatchByKey.set(failedKey, failedRequest.path);
    for (const [formId, formState] of formStates) {
      for (const [path, expectedValue] of formState.expected) if ((shouldCheckDom || formState.hasServerSnapshot) && (!formState.serverValues.has(path) || !deepEqual(formState.serverValues.get(path), expectedValue))) mismatchByKey.set(makeFieldKey(formId, path), path);
      for (const [checkedPath, checkedEntry] of formState.checked) {
        const expectedCheckedValue = !checkedEntry.file && formState.expected.has(checkedPath) ? formState.expected.get(checkedPath) : checkedEntry.value;
        if (shouldCheckDom) {
          const liveState = readSavedFieldState(document.querySelector(checkedEntry.selector));
          if (liveState && liveState.formId !== formId) sessionError = "save-form-changed";
          if (!(liveState && liveState.formId === formId && liveState.path === checkedPath && valuesMatch(liveState.value, expectedCheckedValue, checkedEntry.file))) mismatchByKey.set(makeFieldKey(formId, checkedPath), checkedPath);
        }
        if ((formState.hasServerSnapshot || shouldCheckDom && formState.written.has(checkedPath)) && (!formState.serverValues.has(checkedPath) || !valuesMatch(formState.serverValues.get(checkedPath), expectedCheckedValue, checkedEntry.file))) mismatchByKey.set(makeFieldKey(formId, checkedPath), checkedPath);
      }
      const textingConsent = formState.textingConsent;
      const consentKey = makeFieldKey(formId, TEXTING_CONSENT_PATH, true);
      if (textingConsent.written && (shouldCheckDom || textingConsent.acknowledged !== undefined) && (!isConsentValue(textingConsent.expected) || textingConsent.acknowledged !== textingConsent.expected)) mismatchByKey.set(consentKey, TEXTING_CONSENT_PATH);
      if (shouldCheckDom && textingConsent.checked) {
        const consentElement = document.querySelector(textingConsent.checked.selector);
        const consentState = readSavedFieldState(consentElement);
        if (consentState && consentState.formId !== formId) sessionError = "save-form-changed";
        if (!(consentState && consentState.formId === formId && isConsentCommitted(consentElement, consentState, formState, textingConsent.expected ?? textingConsent.checked.value))) mismatchByKey.set(consentKey, TEXTING_CONSENT_PATH);
      }
    }
    return {
      mismatches: [...new Set(mismatchByKey.values())],
      mismatchKeys: [...mismatchByKey.keys()],
      confirmedKeys: shouldCheckDom ? [...formStates].flatMap(([confirmedFormId, confirmedFormState]) => [...confirmedFormState.checked.keys()].map(confirmedPath => makeFieldKey(confirmedFormId, confirmedPath)).concat(confirmedFormState.textingConsent.checked ? [makeFieldKey(confirmedFormId, TEXTING_CONSENT_PATH, true)] : []).filter(confirmedKey => !mismatchByKey.has(confirmedKey))) : []
    };
  }
  function buildFailureResult() {
    const firstFailedRequest = failedRequests.values().next().value;
    const mismatchResult = collectMismatches(false);
    return firstFailedRequest ? {
      ...mismatchResult,
      error: "save-request-failed",
      requestErrorKind: firstFailedRequest.requestErrorKind,
      httpStatus: firstFailedRequest.httpStatus
    } : sessionError ? {
      ...mismatchResult,
      error: sessionError
    } : pendingSaveCount || hasPendingSaveMutation() ? {
      error: "save-timeout"
    } : {
      ...mismatchResult,
      error: mismatchResult.mismatchKeys.length ? "saved-value-mismatch" : "verification-route-left"
    };
  }
  window.fetch = async function (input, init) {
    let requestBody;
    let requestUrl;
    try {
      requestUrl = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url, location.href);
      if (!isSessionActive) {
        if (pendingSaveCount && requestUrl.origin === location.origin && requestUrl.pathname.includes("/api/non-user-graphql")) return saveQueue.then(() => originalFetch.call(this, input, init));
        return originalFetch.call(this, input, init);
      }
      if (requestUrl.origin !== location.origin || !requestUrl.pathname.includes("/api/non-user-graphql")) return originalFetch.call(this, input, init);
      const rawBody = init?.body ?? (typeof Request !== "undefined" && input instanceof Request ? await input.clone().text() : null);
      requestBody = typeof rawBody === "string" ? JSON.parse(rawBody) : null;
    } catch {
      return originalFetch.call(this, input, init);
    }
    const operationName = requestBody?.operationName ?? requestUrl.searchParams.get("op");
    if (!["ApiSetFormValue", "ApiSetFormValueToFile", "ApiAutofillApplicationFormWithUploadedResume", "ApiSubmitCandidateTextingConsent"].includes(operationName)) return originalFetch.call(this, input, init);
    const variables = requestBody?.variables;
    const formRenderIdentifier = variables?.formRenderIdentifier;
    if (typeof formRenderIdentifier !== "string" || !formRenderIdentifier) {
      sessionError = "save-form-unavailable";
      return originalFetch.call(this, input, init);
    }
    const formState = getFormState(formRenderIdentifier);
    const isTextingConsent = operationName === "ApiSubmitCandidateTextingConsent";
    const fieldPath = isTextingConsent ? TEXTING_CONSENT_PATH : variables.path;
    pendingSaveCount++;
    if (isTextingConsent) {
      formState.textingConsent.written = true;
      formState.textingConsent.expected = isConsentValue(variables.consent) ? variables.consent : undefined;
    } else if (fieldPath) formState.written.add(fieldPath);
    const requestGeneration = sessionGeneration;
    const fieldKey = typeof fieldPath === "string" && fieldPath ? makeFieldKey(formRenderIdentifier, fieldPath, isTextingConsent) : null;
    let hasRecordedFailure = false;
    const recordFailure = (errorKind, httpStatus = 0) => {
      if (!hasRecordedFailure) {
        hasRecordedFailure = true;
        if (fieldKey) failedRequests.set(fieldKey, {
          path: fieldPath,
          requestErrorKind: errorKind,
          httpStatus
        });else {
          sessionError = "save-request-failed";
          (function (kind, status = 0) {
            if (lastRequestErrorKind === "unknown") {
              lastRequestErrorKind = kind;
              lastHttpStatus = Number.isInteger(status) && status >= 100 && status <= 599 ? status : 0;
            }
          })(errorKind, httpStatus);
        }
      }
    };
    if (operationName === "ApiSetFormValue" && variables?.path) formState.expected.set(variables.path, variables.value ?? null);
    const savePromise = saveQueue.then(async () => {
      try {
        let response;
        let responseJson;
        if (!isSessionActive || sessionGeneration !== requestGeneration || sessionError) {
          recordFailure("session_stopped");
          const abortError = Error("Ashby save session stopped");
          abortError.name = "AbortError";
          throw abortError;
        }
        try {
          response = await originalFetch.call(this, input, init);
        } catch (networkError) {
          recordFailure("network");
          throw networkError;
        }
        try {
          responseJson = await response.clone().json();
        } catch (parseError) {
          recordFailure(response.ok ? "response_parse" : "http", response.status);
          throw parseError;
        }
        if (!response.ok || responseJson.errors?.length) recordFailure(response.ok ? "graphql" : "http", response.status);else {
          const hasAppliedSnapshot = function (payload, targetFormId) {
            let hasFoundForm = false;
            const visitNode = (node, depth) => {
              if (node && typeof node === "object" && !(depth > 12)) {
                if (Array.isArray(node.sections)) {
                  if (node.id !== targetFormId) return;
                  hasFoundForm = true;
                  const snapshotFormState = getFormState(targetFormId);
                  for (const section of (snapshotFormState.serverValues.clear(), snapshotFormState.hasServerSnapshot = true, node.sections)) for (const fieldEntry of section.fieldEntries ?? []) {
                    if (!fieldEntry.field?.path) continue;
                    const fieldValue = fieldEntry.fieldValue;
                    snapshotFormState.serverValues.set(fieldEntry.field.path, fieldValue && Object.prototype.hasOwnProperty.call(fieldValue, "value") ? fieldValue.value : Array.isArray(fieldValue?.files) ? fieldValue.files : fieldValue);
                  }
                  return;
                }
                for (const child of Object.values(node)) visitNode(child, depth + 1);
              }
            };
            visitNode(payload, 0);
            return hasFoundForm;
          }(isTextingConsent ? responseJson.data?.submitCandidateTextingConsent : responseJson, formRenderIdentifier);
          if (isTextingConsent && hasAppliedSnapshot && isConsentValue(variables.consent)) formState.textingConsent.acknowledged = variables.consent;
          if (fieldKey && hasAppliedSnapshot) failedRequests.delete(fieldKey);
        }
        return response;
      } catch (error) {
        recordFailure("unknown");
        throw error;
      } finally {
        pendingSaveCount--;
        lastSaveSettledAt = Date.now();
      }
    });
    saveQueue = savePromise.catch(() => undefined);
    return savePromise;
  };
  globalWindow.__ti_ashby_save_commit = {
    version: 4
  };
  document.addEventListener("__ti_ashby_save_request_v4", async (event: CustomEvent) => {
    const detail = event.detail ?? {};
    const respond = result => document.dispatchEvent(new CustomEvent("__ti_ashby_save_response_v4", {
      detail: {
        requestId: detail.requestId,
        ...result,
        ...(result.success ? {} : {
          requestErrorKind: result.requestErrorKind ?? lastRequestErrorKind,
          httpStatus: result.httpStatus ?? lastHttpStatus
        })
      }
    }));
    if (detail.action === "end") {
      isSessionActive = false;
      sessionGeneration++;
      respond({
        success: true
      });
      return;
    }
    if (detail.action === "reset") {
      if (pendingSaveCount) {
        respond({
          success: false,
          error: "save-still-pending"
        });
        return;
      }
      formStates.clear();
      failedRequests.clear();
      sessionError = "";
      lastRequestErrorKind = "unknown";
      lastHttpStatus = 0;
      sessionRoute = getCurrentRoute();
      routeLeftAt = null;
      isSessionActive = true;
      sessionGeneration++;
      respond({
        success: true
      });
      return;
    }
    if (!["idle", "check", "verify", "reconcile", "continue"].includes(detail.action) || !isSessionActive) {
      respond({
        success: false,
        error: "save-session-unavailable"
      });
      return;
    }
    const deadline = Date.now() + Math.min(Math.max(detail.timeoutMs ?? 15000, 0), 30000);
    const requestGeneration = sessionGeneration;
    let timeoutError = "save-timeout";
    do {
      if (!isSessionActive || sessionGeneration !== requestGeneration) {
        respond({
          success: false,
          error: "save-session-ended"
        });
        return;
      }
      if ((detail.action === "verify" || detail.action === "reconcile") && (getCurrentRoute() === sessionRoute ? routeLeftAt = null : routeLeftAt ??= Date.now(), routeLeftAt !== null)) {
        if (!pendingSaveCount && !hasPendingSaveMutation() && Date.now() - lastSaveSettledAt >= 100 && Date.now() - routeLeftAt >= 400 || Date.now() >= deadline) {
          respond({
            success: false,
            verificationRouteLeft: true,
            ...buildFailureResult()
          });
          return;
        }
        await new Promise(resolve => setTimeout(resolve, 50));
        continue;
      }
      if (sessionError && !["reconcile", "continue"].includes(detail.action)) {
        respond({
          success: false,
          error: sessionError
        });
        return;
      }
      if (!pendingSaveCount && detail.action === "check") {
        const checkedFieldState = readSavedFieldState(document.querySelector(detail.selector));
        const failedRequest = checkedFieldState && failedRequests.get(makeFieldKey(checkedFieldState.formId, checkedFieldState.path, checkedFieldState.consent));
        if (failedRequest) {
          respond({
            success: false,
            error: "save-request-failed",
            requestErrorKind: failedRequest.requestErrorKind,
            httpStatus: failedRequest.httpStatus
          });
          return;
        }
      }
      if (!pendingSaveCount && !hasPendingSaveMutation() && Date.now() - lastSaveSettledAt >= 100) {
        if (detail.action === "continue") {
          sessionError = "";
          lastRequestErrorKind = "unknown";
          lastHttpStatus = 0;
          respond({
            success: true
          });
          return;
        }
        if (detail.action === "reconcile") {
          respond({
            success: true,
            ...collectMismatches()
          });
          return;
        }
        if (detail.action === "idle") {
          respond({
            success: true
          });
          return;
        }
        if (detail.action === "verify") {
          const verification = collectMismatches();
          if (sessionError) {
            respond({
              success: false,
              error: sessionError,
              ...verification
            });
            return;
          }
          if (!verification.mismatchKeys.length) {
            respond({
              success: true
            });
            return;
          }
          timeoutError = "saved-value-mismatch";
        } else {
          const element = document.querySelector(detail.selector);
          const fieldState = readSavedFieldState(element);
          if (fieldState) {
            for (const [otherFormId, otherFormState] of formStates) if (otherFormId !== fieldState.formId && [...otherFormState.checked.values(), ...(otherFormState.textingConsent.checked ? [otherFormState.textingConsent.checked] : [])].some(checkedEntry => checkedEntry.selector === detail.selector || document.querySelector(checkedEntry.selector) === element)) sessionError = "save-form-changed";
            if (sessionError) {
              respond({
                success: false,
                error: sessionError
              });
              return;
            }
            const formState = getFormState(fieldState.formId);
            const expectedValue = detail.hasExpected ? detail.expected : fieldState.consent ? formState.textingConsent.expected ?? readDomValue(element, fieldState) : formState.expected.has(fieldState.path) ? formState.expected.get(fieldState.path) : readDomValue(element, fieldState);
            const isServerConfirmed = !formState.hasServerSnapshot && !formState.written.has(fieldState.path) || formState.serverValues.has(fieldState.path) && valuesMatch(formState.serverValues.get(fieldState.path), expectedValue, fieldState.file);
            if (fieldState.consent ? isConsentCommitted(element, fieldState, formState, expectedValue) : valuesMatch(fieldState.value, expectedValue, fieldState.file) && isServerConfirmed) {
              if (fieldState.consent) formState.textingConsent.checked = {
                selector: detail.selector,
                value: expectedValue
              };else formState.checked.set(fieldState.path, {
                selector: detail.selector,
                value: expectedValue,
                file: fieldState.file
              });
              respond({
                success: true,
                path: fieldState.path,
                formId: fieldState.formId,
                fieldKey: makeFieldKey(fieldState.formId, fieldState.path, fieldState.consent)
              });
              return;
            }
            timeoutError = "saved-value-mismatch";
          } else timeoutError = "saved-state-unavailable";
        }
      }
      await new Promise(resolve => setTimeout(resolve, 50));
    } while (Date.now() < deadline);
    if ((detail.action === "verify" || detail.action === "reconcile") && getCurrentRoute() !== sessionRoute) {
      respond({
        success: false,
        verificationRouteLeft: true,
        ...buildFailureResult()
      });
      return;
    }
    const finalResult = collectMismatches();
    respond({
      success: false,
      error: sessionError || timeoutError,
      ...finalResult
    });
  });
}
const _default = async (req, res) => {
  try {
    const tabId = req.sender?.tab?.id;
    if (typeof tabId !== "number") {
      res.send({
        success: false
      });
      return;
    }
    const senderUrl = req.sender?.url ?? req.sender?.tab?.url ?? "";
    if (!/^https:\/\/[^/]*ashbyhq\.com\//i.test(senderUrl)) {
      res.send({
        success: false
      });
      return;
    }
    await chrome.scripting.executeScript({
      target: {
        tabId,
        frameIds: [req.sender?.frameId ?? 0]
      },
      func: ashbySaveCommitInMainWorld,
      world: "MAIN"
    });
    res.send({
      success: true
    });
  } catch {
    res.send({
      success: false
    });
  }
};
export default _default;

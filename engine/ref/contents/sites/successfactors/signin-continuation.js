var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "SUCCESSFACTORS_PENDING_SIGNIN_AUTOFILL_KEY",
    () => SUCCESSFACTORS_PENDING_SIGNIN_AUTOFILL_KEY
  ),
  parcelHelpers.export(
    exports,
    "isSuccessFactorsSignInScopeMatch",
    () => isSuccessFactorsSignInScopeMatch
  ),
  parcelHelpers.export(
    exports,
    "markSuccessFactorsSignInAutofillPending",
    () => markSuccessFactorsSignInAutofillPending
  ),
  parcelHelpers.export(
    exports,
    "observeSuccessFactorsSignInContinuation",
    () => observeSuccessFactorsSignInContinuation
  );
var _pagenation = require("~core/pagenation"),
  _navigation = require("./navigation"),
  _signinCredentials = require("./signin-credentials");
let SUCCESSFACTORS_PENDING_SIGNIN_AUTOFILL_KEY = "successfactors_pending_signin_autofill",
  PENDING_SIGNIN_MAX_AGE_MS = 12e4,
  FORM_STABLE_DELAY_MS = 1e3;
function getCurrentSignInScope() {
  let currentUrl = new URL(window.location.href),
    readInputValueByName = inputName => document.querySelector(`input[name="${inputName}"]`)?.value.trim() || "";
  return {
    origin: currentUrl.origin,
    company: currentUrl.searchParams.get("company")
      || currentUrl.searchParams.get("career_company")
      || readInputValueByName("company")
      || readInputValueByName("career_company"),
    requisition: currentUrl.searchParams.get("career_job_req_id") || readInputValueByName("career_job_req_id"),
    tailoritId: currentUrl.searchParams.get("ti_id") || ""
  }
}
function isSuccessFactorsSignInScopeMatch(storedScope, currentScope) {
  if (storedScope.origin !== currentScope.origin) return false;
  for (let scopeKey of ["company", "requisition", "tailoritId"])
    if (storedScope[scopeKey] && currentScope[scopeKey] && storedScope[scopeKey] !== currentScope[scopeKey]) return false;
  return !!(storedScope.company
      && storedScope.company === currentScope.company
      && storedScope.requisition
      && storedScope.requisition === currentScope.requisition
    || storedScope.tailoritId && storedScope.tailoritId === currentScope.tailoritId)
}
function clearPendingSignInAutofill() {
  try {
    sessionStorage.removeItem(SUCCESSFACTORS_PENDING_SIGNIN_AUTOFILL_KEY)
  } catch {}
}
function markSuccessFactorsSignInAutofillPending() {
  if ((0, _navigation.getSuccessFactorsSignInButton)())
    try {
      let scope = getCurrentSignInScope();
      if (!scope.tailoritId && !(scope.company && scope.requisition)) return;
      sessionStorage.setItem(
        SUCCESSFACTORS_PENDING_SIGNIN_AUTOFILL_KEY,
        JSON.stringify({ scope: scope, startedAt: Date.now() })
      )
    } catch {}
}
function readPendingSignInAutofill() {
  try {
    let pendingState = JSON.parse(sessionStorage.getItem(SUCCESSFACTORS_PENDING_SIGNIN_AUTOFILL_KEY) || "null");
    if (!pendingState) return null;
    let currentScope = getCurrentSignInScope();
    if (!pendingState.scope
      || !Number.isFinite(pendingState.startedAt)
      || pendingState.startedAt > Date.now()
      || Date.now() - pendingState.startedAt > PENDING_SIGNIN_MAX_AGE_MS
      || pendingState.scope.origin !== currentScope.origin
      || ["company", "requisition", "tailoritId"].some(scopeKey => pendingState.scope[scopeKey] && currentScope[scopeKey] && pendingState.scope[scopeKey] !== currentScope[scopeKey]))
      return clearPendingSignInAutofill(), null;
    return pendingState
  } catch {
    return clearPendingSignInAutofill(), null
  }
}
function observeSuccessFactorsSignInContinuation(startAutofill, canStartAutofill = () => true) {
  let doc = document,
    lastFormSignature = "",
    stableSince = 0,
    lastControls = [],
    isDisposed = false,
    checkContinuation = () => {
      if (isDisposed) return;
      let pendingState = readPendingSignInAutofill();
      if (!pendingState) {
        lastFormSignature = "";
        return
      }
      if ((0, _signinCredentials.findSuccessFactorsSignInFields)()) {
        lastFormSignature = "",
          pendingState.startedAt < performance.timeOrigin && clearPendingSignInAutofill();
        return
      }
      let stepState = (0, _pagenation.getSuccessFactorsStepState)(),
        formRoots = Array.from(doc.querySelectorAll(".profileUpperLayout, .profileLowerLayout, #questions, form#careerform"))
          .filter(_navigation.isSuccessFactorsControlVisible),
        editableControls = Array.from(new Set(formRoots.flatMap(formRoot => Array.from(formRoot.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]), select, textarea')))))
          .filter(control => !control.disabled && !control.readOnly && (0, _navigation.isSuccessFactorsControlVisible)(control)),
        isBusy = Array.from(doc.querySelectorAll('[aria-busy="true"], .sapUiLocalBusyIndicator, .globalPortletBodyBackground'))
          .some(_navigation.isSuccessFactorsControlVisible);
      if ("complete" !== doc.readyState
        || !stepState
        || !editableControls.length
        || isBusy
        || !isSuccessFactorsSignInScopeMatch(pendingState.scope, getCurrentSignInScope())) {
        lastFormSignature = "";
        return
      }
      let formSignature = JSON.stringify([
        stepState.key,
        editableControls.map(control => [control.tagName, control.id, control.name, control.getAttribute("type")])
      ]);
      if (formSignature !== lastFormSignature || editableControls.some((control, index) => control !== lastControls[index])) {
        lastFormSignature = formSignature,
          lastControls = editableControls,
          stableSince = Date.now();
        return
      }
      !(Date.now() - stableSince < FORM_STABLE_DELAY_MS)
        && canStartAutofill()
        && (clearPendingSignInAutofill(),
          lastFormSignature = "",
          Promise
            .resolve()
            .then(startAutofill)
            .catch(() => {
              console.warn("[SuccessFactors] Post-sign-in autofill could not start")
            }))
    },
    handleClick = event => {
      if (!(event.target instanceof Element)) return;
      let signInButton = (0, _navigation.getSuccessFactorsSignInButton)();
      signInButton && (event.target === signInButton || signInButton.contains(event.target))
        ? markSuccessFactorsSignInAutofillPending()
        : (0, _signinCredentials.findSuccessFactorsSignInFields)()
          && event.target.closest('a, button, input[type="submit"]')
          && cancelPendingAutofill()
    },
    handleSubmit = event => {
      let signInButton = (0, _navigation.getSuccessFactorsSignInButton)();
      !signInButton
        || event.target !== signInButton.form
        || event instanceof SubmitEvent && event.submitter && event.submitter !== signInButton
        ? signInButton && event.target === signInButton.form && cancelPendingAutofill()
        : markSuccessFactorsSignInAutofillPending()
    },
    cancelPendingAutofill = () => {
      clearPendingSignInAutofill(), lastFormSignature = ""
    };
  doc.addEventListener("click", handleClick, true),
    doc.addEventListener("submit", handleSubmit, true),
    doc.addEventListener("CancelAutoFill", cancelPendingAutofill),
    checkContinuation();
  let pollTimer = setInterval(checkContinuation, 250);
  return () => {
    isDisposed = true,
      clearInterval(pollTimer),
      doc.removeEventListener("click", handleClick, true),
      doc.removeEventListener("submit", handleSubmit, true),
      doc.removeEventListener("CancelAutoFill", cancelPendingAutofill)
  }
}

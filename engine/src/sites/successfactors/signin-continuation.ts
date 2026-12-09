import { getSuccessFactorsStepState } from "../../core/pagenation";
import { getSuccessFactorsSignInButton, isSuccessFactorsControlVisible } from "./navigation";
import { findSuccessFactorsSignInFields } from "./signin-credentials";
import { SUCCESSFACTORS_PENDING_SIGNIN_AUTOFILL_KEY, PENDING_SIGNIN_MAX_AGE_MS, FORM_STABLE_DELAY_MS } from "../../constants/sites/successfactors";
export { SUCCESSFACTORS_PENDING_SIGNIN_AUTOFILL_KEY };
function getCurrentSignInScope() {
  const currentUrl = new URL(window.location.href);
  const readInputValueByName = inputName => document.querySelector<HTMLInputElement>(`input[name="${inputName}"]`)?.value.trim() || "";
  return {
    origin: currentUrl.origin,
    company: currentUrl.searchParams.get("company") || currentUrl.searchParams.get("career_company") || readInputValueByName("company") || readInputValueByName("career_company"),
    requisition: currentUrl.searchParams.get("career_job_req_id") || readInputValueByName("career_job_req_id"),
    tailoritId: currentUrl.searchParams.get("ti_id") || ""
  };
}
export function isSuccessFactorsSignInScopeMatch(storedScope, currentScope) {
  if (storedScope.origin !== currentScope.origin) return false;
  for (const scopeKey of ["company", "requisition", "tailoritId"]) if (storedScope[scopeKey] && currentScope[scopeKey] && storedScope[scopeKey] !== currentScope[scopeKey]) return false;
  return !!(storedScope.company && storedScope.company === currentScope.company && storedScope.requisition && storedScope.requisition === currentScope.requisition || storedScope.tailoritId && storedScope.tailoritId === currentScope.tailoritId);
}
function clearPendingSignInAutofill() {
  try {
    sessionStorage.removeItem(SUCCESSFACTORS_PENDING_SIGNIN_AUTOFILL_KEY);
  } catch {}
}
export function markSuccessFactorsSignInAutofillPending() {
  if (getSuccessFactorsSignInButton()) try {
    const scope = getCurrentSignInScope();
    if (!scope.tailoritId && !(scope.company && scope.requisition)) return;
    sessionStorage.setItem(SUCCESSFACTORS_PENDING_SIGNIN_AUTOFILL_KEY, JSON.stringify({
      scope,
      startedAt: Date.now()
    }));
  } catch {}
}
function readPendingSignInAutofill() {
  try {
    const pendingState = JSON.parse(sessionStorage.getItem(SUCCESSFACTORS_PENDING_SIGNIN_AUTOFILL_KEY) || "null");
    if (!pendingState) return null;
    const currentScope = getCurrentSignInScope();
    if (!pendingState.scope || !Number.isFinite(pendingState.startedAt) || pendingState.startedAt > Date.now() || Date.now() - pendingState.startedAt > PENDING_SIGNIN_MAX_AGE_MS || pendingState.scope.origin !== currentScope.origin || ["company", "requisition", "tailoritId"].some(scopeKey => pendingState.scope[scopeKey] && currentScope[scopeKey] && pendingState.scope[scopeKey] !== currentScope[scopeKey])) {
      clearPendingSignInAutofill();
      return null;
    }
    return pendingState;
  } catch {
    clearPendingSignInAutofill();
    return null;
  }
}
export function observeSuccessFactorsSignInContinuation(startAutofill, canStartAutofill = () => true) {
  const doc = document;
  let lastFormSignature = "";
  let stableSince = 0;
  let lastControls = [];
  let isDisposed = false;
  const checkContinuation = () => {
    if (isDisposed) return;
    const pendingState = readPendingSignInAutofill();
    if (!pendingState) {
      lastFormSignature = "";
      return;
    }
    if (findSuccessFactorsSignInFields()) {
      lastFormSignature = "";
      if (pendingState.startedAt < performance.timeOrigin) clearPendingSignInAutofill();
      return;
    }
    const stepState = getSuccessFactorsStepState();
    const formRoots = Array.from(doc.querySelectorAll(".profileUpperLayout, .profileLowerLayout, #questions, form#careerform")).filter(isSuccessFactorsControlVisible);
    const editableControls = Array.from(new Set(formRoots.flatMap(formRoot => Array.from(formRoot.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]), select, textarea'))))).filter((control: any) => !control.disabled && !control.readOnly && isSuccessFactorsControlVisible(control));
    const isBusy = Array.from(doc.querySelectorAll('[aria-busy="true"], .sapUiLocalBusyIndicator, .globalPortletBodyBackground')).some(isSuccessFactorsControlVisible);
    if (doc.readyState !== "complete" || !stepState || !editableControls.length || isBusy || !isSuccessFactorsSignInScopeMatch(pendingState.scope, getCurrentSignInScope())) {
      lastFormSignature = "";
      return;
    }
    const formSignature = JSON.stringify([stepState.key, editableControls.map((control: any) => [control.tagName, control.id, control.name, control.getAttribute("type")])]);
    if (formSignature !== lastFormSignature || editableControls.some((control, index) => control !== lastControls[index])) {
      lastFormSignature = formSignature;
      lastControls = editableControls;
      stableSince = Date.now();
      return;
    }
    if (!(Date.now() - stableSince < FORM_STABLE_DELAY_MS) && canStartAutofill()) {
      clearPendingSignInAutofill();
      lastFormSignature = "";
      Promise.resolve().then(startAutofill).catch(() => {
        console.warn("[SuccessFactors] Post-sign-in autofill could not start");
      });
    }
  };
  const handleClick = event => {
    if (!(event.target instanceof Element)) return;
    const signInButton = getSuccessFactorsSignInButton();
    if (signInButton && (event.target === signInButton || signInButton.contains(event.target))) markSuccessFactorsSignInAutofillPending();else if (findSuccessFactorsSignInFields() && event.target.closest('a, button, input[type="submit"]')) cancelPendingAutofill();
  };
  const handleSubmit = event => {
    const signInButton = getSuccessFactorsSignInButton();
    if (!signInButton || event.target !== signInButton.form || event instanceof SubmitEvent && event.submitter && event.submitter !== signInButton) {
      if (signInButton && event.target === signInButton.form) cancelPendingAutofill();
    } else markSuccessFactorsSignInAutofillPending();
  };
  const cancelPendingAutofill = () => {
    clearPendingSignInAutofill();
    lastFormSignature = "";
  };
  doc.addEventListener("click", handleClick, true);
  doc.addEventListener("submit", handleSubmit, true);
  doc.addEventListener("CancelAutoFill", cancelPendingAutofill);
  checkContinuation();
  const pollTimer = setInterval(checkContinuation, 250);
  return () => {
    isDisposed = true;
    clearInterval(pollTimer);
    doc.removeEventListener("click", handleClick, true);
    doc.removeEventListener("submit", handleSubmit, true);
    doc.removeEventListener("CancelAutoFill", cancelPendingAutofill);
  };
}

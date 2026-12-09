import { SUCCESSFACTORS_FINAL_SUBMIT_SELECTOR, SUCCESSFACTORS_SUBMISSION_ARM_EVENT, SUCCESSFACTORS_SUBMISSION_DISARM_EVENT, SUCCESSFACTORS_SUBMISSION_RESULT_EVENT } from "../constants/core";
export { SUCCESSFACTORS_FINAL_SUBMIT_SELECTOR };
export { SUCCESSFACTORS_SUBMISSION_ARM_EVENT };
export { SUCCESSFACTORS_SUBMISSION_DISARM_EVENT };
export { SUCCESSFACTORS_SUBMISSION_RESULT_EVENT };
const isPlainObject = value => !!value && typeof value === "object" && !Array.isArray(value);
const isPositiveIntegerId = value => typeof value === "number" && Number.isSafeInteger(value) && value > 0 || typeof value === "string" && /^[1-9]\d*$/.test(value);
export function isSuccessFactorsBindingUrl(url, binding) {
  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== "https:" || parsedUrl.port || parsedUrl.username || parsedUrl.password || !/^career\d+\.(?:successfactors|sapsf)\.(?:com|eu)$/.test(parsedUrl.hostname) || !["/career", "/careers", "/portalcareer"].includes(parsedUrl.pathname) || parsedUrl.origin !== binding.origin || !/^[A-Za-z0-9_-]{1,100}$/.test(binding.company) || !isPositiveIntegerId(binding.jobReqId)) return false;
    for (const [paramName, expectedValue] of [["company", binding.company], ["career_job_req_id", binding.jobReqId], ["jobReqId", binding.jobReqId]]) {
      const values = parsedUrl.searchParams.getAll(paramName);
      if (values.length > 1 || values.length === 1 && values[0] !== expectedValue) return false;
    }
    return true;
  } catch {
    return false;
  }
}
export function parseSuccessFactorsApplyRequest(controllerName, methodName, payload, pageUrl, binding) {
  return controllerName === "rcmHybridJobApplicationControllerProxy" && methodName === "applyJob" && isPlainObject(payload) && isSuccessFactorsBindingUrl(pageUrl, binding) && isPositiveIntegerId(payload.jobReqId) && String(payload.jobReqId) === binding.jobReqId && [-1, "-1"].includes(payload.appId) && payload.viewApplicationMode === false ? {
    ...binding
  } : null;
}
export function parseSuccessFactorsApplyResponse(response, binding) {
  return !!binding && isPlainObject(response) && response.success === true && isPlainObject(response.jobApplicationActionResponse);
}
export function validateSuccessFactorsSubmissionResult(result, attempt, now) {
  return isSuccessFactorsBindingUrl(attempt.pageUrl, attempt) && isPlainObject(result) && result.attemptId === attempt.attemptId && result.pageUrl === attempt.pageUrl && result.origin === attempt.origin && result.company === attempt.company && result.jobReqId === attempt.jobReqId && result.action === "applyJob" && result.success === true && typeof result.startedAt === "number" && Number.isFinite(result.startedAt) && typeof result.completedAt === "number" && Number.isFinite(result.completedAt) && Number.isFinite(attempt.createdAt) && Number.isFinite(now) && result.startedAt >= attempt.createdAt && result.completedAt >= result.startedAt && now >= result.completedAt && now - attempt.createdAt <= 300000;
}
export function readSuccessFactorsJobBinding(root, pageUrl) {
  try {
    const readInputValues = selector => Array.from(root.querySelectorAll(selector)).map(input => input.value).filter(Boolean);
    const companies = readInputValues("input#company,input#career_company");
    const jobReqIds = readInputValues("input#jobReqId,input#career_job_req_id");
    const careerNamespaces = readInputValues("input#career_ns");
    if (!companies.length || !jobReqIds.length || !careerNamespaces.length || !companies.every(company => company === companies[0]) || !jobReqIds.every(jobReqId => jobReqId === jobReqIds[0]) || !careerNamespaces.every(namespace => namespace === "job_application")) return null;
    const binding = {
      origin: new URL(pageUrl).origin,
      company: companies[0],
      jobReqId: jobReqIds[0]
    };
    return isSuccessFactorsBindingUrl(pageUrl, binding) ? binding : null;
  } catch {
    return null;
  }
}
export function installSuccessFactorsSubmissionCapture(targetWindow) {
  const patchableWindow = targetWindow;
  if (patchableWindow.__jrSuccessFactorsCapture) return;
  patchableWindow.__jrSuccessFactorsCapture = true;
  let lastSubmitClick = null;
  let armedAttempt = null;
  let applyIntercepted = false;
  targetWindow.addEventListener("click", clickEvent => {
    if (!clickEvent.isTrusted || clickEvent.button !== 0) return;
    const submitButton = clickEvent.composedPath().find(node => node instanceof targetWindow.Element && node.matches(SUCCESSFACTORS_FINAL_SUBMIT_SELECTOR));
    const binding = readSuccessFactorsJobBinding(targetWindow.document, targetWindow.location.href);
    if (submitButton && submitButton.getAttribute("aria-disabled") !== "true" && /(?:^|["'])_submit(?:["'])/.test(submitButton.getAttribute("onclick") || "") && binding) lastSubmitClick = {
      at: Date.now(),
      binding
    };
  }, true);
  targetWindow.addEventListener(SUCCESSFACTORS_SUBMISSION_ARM_EVENT, armEvent => {
    try {
      const detail = JSON.parse(armEvent.detail);
      const now = Date.now();
      if (!lastSubmitClick || now - lastSubmitClick.at > 1000 || !isPlainObject(detail) || typeof detail.attemptId !== "string" || !detail.attemptId || detail.attemptId.length > 128 || typeof detail.pageUrl !== "string" || detail.pageUrl !== targetWindow.location.href || typeof detail.createdAt !== "number" || Math.abs(now - detail.createdAt) > 1000 || !["origin", "company", "jobReqId"].every(field => detail[field] === lastSubmitClick.binding[field])) return;
      armedAttempt = {
        ...lastSubmitClick.binding,
        attemptId: detail.attemptId,
        pageUrl: detail.pageUrl,
        createdAt: detail.createdAt
      };
      applyIntercepted = false;
    } catch {}
  });
  targetWindow.addEventListener(SUCCESSFACTORS_SUBMISSION_DISARM_EVENT, disarmEvent => {
    if (disarmEvent.detail === armedAttempt?.attemptId) armedAttempt = null;
  });
  const bindingStillMatches = attempt => {
    const currentBinding = readSuccessFactorsJobBinding(targetWindow.document, targetWindow.location.href);
    return currentBinding && currentBinding.origin === attempt.origin && currentBinding.company === attempt.company && currentBinding.jobReqId === attempt.jobReqId;
  };
  const patchApplyJob = () => {
    const controllerProxy = patchableWindow.rcmHybridJobApplicationControllerASProxy;
    if (!controllerProxy || typeof controllerProxy.applyJob !== "function") return false;
    const originalApplyJob = controllerProxy.applyJob;
    controllerProxy.applyJob = function (...args) {
      let interceptedAttempt = null;
      let startedAt = 0;
      try {
        if (armedAttempt && Date.now() - armedAttempt.createdAt <= 300000 && bindingStillMatches(armedAttempt) && parseSuccessFactorsApplyRequest("rcmHybridJobApplicationControllerProxy", "applyJob", args[1], targetWindow.location.href, armedAttempt) && isPlainObject(args[4]) && typeof args[4].callback === "function") {
          if (applyIntercepted) armedAttempt = null;else {
            applyIntercepted = true;
            interceptedAttempt = armedAttempt;
            startedAt = Date.now();
            const originalCallback = args[4].callback;
            const callbackAttempt = interceptedAttempt;
            args[4] = {
              ...args[4],
              callback: function (...callbackArgs) {
                try {
                  if (armedAttempt === callbackAttempt && bindingStillMatches(callbackAttempt) && parseSuccessFactorsApplyResponse(callbackArgs[0], callbackAttempt)) {
                    const result = {
                      origin: callbackAttempt.origin,
                      company: callbackAttempt.company,
                      jobReqId: callbackAttempt.jobReqId,
                      attemptId: callbackAttempt.attemptId,
                      pageUrl: callbackAttempt.pageUrl,
                      startedAt,
                      completedAt: Date.now(),
                      action: "applyJob",
                      success: true
                    };
                    if (validateSuccessFactorsSubmissionResult(result, callbackAttempt, Date.now())) {
                      armedAttempt = null;
                      targetWindow.dispatchEvent(new targetWindow.CustomEvent(SUCCESSFACTORS_SUBMISSION_RESULT_EVENT, {
                        detail: JSON.stringify(result)
                      }));
                    }
                  }
                } catch {}
                return originalCallback.apply(this, callbackArgs);
              }
            };
          }
        }
      } catch {}
      return originalApplyJob.apply(this, args);
    };
    return true;
  };
  if (!patchApplyJob()) {
    const retryTimer = targetWindow.setInterval(() => {
      if (patchApplyJob()) targetWindow.clearInterval(retryTimer);
    }, 250);
    targetWindow.setTimeout(() => targetWindow.clearInterval(retryTimer), 60000);
  }
}
export function validateSuccessFactorsDomReceipt(receipt, binding) {
  return isPlainObject(receipt) && receipt.kind === "application-sent" && receipt.origin === binding.origin && receipt.company === binding.company && receipt.jobReqId === binding.jobReqId;
}
export function readSuccessFactorsDomReceipt(root, pageUrl, binding) {
  if (!isSuccessFactorsBindingUrl(pageUrl, binding)) return null;
  const pageTitle = root.querySelector("#jobAppPageTitle");
  if (!pageTitle) return null;
  const titleText = pageTitle.querySelector("h1#candidateProfileTitle")?.textContent?.trim() || "";
  if (titleText.match(/\(([1-9]\d*)\)$/)?.[1] !== binding.jobReqId || pageTitle?.querySelector("#success_message")?.textContent?.trim() !== "Your application has been sent. Thank you!" || !pageTitle.querySelector("button#fbja_jobsApplied") || !pageTitle.querySelector("button#fbja_jobSearch")) return null;
  for (const [selector, expectedValue] of [["input#company,input#career_company", binding.company], ["input#jobReqId,input#career_job_req_id", binding.jobReqId]]) if (Array.from(root.querySelectorAll(selector)).some(input => input.value && input.value !== expectedValue)) return null;
  return {
    ...binding,
    kind: "application-sent"
  };
}

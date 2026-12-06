var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "SUCCESSFACTORS_FINAL_SUBMIT_SELECTOR",
    () => SUCCESSFACTORS_FINAL_SUBMIT_SELECTOR
  ),
  parcelHelpers.export(
    exports,
    "SUCCESSFACTORS_SUBMISSION_ARM_EVENT",
    () => SUCCESSFACTORS_SUBMISSION_ARM_EVENT
  ),
  parcelHelpers.export(
    exports,
    "SUCCESSFACTORS_SUBMISSION_DISARM_EVENT",
    () => SUCCESSFACTORS_SUBMISSION_DISARM_EVENT
  ),
  parcelHelpers.export(
    exports,
    "SUCCESSFACTORS_SUBMISSION_RESULT_EVENT",
    () => SUCCESSFACTORS_SUBMISSION_RESULT_EVENT
  ),
  parcelHelpers.export(exports, "isSuccessFactorsBindingUrl", () => isSuccessFactorsBindingUrl),
  parcelHelpers.export(
    exports,
    "parseSuccessFactorsApplyRequest",
    () => parseSuccessFactorsApplyRequest
  ),
  parcelHelpers.export(
    exports,
    "parseSuccessFactorsApplyResponse",
    () => parseSuccessFactorsApplyResponse
  ),
  parcelHelpers.export(
    exports,
    "validateSuccessFactorsSubmissionResult",
    () => validateSuccessFactorsSubmissionResult
  ),
  parcelHelpers.export(
    exports,
    "readSuccessFactorsJobBinding",
    () => readSuccessFactorsJobBinding
  ),
  parcelHelpers.export(
    exports,
    "installSuccessFactorsSubmissionCapture",
    () => installSuccessFactorsSubmissionCapture
  ),
  parcelHelpers.export(
    exports,
    "validateSuccessFactorsDomReceipt",
    () => validateSuccessFactorsDomReceipt
  ),
  parcelHelpers.export(
    exports,
    "readSuccessFactorsDomReceipt",
    () => readSuccessFactorsDomReceipt
  );
let SUCCESSFACTORS_FINAL_SUBMIT_SELECTOR = 'span[role="button"][id$="_submitBtn"],form#careerform button[type="submit"][value="apply"],form#careerform input[type="submit"][value="apply"]',
  SUCCESSFACTORS_SUBMISSION_ARM_EVENT = "tailorit:successfactors-submission-arm",
  SUCCESSFACTORS_SUBMISSION_DISARM_EVENT = "tailorit:successfactors-submission-disarm",
  SUCCESSFACTORS_SUBMISSION_RESULT_EVENT = "tailorit:successfactors-submission-result",
  isPlainObject = value => !!value && "object" == typeof value && !Array.isArray(value),
  isPositiveIntegerId = value => "number" == typeof value && Number.isSafeInteger(value) && value > 0 || "string" == typeof value && /^[1-9]\d*$/.test(value);
function isSuccessFactorsBindingUrl(url, binding) {
  try {
    let parsedUrl = new URL(url);
    if ("https:" !== parsedUrl.protocol
      || parsedUrl.port
      || parsedUrl.username
      || parsedUrl.password
      || !/^career\d+\.(?:successfactors|sapsf)\.(?:com|eu)$/.test(parsedUrl.hostname)
      || !["/career", "/careers", "/portalcareer"].includes(parsedUrl.pathname)
      || parsedUrl.origin !== binding.origin
      || !/^[A-Za-z0-9_-]{1,100}$/.test(binding.company)
      || !isPositiveIntegerId(binding.jobReqId))
      return false;
    for (let[paramName, expectedValue]of [["company", binding.company], ["career_job_req_id", binding.jobReqId], ["jobReqId", binding.jobReqId]]) {
      let values = parsedUrl.searchParams.getAll(paramName);
      if (values.length > 1 || 1 === values.length && values[0] !== expectedValue) return false
    }
    return true
  } catch {
    return false
  }
}
function parseSuccessFactorsApplyRequest(controllerName, methodName, payload, pageUrl, binding) {
  return "rcmHybridJobApplicationControllerProxy" === controllerName
    && "applyJob" === methodName
    && isPlainObject(payload)
    && isSuccessFactorsBindingUrl(pageUrl, binding)
    && isPositiveIntegerId(payload.jobReqId)
    && String(payload.jobReqId) === binding.jobReqId
    && [-1, "-1"].includes(payload.appId)
    && false === payload.viewApplicationMode
    ? { ...binding }
    : null
}
function parseSuccessFactorsApplyResponse(response, binding) {
  return !!binding
    && isPlainObject(response)
    && true === response.success
    && isPlainObject(response.jobApplicationActionResponse)
}
function validateSuccessFactorsSubmissionResult(result, attempt, now) {
  return isSuccessFactorsBindingUrl(attempt.pageUrl, attempt)
    && isPlainObject(result)
    && result.attemptId === attempt.attemptId
    && result.pageUrl === attempt.pageUrl
    && result.origin === attempt.origin
    && result.company === attempt.company
    && result.jobReqId === attempt.jobReqId
    && "applyJob" === result.action
    && true === result.success
    && "number" == typeof result.startedAt
    && Number.isFinite(result.startedAt)
    && "number" == typeof result.completedAt
    && Number.isFinite(result.completedAt)
    && Number.isFinite(attempt.createdAt)
    && Number.isFinite(now)
    && result.startedAt >= attempt.createdAt
    && result.completedAt >= result.startedAt
    && now >= result.completedAt
    && now - attempt.createdAt <= 3e5
}
function readSuccessFactorsJobBinding(root, pageUrl) {
  try {
    let readInputValues = selector => Array.from(root.querySelectorAll(selector)).map(input => input.value).filter(Boolean),
      companies = readInputValues("input#company,input#career_company"),
      jobReqIds = readInputValues("input#jobReqId,input#career_job_req_id"),
      careerNamespaces = readInputValues("input#career_ns");
    if (!companies.length
      || !jobReqIds.length
      || !careerNamespaces.length
      || !companies.every(company => company === companies[0])
      || !jobReqIds.every(jobReqId => jobReqId === jobReqIds[0])
      || !careerNamespaces.every(namespace => "job_application" === namespace))
      return null;
    let binding = {
      origin: new URL(pageUrl).origin,
      company: companies[0],
      jobReqId: jobReqIds[0]
    };
    return isSuccessFactorsBindingUrl(pageUrl, binding) ? binding : null
  } catch {
    return null
  }
}
function installSuccessFactorsSubmissionCapture(targetWindow) {
  let patchableWindow = targetWindow;
  if (patchableWindow.__jrSuccessFactorsCapture) return;
  patchableWindow.__jrSuccessFactorsCapture = true;
  let lastSubmitClick = null,
    armedAttempt = null,
    applyIntercepted = false;
  targetWindow.addEventListener(
    "click",
    clickEvent => {
      if (!clickEvent.isTrusted || 0 !== clickEvent.button) return;
      let submitButton = clickEvent.composedPath()
          .find(node => node instanceof targetWindow.Element && node.matches(SUCCESSFACTORS_FINAL_SUBMIT_SELECTOR)),
        binding = readSuccessFactorsJobBinding(targetWindow.document, targetWindow.location.href);
      submitButton
        && "true" !== submitButton.getAttribute("aria-disabled")
        && /(?:^|["'])_submit(?:["'])/.test(submitButton.getAttribute("onclick") || "")
        && binding
        && (lastSubmitClick = { at: Date.now(), binding: binding })
    },
    true
  ),
    targetWindow.addEventListener(SUCCESSFACTORS_SUBMISSION_ARM_EVENT, armEvent => {
      try {
        let detail = JSON.parse(armEvent.detail), now = Date.now();
        if (!lastSubmitClick
          || now - lastSubmitClick.at > 1e3
          || !isPlainObject(detail)
          || "string" != typeof detail.attemptId
          || !detail.attemptId
          || detail.attemptId.length > 128
          || "string" != typeof detail.pageUrl
          || detail.pageUrl !== targetWindow.location.href
          || "number" != typeof detail.createdAt
          || Math.abs(now - detail.createdAt) > 1e3
          || !["origin", "company", "jobReqId"].every(field => detail[field] === lastSubmitClick.binding[field]))
          return;
        armedAttempt = {
          ...lastSubmitClick.binding,
          attemptId: detail.attemptId,
          pageUrl: detail.pageUrl,
          createdAt: detail.createdAt
        },
          applyIntercepted = false
      } catch {}
    }),
    targetWindow.addEventListener(SUCCESSFACTORS_SUBMISSION_DISARM_EVENT, disarmEvent => {
      disarmEvent.detail === armedAttempt?.attemptId && (armedAttempt = null)
    });
  let bindingStillMatches = attempt => {
      let currentBinding = readSuccessFactorsJobBinding(targetWindow.document, targetWindow.location.href);
      return currentBinding
        && currentBinding.origin === attempt.origin
        && currentBinding.company === attempt.company
        && currentBinding.jobReqId === attempt.jobReqId
    },
    patchApplyJob = () => {
      let controllerProxy = patchableWindow.rcmHybridJobApplicationControllerASProxy;
      if (!controllerProxy || "function" != typeof controllerProxy.applyJob) return false;
      let originalApplyJob = controllerProxy.applyJob;
      return controllerProxy.applyJob = function (...args) {
        let interceptedAttempt = null, startedAt = 0;
        try {
          if (armedAttempt
            && Date.now() - armedAttempt.createdAt <= 3e5
            && bindingStillMatches(armedAttempt)
            && parseSuccessFactorsApplyRequest(
              "rcmHybridJobApplicationControllerProxy",
              "applyJob",
              args[1],
              targetWindow.location.href,
              armedAttempt
            )
            && isPlainObject(args[4])
            && "function" == typeof args[4].callback) {
            if (applyIntercepted) armedAttempt = null;
            else {
              applyIntercepted = true,
                interceptedAttempt = armedAttempt,
                startedAt = Date.now();
              let originalCallback = args[4].callback,
                callbackAttempt = interceptedAttempt;
              args[4] = {
                ...args[4],
                callback: function (...callbackArgs) {
                  try {
                    if (armedAttempt === callbackAttempt
                      && bindingStillMatches(callbackAttempt)
                      && parseSuccessFactorsApplyResponse(callbackArgs[0], callbackAttempt)) {
                      let result = {
                        origin: callbackAttempt.origin,
                        company: callbackAttempt.company,
                        jobReqId: callbackAttempt.jobReqId,
                        attemptId: callbackAttempt.attemptId,
                        pageUrl: callbackAttempt.pageUrl,
                        startedAt: startedAt,
                        completedAt: Date.now(),
                        action: "applyJob",
                        success: true
                      };
                      validateSuccessFactorsSubmissionResult(result, callbackAttempt, Date.now())
                        && (armedAttempt = null,
                          targetWindow.dispatchEvent(new targetWindow.CustomEvent(
                            SUCCESSFACTORS_SUBMISSION_RESULT_EVENT,
                            { detail: JSON.stringify(result) }
                          )))
                    }
                  } catch {}
                  return originalCallback.apply(this, callbackArgs)
                }
              }
            }
          }
        } catch {}
        return originalApplyJob.apply(this, args)
      },
        true
    };
  if (!patchApplyJob()) {
    let retryTimer = targetWindow.setInterval(
      () => {
        patchApplyJob() && targetWindow.clearInterval(retryTimer)
      },
      250
    );
    targetWindow.setTimeout(() => targetWindow.clearInterval(retryTimer), 6e4)
  }
}
function validateSuccessFactorsDomReceipt(receipt, binding) {
  return isPlainObject(receipt)
    && "application-sent" === receipt.kind
    && receipt.origin === binding.origin
    && receipt.company === binding.company
    && receipt.jobReqId === binding.jobReqId
}
function readSuccessFactorsDomReceipt(root, pageUrl, binding) {
  if (!isSuccessFactorsBindingUrl(pageUrl, binding)) return null;
  let pageTitle = root.querySelector("#jobAppPageTitle");
  if (!pageTitle) return null;
  let titleText = pageTitle.querySelector("h1#candidateProfileTitle")?.textContent?.trim() || "";
  if (titleText.match(/\(([1-9]\d*)\)$/)?.[1] !== binding.jobReqId
    || pageTitle?.querySelector("#success_message")?.textContent?.trim() !== "Your application has been sent. Thank you!"
    || !pageTitle.querySelector("button#fbja_jobsApplied")
    || !pageTitle.querySelector("button#fbja_jobSearch"))
    return null;
  for (let[selector, expectedValue]of [
    ["input#company,input#career_company", binding.company],
    ["input#jobReqId,input#career_job_req_id", binding.jobReqId]
  ])
    if (Array.from(root.querySelectorAll(selector)).some(input => input.value && input.value !== expectedValue)) return null;
  return { ...binding, kind: "application-sent" }
}

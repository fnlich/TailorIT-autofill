import { isIcimsApplicationSubmit, isIcimsEmbeddedReceiptUrl } from "../core/icims-submission-attribution";
import { isIcimsPacketTicketForFrame, isIcimsPacketLeaf, ICIMS_SUBMIT_REQUEST_TTL_MS } from "../core/icims-submit-request";
import { getIcimsJobRoute, getIcimsNavigationAction, findIcimsStandaloneFormFrame, getIcimsWizardNavigationState, findIcimsFinalSubmitButton } from "./icims/final-submission";
import { getWalmartAssessmentGroupId, getWalmartApplicationGroupId, isAtsSubmissionConfirmationUrl, rememberRecruiteeSubmissionUrl, rememberClearcompanySubmissionUrl, matchesTaleoCwsV2Submission, resolveRecruiteeSubmissionUrl, resolveClearcompanySubmissionUrl } from "../core/ats-submission";
import { BRASSRING_SUBMISSION_RESULT_EVENT, BRASSRING_SUBMISSION_DISARM_EVENT, validateBrassringSubmissionResult, BRASSRING_SUBMISSION_ARM_EVENT } from "../core/brassring-submission-network";
import { CLEARCOMPANY_SUBMISSION_RESULT_EVENT, CLEARCOMPANY_SUBMISSION_DISARM_EVENT, validateClearcompanySubmissionResult, CLEARCOMPANY_SUBMISSION_ARM_EVENT } from "../core/clearcompany-submission-network";
import { isMphasisApplicationUrl, MPHASIS_SUBMISSION_RESULT_EVENT, MPHASIS_SUBMISSION_DISARM_EVENT, sanitizeMphasisCandidateUrl, MPHASIS_RECEIPT_RULE, getMphasisTenantToken, validateMphasisSubmissionResult, matchesMphasisReceiptRoute, MPHASIS_SUBMISSION_ARM_EVENT } from "../core/mphasis-ripplehire-submission";
import { WORKDAY_SUBMISSION_RESULT_EVENT, WORKDAY_SUBMISSION_DISARM_EVENT, validateWorkdaySubmissionResult, WORKDAY_SUBMISSION_ARM_EVENT } from "../core/myworkday-submission-network";
import { ORACLECLOUD_SUBMISSION_RESULT_EVENT, ORACLECLOUD_SUBMISSION_DISARM_EVENT, validateOraclecloudSubmissionResult, ORACLECLOUD_SUBMISSION_ARM_EVENT } from "../core/oraclecloud-submission-attribution";
import { SUCCESSFACTORS_SUBMISSION_RESULT_EVENT, SUCCESSFACTORS_SUBMISSION_DISARM_EVENT, readSuccessFactorsDomReceipt, readSuccessFactorsJobBinding, validateSuccessFactorsSubmissionResult, SUCCESSFACTORS_SUBMISSION_ARM_EVENT } from "../core/successfactors-submission-network";
import { recordSubmissionDiagnostic } from "./ats-submission-diagnostics";
import { isSubmissionElementVisible, ATS_SUBMISSION_RULES, submissionText, findCompletionMatches } from "./ats-submission-rules";
import { rememberBreezySubmissionUrl, resolveBreezySubmissionUrl } from "./breezy/submission-attribution";
import { rememberWorkableSubmissionUrl, resolveWorkableSubmissionUrl } from "./workable/submission-attribution";
import { PENDING_SUBMISSION_KEY, DEFAULT_SUBMISSION_TIMEOUT_MS } from "../constants/sites/shared";
export { PENDING_SUBMISSION_KEY };
function isIsolvedApplySubmission(pending) {
  return pending.site === "isolved" && /^\/apply\/\d+-\d+\.php$/.test(new URL(pending.applicationUrl).pathname);
}
function classifyMessageError(error) {
  const message = typeof error === "string" ? error : error && typeof error === "object" && "message" in error ? String(error.message) : "";
  return /extension context invalidated/i.test(message) ? "context_invalidated" : "message_failed";
}
function getSubmissionState(doc) {
  const stateHost = doc;
  return stateHost.__tailoritSubmission ||= {};
}
export function clickRipplingSubmitFromHelper(event, button) {
  return clickAtsSubmitFromHelper("rippling", event, button);
}
export function clickAtsSubmitFromHelper(site, event, button) {
  if (event.type !== "click" || !event.isTrusted || event.button !== 0 || !button.isConnected || !isSubmissionElementVisible(button)) return false;
  const rule = ATS_SUBMISSION_RULES[site];
  if ((site === "adp-workforcenow" || site === "walmart") && !button.matches(rule.button) || site === "walmart" && !rule.matchesButton?.(button, submissionText(button))) return false;
  const state = getSubmissionState(button.ownerDocument);
  state.helperProxy = {
    site,
    button
  };
  try {
    button.click();
    return true;
  } finally {
    state.helperProxy = undefined;
  }
}
function accessPendingSubmission(doc, pending?) {
  try {
    const storage = doc.defaultView.sessionStorage;
    if (pending === undefined) return JSON.parse(storage.getItem(PENDING_SUBMISSION_KEY) || "null");
    if (pending) storage.setItem(PENDING_SUBMISSION_KEY, JSON.stringify(pending));else storage.removeItem(PENDING_SUBMISSION_KEY);
  } catch {}
}
function watchSubmission(doc, pending, sendMessage, beginPromise, isResumed, timeoutMs, form?, storedNetworkEvidence?, storedSuccessfactorsEvidence?) {
  let clearcompanyResult;
  let mphasisResult;
  const state = getSubmissionState(doc);
  state.attemptId = pending.attemptId;
  const formDocument = form?.ownerDocument || doc;
  const icimsJobId = pending.site === "icims" ? pending.jobId : undefined;
  const baselineMatches = isResumed ? [] : findCompletionMatches(doc, pending.site, pending.applicationUrl, {
    domBaseline: true,
    jobId: icimsJobId
  });
  let isSettled = false;
  let hasLoggedWorkdayReceipt = false;
  const walmartApplicationUrl = pending.site === "walmart" ? new URL(pending.applicationUrl) : null;
  const storedPending = walmartApplicationUrl && isResumed ? accessPendingSubmission(doc) : null;
  let walmartAssessmentGroupId = storedPending?.attemptId === pending.attemptId ? storedPending.walmartAssessmentGroupId : undefined;
  const shouldArmMphasis = !isResumed && pending.site === "ripplehire" && isMphasisApplicationUrl(pending.applicationUrl) && doc.defaultView?.top === doc.defaultView;
  const findVisibleErrors = () => (ATS_SUBMISSION_RULES[pending.site].errors || []).flatMap(selector => Array.from(doc.querySelectorAll(selector))).filter(element => isSubmissionElementVisible(element) && submissionText(element));
  const baselineErrorTexts = new Map(findVisibleErrors().map(errorElement => [errorElement, submissionText(errorElement)]));
  const cleanup = (keepPendingMarker = false) => {
    isSettled = true;
    observer.disconnect();
    clearInterval(pollInterval);
    clearTimeout(expiryTimeout);
    formDocument.removeEventListener("invalid", handleInvalid, true);
    doc.defaultView?.removeEventListener(WORKDAY_SUBMISSION_RESULT_EVENT, handleWorkdayResultEvent);
    if (shouldArmMphasis) {
      doc.defaultView?.removeEventListener(MPHASIS_SUBMISSION_RESULT_EVENT, handleMphasisResultEvent);
      doc.defaultView?.dispatchEvent(new CustomEvent(MPHASIS_SUBMISSION_DISARM_EVENT, {
        detail: pending.attemptId
      }));
    }
    if (pending.site === "successfactors") {
      doc.defaultView?.removeEventListener(SUCCESSFACTORS_SUBMISSION_RESULT_EVENT, handleSuccessfactorsResultEvent);
      doc.defaultView?.dispatchEvent(new CustomEvent(SUCCESSFACTORS_SUBMISSION_DISARM_EVENT, {
        detail: pending.attemptId
      }));
    }
    if (pending.site === "brassring") {
      doc.defaultView?.removeEventListener(BRASSRING_SUBMISSION_RESULT_EVENT, handleBrassringResultEvent);
      doc.defaultView?.dispatchEvent(new CustomEvent(BRASSRING_SUBMISSION_DISARM_EVENT, {
        detail: pending.attemptId
      }));
    }
    if (pending.site === "oraclecloud") {
      doc.defaultView?.removeEventListener(ORACLECLOUD_SUBMISSION_RESULT_EVENT, handleOraclecloudResultEvent);
      doc.defaultView?.dispatchEvent(new CustomEvent(ORACLECLOUD_SUBMISSION_DISARM_EVENT, {
        detail: pending.attemptId
      }));
    }
    if (pending.site === "hrmdirect") {
      doc.defaultView?.removeEventListener(CLEARCOMPANY_SUBMISSION_RESULT_EVENT, handleClearcompanyResultEvent);
      doc.defaultView?.dispatchEvent(new CustomEvent(CLEARCOMPANY_SUBMISSION_DISARM_EVENT, {
        detail: pending.attemptId
      }));
    }
    if (pending.site === "myworkday") doc.defaultView?.dispatchEvent(new CustomEvent(WORKDAY_SUBMISSION_DISARM_EVENT, {
      detail: pending.attemptId
    }));
    if (!(state.attemptId !== pending.attemptId)) {
      state.attemptId = undefined;
      state.cancel = undefined;
      if (!(keepPendingMarker || accessPendingSubmission(doc)?.attemptId !== pending.attemptId)) accessPendingSubmission(doc, null);
    }
  };
  const cancelAttempt = (reason = "superseded") => {
    if (!isSettled) {
      recordSubmissionDiagnostic(doc, "cancel", pending.site, reason);
      cleanup();
      console.debug("[ats-applied] attempt cancelled", {
        site: pending.site,
        reason
      });
      beginPromise.then(beginResponse => beginResponse.success && sendMessage({
        action: "cancel",
        attemptId: pending.attemptId
      })).catch(() => {});
    }
  };
  const handleInvalid = event => {
    if (form && event.target?.form === form) cancelAttempt("native_invalid");
  };
  const checkCompletion = () => {
    if (isSettled) return;
    if (Date.now() - pending.createdAt >= timeoutMs) return cancelAttempt("expired");
    const currentUrl = new URL(doc.defaultView.location.href);
    const jobIdParams = currentUrl.searchParams.getAll("ti_id");
    if (walmartApplicationUrl) {
      if (currentUrl.href === walmartApplicationUrl.href && !walmartAssessmentGroupId) return;
      const assessmentGroupId = getWalmartAssessmentGroupId(walmartApplicationUrl, currentUrl, pending.jobId);
      if (assessmentGroupId) return walmartAssessmentGroupId && walmartAssessmentGroupId !== assessmentGroupId ? cancelAttempt("confirmation_url_or_id_mismatch") : void (walmartAssessmentGroupId || (walmartAssessmentGroupId = assessmentGroupId, accessPendingSubmission(doc, {
        ...pending,
        walmartAssessmentGroupId
      })));
      if (walmartAssessmentGroupId && (getWalmartApplicationGroupId(currentUrl) !== walmartAssessmentGroupId || jobIdParams.length !== 1)) return cancelAttempt("confirmation_url_or_id_mismatch");
    }
    if (!isAtsSubmissionConfirmationUrl(pending.site, pending.applicationUrl, currentUrl.href) || jobIdParams.length > 1 || jobIdParams.length === 1 && jobIdParams[0] !== pending.jobId) return cancelAttempt("confirmation_url_or_id_mismatch");
    if (findVisibleErrors().some(errorElement => pending.site === "icims" && isResumed || baselineErrorTexts.get(errorElement) !== submissionText(errorElement))) return cancelAttempt("ats_error");
    if (pending.site === "hrmdirect") {
      if (clearcompanyResult && Array.from(doc.querySelectorAll(".apply-message.js-apply-message .message-text")).some(messageElement => isSubmissionElementVisible(messageElement) && submissionText(messageElement))) confirmSubmission("hrmdirect-workflow-completed", undefined, clearcompanyResult);
      return;
    }
    const newMatch = findCompletionMatches(doc, pending.site, pending.applicationUrl, {
      jobId: icimsJobId
    }).find(match => !baselineMatches.some(baselineMatch => baselineMatch.ruleId === match.ruleId && baselineMatch.signature === match.signature));
    if (!newMatch) {
      if (pending.site === "myworkday" && !hasLoggedWorkdayReceipt) {
        const receiptModal = doc.querySelector('[data-automation-id="candidateHomeTaskModal"]');
        if (receiptModal) {
          hasLoggedWorkdayReceipt = true;
          console.debug("[ats-applied] Workday receipt not matched", {
            visible: isSubmissionElementVisible(receiptModal),
            hasSubmittedTitle: /^(Application Submitted|Congratulations!?)/.test(submissionText(receiptModal)),
            hasSuccessMessage: /Your application has (been submitted successfully|successfully been submitted)\./.test(submissionText(receiptModal))
          });
        }
      }
      return;
    }
    if (pending.site === "successfactors") {
      if (!pending.successfactors) return;
      const domReceipt = readSuccessFactorsDomReceipt(doc, doc.defaultView.location.href, pending.successfactors);
      if (!domReceipt) return;
      confirmSubmission(newMatch.ruleId, undefined, undefined, undefined, undefined, undefined, domReceipt);
      return;
    }
    confirmSubmission(newMatch.ruleId);
  };
  function confirmSubmission(ruleId, networkEvidence?, clearcompanyEvidence?, oraclecloudEvidence?, brassringEvidence?, successfactorsEvidence?, successfactorsReceipt?) {
    if (isSettled) return;
    const currentHref = doc.defaultView.location.href;
    const pageUrl = pending.site === "ripplehire" && sanitizeMphasisCandidateUrl(currentHref) || currentHref;
    if (networkEvidence) accessPendingSubmission(doc, {
      ...pending,
      networkEvidence
    });
    recordSubmissionDiagnostic(doc, "confirmed", pending.site, ruleId);
    if (successfactorsEvidence) accessPendingSubmission(doc, {
      ...pending,
      successfactorsEvidence
    });
    cleanup(!!(networkEvidence || successfactorsEvidence));
    console.info("[ats-applied] submission confirmed", {
      site: pending.site,
      ruleId
    });
    beginPromise.then(async beginResponse => {
      if (!beginResponse.success) {
        if (accessPendingSubmission(doc)?.attemptId === pending.attemptId) accessPendingSubmission(doc, null);
        return;
      }
      const confirmResponse = await sendMessage({
        action: "confirm",
        attemptId: pending.attemptId,
        pageUrl,
        evidence: {
          ruleId,
          ...(networkEvidence ? {
            network: networkEvidence
          } : {}),
          ...(clearcompanyEvidence ? {
            clearcompany: clearcompanyEvidence
          } : {}),
          ...(oraclecloudEvidence ? {
            oraclecloud: oraclecloudEvidence
          } : {}),
          ...(brassringEvidence ? {
            brassring: brassringEvidence
          } : {}),
          ...(ruleId === MPHASIS_RECEIPT_RULE ? {
            mphasis: mphasisResult
          } : {}),
          ...(successfactorsEvidence ? {
            successfactors: successfactorsEvidence
          } : {}),
          ...(successfactorsReceipt ? {
            successfactorsReceipt
          } : {})
        }
      });
      if (accessPendingSubmission(doc)?.attemptId === pending.attemptId) accessPendingSubmission(doc, null);
      recordSubmissionDiagnostic(doc, "confirm_result", pending.site, confirmResponse.success ? "success" : confirmResponse.reason || "request_failed");
    }).catch(() => console.warn("[ats-applied] confirmation message failed", {
      site: pending.site
    }));
  }
  function handleMphasisResultEvent(event) {
    if (!isSettled) try {
      const result = JSON.parse(event.detail);
      const currentHref = doc.defaultView.location.href;
      const candidateUrl = sanitizeMphasisCandidateUrl(currentHref);
      if (candidateUrl && getMphasisTenantToken(currentHref) && validateMphasisSubmissionResult(result, pending, Date.now()) && matchesMphasisReceiptRoute(pending.applicationUrl, candidateUrl, result.referralId)) {
        mphasisResult = result;
        confirmSubmission(MPHASIS_RECEIPT_RULE);
      }
    } catch {}
  }
  function handleWorkdayResult(result) {
    if (isSettled || pending.site !== "myworkday") return;
    if (!validateWorkdaySubmissionResult(result, {
      attemptId: pending.attemptId,
      pageUrl: pending.applicationUrl,
      createdAt: pending.createdAt
    }, Date.now())) {
      recordSubmissionDiagnostic(doc, "network_evidence_rejected", pending.site, "attempt_request_or_time_mismatch");
      return;
    }
    const currentUrl = new URL(doc.defaultView.location.href);
    const jobIdParams = currentUrl.searchParams.getAll("ti_id");
    if (!isAtsSubmissionConfirmationUrl(pending.site, pending.applicationUrl, currentUrl.href) || jobIdParams.length > 1 || jobIdParams.length === 1 && jobIdParams[0] !== pending.jobId) {
      cancelAttempt("confirmation_url_or_id_mismatch");
      return;
    }
    confirmSubmission("myworkday-finalize-success", result);
  }
  function handleWorkdayResultEvent(event) {
    try {
      handleWorkdayResult(JSON.parse(event.detail));
    } catch {
      recordSubmissionDiagnostic(doc, "network_evidence_rejected", pending.site, "invalid_event");
    }
  }
  function handleSuccessfactorsResultEvent(event) {
    try {
      handleSuccessfactorsResult(JSON.parse(event.detail), false);
    } catch {}
  }
  function handleSuccessfactorsResult(result, isFromStoredEvidence) {
    if (!isSettled && pending.site === "successfactors" && pending.successfactors) try {
      const currentHref = doc.defaultView.location.href;
      const jobBinding = readSuccessFactorsJobBinding(doc, currentHref);
      if ((isFromStoredEvidence && !doc.querySelector("input#company,input#career_company,input#jobReqId,input#career_job_req_id") || jobBinding && jobBinding.company === pending.successfactors.company && jobBinding.jobReqId === pending.successfactors.jobReqId) && currentHref === pending.applicationUrl && validateSuccessFactorsSubmissionResult(result, {
        ...pending.successfactors,
        attemptId: pending.attemptId,
        pageUrl: pending.applicationUrl,
        createdAt: pending.createdAt
      }, Date.now())) confirmSubmission("successfactors-initial-apply-received", undefined, undefined, undefined, undefined, result);
    } catch {}
  }
  function handleBrassringResultEvent(event) {
    if (!isSettled && pending.site === "brassring") try {
      const result = JSON.parse(event.detail);
      const currentUrl = new URL(doc.defaultView.location.href);
      const jobIdParams = currentUrl.searchParams.getAll("ti_id");
      if (validateBrassringSubmissionResult(result, {
        attemptId: pending.attemptId,
        pageUrl: pending.applicationUrl,
        createdAt: pending.createdAt
      }, Date.now()) && isAtsSubmissionConfirmationUrl(pending.site, pending.applicationUrl, currentUrl.href) && jobIdParams.length <= 1 && (!jobIdParams.length || jobIdParams[0] === pending.jobId)) confirmSubmission("brassring-final-review-received", undefined, undefined, undefined, result);
    } catch {}
  }
  function handleOraclecloudResultEvent(event) {
    if (!isSettled && pending.site === "oraclecloud") try {
      const result = JSON.parse(event.detail);
      const currentUrl = new URL(doc.defaultView.location.href);
      const jobIdParams = currentUrl.searchParams.getAll("ti_id");
      if (validateOraclecloudSubmissionResult(result, {
        attemptId: pending.attemptId,
        pageUrl: pending.applicationUrl,
        createdAt: pending.createdAt
      }, Date.now()) && isAtsSubmissionConfirmationUrl(pending.site, pending.applicationUrl, currentUrl.href) && jobIdParams.length <= 1 && (!jobIdParams.length || jobIdParams[0] === pending.jobId)) confirmSubmission("oraclecloud-confirmed-application", undefined, undefined, result);
    } catch {}
  }
  function handleClearcompanyResultEvent(event) {
    try {
      const result = JSON.parse(event.detail);
      if (validateClearcompanySubmissionResult(result, {
        attemptId: pending.attemptId,
        pageUrl: pending.applicationUrl,
        createdAt: pending.createdAt
      }, Date.now())) {
        clearcompanyResult = result;
        checkCompletion();
      }
    } catch {}
  }
  const observer = new MutationObserver(checkCompletion);
  observer.observe(doc.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    characterData: true
  });
  const pollInterval = setInterval(checkCompletion, 200);
  const expiryTimeout = setTimeout(() => cancelAttempt("expired"), Math.max(0, timeoutMs - (Date.now() - pending.createdAt)));
  formDocument.addEventListener("invalid", handleInvalid, true);
  state.cancel = () => cancelAttempt();
  if (shouldArmMphasis) {
    doc.defaultView?.addEventListener(MPHASIS_SUBMISSION_RESULT_EVENT, handleMphasisResultEvent);
    doc.defaultView?.dispatchEvent(new CustomEvent(MPHASIS_SUBMISSION_ARM_EVENT, {
      detail: JSON.stringify({
        attemptId: pending.attemptId,
        applicationUrl: pending.applicationUrl,
        createdAt: pending.createdAt
      })
    }));
  }
  if (pending.site === "successfactors" && pending.successfactors && !isResumed) {
    doc.defaultView?.addEventListener(SUCCESSFACTORS_SUBMISSION_RESULT_EVENT, handleSuccessfactorsResultEvent);
    doc.defaultView?.dispatchEvent(new CustomEvent(SUCCESSFACTORS_SUBMISSION_ARM_EVENT, {
      detail: JSON.stringify({
        ...pending.successfactors,
        attemptId: pending.attemptId,
        pageUrl: pending.applicationUrl,
        createdAt: pending.createdAt
      })
    }));
  }
  if (!(pending.site !== "brassring" || isResumed)) {
    doc.defaultView?.addEventListener(BRASSRING_SUBMISSION_RESULT_EVENT, handleBrassringResultEvent);
    doc.defaultView?.dispatchEvent(new CustomEvent(BRASSRING_SUBMISSION_ARM_EVENT, {
      detail: JSON.stringify({
        attemptId: pending.attemptId,
        pageUrl: pending.applicationUrl,
        createdAt: pending.createdAt
      })
    }));
  }
  if (!(pending.site !== "oraclecloud" || isResumed)) {
    doc.defaultView?.addEventListener(ORACLECLOUD_SUBMISSION_RESULT_EVENT, handleOraclecloudResultEvent);
    doc.defaultView?.dispatchEvent(new CustomEvent(ORACLECLOUD_SUBMISSION_ARM_EVENT, {
      detail: JSON.stringify({
        attemptId: pending.attemptId,
        pageUrl: pending.applicationUrl,
        createdAt: pending.createdAt
      })
    }));
  }
  if (!(pending.site !== "hrmdirect" || isResumed)) {
    doc.defaultView?.addEventListener(CLEARCOMPANY_SUBMISSION_RESULT_EVENT, handleClearcompanyResultEvent);
    doc.defaultView?.dispatchEvent(new CustomEvent(CLEARCOMPANY_SUBMISSION_ARM_EVENT, {
      detail: JSON.stringify({
        attemptId: pending.attemptId,
        pageUrl: pending.applicationUrl,
        createdAt: pending.createdAt
      })
    }));
  }
  if (pending.site === "myworkday") {
    doc.defaultView?.addEventListener(WORKDAY_SUBMISSION_RESULT_EVENT, handleWorkdayResultEvent);
    if (isResumed) {
      if (storedNetworkEvidence) handleWorkdayResult(storedNetworkEvidence);
    } else doc.defaultView?.dispatchEvent(new CustomEvent(WORKDAY_SUBMISSION_ARM_EVENT, {
      detail: JSON.stringify({
        attemptId: pending.attemptId,
        pageUrl: pending.applicationUrl,
        createdAt: pending.createdAt
      })
    }));
  }
  if (isResumed && storedSuccessfactorsEvidence) handleSuccessfactorsResult(storedSuccessfactorsEvidence, true);
  if (isResumed && !isSettled) checkCompletion();
  const handleBeginFailure = failureReason => {
    if (!isSettled) {
      if (isIsolvedApplySubmission(pending)) {
        recordSubmissionDiagnostic(doc, "begin_unacknowledged", pending.site, failureReason);
        cleanup(true);
        return;
      }
      cancelAttempt("begin_message_failed");
    }
  };
  beginPromise.then(beginResponse => {
    if (!beginResponse || typeof beginResponse.success !== "boolean") {
      handleBeginFailure("malformed_response");
      return;
    }
    recordSubmissionDiagnostic(doc, "begin_result", pending.site, beginResponse.success ? "success" : beginResponse.reason || "rejected");
    if (!beginResponse.success) cancelAttempt(beginResponse.reason || "begin_rejected");
  }).catch(error => handleBeginFailure(classifyMessageError(error)));
}
export async function prepareIcimsProxySubmission(doc, sendMessage, packetTicket) {
  let beginPromise;
  const pageUrl = doc.defaultView?.location.href || "";
  const jobRoute = getIcimsJobRoute(pageUrl);
  if (!jobRoute) return false;
  const jobIdParams = jobRoute.url.searchParams.getAll("ti_id");
  if (jobIdParams.length > 1 || jobIdParams.length === 1 && !/^[A-Za-z0-9_-]{1,128}$/.test(jobIdParams[0])) return false;
  const navigationAction = getIcimsNavigationAction(doc);
  if (navigationAction?.type === "submit" && !navigationAction.final && navigationAction.element) return true;
  const standaloneFormFrame = findIcimsStandaloneFormFrame(doc);
  if (standaloneFormFrame) return isIcimsPacketTicketForFrame(pageUrl, standaloneFormFrame.src, packetTicket);
  if (!jobRoute || !["eeo", "questions", "form"].includes(jobRoute.step) || getIcimsWizardNavigationState(doc) !== "final") return false;
  const finalSubmitButton = findIcimsFinalSubmitButton(doc);
  if (!finalSubmitButton && (!packetTicket || packetTicket.parentUrl !== pageUrl || !isIcimsPacketLeaf(pageUrl, packetTicket.leafUrl) || !packetTicket.token || !Number.isFinite(packetTicket.requestedAt) || packetTicket.requestedAt > Date.now() || Date.now() - packetTicket.requestedAt > ICIMS_SUBMIT_REQUEST_TTL_MS)) return false;
  const state = getSubmissionState(doc);
  if (state.attemptId) return false;
  let jobId = jobIdParams[0];
  if (!jobId && doc.defaultView?.parent !== doc.defaultView) {
    try {
      const resolveResponse = await sendMessage({
        action: "resolve-embedded",
        site: "icims",
        pageUrl
      });
      if (resolveResponse.success && resolveResponse.jobId) jobId = resolveResponse.jobId;
    } catch {}
    if (doc.defaultView?.location.href !== pageUrl || state.attemptId || getIcimsWizardNavigationState(doc) !== "final") return false;
  }
  if (!jobId) return true;
  const pending = {
    attemptId: crypto.randomUUID(),
    site: "icims",
    jobId,
    applicationUrl: pageUrl,
    origin: jobRoute.url.origin,
    createdAt: Date.now(),
    status: "pending"
  };
  accessPendingSubmission(doc, pending);
  try {
    beginPromise = sendMessage({
      action: "begin",
      site: "icims",
      pageUrl,
      jobId: pending.jobId,
      attemptId: pending.attemptId
    });
    watchSubmission(doc, pending, sendMessage, beginPromise, false, DEFAULT_SUBMISSION_TIMEOUT_MS, finalSubmitButton?.form || finalSubmitButton?.closest("form") || undefined);
    const beginResponse = await beginPromise;
    if (!beginResponse.success || state.attemptId !== pending.attemptId || doc.defaultView?.location.href !== pageUrl || getIcimsWizardNavigationState(doc) !== "final") {
      state.cancel?.();
      return false;
    }
    return true;
  } catch {
    state.cancel?.();
    if (accessPendingSubmission(doc)?.attemptId === pending.attemptId) accessPendingSubmission(doc, null);
    return false;
  }
}
export function cancelIcimsProxySubmission(doc) {
  getSubmissionState(doc).cancel?.();
}
export function bindAtsJobAppliedClick(doc, site, sendMessage, options: Record<string, any> = {}) {
  if (!ATS_SUBMISSION_RULES[site]?.success.length) return () => {};
  const state = getSubmissionState(doc);
  if (site === "breezy") rememberBreezySubmissionUrl(doc, doc.defaultView.location.href);
  if (site === "workable") rememberWorkableSubmissionUrl(doc, doc.defaultView.location.href);
  if (site === "recruitee") rememberRecruiteeSubmissionUrl(doc, doc.defaultView.location.href);
  if (site === "hrmdirect") rememberClearcompanySubmissionUrl(doc, doc.defaultView.location.href);
  state.binding?.();
  const handleSubmitClick = event => {
    let beginPromise;
    const isSubmitEvent = event.type === "submit";
    if (isSubmitEvent && (site !== "successfactors" || state.attemptId)) return;
    const rule = ATS_SUBMISSION_RULES[site];
    const pathElements = event.composedPath().filter(node => node.nodeType === 1 && node.ownerDocument === doc);
    if (isSubmitEvent) {
      const submitter = event.submitter;
      if (!submitter || submitter.form !== event.target || !submitter.matches(rule.button)) return;
      pathElements.unshift(submitter);
    }
    const button = pathElements.map(element => element.closest(rule.button)).find(candidate => candidate?.ownerDocument === doc);
    if (!button) return;
    const isHelperProxyClick = !isSubmitEvent && !event.isTrusted && state.helperProxy?.site === site && state.helperProxy.button === button && pathElements[0] === button;
    if (isHelperProxyClick) state.helperProxy = undefined;
    const allowsUntrustedClick = site === "myworkday" || site === "smartrecruiters" || isHelperProxyClick;
    if (!event.isTrusted && !allowsUntrustedClick || !isSubmitEvent && event.button !== 0) {
      recordSubmissionDiagnostic(doc, "click_skipped", site, event.isTrusted ? "non_primary_button" : "untrusted_click");
      return;
    }
    recordSubmissionDiagnostic(doc, "button_clicked", site);
    const buttonIndex = pathElements.indexOf(button);
    const buttonPathElements = [...pathElements.slice(0, buttonIndex < 0 ? 1 : buttonIndex + 1), button];
    const pageLocation = doc.defaultView.location;
    const visibilityRoot = site === "metacareers" && pageLocation.origin === "https://www.metacareers.com" && /^\/profile\/create_application\/\d+\/?$/.test(pageLocation.pathname) && button.matches('div[role="button"][tabindex="0"][aria-busy="false"]') ? button.closest("div#scrollview") : null;
    const buttonText = rule.buttonText || rule.matchesButton ? submissionText(button) : "";
    if (buttonPathElements.some(element => element.matches(":disabled") || element.hasAttribute("disabled") || element.disabled === true || element.closest('[aria-disabled="true"]')) || !isSubmissionElementVisible(button, visibilityRoot) || rule.buttonText && !rule.buttonText.test(buttonText) || rule.matchesButton && !rule.matchesButton(button, buttonText)) {
      recordSubmissionDiagnostic(doc, "click_skipped", site, "disabled_hidden_or_label_mismatch");
      return;
    }
    const pageUrl = pageLocation.href;
    if (site === "icims" && !isIcimsApplicationSubmit(doc, button)) {
      recordSubmissionDiagnostic(doc, "click_skipped", site, "invalid_final_packet");
      return;
    }
    if (site === "taleo") {
      const form = button.closest("form");
      const formAction = form?.action;
      const steps = Array.from(form?.querySelectorAll(".oracletaleocwsv2-step") || []);
      const lastStep = steps[steps.length - 1];
      if (!formAction || !matchesTaleoCwsV2Submission(new URL(pageUrl), formAction, "voluntaryInfo") || !lastStep?.classList.contains("oracletaleocwsv2-active") || !lastStep.querySelector("input#candESignature") || !form.querySelector("input#candESignature")?.value.trim() || !form.querySelector("input#candEsignatureDate")?.value.trim()) {
        recordSubmissionDiagnostic(doc, "click_skipped", site, "invalid_final_form");
        return;
      }
    }
    const restoredUrl = site === "breezy" ? resolveBreezySubmissionUrl(doc, pageUrl) : site === "workable" ? resolveWorkableSubmissionUrl(doc, pageUrl) : site === "recruitee" ? resolveRecruiteeSubmissionUrl(doc, pageUrl) : site === "hrmdirect" ? resolveClearcompanySubmissionUrl(doc, pageUrl) : null;
    const mphasisCandidateUrl = site === "ripplehire" && sanitizeMphasisCandidateUrl(pageUrl);
    const applicationUrl = restoredUrl || mphasisCandidateUrl || pageUrl;
    if (restoredUrl) recordSubmissionDiagnostic(doc, "attribution_restored", site, site === "hrmdirect" ? "same_document_clearcompany_application" : site === "workable" || site === "recruitee" ? "same_document_application_tab" : "same_document_before_angular_cleanup");
    const jobIdParams = new URL(applicationUrl).searchParams.getAll("ti_id");
    const jobId = jobIdParams.length === 1 && jobIdParams[0]?.trim() && jobIdParams[0] === jobIdParams[0].trim() ? jobIdParams[0] : jobIdParams.length === 0 && (site === "comeet" || site === "greenhouse" || site === "gohire" || site === "paycor" || site === "jobscore") ? options.resolveEmbeddedJobId?.(applicationUrl) : null;
    if (!jobId) {
      recordSubmissionDiagnostic(doc, "click_skipped", site, "missing_or_invalid_attribution");
      if (site === "comeet") console.debug("[ats-applied] submission skipped", {
        site,
        reason: "missing_or_invalid_frame_attribution"
      });
      return;
    }
    state.cancel?.();
    const successfactorsBinding = site === "successfactors" ? readSuccessFactorsJobBinding(doc, applicationUrl) : undefined;
    if (site === "successfactors" && (!successfactorsBinding || readSuccessFactorsDomReceipt(doc, applicationUrl, successfactorsBinding))) {
      recordSubmissionDiagnostic(doc, "click_skipped", site, "invalid_binding_or_existing_receipt");
      return;
    }
    const pending = {
      ...(successfactorsBinding ? {
        successfactors: successfactorsBinding
      } : {}),
      attemptId: crypto.randomUUID(),
      site,
      jobId,
      applicationUrl,
      origin: new URL(applicationUrl).origin,
      createdAt: Date.now(),
      status: "pending"
    };
    accessPendingSubmission(doc, pending);
    recordSubmissionDiagnostic(doc, "begin_sent", site);
    try {
      beginPromise = sendMessage({
        action: "begin",
        ...(successfactorsBinding ? {
          successfactors: successfactorsBinding
        } : {}),
        site,
        pageUrl: applicationUrl,
        jobId,
        attemptId: pending.attemptId,
        ...(["myworkday", "hrmdirect", "successfactors", "brassring"].includes(site) || mphasisCandidateUrl && isMphasisApplicationUrl(mphasisCandidateUrl) ? {
          startedAt: pending.createdAt
        } : {})
      });
    } catch (error) {
      if (isIsolvedApplySubmission(pending)) recordSubmissionDiagnostic(doc, "begin_unacknowledged", site, classifyMessageError(error));else accessPendingSubmission(doc, null);
      return;
    }
    watchSubmission(doc, pending, sendMessage, beginPromise, false, options.timeoutMs ?? DEFAULT_SUBMISSION_TIMEOUT_MS, buttonPathElements.map(element => element.form).find(Boolean) || button.closest("form"));
  };
  const unbind = () => {
    doc.removeEventListener("click", handleSubmitClick, true);
    if (site === "successfactors") doc.removeEventListener("submit", handleSubmitClick, true);
    if (state.binding === unbind) state.binding = undefined;
  };
  doc.addEventListener("click", handleSubmitClick, true);
  if (site === "successfactors") doc.addEventListener("submit", handleSubmitClick, true);
  state.binding = unbind;
  recordSubmissionDiagnostic(doc, "listener_bound", site);
  return unbind;
}
export async function resumeAtsSubmission(doc, sendMessage) {
  const isEmbeddedIcimsReceiptUrl = url => doc.defaultView?.parent !== doc.defaultView && isIcimsEmbeddedReceiptUrl(url);
  const requestResume = () => {
    const pageUrl = doc.defaultView.location.href;
    return sendMessage(isEmbeddedIcimsReceiptUrl(pageUrl) ? {
      action: "resume",
      pageUrl
    } : {
      action: "resume"
    });
  };
  const storedPending = accessPendingSubmission(doc);
  recordSubmissionDiagnostic(doc, "resume_started", undefined, storedPending ? "marker_present" : "no_marker");
  if (!storedPending) {
    let resumeResponse;
    const currentUrl = new URL(doc.defaultView.location.href);
    const reqParams = currentUrl.searchParams.getAll("req");
    const isMetaCareersReceipt = currentUrl.origin === "https://www.metacareers.com" && currentUrl.pathname.replace(/\/$/, "") === "/resume/response" && currentUrl.searchParams.getAll("success").length === 1 && currentUrl.searchParams.get("success") === "1" && reqParams.length === 1 && /^\d+$/.test(reqParams[0]);
    const origJobAppParams = currentUrl.searchParams.getAll("orig_job_app");
    const isIsolvedThanksPage = currentUrl.protocol === "https:" && /(^|\.)isolvedhire\.com$/.test(currentUrl.hostname) && !currentUrl.port && !currentUrl.username && !currentUrl.password && currentUrl.pathname === "/apply/thanks.php" && origJobAppParams.length === 1 && /^[1-9]\d*-[1-9]\d*$/.test(origJobAppParams[0]);
    const isIcimsEmbeddedReceipt = isEmbeddedIcimsReceiptUrl(currentUrl.href);
    const site = isIcimsEmbeddedReceipt ? "icims" : isIsolvedThanksPage ? "isolved" : isMetaCareersReceipt ? "metacareers" : null;
    if (!site) return;
    try {
      resumeResponse = await requestResume();
    } catch {
      return;
    }
    const pending = resumeResponse.pending;
    if (!resumeResponse.success || !pending || pending.site !== site || isIcimsEmbeddedReceipt && !pending.parentApplicationUrl || pending.status !== "pending" || !pending.attemptId || !Number.isFinite(pending.createdAt) || Date.now() < pending.createdAt || Date.now() - pending.createdAt > DEFAULT_SUBMISSION_TIMEOUT_MS || pending.origin !== currentUrl.origin || getSubmissionState(doc).attemptId) return;
    const applicationUrl = new URL(pending.applicationUrl);
    if (applicationUrl.origin !== currentUrl.origin || (isMetaCareersReceipt ? applicationUrl.pathname.replace(/\/$/, "") !== `/profile/create_application/${reqParams[0]}` : !isAtsSubmissionConfirmationUrl(site, applicationUrl.href, currentUrl.href))) return;
    watchSubmission(doc, pending, sendMessage, Promise.resolve(resumeResponse), true, DEFAULT_SUBMISSION_TIMEOUT_MS);
    return;
  }
  if (!(!storedPending?.attemptId || !Number.isFinite(storedPending.createdAt) || Date.now() - storedPending.createdAt > DEFAULT_SUBMISSION_TIMEOUT_MS)) for (const delayMs of [0, 100, 500, 1500]) {
    let resumeResponse;
    if (delayMs) await new Promise(resolve => setTimeout(resolve, delayMs));
    if (getSubmissionState(doc).attemptId || accessPendingSubmission(doc)?.attemptId !== storedPending.attemptId) return;
    try {
      resumeResponse = await requestResume();
    } catch {
      return;
    }
    recordSubmissionDiagnostic(doc, "resume_result", resumeResponse.pending?.site, resumeResponse.success ? "success" : resumeResponse.reason || "rejected");
    const pending = resumeResponse.pending;
    if (pending) {
      if (pending.status !== "pending" || pending.attemptId !== storedPending.attemptId || !ATS_SUBMISSION_RULES[pending.site]?.success.length || pending.origin !== doc.defaultView.location.origin) return;
      watchSubmission(doc, pending, sendMessage, Promise.resolve(resumeResponse), true, DEFAULT_SUBMISSION_TIMEOUT_MS, undefined, storedPending.networkEvidence, storedPending.successfactorsEvidence);
      return;
    }
  }
}

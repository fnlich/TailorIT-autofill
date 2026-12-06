var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "PENDING_SUBMISSION_KEY", () => PENDING_SUBMISSION_KEY),
  parcelHelpers.export(
    exports,
    "clickRipplingSubmitFromHelper",
    () => clickRipplingSubmitFromHelper
  ),
  parcelHelpers.export(exports, "clickAtsSubmitFromHelper", () => clickAtsSubmitFromHelper),
  parcelHelpers.export(
    exports,
    "prepareIcimsProxySubmission",
    () => prepareIcimsProxySubmission
  ),
  parcelHelpers.export(exports, "cancelIcimsProxySubmission", () => cancelIcimsProxySubmission),
  parcelHelpers.export(exports, "bindAtsJobAppliedClick", () => bindAtsJobAppliedClick),
  parcelHelpers.export(exports, "resumeAtsSubmission", () => resumeAtsSubmission);
var _icimsSubmissionAttribution = require("../../core/icims-submission-attribution"),
  _icimsSubmitRequest = require("../../core/icims-submit-request"),
  _finalSubmission = require("./icims/final-submission"),
  _atsSubmission = require("../../core/ats-submission"),
  _brassringSubmissionNetwork = require("../../core/brassring-submission-network"),
  _clearcompanySubmissionNetwork = require("../../core/clearcompany-submission-network"),
  _mphasisRipplehireSubmission = require("../../core/mphasis-ripplehire-submission"),
  _myworkdaySubmissionNetwork = require("../../core/myworkday-submission-network"),
  _oraclecloudSubmissionAttribution = require("../../core/oraclecloud-submission-attribution"),
  _successfactorsSubmissionNetwork = require("../../core/successfactors-submission-network"),
  _atsSubmissionDiagnostics = require("./ats-submission-diagnostics"),
  _atsSubmissionRules = require("./ats-submission-rules"),
  _submissionAttribution = require("./breezy/submission-attribution"),
  _submissionAttribution2 = require("./workable/submission-attribution");
let PENDING_SUBMISSION_KEY = "TAILORIT_ATS_PENDING_SUBMISSION_V1",
  DEFAULT_SUBMISSION_TIMEOUT_MS = 3e5;
function isIsolvedApplySubmission(pending) {
  return "isolved" === pending.site && /^\/apply\/\d+-\d+\.php$/.test(new URL(pending.applicationUrl).pathname)
}
function classifyMessageError(error) {
  let message = "string" == typeof error ? error : error && "object" == typeof error && "message" in error ? String(error.message) : "";
  return /extension context invalidated/i.test(message) ? "context_invalidated" : "message_failed"
}
function getSubmissionState(doc) {
  let stateHost = doc;
  return stateHost.__tailoritSubmission ||= {}
}
function clickRipplingSubmitFromHelper(event, button) {
  return clickAtsSubmitFromHelper("rippling", event, button)
}
function clickAtsSubmitFromHelper(site, event, button) {
  if ("click" !== event.type
    || !event.isTrusted
    || 0 !== event.button
    || !button.isConnected
    || !(0, _atsSubmissionRules.isSubmissionElementVisible)(button))
    return false;
  let rule = _atsSubmissionRules.ATS_SUBMISSION_RULES[site];
  if (("adp-workforcenow" === site || "walmart" === site) && !button.matches(rule.button)
    || "walmart" === site && !rule.matchesButton?.(button, _atsSubmissionRules.submissionText(button)))
    return false;
  let state = getSubmissionState(button.ownerDocument);
  state.helperProxy = { site: site, button: button };
  try {
    return button.click(), true
  } finally {
    state.helperProxy = undefined
  }
}
function accessPendingSubmission(doc, pending) {
  try {
    let storage = doc.defaultView.sessionStorage;
    if (undefined === pending) return JSON.parse(storage.getItem(PENDING_SUBMISSION_KEY) || "null");
    pending
      ? storage.setItem(PENDING_SUBMISSION_KEY, JSON.stringify(pending))
      : storage.removeItem(PENDING_SUBMISSION_KEY)
  } catch {}
}
function watchSubmission(doc, pending, sendMessage, beginPromise, isResumed, timeoutMs, form, storedNetworkEvidence, storedSuccessfactorsEvidence) {
  let clearcompanyResult, mphasisResult;
  let state = getSubmissionState(doc);
  state.attemptId = pending.attemptId;
  let formDocument = form?.ownerDocument || doc,
    icimsJobId = "icims" === pending.site ? pending.jobId : undefined,
    baselineMatches = isResumed
      ? []
      : (0, _atsSubmissionRules.findCompletionMatches)(
        doc,
        pending.site,
        pending.applicationUrl,
        { domBaseline: true, jobId: icimsJobId }
      ),
    isSettled = false,
    hasLoggedWorkdayReceipt = false,
    walmartApplicationUrl = "walmart" === pending.site ? new URL(pending.applicationUrl) : null,
    storedPending = walmartApplicationUrl && isResumed ? accessPendingSubmission(doc) : null,
    walmartAssessmentGroupId = storedPending?.attemptId === pending.attemptId ? storedPending.walmartAssessmentGroupId : undefined,
    shouldArmMphasis = !isResumed
      && "ripplehire" === pending.site
      && (0, _mphasisRipplehireSubmission.isMphasisApplicationUrl)(pending.applicationUrl)
      && doc.defaultView?.top === doc.defaultView,
    findVisibleErrors = () => ((0, _atsSubmissionRules.ATS_SUBMISSION_RULES)[pending.site].errors || []).flatMap(selector => Array.from(doc.querySelectorAll(selector)))
      .filter(element => (0, _atsSubmissionRules.isSubmissionElementVisible)(element) && (0, _atsSubmissionRules.submissionText)(element)),
    baselineErrorTexts = new Map(findVisibleErrors()
      .map(errorElement => [errorElement, (0, _atsSubmissionRules.submissionText)(errorElement)])),
    cleanup = (keepPendingMarker = false) => {
      isSettled = true,
        observer.disconnect(),
        clearInterval(pollInterval),
        clearTimeout(expiryTimeout),
        formDocument.removeEventListener("invalid", handleInvalid, true),
        doc.defaultView?.removeEventListener(
          _myworkdaySubmissionNetwork.WORKDAY_SUBMISSION_RESULT_EVENT,
          handleWorkdayResultEvent
        ),
        shouldArmMphasis
          && (doc.defaultView?.removeEventListener(
            _mphasisRipplehireSubmission.MPHASIS_SUBMISSION_RESULT_EVENT,
            handleMphasisResultEvent
          ),
            doc.defaultView?.dispatchEvent(new CustomEvent(
              _mphasisRipplehireSubmission.MPHASIS_SUBMISSION_DISARM_EVENT,
              { detail: pending.attemptId }
            ))),
        "successfactors" === pending.site
          && (doc.defaultView?.removeEventListener(
            _successfactorsSubmissionNetwork.SUCCESSFACTORS_SUBMISSION_RESULT_EVENT,
            handleSuccessfactorsResultEvent
          ),
            doc.defaultView?.dispatchEvent(new CustomEvent(
              _successfactorsSubmissionNetwork.SUCCESSFACTORS_SUBMISSION_DISARM_EVENT,
              { detail: pending.attemptId }
            ))),
        "brassring" === pending.site
          && (doc.defaultView?.removeEventListener(
            _brassringSubmissionNetwork.BRASSRING_SUBMISSION_RESULT_EVENT,
            handleBrassringResultEvent
          ),
            doc.defaultView?.dispatchEvent(new CustomEvent(
              _brassringSubmissionNetwork.BRASSRING_SUBMISSION_DISARM_EVENT,
              { detail: pending.attemptId }
            ))),
        "oraclecloud" === pending.site
          && (doc.defaultView?.removeEventListener(
            _oraclecloudSubmissionAttribution.ORACLECLOUD_SUBMISSION_RESULT_EVENT,
            handleOraclecloudResultEvent
          ),
            doc.defaultView?.dispatchEvent(new CustomEvent(
              _oraclecloudSubmissionAttribution.ORACLECLOUD_SUBMISSION_DISARM_EVENT,
              { detail: pending.attemptId }
            ))),
        "hrmdirect" === pending.site
          && (doc.defaultView?.removeEventListener(
            _clearcompanySubmissionNetwork.CLEARCOMPANY_SUBMISSION_RESULT_EVENT,
            handleClearcompanyResultEvent
          ),
            doc.defaultView?.dispatchEvent(new CustomEvent(
              _clearcompanySubmissionNetwork.CLEARCOMPANY_SUBMISSION_DISARM_EVENT,
              { detail: pending.attemptId }
            ))),
        "myworkday" === pending.site
          && doc.defaultView?.dispatchEvent(new CustomEvent(
            _myworkdaySubmissionNetwork.WORKDAY_SUBMISSION_DISARM_EVENT,
            { detail: pending.attemptId }
          )),
        state.attemptId !== pending.attemptId
          || (state.attemptId = undefined,
            state.cancel = undefined,
            keepPendingMarker
              || accessPendingSubmission(doc)?.attemptId !== pending.attemptId
              || accessPendingSubmission(doc, null))
    },
    cancelAttempt = (reason = "superseded") => {
      isSettled
        || ((0, _atsSubmissionDiagnostics.recordSubmissionDiagnostic)(doc, "cancel", pending.site, reason),
          cleanup(),
          console.debug("[ats-applied] attempt cancelled", { site: pending.site, reason: reason }),
          beginPromise.then(beginResponse => beginResponse.success && sendMessage({ action: "cancel", attemptId: pending.attemptId }))
            .catch(() => {}))
    },
    handleInvalid = event => {
      form && event.target?.form === form && cancelAttempt("native_invalid")
    },
    checkCompletion = () => {
      if (isSettled) return;
      if (Date.now() - pending.createdAt >= timeoutMs) return cancelAttempt("expired");
      let currentUrl = new URL(doc.defaultView.location.href),
        jobIdParams = currentUrl.searchParams.getAll("ti_id");
      if (walmartApplicationUrl) {
        if (currentUrl.href === walmartApplicationUrl.href && !walmartAssessmentGroupId) return;
        let assessmentGroupId = (0, _atsSubmission.getWalmartAssessmentGroupId)(
          walmartApplicationUrl,
          currentUrl,
          pending.jobId
        );
        if (assessmentGroupId)
          return walmartAssessmentGroupId && walmartAssessmentGroupId !== assessmentGroupId
            ? cancelAttempt("confirmation_url_or_id_mismatch")
            : void (walmartAssessmentGroupId
              || (walmartAssessmentGroupId = assessmentGroupId,
                accessPendingSubmission(
                  doc,
                  { ...pending, walmartAssessmentGroupId: walmartAssessmentGroupId }
                )));
        if (walmartAssessmentGroupId
          && ((0, _atsSubmission.getWalmartApplicationGroupId)(currentUrl) !== walmartAssessmentGroupId || 1 !== jobIdParams.length))
          return cancelAttempt("confirmation_url_or_id_mismatch")
      }
      if (!(0, _atsSubmission.isAtsSubmissionConfirmationUrl)(
          pending.site,
          pending.applicationUrl,
          currentUrl.href
        )
        || jobIdParams.length > 1
        || 1 === jobIdParams.length && jobIdParams[0] !== pending.jobId)
        return cancelAttempt("confirmation_url_or_id_mismatch");
      if (findVisibleErrors()
        .some(errorElement => "icims" === pending.site && isResumed
          || baselineErrorTexts.get(errorElement) !== (0, _atsSubmissionRules.submissionText)(errorElement)))
        return cancelAttempt("ats_error");
      if ("hrmdirect" === pending.site) {
        clearcompanyResult
          && Array.from(doc.querySelectorAll(".apply-message.js-apply-message .message-text"))
            .some(messageElement => (0, _atsSubmissionRules.isSubmissionElementVisible)(messageElement)
              && (0, _atsSubmissionRules.submissionText)(messageElement))
          && confirmSubmission("hrmdirect-workflow-completed", undefined, clearcompanyResult);
        return
      }
      let newMatch = (0, _atsSubmissionRules.findCompletionMatches)(
          doc,
          pending.site,
          pending.applicationUrl,
          { jobId: icimsJobId }
        )
        .find(match => !baselineMatches.some(baselineMatch => baselineMatch.ruleId === match.ruleId && baselineMatch.signature === match.signature));
      if (!newMatch) {
        if ("myworkday" === pending.site && !hasLoggedWorkdayReceipt) {
          let receiptModal = doc.querySelector('[data-automation-id="candidateHomeTaskModal"]');
          receiptModal
            && (hasLoggedWorkdayReceipt = true,
              console.debug("[ats-applied] Workday receipt not matched", {
                visible: (0, _atsSubmissionRules.isSubmissionElementVisible)(receiptModal),
                hasSubmittedTitle: /^(Application Submitted|Congratulations!?)/.test((0, _atsSubmissionRules.submissionText)(receiptModal)),
                hasSuccessMessage: /Your application has (been submitted successfully|successfully been submitted)\./.test((0, _atsSubmissionRules.submissionText)(receiptModal))
              }))
        }
        return
      }
      if ("successfactors" === pending.site) {
        if (!pending.successfactors) return;
        let domReceipt = (0,
          _successfactorsSubmissionNetwork.readSuccessFactorsDomReceipt)(
          doc,
          doc.defaultView.location.href,
          pending.successfactors
        );
        if (!domReceipt) return;
        confirmSubmission(
          newMatch.ruleId,
          undefined,
          undefined,
          undefined,
          undefined,
          undefined,
          domReceipt
        );
        return
      }
      confirmSubmission(newMatch.ruleId)
    };
  function confirmSubmission(ruleId, networkEvidence, clearcompanyEvidence, oraclecloudEvidence, brassringEvidence, successfactorsEvidence, successfactorsReceipt) {
    if (isSettled) return;
    let currentHref = doc.defaultView.location.href,
      pageUrl = "ripplehire" === pending.site && (0, _mphasisRipplehireSubmission.sanitizeMphasisCandidateUrl)(currentHref)
        || currentHref;
    networkEvidence && accessPendingSubmission(doc, { ...pending, networkEvidence: networkEvidence }),
      (0, _atsSubmissionDiagnostics.recordSubmissionDiagnostic)(
        doc,
        "confirmed",
        pending.site,
        ruleId
      ),
      successfactorsEvidence
        && accessPendingSubmission(doc, { ...pending, successfactorsEvidence: successfactorsEvidence }),
      cleanup(!!(networkEvidence || successfactorsEvidence)),
      console.info("[ats-applied] submission confirmed", { site: pending.site, ruleId: ruleId }),
      beginPromise.then(async beginResponse => {
          if (!beginResponse.success) {
            accessPendingSubmission(doc)?.attemptId === pending.attemptId && accessPendingSubmission(doc, null);
            return
          }
          let confirmResponse = await sendMessage({
            action: "confirm",
            attemptId: pending.attemptId,
            pageUrl: pageUrl,
            evidence: {
              ruleId: ruleId,
              ...networkEvidence ? { network: networkEvidence } : {},
              ...clearcompanyEvidence ? { clearcompany: clearcompanyEvidence } : {},
              ...oraclecloudEvidence ? { oraclecloud: oraclecloudEvidence } : {},
              ...brassringEvidence ? { brassring: brassringEvidence } : {},
              ...ruleId === _mphasisRipplehireSubmission.MPHASIS_RECEIPT_RULE ? { mphasis: mphasisResult } : {},
              ...successfactorsEvidence ? { successfactors: successfactorsEvidence } : {},
              ...successfactorsReceipt ? { successfactorsReceipt: successfactorsReceipt } : {}
            }
          });
          accessPendingSubmission(doc)?.attemptId === pending.attemptId && accessPendingSubmission(doc, null),
            (0, _atsSubmissionDiagnostics.recordSubmissionDiagnostic)(
              doc,
              "confirm_result",
              pending.site,
              confirmResponse.success ? "success" : confirmResponse.reason || "request_failed"
            )
        })
        .catch(() => console.warn("[ats-applied] confirmation message failed", { site: pending.site }))
  }
  function handleMphasisResultEvent(event) {
    if (!isSettled)
      try {
        let result = JSON.parse(event.detail),
          currentHref = doc.defaultView.location.href,
          candidateUrl = (0, _mphasisRipplehireSubmission.sanitizeMphasisCandidateUrl)(currentHref);
        candidateUrl
          && (0, _mphasisRipplehireSubmission.getMphasisTenantToken)(currentHref)
          && (0,
            _mphasisRipplehireSubmission.validateMphasisSubmissionResult)(
            result,
            pending,
            Date.now()
          )
          && (0, _mphasisRipplehireSubmission.matchesMphasisReceiptRoute)(
            pending.applicationUrl,
            candidateUrl,
            result.referralId
          )
          && (mphasisResult = result,
            confirmSubmission(_mphasisRipplehireSubmission.MPHASIS_RECEIPT_RULE))
      } catch {}
  }
  function handleWorkdayResult(result) {
    if (isSettled || "myworkday" !== pending.site) return;
    if (!(0,
      _myworkdaySubmissionNetwork.validateWorkdaySubmissionResult)(
      result,
      {
        attemptId: pending.attemptId,
        pageUrl: pending.applicationUrl,
        createdAt: pending.createdAt
      },
      Date.now()
    )) {
      (0, _atsSubmissionDiagnostics.recordSubmissionDiagnostic)(
        doc,
        "network_evidence_rejected",
        pending.site,
        "attempt_request_or_time_mismatch"
      );
      return
    }
    let currentUrl = new URL(doc.defaultView.location.href),
      jobIdParams = currentUrl.searchParams.getAll("ti_id");
    if (!(0, _atsSubmission.isAtsSubmissionConfirmationUrl)(
        pending.site,
        pending.applicationUrl,
        currentUrl.href
      )
      || jobIdParams.length > 1
      || 1 === jobIdParams.length && jobIdParams[0] !== pending.jobId) {
      cancelAttempt("confirmation_url_or_id_mismatch");
      return
    }
    confirmSubmission("myworkday-finalize-success", result)
  }
  function handleWorkdayResultEvent(event) {
    try {
      handleWorkdayResult(JSON.parse(event.detail))
    } catch {
      (0, _atsSubmissionDiagnostics.recordSubmissionDiagnostic)(
        doc,
        "network_evidence_rejected",
        pending.site,
        "invalid_event"
      )
    }
  }
  function handleSuccessfactorsResultEvent(event) {
    try {
      handleSuccessfactorsResult(JSON.parse(event.detail), false)
    } catch {}
  }
  function handleSuccessfactorsResult(result, isFromStoredEvidence) {
    if (!isSettled && "successfactors" === pending.site && pending.successfactors)
      try {
        let currentHref = doc.defaultView.location.href,
          jobBinding = (0,
            _successfactorsSubmissionNetwork.readSuccessFactorsJobBinding)(doc, currentHref);
        (isFromStoredEvidence
              && !doc.querySelector("input#company,input#career_company,input#jobReqId,input#career_job_req_id")
            || jobBinding
              && jobBinding.company === pending.successfactors.company
              && jobBinding.jobReqId === pending.successfactors.jobReqId)
          && currentHref === pending.applicationUrl
          && (0,
            _successfactorsSubmissionNetwork.validateSuccessFactorsSubmissionResult)(
            result,
            {
              ...pending.successfactors,
              attemptId: pending.attemptId,
              pageUrl: pending.applicationUrl,
              createdAt: pending.createdAt
            },
            Date.now()
          )
          && confirmSubmission(
            "successfactors-initial-apply-received",
            undefined,
            undefined,
            undefined,
            undefined,
            result
          )
      } catch {}
  }
  function handleBrassringResultEvent(event) {
    if (!isSettled && "brassring" === pending.site)
      try {
        let result = JSON.parse(event.detail),
          currentUrl = new URL(doc.defaultView.location.href),
          jobIdParams = currentUrl.searchParams.getAll("ti_id");
        (0,
            _brassringSubmissionNetwork.validateBrassringSubmissionResult)(
            result,
            {
              attemptId: pending.attemptId,
              pageUrl: pending.applicationUrl,
              createdAt: pending.createdAt
            },
            Date.now()
          )
          && (0, _atsSubmission.isAtsSubmissionConfirmationUrl)(
            pending.site,
            pending.applicationUrl,
            currentUrl.href
          )
          && jobIdParams.length <= 1
          && (!jobIdParams.length || jobIdParams[0] === pending.jobId)
          && confirmSubmission(
            "brassring-final-review-received",
            undefined,
            undefined,
            undefined,
            result
          )
      } catch {}
  }
  function handleOraclecloudResultEvent(event) {
    if (!isSettled && "oraclecloud" === pending.site)
      try {
        let result = JSON.parse(event.detail),
          currentUrl = new URL(doc.defaultView.location.href),
          jobIdParams = currentUrl.searchParams.getAll("ti_id");
        (0,
            _oraclecloudSubmissionAttribution.validateOraclecloudSubmissionResult)(
            result,
            {
              attemptId: pending.attemptId,
              pageUrl: pending.applicationUrl,
              createdAt: pending.createdAt
            },
            Date.now()
          )
          && (0, _atsSubmission.isAtsSubmissionConfirmationUrl)(
            pending.site,
            pending.applicationUrl,
            currentUrl.href
          )
          && jobIdParams.length <= 1
          && (!jobIdParams.length || jobIdParams[0] === pending.jobId)
          && confirmSubmission("oraclecloud-confirmed-application", undefined, undefined, result)
      } catch {}
  }
  function handleClearcompanyResultEvent(event) {
    try {
      let result = JSON.parse(event.detail);
      (0,
          _clearcompanySubmissionNetwork.validateClearcompanySubmissionResult)(
          result,
          {
            attemptId: pending.attemptId,
            pageUrl: pending.applicationUrl,
            createdAt: pending.createdAt
          },
          Date.now()
        )
        && (clearcompanyResult = result, checkCompletion())
    } catch {}
  }
  let observer = new MutationObserver(checkCompletion);
  observer.observe(
    doc.documentElement,
    { childList: true, subtree: true, attributes: true, characterData: true }
  );
  let pollInterval = setInterval(checkCompletion, 200),
    expiryTimeout = setTimeout(
      () => cancelAttempt("expired"),
      Math.max(0, timeoutMs - (Date.now() - pending.createdAt))
    );
  formDocument.addEventListener("invalid", handleInvalid, true),
    state.cancel = () => cancelAttempt(),
    shouldArmMphasis
      && (doc.defaultView?.addEventListener(
        _mphasisRipplehireSubmission.MPHASIS_SUBMISSION_RESULT_EVENT,
        handleMphasisResultEvent
      ),
        doc.defaultView?.dispatchEvent(new CustomEvent(_mphasisRipplehireSubmission.MPHASIS_SUBMISSION_ARM_EVENT, {
          detail: JSON.stringify({
            attemptId: pending.attemptId,
            applicationUrl: pending.applicationUrl,
            createdAt: pending.createdAt
          })
        }))),
    "successfactors" === pending.site
      && pending.successfactors
      && !isResumed
      && (doc.defaultView?.addEventListener(
        _successfactorsSubmissionNetwork.SUCCESSFACTORS_SUBMISSION_RESULT_EVENT,
        handleSuccessfactorsResultEvent
      ),
        doc.defaultView?.dispatchEvent(new CustomEvent(_successfactorsSubmissionNetwork.SUCCESSFACTORS_SUBMISSION_ARM_EVENT, {
          detail: JSON.stringify({
            ...pending.successfactors,
            attemptId: pending.attemptId,
            pageUrl: pending.applicationUrl,
            createdAt: pending.createdAt
          })
        }))),
    "brassring" !== pending.site
      || isResumed
      || (doc.defaultView?.addEventListener(
        _brassringSubmissionNetwork.BRASSRING_SUBMISSION_RESULT_EVENT,
        handleBrassringResultEvent
      ),
        doc.defaultView?.dispatchEvent(new CustomEvent(_brassringSubmissionNetwork.BRASSRING_SUBMISSION_ARM_EVENT, {
          detail: JSON.stringify({
            attemptId: pending.attemptId,
            pageUrl: pending.applicationUrl,
            createdAt: pending.createdAt
          })
        }))),
    "oraclecloud" !== pending.site
      || isResumed
      || (doc.defaultView?.addEventListener(
        _oraclecloudSubmissionAttribution.ORACLECLOUD_SUBMISSION_RESULT_EVENT,
        handleOraclecloudResultEvent
      ),
        doc.defaultView?.dispatchEvent(new CustomEvent(_oraclecloudSubmissionAttribution.ORACLECLOUD_SUBMISSION_ARM_EVENT, {
          detail: JSON.stringify({
            attemptId: pending.attemptId,
            pageUrl: pending.applicationUrl,
            createdAt: pending.createdAt
          })
        }))),
    "hrmdirect" !== pending.site
      || isResumed
      || (doc.defaultView?.addEventListener(
        _clearcompanySubmissionNetwork.CLEARCOMPANY_SUBMISSION_RESULT_EVENT,
        handleClearcompanyResultEvent
      ),
        doc.defaultView?.dispatchEvent(new CustomEvent(_clearcompanySubmissionNetwork.CLEARCOMPANY_SUBMISSION_ARM_EVENT, {
          detail: JSON.stringify({
            attemptId: pending.attemptId,
            pageUrl: pending.applicationUrl,
            createdAt: pending.createdAt
          })
        }))),
    "myworkday" === pending.site
      && (doc.defaultView?.addEventListener(
        _myworkdaySubmissionNetwork.WORKDAY_SUBMISSION_RESULT_EVENT,
        handleWorkdayResultEvent
      ),
        isResumed
          ? storedNetworkEvidence && handleWorkdayResult(storedNetworkEvidence)
          : doc.defaultView?.dispatchEvent(new CustomEvent(_myworkdaySubmissionNetwork.WORKDAY_SUBMISSION_ARM_EVENT, {
            detail: JSON.stringify({
              attemptId: pending.attemptId,
              pageUrl: pending.applicationUrl,
              createdAt: pending.createdAt
            })
          }))),
    isResumed && storedSuccessfactorsEvidence && handleSuccessfactorsResult(storedSuccessfactorsEvidence, true),
    isResumed && !isSettled && checkCompletion();
  let handleBeginFailure = failureReason => {
    if (!isSettled) {
      if (isIsolvedApplySubmission(pending)) {
        (0, _atsSubmissionDiagnostics.recordSubmissionDiagnostic)(
          doc,
          "begin_unacknowledged",
          pending.site,
          failureReason
        ),
          cleanup(true);
        return
      }
      cancelAttempt("begin_message_failed")
    }
  };
  beginPromise.then(beginResponse => {
      if (!beginResponse || "boolean" != typeof beginResponse.success) {
        handleBeginFailure("malformed_response");
        return
      }
      (0, _atsSubmissionDiagnostics.recordSubmissionDiagnostic)(
        doc,
        "begin_result",
        pending.site,
        beginResponse.success ? "success" : beginResponse.reason || "rejected"
      ),
        beginResponse.success || cancelAttempt(beginResponse.reason || "begin_rejected")
    })
    .catch(error => handleBeginFailure(classifyMessageError(error)))
}
async function prepareIcimsProxySubmission(doc, sendMessage, packetTicket) {
  let beginPromise;
  let pageUrl = doc.defaultView?.location.href || "",
    jobRoute = (0, _finalSubmission.getIcimsJobRoute)(pageUrl);
  if (!jobRoute) return false;
  let jobIdParams = jobRoute.url.searchParams.getAll("ti_id");
  if (jobIdParams.length > 1 || 1 === jobIdParams.length && !/^[A-Za-z0-9_-]{1,128}$/.test(jobIdParams[0])) return false;
  let navigationAction = (0, _finalSubmission.getIcimsNavigationAction)(doc);
  if (navigationAction?.type === "submit" && !navigationAction.final && navigationAction.element) return true;
  let standaloneFormFrame = (0, _finalSubmission.findIcimsStandaloneFormFrame)(doc);
  if (standaloneFormFrame) return (0, _icimsSubmitRequest.isIcimsPacketTicketForFrame)(
    pageUrl,
    standaloneFormFrame.src,
    packetTicket
  );
  if (!jobRoute
    || !["eeo", "questions", "form"].includes(jobRoute.step)
    || "final" !== (0, _finalSubmission.getIcimsWizardNavigationState)(doc))
    return false;
  let finalSubmitButton = (0, _finalSubmission.findIcimsFinalSubmitButton)(doc);
  if (!finalSubmitButton
    && (!packetTicket
      || packetTicket.parentUrl !== pageUrl
      || !(0, _icimsSubmitRequest.isIcimsPacketLeaf)(pageUrl, packetTicket.leafUrl)
      || !packetTicket.token
      || !Number.isFinite(packetTicket.requestedAt)
      || packetTicket.requestedAt > Date.now()
      || Date.now() - packetTicket.requestedAt > _icimsSubmitRequest.ICIMS_SUBMIT_REQUEST_TTL_MS))
    return false;
  let state = getSubmissionState(doc);
  if (state.attemptId) return false;
  let jobId = jobIdParams[0];
  if (!jobId && doc.defaultView?.parent !== doc.defaultView) {
    try {
      let resolveResponse = await sendMessage({ action: "resolve-embedded", site: "icims", pageUrl: pageUrl });
      resolveResponse.success && resolveResponse.jobId && (jobId = resolveResponse.jobId)
    } catch {}
    if (doc.defaultView?.location.href !== pageUrl
      || state.attemptId
      || "final" !== (0, _finalSubmission.getIcimsWizardNavigationState)(doc))
      return false
  }
  if (!jobId) return true;
  let pending = {
    attemptId: crypto.randomUUID(),
    site: "icims",
    jobId: jobId,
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
      pageUrl: pageUrl,
      jobId: pending.jobId,
      attemptId: pending.attemptId
    }),
      watchSubmission(
        doc,
        pending,
        sendMessage,
        beginPromise,
        false,
        DEFAULT_SUBMISSION_TIMEOUT_MS,
        finalSubmitButton?.form || finalSubmitButton?.closest("form") || undefined
      );
    let beginResponse = await beginPromise;
    if (!beginResponse.success
      || state.attemptId !== pending.attemptId
      || doc.defaultView?.location.href !== pageUrl
      || "final" !== (0, _finalSubmission.getIcimsWizardNavigationState)(doc))
      return state.cancel?.(), false;
    return true
  } catch {
    return state.cancel?.(),
      accessPendingSubmission(doc)?.attemptId === pending.attemptId && accessPendingSubmission(doc, null),
      false
  }
}
function cancelIcimsProxySubmission(doc) {
  getSubmissionState(doc).cancel?.()
}
function bindAtsJobAppliedClick(doc, site, sendMessage, options = {}) {
  if (!_atsSubmissionRules.ATS_SUBMISSION_RULES[site]?.success.length) return () => {};
  let state = getSubmissionState(doc);
  "breezy" === site && (0, _submissionAttribution.rememberBreezySubmissionUrl)(doc, doc.defaultView.location.href),
    "workable" === site
      && (0, _submissionAttribution2.rememberWorkableSubmissionUrl)(
        doc,
        doc.defaultView.location.href
      ),
    "recruitee" === site && (0, _atsSubmission.rememberRecruiteeSubmissionUrl)(doc, doc.defaultView.location.href),
    "hrmdirect" === site && (0, _atsSubmission.rememberClearcompanySubmissionUrl)(doc, doc.defaultView.location.href),
    state.binding?.();
  let handleSubmitClick = event => {
      let beginPromise;
      let isSubmitEvent = "submit" === event.type;
      if (isSubmitEvent && ("successfactors" !== site || state.attemptId)) return;
      let rule = _atsSubmissionRules.ATS_SUBMISSION_RULES[site],
        pathElements = event.composedPath().filter(node => 1 === node.nodeType && node.ownerDocument === doc);
      if (isSubmitEvent) {
        let submitter = event.submitter;
        if (!submitter || submitter.form !== event.target || !submitter.matches(rule.button)) return;
        pathElements.unshift(submitter)
      }
      let button = pathElements.map(element => element.closest(rule.button))
        .find(candidate => candidate?.ownerDocument === doc);
      if (!button) return;
      let isHelperProxyClick = !isSubmitEvent
        && !event.isTrusted
        && state.helperProxy?.site === site
        && state.helperProxy.button === button
        && pathElements[0] === button;
      isHelperProxyClick && (state.helperProxy = undefined);
      let allowsUntrustedClick = "myworkday" === site || "smartrecruiters" === site || isHelperProxyClick;
      if (!event.isTrusted && !allowsUntrustedClick || !isSubmitEvent && 0 !== event.button) {
        (0, _atsSubmissionDiagnostics.recordSubmissionDiagnostic)(
          doc,
          "click_skipped",
          site,
          event.isTrusted ? "non_primary_button" : "untrusted_click"
        );
        return
      }
      (0, _atsSubmissionDiagnostics.recordSubmissionDiagnostic)(doc, "button_clicked", site);
      let buttonIndex = pathElements.indexOf(button),
        buttonPathElements = [...pathElements.slice(0, buttonIndex < 0 ? 1 : buttonIndex + 1), button],
        pageLocation = doc.defaultView.location,
        visibilityRoot = "metacareers" === site
          && "https://www.metacareers.com" === pageLocation.origin
          && /^\/profile\/create_application\/\d+\/?$/.test(pageLocation.pathname)
          && button.matches('div[role="button"][tabindex="0"][aria-busy="false"]')
          ? button.closest("div#scrollview")
          : null,
        buttonText = rule.buttonText || rule.matchesButton ? (0, _atsSubmissionRules.submissionText)(button) : "";
      if (buttonPathElements.some(element => element.matches(":disabled")
          || element.hasAttribute("disabled")
          || true === element.disabled
          || element.closest('[aria-disabled="true"]'))
        || !(0, _atsSubmissionRules.isSubmissionElementVisible)(button, visibilityRoot)
        || rule.buttonText && !rule.buttonText.test(buttonText)
        || rule.matchesButton && !rule.matchesButton(button, buttonText)) {
        (0, _atsSubmissionDiagnostics.recordSubmissionDiagnostic)(
          doc,
          "click_skipped",
          site,
          "disabled_hidden_or_label_mismatch"
        );
        return
      }
      let pageUrl = pageLocation.href;
      if ("icims" === site && !(0, _icimsSubmissionAttribution.isIcimsApplicationSubmit)(doc, button)) {
        (0, _atsSubmissionDiagnostics.recordSubmissionDiagnostic)(
          doc,
          "click_skipped",
          site,
          "invalid_final_packet"
        );
        return
      }
      if ("taleo" === site) {
        let form = button.closest("form"),
          formAction = form?.action,
          steps = Array.from(form?.querySelectorAll(".oracletaleocwsv2-step") || []),
          lastStep = steps[steps.length - 1];
        if (!formAction
          || !(0, _atsSubmission.matchesTaleoCwsV2Submission)(
            new URL(pageUrl),
            formAction,
            "voluntaryInfo"
          )
          || !lastStep?.classList.contains("oracletaleocwsv2-active")
          || !lastStep.querySelector("input#candESignature")
          || !form.querySelector("input#candESignature")?.value.trim()
          || !form.querySelector("input#candEsignatureDate")?.value.trim()) {
          (0, _atsSubmissionDiagnostics.recordSubmissionDiagnostic)(
            doc,
            "click_skipped",
            site,
            "invalid_final_form"
          );
          return
        }
      }
      let restoredUrl = "breezy" === site
          ? (0, _submissionAttribution.resolveBreezySubmissionUrl)(doc, pageUrl)
          : "workable" === site
            ? (0, _submissionAttribution2.resolveWorkableSubmissionUrl)(doc, pageUrl)
            : "recruitee" === site
              ? (0, _atsSubmission.resolveRecruiteeSubmissionUrl)(doc, pageUrl)
              : "hrmdirect" === site ? (0, _atsSubmission.resolveClearcompanySubmissionUrl)(doc, pageUrl) : null,
        mphasisCandidateUrl = "ripplehire" === site && (0, _mphasisRipplehireSubmission.sanitizeMphasisCandidateUrl)(pageUrl),
        applicationUrl = restoredUrl || mphasisCandidateUrl || pageUrl;
      restoredUrl
        && (0, _atsSubmissionDiagnostics.recordSubmissionDiagnostic)(
          doc,
          "attribution_restored",
          site,
          "hrmdirect" === site
            ? "same_document_clearcompany_application"
            : "workable" === site || "recruitee" === site ? "same_document_application_tab" : "same_document_before_angular_cleanup"
        );
      let jobIdParams = new URL(applicationUrl).searchParams.getAll("ti_id"),
        jobId = 1 === jobIdParams.length && jobIdParams[0]?.trim() && jobIdParams[0] === jobIdParams[0].trim()
          ? jobIdParams[0]
          : 0 === jobIdParams.length
            && ("comeet" === site || "greenhouse" === site || "gohire" === site || "paycor" === site || "jobscore" === site)
            ? options.resolveEmbeddedJobId?.(applicationUrl)
            : null;
      if (!jobId) {
        (0, _atsSubmissionDiagnostics.recordSubmissionDiagnostic)(
          doc,
          "click_skipped",
          site,
          "missing_or_invalid_attribution"
        ),
          "comeet" === site
            && console.debug(
              "[ats-applied] submission skipped",
              { site: site, reason: "missing_or_invalid_frame_attribution" }
            );
        return
      }
      state.cancel?.();
      let successfactorsBinding = "successfactors" === site
        ? (0,
          _successfactorsSubmissionNetwork.readSuccessFactorsJobBinding)(doc, applicationUrl)
        : undefined;
      if ("successfactors" === site
        && (!successfactorsBinding
          || (0,
            _successfactorsSubmissionNetwork.readSuccessFactorsDomReceipt)(
            doc,
            applicationUrl,
            successfactorsBinding
          ))) {
        (0, _atsSubmissionDiagnostics.recordSubmissionDiagnostic)(
          doc,
          "click_skipped",
          site,
          "invalid_binding_or_existing_receipt"
        );
        return
      }
      let pending = {
        ...successfactorsBinding ? { successfactors: successfactorsBinding } : {},
        attemptId: crypto.randomUUID(),
        site: site,
        jobId: jobId,
        applicationUrl: applicationUrl,
        origin: new URL(applicationUrl).origin,
        createdAt: Date.now(),
        status: "pending"
      };
      accessPendingSubmission(doc, pending),
        (0, _atsSubmissionDiagnostics.recordSubmissionDiagnostic)(doc, "begin_sent", site);
      try {
        beginPromise = sendMessage({
          action: "begin",
          ...successfactorsBinding ? { successfactors: successfactorsBinding } : {},
          site: site,
          pageUrl: applicationUrl,
          jobId: jobId,
          attemptId: pending.attemptId,
          ...["myworkday", "hrmdirect", "successfactors", "brassring"].includes(site)
            || mphasisCandidateUrl && (0, _mphasisRipplehireSubmission.isMphasisApplicationUrl)(mphasisCandidateUrl)
            ? { startedAt: pending.createdAt }
            : {}
        })
      } catch (error) {
        isIsolvedApplySubmission(pending)
          ? (0, _atsSubmissionDiagnostics.recordSubmissionDiagnostic)(
            doc,
            "begin_unacknowledged",
            site,
            classifyMessageError(error)
          )
          : accessPendingSubmission(doc, null);
        return
      }
      watchSubmission(
        doc,
        pending,
        sendMessage,
        beginPromise,
        false,
        options.timeoutMs ?? DEFAULT_SUBMISSION_TIMEOUT_MS,
        buttonPathElements.map(element => element.form).find(Boolean) || button.closest("form")
      )
    },
    unbind = () => {
      doc.removeEventListener("click", handleSubmitClick, true),
        "successfactors" === site && doc.removeEventListener("submit", handleSubmitClick, true),
        state.binding === unbind && (state.binding = undefined)
    };
  return doc.addEventListener("click", handleSubmitClick, true),
    "successfactors" === site && doc.addEventListener("submit", handleSubmitClick, true),
    state.binding = unbind,
    (0, _atsSubmissionDiagnostics.recordSubmissionDiagnostic)(doc, "listener_bound", site),
    unbind
}
async function resumeAtsSubmission(doc, sendMessage) {
  let isEmbeddedIcimsReceiptUrl = url => doc.defaultView?.parent !== doc.defaultView && (0, _icimsSubmissionAttribution.isIcimsEmbeddedReceiptUrl)(url),
    requestResume = () => {
      let pageUrl = doc.defaultView.location.href;
      return sendMessage(isEmbeddedIcimsReceiptUrl(pageUrl) ? { action: "resume", pageUrl: pageUrl } : { action: "resume" })
    },
    storedPending = accessPendingSubmission(doc);
  if ((0, _atsSubmissionDiagnostics.recordSubmissionDiagnostic)(
    doc,
    "resume_started",
    undefined,
    storedPending ? "marker_present" : "no_marker"
  ),
    !storedPending) {
    let resumeResponse;
    let currentUrl = new URL(doc.defaultView.location.href),
      reqParams = currentUrl.searchParams.getAll("req"),
      isMetaCareersReceipt = "https://www.metacareers.com" === currentUrl.origin
        && "/resume/response" === currentUrl.pathname.replace(/\/$/, "")
        && 1 === currentUrl.searchParams.getAll("success").length
        && "1" === currentUrl.searchParams.get("success")
        && 1 === reqParams.length
        && /^\d+$/.test(reqParams[0]),
      origJobAppParams = currentUrl.searchParams.getAll("orig_job_app"),
      isIsolvedThanksPage = "https:" === currentUrl.protocol
        && /(^|\.)isolvedhire\.com$/.test(currentUrl.hostname)
        && !currentUrl.port
        && !currentUrl.username
        && !currentUrl.password
        && "/apply/thanks.php" === currentUrl.pathname
        && 1 === origJobAppParams.length
        && /^[1-9]\d*-[1-9]\d*$/.test(origJobAppParams[0]),
      isIcimsEmbeddedReceipt = isEmbeddedIcimsReceiptUrl(currentUrl.href),
      site = isIcimsEmbeddedReceipt ? "icims" : isIsolvedThanksPage ? "isolved" : isMetaCareersReceipt ? "metacareers" : null;
    if (!site) return;
    try {
      resumeResponse = await requestResume()
    } catch {
      return
    }
    let pending = resumeResponse.pending;
    if (!resumeResponse.success
      || !pending
      || pending.site !== site
      || isIcimsEmbeddedReceipt && !pending.parentApplicationUrl
      || "pending" !== pending.status
      || !pending.attemptId
      || !Number.isFinite(pending.createdAt)
      || Date.now() < pending.createdAt
      || Date.now() - pending.createdAt > DEFAULT_SUBMISSION_TIMEOUT_MS
      || pending.origin !== currentUrl.origin
      || getSubmissionState(doc).attemptId)
      return;
    let applicationUrl = new URL(pending.applicationUrl);
    if (applicationUrl.origin !== currentUrl.origin
      || (isMetaCareersReceipt
        ? applicationUrl.pathname.replace(/\/$/, "") !== `/profile/create_application/${reqParams[0]}`
        : !(0, _atsSubmission.isAtsSubmissionConfirmationUrl)(
          site,
          applicationUrl.href,
          currentUrl.href
        )))
      return;
    watchSubmission(
      doc,
      pending,
      sendMessage,
      Promise.resolve(resumeResponse),
      true,
      DEFAULT_SUBMISSION_TIMEOUT_MS
    );
    return
  }
  if (!(!storedPending?.attemptId
    || !Number.isFinite(storedPending.createdAt)
    || Date.now() - storedPending.createdAt > DEFAULT_SUBMISSION_TIMEOUT_MS))
    for (let delayMs of [0, 100, 500, 1500]) {
      let resumeResponse;
      if (delayMs && await new Promise(resolve => setTimeout(resolve, delayMs)),
        getSubmissionState(doc).attemptId || accessPendingSubmission(doc)?.attemptId !== storedPending.attemptId)
        return;
      try {
        resumeResponse = await requestResume()
      } catch {
        return
      }
      (0, _atsSubmissionDiagnostics.recordSubmissionDiagnostic)(
        doc,
        "resume_result",
        resumeResponse.pending?.site,
        resumeResponse.success ? "success" : resumeResponse.reason || "rejected"
      );
      let pending = resumeResponse.pending;
      if (pending) {
        if ("pending" !== pending.status
          || pending.attemptId !== storedPending.attemptId
          || !_atsSubmissionRules.ATS_SUBMISSION_RULES[pending.site]?.success.length
          || pending.origin !== doc.defaultView.location.origin)
          return;
        watchSubmission(
          doc,
          pending,
          sendMessage,
          Promise.resolve(resumeResponse),
          true,
          DEFAULT_SUBMISSION_TIMEOUT_MS,
          undefined,
          storedPending.networkEvidence,
          storedPending.successfactorsEvidence
        );
        return
      }
    }
}

import { bindIcimsValidationRelay } from "./validation-relay";
import { waitForIcimsChildAutofillResult } from "./child-autofill-result";
import { bindIcimsValidationProgress } from "./validation-progress";
import { bindIcimsSignatureProgress } from "./signature-progress";
import { isIcimsNonForwardControl, hasIcimsForwardControlIntent } from "./navigation-controls";
import { registerIcimsFieldFocusRules } from "./field-focus";
import { bindIcimsDependentProgress } from "./dependent-progress";
import { getIcimsSsnGroups, fillIcimsSsn, ICIMS_SSN_LABEL, watchIcimsSsnProgress } from "./ssn";
import { scopeIcimsEducationRecords } from "./education-scope";
import { flattenIcimsManualProgressRules, icimsManualProgressOptions } from "./manual-progress";
import { reconcileIcimsNativeFieldProgress } from "./committed-progress";
import { isIcimsAssessmentPage, getIcimsAssessmentContinueButton } from "./assessment-navigation";
import { partitionIcimsTextRefillRules } from "./refill";
import { withIcimsOptionalAnswerPolicy } from "./optional-inapplicable";
import { fillIcimsSourceAwareNativeSelect, reconcileIcimsSourceProgress, applyIcimsWebsiteSourceFallback, partitionIcimsSourceRefillRules } from "./source";
import { isIcimsEmailEntryRule, fillIcimsEmailEntry, fillIcimsProfileContactEmail } from "./email-entry";
import { fillDefaultInputField } from "../../fill/crawler/utils/input";
import { PRE_AUTOFILL_ACCOUNT_CREDENTIALS_CHANGED_EVENT } from "../../fill/pre-autofill-flow/account-flow";
import { getIcimsAuthPageMode, icimsApplicationIdentity } from "../../core/icims-auth";
import { readIcimsBrandedJob } from "../../core/icims-branded";
import { getIcimsAuthNavigationTarget, fillIcimsAuthCredentials, getIcimsAuthProgress } from "./auth";
import { snapshotAutofillReportingFields } from "../../utils/autofill-field-reporting";
import { isIcimsGpaLabel, normalizeIcimsGpaValue } from "./gpa";
import { getIcimsSectionProgress, syncIcimsSectionProgress, reconcileIcimsSectionOwnedProgress } from "./section-progress";
import { sendToBackground } from "../../platform/messaging";
import { sendHttpStatusMessage } from "../../fill/methods/track";
import { findValueInRecord, createSectionResultReporter, getSiteTokenResult, getRegularOperations } from "../../fill/methods/answer";
import { updateCurrentField, withSkip, checkpoint, CancelledError, SkippedError } from "../../fill/methods/cancellation";
import { waitForCondition } from "../../fill/methods/observer";
import { setSectionResultFocusRules } from "../../core/dom";
import { FIELD_TYPE, MESSAGE_EVENTS } from "../../constants/core-enums";
import { checkSupportIframeSrc } from "../../core/utils";
import { isIcimsChildFrame, waitForIcimsChildReady } from "./child-frame";
import { getFirstOrderedNode } from "../../core/xpath";
import { IFRAME_EVENTS } from "../../constants/enums";
import { useAutofillInfoStore } from "../../store/autofill-info";
import { useUrlStore } from "../../store/url";
import { delay } from "../../utils/delay";
import { handleSubmitStarRating } from "../../utils/star-rating";
import { cleanObject } from "../../utils/string";
import { sendAutofillAnswerPairEvent } from "../autofill-answer-pair-tracking";
import { prepareIcimsProxySubmission, cancelIcimsProxySubmission } from "../ats-job-applied";
import { BaseFiller } from "../base-filler";
import { createEducationTraceRunId } from "../education-item-trace";
import { proceedIcimsJobDetailToApply } from "./job-detail-entry";
import { clearIcimsJobDetailAutofill, resumeIcimsJobDetailAutofill, saveIcimsJobDetailAutofill } from "./job-detail-continuation";
import { bindIcimsContinueAutofill, getIcimsContinuationSignature, isIcimsPacketContinuationParent } from "./continue-autofill";
import { classifyIcimsEducationClientSearchRule, getIcimsEducationOriginalAnswer, fillIcimsEducationClientSearchField } from "./education-client-search";
import { formatRulesForRequest, expandIcimsPhoneSectionRulesForRequest, formatAnswer, ICIMS_LEGACY_END_DATE_MATCH_LABELS, ICIMS_EDUCATION_END_DATE_RECORD_KEYS, ICIMS_EMPLOYMENT_END_DATE_RECORD_KEYS, applyIcimsEducationProfileRawFallback, applyIcimsStateProvinceFallback, applyIcimsPhoneCountryFallback } from "./answer";
import { captureIcimsProfileOptionsCandidates, commitExactIcimsProfileOptionCandidate, clearIcimsSearchSelectAndVerify } from "./client-search-widget";
import { syncIcimsCreateLoginProgress, watchIcimsCreateLoginProgress, loadIcimsCreateLoginCredentials, fillIcimsCreateLoginCredentials, getIcimsCreateLoginProgress } from "./create-login";
import { resolveIcimsSchoolCompanionInput, fillInputTextField, getVisibleEducationSectionCount, getVisibleEmploymentSectionCount, fillSearchSelectField, fillOriginSelectField, fillCheckboxField, fillDateField, fillRadioGroupField, hasUploadedResumeQueryFlag, hasUploadedResume, hasResumeSection, clearInputField, clearDateFieldValue, clearSelectField, uploadResume, getSelectedIcimsCountryText, fillCountry, autoSelectCertifyField, fillSignatureCheckboxes, syncEducationSections, syncEmploymentSections } from "./operations";
import { createIcimsUploadProgress } from "./upload-progress";
import { runIcimsContinuation } from "./continuation-lifecycle";
import { createIcimsExecutionOwner } from "./execution-owner";
import { bindIcimsSubmissionRequests, prepareIcimsNavigationSubmission } from "./submission-request";
import { isIcimsNativeMultiSelect, fillIcimsNativeMultiSelect, hasIcimsCommittedNativeMultiSelect } from "./native-multiselect";
import { shouldUploadIcimsResume } from "./resume-upload-policy";
import { getIcimsWizardNavigationState, getIcimsStandaloneProfileButton } from "./final-submission";
import { resolveIcimsAutofillCountry, resolveIcimsAddressCountry } from "./address-country";
import { extractRules, getEducationRules, getExperienceRules, detectIcimsPageType, getIcimsComboQuestionRules, getFormSnapshot, getEducationSectionContainer } from "./rules";
import { IcimsNavigationTrackingController } from "./submit-tracking";
import { getIcimsAddressRuleDiagnostics, filterIcimsOptionalEndDateRecord, isVisibleIcimsElement, getIcimsStateProvinceOptionsSignature, waitForIcimsStateProvinceOptionsRefresh, getIcimsRegularRulesForFill, getIcimsPreservedAddressTypeRules } from "./utils";
import { UPLOAD_PENDING_AUTOFILL_KEY, UPLOAD_PENDING_AUTOFILL_TTL_MS, CONTINUE_REQUEST_MESSAGE_TYPE, ADDRESS_FIELD_PATTERN, AUTHORIZATION_LABEL } from "../../constants/sites/icims";
function getAddressCollectionStats() {
  const addressCollections = Array.from(document.querySelectorAll("fieldset.iCIMS_CollectionGroup")).filter(fieldset => /^addresses?\b/i.test(fieldset.querySelector("legend")?.textContent?.replace(/\s+/g, " ").trim() ?? ""));
  const addressControls = addressCollections.flatMap(collection => Array.from(collection.querySelectorAll("input, textarea, select")).filter(control => control.id.includes("Address") && !(control instanceof HTMLInputElement && control.type === "hidden")));
  return {
    collectionCount: addressCollections.length,
    rowCount: addressCollections.reduce((rowTotal, addressCollection) => rowTotal + addressCollection.querySelectorAll(".iCIMS_TableRow").length, 0),
    controlCount: addressControls.length,
    emptyControlCount: addressControls.filter((addressControl: any) => !addressControl.value.trim()).length
  };
}
function countAddressAnswerKeys(answers) {
  return Object.keys(answers?.regular ?? {}).filter(answerKey => ADDRESS_FIELD_PATTERN.test(answerKey)).length;
}
const defaultClientSearchDeps = {
  requestStep: async stepRequest => await sendToBackground({
    name: "resolveAutofillClientSearchStep",
    body: stepRequest
  }),
  captureCandidates: captureIcimsProfileOptionsCandidates,
  commitCandidate: commitExactIcimsProfileOptionCandidate,
  clearSelect: clearIcimsSearchSelectAndVerify,
  resolveSchoolCompanionInput: resolveIcimsSchoolCompanionInput,
  fillCompanionInput: async (companionInput, text) => {
    await fillInputTextField(companionInput, text);
  }
};
function findAnswerText(label, record) {
  try {
    const answerValue = findValueInRecord(label, record);
    return Array.isArray(answerValue) ? answerValue.join(", ") : answerValue;
  } catch {
    return;
  }
}
export async function fillIcimsEducationRows(educationRecords, deps) {
  let sectionResult;
  let educationRules = [];
  let visibleSectionCount = 0;
  let rowCount = 0;
  const ledger = [];
  let isSkipped = false;
  const reporter = createSectionResultReporter("education", {
    onSectionResultChanged: changedResult => {
      sectionResult = changedResult;
      deps.onSectionResultChanged?.(changedResult);
    }
  });
  reporter.setLabel("Education");
  updateCurrentField("Education");
  try {
    await withSkip(async () => {
      checkpoint();
      await deps.syncEducationSections(educationRecords.length);
      checkpoint();
    });
    educationRules = deps.getEducationRules();
    setSectionResultFocusRules("education", educationRules);
    visibleSectionCount = deps.getVisibleEducationSectionCount();
    rowCount = Math.min(educationRecords.length, educationRules.length);
    await withSkip(async () => {
      checkpoint();
      await deps.clearRuleValues(educationRules.slice(0, rowCount));
      checkpoint();
    });
    rowLoop: for (let rowIndex = 0; rowIndex < rowCount; rowIndex += 1) {
      const rowRule = educationRules[rowIndex];
      let educationRecord = educationRecords[rowIndex];
      if (!rowRule || !educationRecord) continue;
      const row = reporter.ensureRow(rowIndex, educationRecord);
      reporter.emit();
      const sortedChildRules = [...(rowRule.children ?? [])].sort((ruleA, ruleB) => {
        const getRulePriority = rule => {
          const searchType = classifyIcimsEducationClientSearchRule(rule);
          return searchType === "school" ? 0 : searchType === "major" ? 1 : 2;
        };
        return getRulePriority(ruleA) - getRulePriority(ruleB);
      });
      for (const childRule of sortedChildRules) {
        checkpoint();
        const fieldType = classifyIcimsEducationClientSearchRule(childRule);
        if (fieldType) {
          const originalAnswer = getIcimsEducationOriginalAnswer(fieldType, educationRecord);
          if (!originalAnswer) {
            reporter.updateField(row, childRule.label, undefined, "missed", childRule.required);
            reporter.emit();
            continue;
          }
          try {
            const outcome = await withSkip(() => deps.fillClientSearchField(childRule, educationRecord, rowIndex, deps.clientSearchDeps));
            ledger.push(outcome);
            reporter.updateRow(row, educationRecord);
            reporter.updateField(row, childRule.label, originalAnswer, outcome.success ? "filled" : "missed", childRule.required);
            reporter.emit();
            if (!outcome.success) console.warn("[AutofillClientSearch] Education field outcome", JSON.stringify({
              rowIndex,
              fieldType,
              actions: outcome.actions,
              roundCandidateCounts: outcome.rounds.map(round => round.candidateCount),
              failureReason: outcome.failureReason ?? null
            }));
          } catch (error) {
            if (error instanceof CancelledError) throw error;
            if (error instanceof SkippedError) {
              reporter.updateRow(row, educationRecord);
              reporter.updateField(row, childRule.label, originalAnswer, "skipped", childRule.required);
              reporter.emit();
              isSkipped = true;
              break rowLoop;
            }
            ledger.push({
              rowIndex,
              fieldType,
              attempted: true,
              success: false,
              actions: [],
              rounds: [],
              failureReason: "orchestration-error"
            });
            reporter.updateRow(row, educationRecord);
            reporter.updateField(row, childRule.label, originalAnswer, "missed", childRule.required);
            reporter.emit();
          }
          continue;
        }
        try {
          const operationResult = await withSkip(async () => {
            const transformedRecord = await deps.transformRecordByRule(childRule, educationRecord);
            educationRecord = transformedRecord;
            checkpoint();
            const operation = deps.operationConfig[childRule.type];
            return !!operation && (await operation(childRule, transformedRecord, false));
          });
          const answerText = findAnswerText(childRule.label, educationRecord);
          reporter.updateRow(row, educationRecord);
          reporter.updateField(row, childRule.label, answerText, operationResult !== false && answerText ? "filled" : "missed", childRule.required);
          reporter.emit();
        } catch (error) {
          if (error instanceof CancelledError) throw error;
          if (error instanceof SkippedError) {
            reporter.updateRow(row, educationRecord);
            reporter.updateField(row, childRule.label, findAnswerText(childRule.label, educationRecord), "skipped", childRule.required);
            reporter.emit();
            isSkipped = true;
            break rowLoop;
          }
          reporter.updateRow(row, educationRecord);
          reporter.updateField(row, childRule.label, findAnswerText(childRule.label, educationRecord), "missed", childRule.required);
          reporter.emit();
        }
      }
    }
  } catch (error) {
    if (error instanceof CancelledError) throw error;
    if (error instanceof SkippedError) isSkipped = true;else throw error;
  } finally {
    updateCurrentField(null);
  }
  const finalRules = sectionResult ? deps.getEducationRules() : educationRules;
  const sectionProgress = getIcimsSectionProgress(sectionResult, finalRules, educationRecords.length, sectionResult ? deps.getVisibleEducationSectionCount() : visibleSectionCount);
  if (sectionProgress.result) {
    deps.onSectionResultChanged?.(sectionProgress.result);
    deps.updateRequiredProgress?.("Education", sectionProgress.required);
  }
  const isFilled = sectionProgress.filled;
  if (isFilled) deps.updateFilledProgress("Education");else deps.updateMissedProgress("Education");
  return {
    filled: isFilled,
    skipped: isSkipped,
    ledger
  };
}
export class Icims extends BaseFiller {
  declare attemptedAuthAutofillUrl: any;
  declare authAutofillCancelled: any;
  declare autofillApplicationUrl: any;
  declare automaticContinuation: any;
  declare continuationLastActivityAt: any;
  declare continueAutofillContext: any;
  declare disableUploadResume: any;
  declare educationClientSearchLedger: any;
  declare educationTraceRunId: any;
  declare executionOwner: any;
  declare lastFullAutofillSnapshot: any;
  declare lastFullSubmitSnapshot: any;
  declare navigationTracking: any;
  declare rememberContinuationTransition: any;
  declare stopCredentialProgress: any;
  declare stopDependentProgress: any;
  declare stopSignatureProgress: any;
  declare stopSsnProgress: any;
  declare stopValidationProgress: any;
  declare tabContinuationRunning: any;
  syncCredentialProgress(credentialProgress) {
    syncIcimsCreateLoginProgress(this.progressTracker, credentialProgress);
  }
  watchCredentialProgress(autofillInfo, hasSavedPassword) {
    this.stopCredentialProgress?.();
    this.stopCredentialProgress = watchIcimsCreateLoginProgress({
      hasSavedPassword,
      readCredentials: () => loadIcimsCreateLoginCredentials(autofillInfo),
      publish: credentialProgress => this.syncCredentialProgress(credentialProgress),
      storageChanges: chrome.storage.onChanged,
      eventTarget: document
    });
  }
  watchCommittedFieldProgress(expectedEducationRows, expectedExperienceRows) {
    this.watchManualFieldProgress(flattenIcimsManualProgressRules([...formatRulesForRequest(extractRules()), ...getEducationRules(), ...getExperienceRules()]), {
      ...icimsManualProgressOptions,
      onProgressRefresh: () => {
        reconcileIcimsNativeFieldProgress(formatRulesForRequest(extractRules()), this.progressTracker);
        syncIcimsSectionProgress(this.progressTracker, section => ({
          rules: section.type === "education" ? getEducationRules() : getExperienceRules(),
          expectedRows: section.type === "education" ? expectedEducationRows : expectedExperienceRows,
          visibleRows: section.type === "education" ? getVisibleEducationSectionCount() : getVisibleEmploymentSectionCount()
        }));
      }
    });
  }
  constructor() {
    super();
    this.hasComboQuestions = true;
    this.comboQuestionSettleDelayMs = 500;
    this.lastFullAutofillSnapshot = {};
    this.lastFullSubmitSnapshot = {};
    this.educationClientSearchLedger = [];
    this.educationTraceRunId = null;
    this.continueAutofillContext = null;
    this.rememberContinuationTransition = null;
    this.automaticContinuation = false;
    this.attemptedAuthAutofillUrl = null;
    this.authAutofillCancelled = false;
    this.navigationTracking = new IcimsNavigationTrackingController();
    this.stopSsnProgress = null;
    this.stopCredentialProgress = null;
    this.stopSignatureProgress = null;
    this.stopValidationProgress = null;
    this.stopDependentProgress = null;
    this.continuationLastActivityAt = 0;
    this.tabContinuationRunning = false;
    bindIcimsValidationRelay(document);
    this.progressTracker.setHiddenProgressFieldsVisibleWhen(field => field.required === true);
    this.stopValidationProgress = bindIcimsValidationProgress(this.progressTracker, () => {
      const refreshProgress = () => {
        reconcileIcimsNativeFieldProgress(formatRulesForRequest(extractRules()), this.progressTracker);
        syncIcimsSectionProgress(this.progressTracker, section => {
          const sectionRules = section.type === "education" ? getEducationRules() : getExperienceRules();
          return {
            rules: sectionRules,
            expectedRows: sectionRules.length,
            visibleRows: sectionRules.length
          };
        });
      };
      refreshProgress();
      this.watchManualFieldProgress(flattenIcimsManualProgressRules([...formatRulesForRequest(extractRules()), ...getEducationRules(), ...getExperienceRules()]), {
        ...icimsManualProgressOptions,
        onProgressRefresh: refreshProgress
      });
      this.stopSignatureProgress?.();
      this.stopSignatureProgress = bindIcimsSignatureProgress(this.progressTracker);
    });
    const baseCancel = this.cancel;
    this.cancel = async () => {
      this.stopValidationProgress?.();
      this.stopValidationProgress = null;
      this.stopSignatureProgress?.();
      this.stopSignatureProgress = null;
      this.stopDependentProgress?.();
      this.stopDependentProgress = null;
      this.stopSsnProgress?.();
      this.stopSsnProgress = null;
      this.stopCredentialProgress?.();
      this.stopCredentialProgress = null;
      await this.dropContinuation();
      await baseCancel();
      this.executionOwner?.cancel();
    };
    this.rememberContinuationTransition = bindIcimsContinueAutofill(document, () => this.continueAutofillContext !== null, () => {
      this.saveTabContinuation();
    }, () => {
      this.resumeAutofillAfterTabContinue();
    });
    this.resumeAutofillAfterIdentity().then(async hasResumed => {
      if (!(hasResumed || (await this.resumeAutofillAfterTabContinue()))) {
        this.resumeAutofillAfterJobDetail();
        this.resumeAutofillAfterUploadRefresh();
      }
    }).catch(() => {
      console.info('[IcimsAuth] {"reason":"continuation-failed"}');
    });
    window.addEventListener("message", event => {
      if (event.data?.type === CONTINUE_REQUEST_MESSAGE_TYPE) this.continueApplication(!!event.data?.data?.fromAgent);
    });
    bindIcimsSubmissionRequests(document, chrome.runtime, (request, sender) => prepareIcimsNavigationSubmission(request, () => prepareIcimsProxySubmission(request, sender), () => this.saveTabContinuation()), {
      prepare: prepareRequest => sendToBackground({
        name: "submitIcimsPacketLeaf",
        body: {
          stage: "prepare",
          ...prepareRequest
        }
      }),
      click: clickRequest => sendToBackground({
        name: "submitIcimsPacketLeaf",
        body: {
          stage: "click",
          ...clickRequest
        }
      }),
      cancel: cancelIcimsProxySubmission
    });
  }
  /**
   * 2026-12-10 (the audit's review, B-1): the reference's cancel without its fill's stop and its progress watches,
   * which the driver calls where the worker did not take iCIMS's own fill on as the person's run, or the person stopped
   * the run that armed it: the step continuation its Continue saves and the sign-in one go (in the worker too), the job
   * detail's continuation goes from the page's session storage, and the sign-in page fills nothing more by itself.
   */
  async dropContinuation() {
    this.authAutofillCancelled = true;
    this.continueAutofillContext = null;
    await sendToBackground({
      name: "icimsTabContinuation",
      body: {
        action: "cancel"
      }
    }).catch(() => null);
    await sendToBackground({
      name: "icimsAuthContinuation",
      body: {
        action: "cancel"
      }
    }).catch(() => null);
    try {
      clearIcimsJobDetailAutofill(window.sessionStorage);
    } catch {}
  }
  async saveTabContinuation() {
    if (!this.continueAutofillContext) return;
    const signature = getIcimsContinuationSignature(document);
    if (!signature || !this.continueAutofillContext) return;
    if (Date.now() - this.continuationLastActivityAt >= 600000) {
      this.continueAutofillContext = null;
      console.info('[IcimsTabContinuation] {"reason":"inactive-session"}');
      return;
    }
    this.rememberContinuationTransition?.();
    const response = await sendToBackground({
      name: "icimsTabContinuation",
      body: {
        action: "arm",
        signature,
        context: {
          ...this.continueAutofillContext,
          disableUploadResume: !!this.disableUploadResume,
          resumeInfo: this.resumeInfo
        }
      }
    }).catch(() => null);
    if (response?.success) try {
      clearIcimsJobDetailAutofill(window.sessionStorage);
    } catch {}
    console.info(`[IcimsTabContinuation] ${JSON.stringify({
      reason: response?.success ? "intent-saved" : response?.reason || "save-failed",
      senderIssue: response?.senderIssue,
      senderVerified: response?.senderVerified
    })}`);
    return response?.success === true;
  }
  async resumeAutofillAfterTabContinue() {
    if (this.tabContinuationRunning) return true;
    const peekResponse = await sendToBackground({
      name: "icimsTabContinuation",
      body: {
        action: "peek",
        signature: getIcimsContinuationSignature(document)
      }
    }).catch(() => null);
    if (!peekResponse?.success) {
      console.info(`[IcimsTabContinuation] ${JSON.stringify({
        phase: "restore",
        reason: peekResponse?.reason || "restore-failed",
        senderIssue: peekResponse?.senderIssue
      })}`);
      return false;
    }
    this.tabContinuationRunning = true;
    try {
      const isFormReady = await waitForCondition(() => isIcimsPacketContinuationParent(document) || detectIcimsPageType() !== null && !!document.querySelector("form input:not([type=hidden]),form select,form textarea"), {
        timeout: 120000,
        interval: 200
      });
      if (!isFormReady) {
        console.info('[IcimsTabContinuation] {"reason":"form-not-ready"}');
        return true;
      }
      const signature = getIcimsContinuationSignature(document);
      if (!signature) return true;
      const consumeResponse = await sendToBackground({
        name: "icimsTabContinuation",
        body: {
          action: "consume",
          signature,
          token: peekResponse.token
        }
      }).catch(() => null);
      if (!consumeResponse?.success || !consumeResponse.context) {
        console.info(`[IcimsTabContinuation] ${JSON.stringify({
          phase: "consume",
          reason: consumeResponse?.reason || "consume-failed"
        })}`);
        return true;
      }
      const context = consumeResponse.context;
      try {
        clearIcimsJobDetailAutofill(window.sessionStorage);
      } catch {}
      this.disableUploadResume = context.disableUploadResume;
      if (context.resumeInfo) this.resumeInfo = context.resumeInfo;
      this.automaticContinuation = true;
      document.documentElement.setAttribute("data-tailorit-icims-continuation-claimed", "pending");
      console.info('[IcimsTabContinuation] {"reason":"resume-autofill"}');
      try {
        await this.runAutomaticContinuation(() => this.fillForm(context.fromAgent));
      } finally {
        this.automaticContinuation = false;
      }
      return true;
    } finally {
      this.tabContinuationRunning = false;
    }
  }
  async resumeAutofillAfterIdentity() {
    if (getIcimsAuthPageMode(window.location.href)) {
      const visitAuth = () => sendToBackground({
        name: "icimsAuthContinuation",
        body: {
          action: "visit-auth"
        }
      }).catch(() => null);
      const initialVisit = await visitAuth();
      if (!initialVisit?.success && initialVisit?.reason !== "no-pending") {
        console.info(`[IcimsAuth] ${JSON.stringify({
          reason: "login-autofill-not-armed",
          gate: initialVisit?.reason || "unavailable"
        })}`);
        return true;
      }
      const authUrl = window.location.href;
      if (this.authAutofillCancelled || this.attemptedAuthAutofillUrl === authUrl) return true;
      const isLoginFormReady = await waitForCondition(() => window.location.href === authUrl && !!document.getElementById("tailorit-helper-plugin")?.shadowRoot?.getElementById("tailorit-helper-id") && getIcimsAuthNavigationTarget(document, authUrl) !== null, {
        timeout: 30000,
        interval: 200
      });
      if (!isLoginFormReady) {
        console.info('[IcimsAuth] {"reason":"login-form-not-ready"}');
        return true;
      }
      checkpoint();
      const confirmedVisit = await visitAuth();
      if (window.location.href !== authUrl || this.authAutofillCancelled || this.attemptedAuthAutofillUrl === authUrl || (initialVisit?.success ? !confirmedVisit?.success : confirmedVisit?.reason !== "no-pending" && !confirmedVisit?.success)) return true;
      this.attemptedAuthAutofillUrl = authUrl;
      this.automaticContinuation = true;
      console.info('[IcimsAuth] {"reason":"resume-on-login"}');
      try {
        await this.runAutomaticContinuation(() => this.fillForm(false));
      } finally {
        this.automaticContinuation = false;
      }
      return true;
    }
    if (!icimsApplicationIdentity(window.location.href)) return false;
    const restoreResponse = await sendToBackground({
      name: "icimsAuthContinuation",
      body: {
        action: "restore"
      }
    }).catch(() => null);
    if (!restoreResponse?.success) return false;
    document.documentElement.setAttribute("data-tailorit-icims-continuation-claimed", "pending");
    const isReturnFormReady = await waitForCondition(() => {
      const pageType = detectIcimsPageType();
      let hasHelper = false;
      try {
        hasHelper = !!window.top?.document.getElementById("tailorit-helper-plugin")?.shadowRoot?.getElementById("tailorit-helper-id");
      } catch {
        hasHelper = true;
      }
      return hasHelper && pageType !== null && pageType !== "email-entry" && getIcimsContinuationSignature(document) !== null;
    }, {
      timeout: 120000,
      interval: 200
    });
    if (!isReturnFormReady) {
      document.documentElement.removeAttribute("data-tailorit-icims-continuation-claimed");
      console.info('[IcimsAuth] {"reason":"return-form-not-ready"}');
      return true;
    }
    const consumeResponse = await sendToBackground({
      name: "icimsAuthContinuation",
      body: {
        action: "consume"
      }
    }).catch(() => null);
    if (!consumeResponse?.success || !consumeResponse.pending) return true;
    const pending = consumeResponse.pending;
    if (pending.tailoritId && !new URL(window.location.href).searchParams.has("ti_id")) {
      const url = new URL(window.location.href);
      url.searchParams.set("ti_id", pending.tailoritId);
      window.history.replaceState(window.history.state, "", url.href);
      useUrlStore.getState().setCurrentTabUrl(url.href);
    }
    try {
      clearIcimsJobDetailAutofill(window.sessionStorage);
    } catch {}
    this.disableUploadResume = pending.disableUploadResume;
    if (pending.resumeInfo) this.resumeInfo = pending.resumeInfo;
    this.automaticContinuation = true;
    console.info('[IcimsAuth] {"reason":"resume-after-login"}');
    try {
      await this.runAutomaticContinuation(() => this.fillForm(pending.fromAgent));
    } finally {
      this.automaticContinuation = false;
    }
    return true;
  }
  async fillIdentityForm() {
    await this.initializeFillForm();
    const autofillInfo = await sendToBackground({
      name: "getAutofillInfo",
      body: {
        forceRefresh: true
      }
    }).catch(() => null);
    const credentials = await loadIcimsCreateLoginCredentials(autofillInfo);
    checkpoint();
    const fillResult = await fillIcimsAuthCredentials({
      root: document,
      url: window.location.href,
      email: credentials.registrationEmail,
      password: credentials.password,
      overwriteEmail: true
    });
    if (!fillResult.foundForm) return "The iCIMS sign-in form is not ready. Please wait and try again.";
    const publishProgress = credentialState => {
      for (const {
        filled,
        ...field
      } of getIcimsAuthProgress(document, window.location.href, credentialState)) {
        this.progressTracker.updateFieldRequiredStatus(field);
        if (filled) this.progressTracker.updateFilledProgress(field.label);else this.progressTracker.updateMissedProgress(field.label);
      }
      this.progressTracker.syncProgress();
    };
    this.stopCredentialProgress?.();
    this.stopCredentialProgress = watchIcimsCreateLoginProgress({
      hasSavedPassword: !!credentials.password,
      readCredentials: async () => {
        const refreshedAutofillInfo = await sendToBackground({
          name: "getAutofillInfo",
          body: {
            forceRefresh: true
          }
        });
        return loadIcimsCreateLoginCredentials(refreshedAutofillInfo);
      },
      credentialsChangedEvent: PRE_AUTOFILL_ACCOUNT_CREDENTIALS_CHANGED_EVENT,
      publish: publishProgress,
      storageChanges: chrome.storage.onChanged,
      eventTarget: document,
      isCredentialInput: input => input.name === "username" || input.name === "password",
      fill: changedCredentials => fillIcimsAuthCredentials({
        root: document,
        url: window.location.href,
        email: changedCredentials.registrationEmail,
        password: changedCredentials.password,
        overwriteEmail: true
      })
    });
    console.info(`[IcimsAuth] ${JSON.stringify({
      reason: "credentials-filled",
      filled: fillResult.filled.length,
      missed: fillResult.missed.length
    })}`);
    if (fillResult.missed.length) return "Check the account email and saved password in Your Autofill Information → Sign-up Information, or enter them manually. Then use the site's sign-in button.";
    const armResponse = await sendToBackground({
      name: "icimsAuthContinuation",
      body: {
        action: "arm-login",
        context: {
          fromAgent: false,
          disableUploadResume: !!this.disableUploadResume
        }
      }
    }).catch(() => null);
    console.info(`[IcimsAuth] ${JSON.stringify({
      reason: armResponse?.success ? "login-return-armed" : "login-return-not-armed"
    })}`);
    return this.progressTracker.generateFinalProgress();
  }
  async resumeAutofillAfterJobDetail() {
    try {
      await resumeIcimsJobDetailAutofill(window.sessionStorage, window.location.href, () => waitForCondition(() => detectIcimsPageType() !== null, {
        timeout: 15000,
        interval: 200
      }), async continuation => {
        this.disableUploadResume = continuation.disableUploadResume;
        if (continuation.resumeInfo) this.resumeInfo = continuation.resumeInfo;
        this.automaticContinuation = true;
        try {
          await this.runAutomaticContinuation(() => this.fillForm(continuation.fromAgent));
        } finally {
          this.automaticContinuation = false;
        }
      }, () => getIcimsContinuationSignature(document), savedContinuation => {
        this.continueAutofillContext = {
          fromAgent: savedContinuation.fromAgent
        };
        this.continuationLastActivityAt = Date.now();
        this.disableUploadResume = savedContinuation.disableUploadResume;
        if (savedContinuation.resumeInfo) this.resumeInfo = savedContinuation.resumeInfo;
      }, () => document.documentElement.setAttribute("data-tailorit-icims-continuation-claimed", "pending"));
    } catch {
      console.info('[IcimsJobDetailContinuation] {"reason":"storage-unavailable"}');
    }
  }
  getExecutionOwner() {
    return this.executionOwner ??= createIcimsExecutionOwner(() => new CancelledError());
  }
  getExecutionScope() {
    const signature = getIcimsContinuationSignature(document);
    let scopeKey = signature;
    try {
      const parsedSignature = JSON.parse(signature ?? "null");
      if (Array.isArray(parsedSignature)) scopeKey = parsedSignature[0] || parsedSignature[1]?.[0]?.[0] || signature;
    } catch {}
    const currentStepId = document.querySelector?.('li[id^="Step_"].iCIMS_Steps_Current')?.id ?? null;
    return JSON.stringify([window.location.pathname, currentStepId, scopeKey]);
  }
  getIframeAutofillAdmission(frameRequest) {
    return this.getExecutionOwner().getAdmission(this.getExecutionScope(), frameRequest);
  }
  getAutofillExecutionState() {
    return this.getExecutionOwner().snapshot();
  }
  runFillFormExecution(executeFill) {
    return this.getExecutionOwner().run(this.getExecutionScope(), this.automaticContinuation, executeFill);
  }
  getFieldHandlers() {
    return withIcimsOptionalAnswerPolicy({
      [FIELD_TYPE.TEXT]: {
        handler: async (rule, value) => {
          const firstValue = Array.isArray(value) ? value[0] : value;
          if (firstValue == null || firstValue === "") return;
          const textValue = isIcimsGpaLabel(rule.label) ? normalizeIcimsGpaValue(firstValue) : String(firstValue ?? "");
          return textValue !== undefined && fillInputTextField(rule.$input, textValue);
        },
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.SELECT]: {
        handler: (rule, values) => fillSearchSelectField(rule.$input, values, rule.label),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.SELECT_ORIGINAL]: {
        handler: async (rule, values) => {
          if (isIcimsNativeMultiSelect(rule.$input)) return fillIcimsNativeMultiSelect(rule.$input, values);
          const firstValue = Array.isArray(values) ? values[0] : values;
          return firstValue != null && firstValue !== "" && fillIcimsSourceAwareNativeSelect(rule.$input, String(firstValue), fillOriginSelectField);
        },
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.CHECKBOX]: {
        handler: (rule, values) => fillCheckboxField(rule, values),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.DATE]: {
        handler: async (rule, value) => {
          const dateValue = Array.isArray(value) ? value[0] : value;
          return dateValue != null && dateValue !== "" && fillDateField(rule.$input, String(dateValue));
        },
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, values) => fillRadioGroupField(rule, values),
        options: {
          expectArray: true
        }
      }
    });
  }
  getSiteName() {
    return "icims";
  }
  getElementRulesRequestUrl() {
    return this.autofillApplicationUrl;
  }
  async requestFormAnswers(rules, fromAgent, requestOptions = {}) {
    const pageUrl = window.location.href;
    const application = await sendToBackground({
      name: "getIcimsAutofillApplication",
      body: {
        url: pageUrl
      }
    });
    checkpoint();
    if (window.location.href !== pageUrl) throw new CancelledError();
    if (!application?.url) {
      console.warn('[IcimsBilling] {"reason":"application-context-unavailable"}');
      sendHttpStatusMessage("500");
      return "500";
    }
    this.autofillApplicationUrl = application.url;
    const tokenResult = await getSiteTokenResult(application.url);
    this.token = tokenResult?.token ?? null;
    checkpoint();
    if (window.location.href !== pageUrl) throw new CancelledError();
    if (!this.token?.trim()) {
      console.warn('[IcimsBilling] {"reason":"application-token-unavailable"}');
      const httpStatus = tokenResult?.httpStatus === 402 ? "402" : "500";
      sendHttpStatusMessage(httpStatus);
      return httpStatus;
    }
    return super.requestFormAnswers(rules, fromAgent, requestOptions);
  }
  async extractFormRules() {
    const rules = formatRulesForRequest(extractRules()).filter(rule => !isIcimsEmailEntryRule(rule));
    registerIcimsFieldFocusRules(rules);
    console.info(`[IcimsAddressDebug] rules extracted ${JSON.stringify({
      dom: getAddressCollectionStats(),
      rules: getIcimsAddressRuleDiagnostics(rules)
    })}`);
    return rules;
  }
  getNewComboQuestionRules(previousRules, currentRules) {
    registerIcimsFieldFocusRules(currentRules);
    reconcileIcimsSourceProgress(previousRules, currentRules, this.progressTracker);
    return getIcimsComboQuestionRules(previousRules, currentRules);
  }
  async fetchFormAnswers(rules, fromAgent) {
    const requestRules = expandIcimsPhoneSectionRulesForRequest(rules);
    console.info(`[IcimsAddressDebug] rules requested ${JSON.stringify({
      rules: getIcimsAddressRuleDiagnostics(requestRules)
    })}`);
    const authorizationRule = requestRules.find(rule => rule.label === "Do you currently hold the necessary right to work in the location of the advertised role?");
    if (authorizationRule) console.info(`[IcimsAuthorizationDebug] ${JSON.stringify({
      stage: "request",
      type: authorizationRule.type,
      optionCount: authorizationRule.options?.length ?? 0
    })}`);
    const answer = await this.requestFormAnswers(requestRules, fromAgent);
    if (typeof answer === "string") {
      console.info('[IcimsAddressDebug] answer unavailable {"status":"request-error"}');
      return answer;
    }
    if (answer) {
      console.info(`[IcimsEducationDebug] ${JSON.stringify({
        stage: "answer-received",
        requestedRows: requestRules.filter(requestRule => requestRule.type === FIELD_TYPE.EDUCATION).length,
        answerRows: answer.education?.length ?? 0,
        visibleRows: getVisibleEducationSectionCount(),
        extractedRows: getEducationRules().length
      })}`);
      this.answer = answer;
      console.info(`[IcimsAddressDebug] answer received ${JSON.stringify({
        addressLikeRegularKeyCount: countAddressAnswerKeys(answer)
      })}`);
    } else console.info('[IcimsAddressDebug] answer unavailable {"status":"empty-response"}');
  }
  formatAnswer(rawAnswer) {
    const authorizationEntries = rawAnswer.fillDataList?.filter(fillData => fillData.name === AUTHORIZATION_LABEL) ?? [];
    const hasValue = value => Array.isArray(value) ? value.some(hasValue) : value != null && String(value).trim() !== "";
    const beforeFormatHasAnswer = hasValue(rawAnswer.regular?.[AUTHORIZATION_LABEL]);
    if (rawAnswer.workExperience?.length) console.info(`[IcimsEmploymentAnswerDebug] ${JSON.stringify({
      stage: "before-format",
      rows: rawAnswer.workExperience.map(experience => ({
        keys: Object.keys(experience),
        leaving: Object.entries(experience).filter(([fieldKey]) => /reason|leav|exit/i.test(fieldKey)).map(([key, fieldValue]) => ({
          key,
          status: hasValue(fieldValue) ? /^n\/a[.]?$/i.test(String(fieldValue).trim()) ? "N/A" : "present" : "empty"
        }))
      }))
    })}`);
    const formattedAnswer = applyIcimsWebsiteSourceFallback(formatAnswer(rawAnswer), formatRulesForRequest(extractRules()));
    if (authorizationEntries.length || Object.prototype.hasOwnProperty.call(rawAnswer.regular ?? {}, AUTHORIZATION_LABEL)) {
      const employmentInfo = useAutofillInfoStore.getState().autofillInfo?.employmentInfo;
      console.info(`[IcimsAuthorizationDebug] ${JSON.stringify({
        responseEntryCount: authorizationEntries.length,
        responseHasAnswer: authorizationEntries.some(entry => hasValue(entry.value)),
        beforeFormatHasAnswer,
        afterFormatHasAnswer: hasValue(formattedAnswer.regular?.[AUTHORIZATION_LABEL]),
        hasLegacyUsAuthorization: hasValue(employmentInfo?.workAuthorization),
        hasCountryList: Array.isArray(employmentInfo?.workAuthorizations),
        hasGbAuthorization: employmentInfo?.workAuthorizations?.some(authorization => authorization.country === "GB" && hasValue(authorization.workAuthorization)) ?? false
      })}`);
    }
    return formattedAnswer;
  }
  splitSnapshot(snapshot) {
    const {
      education = [],
      employment = [],
      ...normalSnapshot
    } = snapshot || {};
    return {
      normal: normalSnapshot,
      education: Array.isArray(education) ? education : [],
      employment: Array.isArray(employment) ? employment : []
    };
  }
  extractEducationEmploymentAdditional(snapshot) {
    const {
      education,
      employment
    } = this.splitSnapshot(snapshot);
    return {
      education,
      employment
    };
  }
  filterSectionRecordForEndDateRule(rule, record, sectionType) {
    return filterIcimsOptionalEndDateRecord(rule, record, {
      legacyMatchLabels: ICIMS_LEGACY_END_DATE_MATCH_LABELS,
      recordKeys: sectionType === "education" ? ICIMS_EDUCATION_END_DATE_RECORD_KEYS : ICIMS_EMPLOYMENT_END_DATE_RECORD_KEYS
    });
  }
  async getAutofillSnapshot(_fillRules) {
    const snapshot = getFormSnapshot(undefined, {
      markEducationRows: true,
      includeEducationSnapshotIndex: true,
      includeEducationTrace: true,
      educationTraceRunId: this.ensureEducationTraceRunId()
    }) || {};
    this.lastFullAutofillSnapshot = snapshot;
    return this.splitSnapshot(snapshot).normal;
  }
  async getSubmitSnapshot() {
    const snapshot = getFormSnapshot(undefined, {
      includeEducationSnapshotIndex: true,
      includeEducationTrace: true,
      educationTraceRunId: this.ensureEducationTraceRunId()
    }) || {};
    this.lastFullSubmitSnapshot = snapshot;
    return this.splitSnapshot(snapshot).normal;
  }
  getAdditionalAutofillSnapshotData(_fillRules) {
    return this.extractEducationEmploymentAdditional(this.lastFullAutofillSnapshot);
  }
  getAdditionalSubmitSnapshotData() {
    return this.extractEducationEmploymentAdditional(this.lastFullSubmitSnapshot);
  }
  getSubmitButtonSelector() {
    return null;
  }
  ensureEducationTraceRunId() {
    if (!this.educationTraceRunId) this.educationTraceRunId = createEducationTraceRunId();
    return this.educationTraceRunId;
  }
  getNavigationButtonFromEventTarget(target) {
    if (!(target instanceof HTMLElement)) return null;
    const button = target.closest('input[type="submit"], button[type="submit"]');
    return button && isVisibleIcimsElement(button) ? button : null;
  }
  isTrackedNavigationButton(button) {
    return !isIcimsNonForwardControl(button) && (!!(this.isSubmitNavigationButton(button) && hasIcimsForwardControlIntent(button)) || this.isContinueNavigationButton(button));
  }
  async bindSubmitButtonTracking(rules) {
    const autofillSnapshot = await this.getAutofillSnapshot(rules);
    const additionalAutofillData = this.getAdditionalAutofillSnapshotData?.(rules) || {};
    this.navigationTracking.bind({
      fields: snapshotAutofillReportingFields([...rules, ...this.progressTracker.fieldStatus.fieldRequiredStatus]),
      root: document,
      resolveButton: target => this.getNavigationButtonFromEventTarget(target),
      isTrackedButton: button => this.isTrackedNavigationButton(button),
      formUrl: () => useUrlStore.getState().currentTabUrl,
      source: () => this.getSiteName(),
      answer: () => this.answer,
      autofillSnapshot,
      additionalAutofillData,
      getSubmitSnapshot: () => this.getSubmitSnapshot(),
      getAdditionalSubmitData: () => this.getAdditionalSubmitSnapshotData?.() || {},
      educationOutcomes: () => this.educationClientSearchLedger,
      send: sendAutofillAnswerPairEvent,
      afterSend: async ({
        submitSnapshot
      }) => {
        await handleSubmitStarRating(this.getSiteName(), autofillSnapshot, submitSnapshot, this.progressTracker.fieldStatus);
      }
    });
  }
  async continueApplication(fromAgent = false) {
    if (this.isFinalNavigationStep()) return false;
    this.continueAutofillContext = {
      fromAgent
    };
    this.continuationLastActivityAt = Date.now();
    const continueButton = this.getActiveContinueButton();
    console.info(`[IcimsNavigation] ${JSON.stringify({
      reason: continueButton ? "continue-target-found" : "continue-target-missing",
      topFrame: window === window.top,
      submitCandidateCount: document.querySelectorAll('input[type="submit"], button[type="submit"]').length
    })}`);
    if (continueButton) {
      await this.saveTabContinuation();
      continueButton.click();
      return true;
    }
    if (isIcimsPacketContinuationParent(document)) await this.saveTabContinuation();
    const isForwarded = this.forwardContinueToChildIframe(fromAgent);
    return isForwarded;
  }
  isReadyForSecondPhase() {
    return hasUploadedResumeQueryFlag() && hasUploadedResume();
  }
  readPendingUploadAutofill() {
    try {
      const raw = window.sessionStorage.getItem(UPLOAD_PENDING_AUTOFILL_KEY);
      if (!raw) return null;
      const pending = JSON.parse(raw);
      if (!pending || Date.now() - Number(pending.startedAt) > UPLOAD_PENDING_AUTOFILL_TTL_MS) {
        this.clearPendingUploadAutofill();
        return null;
      }
      return {
        raw,
        fromAgent: !!pending.fromAgent,
        disableUploadResume: !!pending.disableUploadResume,
        sourceUrl: typeof pending.sourceUrl === "string" && pending.sourceUrl ? pending.sourceUrl : window.location.href,
        sourceUploadSignature: typeof pending.sourceUploadSignature === "string" ? pending.sourceUploadSignature : "",
        startedAt: typeof pending.startedAt === "number" ? pending.startedAt : Date.now(),
        resumeInfo: pending.resumeInfo
      };
    } catch (error) {
      this.clearPendingUploadAutofill();
      return null;
    }
  }
  savePendingUploadAutofill(fromAgent) {
    try {
      const raw = JSON.stringify({
        attemptId: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`,
        fromAgent,
        disableUploadResume: !!this.disableUploadResume,
        sourceUrl: window.location.href,
        sourceUploadSignature: this.getUploadPendingSignature(),
        startedAt: Date.now(),
        resumeInfo: this.resumeInfo
      });
      window.sessionStorage.setItem(UPLOAD_PENDING_AUTOFILL_KEY, raw);
      return raw;
    } catch (error) {
      return null;
    }
  }
  renewPendingUploadAutofill(raw) {
    try {
      if (!raw || window.sessionStorage.getItem(UPLOAD_PENDING_AUTOFILL_KEY) !== raw) return null;
      const renewedRaw = JSON.stringify({
        ...JSON.parse(raw),
        startedAt: Date.now()
      });
      window.sessionStorage.setItem(UPLOAD_PENDING_AUTOFILL_KEY, renewedRaw);
      return renewedRaw;
    } catch {
      return null;
    }
  }
  clearPendingUploadAutofill(raw?) {
    try {
      if (raw !== undefined && (!raw || window.sessionStorage.getItem(UPLOAD_PENDING_AUTOFILL_KEY) !== raw)) return;
      window.sessionStorage.removeItem(UPLOAD_PENDING_AUTOFILL_KEY);
    } catch (error) {}
  }
  getUploadPendingSignature() {
    return [hasUploadedResume() ? "uploaded" : "empty", hasUploadedResumeQueryFlag() ? "upload-query" : "no-query", this.getIcimsPrefillSignature()].join("|");
  }
  isSamePendingUploadPage(pending) {
    try {
      const currentUrl = new URL(window.location.href);
      const sourceUrl = new URL(pending.sourceUrl, window.location.href);
      return currentUrl.origin === sourceUrl.origin && currentUrl.pathname === sourceUrl.pathname;
    } catch (error) {
      return false;
    }
  }
  hasUploadRefreshTransition(pending) {
    try {
      const currentUrl = new URL(window.location.href);
      const sourceUrl = new URL(pending.sourceUrl, window.location.href);
      return currentUrl.origin === sourceUrl.origin && currentUrl.pathname === sourceUrl.pathname && (currentUrl.href !== sourceUrl.href || hasUploadedResumeQueryFlag() || this.getUploadPendingSignature() !== pending.sourceUploadSignature);
    } catch (error) {
      return false;
    }
  }
  async resumeAutofillAfterUploadRefresh() {
    const pending = this.readPendingUploadAutofill();
    if (pending && this.isSamePendingUploadPage(pending)) {
      if (!this.hasUploadRefreshTransition(pending)) {
        this.clearPendingUploadAutofill(pending.raw);
        return;
      }
      this.disableUploadResume = pending.disableUploadResume;
      if (pending.resumeInfo) this.resumeInfo = pending.resumeInfo;
      try {
        await this.runAutomaticContinuation(async () => {
          await waitForCondition(() => this.isReadyForSecondPhase(), {
            timeout: 5000,
            interval: 200
          });
          if (!(!this.isSamePendingUploadPage(pending) || Date.now() - pending.startedAt > UPLOAD_PENDING_AUTOFILL_TTL_MS)) {
            this.continueAutofillContext = {
              fromAgent: pending.fromAgent
            };
            this.continuationLastActivityAt = Date.now();
            await this.getExecutionOwner().run(this.getExecutionScope(), true, () => this.runFieldFillPhase(pending.fromAgent));
          }
        }, this.getUploadPhaseProgress());
      } finally {
        this.clearPendingUploadAutofill(pending.raw);
      }
    }
  }
  runAutomaticContinuation(continuation, progress?) {
    return runIcimsContinuation(continuation, message => {
      window.top?.postMessage(message, {
        targetOrigin: "*"
      });
    }, progress);
  }
  getUploadPhaseProgress() {
    return createIcimsUploadProgress(formatRulesForRequest(extractRules()), hasUploadedResume());
  }
  shouldUploadResumeFirst() {
    return shouldUploadIcimsResume({
      disableUploadResume: !!this.disableUploadResume,
      hasResumeSection: hasResumeSection(),
      automaticContinuation: this.automaticContinuation,
      uploadedResume: hasUploadedResume(),
      uploadQueryFlag: hasUploadedResumeQueryFlag(),
      uploadedHere: this.isPageAfterUpload()
    });
  }
  /** 2026-12-14 (resume-upload-policy.ts): whether this page is the one a résumé upload returned to: it shows a résumé
   *  on record and its address carries iCIMS's flag of an upload taken (`isReadyForSecondPhase`: "uploadResume=1",
   *  "resumeSubmitted=1"), or this tab's own upload of the page is still recorded and the page changed since
   *  (`readPendingUploadAutofill`, `hasUploadRefreshTransition`: an upload that came back with iCIMS's error is not
   *  tried again either). A résumé on record from before (a returning candidate's) is still replaced, as before. */
  isPageAfterUpload() {
    if (this.isReadyForSecondPhase()) return true;
    const pending = this.readPendingUploadAutofill();
    return !!pending && this.hasUploadRefreshTransition(pending);
  }
  syncResumeProgress() {
    const resumeInput = document.getElementById?.("PortalProfileFields.Resume_File") as HTMLInputElement;
    const resumeLabel = document.getElementById?.("label_PortalProfileFields.Resume_File");
    const isResumeUploaded = hasUploadedResume();
    if (!isResumeUploaded && !(resumeInput && isVisibleIcimsElement(resumeInput)) && !(resumeLabel && isVisibleIcimsElement(resumeLabel))) return;
    const isRequired = resumeInput?.required === true || [resumeInput, resumeLabel].some(element => element && (element.getAttribute("aria-required") === "true" || element.getAttribute("i_required") === "true" || element.classList.contains("iCIMS_Forms_RequiredField") || element.classList.contains("Field_Required") || !!element.querySelector('[aria-required="true"], [i_required="true"], .Field_Required, .iCIMS_Forms_RequiredField')));
    this.progressTracker.updateFieldRequiredStatus({
      label: "Resume/CV",
      required: isRequired,
      type: "file"
    });
    if (isResumeUploaded) this.progressTracker.updateFilledProgress("Resume/CV");else this.progressTracker.updateMissedProgress("Resume/CV");
  }
  getIcimsPrefillSignature() {
    const fields = Array.from(document.querySelectorAll("input, textarea, select"));
    let filledCount = 0;
    for (const field of fields) if (field instanceof HTMLElement && isVisibleIcimsElement(field)) {
      if (field instanceof HTMLInputElement) {
        if (["hidden", "file", "button", "submit", "radio", "checkbox"].includes(field.type)) continue;
        if (field.value.trim()) filledCount += 1;
        continue;
      }
      if (field instanceof HTMLTextAreaElement) {
        if (field.value.trim()) filledCount += 1;
        continue;
      }
      if (field instanceof HTMLSelectElement && field.value) filledCount += 1;
    }
    return `${getVisibleEmploymentSectionCount()}:${filledCount}`;
  }
  async waitForIcimsPrefillToSettle() {
    let lastSignature = "";
    let stableCount = 0;
    const deadline = Date.now() + 8000;
    while (Date.now() < deadline) {
      const signature = this.getIcimsPrefillSignature();
      if (signature === lastSignature) stableCount += 1;else {
        lastSignature = signature;
        stableCount = 0;
      }
      if (stableCount >= 4) {
        await delay(300);
        return;
      }
      await delay(250);
    }
  }
  async waitForPostUploadTransition(previousUrl, previousSignature) {
    await waitForCondition(() => window.location.href !== previousUrl || hasUploadedResumeQueryFlag() || this.getIcimsPrefillSignature() !== previousSignature, {
      timeout: 8000,
      interval: 250
    });
  }
  async clearRuleValue(rule) {
    if (rule) {
      if (rule.type === FIELD_TYPE.EDUCATION || rule.type === FIELD_TYPE.EMPLOYMENT) {
        for (const child of rule.children ?? []) await this.clearRuleValue(child);
        return;
      }
      if (rule.type === FIELD_TYPE.TEXT && rule.$input) {
        await clearInputField(rule.$input);
        return;
      }
      if (rule.type === FIELD_TYPE.DATE && rule.$input) {
        await clearDateFieldValue(rule.$input);
        return;
      }
      if ((rule.type === FIELD_TYPE.SELECT || rule.type === FIELD_TYPE.SELECT_ORIGINAL) && rule.$input) {
        if (rule.type === FIELD_TYPE.SELECT_ORIGINAL && isIcimsNativeMultiSelect(rule.$input)) return;
        clearSelectField(rule.$input, true);
      }
    }
  }
  async clearRuleValues(rules) {
    for (const rule of rules) if (!(rule.$input?.tagName === "SELECT" && rule.$input.closest(".iCIMS_Forms_SalaryField, .iCIMS_Forms_CurrencyField"))) await this.clearRuleValue(rule);
  }
  async runResumeUploadPhase(fromAgent) {
    const startUrl = window.location.href;
    const startSignature = this.getIcimsPrefillSignature();
    await this.initializeFillForm();
    const uploadProgress = this.getUploadPhaseProgress();
    this.progressTracker.setFieldsRequiredStatus(uploadProgress.fieldRequiredStatus);
    this.syncResumeProgress();
    this.progressTracker.setCurrentField("Resume/CV");
    let pendingRaw = this.savePendingUploadAutofill(fromAgent);
    const uploadState = {
      outcome: "failed"
    };
    try {
      const isUploaded = await uploadResume(this.resumeInfo, () => {}, () => {}, outcome => {
        uploadState.outcome = outcome;
        if (outcome === "navigation-pending" || outcome === "navigating") pendingRaw = this.renewPendingUploadAutofill(pendingRaw);
      });
      if (uploadState.outcome === "navigation-pending" || uploadState.outcome === "navigating") return this.progressTracker.generateFinalProgress();
      if (!isUploaded) {
        this.clearPendingUploadAutofill(pendingRaw);
        return this.runFieldFillPhase(fromAgent);
      }
      await this.waitForPostUploadTransition(startUrl, startSignature);
      await this.waitForIcimsPrefillToSettle();
      const fillResult = await this.runFieldFillPhase(fromAgent);
      this.clearPendingUploadAutofill(pendingRaw);
      return fillResult;
    } catch (error) {
      if (error instanceof CancelledError || uploadState.outcome !== "navigation-pending" && uploadState.outcome !== "navigating") this.clearPendingUploadAutofill(pendingRaw);
      throw error;
    }
  }
  getNavigationButtonText(button) {
    const text = button instanceof HTMLInputElement ? button.value : button.innerText || button.textContent || "";
    const ariaLabel = button.getAttribute("aria-label") ?? "";
    return (text || ariaLabel).trim().toLowerCase();
  }
  getCurrentStepText() {
    const stepTextNode = getFirstOrderedNode(".//div[contains(@class, 'iCIMS_PageStepText')]");
    return (stepTextNode?.textContent || "").trim().toLowerCase();
  }
  isFinalNavigationStep() {
    if (isIcimsAssessmentPage(document.URL) && getIcimsAssessmentContinueButton(document, isVisibleIcimsElement)) return false;
    const stepText = this.getCurrentStepText();
    if (/\/(?:review|submit|complete|completed|confirmation|finish|success|thank-you)\/?$/i.test(window.location.pathname) || stepText.includes("submit") || stepText.includes("review") || stepText.includes("complete") || stepText.includes("confirmation") || stepText.includes("finish")) return true;
    const steps = Array.from(document.querySelectorAll('li[id^="Step_"]'));
    const currentStepIndex = steps.findIndex(step => step.classList.contains("iCIMS_Steps_Current") || /current step/i.test(step.getAttribute("title") || "") || /current step/i.test(step.querySelector(".iCIMS_Steps_Content")?.getAttribute("title") || ""));
    if (currentStepIndex < 0) return false;
    if (steps.slice(currentStepIndex + 1).some(laterStep => laterStep.id === "Step_assessmentsStep" || /\bAssessments\b/i.test(laterStep.textContent || ""))) return getIcimsWizardNavigationState(document) !== "continue";
    if (currentStepIndex < steps.length - 1) return false;
    const stepCountMatch = stepText.match(/\(\s*(\d+)\s*\/\s*(\d+)\s*\)/);
    return !(stepCountMatch && Number.isInteger(Number(stepCountMatch[1])) && Number.isInteger(Number(stepCountMatch[2])) && Number(stepCountMatch[1]) >= 1 && Number(stepCountMatch[1]) < Number(stepCountMatch[2]));
  }
  isSubmitNavigationButton(button) {
    const buttonText = this.getNavigationButtonText(button);
    return buttonText === "submit" || buttonText === "submit profile" || buttonText === "apply" || buttonText.includes("submit");
  }
  isContinueNavigationButton(button) {
    if (this.isFinalNavigationStep() || isIcimsNonForwardControl(button)) return false;
    if (getIcimsStandaloneProfileButton(document) === button) return true;
    const buttonText = this.getNavigationButtonText(button);
    if (button instanceof HTMLInputElement && button.name === "icims_submit" && buttonText === "submit" || button instanceof HTMLInputElement && button.id === "cp_form_submit_i" && button.name === "profileButton" && buttonText === "submit") return true;
    const stepText = this.getCurrentStepText();
    return stepText ? hasIcimsForwardControlIntent(button) : !this.isSubmitNavigationButton(button) && hasIcimsForwardControlIntent(button);
  }
  getActiveContinueButton() {
    if (isIcimsAssessmentPage(document.URL)) return getIcimsAssessmentContinueButton(document, isVisibleIcimsElement);
    const submitButtons = Array.from(document.querySelectorAll<HTMLInputElement | HTMLButtonElement>('input[type="submit"], button[type="submit"]'));
    const continueButtons = submitButtons.filter(button => !!isVisibleIcimsElement(button) && !button.disabled && button.getAttribute("aria-disabled") !== "true" && this.isContinueNavigationButton(button));
    return continueButtons[0] ?? null;
  }
  getSupportedChildIframes() {
    const iframes = Array.from(document.getElementsByTagName("iframe"));
    const supportedIframes = iframes.filter(iframe => {
      if (!iframe.contentWindow || !iframe.src) return false;
      try {
        return isIcimsChildFrame(iframe.src) && checkSupportIframeSrc(iframe.src);
      } catch (error) {
        return false;
      }
    });
    return supportedIframes;
  }
  async forwardAutofillToChildIframe(fromAgent, onForwarded) {
    const iframes = this.getSupportedChildIframes();
    const childIframe = iframes[iframes.length - 1];
    if (!childIframe?.contentWindow) return null;
    const isChildReady = await waitForIcimsChildReady(childIframe.contentWindow, window.top ?? window, childIframe.src, IFRAME_EVENTS.REQUEST_IFRAME_LOADED, IFRAME_EVENTS.IFRAME_LOADED);
    if (!isChildReady || !childIframe.isConnected) return null;
    const childResultWaiter = waitForIcimsChildAutofillResult(window.top ?? window, childIframe.contentWindow, new URL(childIframe.src).origin);
    onForwarded();
    try {
      childIframe.contentWindow.postMessage(cleanObject({
        type: IFRAME_EVENTS.UPDATE_IFRAME_DATA,
        data: {
          resumeInfo: this.resumeInfo,
          disableUploadResume: this.disableUploadResume,
          token: this.token
        },
        url: childIframe.src
      }), {
        targetOrigin: "*"
      });
      childIframe.contentWindow.postMessage(cleanObject({
        type: IFRAME_EVENTS.EXECUTE_IFRAME_FUNCTION,
        data: {
          fromAgent,
          timestamp: Date.now()
        },
        url: childIframe.src
      }), {
        targetOrigin: "*"
      });
      return await childResultWaiter.result;
    } finally {
      childResultWaiter.cancel();
    }
  }
  forwardContinueToChildIframe(fromAgent) {
    const iframes = this.getSupportedChildIframes();
    const childIframe = iframes[iframes.length - 1];
    return !!childIframe?.contentWindow && (childIframe.contentWindow.postMessage(cleanObject({
      type: CONTINUE_REQUEST_MESSAGE_TYPE,
      data: {
        fromAgent,
        timestamp: Date.now()
      },
      url: childIframe.src
    }), {
      targetOrigin: "*"
    }), true);
  }
  async runFieldFillPhase(fromAgent = false) {
    let finalizeReason;
    this.stopSignatureProgress?.();
    this.stopSignatureProgress = null;
    this.stopDependentProgress?.();
    this.stopDependentProgress = null;
    this.stopCredentialProgress?.();
    this.stopCredentialProgress = null;
    this.stopSsnProgress?.();
    this.stopSsnProgress = null;
    this.navigationTracking.startRun();
    this.educationTraceRunId = null;
    this.educationClientSearchLedger = [];
    let isForwardedToChild = false;
    let autofillCountry = "";
    let profileState = "";
    await this.initializeFillForm();
    try {
      if (this.isReadyForSecondPhase()) await this.waitForIcimsPrefillToSettle();
      const autofillInfo = await useAutofillInfoStore.getState().fetchAutofillInfo(true);
      const emailEntryProgress = await fillIcimsEmailEntry({
        info: autofillInfo,
        writeValue: fillDefaultInputField
      });
      const credentials = await loadIcimsCreateLoginCredentials(autofillInfo);
      const createLoginResult = await fillIcimsCreateLoginCredentials({
        ...credentials,
        overwritePassword: true
      });
      console.info(`[IcimsCreateLogin] ${JSON.stringify({
        foundSection: createLoginResult.foundSection,
        foundRoleCount: createLoginResult.foundRoles.length,
        filledRoleCount: createLoginResult.filledRoles.length,
        skippedExistingRoleCount: createLoginResult.skippedExistingRoles.length,
        rejectedRoleCount: createLoginResult.rejectedRoles.length
      })}`);
      const entryProgressList = [...(emailEntryProgress ? [emailEntryProgress] : []), ...getIcimsCreateLoginProgress(!!credentials.password)];
      if (entryProgressList.length) {
        for (const entryProgress of (this.progressTracker.setFieldsRequiredStatus(entryProgressList.map(({
          filled: _filled,
          ...requiredStatus
        }) => requiredStatus)), entryProgressList)) if (entryProgress.filled) this.progressTracker.updateFilledProgress(entryProgress.label);else this.progressTracker.updateMissedProgress(entryProgress.label);
        this.progressTracker.syncProgress();
      }
      autofillCountry = resolveIcimsAutofillCountry(autofillInfo);
      profileState = String(autofillInfo?.location?.state ?? autofillInfo?.state ?? "").trim();
      if (autofillCountry) {
        const previousCountryText = getSelectedIcimsCountryText();
        const stateOptionsSignature = getIcimsStateProvinceOptionsSignature();
        let isCountryFilled = false;
        this.taskQueue.add(async () => {
          isCountryFilled = await fillCountry(autofillCountry);
        });
        await this.taskQueue.run();
        const currentCountryText = getSelectedIcimsCountryText();
        if (isCountryFilled && previousCountryText.toLowerCase() !== currentCountryText.toLowerCase()) await waitForIcimsStateProvinceOptionsRefresh(stateOptionsSignature);
      }
      const certifyField = autoSelectCertifyField();
      let rules = await this.extractAndPrepareFormRules();
      const fieldsRequiredStatus: any[] = certifyField ? [certifyField] : [];
      const ssnGroups = getIcimsSsnGroups();
      ssnGroups.forEach((ssnGroup, groupIndex) => {
        fillIcimsSsn(ssnGroup, autofillInfo);
        fieldsRequiredStatus.push({
          label: groupIndex ? `${ICIMS_SSN_LABEL} (${groupIndex + 1})` : ICIMS_SSN_LABEL,
          required: ssnGroup.some((ssnInput: HTMLInputElement) => ssnInput.required || ssnInput.getAttribute("aria-required") === "true" || ssnInput.getAttribute("i_required") === "true")
        });
      });
      const contactEmailProgressList = [];
      const remainingRules = [];
      for (const rule of rules) {
        const contactEmailProgress = await fillIcimsProfileContactEmail({
          rule,
          info: autofillInfo,
          writeValue: fillDefaultInputField
        });
        if (contactEmailProgress) {
          contactEmailProgressList.push(contactEmailProgress);
          fieldsRequiredStatus.push({
            label: rule.label,
            required: rule.required ?? null,
            type: rule.type,
            options: rule.options
          });
        } else remainingRules.push(rule);
      }
      rules = remainingRules;
      if (emailEntryProgress) {
        const {
          filled: _emailFilled,
          ...emailRequiredStatus
        } = emailEntryProgress;
        fieldsRequiredStatus.push(emailRequiredStatus);
      }
      const syncEntryProgress = () => {
        for (const emailProgress of (this.stopSsnProgress?.(), this.stopSsnProgress = watchIcimsSsnProgress(ssnGroups, (ssnLabel, isFilled) => {
          if (isFilled) this.progressTracker.updateFilledProgress(ssnLabel);else this.progressTracker.updateMissedProgress(ssnLabel);
          this.progressTracker.syncProgress();
        }), contactEmailProgressList)) if (emailProgress.filled) this.progressTracker.updateFilledProgress(emailProgress.label);else this.progressTracker.updateMissedProgress(emailProgress.label);
        if (emailEntryProgress) if (emailEntryProgress.filled) this.progressTracker.updateFilledProgress(emailEntryProgress.label);else this.progressTracker.updateMissedProgress(emailEntryProgress.label);
      };
      fieldsRequiredStatus.push(...getIcimsCreateLoginProgress(!!credentials.password).map(({
        filled: _loginFilled,
        ...loginRequiredStatus
      }) => loginRequiredStatus));
      if (rules.length === 0) {
        await fillSignatureCheckboxes();
        if (fieldsRequiredStatus.length) {
          this.progressTracker.setFieldsRequiredStatus(fieldsRequiredStatus);
          syncEntryProgress();
          if (certifyField?.filled) this.progressTracker.updateFilledProgress(certifyField.label);else if (certifyField) this.progressTracker.updateMissedProgress(certifyField.label);
        }
        if (createLoginResult.foundSection) this.watchCredentialProgress(autofillInfo, !!credentials.password);
        this.stopSignatureProgress = bindIcimsSignatureProgress(this.progressTracker);
        this.syncResumeProgress();
        const childResult = await this.forwardAutofillToChildIframe(fromAgent, () => {
          isForwardedToChild = true;
        });
        return childResult ?? this.progressTracker.generateFinalProgress();
      }
      const seenSectionTypes = new Set();
      let employmentLabel = "Employment";
      for (const formRule of rules) {
        const ruleType = formRule.type;
        if (ruleType === FIELD_TYPE.EDUCATION || ruleType === FIELD_TYPE.EMPLOYMENT) {
          const typeKey = String(ruleType);
          if (seenSectionTypes.has(typeKey)) continue;
          seenSectionTypes.add(typeKey);
        }
        if (ruleType === FIELD_TYPE.EMPLOYMENT) {
          const firstOption = Array.isArray(formRule.options) ? formRule.options[0] : null;
          employmentLabel = typeof firstOption === "object" && firstOption?.label ? firstOption.label : formRule.label;
          fieldsRequiredStatus.push({
            label: employmentLabel,
            required: formRule.required ?? null,
            options: formRule.options,
            type: formRule.type
          });
          continue;
        }
        if (ruleType === FIELD_TYPE.SECTION && Array.isArray(formRule.children)) {
          for (const sectionChild of formRule.children) fieldsRequiredStatus.push({
            label: sectionChild.label,
            required: sectionChild.required ?? null,
            options: sectionChild.options,
            type: sectionChild.type
          });
          continue;
        }
        fieldsRequiredStatus.push({
          label: formRule.label,
          required: formRule.required ?? null,
          options: formRule.options,
          type: formRule.type
        });
      }
      this.progressTracker.setFieldsRequiredStatus(fieldsRequiredStatus);
      syncEntryProgress();
      if (createLoginResult.foundSection) this.watchCredentialProgress(autofillInfo, !!credentials.password);
      this.syncResumeProgress();
      if (certifyField) if (certifyField.filled) this.progressTracker.updateFilledProgress(certifyField.label);else this.progressTracker.updateMissedProgress(certifyField.label);
      const fetchStatus = await this.fetchFormAnswers(rules, fromAgent);
      if (typeof fetchStatus === "string") {
        if (fetchStatus === "402") finalizeReason = "credit_blocked_before_answers";
        return fetchStatus;
      }
      applyIcimsEducationProfileRawFallback(this.answer, autofillInfo);
      applyIcimsStateProvinceFallback(this.answer, profileState);
      applyIcimsPhoneCountryFallback(this.answer, autofillInfo);
      window.top?.postMessage(cleanObject({
        type: MESSAGE_EVENTS.agentStartFillingFields
      }), {
        targetOrigin: "*"
      });
      this.syncResumeProgress();
      const flatRules = rules.reduce((flattenedRules, rule) => {
        if (!(rule.type === FIELD_TYPE.EDUCATION || rule.type === FIELD_TYPE.EMPLOYMENT)) if (rule.type === FIELD_TYPE.SECTION && Array.isArray(rule.children)) flattenedRules.push(...rule.children);else flattenedRules.push(rule);
        return flattenedRules;
      }, []);
      const countryRule = flatRules.find(flatRule => (flatRule.type === FIELD_TYPE.SELECT || flatRule.type === FIELD_TYPE.SELECT_ORIGINAL) && /^country$/i.test(flatRule.label));
      const nonCountryRules = flatRules.filter(candidateRule => candidateRule !== countryRule);
      const {
        fill: sourceFillRules,
        preserved: sourcePreservedRules
      } = partitionIcimsSourceRefillRules(getIcimsRegularRulesForFill(nonCountryRules), this.answer.regular ?? {});
      const {
        fill: fillRules,
        preserved: textPreservedRules
      } = partitionIcimsTextRefillRules(sourceFillRules, this.answer.regular ?? {});
      for (const preservedRule of [...sourcePreservedRules, ...textPreservedRules]) this.progressTracker.updateFilledProgress(preservedRule.label);
      const addressCountry = resolveIcimsAddressCountry(this.answer, autofillInfo);
      await this.clearRuleValues(fillRules);
      if (countryRule) {
        const selectedCountryText = getSelectedIcimsCountryText(countryRule.$input);
        const optionsSignature = getIcimsStateProvinceOptionsSignature();
        const isAddressCountryFilled = !!addressCountry && (await fillCountry(addressCountry, countryRule.$input));
        if (isAddressCountryFilled && selectedCountryText.toLowerCase() !== getSelectedIcimsCountryText(countryRule.$input).toLowerCase()) await waitForIcimsStateProvinceOptionsRefresh(optionsSignature);
        if (isAddressCountryFilled) this.progressTracker.updateFilledProgress("Country");else this.progressTracker.updateMissedProgress("Country");
      }
      const regularOperations = getRegularOperations(fillRules, this.answer.regular, this.operationConfig);
      for (const operation of (console.info(`[IcimsAddressDebug] regular fill queued ${JSON.stringify({
        addressRules: getIcimsAddressRuleDiagnostics(rules),
        addressLikeRegularKeyCount: countAddressAnswerKeys(this.answer),
        totalRegularOperationCount: regularOperations.length
      })}`), regularOperations)) this.taskQueue.add(operation);
      for (const nonCountryRule of (await this.taskQueue.run(), nonCountryRules)) if (nonCountryRule.type === FIELD_TYPE.SELECT_ORIGINAL && isIcimsNativeMultiSelect(nonCountryRule.$input) && hasIcimsCommittedNativeMultiSelect(nonCountryRule.$input)) this.progressTracker.updateFilledProgress(nonCountryRule.label);
      const preservedRules = nonCountryRules.filter(regularRule => !fillRules.includes(regularRule));
      if (preservedRules.length > 0) for (const addressTypeRule of getIcimsPreservedAddressTypeRules(preservedRules)) this.progressTracker.updateFilledProgress(addressTypeRule.label);
      console.info(`[IcimsAddressDebug] regular fill completed ${JSON.stringify({
        dom: getAddressCollectionStats()
      })}`);
      await fillSignatureCheckboxes();
      const comboRules = await this.runComboQuestionAutofillIfNeeded(rules, fromAgent);
      if (typeof comboRules === "string") return comboRules;
      rules = comboRules;
      const educationRecords = scopeIcimsEducationRecords(this.answer.education ?? [], getEducationRules(), getEducationSectionContainer()?.textContent || "");
      console.info(`[IcimsEducationDebug] ${JSON.stringify({
        stage: "before-fill",
        answerRows: this.answer.education?.length ?? 0,
        scopedRows: educationRecords.length,
        extractedRows: getEducationRules().length,
        visibleRows: getVisibleEducationSectionCount(),
        fields: getEducationRules().map(educationRule => educationRule.children?.map(educationChild => ({
          label: educationChild.label,
          type: educationChild.type,
          clientSearch: classifyIcimsEducationClientSearchRule(educationChild)
        }))),
        rawPresence: educationRecords.map(educationRecord => ({
          school: !!getIcimsEducationOriginalAnswer("school", educationRecord),
          major: !!getIcimsEducationOriginalAnswer("major", educationRecord)
        }))
      })}`);
      this.educationClientSearchLedger = [];
      if (educationRecords.length > 0) {
        const educationResult = await fillIcimsEducationRows(educationRecords, {
          syncEducationSections,
          getEducationRules,
          getVisibleEducationSectionCount,
          clearRuleValues: rulesToClear => this.clearRuleValues(rulesToClear),
          operationConfig: this.operationConfig,
          transformRecordByRule: (educationFieldRule, record) => this.filterSectionRecordForEndDateRule(educationFieldRule, record, "education"),
          fillClientSearchField: fillIcimsEducationClientSearchField,
          clientSearchDeps: defaultClientSearchDeps,
          updateFilledProgress: filledLabel => this.progressTracker.updateFilledProgress(filledLabel),
          updateMissedProgress: missedLabel => this.progressTracker.updateMissedProgress(missedLabel),
          onSectionResultChanged: this.progressTracker.updateSectionResult,
          updateRequiredProgress: (label, required) => this.progressTracker.replaceFieldRequiredStatus({
            label,
            required
          })
        });
        this.educationClientSearchLedger = educationResult.ledger;
      }
      const workExperiences = this.answer.workExperience ?? [];
      if (workExperiences.length > 0) {
        let employmentSectionResult;
        await syncEmploymentSections(workExperiences.length);
        getVisibleEmploymentSectionCount();
        const experienceRules = getExperienceRules();
        setSectionResultFocusRules("employment", experienceRules);
        const rowCount = Math.min(workExperiences.length, experienceRules.length);
        await this.clearRuleValues(experienceRules.slice(0, rowCount));
        let wasSkipped = false;
        const sectionReporter = createSectionResultReporter("employment", {
          onSectionResultChanged: sectionResult => {
            employmentSectionResult = sectionResult;
            this.progressTracker.updateSectionResult(sectionResult);
          }
        });
        sectionReporter.setLabel(employmentLabel);
        for (let i = 0; i < rowCount; i++) {
          const experienceRule = experienceRules[i];
          if (!experienceRule) continue;
          const experienceRecord = workExperiences[i];
          const childRules = experienceRule.children ?? [];
          const row = sectionReporter.ensureRow(i, experienceRecord);
          sectionReporter.emit();
          this.taskQueue.add(async () => {
            for (const childRule of childRules) {
              let filteredRecord = experienceRecord;
              try {
                filteredRecord = this.filterSectionRecordForEndDateRule(childRule, experienceRecord, "employment");
                const fieldHandler = this.operationConfig[childRule.type];
                const fillResult = !!fieldHandler && (await fieldHandler(childRule, filteredRecord, false));
                const answerText = findAnswerText(childRule.label, filteredRecord);
                const isMissed = fillResult === false || !answerText;
                sectionReporter.updateRow(row, filteredRecord);
                sectionReporter.updateField(row, childRule.label, answerText, isMissed ? "missed" : "filled", childRule.required);
                sectionReporter.emit();
              } catch (error) {
                if (error instanceof CancelledError) throw error;
                const isSkipped = error instanceof SkippedError;
                sectionReporter.updateField(row, childRule.label, findAnswerText(childRule.label, filteredRecord), isSkipped ? "skipped" : "missed", childRule.required);
                sectionReporter.emit();
                if (isSkipped) {
                  wasSkipped = true;
                  return;
                }
              }
            }
          });
          await this.taskQueue.run();
          if (wasSkipped) break;
        }
        const visibleEmploymentCount = getVisibleEmploymentSectionCount();
        const employmentProgress = getIcimsSectionProgress(employmentSectionResult, getExperienceRules(), workExperiences.length, visibleEmploymentCount);
        if (employmentProgress.result) {
          this.progressTracker.updateSectionResult(employmentProgress.result);
          this.progressTracker.replaceFieldRequiredStatus?.({
            label: employmentLabel,
            required: employmentProgress.required
          });
        }
        if (employmentProgress.filled) this.progressTracker.updateFilledProgress(employmentLabel);else this.progressTracker.updateMissedProgress(employmentLabel);
      }
      for (const sectionResult of (await this.taskQueue.run(), await this.fillCoverLetterFields(), this.progressTracker.fieldStatus.sectionResults ?? [])) {
        const sectionRules = sectionResult.type === "education" ? getEducationRules() : getExperienceRules();
        const sectionProgress = getIcimsSectionProgress(sectionResult, sectionRules, sectionResult.type === "education" ? educationRecords.length : workExperiences.length, sectionResult.type === "education" ? getVisibleEducationSectionCount() : getVisibleEmploymentSectionCount());
        if (sectionProgress.result) this.progressTracker.updateSectionResult(sectionProgress.result);
        this.progressTracker.replaceFieldRequiredStatus({
          label: sectionResult.label,
          required: sectionProgress.required
        });
        if (sectionProgress.filled) this.progressTracker.updateFilledProgress(sectionResult.label);else this.progressTracker.updateMissedProgress(sectionResult.label);
      }
      reconcileIcimsSectionOwnedProgress(this.progressTracker, extractRules());
      reconcileIcimsNativeFieldProgress(formatRulesForRequest(extractRules()), this.progressTracker);
      this.watchCommittedFieldProgress(educationRecords.length, workExperiences.length);
      this.stopDependentProgress = bindIcimsDependentProgress(rules, () => formatRulesForRequest(extractRules()), this.progressTracker);
      this.stopSignatureProgress = bindIcimsSignatureProgress(this.progressTracker);
      await this.bindSubmitButtonTracking(rules);
    } catch (error) {
      if (error instanceof CancelledError || isForwardedToChild) throw error;
      try {
        reconcileIcimsNativeFieldProgress(formatRulesForRequest(extractRules()), this.progressTracker);
        this.watchCommittedFieldProgress(this.answer?.education?.length ?? 0, this.answer?.workExperience?.length ?? 0);
      } catch {}
    } finally {
      if (!isForwardedToChild) await this.finalizeFillForm(finalizeReason);
    }
    return this.progressTracker.generateFinalProgress();
  }
  async doFillForm(fromAgent = false) {
    if (getIcimsAuthPageMode(window.location.href)) return this.fillIdentityForm();
    if (!this.automaticContinuation) await sendToBackground({
      name: "icimsTabContinuation",
      body: {
        action: "cancel"
      }
    }).catch(() => null);
    this.continueAutofillContext = {
      fromAgent
    };
    this.continuationLastActivityAt = Date.now();
    const brandedJob = readIcimsBrandedJob(document);
    if (!this.automaticContinuation && (brandedJob || icimsApplicationIdentity(window.location.href))) {
      const authResponse = await sendToBackground({
        name: "icimsAuthContinuation",
        body: {
          action: "begin",
          destinationUrl: brandedJob?.applyUrl,
          context: {
            fromAgent,
            disableUploadResume: !!this.disableUploadResume,
            resumeInfo: this.resumeInfo
          }
        }
      }).catch(() => null);
      console.info(`[IcimsAuth] ${JSON.stringify({
        reason: authResponse?.success ? "intent-saved" : "intent-not-saved"
      })}`);
      checkpoint();
    }
    if (proceedIcimsJobDetailToApply(document, () => {
      try {
        saveIcimsJobDetailAutofill(window.sessionStorage, window.location.href, {
          fromAgent,
          disableUploadResume: !!this.disableUploadResume,
          resumeInfo: this.resumeInfo
        });
      } catch {
        console.info('[IcimsJobDetailContinuation] {"reason":"storage-unavailable"}');
      }
    })) return this.progressTracker.generateFinalProgress();
    try {
      clearIcimsJobDetailAutofill(window.sessionStorage);
    } catch {}
    return (this.stopSsnProgress?.(), this.stopSsnProgress = null, this.navigationTracking.startRun(), this.stopSignatureProgress?.(), this.stopSignatureProgress = null, this.stopDependentProgress?.(), this.stopDependentProgress = null, this.shouldUploadResumeFirst()) ? this.runResumeUploadPhase(fromAgent) : this.runFieldFillPhase(fromAgent);
  }
  submitApplication() {
    if (this.isFinalNavigationStep()) return;
    const submitButton = getFirstOrderedNode(".//input[@type='submit' and @value=\"Submit Profile\"]") as HTMLInputElement;
    if (submitButton && !isIcimsNonForwardControl(submitButton) && isVisibleIcimsElement(submitButton) && !submitButton.matches?.(':disabled, [aria-disabled="true"]')) submitButton.click();
  }
}

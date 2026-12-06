var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "fillIcimsEducationRows", () => fillIcimsEducationRows),
  parcelHelpers.export(exports, "Icims", () => Icims);
var _validationRelay = require("./validation-relay"),
  _childAutofillResult = require("./child-autofill-result"),
  _validationProgress = require("./validation-progress"),
  _signatureProgress = require("./signature-progress"),
  _navigationControls = require("./navigation-controls"),
  _fieldFocus = require("./field-focus"),
  _dependentProgress = require("./dependent-progress"),
  _ssn = require("./ssn"),
  _educationScope = require("./education-scope"),
  _manualProgress = require("./manual-progress"),
  _committedProgress = require("./committed-progress"),
  _assessmentNavigation = require("./assessment-navigation"),
  _refill = require("./refill"),
  _optionalInapplicable = require("./optional-inapplicable"),
  _source = require("./source"),
  _emailEntry = require("./email-entry"),
  _input = require("~contents/crawler/utils/input"),
  _accountFlow = require("~contents/pre-autofill-flow/account-flow"),
  _icimsAuth = require("~core/icims-auth"),
  _icimsBranded = require("~core/icims-branded"),
  _auth = require("./auth"),
  _autofillFieldReporting = require("~utils/autofill-field-reporting"),
  _gpa = require("./gpa"),
  _sectionProgress = require("./section-progress"),
  _messaging = require("@plasmohq/messaging"),
  _track = require("~contents/methods/track"),
  _answer = require("~contents/methods/answer"),
  _cancellation = require("~contents/methods/cancellation"),
  _observer = require("~contents/methods/observer"),
  _dom = require("~core/dom"),
  _enums = require("~core/enums"),
  _utils = require("~core/utils"),
  _childFrame = require("./child-frame"),
  _xpath = require("~core/xpath"),
  _enums2 = require("~enums"),
  _autofillInfo = require("~store/autofillInfo"),
  _url = require("~store/url"),
  _delay = require("~utils/delay"),
  _starRating = require("~utils/starRating"),
  _string = require("~utils/string"),
  _autofillAnswerPairTracking = require("../autofill-answer-pair-tracking"),
  _atsJobApplied = require("../ats-job-applied"),
  _baseFiller = require("../base-filler"),
  _educationItemTrace = require("../education-item-trace"),
  _jobDetailEntry = require("./job-detail-entry"),
  _jobDetailContinuation = require("./job-detail-continuation"),
  _continueAutofill = require("./continue-autofill"),
  _educationClientSearch = require("./education-client-search"),
  _answer2 = require("./answer"),
  _clientSearchWidget = require("./client-search-widget"),
  _createLogin = require("./create-login"),
  _operations = require("./operations"),
  _uploadProgress = require("./upload-progress"),
  _continuationLifecycle = require("./continuation-lifecycle"),
  _executionOwner = require("./execution-owner"),
  _submissionRequest = require("./submission-request"),
  _nativeMultiselect = require("./native-multiselect"),
  _resumeUploadPolicy = require("./resume-upload-policy"),
  _finalSubmission = require("./final-submission"),
  _addressCountry = require("./address-country"),
  _rules = require("./rules"),
  _submitTracking = require("./submit-tracking"),
  _utils2 = require("./utils");
let UPLOAD_PENDING_AUTOFILL_KEY = "tailorit:icims:upload-pending-autofill",
  UPLOAD_PENDING_AUTOFILL_TTL_MS = 3e4,
  CONTINUE_REQUEST_MESSAGE_TYPE = "tailorit:icims:continue-request",
  ADDRESS_FIELD_PATTERN = /(?:address|city|zip|postal|country|state|province|county)/i;
function getAddressCollectionStats() {
  let addressCollections = Array.from(document.querySelectorAll("fieldset.iCIMS_CollectionGroup"))
      .filter(fieldset => /^addresses?\b/i.test(fieldset.querySelector("legend")?.textContent?.replace(/\s+/g, " ").trim() ?? "")),
    addressControls = addressCollections.flatMap(collection => Array.from(collection.querySelectorAll("input, textarea, select"))
      .filter(control => control.id.includes("Address") && !(control instanceof HTMLInputElement && "hidden" === control.type)));
  return {
    collectionCount: addressCollections.length,
    rowCount: addressCollections.reduce(
      (rowTotal, addressCollection) => rowTotal + addressCollection.querySelectorAll(".iCIMS_TableRow").length,
      0
    ),
    controlCount: addressControls.length,
    emptyControlCount: addressControls.filter(addressControl => !addressControl.value.trim()).length
  }
}
function countAddressAnswerKeys(answers) {
  return Object.keys(answers?.regular ?? {}).filter(answerKey => ADDRESS_FIELD_PATTERN.test(answerKey)).length
}
let defaultClientSearchDeps = {
  requestStep: async stepRequest => await (0, _messaging.sendToBackground)({ name: "resolveAutofillClientSearchStep", body: stepRequest }),
  captureCandidates: _clientSearchWidget.captureIcimsProfileOptionsCandidates,
  commitCandidate: _clientSearchWidget.commitExactIcimsProfileOptionCandidate,
  clearSelect: _clientSearchWidget.clearIcimsSearchSelectAndVerify,
  resolveSchoolCompanionInput: _operations.resolveIcimsSchoolCompanionInput,
  fillCompanionInput: async(companionInput, text) => {
    await (0, _operations.fillInputTextField)(companionInput, text)
  }
};
function findAnswerText(label, record) {
  try {
    let answerValue = (0, _answer.findValueInRecord)(label, record);
    return Array.isArray(answerValue) ? answerValue.join(", ") : answerValue
  } catch {
    return
  }
}
async function fillIcimsEducationRows(educationRecords, deps) {
  let sectionResult,
    educationRules = [],
    visibleSectionCount = 0,
    rowCount = 0,
    ledger = [],
    isSkipped = false,
    reporter = (0, _answer.createSectionResultReporter)("education", {
      onSectionResultChanged: changedResult => {
        sectionResult = changedResult,
          deps.onSectionResultChanged?.(changedResult)
      }
    });
  reporter.setLabel("Education"),
    (0, _cancellation.updateCurrentField)("Education");
  try {
    await (0, _cancellation.withSkip)(async() => {
      (0, _cancellation.checkpoint)(),
        await deps.syncEducationSections(educationRecords.length),
        (0, _cancellation.checkpoint)()
    }),
      educationRules = deps.getEducationRules(),
      (0, _dom.setSectionResultFocusRules)("education", educationRules),
      visibleSectionCount = deps.getVisibleEducationSectionCount(),
      rowCount = Math.min(educationRecords.length, educationRules.length),
      await (0, _cancellation.withSkip)(async() => {
        (0, _cancellation.checkpoint)(),
          await deps.clearRuleValues(educationRules.slice(0, rowCount)),
          (0, _cancellation.checkpoint)()
      });
    rowLoop: for (let rowIndex = 0; rowIndex < rowCount; rowIndex += 1) {
      let rowRule = educationRules[rowIndex],
        educationRecord = educationRecords[rowIndex];
      if (!rowRule || !educationRecord) continue;
      let row = reporter.ensureRow(rowIndex, educationRecord);
      reporter.emit();
      let sortedChildRules = [...rowRule.children ?? []].sort((ruleA, ruleB) => {
        let getRulePriority = rule => {
          let searchType = (0,
            _educationClientSearch.classifyIcimsEducationClientSearchRule)(rule);
          return "school" === searchType ? 0 : "major" === searchType ? 1 : 2
        };
        return getRulePriority(ruleA) - getRulePriority(ruleB)
      });
      for (let childRule of sortedChildRules) {
        (0, _cancellation.checkpoint)();
        let fieldType = (0,
          _educationClientSearch.classifyIcimsEducationClientSearchRule)(childRule);
        if (fieldType) {
          let originalAnswer = (0, _educationClientSearch.getIcimsEducationOriginalAnswer)(fieldType, educationRecord);
          if (!originalAnswer) {
            reporter.updateField(row, childRule.label, undefined, "missed", childRule.required),
              reporter.emit();
            continue
          }
          try {
            let outcome = await (0, _cancellation.withSkip)(() => deps.fillClientSearchField(childRule, educationRecord, rowIndex, deps.clientSearchDeps));
            ledger.push(outcome),
              reporter.updateRow(row, educationRecord),
              reporter.updateField(
                row,
                childRule.label,
                originalAnswer,
                outcome.success ? "filled" : "missed",
                childRule.required
              ),
              reporter.emit(),
              outcome.success
                || console.warn(
                  "[AutofillClientSearch] Education field outcome",
                  JSON.stringify({
                    rowIndex: rowIndex,
                    fieldType: fieldType,
                    actions: outcome.actions,
                    roundCandidateCounts: outcome.rounds.map(round => round.candidateCount),
                    failureReason: outcome.failureReason ?? null
                  })
                )
          } catch (error) {
            if (error instanceof _cancellation.CancelledError) throw error;
            if (error instanceof _cancellation.SkippedError) {
              reporter.updateRow(row, educationRecord),
                reporter.updateField(row, childRule.label, originalAnswer, "skipped", childRule.required),
                reporter.emit(),
                isSkipped = true;
              break rowLoop
            }
            ledger.push({
              rowIndex: rowIndex,
              fieldType: fieldType,
              attempted: true,
              success: false,
              actions: [],
              rounds: [],
              failureReason: "orchestration-error"
            }),
              reporter.updateRow(row, educationRecord),
              reporter.updateField(row, childRule.label, originalAnswer, "missed", childRule.required),
              reporter.emit()
          }
          continue
        }
        try {
          let operationResult = await (0, _cancellation.withSkip)(async() => {
              let transformedRecord = await deps.transformRecordByRule(childRule, educationRecord);
              educationRecord = transformedRecord,
                (0, _cancellation.checkpoint)();
              let operation = deps.operationConfig[childRule.type];
              return !!operation && await operation(childRule, transformedRecord, false)
            }),
            answerText = findAnswerText(childRule.label, educationRecord);
          reporter.updateRow(row, educationRecord),
            reporter.updateField(
              row,
              childRule.label,
              answerText,
              false !== operationResult && answerText ? "filled" : "missed",
              childRule.required
            ),
            reporter.emit()
        } catch (error) {
          if (error instanceof _cancellation.CancelledError) throw error;
          if (error instanceof _cancellation.SkippedError) {
            reporter.updateRow(row, educationRecord),
              reporter.updateField(
                row,
                childRule.label,
                findAnswerText(childRule.label, educationRecord),
                "skipped",
                childRule.required
              ),
              reporter.emit(),
              isSkipped = true;
            break rowLoop
          }
          reporter.updateRow(row, educationRecord),
            reporter.updateField(
              row,
              childRule.label,
              findAnswerText(childRule.label, educationRecord),
              "missed",
              childRule.required
            ),
            reporter.emit()
        }
      }
    }
  } catch (error) {
    if (error instanceof _cancellation.CancelledError) throw error;
    if (error instanceof _cancellation.SkippedError) isSkipped = true;
    else throw error
  } finally {
    (0, _cancellation.updateCurrentField)(null)
  }
  let finalRules = sectionResult ? deps.getEducationRules() : educationRules,
    sectionProgress = (0, _sectionProgress.getIcimsSectionProgress)(
      sectionResult,
      finalRules,
      educationRecords.length,
      sectionResult ? deps.getVisibleEducationSectionCount() : visibleSectionCount
    );
  sectionProgress.result
    && (deps.onSectionResultChanged?.(sectionProgress.result),
      deps.updateRequiredProgress?.("Education", sectionProgress.required));
  let isFilled = sectionProgress.filled;
  return isFilled ? deps.updateFilledProgress("Education") : deps.updateMissedProgress("Education"),
    { filled: isFilled, skipped: isSkipped, ledger: ledger }
}
class Icims extends _baseFiller.BaseFiller {
  syncCredentialProgress(credentialProgress) {
    (0, _createLogin.syncIcimsCreateLoginProgress)(this.progressTracker, credentialProgress)
  }
  watchCredentialProgress(autofillInfo, hasSavedPassword) {
    this.stopCredentialProgress?.(),
      this.stopCredentialProgress = (0, _createLogin.watchIcimsCreateLoginProgress)({
        hasSavedPassword: hasSavedPassword,
        readCredentials: () => (0, _createLogin.loadIcimsCreateLoginCredentials)(autofillInfo),
        publish: credentialProgress => this.syncCredentialProgress(credentialProgress),
        storageChanges: chrome.storage.onChanged,
        eventTarget: document
      })
  }
  watchCommittedFieldProgress(expectedEducationRows, expectedExperienceRows) {
    this.watchManualFieldProgress(
      (0, _manualProgress.flattenIcimsManualProgressRules)([
        ...(0, _answer2.formatRulesForRequest)((0, _rules.extractRules)()),
        ...(0, _rules.getEducationRules)(),
        ...(0, _rules.getExperienceRules)()
      ]),
      {
        ..._manualProgress.icimsManualProgressOptions,
        onProgressRefresh: () => {
          (0, _committedProgress.reconcileIcimsNativeFieldProgress)(
            (0, _answer2.formatRulesForRequest)((0, _rules.extractRules)()),
            this.progressTracker
          ),
            (0, _sectionProgress.syncIcimsSectionProgress)(
              this.progressTracker,
              section => ({
                rules: "education" === section.type ? (0, _rules.getEducationRules)() : (0, _rules.getExperienceRules)(),
                expectedRows: "education" === section.type ? expectedEducationRows : expectedExperienceRows,
                visibleRows: "education" === section.type
                  ? (0, _operations.getVisibleEducationSectionCount)()
                  : (0, _operations.getVisibleEmploymentSectionCount)()
              })
            )
        }
      }
    )
  }
  constructor() {
    super(),
      this.hasComboQuestions = true,
      this.comboQuestionSettleDelayMs = 500,
      this.lastFullAutofillSnapshot = {},
      this.lastFullSubmitSnapshot = {},
      this.educationClientSearchLedger = [],
      this.educationTraceRunId = null,
      this.continueAutofillContext = null,
      this.rememberContinuationTransition = null,
      this.automaticContinuation = false,
      this.attemptedAuthAutofillUrl = null,
      this.authAutofillCancelled = false,
      this.navigationTracking = new _submitTracking.IcimsNavigationTrackingController,
      this.stopSsnProgress = null,
      this.stopCredentialProgress = null,
      this.stopSignatureProgress = null,
      this.stopValidationProgress = null,
      this.stopDependentProgress = null,
      this.continuationLastActivityAt = 0,
      this.tabContinuationRunning = false,
      (0, _validationRelay.bindIcimsValidationRelay)(document),
      this.progressTracker.setHiddenProgressFieldsVisibleWhen(field => true === field.required),
      this.stopValidationProgress = (0, _validationProgress.bindIcimsValidationProgress)(this.progressTracker, () => {
        let refreshProgress = () => {
          (0, _committedProgress.reconcileIcimsNativeFieldProgress)(
            (0, _answer2.formatRulesForRequest)((0, _rules.extractRules)()),
            this.progressTracker
          ),
            (0, _sectionProgress.syncIcimsSectionProgress)(this.progressTracker, section => {
              let sectionRules = "education" === section.type ? (0, _rules.getEducationRules)() : (0, _rules.getExperienceRules)();
              return {
                rules: sectionRules,
                expectedRows: sectionRules.length,
                visibleRows: sectionRules.length
              }
            })
        };
        refreshProgress(),
          this.watchManualFieldProgress(
            (0, _manualProgress.flattenIcimsManualProgressRules)([
              ...(0, _answer2.formatRulesForRequest)((0, _rules.extractRules)()),
              ...(0, _rules.getEducationRules)(),
              ...(0, _rules.getExperienceRules)()
            ]),
            {
              ..._manualProgress.icimsManualProgressOptions,
              onProgressRefresh: refreshProgress
            }
          ),
          this.stopSignatureProgress?.(),
          this.stopSignatureProgress = (0, _signatureProgress.bindIcimsSignatureProgress)(this.progressTracker)
      });
    let baseCancel = this.cancel;
    this.cancel = async() => {
      this.authAutofillCancelled = true,
        this.stopValidationProgress?.(),
        this.stopValidationProgress = null,
        this.stopSignatureProgress?.(),
        this.stopSignatureProgress = null,
        this.stopDependentProgress?.(),
        this.stopDependentProgress = null,
        this.stopSsnProgress?.(),
        this.stopSsnProgress = null,
        this.stopCredentialProgress?.(),
        this.stopCredentialProgress = null,
        this.continueAutofillContext = null,
        await (0, _messaging.sendToBackground)({ name: "icimsTabContinuation", body: { action: "cancel" } })
          .catch(() => null),
        await (0, _messaging.sendToBackground)({ name: "icimsAuthContinuation", body: { action: "cancel" } })
          .catch(() => null);
      try {
        (0, _jobDetailContinuation.clearIcimsJobDetailAutofill)(window.sessionStorage)
      } catch {}
      await baseCancel(), this.executionOwner?.cancel()
    },
      this.rememberContinuationTransition = (0, _continueAutofill.bindIcimsContinueAutofill)(
        document,
        () => null !== this.continueAutofillContext,
        () => {
          this.saveTabContinuation()
        },
        () => {
          this.resumeAutofillAfterTabContinue()
        }
      ),
      this
        .resumeAutofillAfterIdentity()
        .then(async hasResumed => {
          hasResumed
            || await this.resumeAutofillAfterTabContinue()
            || (this.resumeAutofillAfterJobDetail(),
              this.resumeAutofillAfterUploadRefresh())
        })
        .catch(() => {
          console.info('[IcimsAuth] {"reason":"continuation-failed"}')
        }),
      window.addEventListener("message", event => {
        event.data?.type === CONTINUE_REQUEST_MESSAGE_TYPE && this.continueApplication(!!event.data?.data?.fromAgent)
      }),
      (0, _submissionRequest.bindIcimsSubmissionRequests)(
        document,
        chrome.runtime,
        (request, sender) => (0, _submissionRequest.prepareIcimsNavigationSubmission)(
          request,
          () => (0, _atsJobApplied.prepareIcimsProxySubmission)(request, sender),
          () => this.saveTabContinuation()
        ),
        {
          prepare: prepareRequest => (0, _messaging.sendToBackground)({ name: "submitIcimsPacketLeaf", body: { stage: "prepare", ...prepareRequest } }),
          click: clickRequest => (0, _messaging.sendToBackground)({ name: "submitIcimsPacketLeaf", body: { stage: "click", ...clickRequest } }),
          cancel: _atsJobApplied.cancelIcimsProxySubmission
        }
      )
  }
  async saveTabContinuation() {
    if (!this.continueAutofillContext) return;
    let signature = (0, _continueAutofill.getIcimsContinuationSignature)(document);
    if (!signature || !this.continueAutofillContext) return;
    if (Date.now() - this.continuationLastActivityAt >= 6e5) {
      this.continueAutofillContext = null,
        console.info('[IcimsTabContinuation] {"reason":"inactive-session"}');
      return
    }
    this.rememberContinuationTransition?.();
    let response = await (0, _messaging.sendToBackground)({
        name: "icimsTabContinuation",
        body: {
          action: "arm",
          signature: signature,
          context: {
            ...this.continueAutofillContext,
            disableUploadResume: !!this.disableUploadResume,
            resumeInfo: this.resumeInfo
          }
        }
      })
      .catch(() => null);
    if (response?.success) try {
      (0, _jobDetailContinuation.clearIcimsJobDetailAutofill)(window.sessionStorage)
    } catch {}
    return console.info(`[IcimsTabContinuation] ${JSON.stringify({
      reason: response?.success ? "intent-saved" : response?.reason || "save-failed",
      senderIssue: response?.senderIssue,
      senderVerified: response?.senderVerified
    })}`),
      response?.success === true
  }
  async resumeAutofillAfterTabContinue() {
    if (this.tabContinuationRunning) return true;
    let peekResponse = await (0, _messaging.sendToBackground)({
        name: "icimsTabContinuation",
        body: {
          action: "peek",
          signature: (0, _continueAutofill.getIcimsContinuationSignature)(document)
        }
      })
      .catch(() => null);
    if (!peekResponse?.success)
      return console.info(`[IcimsTabContinuation] ${JSON.stringify({
        phase: "restore",
        reason: peekResponse?.reason || "restore-failed",
        senderIssue: peekResponse?.senderIssue
      })}`),
        false;
    this.tabContinuationRunning = true;
    try {
      let isFormReady = await (0, _observer.waitForCondition)(
        () => (0, _continueAutofill.isIcimsPacketContinuationParent)(document)
          || null !== (0, _rules.detectIcimsPageType)()
            && !!document.querySelector("form input:not([type=hidden]),form select,form textarea"),
        { timeout: 12e4, interval: 200 }
      );
      if (!isFormReady) return console.info('[IcimsTabContinuation] {"reason":"form-not-ready"}'),
        true;
      let signature = (0, _continueAutofill.getIcimsContinuationSignature)(document);
      if (!signature) return true;
      let consumeResponse = await (0, _messaging.sendToBackground)({
          name: "icimsTabContinuation",
          body: { action: "consume", signature: signature, token: peekResponse.token }
        })
        .catch(() => null);
      if (!consumeResponse?.success || !consumeResponse.context)
        return console.info(`[IcimsTabContinuation] ${JSON.stringify({ phase: "consume", reason: consumeResponse?.reason || "consume-failed" })}`),
          true;
      let context = consumeResponse.context;
      try {
        (0, _jobDetailContinuation.clearIcimsJobDetailAutofill)(window.sessionStorage)
      } catch {}
      this.disableUploadResume = context.disableUploadResume,
        context.resumeInfo && (this.resumeInfo = context.resumeInfo),
        this.automaticContinuation = true,
        document.documentElement.setAttribute(
          "data-tailorit-icims-continuation-claimed",
          "pending"
        ),
        console.info('[IcimsTabContinuation] {"reason":"resume-autofill"}');
      try {
        await this.runAutomaticContinuation(() => this.fillForm(context.fromAgent))
      } finally {
        this.automaticContinuation = false
      }
      return true
    } finally {
      this.tabContinuationRunning = false
    }
  }
  async resumeAutofillAfterIdentity() {
    if ((0, _icimsAuth.getIcimsAuthPageMode)(window.location.href)) {
      let visitAuth = () => (0, _messaging.sendToBackground)({ name: "icimsAuthContinuation", body: { action: "visit-auth" } })
          .catch(() => null),
        initialVisit = await visitAuth();
      if (!initialVisit?.success && initialVisit?.reason !== "no-pending")
        return console.info(`[IcimsAuth] ${JSON.stringify({
          reason: "login-autofill-not-armed",
          gate: initialVisit?.reason || "unavailable"
        })}`),
          true;
      let authUrl = window.location.href;
      if (this.authAutofillCancelled || this.attemptedAuthAutofillUrl === authUrl) return true;
      let isLoginFormReady = await (0, _observer.waitForCondition)(
        () => window.location.href === authUrl
          && !!document.getElementById("tailorit-helper-plugin")?.shadowRoot?.getElementById("tailorit-helper-id")
          && null !== (0, _auth.getIcimsAuthNavigationTarget)(document, authUrl),
        { timeout: 3e4, interval: 200 }
      );
      if (!isLoginFormReady) return console.info('[IcimsAuth] {"reason":"login-form-not-ready"}'),
        true;
      (0, _cancellation.checkpoint)();
      let confirmedVisit = await visitAuth();
      if (window.location.href !== authUrl
        || this.authAutofillCancelled
        || this.attemptedAuthAutofillUrl === authUrl
        || (initialVisit?.success ? !confirmedVisit?.success : confirmedVisit?.reason !== "no-pending" && !confirmedVisit?.success))
        return true;
      this.attemptedAuthAutofillUrl = authUrl,
        this.automaticContinuation = true,
        console.info('[IcimsAuth] {"reason":"resume-on-login"}');
      try {
        await this.runAutomaticContinuation(() => this.fillForm(false))
      } finally {
        this.automaticContinuation = false
      }
      return true
    }
    if (!(0, _icimsAuth.icimsApplicationIdentity)(window.location.href)) return false;
    let restoreResponse = await (0, _messaging.sendToBackground)({ name: "icimsAuthContinuation", body: { action: "restore" } })
      .catch(() => null);
    if (!restoreResponse?.success) return false;
    document.documentElement.setAttribute(
      "data-tailorit-icims-continuation-claimed",
      "pending"
    );
    let isReturnFormReady = await (0, _observer.waitForCondition)(
      () => {
        let pageType = (0, _rules.detectIcimsPageType)(),
          hasHelper = false;
        try {
          hasHelper = !!window.top?.document.getElementById("tailorit-helper-plugin")?.shadowRoot?.getElementById("tailorit-helper-id")
        } catch {
          hasHelper = true
        }
        return hasHelper
          && null !== pageType
          && "email-entry" !== pageType
          && null !== (0, _continueAutofill.getIcimsContinuationSignature)(document)
      },
      { timeout: 12e4, interval: 200 }
    );
    if (!isReturnFormReady)
      return document.documentElement.removeAttribute("data-tailorit-icims-continuation-claimed"),
        console.info('[IcimsAuth] {"reason":"return-form-not-ready"}'),
        true;
    let consumeResponse = await (0, _messaging.sendToBackground)({ name: "icimsAuthContinuation", body: { action: "consume" } })
      .catch(() => null);
    if (!consumeResponse?.success || !consumeResponse.pending) return true;
    let pending = consumeResponse.pending;
    if (pending.tailoritId && !new URL(window.location.href).searchParams.has("ti_id")) {
      let url = new URL(window.location.href);
      url.searchParams.set("ti_id", pending.tailoritId),
        window.history.replaceState(window.history.state, "", url.href),
        (0, _url.useUrlStore).getState().setCurrentTabUrl(url.href)
    }
    try {
      (0, _jobDetailContinuation.clearIcimsJobDetailAutofill)(window.sessionStorage)
    } catch {}
    this.disableUploadResume = pending.disableUploadResume,
      pending.resumeInfo && (this.resumeInfo = pending.resumeInfo),
      this.automaticContinuation = true,
      console.info('[IcimsAuth] {"reason":"resume-after-login"}');
    try {
      await this.runAutomaticContinuation(() => this.fillForm(pending.fromAgent))
    } finally {
      this.automaticContinuation = false
    }
    return true
  }
  async fillIdentityForm() {
    await this.initializeFillForm();
    let autofillInfo = await (0, _messaging.sendToBackground)({ name: "getAutofillInfo", body: { forceRefresh: true } }).catch(() => null),
      credentials = await (0, _createLogin.loadIcimsCreateLoginCredentials)(autofillInfo);
    (0, _cancellation.checkpoint)();
    let fillResult = await (0, _auth.fillIcimsAuthCredentials)({
      root: document,
      url: window.location.href,
      email: credentials.registrationEmail,
      password: credentials.password,
      overwriteEmail: true
    });
    if (!fillResult.foundForm) return "The iCIMS sign-in form is not ready. Please wait and try again.";
    let publishProgress = credentialState => {
      for (let{ filled: filled, ...field }of (0, _auth.getIcimsAuthProgress)(document, window.location.href, credentialState))
        this.progressTracker.updateFieldRequiredStatus(field),
          filled
            ? this.progressTracker.updateFilledProgress(field.label)
            : this.progressTracker.updateMissedProgress(field.label);
      this.progressTracker.syncProgress()
    };
    if (this.stopCredentialProgress?.(),
      this.stopCredentialProgress = (0, _createLogin.watchIcimsCreateLoginProgress)({
        hasSavedPassword: !!credentials.password,
        readCredentials: async() => {
          let refreshedAutofillInfo = await (0, _messaging.sendToBackground)({ name: "getAutofillInfo", body: { forceRefresh: true } });
          return (0, _createLogin.loadIcimsCreateLoginCredentials)(refreshedAutofillInfo)
        },
        credentialsChangedEvent: _accountFlow.PRE_AUTOFILL_ACCOUNT_CREDENTIALS_CHANGED_EVENT,
        publish: publishProgress,
        storageChanges: chrome.storage.onChanged,
        eventTarget: document,
        isCredentialInput: input => "username" === input.name || "password" === input.name,
        fill: changedCredentials => (0, _auth.fillIcimsAuthCredentials)({
          root: document,
          url: window.location.href,
          email: changedCredentials.registrationEmail,
          password: changedCredentials.password,
          overwriteEmail: true
        })
      }),
      console.info(`[IcimsAuth] ${JSON.stringify({
        reason: "credentials-filled",
        filled: fillResult.filled.length,
        missed: fillResult.missed.length
      })}`),
      fillResult.missed.length)
      return "Check the account email and saved password in Your Autofill Information → Sign-up Information, or enter them manually. Then use the site's sign-in button.";
    let armResponse = await (0, _messaging.sendToBackground)({
        name: "icimsAuthContinuation",
        body: {
          action: "arm-login",
          context: { fromAgent: false, disableUploadResume: !!this.disableUploadResume }
        }
      })
      .catch(() => null);
    return console.info(`[IcimsAuth] ${JSON.stringify({
      reason: armResponse?.success ? "login-return-armed" : "login-return-not-armed"
    })}`),
      this.progressTracker.generateFinalProgress()
  }
  async resumeAutofillAfterJobDetail() {
    try {
      await (0, _jobDetailContinuation.resumeIcimsJobDetailAutofill)(
        window.sessionStorage,
        window.location.href,
        () => (0, _observer.waitForCondition)(
          () => null !== (0, _rules.detectIcimsPageType)(),
          { timeout: 15e3, interval: 200 }
        ),
        async continuation => {
          this.disableUploadResume = continuation.disableUploadResume,
            continuation.resumeInfo && (this.resumeInfo = continuation.resumeInfo),
            this.automaticContinuation = true;
          try {
            await this.runAutomaticContinuation(() => this.fillForm(continuation.fromAgent))
          } finally {
            this.automaticContinuation = false
          }
        },
        () => (0, _continueAutofill.getIcimsContinuationSignature)(document),
        savedContinuation => {
          this.continueAutofillContext = { fromAgent: savedContinuation.fromAgent },
            this.continuationLastActivityAt = Date.now(),
            this.disableUploadResume = savedContinuation.disableUploadResume,
            savedContinuation.resumeInfo && (this.resumeInfo = savedContinuation.resumeInfo)
        },
        () => document.documentElement.setAttribute(
          "data-tailorit-icims-continuation-claimed",
          "pending"
        )
      )
    } catch {
      console.info('[IcimsJobDetailContinuation] {"reason":"storage-unavailable"}')
    }
  }
  getExecutionOwner() {
    return this.executionOwner ??= (0, _executionOwner.createIcimsExecutionOwner)(() => new _cancellation.CancelledError)
  }
  getExecutionScope() {
    let signature = (0, _continueAutofill.getIcimsContinuationSignature)(document),
      scopeKey = signature;
    try {
      let parsedSignature = JSON.parse(signature ?? "null");
      Array.isArray(parsedSignature) && (scopeKey = parsedSignature[0] || parsedSignature[1]?.[0]?.[0] || signature)
    } catch {}
    let currentStepId = document.querySelector?.('li[id^="Step_"].iCIMS_Steps_Current')?.id ?? null;
    return JSON.stringify([window.location.pathname, currentStepId, scopeKey])
  }
  getIframeAutofillAdmission(frameRequest) {
    return this.getExecutionOwner().getAdmission(this.getExecutionScope(), frameRequest)
  }
  getAutofillExecutionState() {
    return this.getExecutionOwner().snapshot()
  }
  runFillFormExecution(executeFill) {
    return this.getExecutionOwner().run(
      this.getExecutionScope(),
      this.automaticContinuation,
      executeFill
    )
  }
  getFieldHandlers() {
    return (0, _optionalInapplicable.withIcimsOptionalAnswerPolicy)({
      [_enums.FIELD_TYPE.TEXT]: {
        handler: async(rule, value) => {
          let firstValue = Array.isArray(value) ? value[0] : value;
          if (null == firstValue || "" === firstValue) return;
          let textValue = (0, _gpa.isIcimsGpaLabel)(rule.label) ? (0, _gpa.normalizeIcimsGpaValue)(firstValue) : String(firstValue ?? "");
          return undefined !== textValue && (0, _operations.fillInputTextField)(rule.$input, textValue)
        },
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.SELECT]: {
        handler: (rule, values) => (0, _operations.fillSearchSelectField)(rule.$input, values, rule.label),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.SELECT_ORIGINAL]: {
        handler: async(rule, values) => {
          if ((0, _nativeMultiselect.isIcimsNativeMultiSelect)(rule.$input))
            return (0, _nativeMultiselect.fillIcimsNativeMultiSelect)(rule.$input, values);
          let firstValue = Array.isArray(values) ? values[0] : values;
          return null != firstValue
            && "" !== firstValue
            && (0, _source.fillIcimsSourceAwareNativeSelect)(
              rule.$input,
              String(firstValue),
              _operations.fillOriginSelectField
            )
        },
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.CHECKBOX]: {
        handler: (rule, values) => (0, _operations.fillCheckboxField)(rule, values),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.DATE]: {
        handler: async(rule, value) => {
          let dateValue = Array.isArray(value) ? value[0] : value;
          return null != dateValue && "" !== dateValue && (0, _operations.fillDateField)(rule.$input, String(dateValue))
        },
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, values) => (0, _operations.fillRadioGroupField)(rule, values),
        options: { expectArray: true }
      }
    })
  }
  getSiteName() {
    return "icims"
  }
  getElementRulesRequestUrl() {
    return this.autofillApplicationUrl
  }
  async requestFormAnswers(rules, fromAgent, requestOptions = {}) {
    let pageUrl = window.location.href,
      application = await (0, _messaging.sendToBackground)({ name: "getIcimsAutofillApplication", body: { url: pageUrl } });
    if ((0, _cancellation.checkpoint)(),
      window.location.href !== pageUrl) throw new _cancellation.CancelledError;
    if (!application?.url)
      return console.warn('[IcimsBilling] {"reason":"application-context-unavailable"}'),
        (0, _track.sendHttpStatusMessage)("500"),
        "500";
    this.autofillApplicationUrl = application.url;
    let tokenResult = await (0, _answer.getSiteTokenResult)(application.url);
    if (this.token = tokenResult?.token ?? null,
      (0, _cancellation.checkpoint)(),
      window.location.href !== pageUrl)
      throw new _cancellation.CancelledError;
    if (!this.token?.trim()) {
      console.warn('[IcimsBilling] {"reason":"application-token-unavailable"}');
      let httpStatus = tokenResult?.httpStatus === 402 ? "402" : "500";
      return (0, _track.sendHttpStatusMessage)(httpStatus), httpStatus
    }
    return super.requestFormAnswers(rules, fromAgent, requestOptions)
  }
  async extractFormRules() {
    let rules = (0, _answer2.formatRulesForRequest)((0, _rules.extractRules)())
      .filter(rule => !(0, _emailEntry.isIcimsEmailEntryRule)(rule));
    return (0, _fieldFocus.registerIcimsFieldFocusRules)(rules),
      console.info(`[IcimsAddressDebug] rules extracted ${JSON.stringify({
        dom: getAddressCollectionStats(),
        rules: (0, _utils2.getIcimsAddressRuleDiagnostics)(rules)
      })}`),
      rules
  }
  getNewComboQuestionRules(previousRules, currentRules) {
    return (0, _fieldFocus.registerIcimsFieldFocusRules)(currentRules),
      (0, _source.reconcileIcimsSourceProgress)(previousRules, currentRules, this.progressTracker),
      (0, _rules.getIcimsComboQuestionRules)(previousRules, currentRules)
  }
  async fetchFormAnswers(rules, fromAgent) {
    let requestRules = (0, _answer2.expandIcimsPhoneSectionRulesForRequest)(rules);
    console.info(`[IcimsAddressDebug] rules requested ${JSON.stringify({ rules: (0, _utils2.getIcimsAddressRuleDiagnostics)(requestRules) })}`);
    let authorizationRule = requestRules.find(rule => "Do you currently hold the necessary right to work in the location of the advertised role?" === rule.label);
    authorizationRule
      && console.info(`[IcimsAuthorizationDebug] ${JSON.stringify({
        stage: "request",
        type: authorizationRule.type,
        optionCount: authorizationRule.options?.length ?? 0
      })}`);
    let answer = await this.requestFormAnswers(requestRules, fromAgent);
    if ("string" == typeof answer)
      return console.info('[IcimsAddressDebug] answer unavailable {"status":"request-error"}'),
        answer;
    answer
      ? (console.info(`[IcimsEducationDebug] ${JSON.stringify({
        stage: "answer-received",
        requestedRows: requestRules.filter(requestRule => requestRule.type === _enums.FIELD_TYPE.EDUCATION).length,
        answerRows: answer.education?.length ?? 0,
        visibleRows: (0, _operations.getVisibleEducationSectionCount)(),
        extractedRows: (0, _rules.getEducationRules)().length
      })}`),
        this.answer = answer,
        console.info(`[IcimsAddressDebug] answer received ${JSON.stringify({ addressLikeRegularKeyCount: countAddressAnswerKeys(answer) })}`))
      : console.info('[IcimsAddressDebug] answer unavailable {"status":"empty-response"}')
  }
  formatAnswer(rawAnswer) {
    let authorizationLabel = "Do you currently hold the necessary right to work in the location of the advertised role?",
      authorizationEntries = rawAnswer.fillDataList?.filter(fillData => fillData.name === authorizationLabel) ?? [],
      hasValue = value => Array.isArray(value) ? value.some(hasValue) : null != value && "" !== String(value).trim(),
      beforeFormatHasAnswer = hasValue(rawAnswer.regular?.[authorizationLabel]);
    rawAnswer.workExperience?.length
      && console.info(`[IcimsEmploymentAnswerDebug] ${JSON.stringify({
        stage: "before-format",
        rows: rawAnswer.workExperience.map(experience => ({
          keys: Object.keys(experience),
          leaving: Object
            .entries(experience)
            .filter(([fieldKey]) => /reason|leav|exit/i.test(fieldKey))
            .map(([key, fieldValue]) => ({
              key: key,
              status: hasValue(fieldValue) ? /^n\/a[.]?$/i.test(String(fieldValue).trim()) ? "N/A" : "present" : "empty"
            }))
        }))
      })}`);
    let formattedAnswer = (0, _source.applyIcimsWebsiteSourceFallback)(
      (0, _answer2.formatAnswer)(rawAnswer),
      (0, _answer2.formatRulesForRequest)((0, _rules.extractRules)())
    );
    if (authorizationEntries.length || Object.prototype.hasOwnProperty.call(rawAnswer.regular ?? {}, authorizationLabel)) {
      let employmentInfo = _autofillInfo.useAutofillInfoStore.getState().autofillInfo?.employmentInfo;
      console.info(`[IcimsAuthorizationDebug] ${JSON.stringify({
        responseEntryCount: authorizationEntries.length,
        responseHasAnswer: authorizationEntries.some(entry => hasValue(entry.value)),
        beforeFormatHasAnswer: beforeFormatHasAnswer,
        afterFormatHasAnswer: hasValue(formattedAnswer.regular?.[authorizationLabel]),
        hasLegacyUsAuthorization: hasValue(employmentInfo?.workAuthorization),
        hasCountryList: Array.isArray(employmentInfo?.workAuthorizations),
        hasGbAuthorization: employmentInfo?.workAuthorizations?.some(authorization => "GB" === authorization.country && hasValue(authorization.workAuthorization))
          ?? false
      })}`)
    }
    return formattedAnswer
  }
  splitSnapshot(snapshot) {
    let{ education: education = [], employment: employment = [], ...normalSnapshot } = snapshot || {};
    return {
      normal: normalSnapshot,
      education: Array.isArray(education) ? education : [],
      employment: Array.isArray(employment) ? employment : []
    }
  }
  extractEducationEmploymentAdditional(snapshot) {
    let{ education: education, employment: employment } = this.splitSnapshot(snapshot);
    return { education: education, employment: employment }
  }
  filterSectionRecordForEndDateRule(rule, record, sectionType) {
    return (0, _utils2.filterIcimsOptionalEndDateRecord)(rule, record, {
      legacyMatchLabels: _answer2.ICIMS_LEGACY_END_DATE_MATCH_LABELS,
      recordKeys: "education" === sectionType
        ? _answer2.ICIMS_EDUCATION_END_DATE_RECORD_KEYS
        : _answer2.ICIMS_EMPLOYMENT_END_DATE_RECORD_KEYS
    })
  }
  async getAutofillSnapshot(_fillRules) {
    let snapshot = (0, _rules.getFormSnapshot)(undefined, {
        markEducationRows: true,
        includeEducationSnapshotIndex: true,
        includeEducationTrace: true,
        educationTraceRunId: this.ensureEducationTraceRunId()
      })
      || {};
    return this.lastFullAutofillSnapshot = snapshot,
      this.splitSnapshot(snapshot).normal
  }
  async getSubmitSnapshot() {
    let snapshot = (0, _rules.getFormSnapshot)(undefined, {
        includeEducationSnapshotIndex: true,
        includeEducationTrace: true,
        educationTraceRunId: this.ensureEducationTraceRunId()
      })
      || {};
    return this.lastFullSubmitSnapshot = snapshot,
      this.splitSnapshot(snapshot).normal
  }
  getAdditionalAutofillSnapshotData(_fillRules) {
    return this.extractEducationEmploymentAdditional(this.lastFullAutofillSnapshot)
  }
  getAdditionalSubmitSnapshotData() {
    return this.extractEducationEmploymentAdditional(this.lastFullSubmitSnapshot)
  }
  getSubmitButtonSelector() {
    return null
  }
  ensureEducationTraceRunId() {
    return this.educationTraceRunId || (this.educationTraceRunId = (0, _educationItemTrace.createEducationTraceRunId)()),
      this.educationTraceRunId
  }
  getNavigationButtonFromEventTarget(target) {
    if (!(target instanceof HTMLElement)) return null;
    let button = target.closest('input[type="submit"], button[type="submit"]');
    return button && (0, _utils2.isVisibleIcimsElement)(button) ? button : null
  }
  isTrackedNavigationButton(button) {
    return !(0, _navigationControls.isIcimsNonForwardControl)(button)
      && (!!(this.isSubmitNavigationButton(button) && (0, _navigationControls.hasIcimsForwardControlIntent)(button))
        || this.isContinueNavigationButton(button))
  }
  async bindSubmitButtonTracking(rules) {
    let autofillSnapshot = await this.getAutofillSnapshot(rules),
      additionalAutofillData = this.getAdditionalAutofillSnapshotData?.(rules) || {};
    this.navigationTracking.bind({
      fields: (0, _autofillFieldReporting.snapshotAutofillReportingFields)([...rules, ...this.progressTracker.fieldStatus.fieldRequiredStatus]),
      root: document,
      resolveButton: target => this.getNavigationButtonFromEventTarget(target),
      isTrackedButton: button => this.isTrackedNavigationButton(button),
      formUrl: () => (0, _url.useUrlStore).getState().currentTabUrl,
      source: () => this.getSiteName(),
      answer: () => this.answer,
      autofillSnapshot: autofillSnapshot,
      additionalAutofillData: additionalAutofillData,
      getSubmitSnapshot: () => this.getSubmitSnapshot(),
      getAdditionalSubmitData: () => this.getAdditionalSubmitSnapshotData?.() || {},
      educationOutcomes: () => this.educationClientSearchLedger,
      send: _autofillAnswerPairTracking.sendAutofillAnswerPairEvent,
      afterSend: async({ submitSnapshot: submitSnapshot }) => {
        await (0, _starRating.handleSubmitStarRating)(
          this.getSiteName(),
          autofillSnapshot,
          submitSnapshot,
          this.progressTracker.fieldStatus
        )
      }
    })
  }
  async continueApplication(fromAgent = false) {
    if (this.isFinalNavigationStep()) return false;
    this.continueAutofillContext = { fromAgent: fromAgent },
      this.continuationLastActivityAt = Date.now();
    let continueButton = this.getActiveContinueButton();
    if (console.info(`[IcimsNavigation] ${JSON.stringify({
      reason: continueButton ? "continue-target-found" : "continue-target-missing",
      topFrame: window === window.top,
      submitCandidateCount: document.querySelectorAll('input[type="submit"], button[type="submit"]').length
    })}`),
      continueButton)
      return await this.saveTabContinuation(), continueButton.click(), true;
    (0, _continueAutofill.isIcimsPacketContinuationParent)(document) && await this.saveTabContinuation();
    let isForwarded = this.forwardContinueToChildIframe(fromAgent);
    return isForwarded
  }
  isReadyForSecondPhase() {
    return (0, _operations.hasUploadedResumeQueryFlag)() && (0, _operations.hasUploadedResume)()
  }
  readPendingUploadAutofill() {
    try {
      let raw = window.sessionStorage.getItem(UPLOAD_PENDING_AUTOFILL_KEY);
      if (!raw) return null;
      let pending = JSON.parse(raw);
      if (!pending || Date.now() - Number(pending.startedAt) > UPLOAD_PENDING_AUTOFILL_TTL_MS) return this.clearPendingUploadAutofill(), null;
      return {
        raw: raw,
        fromAgent: !!pending.fromAgent,
        disableUploadResume: !!pending.disableUploadResume,
        sourceUrl: "string" == typeof pending.sourceUrl && pending.sourceUrl ? pending.sourceUrl : window.location.href,
        sourceUploadSignature: "string" == typeof pending.sourceUploadSignature ? pending.sourceUploadSignature : "",
        startedAt: "number" == typeof pending.startedAt ? pending.startedAt : Date.now(),
        resumeInfo: pending.resumeInfo
      }
    } catch (error) {
      return this.clearPendingUploadAutofill(), null
    }
  }
  savePendingUploadAutofill(fromAgent) {
    try {
      let raw = JSON.stringify({
        attemptId: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`,
        fromAgent: fromAgent,
        disableUploadResume: !!this.disableUploadResume,
        sourceUrl: window.location.href,
        sourceUploadSignature: this.getUploadPendingSignature(),
        startedAt: Date.now(),
        resumeInfo: this.resumeInfo
      });
      return window.sessionStorage.setItem(UPLOAD_PENDING_AUTOFILL_KEY, raw),
        raw
    } catch (error) {
      return null
    }
  }
  renewPendingUploadAutofill(raw) {
    try {
      if (!raw || window.sessionStorage.getItem(UPLOAD_PENDING_AUTOFILL_KEY) !== raw) return null;
      let renewedRaw = JSON.stringify({ ...JSON.parse(raw), startedAt: Date.now() });
      return window.sessionStorage.setItem(UPLOAD_PENDING_AUTOFILL_KEY, renewedRaw),
        renewedRaw
    } catch {
      return null
    }
  }
  clearPendingUploadAutofill(raw) {
    try {
      if (undefined !== raw && (!raw || window.sessionStorage.getItem(UPLOAD_PENDING_AUTOFILL_KEY) !== raw)) return;
      window.sessionStorage.removeItem(UPLOAD_PENDING_AUTOFILL_KEY)
    } catch (error) {}
  }
  getUploadPendingSignature() {
    return [
      (0, _operations.hasUploadedResume)() ? "uploaded" : "empty",
      (0, _operations.hasUploadedResumeQueryFlag)() ? "upload-query" : "no-query",
      this.getIcimsPrefillSignature()
    ].join("|")
  }
  isSamePendingUploadPage(pending) {
    try {
      let currentUrl = new URL(window.location.href),
        sourceUrl = new URL(pending.sourceUrl, window.location.href);
      return currentUrl.origin === sourceUrl.origin && currentUrl.pathname === sourceUrl.pathname
    } catch (error) {
      return false
    }
  }
  hasUploadRefreshTransition(pending) {
    try {
      let currentUrl = new URL(window.location.href),
        sourceUrl = new URL(pending.sourceUrl, window.location.href);
      return currentUrl.origin === sourceUrl.origin
        && currentUrl.pathname === sourceUrl.pathname
        && (currentUrl.href !== sourceUrl.href
          || (0, _operations.hasUploadedResumeQueryFlag)()
          || this.getUploadPendingSignature() !== pending.sourceUploadSignature)
    } catch (error) {
      return false
    }
  }
  async resumeAutofillAfterUploadRefresh() {
    let pending = this.readPendingUploadAutofill();
    if (pending && this.isSamePendingUploadPage(pending)) {
      if (!this.hasUploadRefreshTransition(pending)) {
        this.clearPendingUploadAutofill(pending.raw);
        return
      }
      this.disableUploadResume = pending.disableUploadResume,
        pending.resumeInfo && (this.resumeInfo = pending.resumeInfo);
      try {
        await this.runAutomaticContinuation(
          async() => {
            await (0, _observer.waitForCondition)(
              () => this.isReadyForSecondPhase(),
              { timeout: 5e3, interval: 200 }
            ),
              !this.isSamePendingUploadPage(pending)
                || Date.now() - pending.startedAt > UPLOAD_PENDING_AUTOFILL_TTL_MS
                || (this.continueAutofillContext = { fromAgent: pending.fromAgent },
                  this.continuationLastActivityAt = Date.now(),
                  await this.getExecutionOwner()
                    .run(
                      this.getExecutionScope(),
                      true,
                      () => this.runFieldFillPhase(pending.fromAgent)
                    ))
          },
          this.getUploadPhaseProgress()
        )
      } finally {
        this.clearPendingUploadAutofill(pending.raw)
      }
    }
  }
  runAutomaticContinuation(continuation, progress) {
    return (0, _continuationLifecycle.runIcimsContinuation)(
      continuation,
      message => {
        window.top?.postMessage(message, { targetOrigin: "*" })
      },
      progress
    )
  }
  getUploadPhaseProgress() {
    return (0, _uploadProgress.createIcimsUploadProgress)(
      (0, _answer2.formatRulesForRequest)((0, _rules.extractRules)()),
      (0, _operations.hasUploadedResume)()
    )
  }
  shouldUploadResumeFirst() {
    return (0, _resumeUploadPolicy.shouldUploadIcimsResume)({
      disableUploadResume: !!this.disableUploadResume,
      hasResumeSection: (0, _operations.hasResumeSection)(),
      automaticContinuation: this.automaticContinuation,
      uploadedResume: (0, _operations.hasUploadedResume)(),
      uploadQueryFlag: (0, _operations.hasUploadedResumeQueryFlag)()
    })
  }
  syncResumeProgress() {
    let resumeInput = document.getElementById?.("PortalProfileFields.Resume_File"),
      resumeLabel = document.getElementById?.("label_PortalProfileFields.Resume_File"),
      isResumeUploaded = (0, _operations.hasUploadedResume)();
    if (!isResumeUploaded
      && !(resumeInput && (0, _utils2.isVisibleIcimsElement)(resumeInput))
      && !(resumeLabel && (0, _utils2.isVisibleIcimsElement)(resumeLabel)))
      return;
    let isRequired = resumeInput?.required === true
      || [resumeInput, resumeLabel].some(element => element
        && ("true" === element.getAttribute("aria-required")
          || "true" === element.getAttribute("i_required")
          || element.classList.contains("iCIMS_Forms_RequiredField")
          || element.classList.contains("Field_Required")
          || !!element.querySelector('[aria-required="true"], [i_required="true"], .Field_Required, .iCIMS_Forms_RequiredField')));
    this.progressTracker.updateFieldRequiredStatus({ label: "Resume/CV", required: isRequired, type: "file" }),
      isResumeUploaded
        ? this.progressTracker.updateFilledProgress("Resume/CV")
        : this.progressTracker.updateMissedProgress("Resume/CV")
  }
  getIcimsPrefillSignature() {
    let fields = Array.from(document.querySelectorAll("input, textarea, select")),
      filledCount = 0;
    for (let field of fields)
      if (field instanceof HTMLElement && (0, _utils2.isVisibleIcimsElement)(field)) {
        if (field instanceof HTMLInputElement) {
          if (["hidden", "file", "button", "submit", "radio", "checkbox"].includes(field.type)) continue;
          field.value.trim() && (filledCount += 1);
          continue
        }
        if (field instanceof HTMLTextAreaElement) {
          field.value.trim() && (filledCount += 1);
          continue
        }
        field instanceof HTMLSelectElement && field.value && (filledCount += 1)
      }
    return`${(0, _operations.getVisibleEmploymentSectionCount)()}:${filledCount}`
  }
  async waitForIcimsPrefillToSettle() {
    let lastSignature = "", stableCount = 0, deadline = Date.now() + 8e3;
    for (; Date.now() < deadline;) {
      let signature = this.getIcimsPrefillSignature();
      if (signature === lastSignature ? stableCount += 1 : (lastSignature = signature, stableCount = 0),
        stableCount >= 4) {
        await (0, _delay.delay)(300);
        return
      }
      await (0, _delay.delay)(250)
    }
  }
  async waitForPostUploadTransition(previousUrl, previousSignature) {
    await (0, _observer.waitForCondition)(
      () => window.location.href !== previousUrl
        || (0, _operations.hasUploadedResumeQueryFlag)()
        || this.getIcimsPrefillSignature() !== previousSignature,
      { timeout: 8e3, interval: 250 }
    )
  }
  async clearRuleValue(rule) {
    if (rule) {
      if (rule.type === _enums.FIELD_TYPE.EDUCATION || rule.type === _enums.FIELD_TYPE.EMPLOYMENT) {
        for (let child of rule.children ?? []) await this.clearRuleValue(child);
        return
      }
      if (rule.type === _enums.FIELD_TYPE.TEXT && rule.$input) {
        await (0, _operations.clearInputField)(rule.$input);
        return
      }
      if (rule.type === _enums.FIELD_TYPE.DATE && rule.$input) {
        await (0, _operations.clearDateFieldValue)(rule.$input);
        return
      }
      if ((rule.type === _enums.FIELD_TYPE.SELECT || rule.type === _enums.FIELD_TYPE.SELECT_ORIGINAL) && rule.$input) {
        if (rule.type === _enums.FIELD_TYPE.SELECT_ORIGINAL && (0, _nativeMultiselect.isIcimsNativeMultiSelect)(rule.$input))
          return;
        (0, _operations.clearSelectField)(rule.$input, true)
      }
    }
  }
  async clearRuleValues(rules) {
    for (let rule of rules)
      rule.$input?.tagName === "SELECT" && rule.$input.closest(".iCIMS_Forms_SalaryField, .iCIMS_Forms_CurrencyField")
        || await this.clearRuleValue(rule)
  }
  async runResumeUploadPhase(fromAgent) {
    let startUrl = window.location.href,
      startSignature = this.getIcimsPrefillSignature();
    await this.initializeFillForm();
    let uploadProgress = this.getUploadPhaseProgress();
    this.progressTracker.setFieldsRequiredStatus(uploadProgress.fieldRequiredStatus),
      this.syncResumeProgress(),
      this.progressTracker.setCurrentField("Resume/CV");
    let pendingRaw = this.savePendingUploadAutofill(fromAgent),
      uploadState = { outcome: "failed" };
    try {
      let isUploaded = await (0, _operations.uploadResume)(this.resumeInfo, () => {}, () => {}, outcome => {
        uploadState.outcome = outcome,
          ("navigation-pending" === outcome || "navigating" === outcome)
            && (pendingRaw = this.renewPendingUploadAutofill(pendingRaw))
      });
      if ("navigation-pending" === uploadState.outcome || "navigating" === uploadState.outcome)
        return this.progressTracker.generateFinalProgress();
      if (!isUploaded) return this.clearPendingUploadAutofill(pendingRaw),
        this.runFieldFillPhase(fromAgent);
      await this.waitForPostUploadTransition(startUrl, startSignature),
        await this.waitForIcimsPrefillToSettle();
      let fillResult = await this.runFieldFillPhase(fromAgent);
      return this.clearPendingUploadAutofill(pendingRaw), fillResult
    } catch (error) {
      throw (error instanceof _cancellation.CancelledError
          || "navigation-pending" !== uploadState.outcome && "navigating" !== uploadState.outcome)
        && this.clearPendingUploadAutofill(pendingRaw),
        error
    }
  }
  getNavigationButtonText(button) {
    let text = button instanceof HTMLInputElement ? button.value : button.innerText || button.textContent || "",
      ariaLabel = button.getAttribute("aria-label") ?? "";
    return (text || ariaLabel).trim().toLowerCase()
  }
  getCurrentStepText() {
    let stepTextNode = (0, _xpath.getFirstOrderedNode)(".//div[contains(@class, 'iCIMS_PageStepText')]");
    return (stepTextNode?.textContent || "").trim().toLowerCase()
  }
  isFinalNavigationStep() {
    if ((0, _assessmentNavigation.isIcimsAssessmentPage)(document.URL)
      && (0, _assessmentNavigation.getIcimsAssessmentContinueButton)(
        document,
        _utils2.isVisibleIcimsElement
      ))
      return false;
    let stepText = this.getCurrentStepText();
    if (/\/(?:review|submit|complete|completed|confirmation|finish|success|thank-you)\/?$/i.test(window.location.pathname)
      || stepText.includes("submit")
      || stepText.includes("review")
      || stepText.includes("complete")
      || stepText.includes("confirmation")
      || stepText.includes("finish"))
      return true;
    let steps = Array.from(document.querySelectorAll('li[id^="Step_"]')),
      currentStepIndex = steps.findIndex(step => step.classList.contains("iCIMS_Steps_Current")
        || /current step/i.test(step.getAttribute("title") || "")
        || /current step/i.test(step.querySelector(".iCIMS_Steps_Content")?.getAttribute("title") || ""));
    if (currentStepIndex < 0) return false;
    if (steps.slice(currentStepIndex + 1)
      .some(laterStep => "Step_assessmentsStep" === laterStep.id || /\bAssessments\b/i.test(laterStep.textContent || "")))
      return "continue" !== (0, _finalSubmission.getIcimsWizardNavigationState)(document);
    if (currentStepIndex < steps.length - 1) return false;
    let stepCountMatch = stepText.match(/\(\s*(\d+)\s*\/\s*(\d+)\s*\)/);
    return !(stepCountMatch
      && Number.isInteger(Number(stepCountMatch[1]))
      && Number.isInteger(Number(stepCountMatch[2]))
      && Number(stepCountMatch[1]) >= 1
      && Number(stepCountMatch[1]) < Number(stepCountMatch[2]))
  }
  isSubmitNavigationButton(button) {
    let buttonText = this.getNavigationButtonText(button);
    return "submit" === buttonText || "submit profile" === buttonText || "apply" === buttonText || buttonText.includes("submit")
  }
  isContinueNavigationButton(button) {
    if (this.isFinalNavigationStep() || (0, _navigationControls.isIcimsNonForwardControl)(button)) return false;
    if ((0, _finalSubmission.getIcimsStandaloneProfileButton)(document) === button) return true;
    let buttonText = this.getNavigationButtonText(button);
    if (button instanceof HTMLInputElement && "icims_submit" === button.name && "submit" === buttonText
      || button instanceof HTMLInputElement
        && "cp_form_submit_i" === button.id
        && "profileButton" === button.name
        && "submit" === buttonText)
      return true;
    let stepText = this.getCurrentStepText();
    return stepText
      ? (0, _navigationControls.hasIcimsForwardControlIntent)(button)
      : !this.isSubmitNavigationButton(button) && (0, _navigationControls.hasIcimsForwardControlIntent)(button)
  }
  getActiveContinueButton() {
    if ((0, _assessmentNavigation.isIcimsAssessmentPage)(document.URL))
      return (0, _assessmentNavigation.getIcimsAssessmentContinueButton)(
        document,
        _utils2.isVisibleIcimsElement
      );
    let submitButtons = Array.from(document.querySelectorAll('input[type="submit"], button[type="submit"]')),
      continueButtons = submitButtons.filter(button => !!(0, _utils2.isVisibleIcimsElement)(button)
        && !button.disabled
        && "true" !== button.getAttribute("aria-disabled")
        && this.isContinueNavigationButton(button));
    return continueButtons[0] ?? null
  }
  getSupportedChildIframes() {
    let iframes = Array.from(document.getElementsByTagName("iframe")),
      supportedIframes = iframes.filter(iframe => {
        if (!iframe.contentWindow || !iframe.src) return false;
        try {
          return (0, _childFrame.isIcimsChildFrame)(iframe.src) && (0, _utils.checkSupportIframeSrc)(iframe.src)
        } catch (error) {
          return false
        }
      });
    return supportedIframes
  }
  async forwardAutofillToChildIframe(fromAgent, onForwarded) {
    let iframes = this.getSupportedChildIframes(),
      childIframe = iframes[iframes.length - 1];
    if (!childIframe?.contentWindow) return null;
    let isChildReady = await (0, _childFrame.waitForIcimsChildReady)(
      childIframe.contentWindow,
      window.top ?? window,
      childIframe.src,
      _enums2.IFRAME_EVENTS.REQUEST_IFRAME_LOADED,
      _enums2.IFRAME_EVENTS.IFRAME_LOADED
    );
    if (!isChildReady || !childIframe.isConnected) return null;
    let childResultWaiter = (0, _childAutofillResult.waitForIcimsChildAutofillResult)(
      window.top ?? window,
      childIframe.contentWindow,
      new URL(childIframe.src).origin
    );
    onForwarded();
    try {
      return childIframe.contentWindow.postMessage(
        (0, _string.cleanObject)({
          type: _enums2.IFRAME_EVENTS.UPDATE_IFRAME_DATA,
          data: {
            resumeInfo: this.resumeInfo,
            disableUploadResume: this.disableUploadResume,
            token: this.token
          },
          url: childIframe.src
        }),
        { targetOrigin: "*" }
      ),
        childIframe.contentWindow.postMessage(
          (0, _string.cleanObject)({
            type: _enums2.IFRAME_EVENTS.EXECUTE_IFRAME_FUNCTION,
            data: { fromAgent: fromAgent, timestamp: Date.now() },
            url: childIframe.src
          }),
          { targetOrigin: "*" }
        ),
        await childResultWaiter.result
    } finally {
      childResultWaiter.cancel()
    }
  }
  forwardContinueToChildIframe(fromAgent) {
    let iframes = this.getSupportedChildIframes(),
      childIframe = iframes[iframes.length - 1];
    return !!childIframe?.contentWindow
      && (childIframe.contentWindow.postMessage(
        (0, _string.cleanObject)({
          type: CONTINUE_REQUEST_MESSAGE_TYPE,
          data: { fromAgent: fromAgent, timestamp: Date.now() },
          url: childIframe.src
        }),
        { targetOrigin: "*" }
      ),
        true)
  }
  async runFieldFillPhase(fromAgent = false) {
    let finalizeReason;
    this.stopSignatureProgress?.(),
      this.stopSignatureProgress = null,
      this.stopDependentProgress?.(),
      this.stopDependentProgress = null,
      this.stopCredentialProgress?.(),
      this.stopCredentialProgress = null,
      this.stopSsnProgress?.(),
      this.stopSsnProgress = null,
      this.navigationTracking.startRun(),
      this.educationTraceRunId = null,
      this.educationClientSearchLedger = [];
    let isForwardedToChild = false,
      autofillCountry = "",
      profileState = "";
    await this.initializeFillForm();
    try {
      this.isReadyForSecondPhase() && await this.waitForIcimsPrefillToSettle();
      let autofillInfo = await (0, _autofillInfo.useAutofillInfoStore).getState().fetchAutofillInfo(true),
        emailEntryProgress = await (0, _emailEntry.fillIcimsEmailEntry)({ info: autofillInfo, writeValue: _input.fillDefaultInputField }),
        credentials = await (0, _createLogin.loadIcimsCreateLoginCredentials)(autofillInfo),
        createLoginResult = await (0, _createLogin.fillIcimsCreateLoginCredentials)({ ...credentials, overwritePassword: true });
      console.info(`[IcimsCreateLogin] ${JSON.stringify({
        foundSection: createLoginResult.foundSection,
        foundRoleCount: createLoginResult.foundRoles.length,
        filledRoleCount: createLoginResult.filledRoles.length,
        skippedExistingRoleCount: createLoginResult.skippedExistingRoles.length,
        rejectedRoleCount: createLoginResult.rejectedRoles.length
      })}`);
      let entryProgressList = [
        ...emailEntryProgress ? [emailEntryProgress] : [],
        ...(0, _createLogin.getIcimsCreateLoginProgress)(!!credentials.password)
      ];
      if (entryProgressList.length) {
        for (let entryProgress of (this.progressTracker.setFieldsRequiredStatus(entryProgressList.map(({ filled: _filled, ...requiredStatus }) => requiredStatus)),
          entryProgressList))
          entryProgress.filled
            ? this.progressTracker.updateFilledProgress(entryProgress.label)
            : this.progressTracker.updateMissedProgress(entryProgress.label);
        this.progressTracker.syncProgress()
      }
      if (autofillCountry = (0, _addressCountry.resolveIcimsAutofillCountry)(autofillInfo),
        profileState = String(autofillInfo?.location?.state ?? autofillInfo?.state ?? "").trim(),
        autofillCountry) {
        let previousCountryText = (0, _operations.getSelectedIcimsCountryText)(),
          stateOptionsSignature = (0, _utils2.getIcimsStateProvinceOptionsSignature)(),
          isCountryFilled = false;
        this.taskQueue.add(async() => {
          isCountryFilled = await (0, _operations.fillCountry)(autofillCountry)
        }),
          await this.taskQueue.run();
        let currentCountryText = (0, _operations.getSelectedIcimsCountryText)();
        isCountryFilled
          && previousCountryText.toLowerCase() !== currentCountryText.toLowerCase()
          && await (0, _utils2.waitForIcimsStateProvinceOptionsRefresh)(stateOptionsSignature)
      }
      let certifyField = (0, _operations.autoSelectCertifyField)(),
        rules = await this.extractAndPrepareFormRules(),
        fieldsRequiredStatus = certifyField ? [certifyField] : [],
        ssnGroups = (0, _ssn.getIcimsSsnGroups)();
      ssnGroups.forEach((ssnGroup, groupIndex) => {
        (0, _ssn.fillIcimsSsn)(ssnGroup, autofillInfo),
          fieldsRequiredStatus.push({
            label: groupIndex ? `${_ssn.ICIMS_SSN_LABEL} (${groupIndex + 1})` : _ssn.ICIMS_SSN_LABEL,
            required: ssnGroup.some(ssnInput => ssnInput.required
              || "true" === ssnInput.getAttribute("aria-required")
              || "true" === ssnInput.getAttribute("i_required"))
          })
      });
      let contactEmailProgressList = [], remainingRules = [];
      for (let rule of rules) {
        let contactEmailProgress = await (0, _emailEntry.fillIcimsProfileContactEmail)({ rule: rule, info: autofillInfo, writeValue: _input.fillDefaultInputField });
        contactEmailProgress
          ? (contactEmailProgressList.push(contactEmailProgress),
            fieldsRequiredStatus.push({
              label: rule.label,
              required: rule.required ?? null,
              type: rule.type,
              options: rule.options
            }))
          : remainingRules.push(rule)
      }
      if (rules = remainingRules, emailEntryProgress) {
        let{ filled: _emailFilled, ...emailRequiredStatus } = emailEntryProgress;
        fieldsRequiredStatus.push(emailRequiredStatus)
      }
      let syncEntryProgress = () => {
        for (let emailProgress of (this.stopSsnProgress?.(),
          this.stopSsnProgress = (0, _ssn.watchIcimsSsnProgress)(ssnGroups, (ssnLabel, isFilled) => {
            isFilled
              ? this.progressTracker.updateFilledProgress(ssnLabel)
              : this.progressTracker.updateMissedProgress(ssnLabel),
              this.progressTracker.syncProgress()
          }),
          contactEmailProgressList))
          emailProgress.filled
            ? this.progressTracker.updateFilledProgress(emailProgress.label)
            : this.progressTracker.updateMissedProgress(emailProgress.label);
        emailEntryProgress
          && (emailEntryProgress.filled
            ? this.progressTracker.updateFilledProgress(emailEntryProgress.label)
            : this.progressTracker.updateMissedProgress(emailEntryProgress.label))
      };
      if (fieldsRequiredStatus.push(...(0, _createLogin.getIcimsCreateLoginProgress)(!!credentials.password)
        .map(({ filled: _loginFilled, ...loginRequiredStatus }) => loginRequiredStatus)),
        0 === rules.length) {
        await (0, _operations.fillSignatureCheckboxes)(),
          fieldsRequiredStatus.length
            && (this.progressTracker.setFieldsRequiredStatus(fieldsRequiredStatus),
              syncEntryProgress(),
              certifyField?.filled
                ? this.progressTracker.updateFilledProgress(certifyField.label)
                : certifyField && this.progressTracker.updateMissedProgress(certifyField.label)),
          createLoginResult.foundSection && this.watchCredentialProgress(autofillInfo, !!credentials.password),
          this.stopSignatureProgress = (0, _signatureProgress.bindIcimsSignatureProgress)(this.progressTracker),
          this.syncResumeProgress();
        let childResult = await this.forwardAutofillToChildIframe(fromAgent, () => {
          isForwardedToChild = true
        });
        return childResult ?? this.progressTracker.generateFinalProgress()
      }
      let seenSectionTypes = new Set, employmentLabel = "Employment";
      for (let formRule of rules) {
        let ruleType = formRule.type;
        if (ruleType === _enums.FIELD_TYPE.EDUCATION || ruleType === _enums.FIELD_TYPE.EMPLOYMENT) {
          let typeKey = String(ruleType);
          if (seenSectionTypes.has(typeKey)) continue;
          seenSectionTypes.add(typeKey)
        }
        if (ruleType === _enums.FIELD_TYPE.EMPLOYMENT) {
          let firstOption = Array.isArray(formRule.options) ? formRule.options[0] : null;
          employmentLabel = "object" == typeof firstOption && firstOption?.label ? firstOption.label : formRule.label,
            fieldsRequiredStatus.push({
              label: employmentLabel,
              required: formRule.required ?? null,
              options: formRule.options,
              type: formRule.type
            });
          continue
        }
        if (ruleType === _enums.FIELD_TYPE.SECTION && Array.isArray(formRule.children)) {
          for (let sectionChild of formRule.children)
            fieldsRequiredStatus.push({
              label: sectionChild.label,
              required: sectionChild.required ?? null,
              options: sectionChild.options,
              type: sectionChild.type
            });
          continue
        }
        fieldsRequiredStatus.push({
          label: formRule.label,
          required: formRule.required ?? null,
          options: formRule.options,
          type: formRule.type
        })
      }
      this.progressTracker.setFieldsRequiredStatus(fieldsRequiredStatus),
        syncEntryProgress(),
        createLoginResult.foundSection && this.watchCredentialProgress(autofillInfo, !!credentials.password),
        this.syncResumeProgress(),
        certifyField
          && (certifyField.filled
            ? this.progressTracker.updateFilledProgress(certifyField.label)
            : this.progressTracker.updateMissedProgress(certifyField.label));
      let fetchStatus = await this.fetchFormAnswers(rules, fromAgent);
      if ("string" == typeof fetchStatus) return "402" === fetchStatus && (finalizeReason = "credit_blocked_before_answers"),
        fetchStatus;
      (0, _answer2.applyIcimsEducationProfileRawFallback)(this.answer, autofillInfo),
        (0, _answer2.applyIcimsStateProvinceFallback)(this.answer, profileState),
        (0, _answer2.applyIcimsPhoneCountryFallback)(this.answer, autofillInfo),
        window.top?.postMessage(
          _string.cleanObject({ type: _enums.MESSAGE_EVENTS.agentStartFillingFields }),
          { targetOrigin: "*" }
        ),
        this.syncResumeProgress();
      let flatRules = rules.reduce(
          (flattenedRules, rule) => (rule.type === _enums.FIELD_TYPE.EDUCATION
            || rule.type === _enums.FIELD_TYPE.EMPLOYMENT
            || (rule.type === _enums.FIELD_TYPE.SECTION && Array.isArray(rule.children)
              ? flattenedRules.push(...rule.children)
              : flattenedRules.push(rule)),
            flattenedRules),
          []
        ),
        countryRule = flatRules.find(flatRule => (flatRule.type === _enums.FIELD_TYPE.SELECT || flatRule.type === _enums.FIELD_TYPE.SELECT_ORIGINAL)
          && /^country$/i.test(flatRule.label)),
        nonCountryRules = flatRules.filter(candidateRule => candidateRule !== countryRule),
        { fill: sourceFillRules, preserved: sourcePreservedRules } = (0, _source.partitionIcimsSourceRefillRules)(
          (0, _utils2.getIcimsRegularRulesForFill)(nonCountryRules),
          this.answer.regular ?? {}
        ),
        { fill: fillRules, preserved: textPreservedRules } = (0, _refill.partitionIcimsTextRefillRules)(sourceFillRules, this.answer.regular ?? {});
      for (let preservedRule of [...sourcePreservedRules, ...textPreservedRules])
        this.progressTracker.updateFilledProgress(preservedRule.label);
      let addressCountry = (0, _addressCountry.resolveIcimsAddressCountry)(this.answer, autofillInfo);
      if (await this.clearRuleValues(fillRules), countryRule) {
        let selectedCountryText = (0, _operations.getSelectedIcimsCountryText)(countryRule.$input),
          optionsSignature = (0, _utils2.getIcimsStateProvinceOptionsSignature)(),
          isAddressCountryFilled = !!addressCountry && await (0, _operations.fillCountry)(addressCountry, countryRule.$input);
        isAddressCountryFilled
          && selectedCountryText.toLowerCase() !== (0, _operations.getSelectedIcimsCountryText)(countryRule.$input).toLowerCase()
          && await (0, _utils2.waitForIcimsStateProvinceOptionsRefresh)(optionsSignature),
          isAddressCountryFilled
            ? this.progressTracker.updateFilledProgress("Country")
            : this.progressTracker.updateMissedProgress("Country")
      }
      let regularOperations = (0, _answer.getRegularOperations)(fillRules, this.answer.regular, this.operationConfig);
      for (let operation of (console.info(`[IcimsAddressDebug] regular fill queued ${JSON.stringify({
        addressRules: (0, _utils2.getIcimsAddressRuleDiagnostics)(rules),
        addressLikeRegularKeyCount: countAddressAnswerKeys(this.answer),
        totalRegularOperationCount: regularOperations.length
      })}`),
        regularOperations))
        this.taskQueue.add(operation);
      for (let nonCountryRule of (await this.taskQueue.run(), nonCountryRules))
        nonCountryRule.type === _enums.FIELD_TYPE.SELECT_ORIGINAL
          && (0, _nativeMultiselect.isIcimsNativeMultiSelect)(nonCountryRule.$input)
          && (0, _nativeMultiselect.hasIcimsCommittedNativeMultiSelect)(nonCountryRule.$input)
          && this.progressTracker.updateFilledProgress(nonCountryRule.label);
      let preservedRules = nonCountryRules.filter(regularRule => !fillRules.includes(regularRule));
      if (preservedRules.length > 0)
        for (let addressTypeRule of (0, _utils2.getIcimsPreservedAddressTypeRules)(preservedRules))
          this.progressTracker.updateFilledProgress(addressTypeRule.label);
      console.info(`[IcimsAddressDebug] regular fill completed ${JSON.stringify({ dom: getAddressCollectionStats() })}`),
        await (0, _operations.fillSignatureCheckboxes)();
      let comboRules = await this.runComboQuestionAutofillIfNeeded(rules, fromAgent);
      if ("string" == typeof comboRules) return comboRules;
      rules = comboRules;
      let educationRecords = (0, _educationScope.scopeIcimsEducationRecords)(
        this.answer.education ?? [],
        (0, _rules.getEducationRules)(),
        _rules.getEducationSectionContainer()?.textContent || ""
      );
      if (console.info(`[IcimsEducationDebug] ${JSON.stringify({
        stage: "before-fill",
        answerRows: this.answer.education?.length ?? 0,
        scopedRows: educationRecords.length,
        extractedRows: (0, _rules.getEducationRules)().length,
        visibleRows: (0, _operations.getVisibleEducationSectionCount)(),
        fields: (0, _rules.getEducationRules)()
          .map(educationRule => educationRule.children?.map(educationChild => ({
            label: educationChild.label,
            type: educationChild.type,
            clientSearch: _educationClientSearch.classifyIcimsEducationClientSearchRule(educationChild)
          }))),
        rawPresence: educationRecords.map(educationRecord => ({
          school: !!(0, _educationClientSearch.getIcimsEducationOriginalAnswer)("school", educationRecord),
          major: !!(0, _educationClientSearch.getIcimsEducationOriginalAnswer)("major", educationRecord)
        }))
      })}`),
        this.educationClientSearchLedger = [],
        educationRecords.length > 0) {
        let educationResult = await fillIcimsEducationRows(educationRecords, {
          syncEducationSections: _operations.syncEducationSections,
          getEducationRules: _rules.getEducationRules,
          getVisibleEducationSectionCount: _operations.getVisibleEducationSectionCount,
          clearRuleValues: rulesToClear => this.clearRuleValues(rulesToClear),
          operationConfig: this.operationConfig,
          transformRecordByRule: (educationFieldRule, record) => this.filterSectionRecordForEndDateRule(educationFieldRule, record, "education"),
          fillClientSearchField: _educationClientSearch.fillIcimsEducationClientSearchField,
          clientSearchDeps: defaultClientSearchDeps,
          updateFilledProgress: filledLabel => this.progressTracker.updateFilledProgress(filledLabel),
          updateMissedProgress: missedLabel => this.progressTracker.updateMissedProgress(missedLabel),
          onSectionResultChanged: this.progressTracker.updateSectionResult,
          updateRequiredProgress: (label, required) => this.progressTracker.replaceFieldRequiredStatus({ label: label, required: required })
        });
        this.educationClientSearchLedger = educationResult.ledger
      }
      let workExperiences = this.answer.workExperience ?? [];
      if (workExperiences.length > 0) {
        let employmentSectionResult;
        await (0, _operations.syncEmploymentSections)(workExperiences.length),
          (0, _operations.getVisibleEmploymentSectionCount)();
        let experienceRules = (0, _rules.getExperienceRules)();
        (0, _dom.setSectionResultFocusRules)("employment", experienceRules);
        let rowCount = Math.min(workExperiences.length, experienceRules.length);
        await this.clearRuleValues(experienceRules.slice(0, rowCount));
        let wasSkipped = false,
          sectionReporter = (0, _answer.createSectionResultReporter)("employment", {
            onSectionResultChanged: sectionResult => {
              employmentSectionResult = sectionResult,
                this.progressTracker.updateSectionResult(sectionResult)
            }
          });
        sectionReporter.setLabel(employmentLabel);
        for (let i = 0; i < rowCount; i++) {
          let experienceRule = experienceRules[i];
          if (!experienceRule) continue;
          let experienceRecord = workExperiences[i],
            childRules = experienceRule.children ?? [],
            row = sectionReporter.ensureRow(i, experienceRecord);
          if (sectionReporter.emit(),
            this.taskQueue.add(async() => {
              for (let childRule of childRules) {
                let filteredRecord = experienceRecord;
                try {
                  filteredRecord = this.filterSectionRecordForEndDateRule(childRule, experienceRecord, "employment");
                  let fieldHandler = this.operationConfig[childRule.type],
                    fillResult = !!fieldHandler && await fieldHandler(childRule, filteredRecord, false),
                    answerText = findAnswerText(childRule.label, filteredRecord),
                    isMissed = false === fillResult || !answerText;
                  sectionReporter.updateRow(row, filteredRecord),
                    sectionReporter.updateField(
                      row,
                      childRule.label,
                      answerText,
                      isMissed ? "missed" : "filled",
                      childRule.required
                    ),
                    sectionReporter.emit()
                } catch (error) {
                  if (error instanceof _cancellation.CancelledError) throw error;
                  let isSkipped = error instanceof _cancellation.SkippedError;
                  if (sectionReporter.updateField(
                    row,
                    childRule.label,
                    findAnswerText(childRule.label, filteredRecord),
                    isSkipped ? "skipped" : "missed",
                    childRule.required
                  ),
                    sectionReporter.emit(),
                    isSkipped) {
                    wasSkipped = true;
                    return
                  }
                }
              }
            }),
            await this.taskQueue.run(),
            wasSkipped)
            break
        }
        let visibleEmploymentCount = (0, _operations.getVisibleEmploymentSectionCount)(),
          employmentProgress = (0, _sectionProgress.getIcimsSectionProgress)(
            employmentSectionResult,
            (0, _rules.getExperienceRules)(),
            workExperiences.length,
            visibleEmploymentCount
          );
        employmentProgress.result
          && (this.progressTracker.updateSectionResult(employmentProgress.result),
            this.progressTracker.replaceFieldRequiredStatus?.({ label: employmentLabel, required: employmentProgress.required })),
          employmentProgress.filled
            ? this.progressTracker.updateFilledProgress(employmentLabel)
            : this.progressTracker.updateMissedProgress(employmentLabel)
      }
      for (let sectionResult of (await this.taskQueue.run(),
        await this.fillCoverLetterFields(),
        this.progressTracker.fieldStatus.sectionResults ?? [])) {
        let sectionRules = "education" === sectionResult.type ? (0, _rules.getEducationRules)() : (0, _rules.getExperienceRules)(),
          sectionProgress = (0, _sectionProgress.getIcimsSectionProgress)(
            sectionResult,
            sectionRules,
            "education" === sectionResult.type ? educationRecords.length : workExperiences.length,
            "education" === sectionResult.type
              ? (0, _operations.getVisibleEducationSectionCount)()
              : (0, _operations.getVisibleEmploymentSectionCount)()
          );
        sectionProgress.result && this.progressTracker.updateSectionResult(sectionProgress.result),
          this.progressTracker.replaceFieldRequiredStatus({ label: sectionResult.label, required: sectionProgress.required }),
          sectionProgress.filled
            ? this.progressTracker.updateFilledProgress(sectionResult.label)
            : this.progressTracker.updateMissedProgress(sectionResult.label)
      }
      (0, _sectionProgress.reconcileIcimsSectionOwnedProgress)(
        this.progressTracker,
        (0, _rules.extractRules)()
      ),
        (0, _committedProgress.reconcileIcimsNativeFieldProgress)(
          (0, _answer2.formatRulesForRequest)((0, _rules.extractRules)()),
          this.progressTracker
        ),
        this.watchCommittedFieldProgress(educationRecords.length, workExperiences.length),
        this.stopDependentProgress = (0, _dependentProgress.bindIcimsDependentProgress)(
          rules,
          () => (0, _answer2.formatRulesForRequest)((0, _rules.extractRules)()),
          this.progressTracker
        ),
        this.stopSignatureProgress = (0, _signatureProgress.bindIcimsSignatureProgress)(this.progressTracker),
        await this.bindSubmitButtonTracking(rules)
    } catch (error) {
      if (error instanceof _cancellation.CancelledError || isForwardedToChild) throw error;
      try {
        (0, _committedProgress.reconcileIcimsNativeFieldProgress)(
          (0, _answer2.formatRulesForRequest)((0, _rules.extractRules)()),
          this.progressTracker
        ),
          this.watchCommittedFieldProgress(
            this.answer?.education?.length ?? 0,
            this.answer?.workExperience?.length ?? 0
          )
      } catch {}
    } finally {
      isForwardedToChild || await this.finalizeFillForm(finalizeReason)
    }
    return this.progressTracker.generateFinalProgress()
  }
  async doFillForm(fromAgent = false) {
    if ((0, _icimsAuth.getIcimsAuthPageMode)(window.location.href)) return this.fillIdentityForm();
    this.automaticContinuation
      || await (0, _messaging.sendToBackground)({ name: "icimsTabContinuation", body: { action: "cancel" } })
        .catch(() => null),
      this.continueAutofillContext = { fromAgent: fromAgent },
      this.continuationLastActivityAt = Date.now();
    let brandedJob = (0, _icimsBranded.readIcimsBrandedJob)(document);
    if (!this.automaticContinuation && (brandedJob || (0, _icimsAuth.icimsApplicationIdentity)(window.location.href))) {
      let authResponse = await (0, _messaging.sendToBackground)({
          name: "icimsAuthContinuation",
          body: {
            action: "begin",
            destinationUrl: brandedJob?.applyUrl,
            context: {
              fromAgent: fromAgent,
              disableUploadResume: !!this.disableUploadResume,
              resumeInfo: this.resumeInfo
            }
          }
        })
        .catch(() => null);
      console.info(`[IcimsAuth] ${JSON.stringify({ reason: authResponse?.success ? "intent-saved" : "intent-not-saved" })}`),
        (0, _cancellation.checkpoint)()
    }
    if ((0, _jobDetailEntry.proceedIcimsJobDetailToApply)(document, () => {
      try {
        (0, _jobDetailContinuation.saveIcimsJobDetailAutofill)(window.sessionStorage, window.location.href, {
          fromAgent: fromAgent,
          disableUploadResume: !!this.disableUploadResume,
          resumeInfo: this.resumeInfo
        })
      } catch {
        console.info('[IcimsJobDetailContinuation] {"reason":"storage-unavailable"}')
      }
    }))
      return this.progressTracker.generateFinalProgress();
    try {
      (0, _jobDetailContinuation.clearIcimsJobDetailAutofill)(window.sessionStorage)
    } catch {}
    return (this.stopSsnProgress?.(),
      this.stopSsnProgress = null,
      this.navigationTracking.startRun(),
      this.stopSignatureProgress?.(),
      this.stopSignatureProgress = null,
      this.stopDependentProgress?.(),
      this.stopDependentProgress = null,
      this.shouldUploadResumeFirst())
      ? this.runResumeUploadPhase(fromAgent)
      : this.runFieldFillPhase(fromAgent)
  }
  submitApplication() {
    if (this.isFinalNavigationStep()) return;
    let submitButton = (0, _xpath.getFirstOrderedNode)(".//input[@type='submit' and @value=\"Submit Profile\"]");
    submitButton
      && !(0, _navigationControls.isIcimsNonForwardControl)(submitButton)
      && (0, _utils2.isVisibleIcimsElement)(submitButton)
      && !submitButton.matches?.(':disabled, [aria-disabled="true"]')
      && submitButton.click()
  }
}

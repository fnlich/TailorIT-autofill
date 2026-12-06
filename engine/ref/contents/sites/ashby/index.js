var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Ashby", () => Ashby),
  parcelHelpers.export(exports, "getAshbySaveControl", () => getAshbySaveControl),
  parcelHelpers.export(exports, "isAshbyMainCountryRule", () => isAshbyMainCountryRule);
var _messaging = require("@plasmohq/messaging"),
  _cancellation = require("~contents/methods/cancellation"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _autofillCountry = require("~contents/shared/autofill-country"),
  _answer2 = require("~contents/sites/ashby/answer"),
  _canonicalSearch = require("~contents/sites/ashby/canonical-search"),
  _locationOperation = require("~contents/sites/ashby/location-operation"),
  _operations = require("~contents/sites/ashby/operations"),
  _rules = require("~contents/sites/ashby/rules"),
  _rulesContract = require("~contents/sites/ashby/rules-contract"),
  _saveCommit = require("~contents/sites/ashby/save-commit"),
  _failureTelemetry = require("./failure-telemetry"),
  _domProgress = require("./dom-progress"),
  _baseFiller = require("~contents/sites/base-filler"),
  _profileLocation = require("./profile-location"),
  _dom2 = require("~core/dom"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _autofillInfo = require("~store/autofillInfo"),
  _fieldLabel = require("~utils/fieldLabel"),
  _string = require("~utils/string");
function isPreferredLocationRule(rule) {
  let normalizedLabel = rule.label.replace(/\s+/g, " "),
    labelWithDescription = `${normalizedLabel} ${rule.description ?? ""}`,
    hasWorkFromIntent = (0, _rulesContract.locationResolve).workFromIntentPattern().test(normalizedLabel)
      || (0, _rulesContract.locationResolve).futureWorkFromIntentPattern().test(normalizedLabel);
  return !!(hasWorkFromIntent
      && (/^where\b/i.test(normalizedLabel.trimStart())
        || (0, _rulesContract.locationResolve).preferredGeoPattern().test(labelWithDescription)))
    || !rule.$input.closest((0, _rulesContract.locationResolve).systemFieldPathCss())
      && (0, _rulesContract.locationResolve).preferredIntentPattern().test(rule.label)
      && (0, _rulesContract.locationResolve).preferredGeoPattern().test(rule.label)
}
class Ashby extends _baseFiller.BaseFiller {
  get submitDOMQuery() {
    return (0, _rulesContract.submit).buttonXp()
  }
  constructor() {
    super(),
      this.initialCoverLetterObserver = null,
      this.currentRunCountry = "",
      this.saveBlocked = false,
      this.saveSessionStarted = false,
      this.verificationRouteLeft = false,
      this.saveFailureError = null,
      this.saveFailureStage = "run",
      this.savedFields = new Map,
      this.domFields = new Map,
      this.scheduleInitialCoverLetterCheck()
  }
  getFieldHandlers() {
    let fieldHandlers = {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: (rule, values) => (0, _operations.fillInputTextField)(rule.$input, values, rule.label),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.CHECKBOX]: {
        handler: (rule, values) => (0, _operations.fillCheckboxField)(rule, values),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.SELECT]: {
        handler: (rule, values) => (0, _operations.fillSelectField)(rule, values),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.MULTI_SELECT]: {
        handler: (rule, values) => (0, _operations.fillSelectField)(rule, values),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.ASHBY_SEARCH]: {
        handler: async(rule, values) => {
          if (!(0, _locationOperation.isAshbyGeoLocationRule)(rule)) return (0, _operations.fillComboboxField)(rule, values);
          let locationTypes = (0, _locationOperation.getAshbyGeoLocationTypes)(rule),
            isPreferredLocation = isPreferredLocationRule(rule),
            profileLocation = isPreferredLocation ? null : (0, _profileLocation.getAshbyProfileLocation)(this.answer, locationTypes);
          if (profileLocation?.status === "conflict")
            throw rule.$input.setAttribute?.(
              "data-ti-ashby-resolve-stage",
              "profile-" + profileLocation.status
            ),
              console.warn("[Ashby][GeoLocation] resolve-skipped", {
                label: rule.label,
                reason: "profile-" + profileLocation.status,
                locationTypes: locationTypes
              }),
              Error("Ashby GeoLocation profile cannot be resolved safely");
          let regularLocation = null;
          if (isPreferredLocation || profileLocation?.status === "missing" || profileLocation?.status === "insufficient") {
            let uniqueAnswers = new Map;
            for (let rawAnswer of Array.isArray(values) ? values : [values]) {
              let trimmedAnswer = String(rawAnswer ?? "").trim(),
                normalizedAnswer = trimmedAnswer.replace(/\s+/g, " ").toLowerCase();
              normalizedAnswer && !uniqueAnswers.has(normalizedAnswer) && uniqueAnswers.set(normalizedAnswer, trimmedAnswer)
            }
            if (uniqueAnswers.size > 1 && !profileLocation?.value)
              throw rule.$input.setAttribute?.("data-ti-ashby-resolve-stage", "regular-ambiguous"),
                console.warn("[Ashby][GeoLocation] resolve-skipped", {
                  label: rule.label,
                  reason: "multiple-regular-answers",
                  locationTypes: locationTypes
                }),
                Error("Ashby GeoLocation has multiple regular answers");
            let singleAnswer = 1 === uniqueAnswers.size ? uniqueAnswers.values().next().value : "";
            singleAnswer && (regularLocation = (0, _profileLocation.getAshbyRegularLocation)(singleAnswer, locationTypes))
          }
          let resolvedLocation = profileLocation?.value
            ? profileLocation
            : regularLocation?.value && "conflict" !== regularLocation.status ? regularLocation : null;
          profileLocation?.status === "insufficient"
            && profileLocation.value
            && regularLocation?.value
            && "conflict" !== regularLocation.status
            && (0, _profileLocation.isAshbyRegularLocationCompatible)(
              profileLocation.value,
              regularLocation.value,
              locationTypes
            )
            && (resolvedLocation = regularLocation);
          let originalAnswer = resolvedLocation?.value || "";
          if (rule.$input.setAttribute?.("data-ti-ashby-resolve-stage", "started"),
            console.info("[Ashby][GeoLocation] resolve-start", {
              label: rule.label,
              answerSource: profileLocation && resolvedLocation === profileLocation ? profileLocation.source : "regular",
              hasOriginalAnswer: !!originalAnswer,
              locationTypes: locationTypes
            }),
            !originalAnswer)
            throw console.warn(
              "[Ashby][GeoLocation] resolve-skipped",
              { label: rule.label, reason: "empty-original-answer" }
            ),
              Error("Ashby GeoLocation answer is empty");
          let initialInputValue = rule.$input.value,
            operation = (0, _locationOperation.buildAshbyLocationOperation)({
              currentUrl: this.getCurrentPageUrl(),
              originalAnswer: originalAnswer,
              locationTypes: locationTypes
            }),
            response = await (0, _messaging.sendToBackground)({
              name: "resolveAutofillOperation",
              body: { operation: operation, source: "ashby" }
            });
          if ((0, _cancellation.checkpoint)(),
            false === rule.$input.isConnected || rule.$input.value !== initialInputValue)
            throw Error("Ashby GeoLocation changed during resolution");
          rule.$input.setAttribute?.(
            "data-ti-ashby-resolve-action",
            response?.result?.action ?? "missing"
          ),
            console.info("[Ashby][GeoLocation] resolve-result", {
              label: rule.label,
              action: response?.result?.action ?? "missing",
              selectedCount: response?.result?.selected_values?.length ?? 0
            });
          let resolvedValue = (0, _locationOperation.getAshbyResolvedLocationValue)(response);
          if (!resolvedValue)
            throw rule.$input.setAttribute?.("data-ti-ashby-resolve-stage", "empty-result"),
              Error("Ashby GeoLocation resolve returned empty");
          await (0, _operations.fillResolvedLocationCombobox)(rule, resolvedValue)
        },
        options: { expectArray: true }
      }
    };
    for (let fieldHandler of Object.values(fieldHandlers)) {
      let originalHandler = fieldHandler.handler;
      fieldHandler.handler = (rule, values) => this.withSavedField(
        () => getAshbySaveControl(rule),
        rule.label,
        () => originalHandler(rule, values)
      )
    }
    return fieldHandlers
  }
  async withSavedField(controlSource, label, fillOperation) {
    let operationError;
    if (this.saveBlocked) throw this.saveFailureError ?? new _saveCommit.AshbySaveError("run-stopped");
    let domField = (0, _domProgress.createAshbyDomField)(controlSource, label);
    this.domFields.set(domField.key, domField),
      this.saveSessionStarted && await this.observeSave(() => (0, _saveCommit.continueAshbySaveSession)(), "field");
    try {
      if (await fillOperation() === false) throw new _saveCommit.AshbySaveError("field-operation-failed")
    } catch (error) {
      if (error instanceof _cancellation.CancelledError || error instanceof _cancellation.SkippedError) throw error;
      operationError = error
    }
    let hasPageValue = await (0, _domProgress.readAshbyDomField)(domField);
    if ((0, _domProgress.isAshbyProgressLabel)(this.progressTracker, label)
      && (hasPageValue ? this.progressTracker.updateFilledProgress(label) : this.progressTracker.updateMissedProgress(label)),
      !hasPageValue)
      throw operationError ?? Error("Ashby field has no valid page value");
    if (this.saveSessionStarted
      && await this.observeSave(
        async() => {
          let control = domField.getControl();
          if (!control) throw new _saveCommit.AshbySaveError("field-control-unavailable");
          let saveResult = await (0, _saveCommit.confirmAshbyFieldSaved)(control);
          saveResult.fieldKey && this.savedFields.set(saveResult.fieldKey, { element: control, label: label })
        },
        "field"
      ),
      !await (0, _domProgress.readAshbyDomField)(domField))
      throw (0, _domProgress.isAshbyProgressLabel)(this.progressTracker, label)
        && this.progressTracker.updateMissedProgress(label),
        Error("Ashby page value was cleared after filling")
  }
  async observeSave(saveAction, stage = "run") {
    try {
      return await saveAction()
    } catch (error) {
      if (error instanceof _cancellation.CancelledError || error instanceof _cancellation.SkippedError) throw error;
      error instanceof _saveCommit.AshbySaveError && error.verificationRouteLeft && (this.verificationRouteLeft = true),
        this.saveFailureError
          || (this.saveFailureError = error instanceof _saveCommit.AshbySaveError ? error : new _saveCommit.AshbySaveError("bridge-unavailable"),
            this.saveFailureStage = stage)
    }
  }
  async finishDomProgress() {
    let reconciliation = "unavailable";
    if (this.saveSessionStarted && this.savedFields.size && !this.verificationRouteLeft) {
      let isReconciled = await this.observeSave(() => (0, _saveCommit.reconcileAshbySavedFields)());
      isReconciled && (reconciliation = "completed")
    }
    let domFields = this.verificationRouteLeft
        ? Array.from(this.domFields.values(), domField => ({ ...domField, getControl: () => null }))
        : this.domFields.values(),
      progressSummary = await (0, _domProgress.reconcileAshbyDomProgress)(domFields, this.progressTracker);
    return this.saveFailureError
      && (0, _failureTelemetry.reportAshbySaveFailure)(this.saveFailureError, {
        stage: this.saveFailureStage,
        retryAttempted: false,
        ...progressSummary,
        reconciliation: reconciliation,
        progressBasis: "dom"
      }),
      this.stopDomProgress?.(),
      this.stopDomProgress = this.verificationRouteLeft
        ? undefined
        : (0, _domProgress.watchAshbyDomProgress)(() => this.domFields.values(), this.progressTracker),
      progressSummary
  }
  getSiteName() {
    return "ashby"
  }
  getCurrentPageUrl() {
    return window.location.href
  }
  async runPreFillForm() {
    this.currentRunCountry = "",
      (0, _canonicalSearch.clearAshbyCanonicalSchoolCache)();
    let autofillInfo = await (0, _autofillInfo.useAutofillInfoStore).getState().fetchAutofillInfo().catch(() => null);
    this.currentRunCountry = (0, _autofillCountry.resolveAutofillCountry)(autofillInfo?.location?.country),
      this.taskQueue.add(_operations.preFillForm),
      await this.taskQueue.run()
  }
  async extractFormRules() {
    return await (0, _rules.extractRules)()
  }
  formatAnswer(answer) {
    return (0, _answer2.formatAnswer)(answer)
  }
  getRegularFallbackRecords(rules) {
    let labelCounts = new Map;
    for (let rule of rules) {
      if (isAshbyMainCountryRule(rule)) continue;
      let displayLabel = (0, _fieldLabel.formatFieldLabelForDisplay)(rule.label);
      labelCounts.set(displayLabel, (labelCounts.get(displayLabel) ?? 0) + 1)
    }
    let fallbackRecords = new Map;
    for (let[elementIndex, rule]of rules.entries()) {
      let displayLabel = (0, _fieldLabel.formatFieldLabelForDisplay)(rule.label);
      if ((labelCounts.get(displayLabel) ?? 0) < 2) continue;
      let matchingFillData = this.answer.fillDataList?.filter(fillData => fillData?.name === displayLabel && fillData.elementIndex === elementIndex);
      fallbackRecords.set(
        rule,
        matchingFillData?.length === 1 ? { ...this.answer.regular, [rule.label]: matchingFillData[0].value } : null
      )
    }
    return fallbackRecords
  }
  async getAutofillSnapshot() {
    return (0, _rules.getFormSnapshot)()
  }
  async getSubmitSnapshot() {
    return (0, _rules.getFormSnapshot)()
  }
  getAdditionalAutofillSnapshotData() {
    let educationSnapshot = (0, _rules.getAshbyEducationSnapshot)();
    return educationSnapshot.length > 0 ? { education: educationSnapshot } : {}
  }
  getAdditionalSubmitSnapshotData() {
    let educationSnapshot = (0, _rules.getAshbyEducationSnapshot)();
    return educationSnapshot.length > 0 ? { education: educationSnapshot } : {}
  }
  getSubmitButtonSelector() {
    return this.submitDOMQuery
  }
  getSubmitSuccessSelectors() {
    return (0, _rulesContract.submit).successXpList()
  }
  scheduleInitialCoverLetterCheck() {
    if ("undefined" == typeof window || "undefined" == typeof document) return;
    let runCoverLetterCheck = () => {
        this.checkCoverLetter()
      },
      detectionDelays = (0, _rulesContract.upload).coverLetterDetectionDelaysMs();
    detectionDelays.forEach(delayMs => {
      window.setTimeout(runCoverLetterCheck, delayMs)
    }),
      "undefined" != typeof MutationObserver
        && document.documentElement
        && (this.initialCoverLetterObserver = new MutationObserver(runCoverLetterCheck),
          this.initialCoverLetterObserver.observe(
            document.documentElement,
            { childList: true, subtree: true }
          ),
          window.setTimeout(
            () => {
              this.initialCoverLetterObserver?.disconnect(),
                this.initialCoverLetterObserver = null
            },
            (0, _rulesContract.upload).coverLetterObserverTimeoutMs()
          ))
  }
  async doFillForm(fromAgent = false) {
    this.stopDomProgress?.(),
      await this.initializeFillForm(),
      this.saveBlocked = false,
      this.saveFailureError = null,
      this.saveFailureStage = "run",
      this.savedFields.clear(),
      this.domFields.clear(),
      this.saveSessionStarted = false,
      this.verificationRouteLeft = false;
    try {
      return await this.observeSave(async() => {
        await (0, _saveCommit.beginAshbySaveSession)(),
          this.saveSessionStarted = true
      }),
        await this.fillAshbyForm(fromAgent)
    } catch (error) {
      if (!(error instanceof _saveCommit.AshbySaveError)) throw error;
      return this.saveBlocked = true,
        this.taskQueue.clear(),
        this.saveFailureError ??= error,
        await this.finishDomProgress(),
        await this.finalizeFillForm()
    } finally {
      this.saveSessionStarted && await this.observeSave(() => (0, _saveCommit.endAshbySaveSession)())
    }
  }
  async fillAshbyForm(fromAgent) {
    let rules = await this.extractAndPrepareFormRules(),
      answerResult = await this.requestFormAnswers(rules, fromAgent);
    if ("string" == typeof answerResult) return answerResult;
    answerResult && (this.answer = answerResult),
      (0, _canonicalSearch.prefetchAshbySchoolCanonicalNames)(this.answer?.education);
    let fillableRules = filterRulesWithTrackAnswers(rules, this.answer.regular);
    this.progressTracker.setFieldsRequiredStatus(fillableRules);
    let nonEducationRules = fillableRules.filter(rule => rule.type !== _enums.FIELD_TYPE.EDUCATION);
    for (let rule of nonEducationRules)
      try {
        let domField = (0, _domProgress.createAshbyDomField)(() => getAshbySaveControl(rule), rule.label);
        this.domFields.set(domField.key, domField)
      } catch {}
    let regularRules = nonEducationRules.filter(rule => !isAshbyMainCountryRule(rule)),
      fillSteps = [
        () => this.fillRegularFields(regularRules, this.getRegularFallbackRecords(rules)),
        () => this.fillCountryField(nonEducationRules),
        () => this.fillEducationHistory(),
        () => this.fillCoverLetterFields(),
        () => this.bindSubmitButtonTracking(fillableRules),
        () => this.handleFileUploads(),
        () => this.fillCoverLetterFields()
      ];
    for (let fillStep of fillSteps) {
      this.saveSessionStarted && await this.observeSave(() => (0, _saveCommit.continueAshbySaveSession)());
      try {
        await fillStep()
      } catch (error) {
        if (error instanceof _cancellation.CancelledError || error instanceof _cancellation.SkippedError) throw error;
        this.saveFailureError
          || (this.saveFailureError = error instanceof _saveCommit.AshbySaveError ? error : new _saveCommit.AshbySaveError("field-operation-failed"),
            this.saveFailureStage = "run")
      }
    }
    return this.saveSessionStarted && await this.observeSave(() => (0, _saveCommit.verifyAshbySavedFields)()),
      await this.finishDomProgress(),
      this.saveBlocked = true,
      await this.finalizeFillForm()
  }
  async fillCoverLetterFields() {
    this.saveBlocked || await super.fillCoverLetterFields()
  }
  async fillCountryField(rules) {
    let countryRule = rules.find(isAshbyMainCountryRule);
    if (!countryRule) return;
    if (!this.currentRunCountry) {
      this.progressTracker.updateMissedProgress(countryRule.label);
      return
    }
    let mainCountryRule = countryRule,
      countryInput = mainCountryRule.$input;
    countryInput
      && ("text" === countryInput.type || "TEXTAREA" === countryInput.tagName)
      && (this.taskQueue.add(async() => {
        await this.withSavedField(countryInput, mainCountryRule.label, async() => {
          let isCountrySelected = await (0, _operations.fillAshbyCountryCombobox)(countryInput, this.currentRunCountry);
          if (!isCountrySelected)
            throw this.progressTracker.updateMissedProgress(mainCountryRule.label),
              Error("Ashby country selection failed")
        })
      }),
        await this.taskQueue.run())
  }
  async handleFileUploads() {
    if (this.disableUploadResume
      ? (this.saveSessionStarted && await this.observeSave(() => (0, _saveCommit.waitForAshbySaveIdle)()),
        await (0, _operations.clearExistingResume)(document),
        this.saveSessionStarted && await this.observeSave(() => (0, _saveCommit.waitForAshbySaveIdle)()),
        this.progressTracker.updateMissedProgress("Resume/CV"))
      : this.taskQueue.add(async() => {
        let resumeInput = (0, _operations.getAshbyResumeInput)();
        if (!resumeInput) return;
        let isResumeUploaded = false;
        await this.withSavedField(
          resumeInput,
          "Resume/CV",
          () => (0, _operations.uploadResume)(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, () => {
            isResumeUploaded = true
          })
        ),
          isResumeUploaded && this.progressTracker.updateFilledProgress("Resume/CV")
      }),
      this.coverLetter?.coverLetterId) {
      let coverLetter = this.coverLetter;
      this.taskQueue.add(async() => {
        let coverLetterInput = (0, _operations.getAshbyCoverLetterInput)();
        if (!coverLetterInput) return;
        let isCoverLetterUploaded = false;
        await this.withSavedField(
          coverLetterInput,
          "Cover Letter",
          () => (0, _operations.uploadCoverLetter)(coverLetter, this.progressTracker.updateFieldRequiredStatus, () => {
            isCoverLetterUploaded = true
          })
        ),
          isCoverLetterUploaded && this.progressTracker.updateFilledProgress("Cover Letter")
      })
    }
    await this.taskQueue.run()
  }
  async fillEducationHistory() {
    let educationList = Array.isArray(this.answer?.education) ? this.answer.education : [];
    if (0 === educationList.length) return;
    this.saveSessionStarted && await this.observeSave(() => (0, _saveCommit.waitForAshbySaveIdle)()),
      await (0, _operations.syncEducationHistorySections)(educationList.length),
      this.saveSessionStarted && await this.observeSave(() => (0, _saveCommit.waitForAshbySaveIdle)());
    let educationRules = (0, _rules.getEducationRules)();
    (0, _dom2.setSectionResultFocusRules)(_enums.FIELD_TYPE.EDUCATION, educationRules);
    let educationOperations = (0, _answer.getEducationOperations)(
      educationRules,
      educationList,
      this.operationConfig,
      undefined,
      (0, _answer.sectionProgressCallbacks)("Education History", this.progressTracker)
    );
    for (let operation of educationOperations) this.taskQueue.add(operation);
    await this.taskQueue.run()
  }
  async checkCoverLetter() {
    (0, _dom.postCoverLetterStatus)((0, _operations.getAshbyCoverLetterStatus)())
  }
  submitApplication() {
    let submitButton = (0, _xpath.getFirstOrderedNodeSafe)(this.submitDOMQuery);
    if (submitButton) {
      submitButton?.click();
      let observer = new MutationObserver((mutations, _observer) => {
          for (let mutation of mutations)
            "childList" === mutation.type
              && mutation.addedNodes.forEach(addedNode => {
                addedNode.nodeType === Node.ELEMENT_NODE
                  && addedNode.classList.contains((0, _rulesContract.submit).successContainerClass())
                  && window.top?.postMessage(
                    _string.cleanObject({ type: _enums.MESSAGE_EVENTS.agentSubmitClicked }),
                    { targetOrigin: "*" }
                  )
              })
        }),
        observerConfig = { childList: true, subtree: true };
      observer.observe(document.body, observerConfig)
    }
  }
}
function getAshbySaveControl(rule) {
  let control = rule.$input
    ?? rule.$label?.closest?.(_domProgress.ASHBY_DOM_FIELD_SELECTOR)
      ?.querySelector?.("input, textarea, select")
    ?? rule.$label;
  if (!control)
    throw new _saveCommit.AshbySaveError(
      "field-control-unavailable",
      [],
      [],
      { action: "check", elapsedMs: 0 }
    );
  return control
}
function isAshbyMainCountryRule(rule) {
  let normalizedLabel = String(rule.label ?? "")
    .replace(
      (0, _rulesContract.countryFill).requiredMarkStripPattern(),
      ""
    )
    .replace(
      /\s+/g,
      " "
    )
    .trim()
    .toLowerCase();
  if (normalizedLabel !== (0, _rulesContract.countryFill).labelText()) return false;
  let input = rule.$input;
  return !!input?.closest?.(_rulesContract.countryFill.fieldPathCss())
}
function filterRulesWithTrackAnswers(rules, regularAnswers) {
  return rules.filter(rule => hasSchoolAnswerForTrackRule(rule, regularAnswers))
}
function hasSchoolAnswerForTrackRule(rule, regularAnswers) {
  if (!isEducationTrackLabel(rule.label)) return true;
  let trackSuffix = getTrackSuffix(rule.label);
  if (!trackSuffix) return true;
  let schoolTrackKey = findSchoolTrackKey(trackSuffix, regularAnswers);
  return !!schoolTrackKey && hasAnswerValue(regularAnswers[schoolTrackKey])
}
function isEducationTrackLabel(label) {
  let lowerLabel = label.toLowerCase();
  return (0, _rulesContract.tracks).educationTrackPrefixes().some(prefix => lowerLabel.startsWith(prefix))
}
function getTrackSuffix(label) {
  let match = label.match((0, _rulesContract.tracks).trackSuffixPattern());
  return match?.[1]?.trim().toLowerCase() || ""
}
function findSchoolTrackKey(trackSuffix, regularAnswers) {
  let schoolTrackPrefix = (0, _rulesContract.tracks).schoolTrackPrefix();
  for (let answerKey of Object.keys(regularAnswers || {}))
    if (schoolTrackPrefix
      && answerKey.toLowerCase().startsWith(schoolTrackPrefix)
      && getTrackSuffix(answerKey) === trackSuffix) return answerKey;
  return ""
}
function hasAnswerValue(answerValue) {
  return Array.isArray(answerValue)
    ? answerValue.some(item => "" !== String(item ?? "").trim())
    : "" !== String(answerValue ?? "").trim()
}

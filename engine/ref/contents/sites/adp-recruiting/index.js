var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "AdpRecruiting", () => AdpRecruiting);
var _autofillFieldReporting = require("~utils/autofill-field-reporting"),
  _sectionResults = require("~contents/methods/section-results"),
  _autofillCountry = require("~contents/shared/autofill-country"),
  _cancellation = require("~contents/methods/cancellation"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _track = require("~contents/methods/track"),
  _enums = require("~core/enums"),
  _http = require("~enums/http"),
  _autofillInfo = require("~store/autofillInfo"),
  _string = require("~utils/string"),
  _signinFlow = require("../adp-shared/signin-flow"),
  _vsidRace = require("../adp-shared/vsid-race"),
  _baseFiller = require("../base-filler"),
  _answer2 = require("./answer"),
  _ruleAnswers = require("./rule-answers"),
  _manualConsent = require("../adp-shared/manual-consent"),
  _operations = require("./operations"),
  _rules = require("./rules"),
  _documentUpload = require("./document-upload");
function isSubmitApplicationTarget(target) {
  if (!(target instanceof Element)) return false;
  let button = target.closest("button, input[type='submit'], input[type='button'], [role='button']");
  if (!button) return false;
  let buttonText = (button.textContent || "").replace(/\s+/g, " ").trim();
  return /submit\s+application/i.test(buttonText) || /^submit\b/i.test(buttonText)
}
function findPagerNextElement(target) {
  if (!(target instanceof Element) || isSubmitApplicationTarget(target)) return null;
  let appGoButton = target.closest("div.appGo.center");
  if (appGoButton) return appGoButton;
  let pagerNextButton = target.closest(`[data-dojo-attach-point="${_rules.ADP_RECRUITING_PAGER_NEXT_ATTACH}"]`);
  if (pagerNextButton) return pagerNextButton;
  let legacyPagerNextButton = target.closest('[data-dojo-attach-point="thePagerNext"]');
  if (legacyPagerNextButton) return legacyPagerNextButton;
  let currentElement = target;
  for (; currentElement;) {
    let attachPoint = currentElement.getAttribute("data-dojo-attach-point") || "";
    if (/pager/i.test(attachPoint) && /next/i.test(attachPoint)) return currentElement;
    currentElement = currentElement.parentElement
  }
  let columnContainer = target.closest(".two.column");
  if (columnContainer) {
    let appGoButtons = columnContainer.querySelectorAll("div.appGo.center");
    for (let i = appGoButtons.length - 1; i >= 0; i--) {
      let candidate = appGoButtons[i];
      if (candidate.contains(target)) return candidate
    }
  }
  return null
}
function isPagerElementDisabled(element) {
  if ("true" === element.getAttribute("aria-disabled") || element.classList.contains("dijitDisabled"))
    return true;
  let parent = element.parentElement;
  if (parent?.classList.contains("dijitDisabled")) return true;
  let computedStyle = window.getComputedStyle(element);
  return "none" === computedStyle.display || "hidden" === computedStyle.visibility
}
class AdpRecruiting extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: (rule, value) => (0, _dom.fillInputTextField)(rule.$input, value),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.CHECKBOX]: {
        handler: (rule, values) => (0, _dom.fillCheckBoxesField)(rule, values),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.SELECT]: {
        handler: (rule, values) => (0, _operations.fillCustomSelectField)(rule?.$input, values, this.currentLocation),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, values) => (0, _operations.fillRadioGroupField)(rule, values),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.MULTI_SELECT]: {
        handler: (rule, values) => (0, _operations.fillNativeMultiSelectField)(
          rule.$input,
          (Array.isArray(values) ? values : [values]).map(String)
        ),
        options: { expectArray: true }
      }
    }
  }
  async extractFormRules() {
    let rules = await (0, _rules.getRules)({ optionCache: this.selectOptionCache });
    return rules.filter(rule => !(0, _manualConsent.isOptionalAdpSmsConsentRule)(rule))
  }
  getSiteName() {
    return "adp-recruiting"
  }
  formatAnswer(response) {
    return (0, _answer2.formatAnswer)(response)
  }
  async getAutofillSnapshot() {
    return (0, _rules.getFormSnapshot)()
  }
  async getSubmitSnapshot() {
    return (0, _rules.getFormSnapshot)()
  }
  async executeSiteSpecificSteps() {}
  isCountryRule(rule) {
    return rule.type === _enums.FIELD_TYPE.SELECT && /^country$/i.test(rule.label)
  }
  isStateProvinceRule(rule) {
    if (rule.type !== _enums.FIELD_TYPE.SELECT) return false;
    let normalizedLabel = rule.label.replace(/[^a-z]/gi, "").toLowerCase();
    return [
      "state", "province", "stateprovince", "provincestate", "stateregion", "stateterritory",
      "stateprov", "stateprovinceterritory"
    ].includes(normalizedLabel)
  }
  getRulesWithoutClientLocationRules(rules) {
    return rules.filter(rule => !this.isCountryRule(rule) && !this.isStateProvinceRule(rule))
  }
  async fillRegularFields(rules) {
    let operations = this.getRecruitingRegularOperations(this.getRulesWithoutClientLocationRules(rules));
    for (let operation of operations) this.taskQueue.add(operation);
    await this.taskQueue.run()
  }
  rememberRuleAnswers(rules, answer) {
    for (let[rule, ruleAnswers]of (0, _ruleAnswers.buildRecruitingRuleAnswerRecords)(rules, answer))
      this.ruleAnswerRecords.set(rule, ruleAnswers)
  }
  getRecruitingRegularOperations(rules) {
    return rules.flatMap(rule => (0, _answer.getRegularOperations)(
      [rule],
      this.ruleAnswerRecords.get(rule) || this.answer.regular,
      this.operationConfig
    ))
  }
  async requestFormAnswers(rules, fromAgent, options = {}) {
    let answer = await super.requestFormAnswers(rules, fromAgent, options);
    return answer && "string" != typeof answer && this.rememberRuleAnswers(rules, answer),
      answer
  }
  async filterNewComboQuestionRules(rules) {
    return this.getRulesWithoutClientLocationRules(rules)
      .filter(rule => !(0, _rules.isAdpRecruitingVsidRaceRule)(rule))
  }
  async fillCountryRuleDirectly(rules, location) {
    let countryRule = rules.find(rule => this.isCountryRule(rule));
    if (!countryRule) return false;
    let countryValue = (0, _operations.normalizeRecruitingCountryValue)(location.country);
    if (!countryValue) return this.progressTracker.updateMissedProgress(countryRule.label),
      false;
    let isFilled = await (0, _operations.fillCustomSelectField)(countryRule.$input, countryValue, location);
    return isFilled
      ? this.progressTracker.updateFilledProgress(countryRule.label)
      : this.progressTracker.updateMissedProgress(countryRule.label),
      isFilled
  }
  async fillStateRuleDirectly(rules, location) {
    let stateRule = rules.find(rule => this.isStateProvinceRule(rule));
    if (!stateRule) return false;
    let stateValue = location.state.trim();
    if (!stateValue) return this.progressTracker.updateMissedProgress(stateRule.label),
      false;
    let isFilled = await (0, _operations.fillCustomSelectField)(stateRule.$input, stateValue, location);
    return isFilled
      ? this.progressTracker.updateFilledProgress(stateRule.label)
      : this.progressTracker.updateMissedProgress(stateRule.label),
      isFilled
  }
  async checkCoverLetter() {
    let reportCoverLetterStatus = () => {
      let status = (0, _documentUpload.getRecruitingCoverLetterStatus)();
      status !== this.lastCoverLetterStatus
        && (this.lastCoverLetterStatus = status,
          console.info("[ADP Recruiting][Documents] cover letter availability", { status: status }),
          (0, _dom.postCoverLetterStatus)(status))
    };
    reportCoverLetterStatus(),
      !this.coverLetterObserver
        && document.body
        && (this.coverLetterObserver = new MutationObserver(reportCoverLetterStatus),
          this.coverLetterObserver.observe(document.body, { childList: true, subtree: true }))
  }
  queueCoverLetterUpload() {
    let coverLetterStatus = (0, _documentUpload.getRecruitingCoverLetterStatus)();
    if (!coverLetterStatus) return;
    if (this.progressTracker.updateFieldRequiredStatus({
      label: "Cover Letter",
      required: "required" === coverLetterStatus,
      type: "file"
    }),
      !this.coverLetter?.coverLetterId || !this.coverLetter.coverLetterName) {
      console.info("[ADP Recruiting][Documents] cover letter payload unavailable"),
        this.progressTracker.updateMissedProgress("Cover Letter");
      return
    }
    let coverLetterPayload = {
      coverLetterId: this.coverLetter.coverLetterId,
      coverLetterName: this.coverLetter.coverLetterName,
      markdown: this.coverLetter.markdown,
      useLegacyDownload: this.coverLetter.useLegacyDownload
    };
    this.taskQueue.add(async() => {
      try {
        await (0, _operations.uploadCoverLetter)(
          coverLetterPayload,
          this.progressTracker.updateFieldRequiredStatus,
          this.progressTracker.updateFilledProgress
        )
      } catch (error) {
        if (error instanceof _cancellation.CancelledError) throw error;
        console.error(
          "[ADP Recruiting][Documents] cover letter upload failed",
          { reason: error instanceof Error ? error.name : "unknown" }
        ),
          this.progressTracker.updateMissedProgress("Cover Letter")
      }
    })
  }
  async uploadResumeOnly() {
    let hasResumeInput = (0, _operations.hasResumeUploadInput)();
    this.progressTracker.setFieldsRequiredStatus(hasResumeInput ? [{ label: "Resume/CV", required: true }] : []),
      hasResumeInput && this.progressTracker.updateMissedProgress("Resume/CV");
    let errorCode = null;
    return (hasResumeInput
      && !this.disableUploadResume
      && this.taskQueue.add(async() => {
        try {
          await (0, _operations.uploadResume)(
            this.resumeInfo,
            this.progressTracker.updateFieldRequiredStatus,
            this.progressTracker.updateFilledProgress
          )
        } catch (error) {
          if (error instanceof _cancellation.CancelledError) throw error;
          if (this.progressTracker.updateMissedProgress("Resume/CV"),
            error instanceof _answer.ResumeMissingCodeError
              || error instanceof Error && error.message === _answer.NO_RESUME_FOUND_ERROR) {
            errorCode = error instanceof _answer.ResumeMissingCodeError ? error.message : _http.CUSTOM_ERROR_CODES.RESUME_MISSING_KEY,
              (0, _track.sendHttpStatusMessage)(errorCode);
            return
          }
          console.error("[ADP Recruiting] resume-only upload failed:", error)
        }
      }),
      this.queueCoverLetterUpload(),
      await this.taskQueue.run(),
      errorCode)
      ? errorCode
      : ((0, _track.postStatus)("filling", this.progressTracker.fieldStatus, this.timeTrace),
        this.progressTracker.generateFinalProgress())
  }
  async fillDeferredAdpRecruitingVsidRace(deferredRaceRules, hasVsidRaceDependency, fromAgent) {
    await (0, _vsidRace.fillDeferredAdpVsidRace)({
      logPrefix: "[ADP Recruiting]",
      deferredRaceRules: deferredRaceRules,
      hasVsidRaceDependency: hasVsidRaceDependency,
      isRaceRequiredAfterEthnicity: _rules.isAdpRecruitingVsidRaceRequiredAfterEthnicity,
      getEnabledRaceRule: _rules.getEnabledAdpRecruitingVsidRaceRule,
      markRequired: raceRule => this.progressTracker.updateFieldRequiredStatus(raceRule),
      markMissed: label => this.progressTracker.updateMissedProgress(label),
      requestRaceAnswer: raceRule => this.requestFormAnswers([raceRule], fromAgent, { updateTimeTrace: false }),
      mergeRaceAnswer: raceAnswer => {
        this.answer.regular = { ...this.answer.regular, ...raceAnswer.regular },
          this.answer.fillDataList = [...this.answer.fillDataList || [], ...raceAnswer.fillDataList || []]
      },
      getOperation: raceRule => this.operationConfig[raceRule.type],
      getRegularAnswers: () => this.answer.regular
    })
  }
  async doFillForm(fromAgent) {
    if (this.resetFalconResponseAccumulator(),
      this.selectOptionCache = new Map,
      this.ruleAnswerRecords = new WeakMap,
      this.recruitingPagerCaptureHandler
        && (document.removeEventListener("click", this.recruitingPagerCaptureHandler, true),
          this.recruitingPagerCaptureHandler = null),
      await (0, _signinFlow.tryFillAdpSignIn)(this.progressTracker, () => this.taskQueue.clear()))
      return this.finalizeFillForm();
    this.timeTrace.rulesParseStartTime = Date.now(),
      this.progressTracker.clear(),
      this.taskQueue.clear(),
      this.taskQueue.add(_operations.preFillForm),
      await this.taskQueue.run(),
      this.taskQueue.add(async() => {
        await (0, _operations.preclickAddButtons)()
      }),
      await this.taskQueue.run();
    let autofillInfo = await (0, _autofillInfo.useAutofillInfoStore).getState().fetchAutofillInfo();
    this.currentLocation = {
      country: (0, _autofillCountry.resolveAutofillCountry)(autofillInfo?.location?.country),
      state: String(autofillInfo?.location?.state ?? "").trim()
    };
    let formRules = await this.extractAndPrepareFormRules(),
      { readyRules: readyRules, deferredRaceRules: deferredRaceRules } = (0, _rules.partitionAdpRecruitingVsidRaceRules)(formRules),
      hasVsidRaceDependency = (0, _rules.hasAdpRecruitingVsidRaceDependency)();
    if (this.progressTracker.setFieldsRequiredStatus(readyRules),
      0 === readyRules.length) {
      if ((0, _operations.hasResumeUploadInput)() || (0, _documentUpload.getRecruitingCoverLetterStatus)()) {
        let now = Date.now();
        return this.timeTrace.requestStartTime = now,
          this.timeTrace.fillStartTime = now,
          await this.uploadResumeOnly()
      }
      return this.progressTracker.generateFinalProgress()
    }
    try {
      this.token || (this.token = await (0, _answer.getSiteToken)()),
        this.timeTrace.requestStartTime = Date.now();
      let falconResponseRun = this.captureFalconResponseRun(),
        response = await (0, _answer.getElementRules)(
          readyRules,
          "adp-recruiting",
          this.token,
          fromAgent,
          this.resumeInfo.id,
          this.resumeInfo.tailorId
        );
      this.recordFalconResponse(response, falconResponseRun),
        this.answer = (0, _answer2.formatAnswer)(response),
        this.rememberRuleAnswers(readyRules, this.answer),
        this.timeTrace.fillStartTime = Date.now()
    } catch (error) {
      if (error instanceof _answer.HTTPError || error instanceof _answer.ResumeMissingCodeError)
        return (0, _track.sendHttpStatusMessage)(error.message),
          error.message;
      console.error("Unknown error occurred:", error)
    }
    (0, _cancellation.checkpoint)();
    let submitButtonText = (0, _rules.getSubmitButtonText)();
    (0, _track.bindSubmitButton)(
      submitButtonText,
      this.progressTracker.fieldStatus,
      this.timeTrace
    ),
      await this.fillCountryRuleDirectly(readyRules, this.currentLocation),
      await this.fillStateRuleDirectly(readyRules, this.currentLocation);
    let regularRules = this.getRulesWithoutClientLocationRules(readyRules),
      regularOperations = this.getRecruitingRegularOperations(regularRules);
    for (let operation of regularOperations) this.taskQueue.add(operation);
    await this.taskQueue.run(),
      await this.fillDeferredAdpRecruitingVsidRace(deferredRaceRules, hasVsidRaceDependency, fromAgent);
    let autofilledRules = await this.runComboQuestionAutofillIfNeeded([...readyRules, ...deferredRaceRules], fromAgent);
    if ("string" == typeof autofilledRules) return autofilledRules;
    let educationReporter = (0, _sectionResults.createSequentialSectionResultReporter)(
        "education",
        this.progressTracker,
        "education"
      ),
      isEducationSkipped = false;
    for (let i = 0; i < this.answer.education.length; i++) {
      let education = this.answer.education[i],
        eduRules = await (0, _rules.getEduRules)(),
        educationOperations = (0, _answer.getEducationOperations)(eduRules, [education], this.operationConfig, undefined, {
          ...educationReporter.forRecord(i, eduRules.slice(0, 1)),
          onSkipped: () => {
            isEducationSkipped = true
          }
        });
      for (let educationOperation of educationOperations) this.taskQueue.add(educationOperation);
      if (await this.taskQueue.run(), isEducationSkipped) break
    }
    isEducationSkipped
      ? this.progressTracker.updateMissedProgress("Education")
      : this.answer.education.length > 0 && this.progressTracker.updateFilledProgress("Education");
    let employmentReporter = (0, _sectionResults.createSequentialSectionResultReporter)(
        "employment",
        this.progressTracker,
        "experience"
      ),
      isEmploymentSkipped = false;
    for (let j = 0; j < this.answer.workExperience.length; j++) {
      let experience = this.answer.workExperience[j],
        visibleEmploymentCount = (0, _operations.getVisibleEmploymentCount)();
      j >= visibleEmploymentCount
        && (this.taskQueue.add(async() => {
          await (0, _operations.addSingleEmploymentSection)()
        }),
          await this.taskQueue.run());
      let expRules = await (0, _rules.getExpRules)(),
        employmentOperations = (0, _answer.getEmploymentOperations)(expRules, [experience], this.operationConfig, undefined, {
          ...employmentReporter.forRecord(j, expRules.slice(0, 1)),
          onSkipped: () => {
            isEmploymentSkipped = true
          }
        });
      for (let employmentOperation of employmentOperations)
        this.taskQueue.add(employmentOperation);
      if (await this.taskQueue.run(), isEmploymentSkipped) break
    }
    isEmploymentSkipped
      ? this.progressTracker.updateMissedProgress("Employment")
      : this.answer.workExperience.length > 0 && this.progressTracker.updateFilledProgress("Employment");
    let hasResumeInput = (0, _operations.hasResumeUploadInput)();
    hasResumeInput
      && (this.progressTracker.updateFieldRequiredStatus({ label: "Resume/CV", required: true }),
        this.progressTracker.updateMissedProgress("Resume/CV")),
      hasResumeInput && !this.disableUploadResume
        ? this.taskQueue.add(async() => {
          await (0, _operations.uploadResume)(
            this.resumeInfo,
            this.progressTracker.updateFieldRequiredStatus,
            this.progressTracker.updateFilledProgress
          )
        })
        : hasResumeInput && this.progressTracker.updateMissedProgress("Resume/CV"),
      this.queueCoverLetterUpload(),
      this.taskQueue.add(() => {}),
      await this.taskQueue.run(),
      (0, _operations.syncFilledTextProgressFromCurrentValues)(
        autofilledRules,
        this.progressTracker.fieldStatus,
        this.progressTracker.updateFilledProgress
      );
    let formSnapshot = (0, _rules.getFormSnapshot)(),
      reportingFields = (0, _autofillFieldReporting.snapshotAutofillReportingFields)(this.progressTracker.fieldStatus.fieldRequiredStatus);
    return this.recruitingPagerCaptureHandler = event => {
      let pagerNextElement = findPagerNextElement(event.target);
      pagerNextElement?.isConnected
        && (isPagerElementDisabled(pagerNextElement) || (0, _rules.submitHandler)(formSnapshot, this.answer, reportingFields))
    },
      document.addEventListener("click", this.recruitingPagerCaptureHandler, true),
      (0, _track.postStatus)("filling", this.progressTracker.fieldStatus, this.timeTrace),
      window.top?.postMessage(
        _string.cleanObject({
          type: _enums.MESSAGE_EVENTS.autoFillResultFromIframe,
          data: this.progressTracker.fieldStatus
        }),
        { targetOrigin: "*" }
      ),
      this.progressTracker.generateFinalProgress()
  }
  submitApplication() {}
  constructor(...args) {
    super(...args),
      this.recruitingPagerCaptureHandler = null,
      this.currentLocation = { country: "", state: "" },
      this.hasComboQuestions = true,
      this.comboQuestionSettleDelayMs = 500,
      this.comboQuestionMaxRounds = 20,
      this.selectOptionCache = new Map,
      this.ruleAnswerRecords = new WeakMap,
      this.coverLetterObserver = null,
      this.lastCoverLetterStatus = null
  }
}

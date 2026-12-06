var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Apple", () => Apple);
var _autofillFieldReporting = require("~utils/autofill-field-reporting"),
  _cancellation = require("~contents/methods/cancellation"),
  _answer = require("~contents/methods/answer"),
  _rules = require("~contents/methods/rules"),
  _dom = require("~contents/methods/dom"),
  _track = require("~contents/methods/track"),
  _operations = require("~contents/sites/apple/operations"),
  _answer2 = require("~contents/sites/apple/answer"),
  _country = require("~contents/sites/apple/country"),
  _rules2 = require("~contents/sites/apple/rules"),
  _dom2 = require("~core/dom"),
  _enums = require("~core/enums"),
  _autofillInfo = require("~store/autofillInfo"),
  _delay = require("~utils/delay"),
  _baseFiller = require("../base-filler");
let SITE_NAME = "apple";
class Apple extends _baseFiller.BaseFiller {
  constructor() {
    super(),
      this.continueButtonHandler = null,
      this.activeFillPromise = null,
      this.lastFillFromAgent = false,
      this.continueRefillCaptureHandler = null,
      this.lastContinueRefillAt = 0,
      this.coverLetterStatusObserver = null,
      this.coverLetterStatusTimer = null,
      this.lastCoverLetterStatus = null,
      this.currentRunCountryCommitted = false,
      this.bindCoverLetterStatusObserver()
  }
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: (rule, value) => {
          if ("Skills" === rule.label || "apply-skills-typeahead-suggestion-textbox" === rule.$input.id) {
            let skills = this.answer?.skills;
            return (0, _operations.fillSkills)(skills)
          }
          return (0, _operations.fillInputTextField)(rule.$input, value, rule.label)
        },
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.LISTBOX]: {
        handler: (rule, value) => {
          if ("Skills" === rule.label || rule.$input?.id === "apply-skills-typeahead-suggestion-textbox") {
            let skills = this.answer?.skills?.length ? this.answer.skills : value;
            return (0, _operations.fillSkills)(skills)
          }
          return (0, _operations.fillListbox)(rule.$input, value, rule.label)
        },
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.SELECT]: {
        handler: (rule, values) => rule.$input instanceof HTMLSelectElement
          ? (0, _operations.fillSelectField)(rule.$input, values, rule.label)
          : (0, _operations.fillCustomDropdown)(rule.$input, values, rule.label),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.CHECKBOX]: {
        handler: (rule, values) => (0, _operations.fillRadioGroup)(rule, values),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.DATE]: {
        handler: (rule, value) => (0, _operations.fillSplitDate)(rule, value),
        options: { expectArray: false }
      }
    }
  }
  async extractFormRules() {
    return await (0, _rules2.getRules)()
  }
  getSiteName() {
    return SITE_NAME
  }
  formatAnswer(rawAnswer) {
    return (0, _answer2.formatAnswer)(rawAnswer)
  }
  async getAutofillSnapshot() {
    return (0, _rules2.getFormSnapshot)()
  }
  async getSubmitSnapshot() {
    return (0, _rules2.getFormSnapshot)()
  }
  async executeSiteSpecificSteps() {}
  async checkCoverLetter() {
    this.syncCoverLetterStatus(true)
  }
  syncCoverLetterStatus(force = false) {
    let coverLetterStatus = (0, _operations.getAppleCoverLetterStatus)();
    (force || coverLetterStatus !== this.lastCoverLetterStatus)
      && (this.lastCoverLetterStatus = coverLetterStatus,
        (0, _dom.postCoverLetterStatus)(coverLetterStatus))
  }
  scheduleCoverLetterStatusSync(force = false) {
    this.coverLetterStatusTimer && window.clearTimeout(this.coverLetterStatusTimer),
      this.coverLetterStatusTimer = window.setTimeout(() => {
        this.syncCoverLetterStatus(force)
      }, 150)
  }
  bindCoverLetterStatusObserver() {
    if (this.coverLetterStatusObserver || !document.body) {
      this.scheduleCoverLetterStatusSync(true);
      return
    }
    this.coverLetterStatusObserver = new MutationObserver(() => {
      this.scheduleCoverLetterStatusSync()
    }),
      this.coverLetterStatusObserver.observe(
        document.body,
        { childList: true, subtree: true, attributes: true, characterData: true }
      ),
      this.scheduleCoverLetterStatusSync(true)
  }
  async doFillForm(fromAgent) {
    if (this.lastFillFromAgent = fromAgent,
      this.bindContinueRefillListener(),
      this.activeFillPromise)
      return await this.activeFillPromise;
    this.activeFillPromise = this.runFillForm(fromAgent);
    try {
      return await this.activeFillPromise
    } finally {
      this.activeFillPromise = null
    }
  }
  getCurrentStepFingerprint() {
    let stepLabelElement = document.querySelector('li.apply-progress-step[aria-current="step"] .apply-progress-label span'),
      stepTitle = stepLabelElement?.textContent?.trim().toLowerCase() || "",
      formContainer = document.getElementById("apply-profileInformation-form") || document.querySelector("main"),
      formIdentifier = formContainer?.getAttribute("id") || formContainer?.getAttribute("aria-label") || formContainer?.className || "";
    return`${stepTitle}::${formIdentifier}`
  }
  bindContinueRefillListener() {
    if (this.continueRefillCaptureHandler) return;
    let refillCooldownMs = 2500;
    this.continueRefillCaptureHandler = event => {
      let target = event.target;
      if (!(target instanceof Element)) return;
      let continueButton = target.closest("#apply-step-continue-button");
      if (!continueButton?.isConnected || continueButton.disabled || "true" === continueButton.getAttribute("aria-disabled")) return;
      let previousFingerprint = this.getCurrentStepFingerprint(),
        now = Date.now();
      now - this.lastContinueRefillAt < refillCooldownMs
        || (this.lastContinueRefillAt = now,
          window.setTimeout(
            () => {
              let pollStartTime = Date.now(),
                pollForStepChange = () => {
                  let currentFingerprint = this.getCurrentStepFingerprint();
                  if (currentFingerprint && currentFingerprint !== previousFingerprint) {
                    this.scheduleCoverLetterStatusSync(true),
                      this.fillForm(this.lastFillFromAgent);
                    return
                  }
                  Date.now() - pollStartTime > 8e3 || window.setTimeout(pollForStepChange, 300)
                };
              pollForStepChange()
            },
            1200
          ))
    },
      document.addEventListener("click", this.continueRefillCaptureHandler, true)
  }
  async runFillForm(fromAgent = false) {
    this.resetFalconResponseAccumulator(),
      await this.taskQueue.run();
    let stepLabelElement = document.querySelector('li.apply-progress-step[aria-current="step"] .apply-progress-label span'),
      stepTitle = stepLabelElement?.textContent?.trim().toLowerCase() || "";
    if (stepTitle.includes("resume") && stepTitle.includes("add")) {
      this.timeTrace.rulesParseStartTime = Date.now(),
        this.progressTracker.clear(),
        this.taskQueue.clear(),
        this.disableUploadResume
          || (this.taskQueue.add(async() => {
            await (0, _operations.uploadResume)(
              this.resumeInfo,
              this.progressTracker.updateFieldRequiredStatus,
              this.progressTracker.updateFilledProgress
            )
          }),
            await this.taskQueue.run());
      let resumeStepSnapshot = (0, _rules2.getFormSnapshot)(),
        resumeContinueButton = document.getElementById("apply-step-continue-button");
      return resumeContinueButton
        && (this.continueButtonHandler && resumeContinueButton.removeEventListener("click", this.continueButtonHandler),
          this.continueButtonHandler = (0, _operations.submitHandler).bind(
            null,
            resumeStepSnapshot,
            (0, _autofillFieldReporting.snapshotAutofillReportingFields)(this.progressTracker.fieldStatus.fieldRequiredStatus)
          ),
          resumeContinueButton.addEventListener("click", this.continueButtonHandler)),
        (0, _track.postStatus)("filling", this.progressTracker.fieldStatus, this.timeTrace),
        this.progressTracker.generateFinalProgress()
    }
    if (this.timeTrace.rulesParseStartTime = Date.now(),
      this.progressTracker.clear(),
      this.taskQueue.clear(),
      stepTitle.includes("profile") && stepTitle.includes("information")) {
      let manualOption = document.getElementById("manualOption"),
        resumeOption = document.getElementById("resumeOption");
      if ((manualOption || resumeOption)
        && (this.taskQueue.add(_operations.selectManualFillOption),
          await this.taskQueue.run(),
          await (0, _operations.waitPageClean)(),
          await (0, _delay.delay)(1200),
          !document.getElementById("apply-profileInformation-form")))
        return console.warn("[Apple] Profile Information form did not appear after selecting manual fill"),
          (0, _track.postStatus)("filling", this.progressTracker.fieldStatus, this.timeTrace),
          this.progressTracker.generateFinalProgress()
    }
    this.taskQueue.add(_operations.preclickAddButtons),
      await this.taskQueue.run(),
      this.currentRunCountryCommitted = false;
    let autofillInfo = null;
    try {
      autofillInfo = await (0, _autofillInfo.useAutofillInfoStore).getState().fetchAutofillInfo()
    } catch {
      console.warn("[Apple][Country] fresh Autofill Information fetch failed")
    }
    (0, _cancellation.checkpoint)();
    let countryResult = await (0, _country.prefillAppleCountry)(
      autofillInfo?.location?.country,
      document,
      { checkpoint: _cancellation.checkpoint }
    );
    this.currentRunCountryCommitted = countryResult.committed;
    let allRules = await this.extractAndPrepareFormRules(),
      nonCountryRules = allRules.filter(rule => !(0, _country.isMainAppleCountryRule)(rule)),
      deferredDependentRules = countryResult.dependentsSettled ? [] : nonCountryRules.filter(_country.isAppleCountryDependentRule),
      regularRules = countryResult.dependentsSettled
        ? nonCountryRules
        : nonCountryRules.filter(rule => !(0, _country.isAppleCountryDependentRule)(rule));
    this.progressTracker.setFieldsRequiredStatus(allRules);
    let mainCountryRules = allRules.filter(_country.isMainAppleCountryRule);
    for (let countryRule of mainCountryRules)
      this.currentRunCountryCommitted
        ? this.progressTracker.updateFilledProgress(countryRule.label)
        : this.progressTracker.updateMissedProgress(countryRule.label);
    if ("ambiguous" === countryResult.discovery) {
      for (let ambiguousDependentRule of deferredDependentRules)
        this.progressTracker.updateMissedProgress(ambiguousDependentRule.label);
      return console.warn("[Apple][Country] skipped stage: main geographic Country controls are ambiguous"),
        (0, _track.postStatus)("filling", this.progressTracker.fieldStatus, this.timeTrace),
        this.progressTracker.generateFinalProgress()
    }
    let createEmptyAnswer = () => ({ education: [], workExperience: [], skills: [], regular: {} });
    try {
      let rulesToRequest = (0, _rules.filterRulesByLabel)(regularRules, []);
      if (rulesToRequest.length > 0) {
        this.token || (this.token = await (0, _answer.getSiteToken)()),
          this.timeTrace.requestStartTime = Date.now();
        let falconRun = this.captureFalconResponseRun(),
          response = await (0, _answer.getElementRules)(
            rulesToRequest,
            SITE_NAME,
            this.token,
            fromAgent,
            this.resumeInfo.id,
            this.resumeInfo.tailorId
          );
        this.recordFalconResponse(response, falconRun),
          this.answer = (0, _answer2.formatAnswer)(response)
      } else this.answer = createEmptyAnswer()
    } catch (error) {
      if (error instanceof _answer.HTTPError || error instanceof _answer.ResumeMissingCodeError)
        return (0, _track.sendHttpStatusMessage)(error.message),
          error.message;
      throw error
    }
    (0, _cancellation.checkpoint)();
    let submitButtonText = (0, _rules2.getSubmitButtonText)();
    if ((0, _track.bindSubmitButton)(
      submitButtonText,
      this.progressTracker.fieldStatus,
      this.timeTrace
    ),
      this.answer.education && this.answer.education.length > 0)
      for (let i = 1; i < this.answer.education.length; i++)
        this.taskQueue.add(_operations.addEducationSection);
    if (this.answer.workExperience && this.answer.workExperience.length > 0)
      for (let j = 1; j < this.answer.workExperience.length; j++)
        this.taskQueue.add(_operations.addEmploymentSection);
    await this.taskQueue.run(),
      await (0, _delay.delay)(200),
      this.timeTrace.fillStartTime = Date.now();
    let eduRules = await (0, _rules2.getEduRules)(),
      expRules = await (0, _rules2.getExpRules)();
    (0, _dom2.setSectionResultFocusRules)("education", eduRules),
      (0, _dom2.setSectionResultFocusRules)("employment", expRules);
    let employmentOperations = (0, _answer.getEmploymentOperations)(expRules, this.answer.workExperience, this.operationConfig, undefined, {
        onSectionResultChanged: this.progressTracker.updateSectionResult,
        onCompleted: () => this.progressTracker.updateFilledProgress("Employment"),
        onSkipped: () => this.progressTracker.updateMissedProgress("Employment")
      }),
      educationOperations = (0, _answer.getEducationOperations)(eduRules, this.answer.education, this.operationConfig, undefined, {
        onSectionResultChanged: this.progressTracker.updateSectionResult,
        onCompleted: () => this.progressTracker.updateFilledProgress("Education"),
        onSkipped: () => this.progressTracker.updateMissedProgress("Education")
      }),
      regularOperations = (0, _answer.getRegularOperations)(regularRules, this.answer.regular, this.operationConfig),
      allOperations = [...regularOperations, ...employmentOperations, ...educationOperations];
    for (let operation of allOperations) this.taskQueue.add(operation);
    if (await this.taskQueue.run(), deferredDependentRules.length > 0) {
      let areDependentsReady = await (0, _country.waitForAppleCountryDependents)(
        countryResult.dependentBaseline,
        countryResult.dependentExpectation,
        document,
        { checkpoint: _cancellation.checkpoint }
      );
      if (areDependentsReady) {
        let refreshedRules = await (0, _rules2.getRules)(),
          dependentRules = refreshedRules.filter(_country.isAppleCountryDependentRule);
        for (let dependentRule of dependentRules)
          this.progressTracker.updateFieldRequiredStatus(dependentRule);
        let dependentRulesToRequest = (0, _rules.filterRulesByLabel)(dependentRules, []);
        if (dependentRulesToRequest.length > 0)
          try {
            this.token || (this.token = await (0, _answer.getSiteToken)());
            let dependentFalconRun = this.captureFalconResponseRun(),
              dependentResponse = await (0, _answer.getElementRules)(
                dependentRulesToRequest,
                SITE_NAME,
                this.token,
                fromAgent,
                this.resumeInfo.id,
                this.resumeInfo.tailorId
              );
            this.recordFalconResponse(dependentResponse, dependentFalconRun);
            let dependentAnswer = (0, _answer2.formatAnswer)(dependentResponse);
            (0, _cancellation.checkpoint)();
            let dependentOperations = (0, _answer.getRegularOperations)(
              dependentRules,
              dependentAnswer.regular,
              this.operationConfig
            );
            for (let dependentOperation of dependentOperations) this.taskQueue.add(dependentOperation);
            await this.taskQueue.run()
          } catch (dependentError) {
            if (dependentError instanceof _answer.HTTPError || dependentError instanceof _answer.ResumeMissingCodeError)
              return (0, _track.sendHttpStatusMessage)(dependentError.message),
                dependentError.message;
            throw dependentError
          }
      } else {
        for (let skippedDependentRule of deferredDependentRules)
          this.progressTracker.updateMissedProgress(skippedDependentRule.label);
        console.warn("[Apple][Country] deferred address rules skipped: dependent state remains unverified")
      }
    }
    let coverLetterStatus = (0, _operations.isAppleCoverLetterStep)() ? (0, _operations.getAppleCoverLetterStatus)() : "";
    if (coverLetterStatus
      && (this.progressTracker.updateFieldRequiredStatus({
        label: "Cover Letter",
        required: "required" === coverLetterStatus,
        type: "file"
      }),
        this.coverLetter?.coverLetterId && this.coverLetter?.coverLetterName
          ? this.taskQueue.add(async() => {
            let isUploaded = await (0, _operations.uploadCoverLetter)(
              this.coverLetter,
              this.progressTracker.updateFieldRequiredStatus,
              this.progressTracker.updateFilledProgress
            );
            isUploaded || this.progressTracker.updateMissedProgress("Cover Letter")
          })
          : this.progressTracker.updateMissedProgress("Cover Letter")),
      stepTitle.includes("self-disclosure")) {
      let disabilityModal = await (0, _operations.openDisabilityModal)();
      if (disabilityModal) {
        let disabilityRules = await (0, _rules2.getDisabilityModalRules)();
        if (disabilityRules.length > 0) {
          let disabilityAnswer;
          disabilityRules.forEach(disabilityRule => {
            this.progressTracker.updateFieldRequiredStatus({
              label: disabilityRule.label,
              required: disabilityRule.required,
              options: disabilityRule.options,
              type: disabilityRule.type
            })
          });
          let disabilityRulesToRequest = (0, _rules.filterRulesByLabel)(disabilityRules, []);
          try {
            let disabilityFalconRun = this.captureFalconResponseRun(),
              disabilityResponse = await (0, _answer.getElementRules)(
                disabilityRulesToRequest,
                SITE_NAME,
                this.token,
                fromAgent,
                this.resumeInfo.id,
                this.resumeInfo.tailorId
              );
            this.recordFalconResponse(disabilityResponse, disabilityFalconRun),
              disabilityAnswer = (0, _answer2.formatAnswer)(disabilityResponse)
          } catch (disabilityError) {
            if (disabilityError instanceof _answer.HTTPError || disabilityError instanceof _answer.ResumeMissingCodeError)
              return (0, _track.sendHttpStatusMessage)(disabilityError.message),
                disabilityError.message;
            throw disabilityError
          }
          (0, _cancellation.checkpoint)();
          let disabilityOperations = (0, _answer.getRegularOperations)(
            disabilityRules,
            disabilityAnswer.regular,
            this.operationConfig
          );
          for (let disabilityOperation of disabilityOperations)
            this.taskQueue.add(disabilityOperation);
          await this.taskQueue.run();
          let isModalSubmitted = await (0, _operations.submitDisabilityModal)();
          isModalSubmitted || console.warn("[Apple] Disability modal submit did not complete")
        }
      }
    }
    await (0, _delay.delay)(500),
      await (0, _operations.blurPage)(),
      this.taskQueue.add(async() => {
        await (0, _operations.fillAgreementCheckbox)()
      }),
      await this.taskQueue.run(),
      await this.fillCoverLetterFields();
    let autofillSnapshot = (0, _rules2.getFormSnapshot)(),
      continueButton = document.getElementById("apply-step-continue-button");
    return continueButton
      && (this.continueButtonHandler && continueButton.removeEventListener("click", this.continueButtonHandler),
        this.continueButtonHandler = (0, _operations.submitHandler).bind(
          null,
          autofillSnapshot,
          (0, _autofillFieldReporting.snapshotAutofillReportingFields)(this.progressTracker.fieldStatus.fieldRequiredStatus)
        ),
        continueButton.addEventListener("click", this.continueButtonHandler)),
      (0, _track.postStatus)("filling", this.progressTracker.fieldStatus, this.timeTrace),
      this.progressTracker.generateFinalProgress()
  }
  submitApplication() {}
}

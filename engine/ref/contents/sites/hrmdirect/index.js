// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Hrmdirect", () => Hrmdirect);
var _referenceFields = require("./reference-fields"),
  _answer = require("~contents/methods/answer"),
  _baseFiller = require("~contents/sites/base-filler"),
  _dom = require("~contents/methods/dom"),
  _dom2 = require("~core/dom"),
  _enums = require("~core/enums"),
  _autofillInfo = require("~store/autofillInfo"),
  _delay = require("~utils/delay"),
  _answer2 = require("./answer"),
  _country = require("./country"),
  _operations = require("./operations"),
  _rules = require("./rules"),
  _submitTracking = require("./submit-tracking");
class Hrmdirect extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: (rule, values) => {
        let value = values?.[0];
        if (value) return (0, _operations.fillInputTextField)(rule, String(value ?? ""))
      },
      [_enums.FIELD_TYPE.SELECT]: (rule, values) => (0, _operations.fillSelectField)(rule, values),
      [_enums.FIELD_TYPE.CHECKBOX]: (rule, values) => (0, _operations.fillCheckboxField)(rule, values),
      [_enums.FIELD_TYPE.RADIOGROUP]: (rule, values) => (0, _operations.fillRadioGroupFiled)(rule, values),
      [_enums.FIELD_TYPE.DATE]: (rule, values) => (0, _operations.fillDateField)(rule.$input, values)
    }
  }
  async runPreFillForm() {
    this.currentRunCountryResult = { country: null, countryIso2: null, committed: false, dependentsSettled: false },
      this.currentRunCountryResult = await (0, _country.runHrmdirectCountryPrefill)({
        reinitialize: _operations.reinitializeEducationAndEmployment,
        fetchAutofillInfo: () => (0, _autofillInfo.useAutofillInfoStore).getState().fetchAutofillInfo(),
        getStateProvinceControl: () => (0, _country.getHrmdirectStateProvinceControl)(),
        prefillCountry: country => (0, _country.prefillHrmdirectCountry)(country),
        waitForStateProvince: (countryIso2, previousControl) => (0, _country.waitForHrmdirectStateProvince)(countryIso2, previousControl)
      })
  }
  async extractFormRules() {
    return await (0, _rules.extractRules)()
  }
  async checkCoverLetter() {
    (0, _dom.postCoverLetterStatus)((0, _operations.getHrmdirectCoverLetterStatus)())
  }
  async handleResumeUpload() {
    this.disableUploadResume
      ? this.progressTracker.updateMissedProgress("Resume/CV")
      : this.taskQueue.add(async() => {
        await (0, _operations.uploadResume)(
          this.resumeInfo,
          this.progressTracker.updateFieldRequiredStatus,
          this.progressTracker.updateFilledProgress
        )
      }),
      await this.taskQueue.run()
  }
  async fillEducationAndEmployment(rules) {
    let educationRule = rules.find(rule => rule.type === _enums.FIELD_TYPE.EDUCATION),
      employmentRule = rules.find(rule => rule.type === _enums.FIELD_TYPE.EMPLOYMENT);
    educationRule
      && Array.isArray(this.answer?.education)
      && this.answer.education.length > 0
      && await this.processEduOrEmpBlock(
        educationRule,
        this.answer.education,
        _enums.FIELD_TYPE.EDUCATION,
        _answer.getEducationOperations,
        "Education"
      ),
      employmentRule
        && Array.isArray(this.answer?.workExperience)
        && this.answer.workExperience.length > 0
        && await this.processEduOrEmpBlock(
          employmentRule,
          this.answer.workExperience,
          _enums.FIELD_TYPE.EMPLOYMENT,
          _answer.getEmploymentOperations,
          "Employment"
        )
  }
  async processEduOrEmpBlock(blockRule, entries, fieldType, getOperations, progressLabel) {
    let container = blockRule.$input?.parentElement?.parentElement;
    if (!container) {
      console.warn(`[processEduOrEmpBlock] cannot get ${fieldType} container, skipping` /*zh*/);
      return
    }
    let targetCount = entries.length,
      currentCount = (0, _operations.countEduOrExpSections)(container),
      missingCount = targetCount - currentCount;
    if (missingCount > 0)
      for (let i = 0; i < missingCount; i++) {
        await (0, _operations.addEduOrExpSection)(container);
        let newCount = (0, _operations.countEduOrExpSections)(container);
        newCount === currentCount
          && console.warn(`[processEduOrEmpBlock] [${fieldType}] Block ${i + 1} addition failed (count not increased)`),
          currentCount = newCount,
          i < missingCount - 1 && await (0, _delay.delay)(500)
      }
    let blockRules = await (0, _rules.extractEduOrEmpRules)(container, fieldType);
    if (0 === blockRules.length) {
      console.warn(`[processEduOrEmpBlock] [${fieldType}] failed to extract compound rules, length is 0` /*zh*/);
      return
    }
    (0, _dom2.setSectionResultFocusRules)(
      fieldType === _enums.FIELD_TYPE.EDUCATION ? "education" : "employment",
      blockRules
    );
    let operations = getOperations(blockRules, entries, this.operationConfig, undefined, {
      onSectionResultChanged: this.progressTracker.updateSectionResult,
      onCompleted: () => this.progressTracker.updateFilledProgress(progressLabel),
      onSkipped: () => this.progressTracker.updateMissedProgress(progressLabel)
    });
    if (operations.length > 0) {
      for (let operation of operations) this.taskQueue.add(operation);
      await this.taskQueue.run()
    } else console.warn(`[processEduOrEmpBlock] [${fieldType}] No operations generated`)
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    let rules = await this.extractAndPrepareFormRules(),
      {
        discovery: discovery,
        mainCountryRules: mainCountryRules,
        deferredDependentRules: deferredDependentRules,
        regularRules: regularRules
      } = (0, _country.partitionHrmdirectCountryRules)(
        rules.filter(rule => !(0, _referenceFields.isHrmdirectReferenceRule)(rule)),
        this.currentRunCountryResult
      );
    if (0 === rules.length) {
      if (this.progressTracker.updateFieldRequiredStatus({
        label: "Resume/CV",
        required: (0, _operations.isHrmdirectUploadRequired)((0, _operations.getHrmdirectResumeUploadDom)())
      }),
        this.resumeOnlyHandled) {
        let persistedResume = (0, _operations.hasHrmdirectUploadedResume)();
        console.info("[HRMDirect][ResumeUpload] resume-only progress reconciliation", {
          persistedResume: persistedResume,
          disableUploadResume: this.disableUploadResume
        }),
          !this.disableUploadResume && persistedResume
            ? this.progressTracker.updateFilledProgress("Resume/CV")
            : this.progressTracker.updateMissedProgress("Resume/CV")
      } else
        this.resumeOnlyHandled = true,
          console.info(
            "[HRMDirect][ResumeUpload] resume-only page",
            { rulesCount: rules.length, disableUploadResume: this.disableUploadResume }
          ),
          await this.handleResumeUpload(),
          this.progressTracker.fieldStatus.filledFields.includes("Resume/CV")
            || (console.warn(
              "[HRMDirect][ResumeUpload] resume-only upload missed",
              { disableUploadResume: this.disableUploadResume }
            ),
              this.progressTracker.updateMissedProgress("Resume/CV")),
          await this.fillCoverLetterFields(),
          await this.executeSiteSpecificSteps([]);
      return await this.finalizeFillForm()
    }
    for (let referenceRule of (this.progressTracker.setFieldsRequiredStatus(rules),
      rules.filter(_referenceFields.isHrmdirectReferenceRule)))
      this.progressTracker.updateMissedProgress(referenceRule.label);
    for (let dependentRule of deferredDependentRules)
      this.progressTracker.updateMissedProgress(dependentRule.label);
    if ("ambiguous" === discovery)
      return (0, _country.reconcileHrmdirectCountryProgress)(
        mainCountryRules,
        false,
        this.progressTracker
      ),
        await this.handleResumeUpload(),
        await this.fillCoverLetterFields(),
        await this.executeSiteSpecificSteps(rules),
        await this.finalizeFillForm();
    if (regularRules.length > 0) {
      let answerResult = await this.fetchFormAnswers(regularRules, fromAgent);
      if ("string" == typeof answerResult) return answerResult
    }
    if (await this.handleResumeUpload(),
      regularRules.length > 0 && await this.fillRegularFields(regularRules),
      deferredDependentRules.length > 0 && this.currentRunCountryResult.dependentCountryIso2) {
      let stateProvinceReady = await (0, _country.waitForHrmdirectStateProvince)(
        this.currentRunCountryResult.dependentCountryIso2,
        (0, _country.getHrmdirectStateProvinceControl)()
      );
      if (stateProvinceReady) {
        this.currentRunCountryResult.dependentsSettled = true;
        let refreshedRules = await this.extractAndPrepareFormRules(),
          refreshedPartition = (0, _country.partitionHrmdirectCountryRules)(refreshedRules, { dependentsSettled: false });
        if ("stable" === refreshedPartition.discovery && refreshedPartition.deferredDependentRules.length > 0) {
          let dependentAnswer = await this.requestFormAnswers(
            refreshedPartition.deferredDependentRules,
            fromAgent,
            { updateTimeTrace: false }
          );
          if ("string" == typeof dependentAnswer) return dependentAnswer;
          dependentAnswer && this.mergeComboQuestionAnswer(dependentAnswer, refreshedPartition.deferredDependentRules),
            await this.fillRegularFields(refreshedPartition.deferredDependentRules)
        }
      }
    }
    return await this.fillEducationAndEmployment(rules),
      (0, _country.reconcileHrmdirectCountryProgress)(
        mainCountryRules,
        this.currentRunCountryResult.committed && this.currentRunCountryResult.dependentsSettled,
        this.progressTracker
      ),
      await this.fillCoverLetterFields(),
      await this.executeSiteSpecificSteps(rules),
      await this.finalizeFillForm()
  }
  getSiteName() {
    return "hrmdirect"
  }
  async getAutofillSnapshot() {
    return (0, _rules.getHrmdirectCurrentPageSnapshot)()
  }
  async getSubmitSnapshot() {
    return (0, _rules.getHrmdirectCurrentPageSnapshot)()
  }
  getSubmitTrackingDelegationRoot() {
    return document
  }
  resolveDelegatedSubmitButton(target) {
    let submitButton = (0, _submitTracking.resolveHrmdirectSubmitButton)(target);
    return submitButton
      ? (this.pendingSubmitTrackingContext = {
        pageScope: (0, _submitTracking.getHrmdirectPageScope)(),
        submitAction: (0, _submitTracking.getHrmdirectSubmitAction)(submitButton)
      },
        submitButton)
      : null
  }
  getSubmitTrackingScopeKey() {
    return (0, _submitTracking.getHrmdirectPageScope)()
  }
  getAutofillAnswerPairExtraTrackingData() {
    let trackingContext = this.pendingSubmitTrackingContext;
    return trackingContext ? {
      pageScope: trackingContext.pageScope ?? "unknown",
      submitAction: trackingContext.submitAction
    } : {}
  }
  async executeSiteSpecificSteps(rules) {
    let coverLetterStatus = (0, _operations.getHrmdirectCoverLetterStatus)();
    coverLetterStatus
      && (this.progressTracker.updateFieldRequiredStatus({
        label: "Cover Letter",
        required: "required" === coverLetterStatus,
        type: "file"
      }),
        this.coverLetter?.coverLetterId && this.coverLetter?.coverLetterName
          ? this.taskQueue.add(async() => {
            let uploaded = await (0, _operations.uploadCoverLetter)(
              {
                coverLetterId: this.coverLetter.coverLetterId,
                coverLetterName: this.coverLetter.coverLetterName,
                markdown: this.coverLetter?.markdown,
                useLegacyDownload: this.coverLetter?.useLegacyDownload
              },
              this.progressTracker.updateFieldRequiredStatus,
              this.progressTracker.updateFilledProgress
            );
            uploaded || this.progressTracker.updateMissedProgress("Cover Letter")
          })
          : this.progressTracker.updateMissedProgress("Cover Letter")),
      this.taskQueue.queue.length > 0 && await this.taskQueue.run(),
      ["mousedown", "mouseup", "click"].forEach(eventType => {
        document.dispatchEvent(new MouseEvent(eventType, { bubbles: true }))
      }),
      await this.bindSubmitButtonTracking(rules)
  }
  submitApplication() {
    _submitTracking.getHrmdirectSubmitButton()?.click()
  }
  constructor(...args) {
    super(...args),
      this.resumeOnlyHandled = false,
      this.currentRunCountryResult = { country: null, countryIso2: null, committed: false, dependentsSettled: false },
      this.pendingSubmitTrackingContext = null,
      this.formatAnswer = _answer2.formatAnswer
  }
}

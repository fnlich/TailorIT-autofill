var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "CareersWithWaymo", () => CareersWithWaymo);
var _autofillFieldReporting = require("~utils/autofill-field-reporting"),
  _dom = require("~core/dom"),
  _answer = require("~contents/methods/answer"),
  _dom2 = require("~contents/methods/dom"),
  _track = require("~contents/methods/track"),
  _autofillAnswerPairTracking = require("~contents/sites/autofill-answer-pair-tracking"),
  _baseFiller = require("~contents/sites/base-filler"),
  _url = require("~store/url"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _starRating = require("~utils/starRating"),
  _answer2 = require("./answer"),
  _operations = require("./operations"),
  _rules = require("./rules");
class CareersWithWaymo extends _baseFiller.BaseFiller {
  extractEducationEmploymentAdditional(snapshot) {
    let{ education: education, employment: employment } = snapshot || {};
    return { education: education || [], employment: employment || [] }
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    let rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    let answer = await this.fetchFormAnswers(rules, fromAgent);
    return "string" == typeof answer
      ? answer
      : (await this.fillRegularFields(rules),
        await this.fillEducationAndEmployment(rules),
        await this.fillCoverLetterFields(),
        await this.executeSiteSpecificSteps(rules),
        await this.handleResumeUpload(),
        await this.finalizeFillForm())
  }
  async checkCoverLetter() {
    let coverLetterInput = (0, _rules.getCoverLetterInput)(),
      coverLetterStatus = "";
    coverLetterInput && (coverLetterStatus = (0, _rules.isCoverLetterRequired)(coverLetterInput) ? "required" : "optional"),
      (0, _dom2.postCoverLetterStatus)(coverLetterStatus)
  }
  async executeSiteSpecificSteps(rules) {
    await this.bindSubmitButtonTracking(rules);
    let submitButton = _rules.getFormContainer()
        ?.querySelector('button[type="submit"][name="next_step"][data-action="call-to-action--form#sendFormSubmission"][data-call-to-action--form-target="submitButton"][id^="form_submit_"]'),
      submitButtonText = submitButton?.querySelector(".submit-state.submit-start")?.textContent?.trim()
        || submitButton?.textContent?.trim()
        || "Submit your application";
    (0, _track.bindSubmitButton)(
      submitButtonText,
      this.progressTracker.fieldStatus,
      this.timeTrace
    )
  }
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: (rule, values) => {
        let firstValue = values?.[0];
        if (null != firstValue)
          return (0, _operations.fillInputTextField)(
            rule.$input,
            String(firstValue ?? ""),
            String(this.answer?.regular?.[_answer2.PHONE_AREA_CODE_KEY] ?? ""),
            this.answer?.country,
            rule.label
          )
      },
      [_enums.FIELD_TYPE.SELECT]: (rule, values) => (0, _operations.fillSelectField)(rule, values),
      [_enums.FIELD_TYPE.CHECKBOX]: (rule, values) => (0, _operations.fillCheckboxField)(rule, values),
      [_enums.FIELD_TYPE.RADIOGROUP]: (rule, values) => (0, _operations.fillRadioGroupFiled)(rule, values)
    }
  }
  async runPreFillForm() {
    this.taskQueue.add(_operations.preFillForm),
      await this.taskQueue.run()
  }
  async extractFormRules() {
    return await (0, _rules.extractRules)()
  }
  getSiteName() {
    return "careerswithwaymo"
  }
  async handleResumeUpload() {
    this.disableUploadResume
      ? (await (0, _operations.removeResume)(),
        this.progressTracker.updateMissedProgress("Resume/CV"))
      : this.taskQueue.add(async() => {
        await (0, _operations.removeResume)(),
          await (0, _operations.uploadResume)(
            this.resumeInfo,
            this.progressTracker.updateFieldRequiredStatus,
            this.progressTracker.updateFilledProgress
          )
      }),
      this.coverLetter?.coverLetterId
        && this.taskQueue.add(async() => {
          await (0, _operations.uploadCoverLetter)(
            this.coverLetter,
            this.progressTracker.updateFieldRequiredStatus,
            this.progressTracker.updateFilledProgress
          )
        }),
      await this.taskQueue.run()
  }
  async fillEducationAndEmployment(rules) {
    if (Array.isArray(this.answer?.education) && this.answer.education.length) {
      await (0, _operations.addEducationSection)(this.answer.education.length);
      let educationRules = await (0, _rules.getEducationRules)();
      (0, _dom.setSectionResultFocusRules)("education", educationRules);
      let educationOperations = (0, _answer.getEducationOperations)(educationRules, this.answer.education, this.operationConfig, undefined, {
        onSectionResultChanged: this.progressTracker.updateSectionResult,
        onSkipped: () => this.progressTracker.updateMissedProgress("Education")
      });
      for (let educationOperation of educationOperations) this.taskQueue.add(educationOperation);
      await this.taskQueue.run()
    }
    if (Array.isArray(this.answer?.workExperience) && this.answer.workExperience.length) {
      await (0, _operations.addEmploymentSection)(this.answer.workExperience.length);
      let experienceRules = await (0, _rules.getExperienceRules)();
      (0, _dom.setSectionResultFocusRules)("employment", experienceRules);
      let employmentOperations = (0, _answer.getEmploymentOperations)(experienceRules, this.answer.workExperience, this.operationConfig, undefined, {
        onSectionResultChanged: this.progressTracker.updateSectionResult,
        onSkipped: () => this.progressTracker.updateMissedProgress("Employment")
      });
      for (let employmentOperation of employmentOperations)
        this.taskQueue.add(employmentOperation);
      await this.taskQueue.run()
    }
  }
  getSubmitButtonSelector() {
    return './/form[@class="form-template" and @data-dd="true" and @data-call-to-action--form-target="form" and starts-with(@id, "new_form_submission_") and @enctype="multipart/form-data" and contains(@action, "/call_to_actions/") and contains(@action, "/form_submissions")]//button[@type="submit" and @name="next_step" and @data-action="call-to-action--form#sendFormSubmission" and @data-call-to-action--form-target="submitButton" and starts-with(@id, "form_submit_")]'
  }
  async getAutofillSnapshot(rules) {
    let fullSnapshot = await (0, _rules.getFormSnapshot)() || {};
    this.lastFullAutofillSnapshot = fullSnapshot;
    let{ education: education, employment: employment, ...regularSnapshot } = fullSnapshot;
    return regularSnapshot
  }
  async getSubmitSnapshot() {
    let fullSnapshot = await (0, _rules.getFormSnapshot)() || {};
    this.lastFullSubmitSnapshot = fullSnapshot;
    let{ education: education, employment: employment, ...regularSnapshot } = fullSnapshot;
    return regularSnapshot
  }
  getAdditionalAutofillSnapshotData(rules) {
    return this.extractEducationEmploymentAdditional(this.lastFullAutofillSnapshot)
  }
  getAdditionalSubmitSnapshotData() {
    return this.extractEducationEmploymentAdditional(this.lastFullSubmitSnapshot)
  }
  async bindSubmitButtonTracking(rules) {
    let autofillSnapshot = await this.getAutofillSnapshot(rules),
      reportingFields = (0, _autofillFieldReporting.snapshotAutofillReportingFields)([...rules, ...this.progressTracker.fieldStatus?.fieldRequiredStatus ?? []]),
      additionalAutofillData = this.getAdditionalAutofillSnapshotData?.(rules) || {};
    this.withwaymoSubmitTrackingAbortController?.abort(),
      this.withwaymoSubmitTrackingAbortController = new AbortController;
    let{ signal: signal } = this.withwaymoSubmitTrackingAbortController,
      pendingSubmitSnapshot = null,
      starRatingAbortController = null,
      findSubmitButton = target => {
        if (!(target instanceof HTMLElement)) return null;
        let button = target.closest('button[type="submit"][name="next_step"][data-action="call-to-action--form#sendFormSubmission"][data-call-to-action--form-target="submitButton"][id^="form_submit_"]');
        if (!button) return null;
        let formContainer = (0, _rules.getFormContainer)();
        return button.closest("form") === formContainer ? button : null
      };
    document.addEventListener(
      "pointerdown",
      async pointerEvent => {
        let pressedButton = findSubmitButton(pointerEvent.target);
        pressedButton && (pendingSubmitSnapshot = await this.getSubmitSnapshot())
      },
      { capture: true, signal: signal }
    ),
      document.addEventListener(
        "click",
        async clickEvent => {
          let clickedButton = findSubmitButton(clickEvent.target);
          if (!clickedButton) return;
          starRatingAbortController?.abort(),
            starRatingAbortController = new AbortController;
          let starRatingSignal = starRatingAbortController.signal,
            submitSnapshot = pendingSubmitSnapshot ?? await this.getSubmitSnapshot();
          pendingSubmitSnapshot = null;
          let additionalSubmitData = this.getAdditionalSubmitSnapshotData?.() || {},
            extraData = this.getAutofillAnswerPairExtraTrackingData?.() || {};
          (0, _autofillAnswerPairTracking.sendAutofillAnswerPairEvent)({
            fields: reportingFields,
            formUrl: (0, _url.useUrlStore).getState().currentTabUrl,
            autofillSnapshot: autofillSnapshot,
            submitSnapshot: submitSnapshot,
            additionalAutofillData: additionalAutofillData,
            additionalSubmitData: additionalSubmitData,
            extraData: extraData,
            source: this.getSiteName()
          }),
            (0, _starRating.handleSubmitStarRating)(
              this.getSiteName(),
              autofillSnapshot,
              submitSnapshot,
              this.progressTracker.fieldStatus,
              this.getSubmitSuccessSelectors(),
              starRatingSignal
            )
        },
        { capture: true, signal: signal }
      )
  }
  submitApplication() {
    let submitButtonSelector = this.getSubmitButtonSelector(),
      submitButton = submitButtonSelector ? (0, _xpath.getFirstOrderedNode)(submitButtonSelector) : null;
    submitButton && submitButton.click()
  }
  constructor(...args) {
    super(...args),
      this.withwaymoSubmitTrackingAbortController = null,
      this.lastFullAutofillSnapshot = null,
      this.lastFullSubmitSnapshot = null,
      this.formatAnswer = _answer2.formatAnswer
  }
}

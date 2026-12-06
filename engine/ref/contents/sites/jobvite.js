var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Jobvite", () => Jobvite);
var _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _baseFiller = require("~contents/sites/base-filler"),
  _answer2 = require("~contents/sites/jobvite/answer"),
  _operations = require("~contents/sites/jobvite/operations"),
  _rules = require("~contents/sites/jobvite/rules"),
  _dom2 = require("~core/dom"),
  _enums = require("~core/enums"),
  _pagenation = require("~core/pagenation");
class Jobvite extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: (rule, value) => (0, _operations.fillInputField)(rule.$input, value, rule.label),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.CHECKBOX]: (rule, value) => (0, _operations.fillCheckboxField)(rule.$checkboxs, value),
      [_enums.FIELD_TYPE.SELECT]: (rule, value) => (0, _operations.fillSelectField)(rule.$input, value),
      [_enums.FIELD_TYPE.RADIO]: (rule, value) => (0, _operations.fillRadioField)(rule.$input, value),
      [_enums.FIELD_TYPE.DATE]: {
        handler: (rule, value) => (0, _operations.fillDateField)(rule.$input, value),
        options: { expectArray: false }
      }
    }
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    let rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    let answerError = await this.fetchFormAnswers(rules, fromAgent);
    return "string" == typeof answerError
      ? answerError
      : (this.answer = (0, _answer2.formatAnswer)(this.answer),
        await this.handleResumeUpload(),
        await this.fillRegularFields(rules),
        await this.fillEducationAndEmployment(rules),
        await this.fillCoverLetterFields(),
        await this.executeSiteSpecificSteps(rules),
        await this.finalizeFillForm())
  }
  async extractFormRules() {
    let rules = await (0, _rules.getRules)();
    return await (0, _operations.hasUploadedResume)() && rules.push({ label: "Resume/CV", required: true }),
      rules
  }
  getSiteName() {
    return "jobvite"
  }
  async fillEducationAndEmployment(rules) {
    let employmentRules = rules.filter(rule => rule.type === _enums.FIELD_TYPE.EMPLOYMENT),
      workExperiences = this.answer?.workExperience || [];
    if (0 !== employmentRules.length && 0 !== workExperiences.length) {
      for (let operation of (console.info(
        "[Jobvite][Employment] filling structured Work History",
        { ruleCount: employmentRules.length, recordCount: workExperiences.length }
      ),
        (0, _dom2.setSectionResultFocusRules)("employment", employmentRules),
        (0, _answer.getEmploymentOperations)(employmentRules, workExperiences, this.operationConfig, undefined, {
          onSectionResultChanged: this.progressTracker.updateSectionResult,
          onCompleted: () => this.progressTracker.updateFilledProgress("Employment"),
          onSkipped: () => this.progressTracker.updateMissedProgress("Employment")
        })))
        this.taskQueue.add(operation);
      await this.taskQueue.run()
    }
  }
  formatAnswer(answer) {
    return (0, _answer2.formatAnswer)(answer)
  }
  async checkCoverLetter() {
    (0, _dom.postCoverLetterStatus)(await (0, _operations.waitForCoverLetterSlot)() ? (0, _operations.getCoverLetterStatus)() : "")
  }
  async executeSiteSpecificSteps(rules) {
    try {
      await (0, _operations.uploadResume)(this.resumeInfo),
        this.progressTracker.updateFilledProgress("Resume/CV")
    } catch (error) {
      console.error("Error uploading resume:", error),
        this.progressTracker.updateMissedProgress("Resume/CV")
    }
    let coverLetterStatus = (0, _operations.getCoverLetterStatus)();
    if (coverLetterStatus
      && this.progressTracker.updateFieldRequiredStatus({
        label: "Cover Letter",
        required: "required" === coverLetterStatus,
        type: "file"
      }),
      this.coverLetter?.coverLetterId && this.coverLetter?.coverLetterName)
      try {
        let isUploaded = await (0, _operations.uploadCoverLetter)({
          coverLetterId: this.coverLetter.coverLetterId,
          coverLetterName: this.coverLetter.coverLetterName,
          markdown: this.coverLetter.markdown,
          useLegacyDownload: this.coverLetter.useLegacyDownload
        });
        isUploaded
          ? this.progressTracker.updateFilledProgress("Cover Letter")
          : this.progressTracker.updateMissedProgress("Cover Letter")
      } catch (error) {
        console.error("Error uploading cover letter:", error),
          this.progressTracker.updateMissedProgress("Cover Letter")
      }
    this.taskQueue.add(() => {
      (0, _operations.blurPage)()
    }),
      await this.taskQueue.run(),
      await this.bindSubmitButtonTracking(rules)
  }
  getSubmitButtonSelector() {
    return "//button[((@ng-click='nextStep()' and @aria-label='Next') or (@type='submit' and @aria-label='Send Application')) and not(contains(@class, 'ng-hide'))]"
  }
  async getAutofillSnapshot(_formRules) {
    return (0, _rules.getFormSnapshot)()
  }
  async getSubmitSnapshot() {
    return (0, _rules.getFormSnapshot)()
  }
  submitApplication() {
    let advanceButton = Array.from(document.querySelectorAll(_pagenation.JOBVITE_ADVANCE_BUTTON_SELECTOR))
      .find(button => {
        if (button.classList.contains("ng-hide")) return false;
        let style = window.getComputedStyle(button);
        return "none" !== style.display && "hidden" !== style.visibility
      });
    advanceButton?.click()
  }
}

var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Polymer", () => Polymer);
var _dom = require("~contents/methods/dom"),
  _baseFiller = require("~contents/sites/base-filler"),
  _answer = require("~contents/sites/polymer/answer"),
  _operations = require("~contents/sites/polymer/operations"),
  _rules = require("~contents/sites/polymer/rules"),
  _enums = require("~core/enums");
class Polymer extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: (rule, answer) => (0, _operations.fillTextField)(rule.$input, answer),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.SELECT]: {
        handler: (rule, answers) => (0, _operations.fillReactSelect)(rule.$input, answers),
        options: { expectArray: true }
      }
    }
  }
  getSiteName() {
    return "polymer"
  }
  hasUploadOnlyForm() {
    return !!(0, _operations.findUploaderInput)("resume") || !!(0, _operations.getPolymerCoverLetterStatus)()
  }
  async extractFormRules() {
    return (0, _rules.getRules)()
  }
  formatAnswer(answer) {
    return (0, _answer.formatAnswer)(answer)
  }
  async checkCoverLetter() {
    (0, _dom.postCoverLetterStatus)((0, _operations.getPolymerCoverLetterStatus)())
  }
  async handleResumeUpload() {
    let resumeInput = (0, _operations.findUploaderInput)("resume"),
      resumeProgress = (0, _operations.getPolymerResumeProgress)();
    resumeProgress
      && (this.progressTracker.updateFieldRequiredStatus({ label: "Resume/CV", required: resumeProgress.required }),
        this.progressTracker.updateMissedProgress("Resume/CV")),
      !this.disableUploadResume && this.resumeInfo?.id && resumeInput
        ? this.taskQueue.add(async() => {
          await (0, _operations.uploadResume)(
            this.resumeInfo,
            this.progressTracker.updateFieldRequiredStatus,
            this.progressTracker.updateFilledProgress
          )
        })
        : resumeProgress?.filled && this.progressTracker.updateFilledProgress("Resume/CV");
    let coverLetterStatus = (0, _operations.getPolymerCoverLetterStatus)();
    coverLetterStatus
      && this.progressTracker.updateFieldRequiredStatus({
        label: "Cover Letter",
        required: "required" === coverLetterStatus,
        type: "file"
      });
    let coverLetter = this.coverLetter;
    coverLetterStatus && coverLetter?.coverLetterId && coverLetter.coverLetterName
      ? this.taskQueue.add(async() => {
        let isUploaded = await (0, _operations.uploadCoverLetter)(
          {
            coverLetterId: coverLetter.coverLetterId,
            coverLetterName: coverLetter.coverLetterName,
            markdown: coverLetter.markdown,
            useLegacyDownload: coverLetter.useLegacyDownload
          },
          this.progressTracker.updateFieldRequiredStatus,
          this.progressTracker.updateFilledProgress
        );
        isUploaded || "required" !== coverLetterStatus || this.progressTracker.updateMissedProgress("Cover Letter")
      })
      : "required" === coverLetterStatus && this.progressTracker.updateMissedProgress("Cover Letter"),
      await this.taskQueue.run()
  }
  getSubmitButtonSelector() {
    return './/button[contains(@class, "ApplicationForm_Button")]'
  }
  async getAutofillSnapshot(_formRules) {
    return (0, _rules.getFormSnapshot)()
  }
  async getSubmitSnapshot() {
    return (0, _rules.getFormSnapshot)()
  }
  submitApplication() {
    _rules.getSubmitButton()?.click()
  }
}

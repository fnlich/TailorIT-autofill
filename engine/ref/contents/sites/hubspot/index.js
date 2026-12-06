var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "HubSpot", () => HubSpot);
var _dom = require("~contents/methods/dom"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _operations = require("./operations"),
  _rules = require("./rules");
class HubSpot extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: (rule, value) => (0, _operations.fillInputTextField)(rule.$input, value),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.SELECT]: (rule, value) => (0, _operations.fillSelectField)(rule, value),
      [_enums.FIELD_TYPE.SEARCH]: (rule, value) => (0, _operations.fillSearchField)(rule, value),
      [_enums.FIELD_TYPE.CHECKBOX]: (rule, value) => (0, _operations.fillCheckboxField)(rule, value),
      [_enums.FIELD_TYPE.RADIO]: (rule, value) => (0, _operations.fillRadioField)(rule, value)
    }
  }
  async extractFormRules() {
    return (0, _rules.extractRules)()
  }
  getSiteName() {
    return "hubspot"
  }
  hasUploadOnlyForm() {
    return !!(0, _operations.getUploadSlotDom)("resume").input || (0, _operations.hasCoverLetterSlot)()
  }
  async checkCoverLetter() {
    (0, _dom.postCoverLetterStatus)((0, _operations.hasCoverLetterSlot)() ? "required" : "")
  }
  async handleResumeUpload() {
    let resumeInput = (0, _operations.getUploadSlotDom)("resume").input;
    !this.disableUploadResume && this.resumeInfo?.id && resumeInput
      ? this.taskQueue.add(async() => {
        await (0, _operations.uploadResume)(
          this.resumeInfo,
          this.progressTracker.updateFieldRequiredStatus,
          this.progressTracker.updateFilledProgress
        )
      })
      : resumeInput
        && (this.disableUploadResume && await (0, _operations.removeUploadedFile)("resume"),
          this.progressTracker.updateFieldRequiredStatus({ label: "Resume/CV", required: true }),
          this.progressTracker.updateMissedProgress("Resume/CV")),
      await this.taskQueue.run()
  }
  async executeSiteSpecificSteps(rules) {
    (0, _operations.hasCoverLetterSlot)()
      && this.progressTracker.updateFieldRequiredStatus({ label: "Cover Letter", required: true, type: "file" }),
      this.coverLetter?.coverLetterId && this.coverLetter.coverLetterName
        ? (this.taskQueue.add(async() => {
          await (0, _operations.uploadCoverLetter)(
            {
              coverLetterId: this.coverLetter.coverLetterId,
              coverLetterName: this.coverLetter.coverLetterName,
              markdown: this.coverLetter.markdown,
              useLegacyDownload: this.coverLetter.useLegacyDownload
            },
            this.progressTracker.updateFieldRequiredStatus,
            this.progressTracker.updateFilledProgress
          )
        }),
          await this.taskQueue.run())
        : (0, _operations.hasCoverLetterSlot)() && this.progressTracker.updateMissedProgress("Cover Letter"),
      await this.bindSubmitButtonTracking(rules)
  }
  getSubmitButtonSelector() {
    return '//button[@type="submit" and contains(normalize-space(.), "Submit Your Application")]'
  }
  async getAutofillSnapshot(_formRules) {
    return (0, _rules.getFormSnapshot)()
  }
  async getSubmitSnapshot() {
    return (0, _rules.getFormSnapshot)()
  }
  submitApplication() {
    let submitButton = (0, _xpath.getFirstOrderedNode)(this.getSubmitButtonSelector());
    submitButton && !submitButton.disabled && submitButton.click()
  }
}

var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Trakstar", () => Trakstar);
var _baseFiller = require("~contents/sites/base-filler"),
  _dom = require("~contents/methods/dom"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _operations = require("./operations"),
  _rules = require("./rules");
let isElementVisible = element => {
  if (!element) return false;
  let rect = element.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return false;
  let currentElement = element;
  for (; currentElement;) {
    let computedStyle = window.getComputedStyle(currentElement);
    if ("none" === computedStyle.display || "hidden" === computedStyle.visibility) return false;
    currentElement = currentElement.parentElement
  }
  return true
};
class Trakstar extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: (rule, answer) => (0, _operations.fillInputTextField)(rule.$input, answer),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.SELECT]: (rule, answers) => (0, _operations.fillSelectField)(rule, answers),
      [_enums.FIELD_TYPE.CHECKBOX]: (rule, answers) => (0, _operations.fillCheckboxField)(rule, answers),
      [_enums.FIELD_TYPE.RADIO]: (rule, answers) => (0, _operations.fillRadioField)(rule, answers)
    }
  }
  async runPreFillForm() {
    let applicationForm = document.querySelector("form#job_application_form");
    if (!applicationForm) return;
    let firstField = applicationForm.querySelector('input:not([type="hidden"]), textarea, select');
    if (isElementVisible(firstField)) return;
    let applyButton = document.querySelector(".js-apply-for-job, #div_apply_to_job a.btn-apply, a.btn-apply")
      || Array.from(document.querySelectorAll("button, a, input[type='button']"))
        .find(button => {
          let buttonText = button.textContent || button.getAttribute("value") || "";
          return /apply/i.test(buttonText) && !/indeed/i.test(buttonText)
        });
    applyButton?.click(), await (0, _delay.delay)(500)
  }
  async extractFormRules() {
    return (0, _rules.extractRules)()
  }
  getSiteName() {
    return "trakstar"
  }
  hasUploadOnlyForm() {
    return !!(0, _operations.getResumeInput)() || !!(0, _operations.getCoverLetterInput)()
  }
  async checkCoverLetter() {
    (0, _dom.postCoverLetterStatus)((0, _operations.getCoverLetterStatus)())
  }
  async handleResumeUpload() {
    let resumeInput = (0, _operations.getResumeInput)();
    resumeInput
      && (this.progressTracker.updateFieldRequiredStatus({ label: "Resume/CV", required: resumeInput.required }),
        this.progressTracker.updateMissedProgress("Resume/CV")),
      !this.disableUploadResume && this.resumeInfo?.id && resumeInput
        ? this.taskQueue.add(async() => {
          await (0, _operations.uploadResume)(
            this.resumeInfo,
            this.progressTracker.updateFieldRequiredStatus,
            this.progressTracker.updateFilledProgress
          )
        })
        : resumeInput
          && (0, _operations.hasAttachedTrakstarResume)(resumeInput)
          && this.progressTracker.updateFilledProgress("Resume/CV"),
      await this.taskQueue.run();
    let coverLetterInput = (0, _operations.getCoverLetterInput)();
    coverLetterInput
      && (this.coverLetter?.coverLetterId && this.coverLetter.coverLetterName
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
        : coverLetterInput.required
          && (this.progressTracker.updateFieldRequiredStatus({ label: "Cover Letter", required: true, type: "file" }),
            this.progressTracker.updateMissedProgress("Cover Letter")))
  }
  getSubmitButtonSelector() {
    return '//form[@id="job_application_form"]//input[@type="submit"] | //form[@id="job_application_form"]//button[@type="submit"]'
  }
  async getAutofillSnapshot(_formRules) {
    return (0, _rules.getFormSnapshot)()
  }
  async getSubmitSnapshot() {
    return (0, _rules.getFormSnapshot)()
  }
  submitApplication() {
    let submitButton = (0, _xpath.getFirstOrderedNodeSafe)(this.getSubmitButtonSelector());
    submitButton && !submitButton.disabled && submitButton.click()
  }
}

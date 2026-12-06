var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Gem", () => Gem);
var _dom = require("~contents/methods/dom"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _answer = require("./answer"),
  _operations = require("./operations"),
  _rules = require("./rules");
class Gem extends _baseFiller.BaseFiller {
  async requestFormAnswers(rules, fromAgent, options = {}) {
    return (0, _answer.requestGemAnswers)(
      rules,
      requestRules => super.requestFormAnswers(requestRules, fromAgent, options)
    )
  }
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: (rule, answers) => {
        let answerText = answers?.[0];
        if (!answerText) return;
        let isFileInput = "file" === rule.$input.type;
        return isFileInput ? Promise.resolve() : (0, _operations.fillInputTextField)(rule.$input, String(answerText ?? ""))
      },
      [_enums.FIELD_TYPE.RADIOGROUP]: (rule, answers) => (0, _operations.fillRadioGroupFiled)(rule, answers),
      [_enums.FIELD_TYPE.CHECKBOX]: (rule, answers) => (0, _operations.fillCheckboxGroupField)(rule, answers),
      [_enums.FIELD_TYPE.SELECT]: (rule, answers) => (0, _operations.fillSelectField)(rule, answers)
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
    return "gem"
  }
  async checkCoverLetter() {
    (0, _dom.postCoverLetterStatus)((0, _operations.getGemCoverLetterStatus)())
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
      await this.taskQueue.run()
  }
  async getAutofillSnapshot(_formRules) {
    return await (0, _rules.getFormSnapshot)()
  }
  async getSubmitSnapshot() {
    return await (0, _rules.getFormSnapshot)()
  }
  async executeSiteSpecificSteps(rules) {
    let coverLetterStatus = (0, _operations.getGemCoverLetterStatus)();
    coverLetterStatus
      && this.progressTracker.updateFieldRequiredStatus({
        label: "Cover Letter",
        required: "required" === coverLetterStatus,
        type: "file"
      });
    let coverLetter = this.coverLetter;
    coverLetter?.coverLetterId && coverLetter.coverLetterName
      ? (this.taskQueue.add(async() => {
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
      }),
        await this.taskQueue.run())
      : "required" === coverLetterStatus && this.progressTracker.updateMissedProgress("Cover Letter"),
      await this.bindSubmitButtonTracking(rules)
  }
  getSubmitTrackingDelegationRoot() {
    return document
  }
  resolveDelegatedSubmitButton(target) {
    let button = "BUTTON" === target.tagName ? target : target.closest("button");
    if (!button) return null;
    let buttonText = button.textContent?.trim() || "",
      isSubmitButton = "submit" === button.getAttribute("type")
        || buttonText.includes("Apply and save")
        || buttonText.includes("Apply without saving")
        || "Apply" === buttonText;
    return isSubmitButton ? button : null
  }
  submitApplication() {
    let submitButtons = Array.from(document.querySelectorAll('button[type="submit"]'));
    if (0 === submitButtons.length) return;
    let submitButton = submitButtons.find(button => button.textContent?.trim().includes("Apply and save"));
    submitButton
      || (submitButton = submitButtons.find(button => button.textContent?.trim().includes("Apply without saving"))),
      submitButton || (submitButton = submitButtons.find(button => button.textContent?.trim().includes("Apply"))),
      submitButton || (submitButton = submitButtons[0]),
      submitButton && !submitButton.disabled && submitButton.click()
  }
}

var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Personio", () => Personio);
var _cancellation = require("~contents/methods/cancellation"),
  _dom = require("~contents/methods/dom"),
  _track = require("~contents/methods/track"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _phoneCountryCode = require("~core/phone-country-code"),
  _xpath = require("~core/xpath"),
  _operations = require("./operations"),
  _rules = require("./rules");
let SUBMIT_BUTTON_SELECTOR = 'button.career-submit-application-btn[type="submit"]';
class Personio extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: (rule, value) => (0, _operations.fillInputTextField)(
          rule,
          value,
          (0, _phoneCountryCode.resolvePhoneCountryCodeAnswer)(this.answer)
        ),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.SELECT]: {
        handler: (rule, values) => (0, _operations.fillSelectField)(rule, values),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.MULTI_SELECT]: {
        handler: (rule, values) => (0, _operations.fillSelectField)(rule, values),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.CHECKBOX]: {
        handler: (rule, values) => (0, _operations.fillCheckboxField)(rule, values),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, values) => (0, _operations.fillRadioGroupField)(rule, values),
        options: { expectArray: true }
      }
    }
  }
  async checkCoverLetter() {
    (0, _dom.postCoverLetterStatus)((0, _operations.getPersonioCoverLetterStatus)())
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    let rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    let answersResult = await this.fetchFormAnswers(rules, fromAgent);
    return "string" == typeof answersResult
      ? answersResult
      : (this.bindSubmitStatusTracking(),
        await this.fillRegularFields(rules),
        await this.handleDocumentUploads(),
        await this.fillCoverLetterFields(),
        await this.bindSubmitButtonTracking(rules),
        await this.finalizeFillForm())
  }
  bindSubmitStatusTracking() {
    let submitButton = (0, _xpath.getFirstOrderedNodeSafe)(
      '//button[contains(@type, "submit")] | //button[contains(@class, "submit")]',
      document.body
    );
    submitButton
      && (0, _track.bindSubmitButton)(
        submitButton.textContent || "Submit",
        this.progressTracker.fieldStatus,
        this.timeTrace
      )
  }
  async handleDocumentUploads() {
    let resumeStatus = (0, _operations.getPersonioResumeStatus)();
    resumeStatus
      && this.progressTracker.updateFieldRequiredStatus({ label: "Resume/CV", required: "required" === resumeStatus, type: "file" });
    let coverLetterStatus = (0, _operations.getPersonioCoverLetterStatus)();
    coverLetterStatus
      && this.progressTracker.updateFieldRequiredStatus({
        label: "Cover Letter",
        required: "required" === coverLetterStatus,
        type: "file"
      }),
      resumeStatus && !this.disableUploadResume && this.resumeInfo
        ? this.taskQueue.add(async() => {
          try {
            let uploadResult = await (0, _operations.uploadResume)(
              this.resumeInfo,
              this.progressTracker.updateFieldRequiredStatus,
              this.progressTracker.updateFilledProgress
            );
            false === uploadResult && this.progressTracker.updateMissedProgress("Resume/CV")
          } catch (error) {
            if (error instanceof _cancellation.CancelledError) throw error;
            console.warn("Personio resume upload failed"),
              this.progressTracker.updateMissedProgress("Resume/CV")
          }
        })
        : resumeStatus
          && ((0, _operations.hasUploadedPersonioResume)()
            ? this.progressTracker.updateFilledProgress("Resume/CV")
            : this.progressTracker.updateMissedProgress("Resume/CV"));
    let coverLetterPayload = this.getCoverLetterFilePayload();
    coverLetterStatus && coverLetterPayload
      ? this.taskQueue.add(async() => {
        try {
          await (0, _operations.uploadCoverLetter)(
            coverLetterPayload,
            this.progressTracker.updateFieldRequiredStatus,
            this.progressTracker.updateFilledProgress,
            "required" === coverLetterStatus ? this.progressTracker.updateMissedProgress : () => {},
            "required" === coverLetterStatus
          )
        } catch (error) {
          console.error("Error uploading Personio cover letter:", error),
            "required" === coverLetterStatus && this.progressTracker.updateMissedProgress("Cover Letter")
        }
      })
      : "required" === coverLetterStatus && this.progressTracker.updateMissedProgress("Cover Letter"),
      await this.taskQueue.run()
  }
  getCoverLetterFilePayload() {
    let coverLetter = this.coverLetter;
    return coverLetter?.coverLetterId && coverLetter.coverLetterName
      ? {
        coverLetterId: coverLetter.coverLetterId,
        coverLetterName: coverLetter.coverLetterName,
        markdown: coverLetter.markdown,
        useLegacyDownload: coverLetter.useLegacyDownload
      }
      : null
  }
  async extractFormRules() {
    return (0, _rules.extractRules)()
  }
  getSiteName() {
    return "personio"
  }
  async getAutofillSnapshot() {
    return (0, _rules.getFormSnapshot)()
  }
  async getSubmitSnapshot() {
    return (0, _rules.getFormSnapshot)()
  }
  submitApplication() {
    let submitButton = this.getSubmitButton();
    submitButton && submitButton.click()
  }
  getSubmitButton() {
    return document.querySelector(SUBMIT_BUTTON_SELECTOR)
      || (0, _xpath.getFirstOrderedNodeSafe)(
        '//button[contains(@type, "submit")] | //button[contains(@class, "submit")]',
        document.body
      )
  }
  getSubmitTrackingDelegationRoot() {
    return document
  }
  resolveDelegatedSubmitButton(target) {
    let button = target.closest("button");
    return button instanceof HTMLButtonElement
      ? button.matches(SUBMIT_BUTTON_SELECTOR) ? button : this.getSubmitButton() === button ? button : null
      : null
  }
}

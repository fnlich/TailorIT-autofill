var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "CareersToasttab", () => CareersToasttab);
var _dom = require("~contents/methods/dom"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _operations = require("./operations"),
  _rules = require("./rules");
class CareersToasttab extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: (rule, answers) => {
          let answer = answers?.[0];
          if (!answer) return;
          let input = rule.$input;
          return "tel" === input.type || input.classList.contains("iti__tel-input") || input.closest?.(".iti")
            ? (0, _operations.fillPhoneField)(input, String(answer ?? ""))
            : (0, _dom.fillInputTextField)(input, String(answer ?? ""))
        },
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.SELECT]: {
        handler: (rule, answer) => (0, _operations.fillSelectField)(rule, answer),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.CHECKBOX]: {
        handler: (rule, answers) => (0, _dom.fillCheckBoxesField)(rule, answers),
        options: { expectArray: true }
      }
    }
  }
  getSiteName() {
    return "careerstoasttab"
  }
  async extractFormRules() {
    return await (0, _rules.extractRules)()
  }
  async runPreFillForm() {
    this.taskQueue.add(_operations.preFillForm),
      await this.taskQueue.run()
  }
  async getAutofillSnapshot(_formRules) {
    return await (0, _rules.getFormSnapshot)()
  }
  async getSubmitSnapshot() {
    return await (0, _rules.getFormSnapshot)()
  }
  getSubmitButtonSelector() {
    return './/button[@type="submit" and @name="next_step" and (@data-call-to-action--form-target="submitButton" or starts-with(@id, "form_submit_"))]'
  }
  submitApplication() {
    let submitButton = (0, _xpath.getFirstOrderedNodeSafe)('.//button[@type="submit"]');
    submitButton && submitButton.click()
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
  async doFillForm(forceRefresh = false) {
    await this.initializeFillForm();
    let formRules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(formRules),
      await this.handleResumeUpload();
    let answersResult = await this.fetchFormAnswers(formRules, forceRefresh);
    return "string" == typeof answersResult
      ? answersResult
      : (await this.fillRegularFields(formRules),
        await this.fillCoverLetterFields(),
        await this.executeSiteSpecificSteps(formRules),
        this.finalizeFillForm())
  }
}

var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Paycor", () => Paycor);
var _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _operations = require("./operations"),
  _rules = require("./rules");
class Paycor extends _baseFiller.BaseFiller {
  getSiteName() {
    return "paycor"
  }
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: _operations.fillField,
      [_enums.FIELD_TYPE.SELECT]: _operations.fillField,
      [_enums.FIELD_TYPE.RADIOGROUP]: _operations.fillField,
      [_enums.FIELD_TYPE.CHECKBOX]: _operations.fillField
    }
  }
  async extractFormRules() {
    let rules = await (0, _rules.extractRules)();
    return rules.filter(rule => !rule.manual)
  }
  async handleResumeUpload() {
    let manualRules = (await (0, _rules.extractRules)()).filter(rule => rule.manual);
    for (let rule of manualRules) {
      this.progressTracker.updateFieldRequiredStatus({ label: rule.label, required: rule.required });
      let isFilled = rule.$checkboxs ? rule.$checkboxs.some(checkbox => checkbox.checked) : !!rule.$input.value.trim();
      isFilled
        ? this.progressTracker.updateFilledProgress(rule.label)
        : this.progressTracker.updateMissedProgress(rule.label)
    }
    this.watchManualFieldProgress(manualRules);
    let resumeInput = document.querySelector("#uploadResumeInput");
    if (resumeInput) {
      if (this.progressTracker.updateFieldRequiredStatus({
        label: "Resume/CV",
        required: resumeInput.required || resumeInput.classList.contains("gnewtonRequired")
      }),
        this.disableUploadResume) {
        this.progressTracker.updateMissedProgress("Resume/CV");
        return
      }
      try {
        await (0, _operations.uploadResume)(this.resumeInfo),
          this.progressTracker.updateFilledProgress("Resume/CV")
      } catch {
        this.progressTracker.updateMissedProgress("Resume/CV")
      }
    }
  }
  async getAutofillSnapshot() {
    return (0, _rules.getFormSnapshot)()
  }
  async getSubmitSnapshot() {
    return (0, _rules.getFormSnapshot)()
  }
  submitApplication() {}
}

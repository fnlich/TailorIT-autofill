import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { fillField, uploadResume } from "./operations";
import { extractRules, getFormSnapshot } from "./rules";
export class Paycor extends BaseFiller {
  declare disableUploadResume: any;
  getSiteName() {
    return "paycor";
  }
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: fillField,
      [FIELD_TYPE.SELECT]: fillField,
      [FIELD_TYPE.RADIOGROUP]: fillField,
      [FIELD_TYPE.CHECKBOX]: fillField
    };
  }
  async extractFormRules() {
    const rules = await extractRules();
    return rules.filter(rule => !rule.manual);
  }
  async handleResumeUpload() {
    const manualRules = (await extractRules()).filter(rule => rule.manual);
    for (const rule of manualRules) {
      this.progressTracker.updateFieldRequiredStatus({
        label: rule.label,
        required: rule.required
      });
      const isFilled = rule.$checkboxs ? rule.$checkboxs.some(checkbox => checkbox.checked) : !!rule.$input.value.trim();
      if (isFilled) this.progressTracker.updateFilledProgress(rule.label);else this.progressTracker.updateMissedProgress(rule.label);
    }
    this.watchManualFieldProgress(manualRules);
    const resumeInput = document.querySelector<HTMLInputElement>("#uploadResumeInput");
    if (resumeInput) {
      this.progressTracker.updateFieldRequiredStatus({
        label: "Resume/CV",
        required: resumeInput.required || resumeInput.classList.contains("gnewtonRequired")
      });
      if (this.disableUploadResume) {
        this.progressTracker.updateMissedProgress("Resume/CV");
        return;
      }
      try {
        await uploadResume(this.resumeInfo);
        this.progressTracker.updateFilledProgress("Resume/CV");
      } catch {
        this.progressTracker.updateMissedProgress("Resume/CV");
      }
    }
  }
  async getAutofillSnapshot() {
    return getFormSnapshot();
  }
  async getSubmitSnapshot() {
    return getFormSnapshot();
  }
  submitApplication() {}
}

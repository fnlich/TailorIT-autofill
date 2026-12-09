import { snapshotAutofillReportingFields } from "../../utils/autofill-field-reporting";
import { getRegularOperations } from "../../fill/methods/answer";
import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { resolvePhoneCountryCodeAnswer } from "../../core/phone-country-code/index";
import { getFirstOrderedNode } from "../../core/xpath";
import { fillInputTextField, fillSelectField, fillCheckboxField, fillRadioGroupFiled, scrollTeslaEeoDisclosurePanel, submitHandler, uploadResume } from "./operations";
import { fillTeslaDateField } from "./date";
import { getTeslaNextTrackingButton } from "./navigation";
import { isTeslaActiveFormControl, extractRules, getFormSnapshot } from "./rules";
import { SUBMIT_BUTTON_XPATH } from "../../constants/sites/tesla";
export class Tesla extends BaseFiller {
  declare disableUploadResume: any;
  declare nextButtonHandler: any;
  declare nextTrackingButton: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: (rule, values) => {
        const textValue = values?.[0];
        if (!textValue || !rule.$input || !isTeslaActiveFormControl(rule.$input)) return;
        const country = this.answer?.country;
        return fillInputTextField(rule, String(textValue ?? ""), country, resolvePhoneCountryCodeAnswer(this.answer));
      },
      [FIELD_TYPE.DATE]: (rule, values) => {
        const dateValue = values?.[0];
        if (dateValue && rule.$input && isTeslaActiveFormControl(rule.$input)) return fillTeslaDateField(rule, String(dateValue ?? ""));
      },
      [FIELD_TYPE.SELECT]: (rule, values) => {
        if (rule.$input && isTeslaActiveFormControl(rule.$input)) return fillSelectField(rule, values);
      },
      [FIELD_TYPE.CHECKBOX]: (rule, values) => {
        const activeCheckboxes = rule.$checkboxs.filter(isTeslaActiveFormControl);
        if (activeCheckboxes.length) return fillCheckboxField({
          ...rule,
          $checkboxs: activeCheckboxes
        }, values);
      },
      [FIELD_TYPE.RADIOGROUP]: (rule, values) => fillRadioGroupFiled(rule, values)
    };
  }
  async doFillForm(fromAgent = false) {
    try {
      await this.initializeFillForm();
      const rules = await this.extractAndPrepareFormRules();
      this.progressTracker.setFieldsRequiredStatus(rules);
      const answerResult = await this.fetchFormAnswers(rules, fromAgent);
      if (typeof answerResult === "string") return answerResult;
      await this.handleResumeUpload();
      const operations = [...getRegularOperations(rules, this.answer.regular, this.operationConfig)];
      for (const operation of operations) try {
        const operationResult = operation();
        if (operationResult && typeof operationResult.then === "function") await operationResult;
      } catch (error) {
        console.error("Operation execution error:", error);
      }
      await scrollTeslaEeoDisclosurePanel();
      return this.finalizeFillForm();
    } catch (error) {
      console.error("fillForm error:", error);
      this.taskQueue.clear();
      return this.finalizeFillForm();
    }
  }
  async extractFormRules() {
    return await extractRules();
  }
  getSiteName() {
    return "tesla";
  }
  async getAutofillSnapshot(_formRules) {
    return getFormSnapshot();
  }
  async getSubmitSnapshot() {
    return getFormSnapshot();
  }
  async finalizeFillForm() {
    await this.fillCoverLetterFields();
    const autofillSnapshot = getFormSnapshot();
    if (this.nextButtonHandler && this.nextTrackingButton) this.nextTrackingButton.removeEventListener("click", this.nextButtonHandler);
    this.nextButtonHandler = null;
    this.nextTrackingButton = null;
    const nextButton = getTeslaNextTrackingButton();
    if (nextButton) {
      this.nextButtonHandler = submitHandler.bind(null, autofillSnapshot, snapshotAutofillReportingFields(this.progressTracker.fieldStatus.fieldRequiredStatus));
      this.nextTrackingButton = nextButton;
      nextButton.addEventListener("click", this.nextButtonHandler);
    }
    return await super.finalizeFillForm();
  }
  submitApplication() {
    const submitButton = getFirstOrderedNode(SUBMIT_BUTTON_XPATH) as HTMLButtonElement;
    if (submitButton) submitButton?.click();
  }
  async handleResumeUpload() {
    if (this.disableUploadResume) {
      this.progressTracker.updateMissedProgress("Resume/CV");
      return;
    }
    const resumeInput = document.querySelector('input[type="file"][name="personal.resume"]');
    if (!resumeInput) {
      console.warn("[Tesla] Resume input not found");
      this.progressTracker.updateMissedProgress("Resume/CV");
      return;
    }
    await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.nextButtonHandler = null;
    this.nextTrackingButton = null;
  }
}

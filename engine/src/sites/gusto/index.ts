import { postCoverLetterStatus } from "../../fill/methods/dom";
import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNodeSafe } from "../../core/xpath";
import { createDateFillHandler } from "./answer";
import { fillInputTextField, fillSelectField, fillCheckboxField, fillRadioGroupFiled, preFillForm, removeResume, uploadResume, uploadCoverLetter } from "./operations";
import { buildGustoRequestRules, extractRules, getFormSnapshot } from "./rules";
export class Gusto extends BaseFiller {
  declare disableUploadResume: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: (rule, answers) => {
        const answer = answers?.[0];
        if (answer != null && answer !== "") return fillInputTextField(rule.$input, String(answer ?? ""));
      },
      [FIELD_TYPE.DATE]: {
        handler: () => {},
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.SELECT]: (rule, answers) => fillSelectField(rule, answers),
      [FIELD_TYPE.CHECKBOX]: (rule, answers) => fillCheckboxField(rule, answers),
      [FIELD_TYPE.RADIOGROUP]: (rule, answers) => fillRadioGroupFiled(rule, answers)
    };
  }
  buildOperationConfig() {
    const operationConfig = super.buildOperationConfig();
    operationConfig[FIELD_TYPE.DATE] = createDateFillHandler({
      fillInputTextField,
      updateFilledProgress: this.progressTracker.updateFilledProgress.bind(this.progressTracker),
      updateMissedProgress: this.progressTracker.updateMissedProgress.bind(this.progressTracker)
    });
    return operationConfig;
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    const formRules = await this.extractAndPrepareFormRules();
    const fieldsRequiredStatus = [];
    for (const rule of formRules) fieldsRequiredStatus.push({
      label: rule.label,
      required: rule.required ?? null,
      options: rule.options,
      type: rule.type
    });
    this.progressTracker.setFieldsRequiredStatus(fieldsRequiredStatus);
    await this.handleResumeUpload();
    const answersResult = await this.fetchFormAnswers(buildGustoRequestRules(formRules), fromAgent);
    return typeof answersResult === "string" ? answersResult : (await this.fillRegularFields(formRules), await this.fillCoverLetterFields(), await this.executeSiteSpecificSteps(formRules), this.finalizeFillForm());
  }
  async runPreFillForm() {
    this.taskQueue.add(preFillForm);
    await this.taskQueue.run();
  }
  async extractFormRules() {
    return await extractRules();
  }
  getSiteName() {
    return "gusto";
  }
  async checkCoverLetter() {
    const coverLetterInput = document.querySelector("#job_applicant_cover_letter");
    let coverLetterStatus = "";
    if (coverLetterInput) coverLetterStatus = coverLetterInput.getAttribute("required") ? "required" : "optional";
    postCoverLetterStatus(coverLetterStatus);
  }
  async handleResumeUpload() {
    if (this.disableUploadResume) {
      await removeResume();
      this.progressTracker.updateMissedProgress("Resume/CV");
    } else this.taskQueue.add(async () => {
      await removeResume();
      const isUploaded = await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
      if (!isUploaded) this.progressTracker.updateMissedProgress("Resume/CV");
    });
    await this.taskQueue.run();
  }
  async executeSiteSpecificSteps(formRules) {
    if (this.coverLetter?.coverLetterId) this.taskQueue.add(async () => {
      const isUploaded = await uploadCoverLetter(this.coverLetter, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
      if (!isUploaded) this.progressTracker.updateMissedProgress("Cover Letter");
    });
    await this.taskQueue.run();
    await super.executeSiteSpecificSteps(formRules);
  }
  async getAutofillSnapshot(_options) {
    return await getFormSnapshot();
  }
  async getSubmitSnapshot() {
    return await getFormSnapshot();
  }
  getSubmitButtonSelector() {
    return './/form[@id="job-applicant-form"]//input[@type="submit" and (@name="commit" or contains(@value, "Submit your application") or contains(@data-disable-with, "Submit your application"))] | .//form[@id="job-applicant-form"]//button[@type="submit" or contains(normalize-space(.), "Submit your application") or contains(normalize-space(.), "Apply")]';
  }
  submitApplication() {
    const submitButtonSelector = this.getSubmitButtonSelector();
    if (!submitButtonSelector) return;
    const submitButton = getFirstOrderedNodeSafe(submitButtonSelector) as HTMLButtonElement;
    if (submitButton && !submitButton.disabled) submitButton.click();
  }
}

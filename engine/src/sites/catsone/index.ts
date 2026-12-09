import { getCatsoneSalaryAmount } from "./salary";
import { useAutofillInfoStore } from "../../store/autofill-info";
import { isCatsoneSocialMediaLabel, fillCatsoneSocialMediaFromProfile } from "./social-media";
import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNode } from "../../core/xpath";
import { fillInputTextField, fillDateField, fillSelectField, fillCheckboxField, fillRadioFiled, fillMultiSelectField, getCatsoneCoverLetterStatus, uploadCoverLetter, preFillForm, removeResume, uploadResume } from "./operations";
import { extractRules, getFormSnapshot } from "./rules";
import { formatAnswer } from "./answer";
import { postCoverLetterStatus } from "../../fill/methods/dom";
import { SUBMIT_BUTTON_XPATH } from "../../constants/sites/catsone";
export class Catsone extends BaseFiller {
  declare disableUploadResume: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: (rule, answers) => {
        const value = answers?.[0];
        if (value) return fillInputTextField(rule.$input, String(value ?? ""));
      },
      [FIELD_TYPE.NUMBER]: async (rule, answers) => {
        const salaryAmount = getCatsoneSalaryAmount(answers);
        return salaryAmount !== null && !!rule.$input && !rule.$input.disabled && !rule.$input.readOnly && (await fillInputTextField(rule.$input, salaryAmount), rule.$input.isConnected && rule.$input.value === salaryAmount && rule.$input.validity.valid);
      },
      [FIELD_TYPE.DATE]: (rule, answers) => {
        const value = answers?.[0];
        return !!value && fillDateField(rule.$input, String(value ?? ""));
      },
      [FIELD_TYPE.SELECT]: (rule, answers) => fillSelectField(rule, answers),
      [FIELD_TYPE.CHECKBOX]: (rule, answers) => fillCheckboxField(rule, answers),
      [FIELD_TYPE.RADIO]: (rule, answers) => fillRadioFiled(rule, answers),
      [FIELD_TYPE.MULTI_SELECT]: (rule, answers) => fillMultiSelectField(rule, answers)
    };
  }
  async doFillForm(isRefill = false) {
    await this.initializeFillForm();
    let rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    await this.handleResumeUpload();
    rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    const answerResult = await this.fetchFormAnswers(rules, isRefill);
    if (typeof answerResult === "string") return answerResult;
    let autofillInfo = null;
    if (rules.some(rule => isCatsoneSocialMediaLabel(rule.label))) try {
      autofillInfo = await useAutofillInfoStore.getState().fetchAutofillInfo(true);
    } catch {
      console.warn("[Catsone] Social Media profile source unavailable");
    }
    this.answer = formatAnswer(this.answer, autofillInfo);
    await this.fillRegularFields(rules.filter(rule => !isCatsoneSocialMediaLabel(rule.label)));
    await fillCatsoneSocialMediaFromProfile(rules, autofillInfo, fillInputTextField, this.progressTracker);
    await this.fillCoverLetterFields();
    await this.executeSiteSpecificSteps(rules);
    return this.finalizeFillForm();
  }
  async executeSiteSpecificSteps(rules) {
    const coverLetterStatus = getCatsoneCoverLetterStatus();
    if (coverLetterStatus) {
      this.progressTracker.updateFieldRequiredStatus({
        label: "Cover Letter",
        required: coverLetterStatus === "required",
        type: "file"
      });
      if (this.coverLetter?.coverLetterId && this.coverLetter?.coverLetterName) {
        const isUploaded = await uploadCoverLetter({
          coverLetterId: this.coverLetter.coverLetterId,
          coverLetterName: this.coverLetter.coverLetterName,
          markdown: this.coverLetter.markdown,
          useLegacyDownload: this.coverLetter.useLegacyDownload
        }, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
        if (!(isUploaded || coverLetterStatus !== "required")) this.progressTracker.updateMissedProgress("Cover Letter");
      } else if (coverLetterStatus === "required") this.progressTracker.updateMissedProgress("Cover Letter");
    }
    await this.bindSubmitButtonTracking(rules);
  }
  async checkCoverLetter() {
    postCoverLetterStatus(getCatsoneCoverLetterStatus());
  }
  async runPreFillForm() {
    this.taskQueue.add(preFillForm);
    await this.taskQueue.run();
  }
  async extractFormRules() {
    return await extractRules();
  }
  getSiteName() {
    return "catsone";
  }
  async handleResumeUpload() {
    if (this.disableUploadResume) {
      await removeResume();
      this.progressTracker.updateMissedProgress("Resume/CV");
    } else this.taskQueue.add(async () => {
      await removeResume();
      await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    });
    await this.taskQueue.run();
  }
  getSubmitButtonSelector() {
    return SUBMIT_BUTTON_XPATH;
  }
  async getAutofillSnapshot(_formRules) {
    return await getFormSnapshot();
  }
  async getSubmitSnapshot() {
    return await getFormSnapshot();
  }
  submitApplication() {
    const submitButton = getFirstOrderedNode(SUBMIT_BUTTON_XPATH) as HTMLButtonElement;
    if (submitButton) submitButton.click();else console.warn("[submitApplication] No submit button found");
  }
}

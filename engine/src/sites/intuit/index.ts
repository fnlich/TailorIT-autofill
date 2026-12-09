import { fetchPdfAsBlob } from "../../fill/methods/answer";
import { uploadFiles } from "../../fill/methods/dom";
import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNode } from "../../core/xpath";
import { fillInputTextField, fillSelectField, fillMultiselectField, fillRadioGroupFiled, preFillForm, prefillRegularFields } from "./operations";
import { extractRules, getFormSnapshot } from "./rules";
import { formatAnswer } from "./answer";
import { SUBMIT_XPATH } from "../../constants/sites/intuit";
export class Intuit extends BaseFiller {
  declare disableUploadResume: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: (rule, answers) => {
        const textValue = answers?.[0];
        if (textValue) return fillInputTextField(rule.$input, String(textValue ?? ""));
      },
      [FIELD_TYPE.SELECT]: (rule, answers) => fillSelectField(rule, answers),
      [FIELD_TYPE.MULTI_SELECT]: (rule, answers) => fillMultiselectField(rule, answers),
      [FIELD_TYPE.RADIOGROUP]: (rule, answers) => fillRadioGroupFiled(rule, answers)
    };
  }
  async runPreFillForm() {
    this.taskQueue.add(preFillForm);
    await this.taskQueue.run();
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    const rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    await this.handleResumeUpload();
    const fetchResult = await this.fetchFormAnswers(rules, fromAgent);
    return typeof fetchResult === "string" ? fetchResult : (await this.checkSpecificFields(), await this.fillRegularFields(rules), await this.fillCoverLetterFields(), await this.executeSiteSpecificSteps(rules), this.finalizeFillForm());
  }
  async extractFormRules() {
    return await extractRules();
  }
  getSiteName() {
    return "intuit";
  }
  async handleResumeUpload() {
    const fileMethodButton = document.querySelector("#methodButton--file");
    const resumeInput = document.querySelector('input[type="file"][accept*=".pdf"]');
    if (fileMethodButton && resumeInput) {
      this.progressTracker.updateFieldRequiredStatus({
        label: "Resume/CV",
        required: true
      });
      this.progressTracker.updateMissedProgress("Resume/CV");
      if (!this.disableUploadResume) {
        this.taskQueue.add(async () => {
          const fileFieldsetContainer = document.querySelector<HTMLElement>("#methodButton--fileFieldSetContainer");
          if (fileFieldsetContainer) fileFieldsetContainer.style.display = "";
          await uploadFiles(resumeInput, await fetchPdfAsBlob(this.resumeInfo), this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress, "Resume/CV");
        });
        await this.taskQueue.run();
      }
    }
  }
  async checkSpecificFields() {
    return await prefillRegularFields(this.answer);
  }
  getSubmitButtonSelector() {
    return '//*[@id="complete-questionsscreen-btn"]';
  }
  async getAutofillSnapshot() {
    const snapshot = await getFormSnapshot();
    return snapshot;
  }
  async getSubmitSnapshot() {
    return await getFormSnapshot();
  }
  submitApplication() {
    const submitButton = getFirstOrderedNode(SUBMIT_XPATH) as HTMLButtonElement;
    if (submitButton) submitButton?.click();
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.formatAnswer = formatAnswer;
  }
}

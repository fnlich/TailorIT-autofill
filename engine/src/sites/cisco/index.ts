import { snapshotAutofillReportingFields } from "../../utils/autofill-field-reporting";
import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { formatAnswer } from "./answer";
import { isInitialStep, hasResumeInput, hasCoverLetterInput, fillInputTextField, fillDateField, fillSearchField, fillSelectField, fillRadioGroupField, fillCheckboxField, preFillForm, preserveCiscoLegalNameFields, uploadResume, uploadCoverLetter, getContinueButton, getAdvanceButtonType, submitHandler, processCompositeBlocks } from "./operations";
import { extractRules, getFormSnapshot, getAdditionalFormSnapshotData, getCiscoRegularFillRules, getArrayContainer } from "./rules";
export function reconcileCiscoSchemaProgress(previousRules, currentRules, fieldStatus) {
  const normalizeLabel = label => label.trim().replace(/\s+/g, " ").toLowerCase();
  const currentLabels = new Set(currentRules.map(rule => normalizeLabel(rule.label)));
  const removedLabels = new Set(previousRules.filter(rule => !currentLabels.has(normalizeLabel(rule.label))).map(rule => normalizeLabel(rule.label)));
  const retainedStatuses = fieldStatus.fieldRequiredStatus.filter(status => !previousRules.some(rule => normalizeLabel(rule.label) === normalizeLabel(status.label)) && !currentLabels.has(normalizeLabel(status.label)));
  fieldStatus.filledFields = fieldStatus.filledFields.filter(filledLabel => !removedLabels.has(normalizeLabel(filledLabel)));
  fieldStatus.missingFields = fieldStatus.missingFields.filter(missingLabel => !removedLabels.has(normalizeLabel(missingLabel)));
  if (fieldStatus.fieldItemResults) for (const resultLabel of Object.keys(fieldStatus.fieldItemResults)) if (removedLabels.has(normalizeLabel(resultLabel))) delete fieldStatus.fieldItemResults[resultLabel];
  fieldStatus.fieldRequiredStatus = fieldStatus.fieldRequiredStatus.filter(status => !removedLabels.has(normalizeLabel(status.label)));
  return [...currentRules, ...retainedStatuses];
}
export class Cisco extends BaseFiller {
  declare continueButtonHandler: any;
  declare disableUploadResume: any;
  syncResumeTrackingField() {
    if (isInitialStep() && hasResumeInput()) this.progressTracker.updateFieldRequiredStatus({
      label: "Resume/CV",
      required: true
    });
  }
  syncCoverLetterTrackingField() {
    if (hasCoverLetterInput()) this.progressTracker.updateFieldRequiredStatus({
      label: "Cover Letter",
      required: false,
      type: "file"
    });
  }
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: (rule, answers) => {
        const answer = answers?.[0];
        if (answer != null) return fillInputTextField(rule.$input, String(answer));
      },
      [FIELD_TYPE.DATE]: (rule, answers) => {
        const answer = answers?.[0];
        if (answer != null) return fillDateField(rule.$input, String(answer), rule.description);
      },
      [FIELD_TYPE.SEARCH]: (rule, answers) => {
        const answer = answers?.[0];
        if (answer != null) return fillSearchField(rule.$input, String(answer));
      },
      [FIELD_TYPE.SELECT]: (rule, answers) => fillSelectField(rule, answers),
      [FIELD_TYPE.RADIOGROUP]: (rule, answers) => fillRadioGroupField(rule, answers),
      [FIELD_TYPE.CHECKBOX]: (rule, answers) => fillCheckboxField(rule, answers),
      [FIELD_TYPE.EDUCATION]: () => Promise.resolve(),
      [FIELD_TYPE.EMPLOYMENT]: () => Promise.resolve()
    };
  }
  async runPreFillForm() {
    this.taskQueue.add(preFillForm);
    await this.taskQueue.run();
  }
  async extractFormRules() {
    return await extractRules();
  }
  getSiteName() {
    return "cisco";
  }
  async doFillForm(isRefill = false) {
    await this.initializeFillForm();
    await this.handleResumeUpload();
    await this.handleCoverLetterUpload();
    let rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    this.syncResumeTrackingField();
    this.syncCoverLetterTrackingField();
    if (rules.length > 0) {
      const fetchResult = await this.fetchFormAnswers(rules, isRefill);
      if (typeof fetchResult === "string") return fetchResult;
      await this.fillRegularFields(rules);
      await preserveCiscoLegalNameFields(rules, this.answer);
      const comboRules = await this.runComboQuestionAutofillIfNeeded(rules, isRefill);
      if (typeof comboRules === "string") return comboRules;
      rules = comboRules;
    }
    const refreshedRules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(reconcileCiscoSchemaProgress(rules, refreshedRules, this.progressTracker.fieldStatus));
    rules = refreshedRules;
    await this.fillEducationAndEmployment(rules);
    await this.fillCoverLetterFields();
    await this.executeSiteSpecificSteps(rules);
    return await this.finalizeFillForm();
  }
  async handleResumeUpload() {
    if (isInitialStep() && hasResumeInput()) {
      if (this.disableUploadResume) {
        this.syncResumeTrackingField();
        this.progressTracker.updateMissedProgress("Resume/CV");
        return;
      }
      this.taskQueue.add(async () => {
        const isUploaded = await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
        if (!isUploaded) this.progressTracker.updateMissedProgress("Resume/CV");
      });
      await this.taskQueue.run();
    }
  }
  async handleCoverLetterUpload() {
    if (!hasCoverLetterInput()) return;
    this.syncCoverLetterTrackingField();
    if (!this.coverLetter?.coverLetterId || !this.coverLetter?.coverLetterName) {
      this.progressTracker.updateMissedProgress("Cover Letter");
      return;
    }
    const coverLetter = this.coverLetter;
    this.taskQueue.add(async () => {
      const isUploaded = await uploadCoverLetter({
        coverLetterId: coverLetter.coverLetterId,
        coverLetterName: coverLetter.coverLetterName,
        markdown: coverLetter.markdown,
        useLegacyDownload: coverLetter.useLegacyDownload
      }, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
      if (!isUploaded) this.progressTracker.updateMissedProgress("Cover Letter");
    });
    await this.taskQueue.run();
  }
  async executeSiteSpecificSteps(rules) {
    const autofillSnapshot = getFormSnapshot();
    const additionalAutofillData = getAdditionalFormSnapshotData();
    const continueButton = getContinueButton();
    if (continueButton && getAdvanceButtonType(continueButton) === "continue") {
      if (this.continueButtonHandler) continueButton.removeEventListener("click", this.continueButtonHandler);
      this.continueButtonHandler = submitHandler.bind(null, autofillSnapshot, additionalAutofillData, this.answer, rules, snapshotAutofillReportingFields([...rules, ...this.progressTracker.fieldStatus.fieldRequiredStatus]));
      continueButton.addEventListener("click", this.continueButtonHandler);
      return;
    }
    await super.executeSiteSpecificSteps(rules);
  }
  async fillRegularFields(rules) {
    await super.fillRegularFields(getCiscoRegularFillRules(rules));
  }
  async fillEducationAndEmployment(rules) {
    const hasEducation = rules.some(rule => rule.type === FIELD_TYPE.EDUCATION);
    const hasEmployment = rules.some(rule => rule.type === FIELD_TYPE.EMPLOYMENT);
    const educationContainer = getArrayContainer(FIELD_TYPE.EDUCATION);
    const employmentContainer = getArrayContainer(FIELD_TYPE.EMPLOYMENT);
    if (hasEducation && educationContainer && Array.isArray(this.answer?.education) && this.answer.education.length > 0) {
      await processCompositeBlocks(this.answer.education, FIELD_TYPE.EDUCATION, this.operationConfig, this.taskQueue, {
        onSectionResultChanged: this.progressTracker.updateSectionResult
      });
      this.progressTracker.updateFilledProgress("Education");
    }
    if (hasEmployment && employmentContainer && Array.isArray(this.answer?.workExperience) && this.answer.workExperience.length > 0) {
      await processCompositeBlocks(this.answer.workExperience, FIELD_TYPE.EMPLOYMENT, this.operationConfig, this.taskQueue, {
        onSectionResultChanged: this.progressTracker.updateSectionResult
      });
      this.progressTracker.updateFilledProgress("Employment");
    }
  }
  async getAutofillSnapshot() {
    return getFormSnapshot();
  }
  async getSubmitSnapshot() {
    return getFormSnapshot();
  }
  getAdditionalAutofillSnapshotData(_snapshot) {
    return getAdditionalFormSnapshotData();
  }
  getAdditionalSubmitSnapshotData() {
    return getAdditionalFormSnapshotData();
  }
  submitApplication() {
    (getContinueButton() as HTMLButtonElement)?.click();
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.hasComboQuestions = true;
    this.comboQuestionSettleDelayMs = 500;
    this.continueButtonHandler = null;
    this.formatAnswer = formatAnswer;
  }
}

import { createSequentialSectionResultReporter } from "../../fill/methods/section-results";
import { getEmploymentOperations, getEducationOperations } from "../../fill/methods/answer";
import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { useAutofillInfoStore } from "../../store/autofill-info";
import { applyWalmartUrlFallbacks } from "./answer";
import { getWalmartCompositeTemplateRules, dedupeWalmartCompositeRecords, openWalmartCompositeDialog, getWalmartCompositeDialogRule, saveWalmartCompositeDialog, getWalmartAdditionalFormSnapshotData } from "./composite";
export { buildWalmartCompositeTemplateRule, getWalmartCompositeKindFromText } from "./composite";
import { fillInputTextField, fillSelectField, fillCheckboxField, fillRadioGroupFiled, preFillForm, getResumeInput, removeResume, uploadResume } from "./operations";
import { extractRules, getWalmartComboQuestionRules, getFormSnapshot } from "./rules";
export { clickAdvanceButton, getCurrentAdvanceButton, getWalmartAdvanceButtonType, hasVisibleWalmartCompositeDialog, isWalmartAdvanceButtonCandidate } from "./navigation";
export class Walmart extends BaseFiller {
  declare disableUploadResume: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: (rule, answer) => fillInputTextField(rule.$input, answer),
      [FIELD_TYPE.SELECT]: (rule, answer) => fillSelectField(rule, answer),
      [FIELD_TYPE.CHECKBOX]: (rule, answer) => fillCheckboxField(rule, answer),
      [FIELD_TYPE.RADIOGROUP]: (rule, answer) => fillRadioGroupFiled(rule, answer)
    };
  }
  async runPreFillForm() {
    await preFillForm();
  }
  async extractFormRules() {
    return [...extractRules(), ...getWalmartCompositeTemplateRules()];
  }
  getNewComboQuestionRules(existingRules, extractedRules) {
    return getWalmartComboQuestionRules(existingRules, extractedRules);
  }
  async fetchFormAnswers(rules, fromAgent) {
    if (rules.length === 0) {
      this.answer = {
        education: [],
        workExperience: [],
        skills: [],
        regular: {}
      };
      return;
    }
    const fetchResult = await super.fetchFormAnswers(rules, fromAgent);
    if (typeof fetchResult === "string") return fetchResult;
    this.answer = applyWalmartUrlFallbacks(this.answer, rules, useAutofillInfoStore.getState().autofillInfo);
  }
  getSiteName() {
    return "walmart";
  }
  async handleResumeUpload() {
    const resumeInput = getResumeInput() as HTMLInputElement;
    if (!resumeInput) return;
    const isResumeRequired = resumeInput.required || resumeInput.getAttribute("aria-required") === "true";
    this.progressTracker.updateFieldRequiredStatus({
      label: "Resume/CV",
      required: isResumeRequired
    });
    if (this.disableUploadResume) {
      await removeResume();
      this.progressTracker.updateMissedProgress("Resume/CV");
      return;
    }
    this.taskQueue.add(async () => {
      await removeResume();
      await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    });
    await this.taskQueue.run();
  }
  async fillEducationAndEmployment(_rules) {
    await this.fillWalmartCompositeRecords("employment", this.answer?.workExperience ?? []);
    await this.fillWalmartCompositeRecords("education", this.answer?.education ?? []);
  }
  async fillWalmartCompositeRecords(kind, records) {
    if (!Array.isArray(records) || records.length === 0) return;
    let savedCount = 0;
    const sectionLabel = kind === "employment" ? "Employment" : "Education";
    const dedupedRecords = dedupeWalmartCompositeRecords(kind, records);
    const sectionReporter = createSequentialSectionResultReporter(kind, this.progressTracker, sectionLabel);
    for (const [recordIndex, record] of dedupedRecords.entries()) {
      const dialog = await openWalmartCompositeDialog(kind, record, recordIndex);
      if (!dialog) break;
      const dialogRule = getWalmartCompositeDialogRule(kind, dialog);
      if (!dialogRule) break;
      const operations = kind === "employment" ? getEmploymentOperations([dialogRule], [record], this.operationConfig, undefined, sectionReporter.forRecord(recordIndex, [dialogRule])) : getEducationOperations([dialogRule], [record], this.operationConfig, undefined, sectionReporter.forRecord(recordIndex, [dialogRule]));
      if (operations.length === 0) break;
      for (const operation of operations) this.taskQueue.add(operation);
      await this.taskQueue.run();
      let isSaved = false;
      try {
        isSaved = await saveWalmartCompositeDialog(dialog);
      } finally {
        sectionReporter.clearRecordFocus(recordIndex);
        if (!isSaved) sectionReporter.markRecordMissed(recordIndex);
      }
      if (!isSaved) break;
      savedCount += 1;
    }
    if (savedCount > 0) this.progressTracker.updateFilledProgress(sectionLabel);else this.progressTracker.updateMissedProgress(sectionLabel);
  }
  async getAutofillSnapshot() {
    return getFormSnapshot();
  }
  async getSubmitSnapshot() {
    return getFormSnapshot();
  }
  getAdditionalAutofillSnapshotData() {
    return getWalmartAdditionalFormSnapshotData(this.answer);
  }
  getAdditionalSubmitSnapshotData() {
    return getWalmartAdditionalFormSnapshotData(this.answer);
  }
  getSubmitTrackingDelegationRoot() {
    return document;
  }
  resolveDelegatedSubmitButton(target) {
    const button = target.tagName === "BUTTON" ? target : target.closest("button");
    if (!button) return null;
    const buttonText = button.textContent?.trim().toLowerCase() ?? "";
    const buttonType = button.getAttribute("type");
    const isSubmitLike = buttonType === "submit" || buttonText.includes("submit") || buttonText.includes("apply") || buttonText.includes("continue");
    return isSubmitLike ? button : null;
  }
  submitApplication() {
    const submitButton = Array.from(document.querySelectorAll("button")).find(button => {
      const buttonText = button.textContent?.trim().toLowerCase() ?? "";
      return !button.disabled && (button.type === "submit" || buttonText.includes("submit") || buttonText.includes("apply") || buttonText.includes("continue"));
    });
    submitButton?.click();
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.hasComboQuestions = true;
    this.comboQuestionSettleDelayMs = 500;
  }
}

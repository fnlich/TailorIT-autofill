import { createSequentialSectionResultReporter } from "../fill/methods/section-results";
import { isMatched, findValueInRecord, getEducationOperations, getEmploymentOperations } from "../fill/methods/answer";
import { withSkip, SkippedError, CancelledError, updateCurrentField } from "../fill/methods/cancellation";
import { findExactChoice } from "../fill/methods/choice-match";
import { postCoverLetterStatus } from "../fill/methods/dom";
import { sendHttpStatusMessage, bindSubmitButton } from "../fill/methods/track";
import { CUSTOM_ERROR_CODES } from "../utils/http-status";
import { BaseFiller } from "./base-filler";
import { formatAnswer } from "./workable/answer";
import { isWorkableMonthInput, isWorkableYearOnlyValue, isWorkableCurrentDateValue } from "./workable/date";
import { fillReactInputField, fillWorkableCheckboxField, fillWorkablePhoneCountryCode, fillCustomSelectField, fillDateInDetailsSection, blurPage, preFillForm, preclickAddButtons, isWorkableAgreementCheckbox, addEducation, saveEducation, closeUnusedEducationEditor, addExperience, saveExperience, closeUnusedExperienceEditor, getWorkableResumeUploadState, uploadResume, submitObserver } from "./workable/operations";
import { resolveWorkablePhoneCountryCode, WORKABLE_PHONE_COUNTRY_CODE_LABEL } from "./workable/phone-country-code";
import { getWorkableCoverLetterStatus, getSubmitButtonText, getRules, getEduRules, getLatestSavedEducationFocusRule, getExpRules, getLatestSavedExperienceFocusRule, getWorkableSubmitButtonSelector, getFormSnapshot } from "./workable/rules";
import { FIELD_TYPE } from "../constants/core-enums";
import { getFirstOrderedNode } from "../core/xpath";
function createTrackedSectionOperationConfig(operationConfig, sectionRules) {
  let hasFailure = false;
  let hasIncompleteValue = false;
  const currentWorkCheckboxRule = sectionRules.flatMap(rule => "children" in rule ? rule.children : []).find(childRule => childRule.type === FIELD_TYPE.CHECKBOX && isMatched(childRule.label, "I currently work here"));
  const trackedOperationConfig = {
    ...operationConfig
  };
  for (const fieldType of Object.keys(operationConfig)) {
    const originalHandler = operationConfig[fieldType];
    if (originalHandler) trackedOperationConfig[fieldType] = async (rule, answers, handlerOptions) => {
      let rawAnswerValue;
      const input = "$input" in rule ? rule.$input : null;
      const isMonthInput = isWorkableMonthInput(input);
      try {
        rawAnswerValue = findValueInRecord(rule.label, answers);
      } catch {}
      const answerValue = Array.isArray(rawAnswerValue) && rawAnswerValue.length === 1 ? rawAnswerValue[0] : rawAnswerValue;
      if (isMonthInput && isWorkableYearOnlyValue(answerValue)) {
        if (rule.required || input?.required || input?.value) hasFailure = true;else hasIncompleteValue = true;
        return false;
      }
      if (isMonthInput && input?.name === "end_date" && isWorkableCurrentDateValue(answerValue)) {
        let rawCurrentWorkValue;
        const currentWorkCheckboxes = currentWorkCheckboxRule?.$checkboxs;
        try {
          rawCurrentWorkValue = currentWorkCheckboxRule && findValueInRecord(currentWorkCheckboxRule.label, answers);
        } catch {}
        const currentWorkValue = Array.isArray(rawCurrentWorkValue) && rawCurrentWorkValue.length === 1 ? rawCurrentWorkValue[0] : rawCurrentWorkValue;
        const isCurrentWorkAnswered = typeof currentWorkValue === "string" && (/^(true|yes|y|1|checked)$/i.test(currentWorkValue) || findExactChoice(currentWorkCheckboxRule?.options ?? [], currentWorkValue, option => option) !== undefined);
        return !!isCurrentWorkAnswered && currentWorkCheckboxes?.length === 1 && !!currentWorkCheckboxes[0].checked || (hasFailure = true, false);
      }
      const handlerResult = await originalHandler(rule, answers, handlerOptions);
      if (handlerResult === false && rawAnswerValue !== undefined && (isMonthInput || rule === currentWorkCheckboxRule)) hasFailure = true;
      return handlerResult;
    };
  }
  return {
    operationConfig: trackedOperationConfig,
    hasFailed: () => hasFailure,
    hasIncomplete: () => hasIncompleteValue
  };
}
/**
 * 2026-12-11 (the owner's Workable report: Submit answered "You have unsaved changes. Please save them, in order to
 * proceed."): closes the editor this fill opened for a section the answers hold no entry for (`close`, the section's
 * `closeUnused...Editor`), never after Stop (`withSkip` checks first, and a Stop's CancelledError ends the fill as
 * before); a Skip meanwhile is nothing to skip.
 */
async function closeUnusedEditor(close) {
  try {
    await withSkip(() => close());
  } catch (error) {
    if (!(error instanceof SkippedError)) throw error;
  }
}
/**
 * 2026-12-14 (the owner: "worable has some error when auto-fill is finished. when it is finished, I can't submit"): the
 * editors this fill's "+ Add" opened before the rules were read (`preclickAddButtons`) and that hold no entry of it,
 * closed as `closeUnusedEditor` closes them, when the fill ends before its entries: the form not ready to read, the
 * answers' request refused (the worker's error status), or the fill failed. The reference left them open there, and
 * Workable's Submit refuses while an editor is open ("You have unsaved changes"). Never after the person's Stop
 * (`withSkip` checks first, as for every press of the section); an editor the person had open, or one the fill put an
 * entry in, is never one (`editorsOpenedByFill`). Whatever fails here leaves the fill's own end as it was.
 */
async function closeEditorsLeftUnused() {
  for (const close of [closeUnusedEducationEditor, closeUnusedExperienceEditor]) {
    try {
      await closeUnusedEditor(close);
    } catch {}
  }
}
function sortCurrentWorkCheckboxFirst(rules) {
  return rules.map(rule => "children" in rule ? {
    ...rule,
    children: [...rule.children].sort((leftChild, rightChild) => Number(rightChild.type === FIELD_TYPE.CHECKBOX && isMatched(rightChild.label, "I currently work here")) - Number(leftChild.type === FIELD_TYPE.CHECKBOX && isMatched(leftChild.label, "I currently work here")))
  } : rule);
}
export class Workable extends BaseFiller {
  declare autofillEducation: any;
  declare autofillEmployment: any;
  declare disableUploadResume: any;
  declare lastRules: any;
  declare submitEducation: any;
  declare submitEmployment: any;
  declare workableFormReady: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: {
        handler: (rule, value) => fillReactInputField(rule.$input, value, rule.label, resolveWorkablePhoneCountryCode(this.answer)),
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.NUMBER]: {
        handler: (rule, value) => fillReactInputField(rule.$input, value, rule.label),
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.CHECKBOX]: {
        handler: (rule, values) => fillWorkableCheckboxField(rule, values),
        options: {
          expectArray: true
        }
      },
      [FIELD_TYPE.SELECT]: {
        handler: (rule, values) => rule.label === WORKABLE_PHONE_COUNTRY_CODE_LABEL ? fillWorkablePhoneCountryCode(rule, String(values[0] ?? "")) : fillCustomSelectField(rule.$input, values),
        options: {
          expectArray: true
        }
      }
    };
  }
  buildOperationConfig() {
    return super.buildOperationConfig();
  }
  async checkCoverLetter() {
    if (!document.querySelector('[data-ui="application-form"]')) {
      postCoverLetterStatus("");
      return;
    }
    postCoverLetterStatus(getWorkableCoverLetterStatus(document));
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    if (!this.workableFormReady) {
      // 2026-12-14 (closeEditorsLeftUnused): one section's editor may be open though the other's would not open.
      await closeEditorsLeftUnused();
      sendHttpStatusMessage(CUSTOM_ERROR_CODES.NO_ELEMENTS);
      return CUSTOM_ERROR_CODES.NO_ELEMENTS;
    }
    try {
      const rules = await this.extractAndPrepareFormRules();
      this.progressTracker.setFieldsRequiredStatus(rules);
      const fetchResult = await this.fetchFormAnswers(rules, fromAgent);
      if (typeof fetchResult === "string") {
        await closeEditorsLeftUnused();
        return fetchResult;
      }
      this.ensureAgreementCheckboxAnswers(rules);
      bindSubmitButton(getSubmitButtonText(), this.progressTracker.fieldStatus, this.timeTrace);
      await this.fillRegularFields(rules);
      await this.fillEducationAndEmployment(rules);
      await this.handleResumeUpload();
      this.taskQueue.add(async () => {
        await fillDateInDetailsSection();
      });
      this.taskQueue.add(() => {
        blurPage();
      });
      await this.taskQueue.run();
      await this.fillCoverLetterFields();
      let latestRules = rules;
      if (this.hasAgreementCheckboxRules(rules)) {
        latestRules = await this.extractFormRules();
        await this.recheckAgreementCheckboxes(latestRules);
      }
      await this.fillCoverLetterFields();
      await this.executeSiteSpecificSteps(latestRules);
      return this.finalizeFillForm();
    } catch (error) {
      if (!(error instanceof CancelledError)) await closeEditorsLeftUnused();
      throw error;
    }
  }
  async runPreFillForm() {
    this.workableFormReady = (await preFillForm()) !== false;
    if (this.workableFormReady) {
      this.taskQueue.add(async () => {
        this.workableFormReady = (await preclickAddButtons()) !== false;
      });
      await this.taskQueue.run();
    }
  }
  async extractFormRules() {
    return await getRules();
  }
  getSiteName() {
    return "workable";
  }
  formatAnswer(answer) {
    return formatAnswer(answer);
  }
  ensureAgreementCheckboxAnswers(rules) {
    if (!this.answer.regular || typeof this.answer.regular !== "object" || Array.isArray(this.answer.regular)) this.answer.regular = {};
    const regularAnswers = this.answer.regular;
    const hasAnswerForLabel = label => Object.keys(regularAnswers).some(answerKey => isMatched(label, answerKey));
    for (const rule of rules) if (rule.type === FIELD_TYPE.CHECKBOX && isWorkableAgreementCheckbox(rule) && !hasAnswerForLabel(rule.label)) regularAnswers[rule.label] = "True";
  }
  hasAgreementCheckboxRules(rules) {
    return rules.some(rule => rule.type === FIELD_TYPE.CHECKBOX && isWorkableAgreementCheckbox(rule));
  }
  async recheckAgreementCheckboxes(rules) {
    const agreementRules = rules.filter(rule => rule.type === FIELD_TYPE.CHECKBOX && isWorkableAgreementCheckbox(rule));
    if (agreementRules.length) {
      for (const agreementRule of (this.ensureAgreementCheckboxAnswers(rules), agreementRules)) this.taskQueue.add(async () => {
        await this.operationConfig[FIELD_TYPE.CHECKBOX]?.(agreementRule, this.answer.regular);
      });
      await this.taskQueue.run();
    }
  }
  async fillEducationAndEmployment(_formRules) {
    const educationReporter = createSequentialSectionResultReporter("education", this.progressTracker, "Education");
    const employmentReporter = createSequentialSectionResultReporter("employment", this.progressTracker, "Employment");
    let isEducationSkipped = false;
    let hasEducationMissed = false;
    if (this.answer.education.length === 0) await closeUnusedEditor(closeUnusedEducationEditor);
    try {
      for (let educationIndex = 0; educationIndex < this.answer.education.length; educationIndex++) {
        const educationRecord = this.answer.education[educationIndex];
        try {
          if ((await withSkip(() => addEducation())) === false) {
            hasEducationMissed = true;
            break;
          }
        } catch (error) {
          if (!(error instanceof SkippedError)) throw error;
          isEducationSkipped = true;
          break;
        }
        const eduRules = await getEduRules();
        if (!eduRules.length) {
          hasEducationMissed = true;
          break;
        }
        const educationTracker = createTrackedSectionOperationConfig(this.operationConfig, eduRules);
        const educationRecordReporter = educationReporter.forRecord(educationIndex, eduRules);
        let hasUnfilledEducationField = false;
        const educationOperations = getEducationOperations(eduRules, [educationRecord], educationTracker.operationConfig, undefined, {
          ...educationRecordReporter,
          onSectionResultChanged: sectionResult => {
            educationRecordReporter.onSectionResultChanged?.(sectionResult);
            hasUnfilledEducationField = sectionResult.rows.some(row => row.fields.some(field => field.status !== "filled" && (field.required === true || !!field.value)));
          },
          onSkipped: () => {
            isEducationSkipped = true;
          }
        }, {
          keepCurrentFieldOnExit: true
        });
        for (const operation of educationOperations) this.taskQueue.add(operation);
        await this.taskQueue.run();
        if (isEducationSkipped) break;
        if (hasUnfilledEducationField) hasEducationMissed = true;
        if (educationTracker.hasIncomplete()) hasEducationMissed = true;
        // 2026-12-11 (the owner's Workable report, closeUnusedEditor): an entry with a field the fill could not write
        // is still saved where Workable takes it (that field's row reads missed), and the next entries are added; the
        // reference left its editor open, and Submit refused. One Workable refuses stays open, for the person.
        if (educationTracker.hasFailed()) hasEducationMissed = true;
        let isEducationFocusSet = false;
        try {
          try {
            if ((await withSkip(() => saveEducation())) === false) {
              hasEducationMissed = true;
              educationReporter.markRecordMissed(educationIndex);
              break;
            }
          } catch (saveError) {
            if (!(saveError instanceof SkippedError)) throw saveError;
            isEducationSkipped = true;
            educationReporter.markRecordMissed(educationIndex);
            break;
          }
          const educationFocusRule = getLatestSavedEducationFocusRule(eduRules[0]);
          if (educationFocusRule) {
            educationReporter.setRecordFocus(educationIndex, educationFocusRule);
            isEducationFocusSet = true;
          } else console.debug("[Autofill][workable-section-focus] saved target unavailable", {
            type: "education",
            index: educationIndex
          });
        } finally {
          if (!isEducationFocusSet) educationReporter.clearRecordFocus(educationIndex);
        }
      }
    } finally {
      if (this.answer.education.length > 0) updateCurrentField(null);
    }
    if (isEducationSkipped || hasEducationMissed) this.progressTracker.updateMissedProgress("Education");else if (this.answer.education.length > 0) this.progressTracker.updateFilledProgress("Education");
    let isEmploymentSkipped = false;
    let hasEmploymentMissed = false;
    if (this.answer.workExperience.length === 0) await closeUnusedEditor(closeUnusedExperienceEditor);
    try {
      for (let experienceIndex = 0; experienceIndex < this.answer.workExperience.length; experienceIndex++) {
        const experienceRecord = this.answer.workExperience[experienceIndex];
        try {
          if ((await withSkip(() => addExperience())) === false) {
            hasEmploymentMissed = true;
            break;
          }
        } catch (error) {
          if (!(error instanceof SkippedError)) throw error;
          isEmploymentSkipped = true;
          break;
        }
        const expRules = sortCurrentWorkCheckboxFirst(await getExpRules());
        if (!expRules.length) {
          hasEmploymentMissed = true;
          break;
        }
        const experienceTracker = createTrackedSectionOperationConfig(this.operationConfig, expRules);
        const experienceRecordReporter = employmentReporter.forRecord(experienceIndex, expRules);
        let hasUnfilledExperienceField = false;
        const employmentOperations = getEmploymentOperations(expRules, [experienceRecord], experienceTracker.operationConfig, undefined, {
          ...experienceRecordReporter,
          onSectionResultChanged: sectionResult => {
            experienceRecordReporter.onSectionResultChanged?.(sectionResult);
            hasUnfilledExperienceField = sectionResult.rows.some(row => row.fields.some(field => field.status !== "filled" && (field.required === true || !!field.value)));
          },
          onSkipped: () => {
            isEmploymentSkipped = true;
          }
        }, {
          keepCurrentFieldOnExit: true
        });
        for (const operation of employmentOperations) this.taskQueue.add(operation);
        await this.taskQueue.run();
        if (isEmploymentSkipped) break;
        if (hasUnfilledExperienceField) hasEmploymentMissed = true;
        if (experienceTracker.hasIncomplete()) hasEmploymentMissed = true;
        // 2026-12-11: as for an education entry, saved where Workable takes it, and the next entries added.
        if (experienceTracker.hasFailed()) hasEmploymentMissed = true;
        let isExperienceFocusSet = false;
        try {
          try {
            if ((await withSkip(() => saveExperience())) === false) {
              hasEmploymentMissed = true;
              employmentReporter.markRecordMissed(experienceIndex);
              break;
            }
          } catch (saveError) {
            if (!(saveError instanceof SkippedError)) throw saveError;
            isEmploymentSkipped = true;
            employmentReporter.markRecordMissed(experienceIndex);
            break;
          }
          const experienceFocusRule = getLatestSavedExperienceFocusRule(expRules[0]);
          if (experienceFocusRule) {
            employmentReporter.setRecordFocus(experienceIndex, experienceFocusRule);
            isExperienceFocusSet = true;
          } else console.debug("[Autofill][workable-section-focus] saved target unavailable", {
            type: "employment",
            index: experienceIndex
          });
        } finally {
          if (!isExperienceFocusSet) employmentReporter.clearRecordFocus(experienceIndex);
        }
      }
    } finally {
      if (this.answer.workExperience.length > 0) updateCurrentField(null);
    }
    if (isEmploymentSkipped || hasEmploymentMissed) this.progressTracker.updateMissedProgress("Employment");else if (this.answer.workExperience.length > 0) this.progressTracker.updateFilledProgress("Employment");
  }
  async handleResumeUpload() {
    const resumeUploadState = getWorkableResumeUploadState();
    if (resumeUploadState) {
      this.progressTracker.updateFieldRequiredStatus({
        label: "Resume/CV",
        required: resumeUploadState.required,
        type: "file"
      });
      this.progressTracker.updateMissedProgress("Resume/CV");
      if (!this.disableUploadResume) this.taskQueue.add(async () => {
        await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
      });
      await this.taskQueue.run();
    }
  }
  getSubmitButtonSelector() {
    return getWorkableSubmitButtonSelector();
  }
  async getAutofillSnapshot(rules) {
    this.lastRules = rules;
    const autofillSnapshot = this.splitSnapshot(await getFormSnapshot(rules));
    this.autofillEducation = autofillSnapshot.education;
    this.autofillEmployment = autofillSnapshot.employment;
    return autofillSnapshot.normal;
  }
  async getSubmitSnapshot() {
    const submitSnapshot = this.splitSnapshot(await getFormSnapshot(this.lastRules));
    this.submitEducation = submitSnapshot.education;
    this.submitEmployment = submitSnapshot.employment;
    return submitSnapshot.normal;
  }
  getAdditionalAutofillSnapshotData() {
    return {
      education: this.autofillEducation,
      employment: this.autofillEmployment
    };
  }
  getAdditionalSubmitSnapshotData() {
    return {
      education: this.submitEducation,
      employment: this.submitEmployment
    };
  }
  splitSnapshot(snapshot) {
    const {
      education,
      employment,
      ...normalSnapshot
    } = snapshot;
    return {
      normal: normalSnapshot,
      education: Array.isArray(education) ? education : undefined,
      employment: Array.isArray(employment) ? employment : undefined
    };
  }
  submitApplication() {
    const applyButton = getFirstOrderedNode('.//*[@data-ui="apply-button"]') as HTMLButtonElement;
    submitObserver(applyButton);
    if (applyButton) applyButton?.click();
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.lastRules = [];
    this.workableFormReady = true;
  }
}

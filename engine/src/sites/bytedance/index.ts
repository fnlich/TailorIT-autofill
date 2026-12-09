import { getEducationOperations, sectionProgressCallbacks, getEmploymentOperations } from "../../fill/methods/answer";
import { BaseFiller } from "../base-filler";
import { createDateFillHandler, formatAnswer } from "./answer";
import { setSectionResultFocusRules } from "../../core/dom";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNode } from "../../core/xpath";
import { splitByteDanceExperience } from "./experience-routing";
import { fillInputTextField, fillSelectField, fillCheckboxField, fillRadioGroupFiled, preFillForm, removeResume, uploadResume, addEducationSection, addEmploymentSection, ensurePrivacyPolicyChecked } from "./operations";
import { extractRules, getEducationRules, getExperienceRules, getFormSnapshot } from "./rules";
import { SUBMIT_BUTTON_X_PATH } from "../../constants/sites/shared";
export class ByteDance extends BaseFiller {
  declare _lastEducation: any;
  declare _lastEmployment: any;
  declare _lastRules: any;
  declare disableUploadResume: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: (rule, values) => {
        const value = values?.[0];
        if (!value) return;
        const country = this.answer?.country;
        if (rule.label?.trim().toLowerCase() === "mobile") {
          const mobileAreaCode = this.answer?.regular?.__mobileAreaCode || "";
          return fillInputTextField(rule.$input, String(value ?? ""), mobileAreaCode, country);
        }
        return fillInputTextField(rule.$input, String(value ?? ""), undefined, country);
      },
      [FIELD_TYPE.DATE]: {
        handler: (_rule, _values) => {},
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.SELECT]: (rule, values) => fillSelectField(rule, values),
      [FIELD_TYPE.CHECKBOX]: (rule, values) => fillCheckboxField(rule, values),
      [FIELD_TYPE.RADIOGROUP]: (rule, values) => fillRadioGroupFiled(rule, values)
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
  dedupeSectionRulesForBackend(rules) {
    const seenSectionTypes = new Set();
    const dedupedRules = [];
    for (const rule of rules) {
      if (rule.type === FIELD_TYPE.EDUCATION || rule.type === FIELD_TYPE.EMPLOYMENT) {
        const sectionType = String(rule.type);
        if (seenSectionTypes.has(sectionType)) continue;
        seenSectionTypes.add(sectionType);
      }
      dedupedRules.push(rule);
    }
    return dedupedRules;
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    const rules = await this.extractAndPrepareFormRules();
    const fieldsRequiredStatus = [];
    const seenSectionTypes = new Set();
    for (const rule of rules) {
      const ruleType = rule.type;
      if (ruleType === FIELD_TYPE.EDUCATION || ruleType === FIELD_TYPE.EMPLOYMENT) {
        const sectionType = String(ruleType);
        if (seenSectionTypes.has(sectionType)) continue;
        seenSectionTypes.add(sectionType);
      }
      fieldsRequiredStatus.push({
        label: rule.label,
        required: rule.required ?? null,
        options: rule.options,
        type: rule.type
      });
    }
    this.progressTracker.setFieldsRequiredStatus(fieldsRequiredStatus);
    await this.handleResumeUpload();
    const backendRules = this.dedupeSectionRulesForBackend(rules);
    const answersResult = await this.fetchFormAnswers(backendRules, fromAgent);
    return typeof answersResult === "string" ? answersResult : (this.answer = formatAnswer(this.answer), await this.fillRegularFields(rules), await this.executeSiteSpecificSteps(rules), this.finalizeFillForm());
  }
  async runPreFillForm() {
    this.taskQueue.add(preFillForm);
    await this.taskQueue.run();
  }
  async extractFormRules() {
    return await extractRules();
  }
  getSiteName() {
    return "bytedance";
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
  async fillEducationAndEmployment(rules) {
    if (Array.isArray(this.answer?.education) && this.answer.education.length > 0) {
      await addEducationSection(this.answer.education.length);
      const educationRules = getEducationRules();
      setSectionResultFocusRules(FIELD_TYPE.EDUCATION, educationRules);
      const educationOperations = getEducationOperations(educationRules, this.answer.education, this.operationConfig, undefined, sectionProgressCallbacks("Education", this.progressTracker));
      for (const operation of educationOperations) this.taskQueue.add(operation);
      await this.taskQueue.run();
    }
    if (Array.isArray(this.answer?.workExperience) && this.answer.workExperience.length > 0) {
      const experienceByKind = splitByteDanceExperience(this.answer.workExperience);
      const employmentRules = [];
      const employmentAnswers = [];
      const sectionLabels = [];
      const partialSectionLabels = new Set();
      for (const kind of ["work", "internship"]) {
        const experiences = experienceByKind[kind];
        if (!experiences.length) continue;
        await addEmploymentSection(experiences.length, kind);
        const experienceRules = getExperienceRules(kind);
        const sectionLabel = experienceRules[0]?.label || (kind === "internship" ? "Internship Experience" : "Work Experience");
        if (!experienceRules.length) {
          this.progressTracker.updateMissedProgress(sectionLabel);
          continue;
        }
        sectionLabels.push(sectionLabel);
        if (experienceRules.length < experiences.length) partialSectionLabels.add(sectionLabel);
        employmentRules.push(...experienceRules.slice(0, experiences.length));
        employmentAnswers.push(...experiences.slice(0, experienceRules.length));
      }
      setSectionResultFocusRules(FIELD_TYPE.EMPLOYMENT, employmentRules);
      const employmentOperations = getEmploymentOperations(employmentRules, employmentAnswers, this.operationConfig, undefined, {
        onCompleted: () => sectionLabels.forEach(label => {
          if (partialSectionLabels.has(label)) this.progressTracker.updateMissedProgress(label);else this.progressTracker.updateFilledProgress(label);
        }),
        onSkipped: () => sectionLabels.forEach(label => this.progressTracker.updateMissedProgress(label)),
        onSectionResultChanged: this.progressTracker.updateSectionResult
      });
      for (const operation of employmentOperations) this.taskQueue.add(operation);
      await this.taskQueue.run();
    }
  }
  async executeSiteSpecificSteps(rules) {
    await this.fillEducationAndEmployment(rules);
    await ensurePrivacyPolicyChecked();
    await this.fillCoverLetterFields();
    await super.executeSiteSpecificSteps(rules);
  }
  getSubmitButtonSelector() {
    return './/button[@type="submit" or contains(@class, "submit") or contains(normalize-space(.), "Submit")]';
  }
  async getAutofillSnapshot(rules) {
    this._lastRules = rules;
    const snapshot = await getFormSnapshot(rules);
    const {
      education,
      employment,
      ...regularSnapshot
    } = snapshot;
    this._lastEducation = Array.isArray(education) ? education : [];
    this._lastEmployment = Array.isArray(employment) ? employment : [];
    return regularSnapshot;
  }
  async getSubmitSnapshot() {
    const snapshot = await getFormSnapshot(this._lastRules);
    const {
      education,
      employment,
      ...regularSnapshot
    } = snapshot;
    this._lastEducation = Array.isArray(education) ? education : [];
    this._lastEmployment = Array.isArray(employment) ? employment : [];
    return regularSnapshot;
  }
  getAdditionalAutofillSnapshotData(_rules) {
    return {
      education: this._lastEducation,
      employment: this._lastEmployment
    };
  }
  getAdditionalSubmitSnapshotData() {
    return {
      education: this._lastEducation,
      employment: this._lastEmployment
    };
  }
  submitApplication() {
    const submitButton = getFirstOrderedNode(SUBMIT_BUTTON_X_PATH) as HTMLButtonElement;
    if (submitButton) submitButton.click();
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this._lastRules = [];
    this._lastEducation = [];
    this._lastEmployment = [];
  }
}

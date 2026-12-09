import { getEducationOperations, sectionProgressCallbacks, getEmploymentOperations } from "../../fill/methods/answer";
import { BaseFiller } from "../base-filler";
import { createDateFillHandler, formatAnswer } from "./answer";
import { setSectionResultFocusRules } from "../../core/dom";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNode } from "../../core/xpath";
import { fillInputTextField, fillSelectField, fillCheckboxField, fillRadioGroupFiled, preFillForm, removeResume, uploadResume, addEducationSection, addEmploymentSection, fillOthersConditionalFields } from "./operations";
import { extractRules, getEducationRules, getExperienceRules, getFormSnapshot } from "./rules";
import { SUBMIT_BUTTON_X_PATH } from "../../constants/sites/shared";
function normalizeKey(value) {
  return String(value || "").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
}
function hasAnswerForKey(regularAnswers, normalizedKey) {
  return !!regularAnswers && Object.entries(regularAnswers).some(([key, value]) => normalizeKey(key) === normalizedKey && (Array.isArray(value) ? value.some(item => item != null && String(item).trim()) : value != null && String(value).trim()));
}
function isRuleForKey(rule, normalizedKey) {
  return normalizeKey(rule.label) === normalizedKey;
}
function isInputFilledForKey(rules, normalizedKey) {
  const matchedRule = rules.find(rule => isRuleForKey(rule, normalizedKey));
  if (!matchedRule?.$input) return false;
  const inputValue = matchedRule.$input.value;
  return typeof inputValue === "string" && inputValue.trim().length > 0;
}
function isSelectFilledForKey(rules, normalizedKey) {
  const matchedRule = rules.find(rule => isRuleForKey(rule, normalizedKey));
  const selectContainer = matchedRule?.$input?.closest?.(".ud__select");
  if (selectContainer) return !!selectContainer.querySelector(".ud__select__selector__selectItem")?.textContent?.trim();
  const phoneContainer = matchedRule?.$input?.closest?.(".atsx-phone");
  return !!(phoneContainer?.querySelector('[data-cy="selectedValue"] [data-cy-value]')?.getAttribute("data-cy-value") || phoneContainer?.querySelector('[data-cy="selectedValue"]')?.textContent?.trim());
}
export class Tiktok extends BaseFiller {
  declare _lastEducation: any;
  declare _lastEmployment: any;
  declare _lastRules: any;
  declare disableUploadResume: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: (rule, values) => {
        const textValue = values?.[0];
        if (textValue) return fillInputTextField(rule.$input, String(textValue ?? ""));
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
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    const rules = await this.extractAndPrepareFormRules();
    const normalRuleCount = rules.filter(rule => rule.type !== FIELD_TYPE.EDUCATION && rule.type !== FIELD_TYPE.EMPLOYMENT).length;
    console.debug(`[tiktok][rules] fill request total=${rules.length}, normal=${normalRuleCount}, name=${rules.some(rule => isRuleForKey(rule, "name"))}, email=${rules.some(rule => isRuleForKey(rule, "email"))}, phoneCountryCode=${rules.some(rule => isRuleForKey(rule, "phonecountrycode"))}, mobile=${rules.some(rule => isRuleForKey(rule, "mobile"))}, education=${rules.filter(rule => rule.type === FIELD_TYPE.EDUCATION).length}, employment=${rules.filter(rule => rule.type === FIELD_TYPE.EMPLOYMENT).length}`);
    const requiredStatusFields = [];
    const seenSectionTypes = new Set();
    for (const rule of rules) {
      const ruleType = rule.type;
      if (ruleType === FIELD_TYPE.EDUCATION || ruleType === FIELD_TYPE.EMPLOYMENT) {
        const sectionType = String(ruleType);
        if (seenSectionTypes.has(sectionType)) continue;
        seenSectionTypes.add(sectionType);
      }
      requiredStatusFields.push({
        label: rule.label,
        required: rule.required ?? null,
        options: rule.options,
        type: rule.type
      });
    }
    this.progressTracker.setFieldsRequiredStatus(requiredStatusFields);
    await this.handleResumeUpload();
    const answerResult = await this.fetchFormAnswers(rules, fromAgent);
    if (typeof answerResult === "string") return answerResult;
    this.answer = formatAnswer(this.answer);
    const regularAnswers = this.answer?.regular;
    console.debug(`[tiktok][answers] regularKeys=${Object.keys(regularAnswers || {}).length}, name=${hasAnswerForKey(regularAnswers, "name")}, email=${hasAnswerForKey(regularAnswers, "email")}, phoneCountryCode=${hasAnswerForKey(regularAnswers, "phonecountrycode")}, mobile=${hasAnswerForKey(regularAnswers, "mobile")}, education=${this.answer?.education?.length || 0}, employment=${this.answer?.workExperience?.length || 0}`);
    await this.fillRegularFields(rules);
    console.debug(`[tiktok][regular-fill] name=${isInputFilledForKey(rules, "name")}, email=${isInputFilledForKey(rules, "email")}, phoneCountryCode=${isSelectFilledForKey(rules, "phonecountrycode")}, mobile=${isInputFilledForKey(rules, "mobile")}`);
    await this.executeSiteSpecificSteps(rules);
    return this.finalizeFillForm();
  }
  async runPreFillForm() {
    this.taskQueue.add(preFillForm);
    await this.taskQueue.run();
  }
  async extractFormRules() {
    return await extractRules();
  }
  getSiteName() {
    return "tiktok";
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
      for (const educationOperation of educationOperations) this.taskQueue.add(educationOperation);
      await this.taskQueue.run();
    }
    if (Array.isArray(this.answer?.workExperience) && this.answer.workExperience.length > 0) {
      await addEmploymentSection(this.answer.workExperience.length);
      const experienceRules = getExperienceRules();
      setSectionResultFocusRules(FIELD_TYPE.EMPLOYMENT, experienceRules);
      const sectionLabel = experienceRules?.[0]?.label || "Work Experience";
      const employmentOperations = getEmploymentOperations(experienceRules, this.answer.workExperience, this.operationConfig, undefined, sectionProgressCallbacks(sectionLabel, this.progressTracker));
      for (const employmentOperation of employmentOperations) this.taskQueue.add(employmentOperation);
      await this.taskQueue.run();
    }
  }
  async executeSiteSpecificSteps(rules) {
    await this.fillEducationAndEmployment(rules);
    await fillOthersConditionalFields(this.answer?.regular ?? {});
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
  getAdditionalAutofillSnapshotData(_formRules) {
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

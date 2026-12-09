import { sendToBackground } from "../../platform/messaging";
import { getRegularOperations, getEducationOperations, getEmploymentOperations, sectionProgressCallbacks } from "../../fill/methods/answer";
import { BaseFiller } from "../base-filler";
import { setSectionResultFocusRules } from "../../core/dom";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNodeSafe } from "../../core/xpath";
import { formatAnswer } from "./answer";
import { getJacobsEducationClientSearchFieldType, resolveJacobsEducationClientSearch, getJacobsEducationClientSearchOriginalAnswer } from "./education-client-search";
import { captureJacobsEducationSelect2Candidates, fillResolvedJacobsEducationSelect2Candidate, fillInputTextField, fillSelectField, fillCheckboxField, fillRadioGroupFiled, fillMultiSelectField, preFillForm, waitForJacobsSelectFieldEnabled, fillJacobsSchoolOtherFallback, closeJacobsEducationSelect2Search, removeResume, uploadResume, adaptEducationSectionCount, adaptEmploymentSectionCount, resolveJacobsSubmitButtonFromTarget } from "./operations";
import { getAutofillRules, getLocalOnlyAutofillRules, extractRules, getEducationRules, validateEducationSection, getExperienceRules, validateExperienceSection, jacobsXpaths, getFormSnapshot } from "./rules";
function getNormalizedRuleLabel(rule) {
  return String(rule.label || "").replace(/\s*\*\s*$/, "").replace(/\s+/g, " ").trim().toLowerCase();
}
function isCountryRule(rule) {
  const label = getNormalizedRuleLabel(rule);
  return label === "country" || label.startsWith("country/");
}
function isStateRule(rule) {
  const label = getNormalizedRuleLabel(rule);
  return label === "state" || label.startsWith("state/") || label.startsWith("state /") || label.startsWith("state ");
}
function moveCountryRulesBeforeState(rules) {
  const countryRules = rules.filter(isCountryRule);
  if (!countryRules.length) return rules;
  const otherRules = rules.filter(rule => !isCountryRule(rule));
  const stateIndex = otherRules.findIndex(isStateRule);
  return stateIndex < 0 ? rules : [...otherRules.slice(0, stateIndex), ...countryRules, ...otherRules.slice(stateIndex)];
}
const JACOBS_EDUCATION_CLIENT_SEARCH_ADAPTER = {
  requestStep: async body => await sendToBackground({
    name: "resolveAutofillClientSearchStep",
    body
  }),
  captureCandidates: captureJacobsEducationSelect2Candidates,
  commitCandidate: fillResolvedJacobsEducationSelect2Candidate
};
export class Jacobs extends BaseFiller {
  declare disableUploadResume: any;
  declare jacobsEducationClientSearchFailed: any;
  declare lastFullAutofillSnapshot: any;
  declare lastFullSubmitSnapshot: any;
  formatAnswer(answer) {
    return formatAnswer(answer);
  }
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: (rule, answers) => {
        const textValue = answers?.[0];
        if (textValue != null) return fillInputTextField(rule.$input, String(textValue ?? ""));
      },
      [FIELD_TYPE.SELECT]: (rule, answers) => fillSelectField(rule, answers),
      [FIELD_TYPE.CHECKBOX]: (rule, answers) => fillCheckboxField(rule, answers),
      [FIELD_TYPE.RADIOGROUP]: (rule, answers) => fillRadioGroupFiled(rule, answers),
      [FIELD_TYPE.MULTI_SELECT]: (rule, answers) => fillMultiSelectField(rule, answers)
    };
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    const rules = await this.extractAndPrepareFormRules();
    const autofillRules = getAutofillRules(rules);
    const localOnlyRules = getLocalOnlyAutofillRules(rules);
    this.progressTracker.setFieldsRequiredStatus([...autofillRules, ...localOnlyRules]);
    await this.handleResumeUpload();
    const fetchAnswersResult = await this.fetchFormAnswers(autofillRules, fromAgent);
    if (typeof fetchAnswersResult === "string") return fetchAnswersResult;
    await this.fillRegularFields(autofillRules);
    await this.fillEducationAndEmployment(autofillRules);
    const comboRefillResult = await this.runComboQuestionAutofillIfNeeded(autofillRules, fromAgent);
    if (typeof comboRefillResult === "string") return comboRefillResult;
    const finalRules = comboRefillResult;
    console.info("[Jacobs][Combo] rescan-complete", {
      initialRuleCount: autofillRules.length,
      totalRuleCount: finalRules.length
    });
    await this.fillCoverLetterFields();
    await this.executeSiteSpecificSteps(localOnlyRules);
    await this.fillCoverLetterFields();
    await this.bindSubmitButtonTracking(finalRules);
    return this.finalizeFillForm();
  }
  async runPreFillForm() {
    this.taskQueue.add(preFillForm);
    await this.taskQueue.run();
  }
  async extractFormRules() {
    return await extractRules();
  }
  async extractComboQuestionRules() {
    const fillableRules = getAutofillRules(await this.extractFormRules());
    console.info("[Jacobs][Combo] extracted-fillable-rules", {
      ruleCount: fillableRules.length
    });
    return fillableRules;
  }
  getSiteName() {
    return "jacobs";
  }
  async fillRegularFields(rules) {
    const orderedRules = moveCountryRulesBeforeState(rules);
    const operations = getRegularOperations(orderedRules, this.answer.regular, this.operationConfig);
    for (const operation of operations) this.taskQueue.add(operation);
    await this.taskQueue.run();
  }
  async fillJacobsEducationSelectField(rule, answers) {
    const selectElement = rule.$input;
    const fieldType = getJacobsEducationClientSearchFieldType(selectElement);
    if (!fieldType) return (await this.operationConfig[FIELD_TYPE.SELECT]?.(rule, answers, false)) ?? false;
    if (!(await waitForJacobsSelectFieldEnabled(selectElement))) {
      this.jacobsEducationClientSearchFailed = true;
      console.info("[Jacobs][Education] client-search", {
        fieldType,
        success: false,
        roundCount: 0,
        candidateCounts: [],
        failureReason: "disabled"
      });
      return false;
    }
    const searchResult = await resolveJacobsEducationClientSearch(selectElement, answers, fieldType, JACOBS_EDUCATION_CLIENT_SEARCH_ADAPTER);
    if (searchResult.success) {
      console.info("[Jacobs][Education] client-search", {
        fieldType,
        success: true,
        roundCount: searchResult.rounds.length,
        candidateCounts: searchResult.rounds.map(round => round.options.length)
      });
      return true;
    }
    const originalAnswer = getJacobsEducationClientSearchOriginalAnswer(answers, fieldType);
    const isOtherFallbackFilled = fieldType === "school" && searchResult.failureReason === "return-empty" && !!originalAnswer && (await fillJacobsSchoolOtherFallback(selectElement, originalAnswer));
    if (!isOtherFallbackFilled) this.jacobsEducationClientSearchFailed = true;
    await closeJacobsEducationSelect2Search();
    console.info("[Jacobs][Education] client-search", {
      fieldType,
      success: isOtherFallbackFilled,
      roundCount: searchResult.rounds.length,
      candidateCounts: searchResult.rounds.map(round => round.options.length),
      failureReason: isOtherFallbackFilled ? "return-empty-school-other" : searchResult.failureReason
    });
    return isOtherFallbackFilled;
  }
  getJacobsEducationOperationConfig() {
    return {
      ...this.operationConfig,
      [FIELD_TYPE.SELECT]: (rule, answers) => this.fillJacobsEducationSelectField(rule, answers)
    };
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
    const hasEducationRules = rules.some(rule => rule.type === FIELD_TYPE.EDUCATION);
    if (hasEducationRules && Array.isArray(this.answer?.education) && this.answer.education.length) {
      const educationCount = this.answer.education.length;
      await adaptEducationSectionCount(educationCount);
      const educationRules = await getEducationRules();
      const educationValidation = validateEducationSection(educationCount);
      if (educationValidation.countMatched && educationRules.length === educationCount) {
        this.jacobsEducationClientSearchFailed = false;
        setSectionResultFocusRules(FIELD_TYPE.EDUCATION, educationRules);
        const educationOperations = getEducationOperations(educationRules, this.answer.education, this.getJacobsEducationOperationConfig(), undefined, {
          onCompleted: () => {
            if (this.jacobsEducationClientSearchFailed) {
              this.progressTracker.updateMissedProgress("Education");
              return;
            }
            this.progressTracker.updateFilledProgress("Education");
          },
          onSkipped: () => this.progressTracker.updateMissedProgress("Education"),
          onSectionResultChanged: this.progressTracker.updateSectionResult
        });
        for (const operation of educationOperations) this.taskQueue.add(operation);
        await this.taskQueue.run();
      } else this.progressTracker.updateMissedProgress("Education");
    }
    const hasEmploymentRules = rules.some(rule => rule.type === FIELD_TYPE.EMPLOYMENT);
    if (hasEmploymentRules && Array.isArray(this.answer?.workExperience) && this.answer.workExperience.length) {
      const employmentCount = this.answer.workExperience.length;
      await adaptEmploymentSectionCount(employmentCount);
      const experienceRules = await getExperienceRules();
      const experienceValidation = validateExperienceSection(employmentCount);
      if (!experienceValidation.countMatched || experienceRules.length !== employmentCount) {
        this.progressTracker.updateMissedProgress("Employment");
        return;
      }
      setSectionResultFocusRules(FIELD_TYPE.EMPLOYMENT, experienceRules);
      const employmentOperations = getEmploymentOperations(experienceRules, this.answer.workExperience, this.operationConfig, undefined, sectionProgressCallbacks("Employment", this.progressTracker));
      for (const operation of employmentOperations) this.taskQueue.add(operation);
      await this.taskQueue.run();
    }
  }
  async executeSiteSpecificSteps(localOnlyRules) {
    for (const rule of localOnlyRules) if (rule.type === FIELD_TYPE.CHECKBOX) this.taskQueue.add(async () => {
      await fillCheckboxField(rule, true);
      this.progressTracker.updateFilledProgress(rule.label);
    });
    await this.taskQueue.run();
  }
  getSubmitButtonSelector() {
    return jacobsXpaths.submitButton;
  }
  getSubmitTrackingDelegationRoot() {
    return document;
  }
  resolveDelegatedSubmitButton(target) {
    return resolveJacobsSubmitButtonFromTarget(target);
  }
  async getAutofillSnapshot(_fillableRules) {
    const fullSnapshot = (await getFormSnapshot()) || {};
    this.lastFullAutofillSnapshot = fullSnapshot;
    const {
      education: _education,
      employment: _employment,
      ...regularSnapshot
    } = fullSnapshot;
    return regularSnapshot;
  }
  async getSubmitSnapshot() {
    const fullSnapshot = (await getFormSnapshot()) || {};
    this.lastFullSubmitSnapshot = fullSnapshot;
    const {
      education: _education,
      employment: _employment,
      ...regularSnapshot
    } = fullSnapshot;
    return regularSnapshot;
  }
  getEducationEmploymentSnapshotData(snapshot) {
    return {
      education: Array.isArray(snapshot?.education) ? snapshot?.education : [],
      employment: Array.isArray(snapshot?.employment) ? snapshot?.employment : []
    };
  }
  getAdditionalAutofillSnapshotData() {
    return this.getEducationEmploymentSnapshotData(this.lastFullAutofillSnapshot);
  }
  getAdditionalSubmitSnapshotData() {
    return this.getEducationEmploymentSnapshotData(this.lastFullSubmitSnapshot);
  }
  submitApplication() {
    const submitButton = getFirstOrderedNodeSafe(jacobsXpaths.submitButton) as HTMLButtonElement;
    if (submitButton) submitButton.click();
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.hasComboQuestions = true;
    this.lastFullAutofillSnapshot = null;
    this.lastFullSubmitSnapshot = null;
    this.jacobsEducationClientSearchFailed = false;
  }
}

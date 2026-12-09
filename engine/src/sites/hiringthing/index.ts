import { getRegularOperations, getEducationOperations, getEmploymentOperations } from "../../fill/methods/answer";
import { postCoverLetterStatus } from "../../fill/methods/dom";
import { resolveAutofillCountry } from "../../fill/shared/autofill-country";
import { BaseFiller } from "../base-filler";
import { setSectionResultFocusRules } from "../../core/dom";
import { FIELD_TYPE } from "../../constants/core-enums";
import { useAutofillInfoStore } from "../../store/autofill-info";
import { formatHiringThingAnswer } from "./answer";
import { isHiringThingStateProvinceRule, fillReactSelectField, fillPhoneField, fillDateTextField, fillInputTextField, fillRadioGroupField, fillHiringThingPhoneCountryCodeField, fillNativeSelectField, fillCheckboxField, preFillForm, isHiringThingCountryRule, getHiringThingCountrySelectionValue, waitForHiringThingStateOptions, getHiringThingCoverLetterStatus, uploadResume, ensureHiringThingStructuredRows, uploadCoverLetter } from "./operations";
import { extractRules, getHiringThingCoverLetterName, getFormSnapshot, formatHiringThingDate } from "./rules";
function isDateTextInput(input) {
  const fieldName = input?.name || input?.id || "";
  return /\.(?:st_date|end_date)$/.test(fieldName);
}
export class HiringThing extends BaseFiller {
  declare autofillCountry: any;
  declare autofillPhoneCountryCode: any;
  declare disableUploadResume: any;
  declare skippedDependentStateRules: any;
  async extractComboQuestionRules() {
    const allRules = await this.extractFormRules();
    const readyRules = this.skippedDependentStateRules.length > 0 ? allRules.filter(rule => !isHiringThingStateProvinceRule(rule)) : allRules;
    console.info("[HiringThing][Conditional] rescanned-fields", {
      ruleCount: readyRules.length,
      skippedUnreadyStateCount: allRules.length - readyRules.length
    });
    return readyRules;
  }
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: (rule, answer) => {
        const value = Array.isArray(answer) ? answer[0] : answer;
        return rule.$input?.getAttribute("role") === "combobox" ? fillReactSelectField(rule, [String(value ?? "")]) : rule.$input?.id === "user.phone" ? fillPhoneField(rule.$input, String(value ?? "")) : isDateTextInput(rule.$input) ? fillDateTextField(rule.$input, String(value ?? "")) : fillInputTextField(rule.$input, String(value ?? ""));
      },
      [FIELD_TYPE.RADIOGROUP]: (rule, answer) => fillRadioGroupField(rule, answer),
      [FIELD_TYPE.SEARCH]: (rule, answer) => fillReactSelectField(rule, answer),
      [FIELD_TYPE.SELECT]: (rule, answer) => rule.label === "Country Phone Code" ? fillHiringThingPhoneCountryCodeField(rule, answer) : fillNativeSelectField(rule, answer),
      [FIELD_TYPE.CHECKBOX]: (rule, answer) => fillCheckboxField(rule, answer)
    };
  }
  async runPreFillForm() {
    this.autofillCountry = "";
    this.autofillPhoneCountryCode = "";
    const autofillInfo = await useAutofillInfoStore.getState().fetchAutofillInfo();
    this.autofillCountry = resolveAutofillCountry(autofillInfo?.location?.country);
    this.autofillPhoneCountryCode = autofillInfo?.phoneCountryCode;
    this.taskQueue.add(preFillForm);
    await this.taskQueue.run();
  }
  async preFillCountryAndRefreshStateRules(rules) {
    this.skippedDependentStateRules = [];
    const country = String(this.autofillCountry || "").trim();
    const countryRules = rules.filter(isHiringThingCountryRule);
    if (!country || countryRules.length === 0) return rules;
    const stateRules = rules.filter(isHiringThingStateProvinceRule);
    const previousCountryValue = getHiringThingCountrySelectionValue();
    for (const countryRule of countryRules) this.taskQueue.add(() => fillReactSelectField(countryRule, [country]));
    await this.taskQueue.run();
    const hasCountryChanged = previousCountryValue !== getHiringThingCountrySelectionValue();
    if (!hasCountryChanged || stateRules.length === 0) return rules;
    const hasStateOptions = await waitForHiringThingStateOptions(stateRules.flatMap(stateRule => stateRule.options || []));
    if (!hasStateOptions) {
      this.skippedDependentStateRules = stateRules;
      return rules.filter(rule => !isHiringThingStateProvinceRule(rule));
    }
    const refreshedRules = extractRules();
    const refreshedStateRules = refreshedRules.filter(isHiringThingStateProvinceRule);
    console.info("[HiringThing][State] dependent-region-rules-refreshed", {
      optionCount: refreshedStateRules.flatMap(stateRule => stateRule.options || []).length
    });
    return refreshedRules;
  }
  async preFillPhoneCountryCode(rules) {
    const phoneCountryCode = String(this.autofillPhoneCountryCode ?? "").trim();
    const phoneCountryCodeRules = rules.filter(rule => rule.type === FIELD_TYPE.SELECT && rule.label === "Country Phone Code");
    if (!phoneCountryCode || phoneCountryCodeRules.length === 0) return;
    let committedCount = 0;
    for (const phoneCountryCodeRule of phoneCountryCodeRules) this.taskQueue.add(async () => {
      if (await fillHiringThingPhoneCountryCodeField(phoneCountryCodeRule, phoneCountryCode)) committedCount += 1;
    });
    await this.taskQueue.run();
    console.info("[HiringThing][PhoneCountry] prefill", {
      ruleCount: phoneCountryCodeRules.length,
      committedCount
    });
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    let rules = await this.extractAndPrepareFormRules();
    for (const skippedRule of (await this.preFillPhoneCountryCode(rules), rules = await this.preFillCountryAndRefreshStateRules(rules), rules = this.prepareCoverLetterRules(rules), this.progressTracker.setFieldsRequiredStatus([...rules, ...this.skippedDependentStateRules]), this.skippedDependentStateRules)) this.progressTracker.updateMissedProgress(skippedRule.label);
    const answerResult = await this.fetchFormAnswers(rules, fromAgent);
    if (typeof answerResult === "string") return answerResult;
    await this.handleResumeUpload();
    await this.fillRegularFields(rules);
    await this.fillEducationAndEmployment(rules);
    await this.fillCoverLetterFields();
    const comboResult = await this.runComboQuestionAutofillIfNeeded(rules, fromAgent);
    return typeof comboResult === "string" ? comboResult : (rules = comboResult, await this.fillCoverLetterFields(), await this.executeSiteSpecificSteps(rules), await this.finalizeFillForm());
  }
  async extractFormRules() {
    return extractRules();
  }
  getSiteName() {
    return "hiringthing";
  }
  formatAnswer(answer) {
    return formatHiringThingAnswer(answer, this.autofillCountry, this.autofillPhoneCountryCode);
  }
  async fillRegularFields(rules) {
    const countryRules = rules.filter(isHiringThingCountryRule);
    if (countryRules.length === 0) {
      await super.fillRegularFields(rules);
      return;
    }
    const stateRules = rules.filter(isHiringThingStateProvinceRule);
    const previousCountryValue = getHiringThingCountrySelectionValue();
    for (const operation of getRegularOperations(countryRules, this.answer.regular, this.operationConfig)) this.taskQueue.add(operation);
    await this.taskQueue.run();
    const hasCountryChanged = previousCountryValue !== getHiringThingCountrySelectionValue();
    let remainingRules = rules.filter(rule => !isHiringThingCountryRule(rule));
    if (hasCountryChanged && stateRules.length > 0) {
      const hasStateOptions = await waitForHiringThingStateOptions(stateRules.flatMap(stateRule => stateRule.options || []));
      if (hasStateOptions) remainingRules = this.prepareCoverLetterRules(extractRules().filter(rule => !isHiringThingCountryRule(rule)));else for (const stateRule of (remainingRules = remainingRules.filter(rule => !isHiringThingStateProvinceRule(rule)), stateRules)) this.progressTracker.updateMissedProgress(stateRule.label);
    }
    for (const operation of getRegularOperations(remainingRules, this.answer.regular, this.operationConfig)) this.taskQueue.add(operation);
    await this.taskQueue.run();
  }
  async checkCoverLetter() {
    postCoverLetterStatus(getHiringThingCoverLetterStatus());
  }
  async handleResumeUpload() {
    if (this.disableUploadResume) {
      this.progressTracker.updateMissedProgress("Resume/CV");
      return;
    }
    this.taskQueue.add(async () => {
      await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    });
    await this.taskQueue.run();
  }
  async fillEducationAndEmployment(rules) {
    if (rules.some(rule => rule.type === FIELD_TYPE.EDUCATION) && this.answer?.education?.length > 0) {
      await ensureHiringThingStructuredRows("education", this.answer.education.length);
      const educationRules = extractRules().filter(rule => rule.type === FIELD_TYPE.EDUCATION);
      for (const operation of (setSectionResultFocusRules("education", educationRules), getEducationOperations(educationRules, this.answer.education.map(formatHiringThingEducationRecord), this.operationConfig, undefined, {
        onSectionResultChanged: this.progressTracker.updateSectionResult,
        onCompleted: () => this.progressTracker.updateFilledProgress("Education"),
        onSkipped: () => this.progressTracker.updateMissedProgress("Education")
      }))) this.taskQueue.add(operation);
      await this.taskQueue.run();
    }
    if (rules.some(rule => rule.type === FIELD_TYPE.EMPLOYMENT) && this.answer?.workExperience?.length > 0) {
      await ensureHiringThingStructuredRows("employment", this.answer.workExperience.length);
      const employmentRules = extractRules().filter(rule => rule.type === FIELD_TYPE.EMPLOYMENT);
      for (const operation of (setSectionResultFocusRules("employment", employmentRules), getEmploymentOperations(employmentRules, this.answer.workExperience.map(formatHiringThingEmploymentRecord), this.operationConfig, undefined, {
        onSectionResultChanged: this.progressTracker.updateSectionResult,
        onCompleted: () => this.progressTracker.updateFilledProgress("Employment"),
        onSkipped: () => this.progressTracker.updateMissedProgress("Employment")
      }))) this.taskQueue.add(operation);
      await this.taskQueue.run();
    }
  }
  async executeSiteSpecificSteps(rules) {
    const coverLetterStatus = getHiringThingCoverLetterStatus();
    if (coverLetterStatus) this.progressTracker.updateFieldRequiredStatus({
      label: "Cover Letter",
      required: false,
      type: "file"
    });
    const coverLetter = this.coverLetter;
    if (coverLetter?.coverLetterId) {
      this.taskQueue.add(async () => {
        const isUploaded = await uploadCoverLetter({
          coverLetterId: coverLetter.coverLetterId,
          coverLetterName: getHiringThingCoverLetterName(coverLetter.coverLetterName),
          markdown: coverLetter.markdown,
          useLegacyDownload: coverLetter.useLegacyDownload
        }, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
        if (!isUploaded) this.progressTracker.updateMissedProgress("Cover Letter");
      });
      await this.taskQueue.run();
    }
    await this.bindSubmitButtonTracking(rules);
  }
  getSubmitButtonSelector() {
    return '//button[@type="submit" and contains(normalize-space(.), "Submit Application")]';
  }
  async getAutofillSnapshot(rules) {
    return getFormSnapshot(rules);
  }
  async getSubmitSnapshot() {
    return getFormSnapshot();
  }
  submitApplication() {
    const submitButton = document.querySelector<HTMLButtonElement>('button[type="submit"].submit-app-button, button[type="submit"]');
    submitButton?.click();
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.hasComboQuestions = true;
    this.comboQuestionMaxRounds = 3;
    this.comboQuestionQuietPeriodMs = 300;
    this.comboQuestionSettleMaxWaitMs = 2000;
    this.autofillCountry = "";
    this.autofillPhoneCountryCode = "";
    this.skippedDependentStateRules = [];
  }
}
function pickFirstValue(record, paths) {
  for (const path of paths) {
    const value = path.split(".").reduce((current, key) => current?.[key], record);
    if (value != null && value !== "") return value;
  }
  return "";
}
export function formatHiringThingEmploymentRecord(record) {
  const startDate = pickFirstValue(record, ["Dates of Employment Start", "Start", "startDate", "start_date", "dates.startDate", "dates.start_date", "dates.start"]);
  const endDate = pickFirstValue(record, ["Dates of Employment End", "End", "endDate", "end_date", "dates.endDate", "dates.end_date", "dates.end", "dates.completionDate", "dates.completion_date"]);
  console.info("[HiringThing][Employment] normalized date record", {
    hasStartDate: !!startDate,
    hasEndDate: !!endDate
  });
  return {
    ...record,
    Phone: Object.prototype.hasOwnProperty.call(record, "Phone") ? record.Phone : pickFirstValue(record, ["phone"]),
    "Company Name": pickFirstValue(record, ["Company Name", "companyName", "company", "employer", "organization", "name"]),
    "Your Position": pickFirstValue(record, ["Your Position", "position", "title", "jobTitle", "role"]),
    Duties: pickFirstValue(record, ["Duties", "duties", "description", "summary", "responsibilities"]),
    "Reason for Leaving": pickFirstValue(record, ["Reason for Leaving", "reasonForLeaving", "leavingReason", "reason"]),
    "Dates of Employment Start": formatHiringThingDate(startDate),
    "Dates of Employment End": formatHiringThingDate(endDate)
  };
}
export function formatHiringThingEducationRecord(record) {
  const startDate = pickFirstValue(record, ["Education Start", "Start", "startDate", "start_date", "dates.startDate", "dates.start_date", "dates.start"]);
  const endDate = pickFirstValue(record, ["Education End", "End", "completionDate", "completion_date", "dates.completionDate", "dates.completion_date", "endDate", "end_date", "dates.endDate", "dates.end_date", "dates.end"]);
  return {
    ...record,
    "Education Start": formatHiringThingDate(startDate),
    "Education End": formatHiringThingDate(endDate),
    "Institution Name": pickFirstValue(record, ["Institution Name", "institution", "school", "schoolName", "organization", "name"]),
    "Degree/Subject": pickFirstValue(record, ["Degree/Subject", "degree", "major", "discipline", "field", "fieldOfStudy"]),
    "Degree obtained?": pickFirstValue(record, ["Degree obtained?", "degreeObtained", "completed", "isCompleted"]) || (endDate ? "Yes" : "")
  };
}

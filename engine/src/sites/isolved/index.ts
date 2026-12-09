import { omit } from "lodash-es";
import { agentTailorId, agentResumeId } from "../../fill/session";
import { SkippedError, checkpoint, CancelledError } from "../../fill/methods/cancellation";
import { isExtensionContextInvalidatedError } from "../../fill/methods/runtime-error";
import { setSectionResultFocusRules } from "../../core/dom";
import { BaseFiller } from "../base-filler";
import { beginFalconResponseAnswerRequest } from "../falcon-answer-tracking";
import { getSiteToken, requestAutofillResults, ResumeMissingCodeError, HTTPError, initUserData, createSectionResultReporter } from "../../fill/methods/answer";
import { sendHttpStatusMessage } from "../../fill/methods/track";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNode } from "../../core/xpath";
import { removeEndStrings } from "../../core/utils";
import { delay } from "../../utils/delay";
import { CUSTOM_ERROR_CODES, HTTP_STATUS_CODES } from "../../utils/http-status";
import { resolveCurrentJobId } from "../../utils/current-job-id";
import { buildEducationFieldStatus, buildExperienceFieldStatus, formatAnswer } from "./answer";
import { hasResumeUploadUI, fillInputTextField, fillSelectField, fillCheckboxField, fillRadioGroupFiled, preFillForm, removeResume, uploadResume, addEducationSection, submitEducationSection, addEmploymentSection, submitEmploymentSection } from "./operation";
import { getAvailableHistorySections, isReferencePage, extractRules, getSectionRecordSnapshot, getEducationEditorRules, getEmploymentEditorRules, getFormSnapshot } from "./rules";
import { isSourceDependentRule, observeSourceCascade } from "./source-cascade";
import { hasInlineAuthUI, isInlineAuthEmailRule, isInlineApplicantRule, fillInlineAuthEmail, fillInlineApplicantText, fillInlineApplicantChoice } from "./inline-auth";
import { RULE_DOM_KEYS, MAX_DATE_RETRIES } from "../../constants/sites/isolved";
export class Isolved extends BaseFiller {
  declare disableUploadResume: any;
  declare lastFullAutofillSnapshot: any;
  declare lastFullSubmitSnapshot: any;
  declare savedEducationSnapshots: any;
  declare savedEmploymentSnapshots: any;
  buildRegularProgressFieldStatus(rules) {
    return rules.filter(rule => rule.type !== FIELD_TYPE.EDUCATION && rule.type !== FIELD_TYPE.EMPLOYMENT).map(rule => ({
      label: rule.label,
      required: rule.required ?? null
    }));
  }
  buildUnifiedProgressFieldStatus(rules) {
    const historySections = getAvailableHistorySections();
    const regularFieldStatus = this.buildRegularProgressFieldStatus(rules);
    const historyFieldStatus = [];
    if (historySections.education && this.answer.education.length > 0) historyFieldStatus.push(...buildEducationFieldStatus(this.answer.education.length));
    if (historySections.employment && this.answer.workExperience.length > 0) historyFieldStatus.push(...buildExperienceFieldStatus(this.answer.workExperience.length));
    return [...regularFieldStatus, ...historyFieldStatus];
  }
  ensureProgressFields(fieldStatuses) {
    for (const fieldStatus of fieldStatuses) this.progressTracker.updateFieldRequiredStatus(fieldStatus);
  }
  async doFillForm(fromAgent = false) {
    if (isReferencePage()) {
      this.timeTrace.rulesParseStartTime = Date.now();
      this.progressTracker.clear();
      this.taskQueue.clear();
      return await this.finalizeFillForm();
    }
    await this.initializeFillForm();
    this.savedEducationSnapshots = [];
    this.savedEmploymentSnapshots = [];
    let rules = await this.extractAndPrepareFormRules();
    if (hasInlineAuthUI() && rules.length === 0) {
      sendHttpStatusMessage(CUSTOM_ERROR_CODES.NO_ELEMENTS);
      return CUSTOM_ERROR_CODES.NO_ELEMENTS;
    }
    const sourceTypeSelect = rules.find(rule => "$input" in rule && rule.$input instanceof HTMLSelectElement && (rule.$input.id === "source_type_id" || rule.$input.name === "source_type_id"))?.$input;
    if (sourceTypeSelect) rules = rules.filter(rule => !isSourceDependentRule(rule));
    const isResumeUploadOnlyPage = hasResumeUploadUI() && rules.length === 0;
    if (isResumeUploadOnlyPage) {
      this.progressTracker.setFieldsRequiredStatus([{
        label: "Resume/CV",
        required: true
      }]);
      await this.handleResumeUpload();
      return await this.finalizeFillForm();
    }
    const historySections = getAvailableHistorySections();
    if (rules.length === 0 && !historySections.education && !historySections.employment) {
      sendHttpStatusMessage(CUSTOM_ERROR_CODES.NO_ELEMENTS);
      return CUSTOM_ERROR_CODES.NO_ELEMENTS;
    }
    const answerError = await this.fetchFormAnswers(rules, fromAgent);
    if (typeof answerError === "string") return answerError;
    if (rules.some(rule => isInlineAuthEmailRule(rule) || isInlineApplicantRule(rule))) {
      this.progressTracker.setFieldsRequiredStatus(this.buildRegularProgressFieldStatus(rules));
      await this.fillRegularFields(rules);
      return await this.finalizeFillForm();
    }
    this.progressTracker.setFieldsRequiredStatus(this.buildUnifiedProgressFieldStatus(rules));
    await this.handleResumeUpload();
    const sourceCascadeObserver = sourceTypeSelect ? observeSourceCascade(sourceTypeSelect) : null;
    try {
      await this.fillRegularFields(rules);
      if (sourceTypeSelect && sourceCascadeObserver) {
        const cascadeError = await this.fillSourceCascade(sourceTypeSelect, sourceCascadeObserver, fromAgent);
        if (typeof cascadeError === "string") return cascadeError;
        rules = await extractRules();
      }
    } finally {
      sourceCascadeObserver?.dispose();
    }
    await this.fillEducationAndEmployment(rules);
    await this.fillCoverLetterFields();
    await this.executeSiteSpecificSteps(rules);
    return await this.finalizeFillForm();
  }
  extractEducationEmploymentAdditional(snapshot) {
    const {
      education,
      employment
    } = snapshot || {};
    const educationSnapshots = Array.isArray(education) ? education : [];
    const employmentSnapshots = Array.isArray(employment) ? employment : [];
    return {
      education: educationSnapshots.length > 0 ? educationSnapshots : this.savedEducationSnapshots,
      employment: employmentSnapshots.length > 0 ? employmentSnapshots : this.savedEmploymentSnapshots
    };
  }
  applyMergedUploadProgress(label) {
    const fieldStatus = this.progressTracker.fieldStatus;
    if (!fieldStatus.fieldRequiredStatus.some(field => field.label === label)) fieldStatus.fieldRequiredStatus = [...fieldStatus.fieldRequiredStatus, {
      label,
      required: true
    }];
    fieldStatus.missingFields = fieldStatus.missingFields.filter(missingLabel => missingLabel !== label);
    if (!fieldStatus.filledFields.includes(label)) fieldStatus.filledFields = [...fieldStatus.filledFields, label];
    this.progressTracker.syncProgress();
  }
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: async (rule, answer) => {
        const firstAnswer = answer?.[0];
        return isInlineAuthEmailRule(rule) ? fillInlineAuthEmail(rule, String(firstAnswer ?? "")) : isInlineApplicantRule(rule) ? fillInlineApplicantText(rule, String(firstAnswer ?? "")) : firstAnswer ? fillInputTextField(rule.$input, String(firstAnswer ?? "")) : undefined;
      },
      [FIELD_TYPE.SELECT]: (rule, answer) => fillSelectField(rule, answer),
      [FIELD_TYPE.SEARCH]: (rule, answer) => fillInlineApplicantChoice(rule, answer, this.answer.regular?.Country),
      [FIELD_TYPE.CHECKBOX]: (rule, answer) => fillCheckboxField(rule, answer),
      [FIELD_TYPE.RADIOGROUP]: (rule, answer) => fillRadioGroupFiled(rule, answer)
    };
  }
  async runFieldBatch(rules, sectionAnswer, reportContext) {
    for (const rule of rules) this.taskQueue.add(async () => {
      try {
        const fieldHandler = this.operationConfig[rule.type];
        const fillResult = await fieldHandler?.(rule, sectionAnswer, false);
        if (reportContext) {
          const snapshotValue = getSectionRecordSnapshot([rule])[rule.label];
          const hasValue = Array.isArray(snapshotValue) ? snapshotValue.length > 0 : !!snapshotValue?.trim();
          reportContext.reporter.updateField(reportContext.row, rule.label, hasValue ? Array.isArray(snapshotValue) ? snapshotValue.join(", ") : snapshotValue : undefined, fieldHandler && fillResult !== false && hasValue ? "filled" : "missed");
          reportContext.reporter.emit();
        }
      } catch (error) {
        if (reportContext && error instanceof SkippedError) {
          reportContext.reporter.updateField(reportContext.row, rule.label, undefined, "skipped");
          reportContext.reporter.emit();
        }
        throw error;
      }
    });
    await this.taskQueue.run();
  }
  async runPreFillForm() {
    this.taskQueue.add(preFillForm);
    await this.taskQueue.run();
  }
  async extractFormRules() {
    return await extractRules();
  }
  getSiteName() {
    return "isolved";
  }
  async fetchFormAnswers(rules, fromAgent) {
    const falconAnswerRequest = beginFalconResponseAnswerRequest();
    try {
      if (!this.token) this.token = await getSiteToken();
      this.timeTrace.requestStartTime = Date.now();
      const jobId = resolveCurrentJobId();
      const response = await requestAutofillResults({
        elements: rules.map(rule => omit(rule, ...RULE_DOM_KEYS)),
        token: this.token,
        url: removeEndStrings(window.location.href),
        parser: "internal",
        source: this.getSiteName(),
        fromAgent: !!(fromAgent || agentTailorId || agentResumeId),
        ...(jobId && {
          jobId
        }),
        ...(this.resumeInfo.id && {
          resumeId: this.resumeInfo.id
        }),
        ...(this.resumeInfo.tailorId && {
          tailorId: this.resumeInfo.tailorId
        })
      });
      if (response?.data?.data === CUSTOM_ERROR_CODES.RESUME_MISSING_KEY) throw new ResumeMissingCodeError(CUSTOM_ERROR_CODES.RESUME_MISSING_KEY);
      if (response?.data?.HTTP_STATUS) throw new HTTPError(response?.data?.HTTP_STATUS);
      const userData = initUserData(response, falconAnswerRequest);
      this.answer = this.formatAnswer?.(userData) ?? userData;
      this.timeTrace.fillStartTime = Date.now();
    } catch (error) {
      checkpoint();
      if (error instanceof CancelledError) throw error;
      if (error instanceof HTTPError || error instanceof ResumeMissingCodeError) {
        sendHttpStatusMessage(error.message);
        return error.message;
      }
      if (isExtensionContextInvalidatedError(error)) {
        sendHttpStatusMessage(CUSTOM_ERROR_CODES.EXTENSION_CONTEXT_INVALIDATED);
        return CUSTOM_ERROR_CODES.EXTENSION_CONTEXT_INVALIDATED;
      }
      console.warn("[isolved:autofill] answer request failed", {
        stage: this.token ? "answers" : "token"
      });
      sendHttpStatusMessage(HTTP_STATUS_CODES.INTERNAL_SERVER_ERROR);
      return String(HTTP_STATUS_CODES.INTERNAL_SERVER_ERROR);
    }
    checkpoint();
  }
  async handleResumeUpload() {
    if (hasResumeUploadUI()) {
      if (this.disableUploadResume) {
        await removeResume();
        this.progressTracker.updateMissedProgress("Resume/CV");
      } else this.taskQueue.add(async () => {
        const isRemoved = await removeResume();
        if (!isRemoved) {
          this.progressTracker.updateMissedProgress("Resume/CV");
          return;
        }
        const isUploaded = await uploadResume(this.resumeInfo);
        if (isUploaded) this.applyMergedUploadProgress("Resume/CV");else this.progressTracker.updateMissedProgress("Resume/CV");
      });
      await this.taskQueue.run();
    }
  }
  async fillRegularFields(rules) {
    await super.fillRegularFields(rules);
  }
  withSourceContext(rule, sourceTypeSelect) {
    const sourceTypeLabel = sourceTypeSelect.closest(".form-group")?.querySelector("label")?.textContent?.trim().replace(/[*:]+\s*$/, "").trim();
    const sourceSelect = sourceTypeSelect.form?.querySelector("#source_id");
    const isSourceRule = "$input" in rule && rule.$input === sourceSelect;
    const sourceContext = [sourceTypeLabel, `Selected Source Type: ${sourceTypeSelect.selectedOptions[0]?.textContent?.trim() || ""}.`, sourceSelect?.value ? `Selected Source: ${sourceSelect.selectedOptions[0]?.textContent?.trim() || ""}.` : "", isSourceRule ? "Which specific job board, website, or referral source led you to this position? This field asks for the specific source, not the source category. Return an exact available option." : "Provide the requested details for the selected source using the applicant's information."].filter(Boolean).join(" ");
    return {
      ...rule,
      description: ["description" in rule && rule.description, sourceContext].filter(Boolean).join(" ")
    };
  }
  async fillSourceCascade(sourceTypeSelect, cascadeObserver, fromAgent) {
    const isCascadeSettled = await cascadeObserver.wait();
    checkpoint();
    if (cascadeObserver.isCurrent()) for (const fieldName of ["source_id", "source_other"]) {
      checkpoint();
      if (!cascadeObserver.isCurrent()) return;
      const dependentRule = (await extractRules()).find(rule => isSourceDependentRule(rule) && "$input" in rule && rule.$input instanceof HTMLElement && (rule.$input?.id === fieldName || rule.$input?.getAttribute("name") === fieldName));
      if (!dependentRule || !("$input" in dependentRule)) continue;
      const input = dependentRule.$input;
      this.progressTracker.replaceFieldRequiredStatus({
        label: dependentRule.label,
        required: dependentRule.required ?? null
      });
      if (!isCascadeSettled) {
        this.progressTracker.updateMissedProgress(dependentRule.label);
        continue;
      }
      const isInputFilled = () => input instanceof HTMLSelectElement ? !!(input.value.trim() && input.selectedOptions.length && !input.selectedOptions[0].disabled) : !!input.value.trim();
      if (isInputFilled()) {
        this.progressTracker.updateFilledProgress(dependentRule.label);
        continue;
      }
      const getOptionsSignature = () => input instanceof HTMLSelectElement ? JSON.stringify(Array.from(input.options, option => [option.value, option.textContent, option.disabled])) : "";
      const initialOptionsSignature = getOptionsSignature();
      const initialValue = input.value;
      const initialSourceId = sourceTypeSelect.form?.querySelector("#source_id")?.value;
      const answerResult = await this.requestFormAnswers([this.withSourceContext(dependentRule, sourceTypeSelect)], fromAgent, {
        updateTimeTrace: false
      });
      checkpoint();
      const currentRule = (await extractRules()).find(rule => "$input" in rule && rule.$input === input);
      if (!cascadeObserver.isCurrent() || !currentRule || !input.isConnected || input.form !== sourceTypeSelect.form || sourceTypeSelect.form?.querySelector(`#${fieldName}`) !== input || fieldName === "source_other" && sourceTypeSelect.form?.querySelector("#source_id")?.value !== initialSourceId || input.value !== initialValue || getOptionsSignature() !== initialOptionsSignature) return;
      if (typeof answerResult === "string") {
        this.progressTracker.updateMissedProgress(dependentRule.label);
        return answerResult;
      }
      if (answerResult) {
        this.mergeComboQuestionAnswer(answerResult, [dependentRule]);
        await super.fillRegularFields([dependentRule]);
      }
      checkpoint();
      if (!cascadeObserver.isCurrent()) return;
      if (isInputFilled()) this.progressTracker.updateFilledProgress(dependentRule.label);else this.progressTracker.updateMissedProgress(dependentRule.label);
    }
  }
  async fillEducationAndEmployment(rules) {
    const historySections = getAvailableHistorySections();
    if (historySections.education && this.answer.education && this.answer.education.length > 0) {
      const educationCount = this.answer.education.length;
      this.ensureProgressFields(buildEducationFieldStatus(educationCount));
      for (let i = 0; i < educationCount; i++) {
        const educationAnswer = this.answer.education[i];
        await addEducationSection(1);
        const editorRules = await getEducationEditorRules();
        if (!editorRules) break;
        const reporter = createSectionResultReporter("education", {
          onSectionResultChanged: this.progressTracker.updateSectionResult
        });
        reporter.setLabel(`Education ${i + 1}`);
        const reportContext = {
          reporter,
          row: reporter.ensureRow(i, educationAnswer)
        };
        reporter.emit();
        const focusRules = [];
        focusRules[i] = {
          type: FIELD_TYPE.EDUCATION,
          label: "Education",
          children: editorRules
        };
        setSectionResultFocusRules("education", focusRules);
        const isStateLabel = label => /\b(state|province)\b/i.test(label);
        const nonStateRules = editorRules.filter(rule => !isStateLabel(rule.label));
        const stateRules = editorRules.filter(rule => isStateLabel(rule.label));
        await this.runFieldBatch(nonStateRules, educationAnswer, reportContext);
        if (stateRules.length > 0) await delay(500);
        await this.runFieldBatch(stateRules, educationAnswer, reportContext);
        const sectionSnapshot = getSectionRecordSnapshot(editorRules);
        let isSubmitted = false;
        try {
          isSubmitted = await submitEducationSection(true);
        } finally {
          setSectionResultFocusRules("education", []);
          if (!isSubmitted) for (const field of reportContext.row.fields) if (field.status !== "skipped") reporter.updateField(reportContext.row, field.label, field.value, "missed");
          reporter.emit();
        }
        if (isSubmitted) {
          this.savedEducationSnapshots[i] = sectionSnapshot;
          this.progressTracker.updateFilledProgress(`Education ${i + 1}`);
        } else {
          this.progressTracker.updateMissedProgress(`Education ${i + 1}`);
          for (let j = i + 1; j < educationCount; j++) this.progressTracker.updateMissedProgress(`Education ${j + 1}`);
          break;
        }
      }
    }
    if (historySections.employment && this.answer.workExperience && this.answer.workExperience.length > 0) {
      const employmentCount = this.answer.workExperience.length;
      this.ensureProgressFields(buildExperienceFieldStatus(employmentCount));
      for (let i = 0; i < employmentCount; i++) {
        const employmentAnswer = this.answer.workExperience[i];
        await addEmploymentSection(1);
        const editorRules = await getEmploymentEditorRules();
        if (!editorRules) break;
        const reporter = createSectionResultReporter("employment", {
          onSectionResultChanged: this.progressTracker.updateSectionResult
        });
        reporter.setLabel(`Employment ${i + 1}`);
        const reportContext = {
          reporter,
          row: reporter.ensureRow(i, employmentAnswer)
        };
        reporter.emit();
        const focusRules = [];
        focusRules[i] = {
          type: FIELD_TYPE.EMPLOYMENT,
          label: "Employment",
          children: editorRules
        };
        setSectionResultFocusRules("employment", focusRules);
        const isDateLabel = label => label.toLowerCase().includes("dates employed") || label.toLowerCase().includes("date started") || label.toLowerCase().includes("date ended");
        const isStateLabel = label => /\b(state|province)\b/i.test(label);
        const dateRules = editorRules.filter(rule => isDateLabel(rule.label));
        const basicRules = editorRules.filter(rule => !isDateLabel(rule.label) && !isStateLabel(rule.label));
        const stateRules = editorRules.filter(rule => !isDateLabel(rule.label) && isStateLabel(rule.label));
        await this.runFieldBatch(basicRules, employmentAnswer, reportContext);
        if (stateRules.length > 0) await delay(500);
        await this.runFieldBatch(stateRules, employmentAnswer, reportContext);
        await this.runFieldBatch(dateRules, employmentAnswer, reportContext);
        for (let attempt = 0; attempt < MAX_DATE_RETRIES; attempt++) {
          await delay(300);
          const unfilledDateRules = dateRules.filter(rule => {
            const input = rule.$input;
            return input instanceof HTMLSelectElement ? !input.value || input.selectedIndex <= 0 : input instanceof HTMLInputElement && !input.value.trim();
          });
          if (unfilledDateRules.length === 0) break;
          await this.runFieldBatch(unfilledDateRules, employmentAnswer, reportContext);
        }
        const sectionSnapshot = getSectionRecordSnapshot(editorRules);
        let isSubmitted = false;
        try {
          isSubmitted = await submitEmploymentSection(true);
        } finally {
          setSectionResultFocusRules("employment", []);
          if (!isSubmitted) for (const field of reportContext.row.fields) if (field.status !== "skipped") reporter.updateField(reportContext.row, field.label, field.value, "missed");
          reporter.emit();
        }
        if (isSubmitted) {
          this.savedEmploymentSnapshots[i] = sectionSnapshot;
          this.progressTracker.updateFilledProgress(`Employment ${i + 1}`);
        } else {
          this.progressTracker.updateMissedProgress(`Employment ${i + 1}`);
          for (let j = i + 1; j < employmentCount; j++) this.progressTracker.updateMissedProgress(`Employment ${j + 1}`);
          break;
        }
      }
    }
  }
  async executeSiteSpecificSteps(rules) {
    await super.executeSiteSpecificSteps(rules);
  }
  getSubmitButtonSelector() {
    return './/button[@id="save_contact_info_button" or @id="next" or @id="verify_contact_info_button" or @id="new_upload_button"] | .//input[@id="save_contact_info_button" or @id="next" or @id="verify_contact_info_button" or @id="new_upload_button"]';
  }
  async getAutofillSnapshot(_options) {
    const fullSnapshot = (await getFormSnapshot()) || {};
    this.lastFullAutofillSnapshot = fullSnapshot;
    const {
      education,
      employment,
      ...regularSnapshot
    } = fullSnapshot;
    return regularSnapshot;
  }
  async getSubmitSnapshot() {
    const fullSnapshot = (await getFormSnapshot()) || {};
    this.lastFullSubmitSnapshot = fullSnapshot;
    const {
      education,
      employment,
      ...regularSnapshot
    } = fullSnapshot;
    return regularSnapshot;
  }
  getAdditionalAutofillSnapshotData(_options) {
    return this.extractEducationEmploymentAdditional(this.lastFullAutofillSnapshot);
  }
  getAdditionalSubmitSnapshotData() {
    return this.extractEducationEmploymentAdditional(this.lastFullSubmitSnapshot);
  }
  async finalizeFillForm() {
    return await super.finalizeFillForm();
  }
  submitApplication() {
    const submitButton = getFirstOrderedNode(this.getSubmitButtonSelector()) as HTMLButtonElement;
    if (submitButton) submitButton.click();
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.lastFullAutofillSnapshot = null;
    this.lastFullSubmitSnapshot = null;
    this.savedEducationSnapshots = [];
    this.savedEmploymentSnapshots = [];
    this.formatAnswer = formatAnswer;
  }
}

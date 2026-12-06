var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Workable", () => Workable);
var _sectionResults = require("~contents/methods/section-results"),
  _answer = require("~contents/methods/answer"),
  _cancellation = require("~contents/methods/cancellation"),
  _choiceMatch = require("~contents/methods/choice-match"),
  _dom = require("~contents/methods/dom"),
  _track = require("~contents/methods/track"),
  _http = require("~enums/http"),
  _baseFiller = require("~contents/sites/base-filler"),
  _answer2 = require("~contents/sites/workable/answer"),
  _date = require("~contents/sites/workable/date"),
  _operations = require("~contents/sites/workable/operations"),
  _phoneCountryCode = require("~contents/sites/workable/phone-country-code"),
  _rules = require("~contents/sites/workable/rules"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath");
function createTrackedSectionOperationConfig(operationConfig, sectionRules) {
  let hasFailure = false,
    hasIncompleteValue = false,
    currentWorkCheckboxRule = sectionRules.flatMap(rule => "children" in rule ? rule.children : [])
      .find(childRule => childRule.type === _enums.FIELD_TYPE.CHECKBOX && (0, _answer.isMatched)(childRule.label, "I currently work here")),
    trackedOperationConfig = { ...operationConfig };
  for (let fieldType of Object.keys(operationConfig)) {
    let originalHandler = operationConfig[fieldType];
    originalHandler
      && (trackedOperationConfig[fieldType] = async(rule, answers, handlerOptions) => {
        let rawAnswerValue;
        let input = "$input" in rule ? rule.$input : null,
          isMonthInput = (0, _date.isWorkableMonthInput)(input);
        try {
          rawAnswerValue = (0, _answer.findValueInRecord)(rule.label, answers)
        } catch {}
        let answerValue = Array.isArray(rawAnswerValue) && 1 === rawAnswerValue.length ? rawAnswerValue[0] : rawAnswerValue;
        if (isMonthInput && (0, _date.isWorkableYearOnlyValue)(answerValue))
          return rule.required || input?.required || input?.value ? hasFailure = true : hasIncompleteValue = true,
            false;
        if (isMonthInput && input?.name === "end_date" && (0, _date.isWorkableCurrentDateValue)(answerValue)) {
          let rawCurrentWorkValue;
          let currentWorkCheckboxes = currentWorkCheckboxRule?.$checkboxs;
          try {
            rawCurrentWorkValue = currentWorkCheckboxRule && (0, _answer.findValueInRecord)(currentWorkCheckboxRule.label, answers)
          } catch {}
          let currentWorkValue = Array.isArray(rawCurrentWorkValue) && 1 === rawCurrentWorkValue.length ? rawCurrentWorkValue[0] : rawCurrentWorkValue,
            isCurrentWorkAnswered = "string" == typeof currentWorkValue
              && (/^(true|yes|y|1|checked)$/i.test(currentWorkValue)
                || undefined !== (0, _choiceMatch.findExactChoice)(
                  currentWorkCheckboxRule?.options ?? [],
                  currentWorkValue,
                  option => option
                ));
          return !!isCurrentWorkAnswered && currentWorkCheckboxes?.length === 1 && !!currentWorkCheckboxes[0].checked
            || (hasFailure = true, false)
        }
        let handlerResult = await originalHandler(rule, answers, handlerOptions);
        return false === handlerResult
          && undefined !== rawAnswerValue
          && (isMonthInput || rule === currentWorkCheckboxRule)
          && (hasFailure = true),
          handlerResult
      })
  }
  return {
    operationConfig: trackedOperationConfig,
    hasFailed: () => hasFailure,
    hasIncomplete: () => hasIncompleteValue
  }
}
function sortCurrentWorkCheckboxFirst(rules) {
  return rules.map(rule => "children" in rule
    ? {
      ...rule,
      children: [...rule.children].sort((leftChild, rightChild) => Number(rightChild.type === _enums.FIELD_TYPE.CHECKBOX && (0, _answer.isMatched)(rightChild.label, "I currently work here")) - Number(leftChild.type === _enums.FIELD_TYPE.CHECKBOX && (0, _answer.isMatched)(leftChild.label, "I currently work here")))
    }
    : rule)
}
class Workable extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: (rule, value) => (0, _operations.fillReactInputField)(
          rule.$input,
          value,
          rule.label,
          (0, _phoneCountryCode.resolveWorkablePhoneCountryCode)(this.answer)
        ),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.NUMBER]: {
        handler: (rule, value) => (0, _operations.fillReactInputField)(rule.$input, value, rule.label),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.CHECKBOX]: {
        handler: (rule, values) => (0, _operations.fillWorkableCheckboxField)(rule, values),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.SELECT]: {
        handler: (rule, values) => rule.label === _phoneCountryCode.WORKABLE_PHONE_COUNTRY_CODE_LABEL
          ? (0, _operations.fillWorkablePhoneCountryCode)(rule, String(values[0] ?? ""))
          : (0, _operations.fillCustomSelectField)(rule.$input, values),
        options: { expectArray: true }
      }
    }
  }
  buildOperationConfig() {
    return super.buildOperationConfig()
  }
  async checkCoverLetter() {
    if (!document.querySelector('[data-ui="application-form"]')) {
      (0, _dom.postCoverLetterStatus)("");
      return
    }
    (0, _dom.postCoverLetterStatus)((0, _rules.getWorkableCoverLetterStatus)(document))
  }
  async doFillForm(fromAgent = false) {
    if (await this.initializeFillForm(), !this.workableFormReady)
      return (0, _track.sendHttpStatusMessage)(_http.CUSTOM_ERROR_CODES.NO_ELEMENTS),
        _http.CUSTOM_ERROR_CODES.NO_ELEMENTS;
    let rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    let fetchResult = await this.fetchFormAnswers(rules, fromAgent);
    if ("string" == typeof fetchResult) return fetchResult;
    this.ensureAgreementCheckboxAnswers(rules),
      (0, _track.bindSubmitButton)(
        (0, _rules.getSubmitButtonText)(),
        this.progressTracker.fieldStatus,
        this.timeTrace
      ),
      await this.fillRegularFields(rules),
      await this.fillEducationAndEmployment(rules),
      await this.handleResumeUpload(),
      this.taskQueue.add(async() => {
        await (0, _operations.fillDateInDetailsSection)()
      }),
      this.taskQueue.add(() => {
        (0, _operations.blurPage)()
      }),
      await this.taskQueue.run(),
      await this.fillCoverLetterFields();
    let latestRules = rules;
    return this.hasAgreementCheckboxRules(rules)
      && (latestRules = await this.extractFormRules(),
        await this.recheckAgreementCheckboxes(latestRules)),
      await this.fillCoverLetterFields(),
      await this.executeSiteSpecificSteps(latestRules),
      this.finalizeFillForm()
  }
  async runPreFillForm() {
    this.workableFormReady = await (0, _operations.preFillForm)() !== false,
      this.workableFormReady
        && (this.taskQueue.add(async() => {
          this.workableFormReady = await (0, _operations.preclickAddButtons)() !== false
        }),
          await this.taskQueue.run())
  }
  async extractFormRules() {
    return await (0, _rules.getRules)()
  }
  getSiteName() {
    return "workable"
  }
  formatAnswer(answer) {
    return (0, _answer2.formatAnswer)(answer)
  }
  ensureAgreementCheckboxAnswers(rules) {
    (!this.answer.regular || "object" != typeof this.answer.regular || Array.isArray(this.answer.regular))
      && (this.answer.regular = {});
    let regularAnswers = this.answer.regular,
      hasAnswerForLabel = label => Object.keys(regularAnswers).some(answerKey => (0, _answer.isMatched)(label, answerKey));
    for (let rule of rules)
      rule.type === _enums.FIELD_TYPE.CHECKBOX
        && (0, _operations.isWorkableAgreementCheckbox)(rule)
        && !hasAnswerForLabel(rule.label)
        && (regularAnswers[rule.label] = "True")
  }
  hasAgreementCheckboxRules(rules) {
    return rules.some(rule => rule.type === _enums.FIELD_TYPE.CHECKBOX && (0, _operations.isWorkableAgreementCheckbox)(rule))
  }
  async recheckAgreementCheckboxes(rules) {
    let agreementRules = rules.filter(rule => rule.type === _enums.FIELD_TYPE.CHECKBOX && (0, _operations.isWorkableAgreementCheckbox)(rule));
    if (agreementRules.length) {
      for (let agreementRule of (this.ensureAgreementCheckboxAnswers(rules), agreementRules))
        this.taskQueue.add(async() => {
          await this.operationConfig[_enums.FIELD_TYPE.CHECKBOX]?.(agreementRule, this.answer.regular)
        });
      await this.taskQueue.run()
    }
  }
  async fillEducationAndEmployment(_formRules) {
    let educationReporter = (0, _sectionResults.createSequentialSectionResultReporter)(
        "education",
        this.progressTracker,
        "Education"
      ),
      employmentReporter = (0, _sectionResults.createSequentialSectionResultReporter)(
        "employment",
        this.progressTracker,
        "Employment"
      ),
      isEducationSkipped = false,
      hasEducationMissed = false;
    try {
      for (let educationIndex = 0; educationIndex < this.answer.education.length; educationIndex++) {
        let educationRecord = this.answer.education[educationIndex];
        try {
          if (await (0, _cancellation.withSkip)(() => (0, _operations.addEducation)()) === false) {
            hasEducationMissed = true;
            break
          }
        } catch (error) {
          if (!(error instanceof _cancellation.SkippedError)) throw error;
          isEducationSkipped = true;
          break
        }
        let eduRules = await (0, _rules.getEduRules)();
        if (!eduRules.length) {
          hasEducationMissed = true;
          break
        }
        let educationTracker = createTrackedSectionOperationConfig(this.operationConfig, eduRules),
          educationRecordReporter = educationReporter.forRecord(educationIndex, eduRules),
          hasUnfilledEducationField = false,
          educationOperations = (0, _answer.getEducationOperations)(
            eduRules,
            [educationRecord],
            educationTracker.operationConfig,
            undefined,
            {
              ...educationRecordReporter,
              onSectionResultChanged: sectionResult => {
                educationRecordReporter.onSectionResultChanged?.(sectionResult),
                  hasUnfilledEducationField = sectionResult.rows.some(row => row.fields.some(field => "filled" !== field.status && (true === field.required || !!field.value)))
              },
              onSkipped: () => {
                isEducationSkipped = true
              }
            },
            { keepCurrentFieldOnExit: true }
          );
        for (let operation of educationOperations) this.taskQueue.add(operation);
        if (await this.taskQueue.run(), isEducationSkipped) break;
        if (hasUnfilledEducationField && (hasEducationMissed = true),
          educationTracker.hasIncomplete() && (hasEducationMissed = true),
          educationTracker.hasFailed()) {
          hasEducationMissed = true,
            educationReporter.markRecordMissed(educationIndex);
          break
        }
        let isEducationFocusSet = false;
        try {
          try {
            if (await (0, _cancellation.withSkip)(() => (0, _operations.saveEducation)()) === false) {
              hasEducationMissed = true,
                educationReporter.markRecordMissed(educationIndex);
              break
            }
          } catch (saveError) {
            if (!(saveError instanceof _cancellation.SkippedError)) throw saveError;
            isEducationSkipped = true,
              educationReporter.markRecordMissed(educationIndex);
            break
          }
          let educationFocusRule = (0, _rules.getLatestSavedEducationFocusRule)(eduRules[0]);
          educationFocusRule
            ? (educationReporter.setRecordFocus(educationIndex, educationFocusRule),
              isEducationFocusSet = true)
            : console.debug(
              "[Autofill][workable-section-focus] saved target unavailable",
              { type: "education", index: educationIndex }
            )
        } finally {
          isEducationFocusSet || educationReporter.clearRecordFocus(educationIndex)
        }
      }
    } finally {
      this.answer.education.length > 0 && (0, _cancellation.updateCurrentField)(null)
    }
    isEducationSkipped || hasEducationMissed
      ? this.progressTracker.updateMissedProgress("Education")
      : this.answer.education.length > 0 && this.progressTracker.updateFilledProgress("Education");
    let isEmploymentSkipped = false, hasEmploymentMissed = false;
    try {
      for (let experienceIndex = 0; experienceIndex < this.answer.workExperience.length; experienceIndex++) {
        let experienceRecord = this.answer.workExperience[experienceIndex];
        try {
          if (await (0, _cancellation.withSkip)(() => (0, _operations.addExperience)()) === false) {
            hasEmploymentMissed = true;
            break
          }
        } catch (error) {
          if (!(error instanceof _cancellation.SkippedError)) throw error;
          isEmploymentSkipped = true;
          break
        }
        let expRules = sortCurrentWorkCheckboxFirst(await (0, _rules.getExpRules)());
        if (!expRules.length) {
          hasEmploymentMissed = true;
          break
        }
        let experienceTracker = createTrackedSectionOperationConfig(this.operationConfig, expRules),
          experienceRecordReporter = employmentReporter.forRecord(experienceIndex, expRules),
          hasUnfilledExperienceField = false,
          employmentOperations = (0, _answer.getEmploymentOperations)(
            expRules,
            [experienceRecord],
            experienceTracker.operationConfig,
            undefined,
            {
              ...experienceRecordReporter,
              onSectionResultChanged: sectionResult => {
                experienceRecordReporter.onSectionResultChanged?.(sectionResult),
                  hasUnfilledExperienceField = sectionResult.rows.some(row => row.fields.some(field => "filled" !== field.status && (true === field.required || !!field.value)))
              },
              onSkipped: () => {
                isEmploymentSkipped = true
              }
            },
            { keepCurrentFieldOnExit: true }
          );
        for (let operation of employmentOperations) this.taskQueue.add(operation);
        if (await this.taskQueue.run(), isEmploymentSkipped) break;
        if (hasUnfilledExperienceField && (hasEmploymentMissed = true),
          experienceTracker.hasIncomplete() && (hasEmploymentMissed = true),
          experienceTracker.hasFailed()) {
          hasEmploymentMissed = true,
            employmentReporter.markRecordMissed(experienceIndex);
          break
        }
        let isExperienceFocusSet = false;
        try {
          try {
            if (await (0, _cancellation.withSkip)(() => (0, _operations.saveExperience)()) === false) {
              hasEmploymentMissed = true,
                employmentReporter.markRecordMissed(experienceIndex);
              break
            }
          } catch (saveError) {
            if (!(saveError instanceof _cancellation.SkippedError)) throw saveError;
            isEmploymentSkipped = true,
              employmentReporter.markRecordMissed(experienceIndex);
            break
          }
          let experienceFocusRule = (0, _rules.getLatestSavedExperienceFocusRule)(expRules[0]);
          experienceFocusRule
            ? (employmentReporter.setRecordFocus(experienceIndex, experienceFocusRule),
              isExperienceFocusSet = true)
            : console.debug(
              "[Autofill][workable-section-focus] saved target unavailable",
              { type: "employment", index: experienceIndex }
            )
        } finally {
          isExperienceFocusSet || employmentReporter.clearRecordFocus(experienceIndex)
        }
      }
    } finally {
      this.answer.workExperience.length > 0 && (0, _cancellation.updateCurrentField)(null)
    }
    isEmploymentSkipped || hasEmploymentMissed
      ? this.progressTracker.updateMissedProgress("Employment")
      : this.answer.workExperience.length > 0 && this.progressTracker.updateFilledProgress("Employment")
  }
  async handleResumeUpload() {
    let resumeUploadState = (0, _operations.getWorkableResumeUploadState)();
    resumeUploadState
      && (this.progressTracker.updateFieldRequiredStatus({ label: "Resume/CV", required: resumeUploadState.required, type: "file" }),
        this.progressTracker.updateMissedProgress("Resume/CV"),
        this.disableUploadResume
          || this.taskQueue.add(async() => {
            await (0, _operations.uploadResume)(
              this.resumeInfo,
              this.progressTracker.updateFieldRequiredStatus,
              this.progressTracker.updateFilledProgress
            )
          }),
        await this.taskQueue.run())
  }
  getSubmitButtonSelector() {
    return (0, _rules.getWorkableSubmitButtonSelector)()
  }
  async getAutofillSnapshot(rules) {
    this.lastRules = rules;
    let autofillSnapshot = this.splitSnapshot(await (0, _rules.getFormSnapshot)(rules));
    return this.autofillEducation = autofillSnapshot.education,
      this.autofillEmployment = autofillSnapshot.employment,
      autofillSnapshot.normal
  }
  async getSubmitSnapshot() {
    let submitSnapshot = this.splitSnapshot(await (0, _rules.getFormSnapshot)(this.lastRules));
    return this.submitEducation = submitSnapshot.education,
      this.submitEmployment = submitSnapshot.employment,
      submitSnapshot.normal
  }
  getAdditionalAutofillSnapshotData() {
    return { education: this.autofillEducation, employment: this.autofillEmployment }
  }
  getAdditionalSubmitSnapshotData() {
    return { education: this.submitEducation, employment: this.submitEmployment }
  }
  splitSnapshot(snapshot) {
    let{ education: education, employment: employment, ...normalSnapshot } = snapshot;
    return {
      normal: normalSnapshot,
      education: Array.isArray(education) ? education : undefined,
      employment: Array.isArray(employment) ? employment : undefined
    }
  }
  submitApplication() {
    let applyButton = (0, _xpath.getFirstOrderedNode)('.//*[@data-ui="apply-button"]');
    (0, _operations.submitObserver)(applyButton),
      applyButton && applyButton?.click()
  }
  constructor(...args) {
    super(...args), this.lastRules = [], this.workableFormReady = true
  }
}

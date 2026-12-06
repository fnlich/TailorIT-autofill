var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Isolved", () => Isolved);
var _lodashEs = require("lodash-es"),
  _contents = require("~contents"),
  _cancellation = require("~contents/methods/cancellation"),
  _runtimeError = require("~contents/methods/runtime-error"),
  _dom = require("~core/dom"),
  _baseFiller = require("~contents/sites/base-filler"),
  _falconAnswerTracking = require("~contents/sites/falcon-answer-tracking"),
  _answer = require("~contents/methods/answer"),
  _track = require("~contents/methods/track"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _utils = require("~core/utils"),
  _delay = require("~utils/delay"),
  _http = require("~enums/http"),
  _currentJobId = require("~utils/current-job-id"),
  _answer2 = require("./answer"),
  _operation = require("./operation"),
  _rules = require("./rules"),
  _sourceCascade = require("./source-cascade"),
  _inlineAuth = require("./inline-auth");
let RULE_DOM_KEYS = ["$input", "$label", "children", "$checkboxs"];
class Isolved extends _baseFiller.BaseFiller {
  buildRegularProgressFieldStatus(rules) {
    return rules.filter(rule => rule.type !== _enums.FIELD_TYPE.EDUCATION && rule.type !== _enums.FIELD_TYPE.EMPLOYMENT)
      .map(rule => ({ label: rule.label, required: rule.required ?? null }))
  }
  buildUnifiedProgressFieldStatus(rules) {
    let historySections = (0, _rules.getAvailableHistorySections)(),
      regularFieldStatus = this.buildRegularProgressFieldStatus(rules),
      historyFieldStatus = [];
    return historySections.education
      && this.answer.education.length > 0
      && historyFieldStatus.push(...(0, _answer2.buildEducationFieldStatus)(this.answer.education.length)),
      historySections.employment
        && this.answer.workExperience.length > 0
        && historyFieldStatus.push(...(0, _answer2.buildExperienceFieldStatus)(this.answer.workExperience.length)),
      [...regularFieldStatus, ...historyFieldStatus]
  }
  ensureProgressFields(fieldStatuses) {
    for (let fieldStatus of fieldStatuses)
      this.progressTracker.updateFieldRequiredStatus(fieldStatus)
  }
  async doFillForm(fromAgent = false) {
    if ((0, _rules.isReferencePage)())
      return this.timeTrace.rulesParseStartTime = Date.now(),
        this.progressTracker.clear(),
        this.taskQueue.clear(),
        await this.finalizeFillForm();
    await this.initializeFillForm(),
      this.savedEducationSnapshots = [],
      this.savedEmploymentSnapshots = [];
    let rules = await this.extractAndPrepareFormRules();
    if ((0, _inlineAuth.hasInlineAuthUI)() && 0 === rules.length)
      return (0, _track.sendHttpStatusMessage)(_http.CUSTOM_ERROR_CODES.NO_ELEMENTS),
        _http.CUSTOM_ERROR_CODES.NO_ELEMENTS;
    let sourceTypeSelect = rules.find(rule => "$input" in rule
      && rule.$input instanceof HTMLSelectElement
      && ("source_type_id" === rule.$input.id || "source_type_id" === rule.$input.name))?.$input;
    sourceTypeSelect && (rules = rules.filter(rule => !(0, _sourceCascade.isSourceDependentRule)(rule)));
    let isResumeUploadOnlyPage = (0, _operation.hasResumeUploadUI)() && 0 === rules.length;
    if (isResumeUploadOnlyPage)
      return this.progressTracker.setFieldsRequiredStatus([{ label: "Resume/CV", required: true }]),
        await this.handleResumeUpload(),
        await this.finalizeFillForm();
    let historySections = (0, _rules.getAvailableHistorySections)();
    if (0 === rules.length && !historySections.education && !historySections.employment)
      return (0, _track.sendHttpStatusMessage)(_http.CUSTOM_ERROR_CODES.NO_ELEMENTS),
        _http.CUSTOM_ERROR_CODES.NO_ELEMENTS;
    let answerError = await this.fetchFormAnswers(rules, fromAgent);
    if ("string" == typeof answerError) return answerError;
    if (rules.some(rule => (0, _inlineAuth.isInlineAuthEmailRule)(rule) || (0, _inlineAuth.isInlineApplicantRule)(rule)))
      return this.progressTracker.setFieldsRequiredStatus(this.buildRegularProgressFieldStatus(rules)),
        await this.fillRegularFields(rules),
        await this.finalizeFillForm();
    this.progressTracker.setFieldsRequiredStatus(this.buildUnifiedProgressFieldStatus(rules)),
      await this.handleResumeUpload();
    let sourceCascadeObserver = sourceTypeSelect ? (0, _sourceCascade.observeSourceCascade)(sourceTypeSelect) : null;
    try {
      if (await this.fillRegularFields(rules),
        sourceTypeSelect && sourceCascadeObserver) {
        let cascadeError = await this.fillSourceCascade(sourceTypeSelect, sourceCascadeObserver, fromAgent);
        if ("string" == typeof cascadeError) return cascadeError;
        rules = await (0, _rules.extractRules)()
      }
    } finally {
      sourceCascadeObserver?.dispose()
    }
    return await this.fillEducationAndEmployment(rules),
      await this.fillCoverLetterFields(),
      await this.executeSiteSpecificSteps(rules),
      await this.finalizeFillForm()
  }
  extractEducationEmploymentAdditional(snapshot) {
    let{ education: education, employment: employment } = snapshot || {},
      educationSnapshots = Array.isArray(education) ? education : [],
      employmentSnapshots = Array.isArray(employment) ? employment : [];
    return {
      education: educationSnapshots.length > 0 ? educationSnapshots : this.savedEducationSnapshots,
      employment: employmentSnapshots.length > 0 ? employmentSnapshots : this.savedEmploymentSnapshots
    }
  }
  applyMergedUploadProgress(label) {
    let fieldStatus = this.progressTracker.fieldStatus;
    fieldStatus.fieldRequiredStatus.some(field => field.label === label)
      || (fieldStatus.fieldRequiredStatus = [...fieldStatus.fieldRequiredStatus, { label: label, required: true }]),
      fieldStatus.missingFields = fieldStatus.missingFields.filter(missingLabel => missingLabel !== label),
      fieldStatus.filledFields.includes(label) || (fieldStatus.filledFields = [...fieldStatus.filledFields, label]),
      this.progressTracker.syncProgress()
  }
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: async(rule, answer) => {
        let firstAnswer = answer?.[0];
        return (0, _inlineAuth.isInlineAuthEmailRule)(rule)
          ? (0, _inlineAuth.fillInlineAuthEmail)(rule, String(firstAnswer ?? ""))
          : (0, _inlineAuth.isInlineApplicantRule)(rule)
            ? (0, _inlineAuth.fillInlineApplicantText)(rule, String(firstAnswer ?? ""))
            : firstAnswer ? (0, _operation.fillInputTextField)(rule.$input, String(firstAnswer ?? "")) : undefined
      },
      [_enums.FIELD_TYPE.SELECT]: (rule, answer) => (0, _operation.fillSelectField)(rule, answer),
      [_enums.FIELD_TYPE.SEARCH]: (rule, answer) => (0, _inlineAuth.fillInlineApplicantChoice)(rule, answer, this.answer.regular?.Country),
      [_enums.FIELD_TYPE.CHECKBOX]: (rule, answer) => (0, _operation.fillCheckboxField)(rule, answer),
      [_enums.FIELD_TYPE.RADIOGROUP]: (rule, answer) => (0, _operation.fillRadioGroupFiled)(rule, answer)
    }
  }
  async runFieldBatch(rules, sectionAnswer, reportContext) {
    for (let rule of rules)
      this.taskQueue.add(async() => {
        try {
          let fieldHandler = this.operationConfig[rule.type],
            fillResult = await fieldHandler?.(rule, sectionAnswer, false);
          if (reportContext) {
            let snapshotValue = (0, _rules.getSectionRecordSnapshot)([rule])[rule.label],
              hasValue = Array.isArray(snapshotValue) ? snapshotValue.length > 0 : !!snapshotValue?.trim();
            reportContext.reporter.updateField(
              reportContext.row,
              rule.label,
              hasValue ? Array.isArray(snapshotValue) ? snapshotValue.join(", ") : snapshotValue : undefined,
              fieldHandler && false !== fillResult && hasValue ? "filled" : "missed"
            ),
              reportContext.reporter.emit()
          }
        } catch (error) {
          throw reportContext
            && error instanceof _cancellation.SkippedError
            && (reportContext.reporter.updateField(reportContext.row, rule.label, undefined, "skipped"),
              reportContext.reporter.emit()),
            error
        }
      });
    await this.taskQueue.run()
  }
  async runPreFillForm() {
    this.taskQueue.add(_operation.preFillForm),
      await this.taskQueue.run()
  }
  async extractFormRules() {
    return await (0, _rules.extractRules)()
  }
  getSiteName() {
    return "isolved"
  }
  async fetchFormAnswers(rules, fromAgent) {
    let falconAnswerRequest = (0, _falconAnswerTracking.beginFalconResponseAnswerRequest)();
    try {
      this.token || (this.token = await (0, _answer.getSiteToken)()),
        this.timeTrace.requestStartTime = Date.now();
      let jobId = (0, _currentJobId.resolveCurrentJobId)(),
        response = await (0, _answer.requestAutofillResults)({
          elements: rules.map(rule => (0, _lodashEs.omit)(rule, ...RULE_DOM_KEYS)),
          token: this.token,
          url: (0, _utils.removeEndStrings)(window.location.href),
          parser: "internal",
          source: this.getSiteName(),
          fromAgent: !!(fromAgent || _contents.agentTailorId || _contents.agentResumeId),
          ...jobId && { jobId: jobId },
          ...this.resumeInfo.id && { resumeId: this.resumeInfo.id },
          ...this.resumeInfo.tailorId && { tailorId: this.resumeInfo.tailorId }
        });
      if (response?.data?.data === _http.CUSTOM_ERROR_CODES.RESUME_MISSING_KEY)
        throw new _answer.ResumeMissingCodeError(_http.CUSTOM_ERROR_CODES.RESUME_MISSING_KEY);
      if (response?.data?.HTTP_STATUS) throw new _answer.HTTPError(response?.data?.HTTP_STATUS);
      let userData = (0, _answer.initUserData)(response, falconAnswerRequest);
      this.answer = this.formatAnswer?.(userData) ?? userData,
        this.timeTrace.fillStartTime = Date.now()
    } catch (error) {
      if ((0, _cancellation.checkpoint)(),
        error instanceof _cancellation.CancelledError) throw error;
      if (error instanceof _answer.HTTPError || error instanceof _answer.ResumeMissingCodeError)
        return (0, _track.sendHttpStatusMessage)(error.message),
          error.message;
      if ((0, _runtimeError.isExtensionContextInvalidatedError)(error))
        return (0, _track.sendHttpStatusMessage)(_http.CUSTOM_ERROR_CODES.EXTENSION_CONTEXT_INVALIDATED),
          _http.CUSTOM_ERROR_CODES.EXTENSION_CONTEXT_INVALIDATED;
      return console.warn(
        "[isolved:autofill] answer request failed",
        { stage: this.token ? "answers" : "token" }
      ),
        (0, _track.sendHttpStatusMessage)(_http.HTTP_STATUS_CODES.INTERNAL_SERVER_ERROR),
        String(_http.HTTP_STATUS_CODES.INTERNAL_SERVER_ERROR)
    }
    (0, _cancellation.checkpoint)()
  }
  async handleResumeUpload() {
    (0, _operation.hasResumeUploadUI)()
      && (this.disableUploadResume
        ? (await (0, _operation.removeResume)(),
          this.progressTracker.updateMissedProgress("Resume/CV"))
        : this.taskQueue.add(async() => {
          let isRemoved = await (0, _operation.removeResume)();
          if (!isRemoved) {
            this.progressTracker.updateMissedProgress("Resume/CV");
            return
          }
          let isUploaded = await (0, _operation.uploadResume)(this.resumeInfo);
          isUploaded ? this.applyMergedUploadProgress("Resume/CV") : this.progressTracker.updateMissedProgress("Resume/CV")
        }),
        await this.taskQueue.run())
  }
  async fillRegularFields(rules) {
    await super.fillRegularFields(rules)
  }
  withSourceContext(rule, sourceTypeSelect) {
    let sourceTypeLabel = sourceTypeSelect.closest(".form-group")?.querySelector("label")?.textContent
        ?.trim()
        .replace(
          /[*:]+\s*$/,
          ""
        )
        .trim(),
      sourceSelect = sourceTypeSelect.form?.querySelector("#source_id"),
      isSourceRule = "$input" in rule && rule.$input === sourceSelect,
      sourceContext = [
          sourceTypeLabel,
          `Selected Source Type: ${sourceTypeSelect.selectedOptions[0]?.textContent?.trim() || ""}.`,
          sourceSelect?.value ? `Selected Source: ${sourceSelect.selectedOptions[0]?.textContent?.trim() || ""}.` : "",
          isSourceRule
            ? "Which specific job board, website, or referral source led you to this position? This field asks for the specific source, not the source category. Return an exact available option."
            : "Provide the requested details for the selected source using the applicant's information."
        ].filter(Boolean)
        .join(" ");
    return {
      ...rule,
      description: ["description" in rule && rule.description, sourceContext].filter(Boolean).join(" ")
    }
  }
  async fillSourceCascade(sourceTypeSelect, cascadeObserver, fromAgent) {
    let isCascadeSettled = await cascadeObserver.wait();
    if ((0, _cancellation.checkpoint)(), cascadeObserver.isCurrent())
      for (let fieldName of ["source_id", "source_other"]) {
        if ((0, _cancellation.checkpoint)(), !cascadeObserver.isCurrent()) return;
        let dependentRule = (await (0, _rules.extractRules)()).find(rule => (0, _sourceCascade.isSourceDependentRule)(rule)
          && "$input" in rule
          && rule.$input instanceof HTMLElement
          && (rule.$input?.id === fieldName || rule.$input?.getAttribute("name") === fieldName));
        if (!dependentRule || !("$input" in dependentRule)) continue;
        let input = dependentRule.$input;
        if (this.progressTracker.replaceFieldRequiredStatus({ label: dependentRule.label, required: dependentRule.required ?? null }),
          !isCascadeSettled) {
          this.progressTracker.updateMissedProgress(dependentRule.label);
          continue
        }
        let isInputFilled = () => input instanceof HTMLSelectElement
          ? !!(input.value.trim() && input.selectedOptions.length && !input.selectedOptions[0].disabled)
          : !!input.value.trim();
        if (isInputFilled()) {
          this.progressTracker.updateFilledProgress(dependentRule.label);
          continue
        }
        let getOptionsSignature = () => input instanceof HTMLSelectElement
            ? JSON.stringify(Array.from(input.options, option => [option.value, option.textContent, option.disabled]))
            : "",
          initialOptionsSignature = getOptionsSignature(),
          initialValue = input.value,
          initialSourceId = sourceTypeSelect.form?.querySelector("#source_id")?.value,
          answerResult = await this.requestFormAnswers(
            [this.withSourceContext(dependentRule, sourceTypeSelect)],
            fromAgent,
            { updateTimeTrace: false }
          );
        (0, _cancellation.checkpoint)();
        let currentRule = (await (0, _rules.extractRules)()).find(rule => "$input" in rule && rule.$input === input);
        if (!cascadeObserver.isCurrent()
          || !currentRule
          || !input.isConnected
          || input.form !== sourceTypeSelect.form
          || sourceTypeSelect.form?.querySelector(`#${fieldName}`) !== input
          || "source_other" === fieldName && sourceTypeSelect.form?.querySelector("#source_id")?.value !== initialSourceId
          || input.value !== initialValue
          || getOptionsSignature() !== initialOptionsSignature)
          return;
        if ("string" == typeof answerResult) return this.progressTracker.updateMissedProgress(dependentRule.label),
          answerResult;
        if (answerResult
          && (this.mergeComboQuestionAnswer(answerResult, [dependentRule]),
            await super.fillRegularFields([dependentRule])),
          (0, _cancellation.checkpoint)(),
          !cascadeObserver.isCurrent())
          return;
        isInputFilled()
          ? this.progressTracker.updateFilledProgress(dependentRule.label)
          : this.progressTracker.updateMissedProgress(dependentRule.label)
      }
  }
  async fillEducationAndEmployment(rules) {
    let historySections = (0, _rules.getAvailableHistorySections)();
    if (historySections.education && this.answer.education && this.answer.education.length > 0) {
      let educationCount = this.answer.education.length;
      this.ensureProgressFields((0, _answer2.buildEducationFieldStatus)(educationCount));
      for (let i = 0; i < educationCount; i++) {
        let educationAnswer = this.answer.education[i];
        await (0, _operation.addEducationSection)(1);
        let editorRules = await (0, _rules.getEducationEditorRules)();
        if (!editorRules) break;
        let reporter = (0, _answer.createSectionResultReporter)(
          "education",
          { onSectionResultChanged: this.progressTracker.updateSectionResult }
        );
        reporter.setLabel(`Education ${i + 1}`);
        let reportContext = { reporter: reporter, row: reporter.ensureRow(i, educationAnswer) };
        reporter.emit();
        let focusRules = [];
        focusRules[i] = {
          type: _enums.FIELD_TYPE.EDUCATION,
          label: "Education",
          children: editorRules
        },
          (0, _dom.setSectionResultFocusRules)("education", focusRules);
        let isStateLabel = label => /\b(state|province)\b/i.test(label),
          nonStateRules = editorRules.filter(rule => !isStateLabel(rule.label)),
          stateRules = editorRules.filter(rule => isStateLabel(rule.label));
        await this.runFieldBatch(nonStateRules, educationAnswer, reportContext),
          stateRules.length > 0 && await (0, _delay.delay)(500),
          await this.runFieldBatch(stateRules, educationAnswer, reportContext);
        let sectionSnapshot = (0, _rules.getSectionRecordSnapshot)(editorRules),
          isSubmitted = false;
        try {
          isSubmitted = await (0, _operation.submitEducationSection)(true)
        } finally {
          if ((0, _dom.setSectionResultFocusRules)("education", []),
            !isSubmitted)
            for (let field of reportContext.row.fields)
              "skipped" !== field.status && reporter.updateField(reportContext.row, field.label, field.value, "missed");
          reporter.emit()
        }
        if (isSubmitted)
          this.savedEducationSnapshots[i] = sectionSnapshot,
            this.progressTracker.updateFilledProgress(`Education ${i + 1}`);
        else {
          this.progressTracker.updateMissedProgress(`Education ${i + 1}`);
          for (let j = i + 1; j < educationCount; j++)
            this.progressTracker.updateMissedProgress(`Education ${j + 1}`);
          break
        }
      }
    }
    if (historySections.employment && this.answer.workExperience && this.answer.workExperience.length > 0) {
      let employmentCount = this.answer.workExperience.length;
      this.ensureProgressFields((0, _answer2.buildExperienceFieldStatus)(employmentCount));
      for (let i = 0; i < employmentCount; i++) {
        let employmentAnswer = this.answer.workExperience[i];
        await (0, _operation.addEmploymentSection)(1);
        let editorRules = await (0, _rules.getEmploymentEditorRules)();
        if (!editorRules) break;
        let reporter = (0, _answer.createSectionResultReporter)(
          "employment",
          { onSectionResultChanged: this.progressTracker.updateSectionResult }
        );
        reporter.setLabel(`Employment ${i + 1}`);
        let reportContext = { reporter: reporter, row: reporter.ensureRow(i, employmentAnswer) };
        reporter.emit();
        let focusRules = [];
        focusRules[i] = {
          type: _enums.FIELD_TYPE.EMPLOYMENT,
          label: "Employment",
          children: editorRules
        },
          (0, _dom.setSectionResultFocusRules)("employment", focusRules);
        let isDateLabel = label => label.toLowerCase().includes("dates employed")
            || label.toLowerCase().includes("date started")
            || label.toLowerCase().includes("date ended"),
          isStateLabel = label => /\b(state|province)\b/i.test(label),
          dateRules = editorRules.filter(rule => isDateLabel(rule.label)),
          basicRules = editorRules.filter(rule => !isDateLabel(rule.label) && !isStateLabel(rule.label)),
          stateRules = editorRules.filter(rule => !isDateLabel(rule.label) && isStateLabel(rule.label));
        await this.runFieldBatch(basicRules, employmentAnswer, reportContext),
          stateRules.length > 0 && await (0, _delay.delay)(500),
          await this.runFieldBatch(stateRules, employmentAnswer, reportContext),
          await this.runFieldBatch(dateRules, employmentAnswer, reportContext);
        let maxDateRetries = 2;
        for (let attempt = 0; attempt < maxDateRetries; attempt++) {
          await (0, _delay.delay)(300);
          let unfilledDateRules = dateRules.filter(rule => {
            let input = rule.$input;
            return input instanceof HTMLSelectElement
              ? !input.value || input.selectedIndex <= 0
              : input instanceof HTMLInputElement && !input.value.trim()
          });
          if (0 === unfilledDateRules.length) break;
          await this.runFieldBatch(unfilledDateRules, employmentAnswer, reportContext)
        }
        let sectionSnapshot = (0, _rules.getSectionRecordSnapshot)(editorRules),
          isSubmitted = false;
        try {
          isSubmitted = await (0, _operation.submitEmploymentSection)(true)
        } finally {
          if ((0, _dom.setSectionResultFocusRules)("employment", []),
            !isSubmitted)
            for (let field of reportContext.row.fields)
              "skipped" !== field.status && reporter.updateField(reportContext.row, field.label, field.value, "missed");
          reporter.emit()
        }
        if (isSubmitted)
          this.savedEmploymentSnapshots[i] = sectionSnapshot,
            this.progressTracker.updateFilledProgress(`Employment ${i + 1}`);
        else {
          this.progressTracker.updateMissedProgress(`Employment ${i + 1}`);
          for (let j = i + 1; j < employmentCount; j++)
            this.progressTracker.updateMissedProgress(`Employment ${j + 1}`);
          break
        }
      }
    }
  }
  async executeSiteSpecificSteps(rules) {
    await super.executeSiteSpecificSteps(rules)
  }
  getSubmitButtonSelector() {
    return './/button[@id="save_contact_info_button" or @id="next" or @id="verify_contact_info_button" or @id="new_upload_button"] | .//input[@id="save_contact_info_button" or @id="next" or @id="verify_contact_info_button" or @id="new_upload_button"]'
  }
  async getAutofillSnapshot(_options) {
    let fullSnapshot = await (0, _rules.getFormSnapshot)() || {};
    this.lastFullAutofillSnapshot = fullSnapshot;
    let{ education: education, employment: employment, ...regularSnapshot } = fullSnapshot;
    return regularSnapshot
  }
  async getSubmitSnapshot() {
    let fullSnapshot = await (0, _rules.getFormSnapshot)() || {};
    this.lastFullSubmitSnapshot = fullSnapshot;
    let{ education: education, employment: employment, ...regularSnapshot } = fullSnapshot;
    return regularSnapshot
  }
  getAdditionalAutofillSnapshotData(_options) {
    return this.extractEducationEmploymentAdditional(this.lastFullAutofillSnapshot)
  }
  getAdditionalSubmitSnapshotData() {
    return this.extractEducationEmploymentAdditional(this.lastFullSubmitSnapshot)
  }
  async finalizeFillForm() {
    return await super.finalizeFillForm()
  }
  submitApplication() {
    let submitButton = (0, _xpath.getFirstOrderedNode)(this.getSubmitButtonSelector());
    submitButton && submitButton.click()
  }
  constructor(...args) {
    super(...args),
      this.lastFullAutofillSnapshot = null,
      this.lastFullSubmitSnapshot = null,
      this.savedEducationSnapshots = [],
      this.savedEmploymentSnapshots = [],
      this.formatAnswer = _answer2.formatAnswer
  }
}

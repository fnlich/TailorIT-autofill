var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Ultipro", () => Ultipro),
  parcelHelpers.export(exports, "collectSavedEntryLabels", () => collectSavedEntryLabels),
  parcelHelpers.export(
    exports,
    "removeUltiproSavedEntriesOutsideFillV2",
    () => removeUltiproSavedEntriesOutsideFillV2
  );
var _sectionResults = require("~contents/methods/section-results"),
  _autofillCountry = require("~contents/shared/autofill-country"),
  _answer = require("~contents/methods/answer"),
  _cancellation = require("~contents/methods/cancellation"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _autofillInfo = require("~store/autofillInfo"),
  _answer2 = require("./answer"),
  _operations = require("./operations"),
  _rules = require("./rules");
function toSectionRowRecord(record) {
  return {
    ...record,
    School: record["School Name"] ?? record.School,
    Company: record["Company / Organization"] ?? record.Company
  }
}
class Ultipro extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: (rule, values) => {
        let textValue = values?.[0];
        return textValue ? (0, _operations.fillInputTextField)(rule.$input, String(textValue ?? "")) : hasFilledValue(rule)
      },
      [_enums.FIELD_TYPE.SELECT]: (rule, values) => {
        let selectValue = values?.[0];
        if (!selectValue) return hasFilledValue(rule);
        let selectElement = rule.$input;
        return "Country" === selectElement.id && rule.label?.trim().toLowerCase() === "country"
          ? (0, _operations.prefillUltiproCountry)(String(selectValue ?? ""))
          : "State" === selectElement.id && /(?:state|province)/i.test(rule.label ?? "")
            ? (0, _operations.fillUltiproStateProvinceField)(selectElement, String(selectValue ?? ""))
            : (0, _operations.fillSelectField)(selectElement, String(selectValue ?? ""))
      },
      [_enums.FIELD_TYPE.CHECKBOX]: (rule, values) => (0, _operations.fillCheckboxField)(rule, values),
      [_enums.FIELD_TYPE.MULTI_SELECT]: (rule, values) => (0, _operations.fillMultiSelectField)(rule, values),
      [_enums.FIELD_TYPE.DATE]: (rule, values) => {
        let dateValue = values?.[0];
        return dateValue ? (0, _operations.fillDateField)(rule.$input, String(dateValue ?? "")) : hasFilledValue(rule)
      }
    }
  }
  async extractFormRules() {
    let isContactEditorOpened = false,
      rules = await (0, _rules.extractRules)({
        beforeContactInformationExtraction: async() => {
          if (!(isContactEditorOpened = await (0, _operations.openUltiproContactInformationEditor)())) return;
          let normalizedCountry = (0, _answer2.normalizeUltiproCountry)(this.currentRunCountry),
            hasCommittedCountry = !!normalizedCountry
              && this.preserveCommittedRegularFieldsForCurrentRun
              && Array.from(document.querySelectorAll("select#Country"))
                .some(countrySelect => !(0, _rules.isElementHidden)(countrySelect) && (0, _operations.hasMeaningfulControlValue)(countrySelect));
          normalizedCountry && !hasCommittedCountry
            ? await (0, _operations.prefillUltiproCountry)(normalizedCountry)
            : normalizedCountry && hasCommittedCountry && console.info("[Ultipro][RepeatFill] preserved committed Country")
        },
        afterQuestionExtraction: async() => {
          isContactEditorOpened && await (0, _operations.cancelUltiproContactInformationEditor)()
        }
      });
    return rules.filter(rule => !isSkillsTextRule(rule))
  }
  getNewComboQuestionRules(previousRules, currentRules) {
    let newRules = super.getNewComboQuestionRules(previousRules, currentRules)
        .filter(rule => !isStateProvinceRule(rule) || !hasFilledValue(rule)),
      stateRule = currentRules.find(rule => isStateProvinceRule(rule) && !hasFilledValue(rule));
    return !stateRule || newRules.includes(stateRule)
      ? newRules
      : (console.info(
        "[Ultipro][State / Province] queued for dynamic re-crawl",
        { optionCount: stateRule.$input?.options?.length ?? 0 }
      ),
        [...newRules, stateRule])
  }
  getSiteName() {
    return "ultipro"
  }
  async runPreFillForm() {
    this.currentRunCountry = "";
    let autofillInfo = await (0, _autofillInfo.useAutofillInfoStore).getState().fetchAutofillInfo();
    this.currentRunCountry = (0, _autofillCountry.resolveAutofillCountry)(autofillInfo?.location?.country),
      this.preserveCommittedRegularFieldsForCurrentRun
        ? console.info("[Ultipro][RepeatFill] skipped hidden contact prefill copy")
        : await (0, _operations.fillVisibleContactFieldsFromHiddenPrefill)()
  }
  async getAutofillSnapshot() {
    let snapshot = await (0, _rules.getFormSnapshot)();
    return snapshot
  }
  async getSubmitSnapshot() {
    return await (0, _rules.getFormSnapshot)()
  }
  getSubmitButtonSelector() {
    return '//*[@id="OpportunityApply"]//ukg-button[@data-automation="btn-submit"]'
  }
  submitApplication() {
    let submitButtonXpath = '//*[@id="OpportunityApply"]//ukg-button[@data-automation="btn-submit"]',
      submitButton = (0, _xpath.getFirstOrderedNode)(submitButtonXpath);
    submitButton && submitButton?.click()
  }
  async doFillForm(fromAgent = false) {
    this.preserveCommittedRegularFieldsForCurrentRun = this.hasCompletedRegularFillRun,
      await this.initializeFillForm();
    let rules = await this.extractAndPrepareFormRules(),
      fillableRules = this.getFillableRulesForCurrentRun(rules);
    this.progressTracker.setFieldsRequiredStatus(fillableRules);
    let answerResult = await this.fetchFormAnswers(fillableRules, fromAgent);
    if ("string" == typeof answerResult) return answerResult;
    this.answer = (0, _answer2.formatAnswer)(this.answer, this.currentRunCountry);
    let initialRules = rules,
      resumeParserBaseline = !this.preserveCommittedRegularFieldsForCurrentRun && (0, _operations.hasSelectedUltiproResumeFile)()
        ? {
          initialSignature: (0, _operations.getUltiproResumeParserStateSignature)(),
          initialSavedRowsSignature: (0, _operations.getUltiproSavedExperienceRowsSignature)()
        }
        : null,
      resumeUploadResult = null;
    this.preserveCommittedRegularFieldsForCurrentRun
      ? console.info("[Ultipro][RepeatFill] skipped repeated resume upload")
      : false !== (resumeUploadResult = await this.handleResumeUpload())
        && (resumeUploadResult = await (0, _operations.waitForUltiproResumeParsingToFinish)(null === resumeUploadResult && resumeParserBaseline ? resumeParserBaseline : {}));
    let copiedContactFields = this.preserveCommittedRegularFieldsForCurrentRun
      ? []
      : await (0, _operations.fillVisibleContactFieldsFromHiddenPrefill)();
    copiedContactFields.length > 0 && await this.delay(800),
      rules = await this.extractAndPrepareFormRules(),
      this.progressTracker.setFieldsRequiredStatus(this.getFillableRulesForCurrentRun(rules));
    let postParseRules = this.getFillableRulesForCurrentRun(this.getNewComboQuestionRules(initialRules, rules));
    if (postParseRules.length > 0)
      try {
        await this.fetchAnswersForPostParseRules(postParseRules, fromAgent)
      } catch (error) {
        if (error instanceof _cancellation.CancelledError) throw error;
        console.error("[Ultipro] post-parse answer step failed:", error)
      }
    false !== resumeUploadResult
      ? await this.fillEducationAndEmployment(rules)
      : console.warn("[Ultipro] skipped structured experience fill because resume parser was not ready"),
      await this.fillRegularFields(rules),
      this.hasCompletedRegularFillRun = true,
      console.info(
        "[Ultipro] starting post-fill dynamic rule re-crawl",
        { ruleCount: rules.length }
      );
    let comboResult = await this.runComboQuestionAutofillIfNeeded(rules, fromAgent);
    return "string" == typeof comboResult
      ? comboResult
      : (rules = comboResult,
        await this.executeSiteSpecificSteps(rules),
        this.finalizeFillForm())
  }
  static {
    this.POST_PARSE_ANSWER_TIMEOUT_MS = 2e4
  }
  async fetchAnswersForPostParseRules(rules, fromAgent) {
    let timeoutId;
    let labels = rules.map(rule => rule.label);
    console.log("[Ultipro] post-parse answer request:", labels);
    let timeoutToken = Symbol("timeout"),
      timeoutPromise = new Promise(resolve => {
        timeoutId = setTimeout(() => resolve(timeoutToken), Ultipro.POST_PARSE_ANSWER_TIMEOUT_MS)
      }),
      answerRequest = this.requestFormAnswers(rules, fromAgent, { updateTimeTrace: false });
    answerRequest.catch(() => {});
    let response = await Promise.race([answerRequest, timeoutPromise]);
    timeoutId && clearTimeout(timeoutId),
      response && "object" == typeof response
        ? (console.log("[Ultipro] post-parse answer response:", Object.keys(response.regular ?? {})),
          this.mergeComboQuestionAnswer(response, rules))
        : console.warn(
          "[Ultipro] post-parse answer request degraded:",
          response === timeoutToken ? "timeout" : response ?? "empty"
        ),
      this.applyPostParseStateFallback(rules),
      this.answer = (0, _answer2.formatAnswer)(this.answer, this.currentRunCountry)
  }
  applyPostParseStateFallback(rules) {
    let stateAnswer = "string" == typeof this.answer?.state ? this.answer.state.trim() : "";
    if (stateAnswer)
      for (let rule of rules) {
        let label = rule.label;
        if (!label) continue;
        let lowerLabel = label.toLowerCase();
        (lowerLabel.includes("state") || lowerLabel.includes("province"))
          && (this.hasRegularAnswer(label) || (this.answer.regular = { ...this.answer.regular, [label]: stateAnswer }))
      }
  }
  hasRegularAnswer(label) {
    try {
      return (0, _answer.findValueInRecord)(label, this.answer.regular),
        true
    } catch {
      return false
    }
  }
  async fillRegularFields(rules) {
    this.applyPostParseStateFallback(rules.filter(isStateProvinceRule));
    let regularRules = rules.filter(rule => !rule.__ultiproDialogSection && !isSkillsTextRule(rule)),
      fillableRules = this.getFillableRulesForCurrentRun(regularRules);
    this.preserveCommittedRegularFieldsForCurrentRun
      && console.info("[Ultipro][RepeatFill] preserved committed regular fields", {
        candidateCount: regularRules.length,
        skippedCount: regularRules.length - fillableRules.length,
        fillCount: fillableRules.length
      }),
      await super.fillRegularFields(fillableRules)
  }
  async filterNewComboQuestionRules(rules) {
    return this.getFillableRulesForCurrentRun(rules)
  }
  getFillableRulesForCurrentRun(rules) {
    return this.preserveCommittedRegularFieldsForCurrentRun
      ? rules.filter(rule => !isRegularFieldRule(rule) || !hasFilledValue(rule))
      : rules
  }
  async handleResumeUpload() {
    if (!(0, _operations.hasResumeUploadInput)()) return null;
    if (this.progressTracker.updateFieldRequiredStatus({ label: "Resume/CV", required: true }),
      this.disableUploadResume)
      return this.progressTracker.updateMissedProgress("Resume/CV"), null;
    let uploadResult = null;
    return this.taskQueue.add(async() => {
      let isUploaded = await (0, _operations.uploadResume)(
        this.resumeInfo,
        this.progressTracker.updateFieldRequiredStatus,
        this.progressTracker.updateFilledProgress
      );
      isUploaded || this.progressTracker.updateMissedProgress("Resume/CV"),
        uploadResult = isUploaded
    }),
      await this.taskQueue.run(),
      uploadResult
  }
  async fillEducationAndEmployment(rules) {
    let educationRule = rules.find(rule => rule.type === _enums.FIELD_TYPE.EDUCATION),
      employmentRule = rules.find(rule => rule.type === _enums.FIELD_TYPE.EMPLOYMENT);
    Array.isArray(this.answer.workExperience)
      && (employmentRule || 0 === this.answer.workExperience.length)
      && await this.fillEmploymentSection(employmentRule),
      Array.isArray(this.answer.education)
        && (educationRule || 0 === this.answer.education.length)
        && await this.fillEducationSection(educationRule)
  }
  async fillEmploymentSection(employmentRule) {
    let section = (0, _rules.getUltiproVisibleSection)("employment");
    if (!section) return;
    let addButton = employmentRule?.$input ?? null,
      workExperiences = this.answer.workExperience,
      sectionReporter = (0, _sectionResults.createSequentialSectionResultReporter)(
        "employment",
        this.progressTracker,
        "Employment"
      ),
      targetLabels = workExperiences.map(experience => getEmploymentEntryLabel(experience)),
      reconcileResult = await removeUltiproSavedEntriesOutsideFillV2(section, targetLabels, () => this.delay(100));
    if (console.info(`[Ultipro] reconciled Employment rows to fill-v2: targetCount=${workExperiences.length}; removedCount=${reconcileResult.removed}; ready=${reconcileResult.ready}`),
      !reconcileResult.ready) {
      console.warn(
        "[Ultipro] skipped Employment fill because parser rows could not be reconciled",
        { targetCount: workExperiences.length }
      ),
        this.progressTracker.updateMissedProgress("Employment");
      return
    }
    let savedLabels = collectSavedEntryLabels(section),
      isReviewCopy = (0, _rules.isUltiproReviewCopyLayout)(section),
      reviewEditors = isReviewCopy ? getSavedEntryRows(section) : [],
      canReuseExistingEditor = 0 === savedLabels.length;
    for (let[index, experience]of workExperiences.entries()) {
      let focusContext = { type: "employment", index: index, reporter: sectionReporter, focusLabels: [] };
      if (this.progressTracker.updateSectionResult) {
        let recordReporter = (0, _answer.createSectionResultReporter)("employment", sectionReporter.forRecord(index, []));
        recordReporter.ensureRow(0, toSectionRowRecord(experience)),
          recordReporter.emit()
      }
      let entryLabel = getEmploymentEntryLabel(experience),
        retainedEditor = takeMatchingEditor(reviewEditors, entryLabel);
      if (retainedEditor) {
        console.info(
          "[Ultipro] filling retained Employment review editor",
          { remainingReviewEditors: reviewEditors.length }
        ),
          await this.fillEduOrExpFields(section, retainedEditor, experience, focusContext),
          await this.saveEduOrExpEditor(section),
          registerRecordFocus(focusContext, retainedEditor);
        continue
      }
      if (!isReviewCopy && savedLabels.includes(entryLabel)) {
        registerRecordFocus(focusContext, findSavedRowForIndex(section, targetLabels, index));
        continue
      }
      let editor = await this.openEduOrExpEditor(section, addButton, canReuseExistingEditor);
      if (canReuseExistingEditor = false, !editor) {
        sectionReporter.markRecordMissed(index),
          console.warn("[Ultipro] skipped Employment row because no individual editor was available"),
          this.progressTracker.updateMissedProgress("Employment");
        return
      }
      await this.fillEduOrExpFields(section, editor, experience, focusContext),
        await this.saveEduOrExpEditor(section),
        registerRecordFocus(
          focusContext,
          isReviewCopy ? editor : findSavedRowForIndex(section, targetLabels, index)
        ),
        savedLabels.push(entryLabel)
    }
    let finalRowCount = getSavedEntryRows(section).length;
    if (finalRowCount !== workExperiences.length) {
      console.warn(
        "[Ultipro] Employment row count does not match fill-v2",
        { targetCount: workExperiences.length, finalCount: finalRowCount }
      ),
        this.progressTracker.updateMissedProgress("Employment");
      return
    }
    this.progressTracker.updateFilledProgress("Employment");
    let cancelButton = section.querySelector('button[data-automation="cancel-button"]');
    cancelButton?.click(), await this.delay(300)
  }
  async fillEducationSection(educationRule) {
    let section = (0, _rules.getUltiproVisibleSection)("education");
    if (!section) return;
    let addButton = educationRule?.$input ?? null,
      educations = this.answer.education,
      sectionReporter = (0, _sectionResults.createSequentialSectionResultReporter)(
        "education",
        this.progressTracker,
        "Education"
      ),
      targetLabels = educations.map(education => getEducationEntryLabel(education)),
      reconcileResult = await removeUltiproSavedEntriesOutsideFillV2(section, targetLabels, () => this.delay(100));
    if (console.log("[Ultipro] reconciled Education rows to fill-v2", {
      targetCount: educations.length,
      removedCount: reconcileResult.removed,
      ready: reconcileResult.ready
    }),
      !reconcileResult.ready) {
      console.warn(
        "[Ultipro] skipped Education fill because parser rows could not be reconciled",
        { targetCount: educations.length }
      ),
        this.progressTracker.updateMissedProgress("Education");
      return
    }
    let savedLabels = collectSavedEntryLabels(section),
      isReviewCopy = (0, _rules.isUltiproReviewCopyLayout)(section),
      reviewEditors = isReviewCopy ? getSavedEntryRows(section) : [],
      canReuseExistingEditor = 0 === savedLabels.length;
    for (let[index, education]of educations.entries()) {
      let focusContext = { type: "education", index: index, reporter: sectionReporter, focusLabels: [] };
      if (this.progressTracker.updateSectionResult) {
        let recordReporter = (0, _answer.createSectionResultReporter)("education", sectionReporter.forRecord(index, []));
        recordReporter.ensureRow(0, toSectionRowRecord(education)),
          recordReporter.emit()
      }
      let entryLabel = getEducationEntryLabel(education),
        retainedEditor = takeMatchingEditor(reviewEditors, entryLabel);
      if (retainedEditor) {
        console.info(
          "[Ultipro] filling retained Education review editor",
          { remainingReviewEditors: reviewEditors.length }
        ),
          await this.fillEduOrExpFields(section, retainedEditor, education, focusContext),
          await this.saveEduOrExpEditor(section),
          registerRecordFocus(focusContext, retainedEditor);
        continue
      }
      if (!isReviewCopy && entryLabel && savedLabels.includes(entryLabel)) {
        registerRecordFocus(focusContext, findSavedRowForIndex(section, targetLabels, index));
        continue
      }
      let editor = await this.openEduOrExpEditor(section, addButton, canReuseExistingEditor);
      if (canReuseExistingEditor = false, !editor) {
        sectionReporter.markRecordMissed(index),
          console.warn("[Ultipro] skipped Education row because no individual editor was available"),
          this.progressTracker.updateMissedProgress("Education");
        return
      }
      await this.fillEduOrExpFields(section, editor, education, focusContext),
        await this.saveEduOrExpEditor(section),
        registerRecordFocus(
          focusContext,
          isReviewCopy ? editor : findSavedRowForIndex(section, targetLabels, index)
        ),
        savedLabels.push(entryLabel)
    }
    let finalRowCount = getSavedEntryRows(section).length;
    if (finalRowCount !== educations.length) {
      console.warn(
        "[Ultipro] Education row count does not match fill-v2",
        { targetCount: educations.length, finalCount: finalRowCount }
      ),
        this.progressTracker.updateMissedProgress("Education");
      return
    }
    this.progressTracker.updateFilledProgress("Education");
    let cancelButton = section.querySelector('button[data-automation="cancel-button"]');
    cancelButton?.click(), await this.delay(300)
  }
  async openEduOrExpEditor(section, fallbackAddButton, canReuseExistingEditor) {
    let existingEditors = (0, _rules.getUltiproSectionEditors)(section),
      isReviewCopy = (0, _rules.isUltiproReviewCopyLayout)(section);
    if (isReviewCopy && canReuseExistingEditor) {
      let existingEditor = (0, _rules.getUltiproSectionEditor)(section);
      if (console.info(
        "[Ultipro] selected existing structured editor",
        { editorCount: existingEditors.length, selected: !!existingEditor }
      ),
        existingEditor)
        return existingEditor;
      console.info(
        "[Ultipro] no reusable review editor; adding structured row",
        { editorCount: existingEditors.length }
      )
    }
    let addButton = section.querySelector("button[data-automation='primary-action-button']") ?? fallbackAddButton;
    if (!addButton) return null;
    addButton.click();
    let deadline = Date.now() + 3e3;
    for (; Date.now() < deadline;) {
      let newEditor = (0, _rules.getUltiproSectionEditor)(section, existingEditors);
      if (newEditor)
        return console.info("[Ultipro] selected newly added structured editor", {
          editorCountBefore: existingEditors.length,
          editorCountAfter: (0, _rules.getUltiproSectionEditors)(section).length
        }),
          newEditor;
      await this.delay(50)
    }
    return console.warn(
      "[Ultipro] no individual editor appeared after Add",
      { editorCountBefore: existingEditors.length }
    ),
      null
  }
  async saveEduOrExpEditor(section) {
    let saveButton = section.querySelector('button[data-automation="save-button"]');
    saveButton && (saveButton.click(), await this.delay(2200))
  }
  async fillEduOrExpFields(section, editor, entry, focusContext) {
    let formGroups = editor.querySelectorAll("div.form-group"),
      leafFormGroups = Array.from(formGroups).filter(group => !group.querySelector("div.form-group")),
      isReviewCopy = (0, _rules.isUltiproReviewCopyLayout)(section),
      sectionEditors = isReviewCopy ? (0, _rules.getUltiproSectionEditors)(section) : [];
    console.info(`[Ultipro] filling structured editor: reviewCopy=${isReviewCopy}; editorIndex=${sectionEditors.indexOf(editor)}; editorCount=${sectionEditors.length}; fieldCount=${leafFormGroups.length}`);
    let fieldRules = [],
      recordReporter = focusContext && this.progressTracker.updateSectionResult
        ? (0, _answer.createSectionResultReporter)(
          focusContext.type,
          focusContext.reporter.forRecord(
            focusContext.index,
            [{ label: focusContext.type, children: fieldRules }]
          )
        )
        : undefined,
      row = recordReporter?.ensureRow(0, toSectionRowRecord(entry));
    for (let formGroup of (recordReporter?.emit(), leafFormGroups)) {
      let isFilled;
      let rule = this.extractRuleFromGroup(formGroup);
      if (!rule) continue;
      fieldRules.push(rule),
        focusContext?.focusLabels.push(rule.label);
      let value = (0, _answer2.getValueForEduExpField)(rule.label, entry, { $input: rule.$input });
      try {
        if (rule.type === _enums.FIELD_TYPE.SELECT) {
          let selectInput = rule.$input;
          selectInput?.tagName === "INPUT" && "combobox" === selectInput.getAttribute("role")
            ? (isFilled = await (0, _operations.fillUltiproTypeaheadField)(selectInput, value),
              await this.delay(50))
            : (isFilled = await (0, _operations.fillSelectField)(rule.$input, value),
              await this.delay(200))
        } else
          rule.type === _enums.FIELD_TYPE.TEXT
            && (isFilled = await (0, _operations.fillInputTextField)(rule.$input, value),
              await this.delay(50));
        row && recordReporter?.updateField(
          row,
          rule.label,
          value || undefined,
          true === isFilled && value ? "filled" : "missed"
        )
      } catch (error) {
        throw row
          && recordReporter?.updateField(
            row,
            rule.label,
            value || undefined,
            _cancellation.SkippedError && error instanceof _cancellation.SkippedError ? "skipped" : "missed"
          ),
          error
      } finally {
        recordReporter?.emit()
      }
    }
  }
  extractRuleFromGroup(formGroup) {
    return (0, _rules.extractExpAndEduRuleFromElement)(formGroup)
  }
  async executeSiteSpecificSteps(rules) {
    let profileSkills = normalizeSkillList(this.answer.skills);
    profileSkills.length > 0
      && (console.info(
        "[Ultipro][Skills] selected answer source",
        { source: "profile_data", profileSkillCount: profileSkills.length }
      ),
        this.taskQueue.add(() => (0, _operations.fillSkills)(profileSkills, this.progressTracker.updateFilledProgress)));
    let behaviorsRule = rules.find(rule => "Behaviors" === rule.label && rule.type === _enums.FIELD_TYPE.MULTI_SELECT);
    behaviorsRule
      && this.answer.regular.Behaviors
      && this.taskQueue.add(async() => {
        await (0, _operations.fillBehaviorsAndMotivations)(behaviorsRule, this.answer.regular.Behaviors),
          this.progressTracker.updateFilledProgress("Behaviors")
      });
    let motivationsRule = rules.find(rule => "Motivations" === rule.label && rule.type === _enums.FIELD_TYPE.MULTI_SELECT);
    motivationsRule
      && this.answer.regular.Motivations
      && this.taskQueue.add(async() => {
        await (0, _operations.fillBehaviorsAndMotivations)(
          motivationsRule,
          this.answer.regular.Motivations
        ),
          this.progressTracker.updateFilledProgress("Motivations")
      });
    let certificationRules = rules.filter(rule => "certifications" === rule.__ultiproDialogSection);
    certificationRules.length > 0
      && this.taskQueue.add(() => (0, _operations.fillCertifications)(
        certificationRules,
        this.answer.regular,
        this.progressTracker.updateFilledProgress,
        this.progressTracker.updateMissedProgress
      ));
    let linkRules = rules.filter(rule => "links" === rule.__ultiproDialogSection);
    linkRules.length > 0
      && this.taskQueue.add(() => (0, _operations.fillLicenses)(
        linkRules,
        this.answer.regular,
        this.progressTracker.updateFilledProgress,
        this.progressTracker.updateMissedProgress
      )),
      this.answer.regular.Race && this.taskQueue.add(() => (0, _operations.fillRace)(this.answer.regular.Race)),
      await this.taskQueue.run(),
      await this.fillCoverLetterFields(),
      await this.bindSubmitButtonTracking(rules)
  }
  async delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms))
  }
  constructor(...args) {
    super(...args),
      this.hasComboQuestions = true,
      this.currentRunCountry = "",
      this.hasCompletedRegularFillRun = false,
      this.preserveCommittedRegularFieldsForCurrentRun = false
  }
}
function collectSavedEntryLabels(section) {
  return getSavedEntryRows(section).map(getSavedEntryLabel).filter(label => !!label)
}
function getSavedEntryRows(section) {
  let list = section.querySelector("ul.listtype");
  if (!list) {
    let panelItems = Array.from(section.querySelectorAll("[data-automation='work-experience-item'], [data-automation='education-panel'], [data-automation='panel-list-item']"));
    return Array.from(new Set(panelItems.map(item => item.closest("[data-automation='panel-list-item']") ?? item)))
  }
  return Array.from(list.querySelectorAll("li.row, li[data-automation='panel-list-item']"))
}
function findSavedRowForIndex(section, targetLabels, index) {
  let targetLabel = targetLabels[index] ?? "",
    occurrenceIndex = targetLabels.slice(0, index).filter(label => label === targetLabel).length,
    rows = getSavedEntryRows(section);
  return targetLabel ? rows.filter(row => getSavedEntryLabel(row) === targetLabel)[occurrenceIndex] ?? null : rows[index] ?? null
}
function registerRecordFocus(focusContext, rowElement) {
  if (!rowElement) {
    focusContext.reporter.clearRecordFocus(focusContext.index),
      console.debug(
        "[Ultipro][section-focus] stable row unavailable",
        { type: focusContext.type, index: focusContext.index }
      );
    return
  }
  let focusChildren = Array.from(new Set(focusContext.focusLabels))
    .map(label => ({
      label: label,
      required: false,
      type: _enums.FIELD_TYPE.TEXT,
      $input: rowElement,
      $label: rowElement
    }));
  focusContext.reporter.setRecordFocus(focusContext.index, {
    label: focusContext.type,
    required: false,
    type: "education" === focusContext.type ? _enums.FIELD_TYPE.EDUCATION : _enums.FIELD_TYPE.EMPLOYMENT,
    $input: rowElement,
    children: focusChildren,
    options: []
  }),
    console.debug("[Ultipro][section-focus] stable row registered", {
      type: focusContext.type,
      index: focusContext.index,
      fieldCount: focusChildren.length
    })
}
function getSavedEntryLabel(row) {
  let heading = row.querySelector("strong")?.textContent;
  if (heading) return normalizeEntryLabel(heading);
  let fieldValues = new Map;
  for (let group of Array.from(row.querySelectorAll("div.form-group"))) {
    let label = (group.querySelector("label")?.textContent ?? "").replace(/\*/g, "").trim().toLowerCase();
    if (!label) continue;
    let control = group.querySelector("input, textarea, select"),
      value = control?.value?.trim() ?? "";
    fieldValues.set(label, value)
  }
  let jobTitle = fieldValues.get("job title") ?? "",
    company = fieldValues.get("company / organization") ?? "";
  return jobTitle || company
    ? normalizeEntryLabel([jobTitle, company].filter(Boolean).join(", "))
    : normalizeEntryLabel(fieldValues.get("school name") ?? "")
}
function takeMatchingEditor(editors, label) {
  let matchIndex = editors.findIndex(editor => getSavedEntryLabel(editor) === label);
  return matchIndex < 0 ? null : editors.splice(matchIndex, 1)[0] ?? null
}
function toNormalizedText(value) {
  let firstValue = Array.isArray(value) ? value[0] : value;
  return firstValue?.toString().trim().toLowerCase() ?? ""
}
function getEmploymentEntryLabel(experience) {
  return normalizeEntryLabel([toNormalizedText(experience["Job Title"]), toNormalizedText(experience["Company / Organization"])].join(", "))
}
function getEducationEntryLabel(education) {
  return normalizeEntryLabel(toNormalizedText(education["School Name"]))
}
function normalizeEntryLabel(label) {
  let normalized = label.trim().toLowerCase().replace(/\s+/g, " ").replace(/\s*,\s*/g, ", ");
  return normalized.replace(/[,\s]/g, "") ? normalized : ""
}
async function removeUltiproSavedEntriesOutsideFillV2(section, targetLabels, wait = () => new Promise(resolve => setTimeout(resolve, 300))) {
  let normalizedTargets = targetLabels.map(normalizeEntryLabel).filter(Boolean),
    removedCount = 0;
  console.info("[Ultipro] reconciling parser rows", {
    targetCount: normalizedTargets.length,
    currentRowCount: getSavedEntryRows(section).length
  });
  for (let attempt = 0; attempt < 100; attempt += 1) {
    let remainingCounts = new Map;
    for (let label of normalizedTargets)
      remainingCounts.set(label, (remainingCounts.get(label) ?? 0) + 1);
    let rows = getSavedEntryRows(section), extraRows = [];
    for (let row of rows) {
      let rowLabel = getSavedEntryLabel(row),
        remaining = remainingCounts.get(rowLabel) ?? 0;
      rowLabel && remaining > 0 ? remainingCounts.set(rowLabel, remaining - 1) : extraRows.push(row)
    }
    if (0 === extraRows.length) return { removed: removedCount, ready: true };
    let lastExtraRow = extraRows[extraRows.length - 1],
      removeButton = lastExtraRow.querySelector("button[data-automation='remove-button'], button[data-automation='delete-button']");
    if (!removeButton || removeButton.disabled) break;
    let rowCountBefore = rows.length;
    removeButton.click();
    let deadline = Date.now() + 3e3;
    for (; getSavedEntryRows(section).length >= rowCountBefore && Date.now() < deadline;) await wait();
    if (getSavedEntryRows(section).length >= rowCountBefore) break;
    removedCount += 1
  }
  return { removed: removedCount, ready: false }
}
function hasFilledValue(rule) {
  if (rule.type === _enums.FIELD_TYPE.CHECKBOX) {
    let checkboxes = Array.isArray(rule.$checkboxs) ? rule.$checkboxs : [];
    if (checkboxes.length > 0) return checkboxes.some(checkbox => checkbox.checked);
    let singleCheckbox = rule.$input;
    return singleCheckbox?.checked === true
  }
  let input = rule.$input;
  if (!input) return false;
  if (rule.type === _enums.FIELD_TYPE.DATE && "UKG-DATE-INPUT-TEXT" === input.tagName) {
    let dateParts = ["Month", "Day", "Year"].map(part => input.querySelector(`input[aria-label="${part}"]`)?.value);
    return dateParts.every(partValue => !!partValue?.trim())
  }
  return (0, _operations.hasMeaningfulControlValue)(input)
}
function isRegularFieldRule(rule) {
  return !(rule.__ultiproDialogSection || isSkillsTextRule(rule))
    && (rule.type === _enums.FIELD_TYPE.TEXT
      || rule.type === _enums.FIELD_TYPE.SELECT
      || rule.type === _enums.FIELD_TYPE.CHECKBOX
      || rule.type === _enums.FIELD_TYPE.DATE)
}
function isStateProvinceRule(rule) {
  let input = rule.$input;
  return rule.type === _enums.FIELD_TYPE.SELECT && input?.id === "State" && /(?:state|province)/i.test(rule.label ?? "")
}
function isSkillsTextRule(rule) {
  return rule.type === _enums.FIELD_TYPE.TEXT && rule.label?.trim().toLowerCase() === "skills"
}
function normalizeSkillList(skills) {
  return Array.isArray(skills) ? skills.map(skill => String(skill ?? "").trim()).filter(skill => skill.length > 0) : []
}

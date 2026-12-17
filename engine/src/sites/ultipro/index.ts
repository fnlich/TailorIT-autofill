import { createSequentialSectionResultReporter } from "../../fill/methods/section-results";
import { resolveAutofillCountry } from "../../fill/shared/autofill-country";
import { findValueInRecord, createSectionResultReporter, descriptionPlan } from "../../fill/methods/answer";
import { CancelledError, SkippedError } from "../../fill/methods/cancellation";
import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNode } from "../../core/xpath";
import { useAutofillInfoStore } from "../../store/autofill-info";
import { normalizeUltiproCountry, formatAnswer, getValueForEduExpField } from "./answer";
import { fillInputTextField, prefillUltiproCountry, fillUltiproStateProvinceField, fillSelectField, fillCheckboxField, fillMultiSelectField, fillDateField, openUltiproContactInformationEditor, hasMeaningfulControlValue, cancelUltiproContactInformationEditor, fillVisibleContactFieldsFromHiddenPrefill, hasSelectedUltiproResumeFile, getUltiproResumeParserStateSignature, getUltiproSavedExperienceRowsSignature, waitForUltiproResumeParsingToFinish, hasResumeUploadInput, uploadResume, fillUltiproTypeaheadField, fillSkills, fillBehaviorsAndMotivations, fillCertifications, fillLicenses, fillRace } from "./operations";
import { extractRules, isElementHidden, getFormSnapshot, getUltiproVisibleSection, isUltiproReviewCopyLayout, getUltiproSectionEditors, getUltiproSectionEditor, extractExpAndEduRuleFromElement } from "./rules";
import { SUBMIT_BUTTON_XPATH } from "../../constants/sites/ultipro";
function toSectionRowRecord(record) {
  return {
    ...record,
    School: record["School Name"] ?? record.School,
    Company: record["Company / Organization"] ?? record.Company
  };
}
export class Ultipro extends BaseFiller {
  declare static POST_PARSE_ANSWER_TIMEOUT_MS: any;
  declare currentRunCountry: any;
  declare disableUploadResume: any;
  declare hasCompletedRegularFillRun: any;
  declare preserveCommittedRegularFieldsForCurrentRun: any;
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: (rule, values) => {
        const textValue = values?.[0];
        return textValue ? fillInputTextField(rule.$input, String(textValue ?? "")) : hasFilledValue(rule);
      },
      [FIELD_TYPE.SELECT]: (rule, values) => {
        const selectValue = values?.[0];
        if (!selectValue) return hasFilledValue(rule);
        const selectElement = rule.$input;
        return selectElement.id === "Country" && rule.label?.trim().toLowerCase() === "country" ? prefillUltiproCountry(String(selectValue ?? "")) : selectElement.id === "State" && /(?:state|province)/i.test(rule.label ?? "") ? fillUltiproStateProvinceField(selectElement, String(selectValue ?? "")) : fillSelectField(selectElement, String(selectValue ?? ""));
      },
      [FIELD_TYPE.CHECKBOX]: (rule, values) => fillCheckboxField(rule, values),
      [FIELD_TYPE.MULTI_SELECT]: (rule, values) => fillMultiSelectField(rule, values),
      [FIELD_TYPE.DATE]: (rule, values) => {
        const dateValue = values?.[0];
        return dateValue ? fillDateField(rule.$input, String(dateValue ?? "")) : hasFilledValue(rule);
      }
    };
  }
  async extractFormRules() {
    let isContactEditorOpened = false;
    const rules = await extractRules({
      beforeContactInformationExtraction: async () => {
        if (!(isContactEditorOpened = await openUltiproContactInformationEditor())) return;
        const normalizedCountry = normalizeUltiproCountry(this.currentRunCountry);
        const hasCommittedCountry = !!normalizedCountry && this.preserveCommittedRegularFieldsForCurrentRun && Array.from(document.querySelectorAll("select#Country")).some(countrySelect => !isElementHidden(countrySelect) && hasMeaningfulControlValue(countrySelect));
        if (normalizedCountry && !hasCommittedCountry) await prefillUltiproCountry(normalizedCountry);else if (normalizedCountry && hasCommittedCountry) console.info("[Ultipro][RepeatFill] preserved committed Country");
      },
      afterQuestionExtraction: async () => {
        if (isContactEditorOpened) await cancelUltiproContactInformationEditor();
      }
    });
    return rules.filter(rule => !isSkillsTextRule(rule));
  }
  getNewComboQuestionRules(previousRules, currentRules) {
    const newRules = super.getNewComboQuestionRules(previousRules, currentRules).filter(rule => !isStateProvinceRule(rule) || !hasFilledValue(rule));
    const stateRule = currentRules.find(rule => isStateProvinceRule(rule) && !hasFilledValue(rule));
    return !stateRule || newRules.includes(stateRule) ? newRules : (console.info("[Ultipro][State / Province] queued for dynamic re-crawl", {
      optionCount: stateRule.$input?.options?.length ?? 0
    }), [...newRules, stateRule]);
  }
  getSiteName() {
    return "ultipro";
  }
  async runPreFillForm() {
    this.currentRunCountry = "";
    const autofillInfo = await useAutofillInfoStore.getState().fetchAutofillInfo();
    this.currentRunCountry = resolveAutofillCountry(autofillInfo?.location?.country);
    if (this.preserveCommittedRegularFieldsForCurrentRun) console.info("[Ultipro][RepeatFill] skipped hidden contact prefill copy");else await fillVisibleContactFieldsFromHiddenPrefill();
  }
  async getAutofillSnapshot() {
    const snapshot = await getFormSnapshot();
    return snapshot;
  }
  async getSubmitSnapshot() {
    return await getFormSnapshot();
  }
  getSubmitButtonSelector() {
    return '//*[@id="OpportunityApply"]//ukg-button[@data-automation="btn-submit"]';
  }
  submitApplication() {
    const submitButton = getFirstOrderedNode(SUBMIT_BUTTON_XPATH) as HTMLButtonElement;
    if (submitButton) submitButton?.click();
  }
  async doFillForm(fromAgent = false) {
    this.preserveCommittedRegularFieldsForCurrentRun = this.hasCompletedRegularFillRun;
    await this.initializeFillForm();
    let rules = await this.extractAndPrepareFormRules();
    const fillableRules = this.getFillableRulesForCurrentRun(rules);
    this.progressTracker.setFieldsRequiredStatus(fillableRules);
    const answerResult = await this.fetchFormAnswers(fillableRules, fromAgent);
    if (typeof answerResult === "string") return answerResult;
    this.answer = formatAnswer(this.answer, this.currentRunCountry);
    const initialRules = rules;
    const resumeParserBaseline = !this.preserveCommittedRegularFieldsForCurrentRun && hasSelectedUltiproResumeFile() ? {
      initialSignature: getUltiproResumeParserStateSignature(),
      initialSavedRowsSignature: getUltiproSavedExperienceRowsSignature()
    } : null;
    let resumeUploadResult = null;
    if (this.preserveCommittedRegularFieldsForCurrentRun) console.info("[Ultipro][RepeatFill] skipped repeated resume upload");else if ((resumeUploadResult = await this.handleResumeUpload()) !== false) resumeUploadResult = await waitForUltiproResumeParsingToFinish(resumeUploadResult === null && resumeParserBaseline ? resumeParserBaseline : {});
    const copiedContactFields = this.preserveCommittedRegularFieldsForCurrentRun ? [] : await fillVisibleContactFieldsFromHiddenPrefill();
    if (copiedContactFields.length > 0) await this.delay(800);
    rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(this.getFillableRulesForCurrentRun(rules));
    const postParseRules = this.getFillableRulesForCurrentRun(this.getNewComboQuestionRules(initialRules, rules));
    if (postParseRules.length > 0) try {
      await this.fetchAnswersForPostParseRules(postParseRules, fromAgent);
    } catch (error) {
      if (error instanceof CancelledError) throw error;
      console.error("[Ultipro] post-parse answer step failed:", error);
    }
    if (resumeUploadResult !== false) await this.fillEducationAndEmployment(rules);else console.warn("[Ultipro] skipped structured experience fill because resume parser was not ready");
    await this.fillRegularFields(rules);
    this.hasCompletedRegularFillRun = true;
    console.info("[Ultipro] starting post-fill dynamic rule re-crawl", {
      ruleCount: rules.length
    });
    const comboResult = await this.runComboQuestionAutofillIfNeeded(rules, fromAgent);
    return typeof comboResult === "string" ? comboResult : (rules = comboResult, await this.executeSiteSpecificSteps(rules), this.finalizeFillForm());
  }
  static {
    this.POST_PARSE_ANSWER_TIMEOUT_MS = 20000;
  }
  async fetchAnswersForPostParseRules(rules, fromAgent) {
    let timeoutId;
    const labels = rules.map(rule => rule.label);
    console.log("[Ultipro] post-parse answer request:", labels);
    const timeoutToken = Symbol("timeout");
    const timeoutPromise = new Promise(resolve => {
      timeoutId = setTimeout(() => resolve(timeoutToken), Ultipro.POST_PARSE_ANSWER_TIMEOUT_MS);
    });
    const answerRequest = this.requestFormAnswers(rules, fromAgent, {
      updateTimeTrace: false
    });
    answerRequest.catch(() => {});
    const response = await Promise.race([answerRequest, timeoutPromise]);
    if (timeoutId) clearTimeout(timeoutId);
    if (response && typeof response === "object") {
      console.log("[Ultipro] post-parse answer response:", Object.keys(response.regular ?? {}));
      this.mergeComboQuestionAnswer(response, rules);
    } else console.warn("[Ultipro] post-parse answer request degraded:", response === timeoutToken ? "timeout" : response ?? "empty");
    this.applyPostParseStateFallback(rules);
    this.answer = formatAnswer(this.answer, this.currentRunCountry);
  }
  applyPostParseStateFallback(rules) {
    const stateAnswer = typeof this.answer?.state === "string" ? this.answer.state.trim() : "";
    if (stateAnswer) for (const rule of rules) {
      const label = rule.label;
      if (!label) continue;
      const lowerLabel = label.toLowerCase();
      if (lowerLabel.includes("state") || lowerLabel.includes("province")) if (!this.hasRegularAnswer(label)) this.answer.regular = {
        ...this.answer.regular,
        [label]: stateAnswer
      };
    }
  }
  hasRegularAnswer(label) {
    try {
      findValueInRecord(label, this.answer.regular);
      return true;
    } catch {
      return false;
    }
  }
  async fillRegularFields(rules) {
    this.applyPostParseStateFallback(rules.filter(isStateProvinceRule));
    const regularRules = rules.filter(rule => !rule.__ultiproDialogSection && !isSkillsTextRule(rule));
    const fillableRules = this.getFillableRulesForCurrentRun(regularRules);
    if (this.preserveCommittedRegularFieldsForCurrentRun) console.info("[Ultipro][RepeatFill] preserved committed regular fields", {
      candidateCount: regularRules.length,
      skippedCount: regularRules.length - fillableRules.length,
      fillCount: fillableRules.length
    });
    await super.fillRegularFields(fillableRules);
  }
  async filterNewComboQuestionRules(rules) {
    return this.getFillableRulesForCurrentRun(rules);
  }
  getFillableRulesForCurrentRun(rules) {
    return this.preserveCommittedRegularFieldsForCurrentRun ? rules.filter(rule => !isRegularFieldRule(rule) || !hasFilledValue(rule)) : rules;
  }
  async handleResumeUpload() {
    if (!hasResumeUploadInput()) return null;
    this.progressTracker.updateFieldRequiredStatus({
      label: "Resume/CV",
      required: true
    });
    if (this.disableUploadResume) {
      this.progressTracker.updateMissedProgress("Resume/CV");
      return null;
    }
    let uploadResult = null;
    this.taskQueue.add(async () => {
      const isUploaded = await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
      if (!isUploaded) this.progressTracker.updateMissedProgress("Resume/CV");
      uploadResult = isUploaded;
    });
    await this.taskQueue.run();
    return uploadResult;
  }
  async fillEducationAndEmployment(rules) {
    const educationRule = rules.find(rule => rule.type === FIELD_TYPE.EDUCATION);
    const employmentRule = rules.find(rule => rule.type === FIELD_TYPE.EMPLOYMENT);
    if (Array.isArray(this.answer.workExperience) && (employmentRule || this.answer.workExperience.length === 0)) await this.fillEmploymentSection(employmentRule);
    if (Array.isArray(this.answer.education) && (educationRule || this.answer.education.length === 0)) await this.fillEducationSection(educationRule);
  }
  async fillEmploymentSection(employmentRule) {
    const section = getUltiproVisibleSection("employment");
    if (!section) return;
    const addButton = employmentRule?.$input ?? null;
    const workExperiences = this.answer.workExperience;
    const sectionReporter = createSequentialSectionResultReporter("employment", this.progressTracker, "Employment");
    const targetLabels = workExperiences.map(experience => getEmploymentEntryLabel(experience));
    const reconcileResult = await removeUltiproSavedEntriesOutsideFillV2(section, targetLabels, () => this.delay(100));
    console.info(`[Ultipro] reconciled Employment rows to fill-v2: targetCount=${workExperiences.length}; removedCount=${reconcileResult.removed}; ready=${reconcileResult.ready}`);
    if (!reconcileResult.ready) {
      console.warn("[Ultipro] skipped Employment fill because parser rows could not be reconciled", {
        targetCount: workExperiences.length
      });
      this.progressTracker.updateMissedProgress("Employment");
      return;
    }
    const savedLabels = collectSavedEntryLabels(section);
    const isReviewCopy = isUltiproReviewCopyLayout(section);
    const reviewEditors = isReviewCopy ? getSavedEntryRows(section) : [];
    let canReuseExistingEditor = savedLabels.length === 0;
    for (const [index, experience] of workExperiences.entries()) {
      const focusContext = {
        type: "employment",
        index,
        reporter: sectionReporter,
        focusLabels: []
      };
      if (this.progressTracker.updateSectionResult) {
        const recordReporter = createSectionResultReporter("employment", sectionReporter.forRecord(index, []));
        recordReporter.ensureRow(0, toSectionRowRecord(experience));
        recordReporter.emit();
      }
      const entryLabel = getEmploymentEntryLabel(experience);
      const retainedEditor = takeMatchingEditor(reviewEditors, entryLabel);
      if (retainedEditor) {
        console.info("[Ultipro] filling retained Employment review editor", {
          remainingReviewEditors: reviewEditors.length
        });
        await this.fillEduOrExpFields(section, retainedEditor, experience, focusContext);
        await this.saveEduOrExpEditor(section);
        registerRecordFocus(focusContext, retainedEditor);
        continue;
      }
      if (!isReviewCopy && savedLabels.includes(entryLabel)) {
        registerRecordFocus(focusContext, findSavedRowForIndex(section, targetLabels, index));
        continue;
      }
      const editor = await this.openEduOrExpEditor(section, addButton, canReuseExistingEditor);
      canReuseExistingEditor = false;
      if (!editor) {
        sectionReporter.markRecordMissed(index);
        console.warn("[Ultipro] skipped Employment row because no individual editor was available");
        this.progressTracker.updateMissedProgress("Employment");
        return;
      }
      await this.fillEduOrExpFields(section, editor, experience, focusContext);
      await this.saveEduOrExpEditor(section);
      registerRecordFocus(focusContext, isReviewCopy ? editor : findSavedRowForIndex(section, targetLabels, index));
      savedLabels.push(entryLabel);
    }
    const finalRowCount = getSavedEntryRows(section).length;
    if (finalRowCount !== workExperiences.length) {
      console.warn("[Ultipro] Employment row count does not match fill-v2", {
        targetCount: workExperiences.length,
        finalCount: finalRowCount
      });
      this.progressTracker.updateMissedProgress("Employment");
      return;
    }
    this.progressTracker.updateFilledProgress("Employment");
    const cancelButton = section.querySelector('button[data-automation="cancel-button"]');
    cancelButton?.click();
    await this.delay(300);
  }
  async fillEducationSection(educationRule) {
    const section = getUltiproVisibleSection("education");
    if (!section) return;
    const addButton = educationRule?.$input ?? null;
    const educations = this.answer.education;
    const sectionReporter = createSequentialSectionResultReporter("education", this.progressTracker, "Education");
    const targetLabels = educations.map(education => getEducationEntryLabel(education));
    const reconcileResult = await removeUltiproSavedEntriesOutsideFillV2(section, targetLabels, () => this.delay(100));
    console.log("[Ultipro] reconciled Education rows to fill-v2", {
      targetCount: educations.length,
      removedCount: reconcileResult.removed,
      ready: reconcileResult.ready
    });
    if (!reconcileResult.ready) {
      console.warn("[Ultipro] skipped Education fill because parser rows could not be reconciled", {
        targetCount: educations.length
      });
      this.progressTracker.updateMissedProgress("Education");
      return;
    }
    const savedLabels = collectSavedEntryLabels(section);
    const isReviewCopy = isUltiproReviewCopyLayout(section);
    const reviewEditors = isReviewCopy ? getSavedEntryRows(section) : [];
    let canReuseExistingEditor = savedLabels.length === 0;
    for (const [index, education] of educations.entries()) {
      const focusContext = {
        type: "education",
        index,
        reporter: sectionReporter,
        focusLabels: []
      };
      if (this.progressTracker.updateSectionResult) {
        const recordReporter = createSectionResultReporter("education", sectionReporter.forRecord(index, []));
        recordReporter.ensureRow(0, toSectionRowRecord(education));
        recordReporter.emit();
      }
      const entryLabel = getEducationEntryLabel(education);
      const retainedEditor = takeMatchingEditor(reviewEditors, entryLabel);
      if (retainedEditor) {
        console.info("[Ultipro] filling retained Education review editor", {
          remainingReviewEditors: reviewEditors.length
        });
        await this.fillEduOrExpFields(section, retainedEditor, education, focusContext);
        await this.saveEduOrExpEditor(section);
        registerRecordFocus(focusContext, retainedEditor);
        continue;
      }
      if (!isReviewCopy && entryLabel && savedLabels.includes(entryLabel)) {
        registerRecordFocus(focusContext, findSavedRowForIndex(section, targetLabels, index));
        continue;
      }
      const editor = await this.openEduOrExpEditor(section, addButton, canReuseExistingEditor);
      canReuseExistingEditor = false;
      if (!editor) {
        sectionReporter.markRecordMissed(index);
        console.warn("[Ultipro] skipped Education row because no individual editor was available");
        this.progressTracker.updateMissedProgress("Education");
        return;
      }
      await this.fillEduOrExpFields(section, editor, education, focusContext);
      await this.saveEduOrExpEditor(section);
      registerRecordFocus(focusContext, isReviewCopy ? editor : findSavedRowForIndex(section, targetLabels, index));
      savedLabels.push(entryLabel);
    }
    const finalRowCount = getSavedEntryRows(section).length;
    if (finalRowCount !== educations.length) {
      console.warn("[Ultipro] Education row count does not match fill-v2", {
        targetCount: educations.length,
        finalCount: finalRowCount
      });
      this.progressTracker.updateMissedProgress("Education");
      return;
    }
    this.progressTracker.updateFilledProgress("Education");
    const cancelButton = section.querySelector('button[data-automation="cancel-button"]');
    cancelButton?.click();
    await this.delay(300);
  }
  async openEduOrExpEditor(section, fallbackAddButton, canReuseExistingEditor) {
    const existingEditors = getUltiproSectionEditors(section);
    const isReviewCopy = isUltiproReviewCopyLayout(section);
    if (isReviewCopy && canReuseExistingEditor) {
      const existingEditor = getUltiproSectionEditor(section);
      console.info("[Ultipro] selected existing structured editor", {
        editorCount: existingEditors.length,
        selected: !!existingEditor
      });
      if (existingEditor) return existingEditor;
      console.info("[Ultipro] no reusable review editor; adding structured row", {
        editorCount: existingEditors.length
      });
    }
    const addButton = section.querySelector("button[data-automation='primary-action-button']") ?? fallbackAddButton;
    if (!addButton) return null;
    addButton.click();
    const deadline = Date.now() + 3000;
    while (Date.now() < deadline) {
      const newEditor = getUltiproSectionEditor(section, existingEditors);
      if (newEditor) {
        console.info("[Ultipro] selected newly added structured editor", {
          editorCountBefore: existingEditors.length,
          editorCountAfter: getUltiproSectionEditors(section).length
        });
        return newEditor;
      }
      await this.delay(50);
    }
    console.warn("[Ultipro] no individual editor appeared after Add", {
      editorCountBefore: existingEditors.length
    });
    return null;
  }
  async saveEduOrExpEditor(section) {
    const saveButton = section.querySelector('button[data-automation="save-button"]');
    if (saveButton) {
      saveButton.click();
      await this.delay(2200);
    }
  }
  async fillEduOrExpFields(section, editor, entry, focusContext) {
    const formGroups = editor.querySelectorAll("div.form-group");
    const leafFormGroups = Array.from(formGroups).filter(group => !group.querySelector("div.form-group"));
    const isReviewCopy = isUltiproReviewCopyLayout(section);
    const sectionEditors = isReviewCopy ? getUltiproSectionEditors(section) : [];
    console.info(`[Ultipro] filling structured editor: reviewCopy=${isReviewCopy}; editorIndex=${sectionEditors.indexOf(editor)}; editorCount=${sectionEditors.length}; fieldCount=${leafFormGroups.length}`);
    const fieldRules = [];
    const recordReporter = focusContext && this.progressTracker.updateSectionResult ? createSectionResultReporter(focusContext.type, focusContext.reporter.forRecord(focusContext.index, [{
      label: focusContext.type,
      children: fieldRules
    }])) : undefined;
    const row = recordReporter?.ensureRow(0, toSectionRowRecord(entry));
    for (const formGroup of (recordReporter?.emit(), leafFormGroups)) {
      let isFilled;
      const rule = this.extractRuleFromGroup(formGroup);
      if (!rule) continue;
      fieldRules.push(rule);
      focusContext?.focusLabels.push(rule.label);
      // TailorIT (2026-12-16, §64): a job's description as the person's Advanced settings say (answer.ts
      // descriptionPlan): left as it is, or what the row held kept.
      const described = focusContext?.type === "employment" ? descriptionPlan(rule, entry) : {
        skip: false,
        record: entry
      };
      if (described.skip) {
        if (row) recordReporter?.updateField(row, rule.label, undefined, "skipped");
        recordReporter?.emit();
        continue;
      }
      const value = getValueForEduExpField(rule.label, described.record, {
        $input: rule.$input
      });
      try {
        if (rule.type === FIELD_TYPE.SELECT) {
          const selectInput = rule.$input;
          if (selectInput?.tagName === "INPUT" && selectInput.getAttribute("role") === "combobox") {
            isFilled = await fillUltiproTypeaheadField(selectInput, value);
            await this.delay(50);
          } else {
            isFilled = await fillSelectField(rule.$input, value);
            await this.delay(200);
          }
        } else if (rule.type === FIELD_TYPE.TEXT) {
          isFilled = await fillInputTextField(rule.$input, value);
          await this.delay(50);
        }
        if (row) recordReporter?.updateField(row, rule.label, value || undefined, isFilled === true && value ? "filled" : "missed");
      } catch (error) {
        if (row) recordReporter?.updateField(row, rule.label, value || undefined, SkippedError && error instanceof SkippedError ? "skipped" : "missed");
        throw error;
      } finally {
        recordReporter?.emit();
      }
    }
  }
  extractRuleFromGroup(formGroup) {
    return extractExpAndEduRuleFromElement(formGroup);
  }
  async executeSiteSpecificSteps(rules) {
    const profileSkills = normalizeSkillList(this.answer.skills);
    if (profileSkills.length > 0) {
      console.info("[Ultipro][Skills] selected answer source", {
        source: "profile_data",
        profileSkillCount: profileSkills.length
      });
      this.taskQueue.add(() => fillSkills(profileSkills, this.progressTracker.updateFilledProgress));
    }
    const behaviorsRule = rules.find(rule => rule.label === "Behaviors" && rule.type === FIELD_TYPE.MULTI_SELECT);
    if (behaviorsRule && this.answer.regular.Behaviors) this.taskQueue.add(async () => {
      await fillBehaviorsAndMotivations(behaviorsRule, this.answer.regular.Behaviors);
      this.progressTracker.updateFilledProgress("Behaviors");
    });
    const motivationsRule = rules.find(rule => rule.label === "Motivations" && rule.type === FIELD_TYPE.MULTI_SELECT);
    if (motivationsRule && this.answer.regular.Motivations) this.taskQueue.add(async () => {
      await fillBehaviorsAndMotivations(motivationsRule, this.answer.regular.Motivations);
      this.progressTracker.updateFilledProgress("Motivations");
    });
    const certificationRules = rules.filter(rule => rule.__ultiproDialogSection === "certifications");
    if (certificationRules.length > 0) this.taskQueue.add(() => fillCertifications(certificationRules, this.answer.regular, this.progressTracker.updateFilledProgress, this.progressTracker.updateMissedProgress));
    const linkRules = rules.filter(rule => rule.__ultiproDialogSection === "links");
    if (linkRules.length > 0) this.taskQueue.add(() => fillLicenses(linkRules, this.answer.regular, this.progressTracker.updateFilledProgress, this.progressTracker.updateMissedProgress));
    if (this.answer.regular.Race) this.taskQueue.add(() => fillRace(this.answer.regular.Race));
    await this.taskQueue.run();
    await this.fillCoverLetterFields();
    await this.bindSubmitButtonTracking(rules);
  }
  async delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.hasComboQuestions = true;
    this.currentRunCountry = "";
    this.hasCompletedRegularFillRun = false;
    this.preserveCommittedRegularFieldsForCurrentRun = false;
  }
}
export function collectSavedEntryLabels(section) {
  return getSavedEntryRows(section).map(getSavedEntryLabel).filter(label => !!label);
}
function getSavedEntryRows(section) {
  const list = section.querySelector("ul.listtype");
  if (!list) {
    const panelItems = Array.from(section.querySelectorAll("[data-automation='work-experience-item'], [data-automation='education-panel'], [data-automation='panel-list-item']"));
    return Array.from(new Set(panelItems.map(item => item.closest("[data-automation='panel-list-item']") ?? item)));
  }
  return Array.from(list.querySelectorAll("li.row, li[data-automation='panel-list-item']"));
}
function findSavedRowForIndex(section, targetLabels, index) {
  const targetLabel = targetLabels[index] ?? "";
  const occurrenceIndex = targetLabels.slice(0, index).filter(label => label === targetLabel).length;
  const rows = getSavedEntryRows(section);
  return targetLabel ? rows.filter(row => getSavedEntryLabel(row) === targetLabel)[occurrenceIndex] ?? null : rows[index] ?? null;
}
function registerRecordFocus(focusContext, rowElement) {
  if (!rowElement) {
    focusContext.reporter.clearRecordFocus(focusContext.index);
    console.debug("[Ultipro][section-focus] stable row unavailable", {
      type: focusContext.type,
      index: focusContext.index
    });
    return;
  }
  const focusChildren = Array.from(new Set(focusContext.focusLabels)).map(label => ({
    label,
    required: false,
    type: FIELD_TYPE.TEXT,
    $input: rowElement,
    $label: rowElement
  }));
  focusContext.reporter.setRecordFocus(focusContext.index, {
    label: focusContext.type,
    required: false,
    type: focusContext.type === "education" ? FIELD_TYPE.EDUCATION : FIELD_TYPE.EMPLOYMENT,
    $input: rowElement,
    children: focusChildren,
    options: []
  });
  console.debug("[Ultipro][section-focus] stable row registered", {
    type: focusContext.type,
    index: focusContext.index,
    fieldCount: focusChildren.length
  });
}
function getSavedEntryLabel(row) {
  const heading = row.querySelector("strong")?.textContent;
  if (heading) return normalizeEntryLabel(heading);
  const fieldValues = new Map();
  for (const group of Array.from(row.querySelectorAll("div.form-group"))) {
    const label = (group.querySelector("label")?.textContent ?? "").replace(/\*/g, "").trim().toLowerCase();
    if (!label) continue;
    const control = group.querySelector("input, textarea, select");
    const value = control?.value?.trim() ?? "";
    fieldValues.set(label, value);
  }
  const jobTitle = fieldValues.get("job title") ?? "";
  const company = fieldValues.get("company / organization") ?? "";
  return jobTitle || company ? normalizeEntryLabel([jobTitle, company].filter(Boolean).join(", ")) : normalizeEntryLabel(fieldValues.get("school name") ?? "");
}
function takeMatchingEditor(editors, label) {
  const matchIndex = editors.findIndex(editor => getSavedEntryLabel(editor) === label);
  return matchIndex < 0 ? null : editors.splice(matchIndex, 1)[0] ?? null;
}
function toNormalizedText(value) {
  const firstValue = Array.isArray(value) ? value[0] : value;
  return firstValue?.toString().trim().toLowerCase() ?? "";
}
function getEmploymentEntryLabel(experience) {
  return normalizeEntryLabel([toNormalizedText(experience["Job Title"]), toNormalizedText(experience["Company / Organization"])].join(", "));
}
function getEducationEntryLabel(education) {
  return normalizeEntryLabel(toNormalizedText(education["School Name"]));
}
function normalizeEntryLabel(label) {
  const normalized = label.trim().toLowerCase().replace(/\s+/g, " ").replace(/\s*,\s*/g, ", ");
  return normalized.replace(/[,\s]/g, "") ? normalized : "";
}
export async function removeUltiproSavedEntriesOutsideFillV2(section, targetLabels, wait = () => new Promise(resolve => setTimeout(resolve, 300))) {
  const normalizedTargets = targetLabels.map(normalizeEntryLabel).filter(Boolean);
  let removedCount = 0;
  console.info("[Ultipro] reconciling parser rows", {
    targetCount: normalizedTargets.length,
    currentRowCount: getSavedEntryRows(section).length
  });
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const remainingCounts = new Map();
    for (const label of normalizedTargets) remainingCounts.set(label, (remainingCounts.get(label) ?? 0) + 1);
    const rows = getSavedEntryRows(section);
    const extraRows = [];
    for (const row of rows) {
      const rowLabel = getSavedEntryLabel(row);
      const remaining = remainingCounts.get(rowLabel) ?? 0;
      if (rowLabel && remaining > 0) remainingCounts.set(rowLabel, remaining - 1);else extraRows.push(row);
    }
    if (extraRows.length === 0) return {
      removed: removedCount,
      ready: true
    };
    const lastExtraRow = extraRows[extraRows.length - 1];
    const removeButton = lastExtraRow.querySelector("button[data-automation='remove-button'], button[data-automation='delete-button']");
    if (!removeButton || removeButton.disabled) break;
    const rowCountBefore = rows.length;
    removeButton.click();
    const deadline = Date.now() + 3000;
    while (getSavedEntryRows(section).length >= rowCountBefore && Date.now() < deadline) await wait();
    if (getSavedEntryRows(section).length >= rowCountBefore) break;
    removedCount += 1;
  }
  return {
    removed: removedCount,
    ready: false
  };
}
function hasFilledValue(rule) {
  if (rule.type === FIELD_TYPE.CHECKBOX) {
    const checkboxes = Array.isArray(rule.$checkboxs) ? rule.$checkboxs : [];
    if (checkboxes.length > 0) return checkboxes.some(checkbox => checkbox.checked);
    const singleCheckbox = rule.$input;
    return singleCheckbox?.checked === true;
  }
  const input = rule.$input;
  if (!input) return false;
  if (rule.type === FIELD_TYPE.DATE && input.tagName === "UKG-DATE-INPUT-TEXT") {
    const dateParts = ["Month", "Day", "Year"].map(part => input.querySelector(`input[aria-label="${part}"]`)?.value);
    return dateParts.every(partValue => !!partValue?.trim());
  }
  return hasMeaningfulControlValue(input);
}
function isRegularFieldRule(rule) {
  return !(rule.__ultiproDialogSection || isSkillsTextRule(rule)) && (rule.type === FIELD_TYPE.TEXT || rule.type === FIELD_TYPE.SELECT || rule.type === FIELD_TYPE.CHECKBOX || rule.type === FIELD_TYPE.DATE);
}
function isStateProvinceRule(rule) {
  const input = rule.$input;
  return rule.type === FIELD_TYPE.SELECT && input?.id === "State" && /(?:state|province)/i.test(rule.label ?? "");
}
function isSkillsTextRule(rule) {
  return rule.type === FIELD_TYPE.TEXT && rule.label?.trim().toLowerCase() === "skills";
}
function normalizeSkillList(skills) {
  return Array.isArray(skills) ? skills.map(skill => String(skill ?? "").trim()).filter(skill => skill.length > 0) : [];
}

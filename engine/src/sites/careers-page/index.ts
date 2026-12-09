import { snapshotAutofillReportingFields } from "../../utils/autofill-field-reporting";
import { createSequentialSectionResultReporter } from "../../fill/methods/section-results";
import { findValueInRecord, getEducationOperations, getEmploymentOperations } from "../../fill/methods/answer";
import { postCoverLetterStatus } from "../../fill/methods/dom";
import { BaseFiller } from "../base-filler";
import { sendAutofillAnswerPairEvent } from "../autofill-answer-pair-tracking";
import { FIELD_TYPE } from "../../constants/core-enums";
import { getFirstOrderedNode } from "../../core/xpath";
import { useUrlStore } from "../../store/url";
import { waitForCareersPageFormReady } from "./form-readiness";
import { isCareersPageConsentRule, hasCommittedCareersPageConsent, reconcileCareersPageConsentProgress } from "./consent-progress";
import { delay } from "../../utils/delay";
import { END_DATE_LABEL_ALIASES, EDUCATION_START_DATE_SELECTORS, EDUCATION_END_DATE_SELECTORS, EDUCATION_PREFERRED_END_DATE_QUERY, EXPERIENCE_START_DATE_SELECTORS, EXPERIENCE_END_DATE_SELECTORS, EXPERIENCE_PREFERRED_END_DATE_QUERY, APPLY_SUBMIT_BUTTON_XPATH, formatAnswer } from "./answer";
import { clickSaveButton, fillDateField, querySelectorAllInDocumentAndShadows, fillPhoneField, fillInputTextField, fillSelectField, fillNumberField, fillCheckboxField, fillRadioGroupFiled, addEducationSection, addEmploymentSection, removeResume, uploadResume, preFillForm } from "./operations";
import { detectEduExpType, getCoverLetterStatus, extractRules, getFormSnapshot, getEduAndEmploymentSnapshot, getEducationRules, getExperienceRules } from "./rules";
import { CONSENT_KEYWORDS } from "../../constants/sites/careers-page";
function getSectionItems(sectionType) {
  const items = [];
  const formGroups = document.querySelectorAll(".form-group");
  for (const formGroup of formGroups) if (detectEduExpType(formGroup) === sectionType) formGroup.querySelectorAll(".education-experience-item").forEach(item => items.push(item));
  return items;
}
function getEducationSections() {
  return getSectionItems("education");
}
function getExperienceSections() {
  return getSectionItems("experience");
}
export class Careerspage extends BaseFiller {
  declare careersSubmitTrackingAbortController: any;
  declare disableUploadResume: any;
  declare lastFullAutofillSnapshot: any;
  declare lastFullSubmitSnapshot: any;
  extractEducationEmploymentAdditional(snapshot) {
    const {
      education,
      employment
    } = snapshot || {};
    return {
      education: education || [],
      employment: employment || []
    };
  }
  async fillSequentialSectionRecords(options) {
    const {
      sectionName,
      records,
      getSections,
      addSection,
      getRules,
      getOperations,
      beforeFillSection,
      afterFillSection,
      onSkipped
    } = options;
    if (!records.length) return;
    const resultReporter = createSequentialSectionResultReporter(sectionName === "education" ? "education" : "employment", this.progressTracker, sectionName === "education" ? "Education" : "Experience");
    let wasSkipped = false;
    for (let recordIndex = 0; recordIndex < records.length; recordIndex++) {
      let sections = getSections();
      console.debug("[careers-page][section] preparing record", {
        sectionName,
        recordIndex,
        recordCount: records.length,
        sectionCount: sections.length
      });
      if (recordIndex > 0 || sections.length === 0) {
        const beforeCount = sections.length;
        await addSection(1);
        let added = false;
        for (let attempt = 0; attempt < 10; attempt++) {
          if ((sections = getSections()).length > beforeCount) {
            added = true;
            break;
          }
          await delay(200);
        }
        console.debug("[careers-page][section] add attempt completed", {
          sectionName,
          recordIndex,
          beforeCount,
          sectionCount: sections.length,
          added
        });
        if (!added && recordIndex > 0) {
          console.warn(`Failed to add next ${sectionName} section at index ${recordIndex}`);
          break;
        }
      }
      sections = getSections();
      const currentSection = sections[sections.length - 1];
      if (!currentSection) {
        console.warn("[careers-page][section] current section not found", {
          sectionName,
          recordIndex,
          sectionCount: sections.length,
          formGroups: Array.from(document.querySelectorAll(".form-group")).map(formGroup => ({
            detectedType: detectEduExpType(formGroup),
            label: formGroup.querySelector(":scope > label")?.textContent?.trim() || "",
            itemCount: formGroup.querySelectorAll(".education-experience-item").length
          }))
        });
        break;
      }
      if (beforeFillSection) await beforeFillSection(currentSection);
      const sectionRules = await getRules();
      const currentRule = sectionRules[sectionRules.length - 1];
      console.debug("[careers-page][section] rules extracted", {
        sectionName,
        recordIndex,
        ruleCount: sectionRules.length,
        childCount: currentRule?.children?.length || 0
      });
      if (!currentRule) {
        console.warn("[careers-page][section] current rule not found", {
          sectionName,
          recordIndex,
          sectionCount: sections.length,
          ruleCount: sectionRules.length
        });
        break;
      }
      const operations = getOperations([currentRule], [records[recordIndex]], this.operationConfig, undefined, {
        ...resultReporter.forRecord(recordIndex, [currentRule]),
        onSkipped: () => {
          wasSkipped = true;
        }
      });
      for (const operation of operations) this.taskQueue.add(operation);
      console.debug("[careers-page][section] operations started", {
        sectionName,
        recordIndex,
        operationCount: operations.length
      });
      await this.taskQueue.run();
      console.debug("[careers-page][section] operations completed", {
        sectionName,
        recordIndex
      });
      if (wasSkipped) {
        onSkipped?.();
        return;
      }
      const sectionsAfterFill = getSections();
      const filledSection = sectionsAfterFill[sectionsAfterFill.length - 1] || currentSection;
      if (afterFillSection) await afterFillSection(filledSection, records[recordIndex]);
      console.debug("[careers-page][section] post-processing completed", {
        sectionName,
        recordIndex
      });
      const sectionToSave = getSections()[getSections().length - 1] || filledSection;
      const saved = await clickSaveButton(sectionToSave);
      console.debug("[careers-page][section] save attempted", {
        sectionName,
        recordIndex,
        saved
      });
      if (!saved) {
        resultReporter.markRecordMissed(recordIndex);
        console.warn(`Save ${sectionName} section failed at index ${recordIndex}`);
        break;
      }
      resultReporter.clearRecordFocus(recordIndex);
    }
  }
  getRecordDateValue(record, labelAliases) {
    for (const labelAlias of labelAliases) try {
      const recordValue = findValueInRecord(labelAlias, record);
      const firstValue = Array.isArray(recordValue) ? recordValue[0] : recordValue;
      const dateValue = String(firstValue || "").trim();
      if (dateValue) return dateValue;
    } catch {}
    return null;
  }
  async fillSectionEndDateAfterStart(options) {
    const {
      section,
      record,
      sectionName,
      startSelectors,
      endSelectors,
      preferredEndDateQuery,
      getSections
    } = options;
    const endDateValue = this.getRecordDateValue(record, END_DATE_LABEL_ALIASES);
    if (!endDateValue) return;
    const startQuery = startSelectors.join(", ");
    const endQuery = endSelectors.join(", ");
    const getCurrentSection = () => {
      const sections = getSections();
      return sections[sections.length - 1] || section;
    };
    const getSectionFormGroups = () => Array.from(document.querySelectorAll(".form-group")).filter(formGroup => {
      const groupLabelText = formGroup.querySelector(":scope > label")?.textContent?.toLowerCase() || "";
      return !!groupLabelText.includes(sectionName) || Array.from(formGroup.querySelectorAll("button")).some(button => {
        const buttonText = button.textContent?.trim().toLowerCase() || "";
        return buttonText.includes("add") && buttonText.includes(sectionName);
      });
    });
    let startInput = null;
    let startReadyAttempt = -1;
    for (let startAttempt = 0; startAttempt < 20; startAttempt++) {
      const startSection = getCurrentSection();
      const sectionStartInput = startSection.querySelector(startQuery);
      const formGroupStartInput = getSectionFormGroups().map(startFormGroup => startFormGroup.querySelector(startQuery)).find(startCandidate => !!startCandidate);
      const candidateStartInput = sectionStartInput || formGroupStartInput || null;
      if ((candidateStartInput?.value || "").trim()) {
        startInput = candidateStartInput;
        startReadyAttempt = startAttempt;
        break;
      }
      await delay(150);
    }
    if (!startInput) console.warn("[careers-page][end-date] start input not ready", {
      sectionName,
      startQuery,
      startedAtCountInDocument: document.querySelectorAll(startQuery).length
    });
    let endInput = null;
    let endFoundAttempt = -1;
    let endInputSource = "";
    for (let endAttempt = 0; endAttempt < 20; endAttempt++) {
      const endSection = getCurrentSection();
      const startRowEndInput = startInput?.closest(".education-experience-item")?.querySelector(preferredEndDateQuery);
      const sectionEndInput = endSection.querySelector(preferredEndDateQuery);
      const formGroupEndInput = getSectionFormGroups().map(endFormGroup => endFormGroup.querySelector(preferredEndDateQuery)).find(endCandidate => !!endCandidate);
      const documentEndInput = document.querySelector(endQuery);
      if (startRowEndInput) {
        endInput = startRowEndInput;
        endInputSource = "byStartRow";
      } else if (sectionEndInput) {
        endInput = sectionEndInput;
        endInputSource = "bySection";
      } else if (formGroupEndInput) {
        endInput = formGroupEndInput;
        endInputSource = "byFormGroup";
      } else if (documentEndInput) {
        endInput = documentEndInput;
        endInputSource = "byDocument";
      } else endInput = null;
      if (endInput) {
        endFoundAttempt = endAttempt;
        break;
      }
      await delay(200);
    }
    if (!endInput) {
      console.warn("[careers-page][end-date] end input not found after start filled", {
        sectionName,
        endQuery,
        preferredEndDateQuery,
        endedAtCountInDocument: document.querySelectorAll(endQuery).length,
        endedAtCountByName: document.querySelectorAll('input[name="ended_at"]').length
      });
      return;
    }
    const existingEndValue = (endInput.value || "").trim();
    if (existingEndValue) return;
    const labelElement = section.closest(".form-group")?.querySelector(":scope > label") || endInput;
    await fillDateField({
      label: "End Date",
      type: FIELD_TYPE.DATE,
      required: false,
      $label: labelElement,
      $input: endInput
    }, endDateValue);
  }
  async ensureConsentCheckboxes() {
    try {
      const checkboxes = querySelectorAllInDocumentAndShadows('input[type="checkbox"]');
      if (!checkboxes.length) return;
      for (const checkbox of checkboxes) {
        if (checkbox.checked) continue;
        const rootNode = checkbox.getRootNode();
        const labelElement = (checkbox.id ? rootNode.querySelector(`label[for="${checkbox.id}"]`) : null) || checkbox.closest("label") || checkbox.parentElement;
        const labelText = (labelElement?.textContent || "").toLowerCase();
        if (!labelText) continue;
        const isConsentCheckbox = CONSENT_KEYWORDS.some(keyword => labelText.includes(keyword));
        if (isConsentCheckbox) {
          checkbox.click();
          await delay(100);
        }
      }
    } catch {}
  }
  async fillEducationEndDateAfterStart(section, record) {
    await this.fillSectionEndDateAfterStart({
      section,
      record,
      sectionName: "education",
      startSelectors: EDUCATION_START_DATE_SELECTORS,
      endSelectors: EDUCATION_END_DATE_SELECTORS,
      preferredEndDateQuery: EDUCATION_PREFERRED_END_DATE_QUERY,
      getSections: getEducationSections
    });
  }
  async fillExperienceEndDateAfterStart(section, record) {
    await this.fillSectionEndDateAfterStart({
      section,
      record,
      sectionName: "experience",
      startSelectors: EXPERIENCE_START_DATE_SELECTORS,
      endSelectors: EXPERIENCE_END_DATE_SELECTORS,
      preferredEndDateQuery: EXPERIENCE_PREFERRED_END_DATE_QUERY,
      getSections: getExperienceSections
    });
  }
  async checkCoverLetter() {
    postCoverLetterStatus(getCoverLetterStatus());
  }
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: (rule, values) => {
        const firstValue = values?.[0];
        if (!firstValue) return false;
        const lowerLabel = rule.label?.toLowerCase() || "";
        return lowerLabel.includes("phone") ? fillPhoneField(rule, String(firstValue ?? "")) : fillInputTextField(rule.$input, String(firstValue ?? ""));
      },
      [FIELD_TYPE.SELECT]: (rule, values) => fillSelectField(rule, values),
      [FIELD_TYPE.NUMBER]: (rule, values) => fillNumberField(rule, values),
      [FIELD_TYPE.CHECKBOX]: (rule, values) => fillCheckboxField(rule, values),
      [FIELD_TYPE.RADIOGROUP]: (rule, values) => fillRadioGroupFiled(rule, values),
      [FIELD_TYPE.DATE]: (rule, values) => {
        const dateValue = values?.[0];
        return !!dateValue && fillDateField(rule, String(dateValue));
      }
    };
  }
  async extractFormRules() {
    return await extractRules();
  }
  getSiteName() {
    return "careers-page";
  }
  async getAutofillSnapshot(_formRules) {
    const formSnapshot = (await getFormSnapshot()) || {};
    const eduAndEmploymentSnapshot = getEduAndEmploymentSnapshot() || {};
    const fullSnapshot = {
      ...formSnapshot,
      ...eduAndEmploymentSnapshot
    };
    this.lastFullAutofillSnapshot = fullSnapshot;
    const regularSnapshot: Record<string, any> = {
      ...fullSnapshot
    };
    delete regularSnapshot.education;
    delete regularSnapshot.employment;
    return regularSnapshot;
  }
  async getSubmitSnapshot() {
    const formSnapshot = (await getFormSnapshot()) || {};
    const eduAndEmploymentSnapshot = getEduAndEmploymentSnapshot() || {};
    const fullSnapshot = {
      ...formSnapshot,
      ...eduAndEmploymentSnapshot
    };
    this.lastFullSubmitSnapshot = fullSnapshot;
    const regularSnapshot: Record<string, any> = {
      ...fullSnapshot
    };
    delete regularSnapshot.education;
    delete regularSnapshot.employment;
    return regularSnapshot;
  }
  getAdditionalAutofillSnapshotData(_formRules) {
    return this.extractEducationEmploymentAdditional(this.lastFullAutofillSnapshot);
  }
  getAdditionalSubmitSnapshotData() {
    return this.extractEducationEmploymentAdditional(this.lastFullSubmitSnapshot);
  }
  async executeSiteSpecificSteps(rules) {
    const xpathSubmitButton = getFirstOrderedNode(APPLY_SUBMIT_BUTTON_XPATH);
    const shadowRoot = document.querySelector("#application-root")?.shadowRoot || null;
    const shadowSubmitButton = shadowRoot ? shadowRoot.querySelector('button[data-testid="mnkt-button"]') : null;
    const submitButton = shadowSubmitButton || xpathSubmitButton;
    await delay(300);
    const autofillSnapshot = await this.getAutofillSnapshot(rules);
    const reportingFields = snapshotAutofillReportingFields([...rules, ...(this.progressTracker.fieldStatus?.fieldRequiredStatus ?? [])]);
    const additionalAutofillData = this.getAdditionalAutofillSnapshotData?.(rules) || {};
    if (submitButton) {
      this.careersSubmitTrackingAbortController?.abort();
      this.careersSubmitTrackingAbortController = new AbortController();
      submitButton.addEventListener("click", async () => {
        const submitSnapshot = await this.getSubmitSnapshot();
        const additionalSubmitData = this.getAdditionalSubmitSnapshotData?.() || {};
        sendAutofillAnswerPairEvent({
          fields: reportingFields,
          formUrl: useUrlStore.getState().currentTabUrl,
          autofillSnapshot,
          submitSnapshot,
          additionalAutofillData,
          additionalSubmitData,
          source: this.getSiteName()
        });
      }, {
        signal: this.careersSubmitTrackingAbortController.signal
      });
    }
  }
  submitApplication() {
    const xpathSubmitButton = getFirstOrderedNode(APPLY_SUBMIT_BUTTON_XPATH);
    const shadowRoot = document.querySelector("#application-root")?.shadowRoot || null;
    const shadowSubmitButton = shadowRoot ? shadowRoot.querySelector('button[data-testid="mnkt-button"]') : null;
    const submitButton = (shadowSubmitButton || xpathSubmitButton) as HTMLButtonElement;
    if (submitButton) submitButton.click();
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    console.debug("[careers-page][fill] initialized");
    const rules = await this.extractAndPrepareFormRules();
    console.debug("[careers-page][fill] rules extracted", {
      total: rules.length,
      education: rules.filter(rule => rule.type === FIELD_TYPE.EDUCATION).length,
      employment: rules.filter(rule => rule.type === FIELD_TYPE.EMPLOYMENT).length
    });
    this.progressTracker.setFieldsRequiredStatus(rules);
    this.watchManualFieldProgress(rules.filter(isCareersPageConsentRule), {
      hasCommittedCheckboxValue: rule => hasCommittedCareersPageConsent(rule, rules)
    });
    console.debug("[careers-page][fill] resume upload started");
    await this.handleResumeUpload();
    console.debug("[careers-page][fill] resume upload completed");
    console.debug("[careers-page][fill] answer request started");
    const answerResult = await this.fetchFormAnswers(rules, fromAgent);
    return typeof answerResult === "string" ? (console.warn("[careers-page][fill] answer request stopped", {
      reason: answerResult
    }), answerResult) : (console.debug("[careers-page][fill] answer request completed", {
      regular: Object.keys(this.answer.regular || {}).length,
      education: this.answer.education?.length || 0,
      employment: this.answer.workExperience?.length || 0
    }), await this.fillRegularFields(rules), console.debug("[careers-page][fill] regular fields completed"), await this.ensureConsentCheckboxes(), reconcileCareersPageConsentProgress(rules, this.progressTracker), await this.fillEducationAndEmployment(rules), console.debug("[careers-page][fill] structured sections completed"), await this.fillCoverLetterFields(), await this.executeSiteSpecificSteps(rules), reconcileCareersPageConsentProgress(rules, this.progressTracker), this.finalizeFillForm());
  }
  async fillEducationAndEmployment(_formRules) {
    const educationRecords = this.answer.education || [];
    let isEducationSkipped = false;
    await this.fillSequentialSectionRecords({
      sectionName: "education",
      records: educationRecords,
      getSections: getEducationSections,
      addSection: addEducationSection,
      getRules: async () => await getEducationRules(),
      getOperations: getEducationOperations,
      afterFillSection: async (section, record) => {
        await this.fillEducationEndDateAfterStart(section, record);
      },
      onSkipped: () => {
        isEducationSkipped = true;
      }
    });
    const employmentRecords = this.answer.workExperience || [];
    let isEmploymentSkipped = false;
    await this.fillSequentialSectionRecords({
      sectionName: "experience",
      records: employmentRecords,
      getSections: getExperienceSections,
      addSection: addEmploymentSection,
      getRules: async () => await getExperienceRules(),
      getOperations: getEmploymentOperations,
      beforeFillSection: async section => {
        const currentEmployerCheckbox = section.querySelector('input[name="is_current_employer"]');
        if (currentEmployerCheckbox?.checked) {
          currentEmployerCheckbox.click();
          await delay(300);
        }
      },
      afterFillSection: async (section, record) => {
        await this.fillExperienceEndDateAfterStart(section, record);
      },
      onSkipped: () => {
        isEmploymentSkipped = true;
      }
    });
    if (isEducationSkipped) this.progressTracker.updateMissedProgress("Education");else if (educationRecords.length > 0) this.progressTracker.updateFilledProgress("Education");
    if (isEmploymentSkipped) this.progressTracker.updateMissedProgress("Employment");else if (employmentRecords.length > 0) this.progressTracker.updateFilledProgress("Employment");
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
  async runPreFillForm() {
    await waitForCareersPageFormReady();
    this.taskQueue.add(preFillForm);
    await this.taskQueue.run();
  }
  getSubmitButtonSelector() {
    return APPLY_SUBMIT_BUTTON_XPATH;
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.lastFullAutofillSnapshot = {};
    this.lastFullSubmitSnapshot = {};
    this.careersSubmitTrackingAbortController = null;
    this.formatAnswer = answer => formatAnswer(answer);
  }
}

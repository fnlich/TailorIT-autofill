var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Careerspage", () => Careerspage);
var _autofillFieldReporting = require("~utils/autofill-field-reporting"),
  _sectionResults = require("~contents/methods/section-results"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _baseFiller = require("~contents/sites/base-filler"),
  _autofillAnswerPairTracking = require("~contents/sites/autofill-answer-pair-tracking"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _url = require("~store/url"),
  _formReadiness = require("./form-readiness"),
  _consentProgress = require("./consent-progress"),
  _delay = require("~utils/delay"),
  _answer2 = require("./answer"),
  _operations = require("./operations"),
  _rules = require("./rules");
function getSectionItems(sectionType) {
  let items = [],
    formGroups = document.querySelectorAll(".form-group");
  for (let formGroup of formGroups)
    (0, _rules.detectEduExpType)(formGroup) === sectionType
      && formGroup.querySelectorAll(".education-experience-item").forEach(item => items.push(item));
  return items
}
function getEducationSections() {
  return getSectionItems("education")
}
function getExperienceSections() {
  return getSectionItems("experience")
}
class Careerspage extends _baseFiller.BaseFiller {
  extractEducationEmploymentAdditional(snapshot) {
    let{ education: education, employment: employment } = snapshot || {};
    return { education: education || [], employment: employment || [] }
  }
  async fillSequentialSectionRecords(options) {
    let{
      sectionName: sectionName,
      records: records,
      getSections: getSections,
      addSection: addSection,
      getRules: getRules,
      getOperations: getOperations,
      beforeFillSection: beforeFillSection,
      afterFillSection: afterFillSection,
      onSkipped: onSkipped
    } = options;
    if (!records.length) return;
    let resultReporter = (0, _sectionResults.createSequentialSectionResultReporter)(
        "education" === sectionName ? "education" : "employment",
        this.progressTracker,
        "education" === sectionName ? "Education" : "Experience"
      ),
      wasSkipped = false;
    for (let recordIndex = 0; recordIndex < records.length; recordIndex++) {
      let sections = getSections();
      if (console.debug("[careers-page][section] preparing record", {
        sectionName: sectionName,
        recordIndex: recordIndex,
        recordCount: records.length,
        sectionCount: sections.length
      }),
        recordIndex > 0 || 0 === sections.length) {
        let beforeCount = sections.length;
        await addSection(1);
        let added = false;
        for (let attempt = 0; attempt < 10; attempt++) {
          if ((sections = getSections()).length > beforeCount) {
            added = true;
            break
          }
          await (0, _delay.delay)(200)
        }
        if (console.debug("[careers-page][section] add attempt completed", {
          sectionName: sectionName,
          recordIndex: recordIndex,
          beforeCount: beforeCount,
          sectionCount: sections.length,
          added: added
        }),
          !added && recordIndex > 0) {
          console.warn(`Failed to add next ${sectionName} section at index ${recordIndex}`);
          break
        }
      }
      sections = getSections();
      let currentSection = sections[sections.length - 1];
      if (!currentSection) {
        console.warn("[careers-page][section] current section not found", {
          sectionName: sectionName,
          recordIndex: recordIndex,
          sectionCount: sections.length,
          formGroups: Array.from(document.querySelectorAll(".form-group"))
            .map(formGroup => ({
              detectedType: (0, _rules.detectEduExpType)(formGroup),
              label: formGroup.querySelector(":scope > label")?.textContent?.trim() || "",
              itemCount: formGroup.querySelectorAll(".education-experience-item").length
            }))
        });
        break
      }
      beforeFillSection && await beforeFillSection(currentSection);
      let sectionRules = await getRules(),
        currentRule = sectionRules[sectionRules.length - 1];
      if (console.debug("[careers-page][section] rules extracted", {
        sectionName: sectionName,
        recordIndex: recordIndex,
        ruleCount: sectionRules.length,
        childCount: currentRule?.children?.length || 0
      }),
        !currentRule) {
        console.warn("[careers-page][section] current rule not found", {
          sectionName: sectionName,
          recordIndex: recordIndex,
          sectionCount: sections.length,
          ruleCount: sectionRules.length
        });
        break
      }
      let operations = getOperations([currentRule], [records[recordIndex]], this.operationConfig, undefined, {
        ...resultReporter.forRecord(recordIndex, [currentRule]),
        onSkipped: () => {
          wasSkipped = true
        }
      });
      for (let operation of operations) this.taskQueue.add(operation);
      if (console.debug("[careers-page][section] operations started", {
        sectionName: sectionName,
        recordIndex: recordIndex,
        operationCount: operations.length
      }),
        await this.taskQueue.run(),
        console.debug(
          "[careers-page][section] operations completed",
          { sectionName: sectionName, recordIndex: recordIndex }
        ),
        wasSkipped) {
        onSkipped?.();
        return
      }
      let sectionsAfterFill = getSections(),
        filledSection = sectionsAfterFill[sectionsAfterFill.length - 1] || currentSection;
      afterFillSection && await afterFillSection(filledSection, records[recordIndex]),
        console.debug(
          "[careers-page][section] post-processing completed",
          { sectionName: sectionName, recordIndex: recordIndex }
        );
      let sectionToSave = getSections()[getSections().length - 1] || filledSection,
        saved = await (0, _operations.clickSaveButton)(sectionToSave);
      if (console.debug(
        "[careers-page][section] save attempted",
        { sectionName: sectionName, recordIndex: recordIndex, saved: saved }
      ),
        !saved) {
        resultReporter.markRecordMissed(recordIndex),
          console.warn(`Save ${sectionName} section failed at index ${recordIndex}`);
        break
      }
      resultReporter.clearRecordFocus(recordIndex)
    }
  }
  getRecordDateValue(record, labelAliases) {
    for (let labelAlias of labelAliases)
      try {
        let recordValue = (0, _answer.findValueInRecord)(labelAlias, record),
          firstValue = Array.isArray(recordValue) ? recordValue[0] : recordValue,
          dateValue = String(firstValue || "").trim();
        if (dateValue) return dateValue
      } catch {}
    return null
  }
  async fillSectionEndDateAfterStart(options) {
    let{
        section: section,
        record: record,
        sectionName: sectionName,
        startSelectors: startSelectors,
        endSelectors: endSelectors,
        preferredEndDateQuery: preferredEndDateQuery,
        getSections: getSections
      } = options,
      endDateValue = this.getRecordDateValue(record, _answer2.END_DATE_LABEL_ALIASES);
    if (!endDateValue) return;
    let startQuery = startSelectors.join(", "),
      endQuery = endSelectors.join(", "),
      getCurrentSection = () => {
        let sections = getSections();
        return sections[sections.length - 1] || section
      },
      getSectionFormGroups = () => Array.from(document.querySelectorAll(".form-group"))
        .filter(formGroup => {
          let groupLabelText = formGroup.querySelector(":scope > label")?.textContent?.toLowerCase() || "";
          return !!groupLabelText.includes(sectionName)
            || Array.from(formGroup.querySelectorAll("button"))
              .some(button => {
                let buttonText = button.textContent?.trim().toLowerCase() || "";
                return buttonText.includes("add") && buttonText.includes(sectionName)
              })
        }),
      startInput = null,
      startReadyAttempt = -1;
    for (let startAttempt = 0; startAttempt < 20; startAttempt++) {
      let startSection = getCurrentSection(),
        sectionStartInput = startSection.querySelector(startQuery),
        formGroupStartInput = getSectionFormGroups()
          .map(startFormGroup => startFormGroup.querySelector(startQuery))
          .find(startCandidate => !!startCandidate),
        candidateStartInput = sectionStartInput || formGroupStartInput || null;
      if ((candidateStartInput?.value || "").trim()) {
        startInput = candidateStartInput,
          startReadyAttempt = startAttempt;
        break
      }
      await (0, _delay.delay)(150)
    }
    startInput
      || console.warn("[careers-page][end-date] start input not ready", {
        sectionName: sectionName,
        startQuery: startQuery,
        startedAtCountInDocument: document.querySelectorAll(startQuery).length
      });
    let endInput = null, endFoundAttempt = -1, endInputSource = "";
    for (let endAttempt = 0; endAttempt < 20; endAttempt++) {
      let endSection = getCurrentSection(),
        startRowEndInput = startInput?.closest(".education-experience-item")?.querySelector(preferredEndDateQuery),
        sectionEndInput = endSection.querySelector(preferredEndDateQuery),
        formGroupEndInput = getSectionFormGroups()
          .map(endFormGroup => endFormGroup.querySelector(preferredEndDateQuery))
          .find(endCandidate => !!endCandidate),
        documentEndInput = document.querySelector(endQuery);
      if (startRowEndInput
        ? (endInput = startRowEndInput, endInputSource = "byStartRow")
        : sectionEndInput
          ? (endInput = sectionEndInput, endInputSource = "bySection")
          : formGroupEndInput
            ? (endInput = formGroupEndInput, endInputSource = "byFormGroup")
            : documentEndInput ? (endInput = documentEndInput, endInputSource = "byDocument") : endInput = null,
        endInput) {
        endFoundAttempt = endAttempt;
        break
      }
      await (0, _delay.delay)(200)
    }
    if (!endInput) {
      console.warn("[careers-page][end-date] end input not found after start filled", {
        sectionName: sectionName,
        endQuery: endQuery,
        preferredEndDateQuery: preferredEndDateQuery,
        endedAtCountInDocument: document.querySelectorAll(endQuery).length,
        endedAtCountByName: document.querySelectorAll('input[name="ended_at"]').length
      });
      return
    }
    let existingEndValue = (endInput.value || "").trim();
    if (existingEndValue) return;
    let labelElement = section.closest(".form-group")?.querySelector(":scope > label") || endInput;
    await (0, _operations.fillDateField)(
      {
        label: "End Date",
        type: _enums.FIELD_TYPE.DATE,
        required: false,
        $label: labelElement,
        $input: endInput
      },
      endDateValue
    )
  }
  async ensureConsentCheckboxes() {
    try {
      let checkboxes = (0, _operations.querySelectorAllInDocumentAndShadows)('input[type="checkbox"]');
      if (!checkboxes.length) return;
      let consentKeywords = ["terms and conditions", "privacy policy", "privacy", "terms"];
      for (let checkbox of checkboxes) {
        if (checkbox.checked) continue;
        let rootNode = checkbox.getRootNode(),
          labelElement = (checkbox.id ? rootNode.querySelector(`label[for="${checkbox.id}"]`) : null)
            || checkbox.closest("label")
            || checkbox.parentElement,
          labelText = (labelElement?.textContent || "").toLowerCase();
        if (!labelText) continue;
        let isConsentCheckbox = consentKeywords.some(keyword => labelText.includes(keyword));
        isConsentCheckbox && (checkbox.click(), await (0, _delay.delay)(100))
      }
    } catch {}
  }
  async fillEducationEndDateAfterStart(section, record) {
    await this.fillSectionEndDateAfterStart({
      section: section,
      record: record,
      sectionName: "education",
      startSelectors: _answer2.EDUCATION_START_DATE_SELECTORS,
      endSelectors: _answer2.EDUCATION_END_DATE_SELECTORS,
      preferredEndDateQuery: _answer2.EDUCATION_PREFERRED_END_DATE_QUERY,
      getSections: getEducationSections
    })
  }
  async fillExperienceEndDateAfterStart(section, record) {
    await this.fillSectionEndDateAfterStart({
      section: section,
      record: record,
      sectionName: "experience",
      startSelectors: _answer2.EXPERIENCE_START_DATE_SELECTORS,
      endSelectors: _answer2.EXPERIENCE_END_DATE_SELECTORS,
      preferredEndDateQuery: _answer2.EXPERIENCE_PREFERRED_END_DATE_QUERY,
      getSections: getExperienceSections
    })
  }
  async checkCoverLetter() {
    (0, _dom.postCoverLetterStatus)((0, _rules.getCoverLetterStatus)())
  }
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: (rule, values) => {
        let firstValue = values?.[0];
        if (!firstValue) return false;
        let lowerLabel = rule.label?.toLowerCase() || "";
        return lowerLabel.includes("phone")
          ? (0, _operations.fillPhoneField)(rule, String(firstValue ?? ""))
          : (0, _operations.fillInputTextField)(rule.$input, String(firstValue ?? ""))
      },
      [_enums.FIELD_TYPE.SELECT]: (rule, values) => (0, _operations.fillSelectField)(rule, values),
      [_enums.FIELD_TYPE.NUMBER]: (rule, values) => (0, _operations.fillNumberField)(rule, values),
      [_enums.FIELD_TYPE.CHECKBOX]: (rule, values) => (0, _operations.fillCheckboxField)(rule, values),
      [_enums.FIELD_TYPE.RADIOGROUP]: (rule, values) => (0, _operations.fillRadioGroupFiled)(rule, values),
      [_enums.FIELD_TYPE.DATE]: (rule, values) => {
        let dateValue = values?.[0];
        return !!dateValue && (0, _operations.fillDateField)(rule, String(dateValue))
      }
    }
  }
  async extractFormRules() {
    return await (0, _rules.extractRules)()
  }
  getSiteName() {
    return "careers-page"
  }
  async getAutofillSnapshot(_formRules) {
    let formSnapshot = await (0, _rules.getFormSnapshot)() || {},
      eduAndEmploymentSnapshot = (0, _rules.getEduAndEmploymentSnapshot)() || {},
      fullSnapshot = { ...formSnapshot, ...eduAndEmploymentSnapshot };
    this.lastFullAutofillSnapshot = fullSnapshot;
    let regularSnapshot = { ...fullSnapshot };
    return delete regularSnapshot.education,
      delete regularSnapshot.employment,
      regularSnapshot
  }
  async getSubmitSnapshot() {
    let formSnapshot = await (0, _rules.getFormSnapshot)() || {},
      eduAndEmploymentSnapshot = (0, _rules.getEduAndEmploymentSnapshot)() || {},
      fullSnapshot = { ...formSnapshot, ...eduAndEmploymentSnapshot };
    this.lastFullSubmitSnapshot = fullSnapshot;
    let regularSnapshot = { ...fullSnapshot };
    return delete regularSnapshot.education,
      delete regularSnapshot.employment,
      regularSnapshot
  }
  getAdditionalAutofillSnapshotData(_formRules) {
    return this.extractEducationEmploymentAdditional(this.lastFullAutofillSnapshot)
  }
  getAdditionalSubmitSnapshotData() {
    return this.extractEducationEmploymentAdditional(this.lastFullSubmitSnapshot)
  }
  async executeSiteSpecificSteps(rules) {
    let xpathSubmitButton = (0, _xpath.getFirstOrderedNode)(_answer2.APPLY_SUBMIT_BUTTON_XPATH),
      shadowRoot = document.querySelector("#application-root")?.shadowRoot || null,
      shadowSubmitButton = shadowRoot ? shadowRoot.querySelector('button[data-testid="mnkt-button"]') : null,
      submitButton = shadowSubmitButton || xpathSubmitButton;
    await (0, _delay.delay)(300);
    let autofillSnapshot = await this.getAutofillSnapshot(rules),
      reportingFields = (0, _autofillFieldReporting.snapshotAutofillReportingFields)([...rules, ...this.progressTracker.fieldStatus?.fieldRequiredStatus ?? []]),
      additionalAutofillData = this.getAdditionalAutofillSnapshotData?.(rules) || {};
    submitButton
      && (this.careersSubmitTrackingAbortController?.abort(),
        this.careersSubmitTrackingAbortController = new AbortController,
        submitButton.addEventListener(
          "click",
          async() => {
            let submitSnapshot = await this.getSubmitSnapshot(),
              additionalSubmitData = this.getAdditionalSubmitSnapshotData?.() || {};
            (0, _autofillAnswerPairTracking.sendAutofillAnswerPairEvent)({
              fields: reportingFields,
              formUrl: (0, _url.useUrlStore).getState().currentTabUrl,
              autofillSnapshot: autofillSnapshot,
              submitSnapshot: submitSnapshot,
              additionalAutofillData: additionalAutofillData,
              additionalSubmitData: additionalSubmitData,
              source: this.getSiteName()
            })
          },
          { signal: this.careersSubmitTrackingAbortController.signal }
        ))
  }
  submitApplication() {
    let xpathSubmitButton = (0, _xpath.getFirstOrderedNode)(_answer2.APPLY_SUBMIT_BUTTON_XPATH),
      shadowRoot = document.querySelector("#application-root")?.shadowRoot || null,
      shadowSubmitButton = shadowRoot ? shadowRoot.querySelector('button[data-testid="mnkt-button"]') : null,
      submitButton = shadowSubmitButton || xpathSubmitButton;
    submitButton && submitButton.click()
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm(),
      console.debug("[careers-page][fill] initialized");
    let rules = await this.extractAndPrepareFormRules();
    console.debug("[careers-page][fill] rules extracted", {
      total: rules.length,
      education: rules.filter(rule => rule.type === _enums.FIELD_TYPE.EDUCATION).length,
      employment: rules.filter(rule => rule.type === _enums.FIELD_TYPE.EMPLOYMENT).length
    }),
      this.progressTracker.setFieldsRequiredStatus(rules),
      this.watchManualFieldProgress(rules.filter(_consentProgress.isCareersPageConsentRule), {
        hasCommittedCheckboxValue: rule => (0, _consentProgress.hasCommittedCareersPageConsent)(rule, rules)
      }),
      console.debug("[careers-page][fill] resume upload started"),
      await this.handleResumeUpload(),
      console.debug("[careers-page][fill] resume upload completed"),
      console.debug("[careers-page][fill] answer request started");
    let answerResult = await this.fetchFormAnswers(rules, fromAgent);
    return "string" == typeof answerResult
      ? (console.warn("[careers-page][fill] answer request stopped", { reason: answerResult }),
        answerResult)
      : (console.debug("[careers-page][fill] answer request completed", {
        regular: Object.keys(this.answer.regular || {}).length,
        education: this.answer.education?.length || 0,
        employment: this.answer.workExperience?.length || 0
      }),
        await this.fillRegularFields(rules),
        console.debug("[careers-page][fill] regular fields completed"),
        await this.ensureConsentCheckboxes(),
        (0, _consentProgress.reconcileCareersPageConsentProgress)(rules, this.progressTracker),
        await this.fillEducationAndEmployment(rules),
        console.debug("[careers-page][fill] structured sections completed"),
        await this.fillCoverLetterFields(),
        await this.executeSiteSpecificSteps(rules),
        (0, _consentProgress.reconcileCareersPageConsentProgress)(rules, this.progressTracker),
        this.finalizeFillForm())
  }
  async fillEducationAndEmployment(_formRules) {
    let educationRecords = this.answer.education || [],
      isEducationSkipped = false;
    await this.fillSequentialSectionRecords({
      sectionName: "education",
      records: educationRecords,
      getSections: getEducationSections,
      addSection: _operations.addEducationSection,
      getRules: async() => await (0, _rules.getEducationRules)(),
      getOperations: _answer.getEducationOperations,
      afterFillSection: async(section, record) => {
        await this.fillEducationEndDateAfterStart(section, record)
      },
      onSkipped: () => {
        isEducationSkipped = true
      }
    });
    let employmentRecords = this.answer.workExperience || [],
      isEmploymentSkipped = false;
    await this.fillSequentialSectionRecords({
      sectionName: "experience",
      records: employmentRecords,
      getSections: getExperienceSections,
      addSection: _operations.addEmploymentSection,
      getRules: async() => await (0, _rules.getExperienceRules)(),
      getOperations: _answer.getEmploymentOperations,
      beforeFillSection: async section => {
        let currentEmployerCheckbox = section.querySelector('input[name="is_current_employer"]');
        currentEmployerCheckbox?.checked && (currentEmployerCheckbox.click(), await (0, _delay.delay)(300))
      },
      afterFillSection: async(section, record) => {
        await this.fillExperienceEndDateAfterStart(section, record)
      },
      onSkipped: () => {
        isEmploymentSkipped = true
      }
    }),
      isEducationSkipped
        ? this.progressTracker.updateMissedProgress("Education")
        : educationRecords.length > 0 && this.progressTracker.updateFilledProgress("Education"),
      isEmploymentSkipped
        ? this.progressTracker.updateMissedProgress("Employment")
        : employmentRecords.length > 0 && this.progressTracker.updateFilledProgress("Employment")
  }
  async handleResumeUpload() {
    this.disableUploadResume
      ? (await (0, _operations.removeResume)(),
        this.progressTracker.updateMissedProgress("Resume/CV"))
      : this.taskQueue.add(async() => {
        await (0, _operations.removeResume)(),
          await (0, _operations.uploadResume)(
            this.resumeInfo,
            this.progressTracker.updateFieldRequiredStatus,
            this.progressTracker.updateFilledProgress
          )
      }),
      await this.taskQueue.run()
  }
  async runPreFillForm() {
    await (0, _formReadiness.waitForCareersPageFormReady)(),
      this.taskQueue.add(_operations.preFillForm),
      await this.taskQueue.run()
  }
  getSubmitButtonSelector() {
    return _answer2.APPLY_SUBMIT_BUTTON_XPATH
  }
  constructor(...args) {
    super(...args),
      this.lastFullAutofillSnapshot = {},
      this.lastFullSubmitSnapshot = {},
      this.careersSubmitTrackingAbortController = null,
      this.formatAnswer = answer => (0, _answer2.formatAnswer)(answer)
  }
}

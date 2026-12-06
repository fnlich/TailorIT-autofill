var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "GOOGLE_STEP_CHANGE_EVENT",
    () => _pagenation.GOOGLE_STEP_CHANGE_EVENT
  ),
  parcelHelpers.export(exports, "getCurrentAdvanceButton", () => getCurrentAdvanceButton),
  parcelHelpers.export(exports, "clickAdvanceButton", () => clickAdvanceButton),
  parcelHelpers.export(exports, "Google", () => Google);
var _baseFiller = require("~contents/sites/base-filler"),
  _contents = require("~contents"),
  _answer = require("~contents/methods/answer"),
  _cancellation = require("~contents/methods/cancellation"),
  _coverLetter = require("~contents/methods/cover-letter"),
  _dom = require("~contents/methods/dom"),
  _track = require("~contents/methods/track"),
  _falconAnswerTracking = require("~contents/sites/falcon-answer-tracking"),
  _autofillCountry = require("~contents/shared/autofill-country"),
  _dom2 = require("~core/dom"),
  _enums = require("~core/enums"),
  _pagenation = require("~core/pagenation"),
  _autofillInfo = require("~store/autofillInfo"),
  _delay = require("~utils/delay"),
  _operations = require("./operations"),
  _skillsOperation = require("./skills-operation"),
  _rules = require("./rules"),
  _answer2 = require("./answer");
function getCurrentAdvanceButton() {
  try {
    let advanceButton = (0, _rules.findStepAdvanceButton)();
    if (!advanceButton) return null;
    let buttonText = (advanceButton.innerText ?? advanceButton.textContent ?? "").trim().toLowerCase(),
      ariaLabel = (advanceButton.getAttribute("aria-label") ?? "").trim().toLowerCase(),
      isApply = "apply" === buttonText || "apply" === ariaLabel;
    if (isApply) return { element: advanceButton, type: "submit" };
    let isContinue = buttonText.includes("continue") || ariaLabel.includes("continue"),
      isSubmit = buttonText.includes("submit") || ariaLabel.includes("submit");
    if (isContinue) return { element: advanceButton, type: "continue" };
    if (isSubmit) return { element: advanceButton, type: "submit" };
    return { element: advanceButton, type: "continue" }
  } catch (error) {
    return null
  }
}
function clickAdvanceButton(button) {
  try {
    if (!button?.isConnected) return;
    button.scrollIntoView({ block: "center", inline: "nearest" }),
      button.focus();
    let rect = button.getBoundingClientRect(),
      clientX = rect.left + rect.width / 2,
      clientY = rect.top + rect.height / 2,
      mouseEventInit = {
        bubbles: true,
        cancelable: true,
        view: window,
        clientX: clientX,
        clientY: clientY
      };
    button.dispatchEvent(new MouseEvent("mousedown", mouseEventInit)),
      button.dispatchEvent(new MouseEvent("mouseup", mouseEventInit)),
      button.dispatchEvent(new MouseEvent("click", mouseEventInit))
  } catch {}
}
class Google extends _baseFiller.BaseFiller {
  getSiteName() {
    return "google"
  }
  async checkCoverLetter() {
    (0, _dom.postCoverLetterStatus)((0, _rules.getCoverLetterStatus)())
  }
  buildOperationConfig() {
    let baseConfig = super.buildOperationConfig(),
      googleOverrides = (0, _answer2.getGoogleOperationConfigOverrides)({
        handlers: this.getFieldHandlers(),
        progressTracker: this.progressTracker,
        createOperationHandler: this.createOperationHandler
      });
    return { ...baseConfig, ...googleOverrides }
  }
  getFieldHandlers() {
    return (0, _rules.isGoogleFormsPage)()
      ? this.getFormsFieldHandlers()
      : {
        [_enums.FIELD_TYPE.TEXT]: async(rule, answer) => {
          if (rule.label === _skillsOperation.GOOGLE_SKILLS_LABEL) {
            let skillItems = (0, _answer2.normalizeGoogleSkillsItems)(answer);
            return (0, _skillsOperation.fillGoogleSkillsAutocomplete)(rule.$input, skillItems, {
              onInterruptedResult: interruptedResult => this.progressTracker.updateFieldItemProgress(rule.label, interruptedResult)
            })
          }
          let textValue = Array.isArray(answer) ? answer[0] : answer;
          return (0, _operations.fillInputTextField)(rule.$input, String(textValue ?? ""), rule)
        },
        [_enums.FIELD_TYPE.SELECT]: (rule, answer) => (0, _operations.fillSelectField)(rule, answer),
        [_enums.FIELD_TYPE.CHECKBOX]: (rule, answer) => (0, _operations.fillCheckboxField)(rule, answer),
        [_enums.FIELD_TYPE.RADIOGROUP]: (rule, answer) => (0, _operations.fillRadioGroupFiled)(rule, answer)
      }
  }
  getFormsFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: async(rule, answer) => {
        let textValue = Array.isArray(answer) ? answer[0] : answer;
        return (0, _operations.fillInputTextField)(rule.$input, String(textValue ?? ""))
      },
      [_enums.FIELD_TYPE.SELECT]: (rule, answer) => (0, _operations.fillFormsSelect)(rule, answer),
      [_enums.FIELD_TYPE.CHECKBOX]: (rule, answer) => (0, _operations.fillFormsCheckbox)(rule, answer),
      [_enums.FIELD_TYPE.RADIOGROUP]: (rule, answer) => (0, _operations.fillFormsRadioGroup)(rule, answer)
    }
  }
  async initializeFillForm() {
    await super.initializeFillForm(),
      (0, _rules.isGoogleFormsPage)() ? this.ensureFormsAutoAdvance() : this.ensureDelegatedAdvanceTracking()
  }
  async runPreFillForm() {
    this.autofillCountry = "";
    let autofillInfo = await (0, _autofillInfo.useAutofillInfoStore).getState().fetchAutofillInfo();
    this.autofillCountry = (0, _autofillCountry.resolveAutofillCountry)(autofillInfo?.location?.country),
      await (0, _operations.preFillForm)()
  }
  static {
    this.ADVANCE_TRACKING_TIMEOUT_MS = 5e3
  }
  ensureDelegatedAdvanceTracking() {
    this._delegatedAdvanceTrackingBound
      || (this._delegatedAdvanceTrackingBound = true,
        document.body.addEventListener(
          "click",
          event => {
            if (!(0, _rules.isAdvanceButton)(event.target)) return;
            let advanceButton = event.target.closest("button") ?? event.target.closest('div[role="button"]');
            if (!advanceButton) return;
            let timeoutPromise = new Promise(resolve => setTimeout(resolve, Google.ADVANCE_TRACKING_TIMEOUT_MS));
            Promise.race([(0, _operations.sendAdvanceTrackingEvent)(this.tracking, () => this.getSiteName()), timeoutPromise]),
              setTimeout(
                () => window.dispatchEvent(new CustomEvent(_pagenation.GOOGLE_STEP_CHANGE_EVENT)),
                800
              ),
              setTimeout(
                () => window.dispatchEvent(new CustomEvent(_pagenation.GOOGLE_STEP_CHANGE_EVENT)),
                1500
              )
          },
          true
        ))
  }
  async extractFormRules() {
    return (0, _rules.isGoogleFormsPage)()
      ? (0, _rules.extractGoogleFormsRules)()
      : (0, _rules.extractRules)({ eagerSelectOptions: false })
  }
  async getAutofillSnapshot(_formRules) {
    if ((0, _rules.isGoogleFormsPage)()) return (0, _rules.getGoogleFormsSnapshot)();
    let rules = await (0, _rules.extractRules)({ eagerSelectOptions: false, silentLog: true });
    return (0, _rules.getFormSnapshot)(rules)
  }
  async getSubmitSnapshot() {
    if ((0, _rules.isGoogleFormsPage)()) return (0, _rules.getGoogleFormsSnapshot)();
    let rules = await (0, _rules.extractRules)({ eagerSelectOptions: false, silentLog: true });
    return (0, _rules.getFormSnapshot)(rules)
  }
  getAdditionalAutofillSnapshotData(_formRules) {
    return {}
  }
  async handleResumeUpload() {
    let isResumeUploaded = false;
    this.disableUploadResume
      ? this.taskQueue.add(async() => {
        await (0, _operations.removeResume)(),
          this.progressTracker.updateMissedProgress("Resume/CV")
      })
      : this.taskQueue.add(async() => {
        isResumeUploaded = await (0, _operations.uploadResume)(
          this.resumeInfo,
          this.progressTracker.updateFieldRequiredStatus,
          this.progressTracker.updateFilledProgress
        )
      }),
      await this.taskQueue.run(),
      this._resumeUploaded = isResumeUploaded
  }
  async fetchFormAnswers(rules, fromAgent) {
    let falconAnswerRequest = (0, _falconAnswerTracking.beginFalconResponseAnswerRequest)();
    try {
      let waitForSiteToken = async() => {
        let startTime = Date.now(), attempt = 0;
        for (; Date.now() - startTime < 6e3;) {
          attempt++;
          let siteToken = (await (0, _answer.getSiteToken)() ?? "").toString().trim();
          if (siteToken) return siteToken;
          await (0, _delay.delay)(Math.min(800, 200 + 150 * attempt))
        }
        return ""
      };
      if (this.token || (this.token = await waitForSiteToken()),
        !this.token)
        return (0, _track.sendHttpStatusMessage)("TOKEN_MISSING"),
          "TOKEN_MISSING";
      let elements = (0, _answer2.serializeRulesForApi)(rules);
      if (!elements?.length) return (0, _track.sendHttpStatusMessage)("NO_ELEMENTS"),
        "NO_ELEMENTS";
      let answerResponse = await (0, _answer2.requestGoogleFormAnswers)({
        elements: elements,
        token: this.token,
        getSiteName: this.getSiteName(),
        fromAgent: !!(fromAgent || _contents.agentTailorId || _contents.agentResumeId),
        resumeId: this.resumeInfo?.id,
        tailorId: this.resumeInfo?.tailorId
      });
      answerResponse && (this.answer = (0, _answer.initUserData)(answerResponse, falconAnswerRequest))
    } catch (error) {
      if (error instanceof _answer.HTTPError || error instanceof _answer.ResumeMissingCodeError)
        return (0, _track.sendHttpStatusMessage)(error.message),
          error.message
    }
    (0, _cancellation.checkpoint)()
  }
  getSubmitButtonSelector() {
    return './/button[contains(@aria-label, "Submit") or contains(., "Submit")]'
  }
  submitApplication() {
    try {
      (0, _operations.clickSubmitButton)(this.getSubmitButtonSelector())
    } catch {}
  }
  async doFillForm(fromAgent = false) {
    if ((0, _rules.isGoogleFormsPage)()) return this.fillFormForGoogleForms(fromAgent);
    await this.initializeFillForm(),
      await (0, _rules.waitForGooglePageClean)(),
      this.tracking.startOrResumeRun();
    let formRoot = document.body;
    await (0, _operations.resetFormBaselineBeforeFetch)(formRoot);
    let defaultRadioAnswers = {
      "Attended university degree program?": "yes",
      "Applying for your first job?": "no"
    };
    for (let[groupLabel, expectedValue]of Object.entries(defaultRadioAnswers)) {
      let radioGroup = formRoot.querySelector(`[role="radiogroup"][aria-label="${groupLabel}"]`);
      if (!radioGroup) continue;
      let targetRadio = Array.from(radioGroup.querySelectorAll('input[type="radio"]'))
        .find(radio => radio.value.toLowerCase() === expectedValue);
      targetRadio && !targetRadio.checked && targetRadio.click()
    }
    await (0, _delay.delay)(300);
    let rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    let fetchResult = await this.fetchFormAnswers(rules, fromAgent);
    if ("string" == typeof fetchResult) return fetchResult;
    this.answer = (0, _answer2.formatAnswer)(this.answer, { autofillCountry: this.autofillCountry }),
      await this.handleResumeUpload(),
      await (0, _delay.delay)(600);
    let regularAnswer = this.answer.regular,
      defaultEmail = (0, _operations.getDefaultEmailFromPage)(formRoot),
      normalizedEmails = (0, _answer2.normalizeEmailsForContactDetails)(regularAnswer, defaultEmail);
    normalizedEmails.regular !== regularAnswer && (this.answer.regular = normalizedEmails.regular);
    let additionalEmailCount = normalizedEmails.additionalEmailCount,
      additionalPhoneCount = Array.isArray(this.answer.regular.Phone) ? Math.max(0, this.answer.regular.Phone.length - 1) : 0;
    return await this.fillCareersContactAndRegular(
      formRoot,
      rules,
      additionalEmailCount,
      additionalPhoneCount
    ),
      await this.fillCareersEducationIfNeeded(),
      await this.fillCareersWorkExperienceIfNeeded(formRoot),
      await this.fillCoverLetterFields(),
      await (0, _operations.collapseOpenComboboxes)(),
      await this.fillDeferredGooglePhoneNumber(),
      await this.recordCareersSnapshot(),
      await this.finalizeFillForm()
  }
  async fillCareersContactAndRegular(formRoot, initialRules, additionalEmailCount, additionalPhoneCount) {
    await (0, _operations.syncContactAdditionalSlots)(
      formRoot,
      additionalEmailCount,
      additionalPhoneCount
    ),
      await (0, _operations.waitForAdditionalEmailInputsReady)(formRoot, additionalEmailCount);
    let rules = additionalEmailCount > 0 || additionalPhoneCount > 0
      ? (0, _coverLetter.markTextCoverLetterRules)(await this.extractAndPrepareFormRules())
      : initialRules;
    this.progressTracker.setFieldsRequiredStatus(rules);
    let regularRules = (0, _coverLetter.withoutCoverLetterRules)(rules),
      runRegularOperations = async rulesToFill => {
        let operations = (0, _answer.getRegularOperations)(rulesToFill, this.answer.regular, this.operationConfig);
        for (let operation of operations) this.taskQueue.add(operation);
        await this.taskQueue.run()
      },
      stagedRules = (0, _rules.stageGooglePhoneCountryCodeRules)(regularRules, []);
    if (stagedRules.countryCodeRules.length > 0) {
      await runRegularOperations(stagedRules.countryCodeRules);
      let countryCodeSettleDelayMs = 1500;
      await (0, _delay.delay)(countryCodeSettleDelayMs);
      let refreshedRules = await (0, _rules.extractRules)({ eagerSelectOptions: false, silentLog: true }),
        restagedRules = (0, _rules.stageGooglePhoneCountryCodeRules)(regularRules, refreshedRules);
      await runRegularOperations(restagedRules.postPhoneRules)
    } else await runRegularOperations(regularRules);
    await (0, _delay.delay)(300),
      await (0, _operations.collapseOpenComboboxes)();
    let latestRules = await (0, _rules.extractRules)({ eagerSelectOptions: false, silentLog: true }),
      regularAnswer = this.answer.regular,
      locationRules = latestRules.filter(rule => {
        let label = (rule.label || "").trim().toLowerCase(),
          isCountryRule = "country / region" === label || "country" === label || "country/region" === label;
        if (isCountryRule) return true;
        let isStateRule = "state / province" === label || "state" === label;
        if (!isStateRule) return false;
        let stateAnswer = "state / province" === label ? regularAnswer["State / province"] : regularAnswer.State;
        return "" !== String(stateAnswer ?? "").trim()
      });
    if (locationRules.length > 0) {
      let locationOperations = (0, _answer.getRegularOperations)(locationRules, regularAnswer, this.operationConfig);
      for (let locationOperation of locationOperations) this.taskQueue.add(locationOperation);
      await this.taskQueue.run()
    }
    await (0, _operations.retryFillAdditionalEmailsIfNeeded)(
      formRoot,
      this.answer.regular,
      additionalEmailCount
    )
  }
  async fillDeferredGooglePhoneNumber() {
    let initialRules = (0, _coverLetter.withoutCoverLetterRules)(await this.extractAndPrepareFormRules()),
      stagedRules = (0, _rules.stageGooglePhoneCountryCodeRules)(initialRules, []);
    if (0 === stagedRules.countryCodeRules.length) return;
    let runRegularOperations = async rulesToFill => {
      let operations = (0, _answer.getRegularOperations)(rulesToFill, this.answer.regular, this.operationConfig);
      for (let operation of operations) this.taskQueue.add(operation);
      await this.taskQueue.run()
    };
    await runRegularOperations(stagedRules.countryCodeRules);
    let countryCodeSettleDelayMs = 1500;
    await (0, _delay.delay)(countryCodeSettleDelayMs);
    let refreshedRules = (0, _coverLetter.withoutCoverLetterRules)(await this.extractAndPrepareFormRules()),
      restagedRules = (0, _rules.stageGooglePhoneCountryCodeRules)(initialRules, refreshedRules),
      regularAnswer = this.answer.regular,
      callingCodeAnswer = Array.isArray(regularAnswer["Country calling code"])
        ? regularAnswer["Country calling code"][0]
        : regularAnswer["Country calling code"],
      callingCode = String(callingCodeAnswer ?? "").trim();
    if (callingCode) {
      let countryCodeRules = refreshedRules.filter(_rules.isGooglePhoneCountryCodeRule);
      if (1 !== restagedRules.phoneRules.length || 1 !== countryCodeRules.length) return;
      let phoneInput = restagedRules.phoneRules[0].$input,
        countryCodeInput = countryCodeRules[0].$input;
      if (!phoneInput
        || !countryCodeInput
        || !(0, _operations.hasSelectedGooglePhoneCountryCode)(countryCodeInput, phoneInput, callingCode)) return;
      let expectedDialCode = callingCode.match(/\+\d{1,4}/)?.[0],
        currentDialCode = phoneInput.value.trim().match(/^\+\d{1,4}/)?.[0];
      if (expectedDialCode && currentDialCode && currentDialCode !== expectedDialCode) return
    }
    await runRegularOperations(restagedRules.phoneRules)
  }
  async fillCareersEducationIfNeeded() {
    let degreeQuestionLabel = "Attended university degree program?";
    if (this.answer.regular[degreeQuestionLabel]?.toString().toLowerCase() !== "yes") return;
    let educationRecords = Array.isArray(this.answer.education) ? this.answer.education : [],
      educationAnswers = educationRecords.length > 0
        ? educationRecords.map(record => (0, _answer2.mapEducationRecordToRegular)(record))
        : [(0, _answer2.mapEducationRecordToRegular)(this.answer.regular)];
    if (0 === educationAnswers.length) return;
    await (0, _operations.addHigherEducationDegreeSection)(educationAnswers.length),
      await (0, _delay.delay)(500);
    let educationRules = await (0, _rules.getHigherEducationRules)(false);
    if (0 === educationRules.length) return;
    (0, _dom2.setSectionResultFocusRules)("education", educationRules);
    let isSkipped = false,
      educationOperations = (0, _answer.getEducationOperations)(educationRules, educationAnswers, this.operationConfig, undefined, {
        onSectionResultChanged: this.progressTracker.updateSectionResult,
        onSkipped: () => {
          isSkipped = true
        }
      });
    for (let operation of educationOperations) this.taskQueue.add(operation);
    if (await this.taskQueue.run(), isSkipped) {
      this.progressTracker.updateMissedProgress("Education");
      return
    }
    let educationSnapshot = await (0, _rules.getStructuredEducationSnapshot)(false);
    (0, _rules.isStructuredSectionFilled)(educationSnapshot, educationRules)
      ? this.progressTracker.updateFilledProgress("Education")
      : this.progressTracker.updateMissedProgress("Education")
  }
  async fillCareersWorkExperienceIfNeeded(formRoot) {
    if (!(0, _rules.findWorkExperienceSection)(formRoot)) return;
    let workExperiences = this.answer.regular["Work experience"];
    if (!Array.isArray(workExperiences) || 0 === workExperiences.length) return;
    await (0, _operations.syncWorkExperienceSlots)(formRoot, workExperiences.length),
      await (0, _delay.delay)(500);
    let isSkipped = false,
      rowResultsByIndex = new Map,
      fillWorkExperienceRules = async overrideRules => {
        let rulesToFill = overrideRules ?? (0, _rules.getWorkExperienceRules)();
        if (rulesToFill.length <= 0) return;
        let hasOriginalRowIndex = rulesToFill.some(rule => undefined !== rule.__originalRowIndex),
          rowAnswers = hasOriginalRowIndex ? rulesToFill.map(rule => workExperiences[rule.__originalRowIndex] ?? {}) : workExperiences,
          contextualRules = (0, _answer2.attachGoogleEmploymentRuleContext)(rulesToFill, rowAnswers);
        (0, _dom2.setSectionResultFocusRules)(
          "employment",
          hasOriginalRowIndex ? (0, _rules.getWorkExperienceRules)() : contextualRules
        );
        let employmentOperations = (0, _answer.getEmploymentOperations)(contextualRules, rowAnswers, this.operationConfig, undefined, {
          onSectionResultChanged: sectionResult => {
            for (let row of sectionResult.rows) {
              let originalIndex = rulesToFill[row.index].__originalRowIndex ?? row.index,
                previousRow = rowResultsByIndex.get(originalIndex),
                fieldsByLabel = new Map((previousRow?.fields ?? []).map(previousField => [previousField.label, previousField]));
              for (let field of row.fields) fieldsByLabel.set(field.label, field);
              let mergedFields = [...fieldsByLabel.values()];
              rowResultsByIndex.set(originalIndex, {
                ...previousRow,
                ...row,
                index: originalIndex,
                fields: mergedFields,
                status: mergedFields.some(fieldResult => "skipped" === fieldResult.status)
                  ? "skipped"
                  : mergedFields.some(fieldResult => "missed" === fieldResult.status)
                    ? "missed"
                    : mergedFields.length > 0 && mergedFields.every(fieldResult => "filled" === fieldResult.status) ? "filled" : "pending"
              })
            }
            this.progressTracker.updateSectionResult({
              ...sectionResult,
              rows: [...rowResultsByIndex.values()].sort((rowA, rowB) => rowA.index - rowB.index)
            })
          },
          onSkipped: () => {
            isSkipped = true
          }
        });
        for (let operation of employmentOperations) this.taskQueue.add(operation);
        await this.taskQueue.run()
      },
      getMissingWorkExperienceRules = (snapshotRows, rowRules) => {
        let isTruthyAnswer = value => {
            let normalized = String(value ?? "").trim().toLowerCase();
            return "true" === normalized || "yes" === normalized || "1" === normalized || "y" === normalized
          },
          hasValue = value => "" !== String(value ?? "").trim(),
          hasAnswerForLabel = (experience, label) => {
            let candidates = "State" === label || "State / province" === label
              ? [experience.State, experience["State / province"]]
              : [experience[label]];
            return candidates.some(candidate => null != candidate
              && ("boolean" == typeof candidate
                || ("number" == typeof candidate
                  ? !Number.isNaN(candidate)
                  : Array.isArray(candidate)
                    ? candidate.some(item => hasValue(item))
                    : "string" == typeof candidate && "" !== candidate.trim())))
          },
          retryRules = [];
        return rowRules.forEach((rowRule, rowIndex) => {
          let labeledChildren = (rowRule.children ?? []).filter(child => !!child?.label);
          if (0 === labeledChildren.length) return;
          let rowAnswer = workExperiences[rowIndex] && "object" == typeof workExperiences[rowIndex] ? workExperiences[rowIndex] : {},
            expectedChildren = labeledChildren.filter(child => !!child?.label && (true === child.required || hasAnswerForLabel(rowAnswer, child.label)));
          if (0 === expectedChildren.length) return;
          let rowSnapshot = snapshotRows[rowIndex] ?? {},
            isCurrentJob = isTruthyAnswer(rowSnapshot["This is your current job"]),
            missingLabels = new Set;
          for (let child of expectedChildren) {
            let childLabel = child.label;
            if (childLabel && (!isCurrentJob || "End Month" !== childLabel && "End Year" !== childLabel)) {
              if ("State" === childLabel || "State / province" === childLabel) {
                if (hasValue(rowSnapshot.State) || hasValue(rowSnapshot["State / province"])) continue;
                missingLabels.add(childLabel);
                continue
              }
              hasValue(rowSnapshot[childLabel]) || missingLabels.add(childLabel)
            }
          }
          if (0 === missingLabels.size) return;
          let missingChildren = labeledChildren.filter(child => missingLabels.has(child.label));
          0 !== missingChildren.length && retryRules.push({ ...rowRule, children: missingChildren, __originalRowIndex: rowIndex })
        }),
          retryRules
      };
    if (await fillWorkExperienceRules(), isSkipped) {
      this.progressTracker.updateMissedProgress("Employment");
      return
    }
    let workExperienceSnapshot = (0, _rules.getStructuredWorkExperienceSnapshot)(),
      workExperienceRules = (0, _rules.getWorkExperienceRules)(),
      missingRules = getMissingWorkExperienceRules(workExperienceSnapshot, workExperienceRules);
    if (missingRules.length > 0) {
      await (0, _delay.delay)(400),
        await (0, _operations.collapseOpenComboboxes)(),
        workExperienceSnapshot = (0, _rules.getStructuredWorkExperienceSnapshot)(),
        workExperienceRules = (0, _rules.getWorkExperienceRules)();
      let remainingRules = getMissingWorkExperienceRules(workExperienceSnapshot, workExperienceRules);
      if (remainingRules.length > 0 && await fillWorkExperienceRules(remainingRules),
        isSkipped) {
        this.progressTracker.updateMissedProgress("Employment");
        return
      }
      workExperienceSnapshot = (0, _rules.getStructuredWorkExperienceSnapshot)(),
        workExperienceRules = (0, _rules.getWorkExperienceRules)()
    }
    (0, _dom2.setSectionResultFocusRules)("employment", workExperienceRules),
      (0, _rules.isStructuredSectionFilled)(workExperienceSnapshot, workExperienceRules)
        ? this.progressTracker.updateFilledProgress("Employment")
        : this.progressTracker.updateMissedProgress("Employment")
  }
  async recordCareersSnapshot() {
    let rules = await (0, _rules.extractRules)({ eagerSelectOptions: false, silentLog: true }),
      formSnapshot = await (0, _rules.getFormSnapshot)(rules),
      educationSnapshot = await (0, _rules.getStructuredEducationSnapshot)(false),
      employmentSnapshot = (0, _rules.getStructuredWorkExperienceSnapshot)(),
      stepFingerprint = (0, _rules.getCurrentStepFingerprint)();
    this.tracking.recordAutofillSnapshot(
      stepFingerprint,
      formSnapshot,
      { education: educationSnapshot, employment: employmentSnapshot }
    )
  }
  async fillFormForGoogleForms(fromAgent) {
    await this.initializeFillForm(),
      this.tracking.startOrResumeRun(),
      this.disableUploadResume
        || (this.taskQueue.add(async() => {
          await (0, _operations.uploadFormsResume)(
            this.resumeInfo,
            this.progressTracker.updateFieldRequiredStatus,
            this.progressTracker.updateFilledProgress,
            this.progressTracker.updateMissedProgress
          )
        }),
          await this.taskQueue.run());
    let rules = this.prepareCoverLetterRules(await (0, _rules.extractGoogleFormsRules)());
    this.progressTracker.setFieldsRequiredStatus(rules);
    let fetchResult = await this.fetchFormAnswers(rules, fromAgent);
    if ("string" == typeof fetchResult) return fetchResult;
    if (this.answer)
      try {
        this.answer = (0, _answer2.formatAnswer)(this.answer, { autofillCountry: this.autofillCountry })
      } catch {}
    return await this.runFormsRegularFill(rules),
      await this.fillCoverLetterFields(),
      this.recordFormsSnapshot(),
      await this.finalizeFillForm()
  }
  async runFormsRegularFill(rules) {
    let regularAnswer = this.answer?.regular || {},
      operations = (0, _answer.getRegularOperations)(
        (0, _coverLetter.withoutCoverLetterRules)(rules),
        regularAnswer,
        this.operationConfig
      );
    for (let operation of operations) this.taskQueue.add(operation);
    await this.taskQueue.run()
  }
  recordFormsSnapshot() {
    this.tracking.recordAutofillSnapshot(
      (0, _rules.getFormsPageFingerprint)(),
      (0, _rules.getGoogleFormsSnapshot)(),
      { education: [], employment: [] }
    )
  }
  ensureFormsAutoAdvance() {
    this._formsAdvanceBound
      || (this._formsAdvanceBound = true,
        document.body.addEventListener(
          "click",
          event => {
            (0, _rules.isFormsAdvanceButton)(event.target)
              && (0, _operations.sendFormsAdvanceSnapshot)(this.tracking, () => this.getSiteName())
          },
          true
        ))
  }
  constructor(...args) {
    super(...args),
      this.tracking = new _rules.GoogleTrackingManager,
      this.autofillCountry = "",
      this._delegatedAdvanceTrackingBound = false,
      this._formsAdvanceBound = false,
      this._resumeUploaded = false
  }
}

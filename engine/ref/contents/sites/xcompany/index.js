var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "XCompany", () => XCompany);
var _dom = require("~contents/methods/dom"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _answer = require("./answer"),
  _operations = require("./operations"),
  _rules = require("./rules");
class XCompany extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: (rule, value) => (0, _operations.fillTextField)(rule, value),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.SELECT]: {
        handler: (rule, value) => (0, _operations.fillSelectField)(rule, value),
        options: { expectArray: false }
      },
      [_enums.FIELD_TYPE.CHECKBOX]: {
        handler: (rule, value) => (0, _operations.fillCheckboxField)(rule, value),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, value) => (0, _operations.fillRadioGroupField)(rule, value),
        options: { expectArray: true }
      }
    }
  }
  getSiteName() {
    return "xcompany"
  }
  async runPreFillForm() {
    await (0, _operations.preFillForm)()
  }
  async checkCoverLetter() {
    await (0, _operations.preFillForm)();
    let coverLetterInput = (0, _operations.getCoverLetterInput)(),
      coverLetterStatus = "";
    coverLetterInput && (coverLetterStatus = (0, _operations.isCoverLetterRequired)() ? "required" : "optional"),
      (0, _dom.postCoverLetterStatus)(coverLetterStatus)
  }
  async getAutofillSnapshot(rules) {
    return await (0, _rules.getFormSnapshot)(rules)
  }
  async getSubmitSnapshot() {
    return await (0, _rules.getFormSnapshot)(this.cachedRulesForSnapshot)
  }
  getSubmitButtonSelector() {
    return '//*[@id="main"]//x-island//form//button[@type="submit"]'
  }
  async extractFormRules() {
    let rules = await (0, _rules.extractRules)();
    return this.cachedRulesForSnapshot = rules, rules
  }
  async handleResumeUpload() {
    let resumeInput = (0, _operations.getResumeInput)();
    if (!resumeInput) return;
    let isRequired = (0, _operations.isResumeRequired)();
    this.progressTracker.updateFieldRequiredStatus({ label: "Resume/CV", required: isRequired }),
      this.progressTracker.updateMissedProgress("Resume/CV"),
      this.disableUploadResume
        || (this.taskQueue.add(async() => {
          await (0, _operations.uploadResume)(
            this.resumeInfo,
            this.progressTracker.updateFieldRequiredStatus,
            this.progressTracker.updateFilledProgress
          )
        }),
          await this.taskQueue.run())
  }
  async fillRegularFields(rules) {
    this.taskQueue.add(async() => {
      await (0, _operations.fillConsentCheckbox)()
    }),
      await this.taskQueue.run();
    let fillableRules = rules.filter(rule => {
        if (rule.type !== _enums.FIELD_TYPE.TEXT) return true;
        let input = rule.$input;
        return input?.type !== "file"
      }),
      unwrapValue = value => Array.isArray(value) ? value[0] : value,
      normalizeValue = value => String(unwrapValue(value) ?? "").trim().toLowerCase(),
      fillDataList = this.answer.fillDataList ?? [],
      labelCounts = new Map;
    for (let rule of fillableRules)
      labelCounts.set(rule.label, (labelCounts.get(rule.label) || 0) + 1);
    let duplicateSelectLabels = new Set;
    for (let[label, count]of labelCounts)
      if (count > 1) {
        let hasSelect = fillableRules.some(candidate => candidate.label === label && candidate.type === _enums.FIELD_TYPE.SELECT);
        hasSelect && duplicateSelectLabels.add(label)
      }
    let answerQueues = new Map;
    for (let fillData of fillDataList)
      if (fillData?.name && duplicateSelectLabels.has(fillData.name)) {
        let values = answerQueues.get(fillData.name) ?? [];
        values.push(fillData.value),
          answerQueues.set(fillData.name, values)
      }
    for (let rule of fillableRules) {
      let handler = this.operationConfig[rule.type];
      if (handler) {
        if (duplicateSelectLabels.has(rule.label) && rule.type === _enums.FIELD_TYPE.SELECT) {
          this.taskQueue.add(async() => {
            let queuedAnswers = answerQueues.get(rule.label) ?? [],
              selectRule = rule,
              matchIndex = queuedAnswers.findIndex(queuedAnswer => (selectRule.options ?? []).some(option => normalizeValue(option) === normalizeValue(queuedAnswer)));
            if (matchIndex >= 0) {
              let answerValue = unwrapValue(queuedAnswers.splice(matchIndex, 1)[0]),
                isFilled = await (0, _operations.fillSelectField)(
                  selectRule,
                  "string" == typeof answerValue ? answerValue : String(answerValue ?? "")
                );
              isFilled
                ? this.progressTracker.updateFilledProgress(rule.label)
                : this.progressTracker.updateMissedProgress(rule.label)
            } else await handler(rule, this.answer.regular)
          });
          continue
        }
        this.taskQueue.add(async() => {
          await handler(rule, this.answer.regular)
        })
      }
    }
    await this.taskQueue.run()
  }
  async executeSiteSpecificSteps(rules) {
    this.taskQueue.add(async() => {
      await (0, _operations.fillAcknowledgeCheckbox)(),
        await (0, _operations.fillNestedAcknowledgeCheckbox)()
    }),
      this.coverLetter?.coverLetterId
        && this.taskQueue.add(async() => {
          await (0, _operations.uploadCoverLetter)(
            this.coverLetter,
            this.progressTracker.updateFieldRequiredStatus,
            this.progressTracker.updateFilledProgress
          )
        }),
      await this.taskQueue.run(),
      await this.bindSubmitButtonTracking(rules)
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm(),
      await this.handleResumeUpload();
    let rules = await this.extractAndPrepareFormRules(),
      requiredStatusFields = [...rules],
      resumeInput = (0, _operations.getResumeInput)();
    resumeInput && requiredStatusFields.push({ label: "Resume/CV", required: (0, _operations.isResumeRequired)() }),
      this.progressTracker.setFieldsRequiredStatus(requiredStatusFields);
    let answers = await this.fetchFormAnswers(rules, fromAgent);
    return "string" == typeof answers
      ? answers
      : (await this.fillRegularFields(rules),
        await this.fillCoverLetterFields(),
        await this.executeSiteSpecificSteps(rules),
        await this.finalizeFillForm())
  }
  submitApplication() {
    let submitButton = (0, _xpath.getFirstOrderedNodeSafe)('//*[@id="main"]//x-island//form//button[@type="submit"]');
    submitButton?.click()
  }
  constructor(...args) {
    super(...args),
      this.cachedRulesForSnapshot = [],
      this.formatAnswer = _answer.formatAnswer
  }
}

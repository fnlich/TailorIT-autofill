var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Lever", () => Lever);
var _answer = require("~contents/methods/answer"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _answer2 = require("./answer"),
  _operations = require("./operations"),
  _rules = require("./rules"),
  _rulesContract = require("./rules-contract");
function normalizeCheckboxText(text) {
  return String(text ?? "")
    .toLowerCase()
    .replace((0, _rulesContract.autocheck).textStripRegExp(), " ")
    .replace(
      /\s+/g,
      " "
    )
    .trim()
}
function isAutocheckCheckbox(rule) {
  let checkboxCount = rule.$checkboxs?.length ?? (rule.$input ? 1 : 0);
  if (1 !== checkboxCount) return false;
  let checkboxInput = rule.$checkboxs?.[0] || rule.$input,
    checkboxText = [rule.label, ...rule.options || [], checkboxInput?.name, checkboxInput?.id].map(normalizeCheckboxText)
      .join(" ");
  return (0, _rulesContract.autocheck).keywords().some(keyword => checkboxText.includes(keyword))
}
class Lever extends _baseFiller.BaseFiller {
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: {
        handler: (rule, values) => {
          let value = values?.[0];
          return null != value
            && "" !== String(value).trim()
            && (rule.$input && rule.$input.matches((0, _rulesContract.locationField).inputCss())
              ? (0, _operations.handleLocationInput)(rule, value)
              : (0, _operations.fillInputTextField)(rule.$input, String(value ?? "")))
        },
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.SELECT]: {
        handler: (rule, values) => (0, _operations.fillSelectField)(rule, values),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.CHECKBOX]: {
        handler: (rule, values) => (0, _operations.fillCheckboxField)(rule, values),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.RADIOGROUP]: {
        handler: (rule, values) => (0, _operations.fillRadioGroupFiled)(rule, values),
        options: { expectArray: true }
      }
    }
  }
  getSiteName() {
    return "lever"
  }
  ensureAutocheckCheckboxAnswers(rules) {
    (!this.answer.regular || "object" != typeof this.answer.regular || Array.isArray(this.answer.regular))
      && (this.answer.regular = {});
    let regularAnswers = this.answer.regular,
      hasAnswerForLabel = label => Object.keys(regularAnswers).some(answerKey => (0, _answer.isMatched)(label, answerKey));
    for (let rule of rules)
      rule.type === _enums.FIELD_TYPE.CHECKBOX
        && isAutocheckCheckbox(rule)
        && !hasAnswerForLabel(rule.label)
        && (regularAnswers[rule.label] = rule.options?.[0] || rule.label || (0, _rulesContract.autocheck).defaultValue())
  }
  async runPreFillForm() {
    this.taskQueue.add(_operations.preFillForm),
      await this.taskQueue.run()
  }
  async extractFormRules() {
    return (0, _rules.extractRules)()
  }
  formatAnswer(answer) {
    return (0, _answer2.formatAnswer)(answer)
  }
  async doFillForm(fromAgent = false) {
    await this.initializeFillForm();
    let rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    let answerResult = await this.requestFormAnswers(rules, fromAgent);
    return "string" == typeof answerResult
      ? answerResult
      : (answerResult && (this.answer = answerResult),
        this.ensureAutocheckCheckboxAnswers(rules),
        await this.fillRegularFields(rules),
        await this.fillCoverLetterFields(),
        await this.bindSubmitButtonTracking(rules),
        await this.handleResumeUpload(),
        this.watchManualFieldProgress(rules),
        await this.finalizeFillForm())
  }
  async handleResumeUpload() {
    this.disableUploadResume
      ? (await (0, _operations.removeResume)(),
        this.progressTracker.updateMissedProgress((0, _rulesContract.resume).fieldLabel()))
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
  getSubmitButtonSelector() {
    return (0, _rulesContract.submit).buttonXp()
  }
  getSubmitSuccessSelectors() {
    return (0, _rulesContract.submit).successXpList()
  }
  async getAutofillSnapshot(_formRules) {
    return (0, _rules.getFormSnapshot)()
  }
  async getSubmitSnapshot() {
    return (0, _rules.getFormSnapshot)()
  }
  submitApplication() {
    let submitButtonXpath = (0, _rulesContract.submit).exactButtonXp(),
      submitButton = (0, _xpath.getFirstOrderedNodeSafe)(submitButtonXpath);
    submitButton && submitButton?.click()
  }
}

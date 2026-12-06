var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "Breezy", () => Breezy);
var _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _answer2 = require("~contents/sites/breezy/answer"),
  _operations = require("~contents/sites/breezy/operations"),
  _rules = require("~contents/sites/breezy/rules"),
  _dom2 = require("~core/dom"),
  _enums = require("~core/enums"),
  _url = require("~store/url"),
  _baseFiller = require("../base-filler"),
  _rules2 = require("./rules");
function hasRequiredMarker(element) {
  return !!element
    && (element.classList.contains("required")
      || "true" === element.getAttribute("data-required")
      || "true" === element.getAttribute("aria-required")
      || !!element.querySelector(".required, [data-required='true']"))
}
function isSectionRequired(textarea) {
  let section = textarea.closest(".section");
  if (!section) return false;
  let sectionHeader = section.querySelector('h3, label, .section-header, [role="heading"]');
  return hasRequiredMarker(sectionHeader)
}
function isFieldContainerRequired(textarea) {
  let fieldContainer = textarea.closest(".field, .form-group, .input, .textarea") ?? textarea.parentElement;
  return hasRequiredMarker(fieldContainer)
}
function isCoverLetterRequired(textarea) {
  return isSectionRequired(textarea)
    || isFieldContainerRequired(textarea)
    || textarea.required
    || "true" === textarea.getAttribute("aria-required")
    || hasRequiredMarker(textarea)
}
class Breezy extends _baseFiller.BaseFiller {
  getSiteName() {
    return "breezy"
  }
  getElementRulesRequestUrl() {
    return this.breezyAutofillRequestUrl
  }
  async checkCoverLetter() {
    let coverLetterTextarea = (0, _rules.findCoverLetterTextarea)(),
      coverLetterStatus = "";
    coverLetterTextarea && (coverLetterStatus = isCoverLetterRequired(coverLetterTextarea) ? "required" : "optional"),
      (0, _dom.postCoverLetterStatus)(coverLetterStatus)
  }
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: (rule, answer) => (0, _operations.fillInputField)(rule.$input, answer),
      [_enums.FIELD_TYPE.NUMBER]: (rule, answer) => (0, _operations.fillNumberField)(rule.$input, answer),
      [_enums.FIELD_TYPE.CHECKBOX]: {
        handler: (rule, answer) => (0, _operations.fillCheckboxField)(rule.$checkboxs, answer),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.RADIO]: (rule, answer) => (0, _operations.fillRadioField)(rule.$input, answer),
      [_enums.FIELD_TYPE.SELECT]: {
        handler: (rule, answer) => (0, _operations.fillSelectField)(rule.$input, answer),
        options: { expectArray: true }
      },
      [_enums.FIELD_TYPE.DATE]: (rule, answer) => (0, _operations.fillDateField)(rule.$input, answer)
    }
  }
  formatAnswer(answer) {
    return (0, _answer2.formatAnswer)(answer)
  }
  async extractFormRules() {
    let rules = await (0, _rules.getRules)();
    return (0, _rules.findAndRemoveRule)(rules, "Resume"), rules
  }
  async runPreFillForm() {
    this.taskQueue.add(_operations.preFillForm),
      await this.taskQueue.run()
  }
  async handleResumeUpload() {
    this.disableUploadResume
      ? this.progressTracker.updateMissedProgress("Resume")
      : (this.taskQueue.add(async() => {
        await (0, _operations.uploadResume)(this.resumeInfo)
      }),
        await this.taskQueue.run())
  }
  async fillEducationAndEmployment(_formRules) {
    if (await (0, _operations.clickAddItemButton)(
      document,
      _rules2.hardCodeConfig[_rules2.HARDCODE_KEY.education].addButton,
      this.answer.education.length - 1
    ),
      await (0, _operations.clickAddItemButton)(
        document,
        _rules2.hardCodeConfig[_rules2.HARDCODE_KEY.workExperience].addButton,
        this.answer.workExperience.length - 1
      ),
      this.answer.education.length > 0) {
      let educationRules = (0, _rules.processEduOrWorkExpRules)(true) || [];
      (0, _dom2.setSectionResultFocusRules)("education", educationRules);
      let educationOperations = (0, _answer.getEducationOperations)(
        educationRules,
        this.answer.education,
        this.operationConfig,
        undefined,
        (0, _answer.sectionProgressCallbacks)("Education", this.progressTracker)
      );
      for (let operation of educationOperations) this.taskQueue.add(operation);
      await this.taskQueue.run()
    }
    if (this.answer.workExperience.length > 0) {
      let employmentRules = (0, _rules.processEduOrWorkExpRules)(false) || [];
      (0, _dom2.setSectionResultFocusRules)("employment", employmentRules);
      let employmentOperations = (0, _answer.getEmploymentOperations)(
        employmentRules,
        this.answer.workExperience,
        this.operationConfig,
        undefined,
        (0, _answer.sectionProgressCallbacks)("Employment", this.progressTracker)
      );
      for (let operation of employmentOperations) this.taskQueue.add(operation);
      await this.taskQueue.run()
    }
  }
  async executeSiteSpecificSteps(rules) {
    await this.bindSubmitButtonTracking(rules),
      this.taskQueue.add(() => {
        (0, _operations.blurPage)()
      }),
      await this.taskQueue.run()
  }
  getSubmitButtonSelector() {
    return (0, _rules.getBreezySubmitButtonXpath)()
  }
  async getAutofillSnapshot(rules) {
    return (0, _operations.getSnapshot)(rules)
  }
  async getSubmitSnapshot() {
    let rules = await this.extractFormRules();
    return (0, _operations.getSnapshot)(rules)
  }
  async doFillForm(fromAgent = false) {
    this.breezyAutofillRequestUrl = undefined;
    let stabilizedLocation = (0, _operations.stabilizeBreezyAngularLocation)();
    this.breezyAutofillRequestUrl = stabilizedLocation?.preservedAutofillUrl || (0, _url.useUrlStore).getState().currentTabUrl || undefined,
      await this.initializeFillForm(),
      await this.handleResumeUpload(),
      await (0, _operations.ensureEducationAndWorkExperienceContainers)();
    let formRules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(formRules);
    let abortReason = await this.fetchFormAnswers(formRules, fromAgent);
    return "string" == typeof abortReason
      ? abortReason
      : (await this.fillRegularFields(formRules),
        await this.fillEducationAndEmployment(formRules),
        await this.fillCoverLetterFields(),
        await this.executeSiteSpecificSteps(formRules),
        await this.finalizeFillForm())
  }
  submitApplication() {
    let submitButton = document.querySelector('button[type="submit"], input[type="submit"]');
    (0, _operations.submitObserver)(submitButton),
      submitButton && submitButton.click()
  }
}

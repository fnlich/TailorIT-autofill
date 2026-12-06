var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "GreenhouseCustom", () => GreenhouseCustom);
var _messaging = require("@plasmohq/messaging"),
  _baseFiller = require("~contents/sites/base-filler"),
  _jobCountry = require("~contents/sites/greenhouse/job-country"),
  _answer = require("~contents/methods/answer"),
  _cancellation = require("~contents/methods/cancellation"),
  _dom = require("~contents/methods/dom"),
  _greenhouseCustom = require("~core/greenhouse-custom"),
  _enums = require("~core/enums"),
  _delay = require("~utils/delay"),
  _operations = require("./operations"),
  _rules = require("./rules");
class GreenhouseCustom extends _baseFiller.BaseFiller {
  getSiteName() {
    return "greenhouse"
  }
  getFieldHandlers() {
    let fillField = (rule, answer) => (0, _operations.fillGreenhouseCustomField)(rule.greenhouseCustomField, answer);
    return {
      [_enums.FIELD_TYPE.TEXT]: fillField,
      [_enums.FIELD_TYPE.SELECT]: fillField,
      [_enums.FIELD_TYPE.RADIO]: fillField,
      [_enums.FIELD_TYPE.CHECKBOX]: fillField
    }
  }
  getFormAnswerContext() {
    return this.postingCountry?.pageUrl === window.location.href ? this.postingCountry.context : undefined
  }
  async extractFormRules() {
    this.fields = [], this.postingCountry = undefined;
    let pageUrl = window.location.href,
      source = (0, _greenhouseCustom.resolveGreenhouseCustomSource)(pageUrl);
    if (!source) return [];
    let response = await (0, _messaging.sendToBackground)({ name: "getGreenhouseCustomJob", body: { pageUrl: pageUrl } });
    if ((0, _cancellation.checkpoint)(),
      !response?.ok || window.location.href !== pageUrl) return [];
    this.postingCountry = {
      pageUrl: pageUrl,
      context: (0, _jobCountry.readGreenhousePageJobCountry)(document, response.job)
    };
    let discovery = (0, _greenhouseCustom.discoverGreenhouseCustomFields)(document, source, response.job);
    return this.fields = discovery.fields,
      (0, _rules.buildGreenhouseCustomRules)(this.fields)
  }
  async checkCoverLetter() {
    let source = (0, _greenhouseCustom.resolveGreenhouseCustomSource)(window.location.href),
      coverLetterInputs = source ? Array.from(document.querySelectorAll('input[type="file"][name="cover_letter"]')) : [];
    (0, _dom.postCoverLetterStatus)(1 === coverLetterInputs.length ? coverLetterInputs[0].required ? "required" : "optional" : "")
  }
  async handleResumeUpload() {
    for (let field of this.fields.filter(candidateField => "file" === candidateField.kind)) {
      let label = "resume" === field.name ? "Resume/CV" : "cover_letter" === field.name ? "Cover Letter" : null;
      if (!label) continue;
      this.progressTracker.updateFieldRequiredStatus({
        label: label,
        required: field.required,
        ..."Cover Letter" === label ? { type: "file" } : {}
      });
      let fetchFiles = "Resume/CV" === label
        ? !this.disableUploadResume && this.resumeInfo?.id ? () => (0, _answer.fetchPdfAsBlob)(this.resumeInfo) : null
        : this.coverLetter?.coverLetterId ? () => (0, _answer.fetchCoverLetterPdfAsBlob)(this.coverLetter) : null;
      if (!fetchFiles) {
        this.progressTracker.updateMissedProgress(label);
        continue
      }
      try {
        let dataTransfer = await fetchFiles();
        if ((0, _cancellation.checkpoint)(),
          !(0, _greenhouseCustom.isGreenhouseCustomFieldCurrent)(field)) {
          this.progressTracker.updateMissedProgress(label);
          continue
        }
        let input = field.input,
          maxSize = Number(input.getAttribute("data-max-size"));
        if (maxSize > 0 && Array.from(dataTransfer.files).some(file => file.size > maxSize)) {
          this.progressTracker.updateMissedProgress(label);
          continue
        }
        let isUploaded = false;
        await (0, _dom.uploadFiles)(input, dataTransfer, () => {}, () => {
          isUploaded = true
        }, label, field.required),
          await (0, _delay.delay)(150);
        let inputFiles = Array.from(input.files || []),
          expectedFiles = Array.from(dataTransfer.files);
        isUploaded
          && (0, _greenhouseCustom.isGreenhouseCustomFieldCurrent)(field)
          && input.checkValidity()
          && "true" !== input.getAttribute("aria-invalid")
          && inputFiles.length > 0
          && inputFiles.length === expectedFiles.length
          && inputFiles.every((inputFile, index) => inputFile === expectedFiles[index])
          ? this.progressTracker.updateFilledProgress(label)
          : this.progressTracker.updateMissedProgress(label)
      } catch (error) {
        (0, _cancellation.checkpoint)(),
          this.progressTracker.updateMissedProgress(label)
      }
    }
  }
  getSubmitButtonSelector() {
    return null
  }
  async getAutofillSnapshot(_options) {
    return (0, _operations.getGreenhouseCustomSnapshot)(this.fields)
  }
  async getSubmitSnapshot() {
    return (0, _operations.getGreenhouseCustomSnapshot)(this.fields)
  }
  submitApplication() {}
  constructor(...args) {
    super(...args), this.fields = []
  }
}

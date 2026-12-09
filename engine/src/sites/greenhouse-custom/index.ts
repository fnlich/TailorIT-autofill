import { sendToBackground } from "../../platform/messaging";
import { BaseFiller } from "../base-filler";
import { readGreenhousePageJobCountry } from "../greenhouse/job-country";
import { fetchPdfAsBlob, fetchCoverLetterPdfAsBlob } from "../../fill/methods/answer";
import { checkpoint } from "../../fill/methods/cancellation";
import { postCoverLetterStatus, uploadFiles } from "../../fill/methods/dom";
import { resolveGreenhouseCustomSource, discoverGreenhouseCustomFields, isGreenhouseCustomFieldCurrent } from "../../core/greenhouse-custom";
import { FIELD_TYPE } from "../../constants/core-enums";
import { delay } from "../../utils/delay";
import { fillGreenhouseCustomField, getGreenhouseCustomSnapshot } from "./operations";
import { buildGreenhouseCustomRules } from "./rules";
export class GreenhouseCustom extends BaseFiller {
  declare disableUploadResume: any;
  declare fields: any;
  declare postingCountry: any;
  getSiteName() {
    return "greenhouse";
  }
  getFieldHandlers() {
    const fillField = (rule, answer) => fillGreenhouseCustomField(rule.greenhouseCustomField, answer);
    return {
      [FIELD_TYPE.TEXT]: fillField,
      [FIELD_TYPE.SELECT]: fillField,
      [FIELD_TYPE.RADIO]: fillField,
      [FIELD_TYPE.CHECKBOX]: fillField
    };
  }
  getFormAnswerContext() {
    return this.postingCountry?.pageUrl === window.location.href ? this.postingCountry.context : undefined;
  }
  async extractFormRules() {
    this.fields = [];
    this.postingCountry = undefined;
    const pageUrl = window.location.href;
    const source = resolveGreenhouseCustomSource(pageUrl);
    if (!source) return [];
    const response = await sendToBackground({
      name: "getGreenhouseCustomJob",
      body: {
        pageUrl
      }
    });
    checkpoint();
    if (!response?.ok || window.location.href !== pageUrl) return [];
    this.postingCountry = {
      pageUrl,
      context: readGreenhousePageJobCountry(document, response.job)
    };
    const discovery = discoverGreenhouseCustomFields(document, source, response.job);
    this.fields = discovery.fields;
    return buildGreenhouseCustomRules(this.fields);
  }
  async checkCoverLetter() {
    const source = resolveGreenhouseCustomSource(window.location.href);
    const coverLetterInputs = source ? Array.from(document.querySelectorAll('input[type="file"][name="cover_letter"]')) : [];
    postCoverLetterStatus(coverLetterInputs.length === 1 ? (coverLetterInputs[0] as any).required ? "required" : "optional" : "");
  }
  async handleResumeUpload() {
    for (const field of this.fields.filter(candidateField => candidateField.kind === "file")) {
      const label = field.name === "resume" ? "Resume/CV" : field.name === "cover_letter" ? "Cover Letter" : null;
      if (!label) continue;
      this.progressTracker.updateFieldRequiredStatus({
        label,
        required: field.required,
        ...(label === "Cover Letter" ? {
          type: "file"
        } : {})
      });
      const fetchFiles = label === "Resume/CV" ? !this.disableUploadResume && this.resumeInfo?.id ? () => fetchPdfAsBlob(this.resumeInfo) : null : this.coverLetter?.coverLetterId ? () => fetchCoverLetterPdfAsBlob(this.coverLetter) : null;
      if (!fetchFiles) {
        this.progressTracker.updateMissedProgress(label);
        continue;
      }
      try {
        const dataTransfer = await fetchFiles();
        checkpoint();
        if (!isGreenhouseCustomFieldCurrent(field)) {
          this.progressTracker.updateMissedProgress(label);
          continue;
        }
        const input = field.input;
        const maxSize = Number(input.getAttribute("data-max-size"));
        if (maxSize > 0 && Array.from(dataTransfer.files).some(file => file.size > maxSize)) {
          this.progressTracker.updateMissedProgress(label);
          continue;
        }
        let isUploaded = false;
        await uploadFiles(input, dataTransfer, () => {}, () => {
          isUploaded = true;
        }, label, field.required);
        await delay(150);
        const inputFiles = Array.from(input.files || []);
        const expectedFiles = Array.from(dataTransfer.files);
        if (isUploaded && isGreenhouseCustomFieldCurrent(field) && input.checkValidity() && input.getAttribute("aria-invalid") !== "true" && inputFiles.length > 0 && inputFiles.length === expectedFiles.length && inputFiles.every((inputFile, index) => inputFile === expectedFiles[index])) this.progressTracker.updateFilledProgress(label);else this.progressTracker.updateMissedProgress(label);
      } catch (error) {
        checkpoint();
        this.progressTracker.updateMissedProgress(label);
      }
    }
  }
  getSubmitButtonSelector() {
    return null;
  }
  async getAutofillSnapshot(_options) {
    return getGreenhouseCustomSnapshot(this.fields);
  }
  async getSubmitSnapshot() {
    return getGreenhouseCustomSnapshot(this.fields);
  }
  submitApplication() {}
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.fields = [];
  }
}

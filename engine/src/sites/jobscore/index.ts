import { getEmploymentOperations, getEducationOperations } from "../../fill/methods/answer";
import { markTextCoverLetterRules } from "../../fill/methods/cover-letter";
import { postCoverLetterStatus } from "../../fill/methods/dom";
import { postStatus } from "../../fill/methods/track";
import { BaseFiller } from "../base-filler";
import { setSectionResultFocusRules } from "../../core/dom";
import { FIELD_TYPE, MESSAGE_EVENTS } from "../../constants/core-enums";
import { getFirstOrderedNode } from "../../core/xpath";
import { IFRAME_EVENTS } from "../../constants/enums";
import { useAutofillInfoStore } from "../../store/autofill-info";
import { delay } from "../../utils/delay";
import { cleanObject } from "../../utils/string";
import { formatAnswer } from "./answers";
import { orderJobScoreContactRules, getJobScoreLocationRetryRules, applyJobScoreLocationFallbacks } from "./contact-rule-order";
import { partitionJobScoreContactRules, runJobScoreCountryPrefill, prefillJobScoreCountry, waitForJobScoreStateProvinceControl } from "./country";
import { preFillForm, fillCoverLetterField, fillInputTextField, fillSelectField, fillCheckboxField, fillRadioGroupFiled, resetFilledElementsForNewRun, clickSeeButton, cleanRules, hasJobScoreAttachedResume, isResumeOnlyPage, getResumeOnlyPageRequiredFields, addEducationFormElements, normalizeWorkExperienceRecords, addEmploymentFormElements, restoreResumeProgressAfterRulesUpdate, orderWorkExperienceByDom, normalizeEducationRecords, syncResumeFilledProgress, removeResume, uploadResume } from "./operations";
import { consumeJobScoreImportedResume, getJobScoreResumeEntry } from "./resume-flow";
import { extractRules, extractIframeFormRules, extractEmploymentRules as extractEmploymentRulesFromRules, extractEducationRules as extractEducationRulesFromRules, getFormSnapshot } from "./rules";
import * as rulesModule from "./rules";
export class JobScore extends BaseFiller {
  declare currentRunAutofillInfo: any;
  declare currentRunCountry: any;
  declare currentRunCountryPrefilled: any;
  declare disableUploadResume: any;
  declare lastFullAutofillSnapshot: any;
  declare lastFullSubmitSnapshot: any;
  async extractComboQuestionRules() {
    return markTextCoverLetterRules(await this.extractFormRules(true));
  }
  async checkCoverLetter() {
    await preFillForm();
    const coverLetterRules = await extractRules("div.js-section-cover-letter");
    const coverLetterRule = coverLetterRules.find(rule => {
      const input = rule.$input;
      const normalizedLabel = rule.label?.toLowerCase().replace(/[^a-z]+/g, " ").trim();
      return input?.name === "cover_letter" || input?.id === "cover_letter" || normalizedLabel === "cover letter";
    });
    if (!coverLetterRule) {
      postCoverLetterStatus("");
      return;
    }
    postCoverLetterStatus(coverLetterRule.required ? "required" : "optional");
  }
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: (rule, answers) => {
        const firstAnswer = answers?.[0];
        rule.label;
        rule.$input.id;
        rule.$input.name;
        rule.$input.closest(".js-section-questions");
        if (!firstAnswer) return;
        const isCoverLetterField = rule.$input.name === "cover_letter" || rule.$input.id === "cover_letter" || rule.label?.toLowerCase().includes("cover letter") || rule.$input.closest(".js-section-cover-letter") !== null;
        return isCoverLetterField ? fillCoverLetterField(String(firstAnswer ?? "")) : fillInputTextField(rule.$input, String(firstAnswer ?? ""));
      },
      [FIELD_TYPE.NUMBER]: (rule, answers) => fillInputTextField(rule.$input, String(answers?.[0] ?? "")),
      [FIELD_TYPE.SELECT]: (rule, answers) => {
        const input = rule.$input;
        rule.label;
        input?.id;
        input?.name;
        input?.closest(".js-section-questions");
        return fillSelectField(rule, answers);
      },
      [FIELD_TYPE.CHECKBOX]: (rule, answers) => {
        const input = rule.$input;
        rule.label;
        input?.id;
        input?.name;
        input?.closest(".js-section-questions");
        return fillCheckboxField(rule, answers);
      },
      [FIELD_TYPE.RADIOGROUP]: (rule, answers) => {
        const input = rule.$input;
        rule.label;
        input?.id;
        input?.name;
        input?.closest(".js-section-questions");
        return fillRadioGroupFiled(rule, answers);
      }
    };
  }
  async fillIframeForm(fromAgent = false) {
    await this.initializeFillForm();
    resetFilledElementsForNewRun();
    const rules = await this.extractAndPrepareFormRules();
    this.progressTracker.setFieldsRequiredStatus(rules);
    const answersResult = await this.fetchFormAnswers(rules, fromAgent);
    return typeof answersResult === "string" ? answersResult : (await this.fillRegularFields(rules), await this.fillCoverLetterFields(), await this.executeSiteSpecificSteps(rules), postStatus("filling", this.progressTracker.fieldStatus, this.timeTrace), window.top?.postMessage(cleanObject({
      type: MESSAGE_EVENTS.autoFillResultFromIframe,
      data: this.progressTracker.fieldStatus
    }), {
      targetOrigin: "*"
    }), this.progressTracker.generateFinalProgress());
  }
  async extractFormRules(skipExpandSections = false) {
    if (this.isRunningInJobScoreIframe()) return await extractIframeFormRules();
    if (!skipExpandSections) {
      await Promise.all([clickSeeButton('.js-area-container.experience[data-display="preview"] .js-link-edit-area-toggler[data-context="edit-area-data"]'), clickSeeButton('.js-area-container.education[data-display="preview"] .js-link-edit-area-toggler[data-context="edit-area-data"]')]);
      await delay(500);
    }
    const allRules = [];
    const contactRules = await extractRules("div.js-area-container.contact");
    allRules.push(...contactRules);
    const coverLetterRules = await extractRules("div.js-section-cover-letter");
    allRules.push(...coverLetterRules);
    const employmentRules = await extractEmploymentRulesFromRules(".js-area-container.experience[data-display='form']");
    allRules.push(...employmentRules);
    const educationRules = await extractEducationRulesFromRules('.js-area-container.education[data-display="form"]');
    allRules.push(...educationRules);
    const questionRules = await extractRules("div.js-section-questions");
    allRules.push(...questionRules);
    const cleanedRules = cleanRules(allRules);
    return cleanedRules;
  }
  getSiteName() {
    return "jobscore";
  }
  isRunningInIframe() {
    return window.top !== window.self;
  }
  isRunningInJobScoreIframe() {
    if (!this.isRunningInIframe()) return false;
    const currentUrl = window.location.href;
    if (currentUrl.startsWith("about:blank") || currentUrl.startsWith("about:")) return false;
    const isJobScoreUrl = currentUrl.includes("jobscore.com") || currentUrl.includes("jobscore.co");
    const hasFormElements = document.querySelector(".js-section-container") !== null || document.querySelector("form") !== null || document.querySelector(".js-area-container") !== null;
    return isJobScoreUrl && hasFormElements;
  }
  hasOFCCPIframe() {
    if (this.isRunningInIframe()) return false;
    const iframes = document.getElementsByTagName("iframe");
    for (const iframe of iframes) {
      if (!iframe.src) continue;
      const isOFCCPIframe = iframe.src.includes("ofccp/form?job_id=") && iframe.src.includes("&internal_board=");
      if (isOFCCPIframe) return true;
    }
    return false;
  }
  hasCrossOriginJobScoreIframe() {
    if (this.isRunningInIframe()) return false;
    const iframes = document.getElementsByTagName("iframe");
    for (const iframe of iframes) {
      if (!iframe.src) continue;
      const isJobScoreIframe = iframe.src.includes("jobscore.com") || iframe.src.includes("jobscore.co");
      if (isJobScoreIframe) try {
        const iframeDocument = iframe.contentDocument || iframe.contentWindow?.document;
        if (!iframeDocument) return true;
      } catch (error) {
        return true;
      }
    }
    return false;
  }
  triggerJobScoreIframeFill(fromAgent = false) {
    if (!this.hasCrossOriginJobScoreIframe()) return;
    const iframes = document.getElementsByTagName("iframe");
    for (const iframe of iframes) {
      if (!iframe.src) continue;
      const isJobScoreIframe = iframe.src.includes("jobscore.com") || iframe.src.includes("jobscore.co");
      if (!isJobScoreIframe) continue;
      const checkInterval = setInterval(() => {
        if (window.iframeLoaded) {
          iframe.contentWindow?.postMessage({
            type: IFRAME_EVENTS.EXECUTE_IFRAME_FUNCTION,
            data: {
              timestamp: Date.now(),
              fromAgent
            },
            url: iframe.src
          }, "*");
          clearInterval(checkInterval);
        }
      }, 500);
      setTimeout(() => {
        clearInterval(checkInterval);
      }, 10000);
    }
  }
  async getAutofillSnapshot(_formRules) {
    const fullSnapshot = (await getFormSnapshot()) || {};
    this.lastFullAutofillSnapshot = fullSnapshot;
    const {
      education,
      employment,
      ...restSnapshot
    } = fullSnapshot;
    return restSnapshot;
  }
  async getSubmitSnapshot() {
    const fullSnapshot = (await getFormSnapshot()) || {};
    this.lastFullSubmitSnapshot = fullSnapshot;
    const {
      education,
      employment,
      ...restSnapshot
    } = fullSnapshot;
    return restSnapshot;
  }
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
  getAdditionalAutofillSnapshotData(_formRules) {
    return this.extractEducationEmploymentAdditional(this.lastFullAutofillSnapshot);
  }
  getAdditionalSubmitSnapshotData() {
    return this.extractEducationEmploymentAdditional(this.lastFullSubmitSnapshot);
  }
  submitApplication() {
    const submitButtonSelector = this.getSubmitButtonSelector();
    if (!submitButtonSelector) return;
    const submitButton = getFirstOrderedNode(submitButtonSelector) as HTMLButtonElement;
    if (submitButton) submitButton?.click();
  }
  async doFillForm(fromAgent = false) {
    if (this.isRunningInJobScoreIframe()) return await this.fillIframeForm(fromAgent);
    if (this.hasOFCCPIframe()) return new Promise(resolve => {
      const handleMessage = event => {
        if (event.data.type === MESSAGE_EVENTS.autoFillResultFromIframe) {
          window.removeEventListener("message", handleMessage);
          resolve(event.data.data);
        }
      };
      window.addEventListener("message", handleMessage);
      setTimeout(() => {
        window.removeEventListener("message", handleMessage);
        this.progressTracker.clear();
        resolve(this.progressTracker.generateFinalProgress());
      }, 60000);
    });
    const importedResume = consumeJobScoreImportedResume();
    if (importedResume) this.resumeInfo = importedResume;
    await this.initializeFillForm();
    resetFilledElementsForNewRun();
    const resumeEntry = (!this.disableUploadResume && !importedResume && !hasJobScoreAttachedResume() && getJobScoreResumeEntry()) as any;
    // 2026-12-10 (the audit's S1-04, S4-02, S7-01): a page whose résumé section offers only JobScore's import link. The
    // reference opened the import in a new tab brought to the front (openJobScoreResumeFlow), where its helper app
    // uploaded the résumé and went on with the application in that tab, this one left unfilled. Nothing drives such a
    // tab here, and none may be brought forward (the owner's D2): the fill waited 120 s and failed, the résumé never
    // attached. The résumé is the person's now (Resume/CV missed), and the rest of the form is filled.
    if (resumeEntry) {
      this.progressTracker.updateFieldRequiredStatus({
        label: "Resume/CV",
        required: true
      });
      this.progressTracker.updateMissedProgress("Resume/CV");
    }
    const initialRules = await this.extractAndPrepareFormRules();
    if (isResumeOnlyPage()) {
      this.progressTracker.setFieldsRequiredStatus(getResumeOnlyPageRequiredFields(initialRules));
      await this.handleResumeUpload();
      return this.finalizeFillForm();
    }
    if (importedResume || hasJobScoreAttachedResume()) {
      this.progressTracker.updateFieldRequiredStatus({
        label: "Resume/CV",
        required: true
      });
      this.progressTracker.updateFilledProgress("Resume/CV");
    } else if (!resumeEntry) await this.handleResumeUpload();
    const answersResult = await this.fetchFormAnswers(initialRules, fromAgent);
    if (typeof answersResult === "string") return answersResult;
    if (this.answer.education && Array.isArray(this.answer.education)) await addEducationFormElements(this.answer.education);
    if (this.answer.workExperience && Array.isArray(this.answer.workExperience)) {
      this.answer.workExperience = normalizeWorkExperienceRecords(this.answer.workExperience);
      await addEmploymentFormElements(this.answer.workExperience);
    }
    const formRules = this.prepareCoverLetterRules(await this.extractFormRules(true));
    const resumeStatusBefore = this.progressTracker.fieldStatus.fieldRequiredStatus.find(fieldStatus => fieldStatus.label === "Resume/CV");
    const wasResumeFilled = this.progressTracker.fieldStatus.filledFields.includes("Resume/CV");
    this.progressTracker.setFieldsRequiredStatus(formRules);
    restoreResumeProgressAfterRulesUpdate({
      resumeStatusBefore: resumeStatusBefore ?? undefined,
      wasResumeFilled,
      updateFieldRequiredStatus: this.progressTracker.updateFieldRequiredStatus,
      updateFilledProgress: this.progressTracker.updateFilledProgress
    });
    const contactRules = formRules.filter(rule => rule.type !== FIELD_TYPE.EDUCATION && rule.type !== FIELD_TYPE.EMPLOYMENT && "$input" in rule && rule.$input?.closest(".js-area-container.contact") !== null);
    if (contactRules.length > 0) {
      const {
        mainCountryRules,
        regularRules
      } = partitionJobScoreContactRules(contactRules);
      if (this.currentRunCountryPrefilled) for (const countryRule of mainCountryRules) this.progressTracker.updateFilledProgress(countryRule.label);
      await this.fillRegularFields(orderJobScoreContactRules(regularRules));
      const locationRetryRules = getJobScoreLocationRetryRules(await extractRules("div.js-area-container.contact"));
      if (locationRetryRules.length > 0) {
        const retryAnswers = await this.requestFormAnswers(locationRetryRules, fromAgent, {
          updateTimeTrace: false
        });
        if (typeof retryAnswers === "string") return retryAnswers;
        if (retryAnswers) this.mergeComboQuestionAnswer(retryAnswers, locationRetryRules);
        resetFilledElementsForNewRun();
        this.answer.regular = applyJobScoreLocationFallbacks(this.answer.regular, this.currentRunAutofillInfo);
        await this.fillRegularFields(locationRetryRules);
      }
    }
    if (this.answer.workExperience && Array.isArray(this.answer.workExperience)) {
      const {
        extractEmploymentRules
      } = await rulesModule;
      const employmentRules = await extractEmploymentRules(".js-area-container.experience[data-display='form']");
      setSectionResultFocusRules("employment", employmentRules);
      const orderedWorkExperience = orderWorkExperienceByDom(employmentRules, this.answer.workExperience, normalizeWorkExperienceRecords);
      const employmentOperations = getEmploymentOperations(employmentRules, orderedWorkExperience, this.operationConfig, undefined, {
        onCompleted: () => {
          if (employmentRules.length > 0) this.progressTracker.updateFilledProgress("Employment");
        },
        onSkipped: () => this.progressTracker.updateMissedProgress("Employment"),
        onSectionResultChanged: this.progressTracker.updateSectionResult
      });
      for (const operation of employmentOperations) this.taskQueue.add(operation);
      await this.taskQueue.run();
    }
    if (this.answer.education && Array.isArray(this.answer.education)) {
      const educationRecords = normalizeEducationRecords(this.answer.education);
      const {
        extractEducationRules
      } = await rulesModule;
      const educationRules = await extractEducationRules('.js-area-container.education[data-display="form"]');
      setSectionResultFocusRules("education", educationRules);
      const educationOperations = getEducationOperations(educationRules, educationRecords, this.operationConfig, undefined, {
        onCompleted: () => {
          if (educationRules.length > 0) this.progressTracker.updateFilledProgress("Education");
        },
        onSkipped: () => this.progressTracker.updateMissedProgress("Education"),
        onSectionResultChanged: this.progressTracker.updateSectionResult
      });
      for (const operation of educationOperations) this.taskQueue.add(operation);
      await this.taskQueue.run();
    }
    const questionRules = formRules.filter(rule => rule.type !== FIELD_TYPE.EDUCATION && rule.type !== FIELD_TYPE.EMPLOYMENT && "$input" in rule && rule.$input?.closest(".js-section-questions") !== null);
    if (questionRules.length > 0) await this.fillRegularFields(questionRules);
    await this.fillCoverLetterFields();
    const comboResult = await this.runComboQuestionAutofillIfNeeded(formRules, fromAgent);
    if (typeof comboResult === "string") return comboResult;
    const finalRules = comboResult;
    await this.fillCoverLetterFields();
    await this.executeSiteSpecificSteps(finalRules);
    if (!this.disableUploadResume) syncResumeFilledProgress(this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    return this.finalizeFillForm();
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
    this.currentRunCountry = null;
    this.currentRunCountryPrefilled = false;
    this.currentRunAutofillInfo = null;
    const prefillResult = await runJobScoreCountryPrefill({
      preFillForm,
      fetchAutofillInfo: async () => {
        const autofillInfo = await useAutofillInfoStore.getState().fetchAutofillInfo();
        this.currentRunAutofillInfo = autofillInfo;
        return autofillInfo;
      },
      prefillCountry: country => prefillJobScoreCountry(country),
      waitForStateProvince: async country => {
        await waitForJobScoreStateProvinceControl(country);
      }
    });
    this.currentRunCountry = prefillResult.country;
    this.currentRunCountryPrefilled = prefillResult.prefilled;
  }
  getSubmitButtonSelector() {
    return './/button[@id="apply-button" or (@type="submit" and (contains(@class, "js-btn-apply") or contains(@class, "js-btn")))]';
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.hasComboQuestions = true;
    this.lastFullAutofillSnapshot = null;
    this.lastFullSubmitSnapshot = null;
    this.currentRunCountry = null;
    this.currentRunCountryPrefilled = false;
    this.currentRunAutofillInfo = null;
    this.formatAnswer = answer => formatAnswer(answer);
  }
}

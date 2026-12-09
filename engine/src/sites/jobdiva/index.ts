import { getEducationOperations, getEmploymentOperations, getRegularOperations } from "../../fill/methods/answer";
import { sendHttpStatusMessage } from "../../fill/methods/track";
import { BaseFiller } from "../base-filler";
import { FIELD_TYPE } from "../../constants/core-enums";
import { setSectionResultFocusRules } from "../../core/dom";
import { CUSTOM_ERROR_CODES } from "../../utils/http-status";
import { useAutofillInfoStore } from "../../store/autofill-info";
import { resolveSignupRegistrationEmail } from "../../api/autofill-signup-information";
import { getWorkdaySignupInformation } from "../../store/workday-signup-info";
import { formatAnswer, prepareJobdivaAnswerRequestRules } from "./answer";
import { fillInputTextField, fillSelectField, fillCheckboxField, fillRadioGroupFiled, preFillForm, prefillCountry, uploadResume, addEducationSectionForRoot, addEmploymentSectionForRoot, fillPhoneSectionField } from "./operations";
import { extractRules, excludeJobdivaSignInRules, getEducationRulesForRoot, getExperienceRulesForRoot, getFormSnapshot } from "./rules";
import { findJobdivaSignInFields, fillJobdivaSignInCredentials } from "./signin-credentials";
import { fillJobdivaSignupPasswords } from "./signup-password";
import { resolveJobdivaSurface, isJobdivaFieldWrapper } from "./surface";
export class Jobdiva extends BaseFiller {
  declare static MODAL_SUBMIT_SELECTOR: any;
  declare activeSurface: any;
  declare disableUploadResume: any;
  declare lastFullAutofillSnapshot: any;
  declare lastFullSubmitSnapshot: any;
  static {
    this.MODAL_SUBMIT_SELECTOR = ".job-app-btn .jd-btn-mobile, .job-app-btns .jd-btn-mobile";
  }
  formatAnswer(answer) {
    return formatAnswer(answer);
  }
  async fetchFormAnswers(rules, fromAgent) {
    const requestRules = prepareJobdivaAnswerRequestRules(rules);
    const answer = await this.requestFormAnswers(requestRules, fromAgent);
    if (typeof answer === "string") return answer;
    if (answer) this.answer = answer;
  }
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: (rule, values) => {
        const value = values?.[0];
        if (value != null) return fillInputTextField(rule.$input, String(value ?? ""));
      },
      [FIELD_TYPE.SELECT]: (rule, values) => fillSelectField(rule, values),
      [FIELD_TYPE.CHECKBOX]: (rule, values) => fillCheckboxField(rule, values),
      [FIELD_TYPE.RADIOGROUP]: (rule, values) => fillRadioGroupFiled(rule, values)
    };
  }
  getSiteName() {
    return "jobdiva";
  }
  isVisible(element) {
    if (!element) return false;
    const style = window.getComputedStyle(element);
    return style.display !== "none" && style.visibility !== "hidden" && element.getClientRects().length > 0;
  }
  detectActiveSurface() {
    return resolveJobdivaSurface();
  }
  areRuleInputsCurrent(rules, root) {
    return rules.every(rule => {
      const {
        $input: input,
        children
      } = rule;
      const inputs = Array.isArray(input) ? input : input ? [input] : [];
      return inputs.every(inputElement => inputElement.isConnected && root.contains(inputElement) && isJobdivaFieldWrapper(inputElement.closest(".jd-form-layout, label.jd-checkbox, .radio-buttons-div") || inputElement)) && (!Array.isArray(children) || this.areRuleInputsCurrent(children, root));
    });
  }
  isCurrentSurface(surface, expectedUrl, rules = []) {
    const activeSurface = this.detectActiveSurface();
    return surface.root.isConnected && window.location.href === expectedUrl && activeSurface?.root === surface.root && activeSurface.mode === surface.mode && this.areRuleInputsCurrent(rules, surface.root);
  }
  abortInactiveSurface() {
    this.taskQueue.clear();
    this.progressTracker.clear();
    sendHttpStatusMessage(CUSTOM_ERROR_CODES.NO_ELEMENTS);
    return CUSTOM_ERROR_CODES.NO_ELEMENTS;
  }
  resolveModalSubmitButton(target?) {
    if (this.activeSurface.mode !== "modal") return null;
    if (target instanceof HTMLElement) {
      const submitButton = target.closest(Jobdiva.MODAL_SUBMIT_SELECTOR);
      return submitButton && this.activeSurface.root.contains(submitButton) && submitButton.classList.contains("jd-btn-mobile") ? submitButton : null;
    }
    return this.activeSurface.root.querySelector(Jobdiva.MODAL_SUBMIT_SELECTOR) || null;
  }
  getActiveSubmitButton() {
    if (this.activeSurface.mode === "modal") return this.resolveModalSubmitButton();
    const buttons = Array.from(this.activeSurface.root.querySelectorAll("button.jd-btn")).filter(button => this.isVisible(button));
    return buttons[buttons.length - 1] || null;
  }
  getSubmitTrackingDelegationRoot() {
    return this.activeSurface.root || null;
  }
  resolveDelegatedSubmitButton(target) {
    if (this.activeSurface.mode === "modal") return this.resolveModalSubmitButton(target);
    const clickedButton = target.closest("button.jd-btn");
    const activeButton = this.getActiveSubmitButton();
    return clickedButton && activeButton === clickedButton ? clickedButton : null;
  }
  async extractFormRules() {
    const rules = await extractRules(this.activeSurface.root, this.activeSurface.mode);
    return excludeJobdivaSignInRules(rules, this.activeSurface.root);
  }
  async runPreFillForm() {
    if (this.activeSurface.mode === "regular") {
      this.taskQueue.add(() => preFillForm(this.activeSurface.root));
      await this.taskQueue.run();
    }
    const surface = this.detectActiveSurface();
    if (!surface) return;
    this.activeSurface = surface;
    const pageUrl = window.location.href;
    const autofillInfo = await useAutofillInfoStore.getState().fetchAutofillInfo();
    if (this.isCurrentSurface(surface, pageUrl)) await prefillCountry(this.activeSurface.root, autofillInfo?.location?.country);
  }
  async handleResumeUpload() {
    if (this.disableUploadResume) this.progressTracker.updateMissedProgress("Resume/CV");else this.taskQueue.add(async () => {
      await uploadResume(this.activeSurface.root, this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    });
    await this.taskQueue.run();
  }
  async fillEducationAndEmployment(_formRules) {
    if (this.activeSurface.mode === "regular") {
      if (Array.isArray(this.answer.education) && this.answer.education.length > 0) {
        let educationRules = await getEducationRulesForRoot(this.activeSurface.root);
        if (educationRules.length !== this.answer.education.length) {
          await addEducationSectionForRoot(this.activeSurface.root, this.answer.education.length);
          educationRules = await getEducationRulesForRoot(this.activeSurface.root);
        }
        if (educationRules.length !== this.answer.education.length) console.warn("[jobdiva fillEdu] skip fill because counts still mismatch", {
          eduRulesLen: educationRules.length,
          answerLen: this.answer.education.length
        });else {
          setSectionResultFocusRules("education", educationRules);
          const educationOperations = getEducationOperations(educationRules, this.answer.education, this.operationConfig, undefined, {
            onSectionResultChanged: this.progressTracker.updateSectionResult,
            onCompleted: () => this.progressTracker.updateFilledProgress("Education"),
            onSkipped: () => this.progressTracker.updateMissedProgress("Education")
          });
          for (const operation of educationOperations) this.taskQueue.add(operation);
          await this.taskQueue.run();
        }
      }
      if (Array.isArray(this.answer.workExperience) && this.answer.workExperience.length > 0) {
        let experienceRules = await getExperienceRulesForRoot(this.activeSurface.root);
        if (experienceRules.length !== this.answer.workExperience.length) {
          await addEmploymentSectionForRoot(this.activeSurface.root, this.answer.workExperience.length);
          experienceRules = await getExperienceRulesForRoot(this.activeSurface.root);
        }
        if (experienceRules.length !== this.answer.workExperience.length) {
          console.warn("[jobdiva fillExp] skip fill because counts still mismatch", {
            expRulesLen: experienceRules.length,
            answerLen: this.answer.workExperience.length
          });
          return;
        }
        setSectionResultFocusRules("employment", experienceRules);
        const employmentOperations = getEmploymentOperations(experienceRules, this.answer.workExperience, this.operationConfig, undefined, {
          onSectionResultChanged: this.progressTracker.updateSectionResult,
          onCompleted: () => this.progressTracker.updateFilledProgress("Employment"),
          onSkipped: () => this.progressTracker.updateMissedProgress("Employment")
        });
        for (const operation of employmentOperations) this.taskQueue.add(operation);
        await this.taskQueue.run();
      }
    }
  }
  async fillRegularFields(rules) {
    const regularRules = rules.filter(rule => rule.type !== FIELD_TYPE.SECTION && rule.label !== "I consent to receive employment-related text messages to this number");
    const operations = getRegularOperations(regularRules, this.answer.regular, this.operationConfig);
    for (const operation of operations) this.taskQueue.add(operation);
    await this.taskQueue.run();
    const phoneSectionRules = rules.filter(rule => rule.type === FIELD_TYPE.SECTION && rule.label === "Phone");
    for (const phoneRule of phoneSectionRules) this.taskQueue.add(async () => {
      await fillPhoneSectionField(phoneRule, this.answer.regular, this.progressTracker.updateFilledProgress, this.progressTracker.updateMissedProgress);
    });
    if (phoneSectionRules.length > 0) await this.taskQueue.run();
  }
  getSubmitButtonSelector() {
    return null;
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
  async getAutofillSnapshot(_formRules) {
    const fullSnapshot = getFormSnapshot(this.activeSurface.root) || {};
    this.lastFullAutofillSnapshot = fullSnapshot;
    const snapshot: Record<string, any> = {
      ...fullSnapshot
    };
    delete snapshot.education;
    delete snapshot.employment;
    return snapshot;
  }
  async getSubmitSnapshot() {
    const fullSnapshot = getFormSnapshot(this.activeSurface.root) || {};
    this.lastFullSubmitSnapshot = fullSnapshot;
    const snapshot: Record<string, any> = {
      ...fullSnapshot
    };
    delete snapshot.education;
    delete snapshot.employment;
    return snapshot;
  }
  getAdditionalAutofillSnapshotData(_formRules) {
    return this.extractEducationEmploymentAdditional(this.lastFullAutofillSnapshot);
  }
  getAdditionalSubmitSnapshotData() {
    return this.extractEducationEmploymentAdditional(this.lastFullSubmitSnapshot);
  }
  isResumeUploadOnlyPage(rules) {
    if (this.activeSurface.mode !== "regular") return false;
    const hasResumeUpload = !!this.activeSurface.root.querySelector('input[type="file"]') || !!this.activeSurface.root.querySelector(".jd-dropzone");
    return !!hasResumeUpload && rules.length === 0;
  }
  async tryFillSignIn() {
    console.debug("[JobDiva] sign-in surface check", {
      foundSignIn: !!findJobdivaSignInFields()
    });
    if (findJobdivaSignInFields()) {
      this.progressTracker.clear();
      this.taskQueue.clear();
      const [autofillInfo, signupInfo] = await Promise.all([useAutofillInfoStore.getState().fetchAutofillInfo(), getWorkdaySignupInformation().catch(() => null)]);
      const registrationEmail = resolveSignupRegistrationEmail(autofillInfo);
      const password = signupInfo?.password ?? "";
      const fillResult = await fillJobdivaSignInCredentials({
        email: registrationEmail,
        password
      });
      for (const role of (console.info("[JobDiva] sign-in credential fill", JSON.stringify({
        hasRegistrationEmail: !!registrationEmail,
        hasLocalPassword: !!password,
        foundForm: fillResult.foundForm,
        filledRoles: fillResult.filledRoles,
        skippedExistingRoles: fillResult.skippedExistingRoles,
        rejectedRoles: fillResult.rejectedRoles
      })), this.progressTracker.setFieldsRequiredStatus([{
        label: "Email",
        required: true
      }, {
        label: "Password",
        required: true
      }]), ["email", "password"])) {
        const fieldLabel = role === "email" ? "Email" : "Password";
        if (fillResult.filledRoles.includes(role) || fillResult.skippedExistingRoles.includes(role)) this.progressTracker.updateFilledProgress(fieldLabel);else this.progressTracker.updateMissedProgress(fieldLabel);
      }
      return this.finalizeFillForm();
    }
    return null;
  }
  async doFillForm(fromAgent = false) {
    this.activeSurface = this.detectActiveSurface() || {
      mode: "regular",
      root: document.body
    };
    const signInResult = await this.tryFillSignIn();
    if (signInResult !== null) return signInResult;
    await this.initializeFillForm();
    const surface = this.detectActiveSurface();
    const signInRetryResult = await this.tryFillSignIn();
    if (signInRetryResult !== null) return signInRetryResult;
    if (!surface) return this.abortInactiveSurface();
    this.activeSurface = surface;
    const pageUrl = window.location.href;
    const rules = await this.extractAndPrepareFormRules();
    if (!this.isCurrentSurface(surface, pageUrl, rules)) return this.abortInactiveSurface();
    this.progressTracker.setFieldsRequiredStatus(rules);
    const isSignupPage = typeof window !== "undefined" && /^#\/signup(?:[/?]|$)/i.test(window.location.hash);
    const signupInfo = isSignupPage ? await getWorkdaySignupInformation().catch(() => null) : null;
    const passwordResults = isSignupPage ? await fillJobdivaSignupPasswords({
      root: this.activeSurface.root,
      password: signupInfo?.password ?? ""
    }) : [];
    for (const passwordResult of passwordResults) {
      this.progressTracker.updateFieldRequiredStatus({
        label: passwordResult.label,
        required: passwordResult.required
      });
      if (passwordResult.filled) this.progressTracker.updateFilledProgress(passwordResult.label);else this.progressTracker.updateMissedProgress(passwordResult.label);
    }
    if (!this.isCurrentSurface(surface, pageUrl, rules)) return this.abortInactiveSurface();
    if (rules.length === 0) {
      if (passwordResults.length > 0) return this.finalizeFillForm();
      const hasResumeUpload = this.isResumeUploadOnlyPage(rules);
      return (console.warn("[jobdiva] skip fill-v2: no extracted rules", {
        surfaceMode: this.activeSurface.mode,
        hasFormLayout: !!this.activeSurface.root.querySelector(".jd-form-layout"),
        hasRegistrationCard: !!this.activeSurface.root.querySelector(".jd-reg-title, .jd-reg-card"),
        hasResumeUpload
      }), hasResumeUpload) ? (await this.handleResumeUpload(), await this.fillCoverLetterFields(), await this.executeSiteSpecificSteps(rules), this.isCurrentSurface(surface, pageUrl, rules)) ? this.finalizeFillForm() : this.abortInactiveSurface() : (sendHttpStatusMessage(CUSTOM_ERROR_CODES.NO_ELEMENTS), CUSTOM_ERROR_CODES.NO_ELEMENTS);
    }
    await this.handleResumeUpload();
    if (!this.isCurrentSurface(surface, pageUrl, rules)) return this.abortInactiveSurface();
    const answerResult = await this.fetchFormAnswers(rules, fromAgent);
    return typeof answerResult === "string" ? (console.warn("[jobdiva fillForm] early return due to string answer:", answerResult), answerResult) : this.isCurrentSurface(surface, pageUrl, rules) && (await this.fillRegularFields(rules), this.isCurrentSurface(surface, pageUrl, rules) && (await this.fillEducationAndEmployment(rules), this.isCurrentSurface(surface, pageUrl, rules) && (await this.fillCoverLetterFields(), await this.executeSiteSpecificSteps(rules), this.isCurrentSurface(surface, pageUrl, rules)))) ? this.finalizeFillForm() : this.abortInactiveSurface();
  }
  submitApplication() {
    this.getActiveSubmitButton()?.click();
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.activeSurface = {
      mode: "regular",
      root: document.body
    };
    this.lastFullAutofillSnapshot = null;
    this.lastFullSubmitSnapshot = null;
  }
}

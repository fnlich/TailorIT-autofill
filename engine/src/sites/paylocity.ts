import { ValueError } from "../fill/shared/filler";
import { checkpoint } from "../fill/methods/cancellation";
import { BaseFiller } from "./base-filler";
import { removeSpecialCharacters, findValueInRecord, ensureArray, getSiteToken, getElementRules, HTTPError, ResumeMissingCodeError, getEmploymentOperations, getEducationOperations } from "../fill/methods/answer";
import { postCoverLetterStatus, fillInputTextField, fillCheckBoxesField } from "../fill/methods/dom";
import { filterRulesByLabel } from "../fill/methods/rules";
import { sendHttpStatusMessage, bindSubmitButton } from "../fill/methods/track";
import { formatAnswer } from "./paylocity/answer";
import { isPaylocitySalaryEndpoint, getPaylocitySalaryAmount } from "./salary-numeric";
import { waitPageClean, fillCountry, preclickAddButtons, expandFormFromProfile, blurPage, getPaylocityCoverLetterStatus, fillSearchBoxInputField, fillListboxButtonField, isPaylocityPersonalAddressInput, fillPaylocityPersonalAddressField, PAYLOCITY_PERSONAL_ADDRESS_SETTLE_DELAY_MS, fillListboxSelectButtonField, fillPaylocityEducationGraduationDate, fillPaylocityEducationDegreeObtained, fillAvailableToStartField, fillPaylocityDateField, orderPaylocityPersonalAddressRules, isPaylocityPersonalAddressRule, waitForPaylocityPersonalAddressQuiet, expandForm, uploadResume, fillSkills, fillPaylocitySmsConsentDefault, reconcilePaylocityPersonalAddress, clearPaylocityStrayAddressLine2, isPaylocityPersonalStateControlId, fillPaylocityPersonalStateField, getPaylocityPersonalLocationProgress, hasPaylocityCoverLetterSlot, uploadCoverLetter, hasUploadedPaylocityCoverLetter, submitHandler, createPaylocitySingleFlight } from "./paylocity/operations";
import { getRules, getEduRules, getExpRules, getPaylocitySmsConsentRule, hasPaylocitySmsConsentSelection, getSubmitButtonText, getFormSnapshot } from "./paylocity/rules";
import { FIELD_TYPE } from "../constants/core-enums";
import { setSectionResultFocusRules } from "../core/dom";
import { useAutofillInfoStore } from "../store/autofill-info";
import { delay } from "../utils/delay";
import { GRADUATED_KEYS } from "../constants/sites/paylocity";
const normalizeLabel = label => removeSpecialCharacters(label).toLowerCase().trim();
const findLooseRecordValue = (label, record) => {
  const normalizedLabel = normalizeLabel(label);
  const recordKeys = Object.keys(record || {}).filter(key => key && record[key] !== undefined && record[key] !== null).map(key => ({
    key,
    normalizedKey: normalizeLabel(key)
  })).filter(({
    normalizedKey
  }) => normalizedKey);
  const matchedKey = recordKeys.find(({
    normalizedKey
  }) => normalizedKey === normalizedLabel || normalizedLabel.includes(normalizedKey) || normalizedKey.includes(normalizedLabel));
  if (matchedKey) return record[matchedKey.key];
  if (/degreeobtained/i.test(normalizedLabel)) {
    const degreeKey = recordKeys.find(({
      normalizedKey
    }) => normalizedKey.includes("degree"));
    if (degreeKey) return record[degreeKey.key];
  }
};
const hasGraduated = record => {
  try {
    let graduatedValue;
    let matchedKey = "";
    for (const candidateKey of GRADUATED_KEYS) try {
      if ((graduatedValue = findValueInRecord(candidateKey, record)) != null && graduatedValue !== "") {
        matchedKey = candidateKey;
        break;
      }
    } catch {
      continue;
    }
    if (graduatedValue == null || graduatedValue === "") {
      for (const [key, value] of Object.entries(record)) if (/did.*graduate/i.test(key) || /graduate/i.test(key)) {
        graduatedValue = value;
        matchedKey = key;
        break;
      }
    }
    const firstValue = Array.isArray(graduatedValue) ? graduatedValue[0] : graduatedValue;
    const normalizedValue = String(firstValue).trim().toLowerCase();
    const isGraduated = normalizedValue === "yes" || normalizedValue === "y" || normalizedValue === "true" || normalizedValue === "1";
    return isGraduated;
  } catch (error) {
    return true;
  }
};
function getRuleContainer(rule) {
  const container = rule?.$container ?? rule?.$input;
  return container instanceof HTMLElement ? container : null;
}
function coerceAnswerValue(value, expectArray) {
  return expectArray ? ensureArray(value) : Array.isArray(value) ? value[0] : value;
}
export class Paylocity extends BaseFiller {
  declare continueButtonHandler: any;
  declare disableUploadResume: any;
  declare personalAddressCountry: any;
  declare runDoFillFormSingleFlight: any;
  doFillForm(fromAgent = false) {
    return this.runDoFillFormSingleFlight(fromAgent);
  }
  getSiteName() {
    return "paylocity";
  }
  async runPreFillForm() {
    this.taskQueue.add(waitPageClean);
    await this.taskQueue.run();
    const autofillInfo = await useAutofillInfoStore.getState().fetchAutofillInfo();
    this.personalAddressCountry = autofillInfo?.location?.country || "";
    this.taskQueue.add(async () => {
      await fillCountry(autofillInfo?.location?.country);
    });
    await this.taskQueue.run();
    this.taskQueue.add(async () => {
      await preclickAddButtons();
    });
    await this.taskQueue.run();
    this.taskQueue.add(async () => {
      await expandFormFromProfile({
        expandEmployment: false
      });
    });
    await this.taskQueue.run();
  }
  async extractFormRules() {
    const rules = await getRules();
    this.taskQueue.add(blurPage);
    await this.taskQueue.run();
    return rules;
  }
  formatAnswer(rawAnswer) {
    return formatAnswer(rawAnswer);
  }
  async checkCoverLetter() {
    postCoverLetterStatus(await getPaylocityCoverLetterStatus());
  }
  async fetchFormAnswers(rules, fromAgent) {
    try {
      if (!this.token) this.token = await getSiteToken();
      this.timeTrace.requestStartTime = Date.now();
      const filteredRules = filterRulesByLabel(rules, ["Security Code", "Country", "Country / Territory", "United States of America", "Date", "Employee ID (if applicable)", "What is your desired start date?", "What is your date of availability?"]);
      const falconRun = this.captureFalconResponseRun();
      const elementRules = await getElementRules(filteredRules, this.getSiteName(), this.token, fromAgent, this.resumeInfo.id, this.resumeInfo.tailorId);
      this.recordFalconResponse(elementRules, falconRun);
      this.answer = this.formatAnswer(elementRules);
      this.timeTrace.fillStartTime = Date.now();
    } catch (error) {
      if (error instanceof HTTPError || error instanceof ResumeMissingCodeError) {
        sendHttpStatusMessage(error.message);
        return error.message;
      }
      console.error("Unknown error occurred:", error);
    }
    checkpoint();
  }
  getFieldHandlers() {
    return {
      [FIELD_TYPE.NUMBER]: {
        handler: (rule, value, record) => {
          if (isPaylocitySalaryEndpoint(rule)) {
            const salaryValue = record ? findValueInRecord(rule.label, record) : value;
            const salaryAmount = getPaylocitySalaryAmount(salaryValue);
            return salaryAmount !== null && fillInputTextField(rule.$input, salaryAmount);
          }
          console.info("[Paylocity][SalaryRange] filling field", {
            id: rule.$input?.id,
            label: rule.label,
            hasValue: value != null && value !== ""
          });
          return fillInputTextField(rule.$input, value);
        },
        options: {
          expectArray: false
        }
      },
      [FIELD_TYPE.CHECKBOX]: (rule, values) => fillCheckBoxesField(rule, values),
      [FIELD_TYPE.MULTI_SELECT]: (rule, values) => fillSearchBoxInputField(rule.$input, values),
      [FIELD_TYPE.SEARCH]: (rule, values) => fillSearchBoxInputField(rule.$input, values),
      [FIELD_TYPE.LISTBOX]: (rule, values) => fillListboxButtonField(rule.$input, values)
    };
  }
  buildOperationConfig() {
    const operationConfig = super.buildOperationConfig();
    const textHandler = this.createOperationHandler(async (rule, value) => {
      if (isPaylocityPersonalAddressInput(rule.$input)) return await fillPaylocityPersonalAddressField(rule.$input, String(value), {
        record: {
          ...this.answer.regular,
          Country: this.personalAddressCountry
        }
      });
      const isFilled = await fillInputTextField(rule.$input, value);
      return isFilled !== false && (await delay(PAYLOCITY_PERSONAL_ADDRESS_SETTLE_DELAY_MS), true);
    }, {
      expectArray: true
    });
    const selectHandler = this.createOperationHandler((rule, values) => fillListboxSelectButtonField(rule.$input, values), {
      expectArray: true
    });
    operationConfig[FIELD_TYPE.TEXT] = async (rule, record, shouldTrackProgress = true) => {
      if (/^Graduation Date$/i.test(rule.label)) {
        if (!hasGraduated(record)) return;
        const container = getRuleContainer(rule);
        await this.runCustomHandler(rule, record, async value => {
          if (!container) return false;
          const isFilled = await fillPaylocityEducationGraduationDate(container, String(value));
          return isFilled;
        }, {
          expectArray: false
        }, shouldTrackProgress);
        return;
      }
      await textHandler(rule, record, shouldTrackProgress);
    };
    operationConfig[FIELD_TYPE.SELECT] = async (rule, record, shouldTrackProgress = true) => {
      if (/^Degree Obtained$/i.test(rule.label)) {
        if (!hasGraduated(record)) return;
        const container = getRuleContainer(rule);
        await this.runCustomHandler(rule, record, async values => {
          if (!container) return false;
          const isFilled = await fillPaylocityEducationDegreeObtained(container, values);
          return isFilled;
        }, {
          expectArray: true
        }, shouldTrackProgress);
        return;
      }
      await selectHandler(rule, record, shouldTrackProgress);
    };
    operationConfig[FIELD_TYPE.DATE] = async (rule, record, shouldTrackProgress = true) => {
      if (/^Available to Start$/i.test(rule.label)) {
        await this.runCustomHandler(rule, record, async value => {
          const input = rule.$input;
          return !!input && (await fillAvailableToStartField(input, String(value)), true);
        }, {
          expectArray: false
        }, shouldTrackProgress);
        return;
      }
      const dateHandler = this.createOperationHandler((dateRule, dateValue) => fillPaylocityDateField(dateRule.$input, dateValue));
      await dateHandler(rule, record, shouldTrackProgress);
    };
    return operationConfig;
  }
  async runCustomHandler(rule, record, fillValue, options: Record<string, any> = {}, shouldTrackProgress = true) {
    try {
      let rawValue;
      try {
        rawValue = findValueInRecord(rule.label, record);
      } catch (error) {
        if (error instanceof ValueError && /^Degree Obtained$/i.test(rule.label)) {
          const fallbackValue = findLooseRecordValue(rule.label, record);
          if (fallbackValue === undefined) throw error;
          rawValue = fallbackValue;
        } else throw error;
      }
      const value = coerceAnswerValue(rawValue, options.expectArray);
      const result = await fillValue(value);
      if (result === false) throw new ValueError(`No target found for label: ${rule.label}`);
      if (shouldTrackProgress) this.progressTracker.updateFilledProgress(rule.label);
    } catch (error) {
      ValueError;
      if (shouldTrackProgress) this.progressTracker.updateMissedProgress(rule.label);
    }
  }
  async fillRegularFields(rules) {
    const nonSkillRules = rules.filter(rule => normalizeLabel(rule.label) !== "skills");
    const addressRules = orderPaylocityPersonalAddressRules(nonSkillRules.filter(isPaylocityPersonalAddressRule));
    const otherRules = nonSkillRules.filter(rule => !isPaylocityPersonalAddressRule(rule));
    await super.fillRegularFields(otherRules);
    // 2026-12-16 (TailorIT, engine/README.md "Changes since v4.0"): before the address is written, an Address Line 2 that
    // holds only the person's home place, with no second line in the profile, is emptied
    // (paylocity/operations.ts clearPaylocityStrayAddressLine2).
    if (addressRules.length > 0) await clearPaylocityStrayAddressLine2({
      ...this.answer.regular,
      Country: this.personalAddressCountry
    });
    for (const addressRule of addressRules) {
      await super.fillRegularFields([addressRule]);
      const input = addressRule.$input;
      const controlId = input?.id || input?.querySelector("input")?.id;
      if (controlId === "public-site-address-address-1") {
        const addressSection = document.querySelector('[data-automation-id="public-site-address"]');
        if (addressSection) {
          const isQuiet = await waitForPaylocityPersonalAddressQuiet(addressSection);
          console.info("[Paylocity][PersonalAddress] native update settled", {
            quiet: isQuiet
          });
        }
      }
    }
  }
  async fillEducationAndEmployment(rules) {
    await expandForm(this.answer);
    const eduRules = await getEduRules();
    const expRules = await getExpRules();
    const educationRules = eduRules.length > 0 ? eduRules : rules.filter(rule => rule.type === FIELD_TYPE.EDUCATION);
    const employmentRules = expRules.length > 0 ? expRules : rules.filter(rule => rule.type === FIELD_TYPE.EMPLOYMENT);
    setSectionResultFocusRules("employment", employmentRules);
    const employmentOperations = getEmploymentOperations(employmentRules, this.answer.workExperience, this.operationConfig, undefined, {
      onSectionResultChanged: this.progressTracker.updateSectionResult,
      onCompleted: () => {
        if (employmentRules.length > 0) this.progressTracker.updateFilledProgress("Employment");
      },
      onSkipped: () => this.progressTracker.updateMissedProgress("Employment")
    });
    setSectionResultFocusRules("education", educationRules);
    const educationOperations = getEducationOperations(educationRules, this.answer.education, this.operationConfig, undefined, {
      onSectionResultChanged: this.progressTracker.updateSectionResult,
      onCompleted: () => {
        if (educationRules.length > 0) this.progressTracker.updateFilledProgress("Education");
      },
      onSkipped: () => this.progressTracker.updateMissedProgress("Education")
    });
    const operations = [...employmentOperations, ...educationOperations];
    for (const operation of operations) this.taskQueue.add(operation);
    await this.taskQueue.run();
  }
  async handleResumeUpload() {
    const removeResumeButton = document.querySelector("#remove-resume");
    if (removeResumeButton) this.progressTracker.updateFilledProgress("Resume/CV");else if (this.disableUploadResume) this.progressTracker.updateMissedProgress("Resume/CV");else this.taskQueue.add(async () => {
      const useAttachedResumeCheckbox = document.querySelector<HTMLInputElement>("#useAttachedResumeToFillOutApplication");
      const isChecked = useAttachedResumeCheckbox?.hasAttribute("checked") || useAttachedResumeCheckbox?.checked;
      if (isChecked) useAttachedResumeCheckbox.click();
      await uploadResume(this.resumeInfo, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
    });
    this.taskQueue.add(async () => {
      const isSkillsFilled = await fillSkills(this.answer.skills);
      if (isSkillsFilled) this.progressTracker.updateFilledProgress("Skills");else this.progressTracker.updateMissedProgress("Skills");
    });
  }
  async executeSiteSpecificSteps(rules) {
    const smsConsentRule = getPaylocitySmsConsentRule();
    if (smsConsentRule) {
      this.progressTracker.updateFieldRequiredStatus({
        label: smsConsentRule.label,
        required: smsConsentRule.required
      });
      if (smsConsentRule.required && !hasPaylocitySmsConsentSelection()) {
        const smsConsentHandler = this.createOperationHandler(async (_rule, values) => {
          await fillPaylocitySmsConsentDefault(smsConsentRule.$input, values);
          return hasPaylocitySmsConsentSelection();
        });
        await smsConsentHandler(smsConsentRule, {
          [smsConsentRule.label]: "Yes"
        });
      }
      if (hasPaylocitySmsConsentSelection()) this.progressTracker.updateFilledProgress(smsConsentRule.label);else this.progressTracker.updateMissedProgress(smsConsentRule.label);
      this.watchManualFieldProgress([smsConsentRule], {
        hasCommittedValue: hasPaylocitySmsConsentSelection
      });
    }
    const reconcileResult = await reconcilePaylocityPersonalAddress({
      rules,
      record: this.answer.regular,
      fillRule: async (rule, value) => {
        const input = rule.$input;
        if (!input) return false;
        const controlId = input.id || input.querySelector("input")?.id || "";
        return isPaylocityPersonalStateControlId(controlId) ? await fillPaylocityPersonalStateField(controlId, ensureArray(value)) : isPaylocityPersonalAddressInput(input) ? await fillPaylocityPersonalAddressField(input, String(value ?? ""), {
          record: {
            ...this.answer.regular,
            Country: this.personalAddressCountry
          }
        }) : await fillListboxSelectButtonField(input, ensureArray(value));
      },
      waitForQuiet: async () => {
        const addressSection = document.querySelector('[data-automation-id="public-site-address"]');
        return !!addressSection && (await waitForPaylocityPersonalAddressQuiet(addressSection));
      }
    });
    const locationRules = [...rules];
    const countryControl = document.getElementById("public-site-address-country-select-wrapper") || document.getElementById("public-site-address-country");
    if (countryControl) {
      let countryRule = locationRules.find(rule => rule.$input?.id === countryControl.id);
      if (!countryRule) {
        countryRule = {
          label: "Country",
          type: FIELD_TYPE.SELECT,
          $input: countryControl
        };
        locationRules.push(countryRule);
      }
      const countryInput = countryControl.querySelector("input");
      this.progressTracker.updateFieldRequiredStatus({
        label: countryRule.label,
        required: countryInput?.required === true || countryControl.getAttribute("aria-required") === "true" || countryInput?.getAttribute("aria-required") === "true" || null
      });
    }
    const locationProgress = getPaylocityPersonalLocationProgress(locationRules);
    for (const rule of locationRules) {
      const input = rule.$input;
      const controlId = input?.id || input?.querySelector("input")?.id;
      if (controlId && locationProgress.filledControlIds.includes(controlId)) this.progressTracker.updateFilledProgress(rule.label);else if (controlId && locationProgress.missingControlIds.includes(controlId)) this.progressTracker.updateMissedProgress(rule.label);
    }
    console.info("[Paylocity][PersonalAddress] final validation", {
      attemptedControlIds: reconcileResult.attemptedControlIds,
      filledControlIds: locationProgress.filledControlIds,
      missingControlIds: locationProgress.missingControlIds
    });
    if (hasPaylocityCoverLetterSlot()) {
      this.progressTracker.updateFieldRequiredStatus({
        label: "Cover Letter",
        required: true,
        type: "file"
      });
      if (this.coverLetter?.coverLetterId && this.coverLetter?.coverLetterName) this.taskQueue.add(async () => {
        const isUploaded = await uploadCoverLetter({
          coverLetterId: this.coverLetter.coverLetterId,
          coverLetterName: this.coverLetter.coverLetterName,
          markdown: this.coverLetter.markdown,
          useLegacyDownload: this.coverLetter.useLegacyDownload
        }, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress);
        if (!isUploaded) this.progressTracker.updateMissedProgress("Cover Letter");
      });else if (hasUploadedPaylocityCoverLetter()) this.progressTracker.updateFilledProgress("Cover Letter");else this.progressTracker.updateMissedProgress("Cover Letter");
    }
    this.taskQueue.add(async () => {
      await blurPage();
    });
    await this.taskQueue.run();
    await this.fillCoverLetterFields();
    const submitButtonText = getSubmitButtonText();
    bindSubmitButton(submitButtonText, this.progressTracker.fieldStatus, this.timeTrace);
    const nextButton = document.querySelector<HTMLButtonElement>('button[data-automation-id="pageFooterNextButton"], button[data-automation-id="bottom-navigation-next-button"], button#btn-submit[data-automation-id="btnNext"]');
    if (nextButton && nextButton.innerText !== "Submit") {
      if (this.continueButtonHandler) nextButton.removeEventListener("click", this.continueButtonHandler);
      const snapshot = await this.getAutofillSnapshot(rules);
      this.continueButtonHandler = submitHandler.bind(null, snapshot, rules, this.answer);
      nextButton.addEventListener("click", this.continueButtonHandler);
    }
  }
  async getAutofillSnapshot(rules) {
    return getFormSnapshot(rules);
  }
  async getSubmitSnapshot() {
    return getFormSnapshot();
  }
  submitApplication() {
    const snapshot = getFormSnapshot();
    submitHandler(snapshot, [], this.answer);
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.personalAddressCountry = "";
    this.continueButtonHandler = null;
    this.runDoFillFormSingleFlight = createPaylocitySingleFlight((fromAgent = false) => super.doFillForm(fromAgent));
  }
}

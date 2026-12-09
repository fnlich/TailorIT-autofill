import { findValueInRecord, fetchPdfAsBlob } from "../fill/methods/answer";
import { uploadFiles } from "../fill/methods/dom";
import { BaseFiller, waitForComboQuestionsToSettle } from "./base-filler";
import { FIELD_TYPE } from "../constants/core-enums";
import { getFirstOrderedNode } from "../core/xpath";
import { useAutofillInfoStore } from "../store/autofill-info";
import { formatAnswer, getEightfoldPhoneCountryCodeSource } from "./answer";
import { getVerifiedEightfoldConditional, isEightfoldElementAvailable, isEightfoldRuleAvailable } from "./conditional";
import { hydrateEightfoldDependentContexts } from "./dependent-context";
import { normalizeEightfoldFieldLabel, fillCountryCodeCombobox, fillInputTextField, fillSelectField, fillCheckboxField, fillRadioGroupFiled, preFillCountry, waitForCountryDependentFieldsToSettle, isEightfoldCountryLabel, isMicrosoftEightfoldHost, isUnfillableMicrosoftLabel, preFillForm, removeResume, waitForUploadComplete, agreeDataPrivacyAgreement } from "./operations";
import { getEightfoldFieldRadioInputs, filterAlreadyCommittedEightfoldRules, getFormSnapshot, prepareEightfoldAnswerRequestRules, getEightfoldLiveTextInputByLabel, extractRules, getDataPrivacyAgreementButton } from "./rules";
import { PHONE_COUNTRY_CODE_LABELS, PHONE_NUMBER_LABELS, MAX_DYNAMIC_FIELD_ROUNDS, DYNAMIC_FIELD_IDLE_TIMEOUT_MS, MAX_SELECT_HYDRATION_ROUNDS, MAX_PENDING_HYDRATION_RETRIES } from "../constants/sites/eightfold";
import { SUBMIT_BUTTON_X_PATH } from "../constants/sites/shared";
export async function fillEightfoldPhoneCountryCodeWithProgress({
  label,
  source,
  fillCountryCode,
  updateFilled,
  updateMissed
}) {
  const trimmedSource = source.trim();
  if (!trimmedSource) {
    updateMissed(label);
    return false;
  }
  try {
    await fillCountryCode(trimmedSource);
    updateFilled(label);
    return true;
  } catch {
    updateMissed(label);
    return false;
  }
}
function getCurrentUrl() {
  try {
    return window.location.href;
  } catch {
    return "";
  }
}
function isEightfoldApplicationUrl(url) {
  try {
    const parsedUrl = new URL(url);
    const pathname = parsedUrl.pathname.replace(/\/+$/, "");
    return pathname === "/careers/apply" || /^\/careers\/apply\/[^/]+$/.test(pathname) || /^\/careers\/job\/[^/]+\/apply$/.test(pathname) || pathname === "/careerhub/explore/jobs/apply" && !!parsedUrl.searchParams.get("pid");
  } catch {
    return false;
  }
}
function hasEightfoldApplicationForm(root) {
  if (root.querySelector("#careers-apply-form")) return true;
  const fieldContainers = Array.from(root.querySelectorAll('[class*="field-"]'));
  return fieldContainers.some(fieldContainer => {
    const labelElement = fieldContainer.querySelector('label[id*="_label"], legend[id*="_legend"]');
    if (labelElement) return true;
    const controls = Array.from(fieldContainer.querySelectorAll("input, textarea, select"));
    return controls.some(control => {
      if (control.tagName !== "INPUT") return true;
      const inputType = (control.getAttribute("type") || control.type || "text").toLowerCase();
      return !["hidden", "file", "button", "submit"].includes(inputType);
    });
  });
}
export function isEightfoldApplicationFormPage(options: Record<string, any> = {}) {
  const url = options.url ?? getCurrentUrl();
  if (isEightfoldApplicationUrl(url)) return true;
  const root = options.root ?? document;
  return hasEightfoldApplicationForm(root);
}
function getRuleInputValue(rule) {
  if (!rule) return "";
  const input = rule.$input;
  if (input instanceof HTMLInputElement) return (input.value || "").trim();
  if (input instanceof HTMLSelectElement) {
    const selectedOption = input.selectedOptions?.[0];
    return (selectedOption?.textContent || input.value || "").trim();
  }
  return "";
}
function normalizeCountryName(country) {
  const normalizedCountry = country.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return ["us", "u s", "usa", "u s a", "united states", "united states of america"].includes(normalizedCountry) ? "united states" : ["gb", "uk", "u k", "great britain"].includes(normalizedCountry) ? "united kingdom" : normalizedCountry;
}
function isSameCountry(currentCountry, expectedCountry) {
  const normalizedExpected = normalizeCountryName(expectedCountry);
  return normalizedExpected !== "" && normalizeCountryName(currentCountry) === normalizedExpected;
}
function normalizeOptionText(text) {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}
function isMeaningfulOptionText(text) {
  const normalizedText = normalizeOptionText(text);
  return !!normalizedText && normalizedText !== "select" && normalizedText !== "select one";
}
function isSelectValueCommitted(rule, currentValue) {
  if (!rule) return false;
  if (!rule.options?.length) return isMeaningfulOptionText(normalizeOptionText(currentValue));
  const normalizedValue = normalizeOptionText(currentValue);
  return !!isMeaningfulOptionText(normalizedValue) && rule.options.some(option => {
    if (!isMeaningfulOptionText(option)) return false;
    const normalizedOption = normalizeOptionText(option);
    return normalizedValue === normalizedOption;
  });
}
function doesRuleValueMatch(rule, matchesValue) {
  if (!rule) return false;
  const currentValue = getRuleInputValue(rule);
  return matchesValue(currentValue);
}
function getRuleAnswerValues(rule, answerRecord) {
  if (!rule || !answerRecord) return [];
  try {
    const foundValue = findValueInRecord(rule.label, answerRecord);
    const values = Array.isArray(foundValue) ? foundValue : [foundValue];
    return values.map(value => String(value).trim()).filter(text => text !== "");
  } catch {
    return [];
  }
}
function normalizeYesNoAnswer(answer) {
  const normalizedAnswer = answer.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return normalizedAnswer ? normalizedAnswer === "yes" || normalizedAnswer.startsWith("yes ") ? "yes" : normalizedAnswer === "no" || normalizedAnswer.startsWith("no ") ? "no" : "" : "";
}
function getRuleCurrentValue(rule) {
  if (!rule) return "";
  const input = rule.$input;
  if (rule.type === FIELD_TYPE.RADIOGROUP) {
    const radioParent = rule.$radioParent;
    const radioInputs = getEightfoldFieldRadioInputs(radioParent);
    const checkedRadio = radioInputs.find(radio => radio.checked);
    if (!checkedRadio) return "";
    const radioLabel = checkedRadio.id ? document.querySelector(`label[for="${checkedRadio.id}"]`) : null;
    return radioLabel?.textContent?.trim() || checkedRadio.value || "";
  }
  if (rule.type === FIELD_TYPE.CHECKBOX) {
    const checkedCheckboxes = (rule.$checkboxs || []).filter(checkbox => checkbox.checked);
    if (checkedCheckboxes.length !== 1) return "";
    const checkboxLabel = checkedCheckboxes[0].id ? document.querySelector(`label[for="${checkedCheckboxes[0].id}"]`) : null;
    return checkboxLabel?.textContent?.trim() || checkedCheckboxes[0].value || "";
  }
  return input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement ? input.value || input.textContent || "" : input instanceof HTMLSelectElement ? input.selectedOptions?.[0]?.textContent || input.value || "" : input?.textContent || "";
}
export class Eightfold extends BaseFiller {
  declare disableUploadResume: any;
  declare hasPendingDynamicSelectHydration: any;
  declare isResumeUploadConfirmed: any;
  async refreshPhoneCountrySources() {
    const autofillInfo = await useAutofillInfoStore.getState().fetchAutofillInfo();
    return {
      autofillCountry: typeof autofillInfo?.location?.country === "string" ? autofillInfo.location.country : "",
      phoneCountrySources: {
        phoneCountryCode: autofillInfo?.phoneCountryCode,
        country: autofillInfo?.location?.country
      }
    };
  }
  formatAnswer(answer) {
    return formatAnswer(answer);
  }
  async filterNewComboQuestionRules(rules) {
    return rules.length === 0 ? rules : filterAlreadyCommittedEightfoldRules(rules, this.progressTracker.fieldStatus.filledFields, await getFormSnapshot());
  }
  async requestFormAnswers(rules, fromAgent, options = {}) {
    await hydrateEightfoldDependentContexts(rules);
    return super.requestFormAnswers(prepareEightfoldAnswerRequestRules(rules), fromAgent, options);
  }
  shouldSkipConditionalRule(rule) {
    const conditional = getVerifiedEightfoldConditional(rule);
    if (!conditional) return false;
    const parentAnswer = getRuleCurrentValue(conditional.parentRule) || (conditional.parentAnswerKeyUnique ? getRuleAnswerValues(conditional.parentRule, this.answer?.regular)[0] : "") || "";
    const parentCondition = normalizeYesNoAnswer(parentAnswer);
    return !!parentCondition && parentCondition !== conditional.condition;
  }
  async waitForDynamicFieldsToSettle() {
    await waitForComboQuestionsToSettle(this.comboQuestionSettleDelayMs);
  }
  async waitForDynamicFieldMutation(timeoutMs) {
    return !(timeoutMs <= 0) && typeof MutationObserver === "function" && !!document.body && (await new Promise(resolve => {
      let isSettled = false;
      const settle = hasMutated => {
        if (!isSettled) {
          isSettled = true;
          observer.disconnect();
          clearTimeout(timeoutId);
          resolve(hasMutated);
        }
      };
      const observer = new MutationObserver(() => settle(true));
      const timeoutId = setTimeout(() => settle(false), timeoutMs);
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true
      });
    }));
  }
  async fillNewlyRevealedFields(knownRules, fromAgent, phoneCountrySources = {}, isUnfillableRule: any = () => false) {
    this.hasPendingDynamicSelectHydration = false;
    const currentRules = await this.extractFormRules({
      shouldHydrateSelectOptions: () => false
    });
    const newRules = this.getNewComboQuestionRules(knownRules, currentRules);
    if (newRules.length === 0) return knownRules;
    const hydratedInputs = new Set();
    const hydratedLabels = new Set();
    let pendingSelectRules = newRules.filter(rule => !isUnfillableRule(rule));
    let revealedRules = newRules;
    for (let round = 0; round < MAX_SELECT_HYDRATION_ROUNDS; round++) {
      const roundInputs = new Set();
      const roundLabels = new Set();
      for (const rule of pendingSelectRules) {
        if (rule.$input) {
          roundInputs.add(rule.$input);
          hydratedInputs.add(rule.$input);
        }
        const normalizedLabel = normalizeEightfoldFieldLabel(rule.label);
        roundLabels.add(normalizedLabel);
        hydratedLabels.add(normalizedLabel);
      }
      const hydratedRules = await this.extractFormRules({
        shouldHydrateSelectOptions: (label, input) => !!input && roundInputs.has(input) || roundLabels.has(normalizeEightfoldFieldLabel(label))
      });
      if ((pendingSelectRules = (revealedRules = this.getNewComboQuestionRules(knownRules, hydratedRules)).filter(rule => !isUnfillableRule(rule) && rule.type === FIELD_TYPE.SELECT && (rule.$input ? !hydratedInputs.has(rule.$input) : !hydratedLabels.has(normalizeEightfoldFieldLabel(rule.label))))).length === 0) break;
    }
    this.hasPendingDynamicSelectHydration = pendingSelectRules.length > 0;
    revealedRules = revealedRules.filter(rule => !!isUnfillableRule(rule) || rule.type !== FIELD_TYPE.SELECT || (rule.$input ? hydratedInputs.has(rule.$input) : hydratedLabels.has(normalizeEightfoldFieldLabel(rule.label))));
    const unfillableRules = revealedRules.filter(isUnfillableRule);
    const fillableRules = this.prepareCoverLetterRules(revealedRules.filter(rule => !isUnfillableRule(rule)));
    for (const rule of unfillableRules) {
      this.progressTracker.updateFieldRequiredStatus(rule);
      this.progressTracker.updateMissedProgress(rule.label);
    }
    for (const rule of fillableRules) this.progressTracker.updateFieldRequiredStatus(rule);
    if (fillableRules.length === 0) return [...knownRules, ...revealedRules];
    const answers = await this.requestFormAnswers(fillableRules, fromAgent, {
      updateTimeTrace: false
    });
    if (typeof answers === "string") return answers;
    if (answers) this.mergeComboQuestionAnswer(answers, fillableRules);
    const phoneCountryCodeRules = fillableRules.filter(rule => PHONE_COUNTRY_CODE_LABELS.has(normalizeEightfoldFieldLabel(rule.label)));
    const phoneNumberRules = fillableRules.filter(rule => PHONE_NUMBER_LABELS.has(normalizeEightfoldFieldLabel(rule.label)));
    const regularRules = fillableRules.filter(rule => {
      const normalizedLabel = normalizeEightfoldFieldLabel(rule.label);
      return !PHONE_COUNTRY_CODE_LABELS.has(normalizedLabel) && !PHONE_NUMBER_LABELS.has(normalizedLabel);
    });
    if (regularRules.length > 0) await this.fillRegularFields(regularRules);
    await this.fillPhoneCountryCodeRules(phoneCountryCodeRules, phoneCountrySources);
    if (phoneNumberRules.length > 0) await this.fillRegularFields(phoneNumberRules);
    return [...knownRules, ...revealedRules];
  }
  async fillPhoneCountryCodeRules(rules, phoneCountrySources) {
    if (rules.length !== 0) {
      this.taskQueue.add(async () => {
        for (const rule of rules) {
          if (rule.type !== FIELD_TYPE.SELECT) {
            this.progressTracker.updateMissedProgress(rule.label);
            continue;
          }
          const selectRule = rule;
          const input = selectRule.$input;
          if (!(input instanceof HTMLInputElement) || input.getAttribute("role") !== "combobox") {
            this.progressTracker.updateMissedProgress(rule.label);
            continue;
          }
          const countryCodeSource = getEightfoldPhoneCountryCodeSource(rule, this.answer, phoneCountrySources);
          await fillEightfoldPhoneCountryCodeWithProgress({
            label: rule.label,
            source: countryCodeSource,
            fillCountryCode: async countryCode => await fillCountryCodeCombobox(input, countryCode),
            updateFilled: label => this.progressTracker.updateFilledProgress(label),
            updateMissed: label => this.progressTracker.updateMissedProgress(label)
          });
        }
      });
      await this.taskQueue.run();
    }
  }
  getFieldHandlers() {
    return {
      [FIELD_TYPE.TEXT]: (rule, answers) => {
        if (this.shouldSkipConditionalRule(rule)) return false;
        const answer = answers?.[0];
        if (!answer) return;
        const label = String(rule?.label ?? "");
        const input = getEightfoldLiveTextInputByLabel(label) || rule.$input;
        return !!isEightfoldElementAvailable(input) && fillInputTextField(input, String(answer ?? ""), label);
      },
      [FIELD_TYPE.SELECT]: (rule, answers) => !(!isEightfoldRuleAvailable(rule) || this.shouldSkipConditionalRule(rule)) && fillSelectField(rule, answers),
      [FIELD_TYPE.CHECKBOX]: (rule, answers) => !(!isEightfoldRuleAvailable(rule) || this.shouldSkipConditionalRule(rule)) && fillCheckboxField(rule, answers),
      [FIELD_TYPE.RADIOGROUP]: (rule, answers) => !(!isEightfoldRuleAvailable(rule) || this.shouldSkipConditionalRule(rule)) && fillRadioGroupFiled(rule, answers)
    };
  }
  async doFillForm(fromAgent = false) {
    if (!isEightfoldApplicationFormPage()) {
      this.progressTracker.clear();
      this.taskQueue.clear();
      return this.progressTracker.generateFinalProgress();
    }
    await this.initializeFillForm();
    if (!isEightfoldApplicationFormPage()) return this.progressTracker.generateFinalProgress();
    const {
      autofillCountry,
      phoneCountrySources
    } = await this.refreshPhoneCountrySources();
    await this.handleResumeUpload();
    if (!this.isResumeUploadConfirmed) console.warn("[Eightfold][Resume] upload completion was not confirmed; continuing field autofill");
    if (!isEightfoldApplicationFormPage()) return this.progressTracker.generateFinalProgress();
    console.info("[Eightfold][Country] applying after resume upload");
    const isCountryPrefilled = await preFillCountry(autofillCountry);
    if (isCountryPrefilled) await waitForCountryDependentFieldsToSettle();
    let rules = await this.extractAndPrepareFormRules();
    let countryRule = rules.find(rule => isEightfoldCountryLabel(rule.label));
    let isCountryFilled = doesRuleValueMatch(countryRule, currentValue => isSameCountry(currentValue, autofillCountry));
    if (!isCountryFilled && countryRule && countryRule.type === FIELD_TYPE.SELECT && autofillCountry.trim()) {
      console.info("[Eightfold][Country] retrying before dependent rule extraction");
      try {
        await fillSelectField(countryRule, [], autofillCountry);
        await waitForCountryDependentFieldsToSettle();
        rules = await this.extractAndPrepareFormRules();
        console.info("[Eightfold][Country] dependent rules refreshed", {
          dependentRules: rules.filter(rule => ["state", "state province", "province", "region"].includes(normalizeEightfoldFieldLabel(rule.label))).map(rule => ({
            label: rule.label,
            type: rule.type,
            optionCount: rule.type === FIELD_TYPE.SELECT && Array.isArray(rule.options) ? rule.options.length : 0
          }))
        });
        countryRule = rules.find(rule => isEightfoldCountryLabel(rule.label));
        isCountryFilled = doesRuleValueMatch(countryRule, currentValue => isSameCountry(currentValue, autofillCountry));
      } catch (error) {
        console.warn("[Eightfold][Country] retry failed", {
          reason: error instanceof Error && error.name ? error.name : "unknown_error"
        });
        isCountryFilled = false;
      }
    }
    this.progressTracker.setFieldsRequiredStatus(rules);
    const genderRule = rules.find(rule => normalizeEightfoldFieldLabel(rule.label) === "gender");
    const countryLabel = countryRule?.label || "Country";
    if (isCountryFilled) this.progressTracker.updateFilledProgress(countryLabel);else this.progressTracker.updateMissedProgress(countryLabel);
    const isUnfillableLabel = isMicrosoftEightfoldHost() ? label => isUnfillableMicrosoftLabel(label) : _label => false;
    rules.filter(rule => isUnfillableLabel(rule.label)).forEach(rule => this.progressTracker.updateMissedProgress(rule.label));
    let knownRules = rules;
    const answerableRules = rules.filter(rule => !isEightfoldCountryLabel(rule.label) && !isUnfillableLabel(rule.label));
    const answers = await this.fetchFormAnswers(answerableRules, fromAgent);
    if (typeof answers === "string") return answers;
    const regularRules = rules.filter(rule => {
      const normalizedLabel = normalizeEightfoldFieldLabel(rule.label);
      return !isEightfoldCountryLabel(rule.label) && !PHONE_NUMBER_LABELS.has(normalizedLabel) && !PHONE_COUNTRY_CODE_LABELS.has(normalizedLabel) && !isUnfillableLabel(rule.label);
    });
    await this.fillRegularFields(regularRules);
    const phoneCountryCodeRules = rules.filter(rule => PHONE_COUNTRY_CODE_LABELS.has(normalizeEightfoldFieldLabel(rule.label)));
    await this.fillPhoneCountryCodeRules(phoneCountryCodeRules, phoneCountrySources);
    const phoneNumberRules = rules.filter(rule => PHONE_NUMBER_LABELS.has(normalizeEightfoldFieldLabel(rule.label)));
    if (phoneNumberRules.length > 0) await this.fillRegularFields(phoneNumberRules);
    if (genderRule && genderRule.type === FIELD_TYPE.SELECT) {
      const isGenderFilled = isSelectValueCommitted(genderRule, getRuleInputValue(genderRule));
      if (!isGenderFilled) {
        const genderAnswers = getRuleAnswerValues(genderRule, this.answer?.regular);
        if (genderAnswers.length > 0) {
          this.taskQueue.add(async () => {
            try {
              await fillSelectField(genderRule, genderAnswers);
              const isGenderCommitted = isSelectValueCommitted(genderRule, getRuleInputValue(genderRule));
              if (isGenderCommitted) this.progressTracker.updateFilledProgress("Gender");else this.progressTracker.updateMissedProgress("Gender");
            } catch {
              this.progressTracker.updateMissedProgress("Gender");
            }
          });
          await this.taskQueue.run();
        } else this.progressTracker.updateMissedProgress("Gender");
      }
    }
    let idleDeadline = Date.now() + DYNAMIC_FIELD_IDLE_TIMEOUT_MS;
    let shouldWaitForMutation = false;
    let pendingHydrationRetries = 0;
    for (let round = 0; round < MAX_DYNAMIC_FIELD_ROUNDS; round++) {
      if (shouldWaitForMutation) {
        const remainingMs = idleDeadline - Date.now();
        if (remainingMs <= 0 || !(await this.waitForDynamicFieldMutation(remainingMs))) break;
      }
      await this.waitForDynamicFieldsToSettle();
      const updatedRules = await this.fillNewlyRevealedFields(knownRules, fromAgent, phoneCountrySources, rule => isUnfillableLabel(rule.label));
      if (typeof updatedRules === "string") return updatedRules;
      if (updatedRules.length === knownRules.length) {
        if (this.hasPendingDynamicSelectHydration) {
          if (pendingHydrationRetries >= MAX_PENDING_HYDRATION_RETRIES) break;
          pendingHydrationRetries += 1;
          shouldWaitForMutation = false;
        } else {
          pendingHydrationRetries = 0;
          shouldWaitForMutation = true;
        }
        continue;
      }
      knownRules = updatedRules;
      idleDeadline = Date.now() + DYNAMIC_FIELD_IDLE_TIMEOUT_MS;
      shouldWaitForMutation = false;
      pendingHydrationRetries = 0;
    }
    await this.fillCoverLetterFields();
    await this.executeSiteSpecificSteps(knownRules);
    return this.finalizeFillForm();
  }
  async runPreFillForm() {
    this.taskQueue.add(preFillForm);
    await this.taskQueue.run();
  }
  async extractFormRules(options = {}) {
    return isEightfoldApplicationFormPage() ? await extractRules(options) : [];
  }
  getSiteName() {
    return "eightfold";
  }
  async handleResumeUpload() {
    if (!isEightfoldApplicationFormPage()) return;
    this.isResumeUploadConfirmed = true;
    let hasStartedUpload = false;
    if (this.disableUploadResume) {
      await removeResume();
      this.progressTracker.updateMissedProgress("Resume/CV");
    } else this.taskQueue.add(async () => {
      await removeResume();
      const resumeInput = document.querySelector<HTMLInputElement>('input[type="file"][accept*=".pdf"]');
      if (!resumeInput) return;
      hasStartedUpload = true;
      const resumeDataTransfer = await fetchPdfAsBlob(this.resumeInfo);
      if (isMicrosoftEightfoldHost() && resumeInput.files) {
        resumeInput.files = resumeDataTransfer.files;
        resumeInput.dispatchEvent(new Event("input", {
          bubbles: true,
          cancelable: false
        }));
        resumeInput.dispatchEvent(new Event("change", {
          bubbles: true,
          cancelable: false
        }));
        this.progressTracker.updateFieldRequiredStatus({
          label: "Resume/CV",
          required: true
        });
        this.progressTracker.updateFilledProgress("Resume/CV");
      } else await uploadFiles(resumeInput, resumeDataTransfer, this.progressTracker.updateFieldRequiredStatus, this.progressTracker.updateFilledProgress, "Resume/CV");
      await this.handleDataPrivacyAgreement();
    });
    await this.taskQueue.run();
    if (hasStartedUpload) {
      this.isResumeUploadConfirmed = await waitForUploadComplete();
      if (!this.isResumeUploadConfirmed) this.progressTracker.updateMissedProgress("Resume/CV");
    }
  }
  getSubmitButtonSelector() {
    return './/button[@type="submit" or contains(@class, "submit") or contains(text(), "Submit")]';
  }
  async getAutofillSnapshot(_filledRules) {
    return await getFormSnapshot();
  }
  async getSubmitSnapshot() {
    return await getFormSnapshot();
  }
  submitApplication() {
    const submitButton = getFirstOrderedNode(SUBMIT_BUTTON_X_PATH) as HTMLButtonElement;
    if (submitButton) submitButton?.click();
  }
  async handleDataPrivacyAgreement() {
    const agreementButton = getDataPrivacyAgreementButton() as HTMLButtonElement;
    if (agreementButton && !(agreementButton.offsetParent === null || agreementButton.disabled || agreementButton.hasAttribute("disabled"))) try {
      await agreeDataPrivacyAgreement(agreementButton);
    } catch (error) {}
  }
  constructor(...args: ConstructorParameters<typeof BaseFiller>) {
    super(...args);
    this.hasComboQuestions = true;
    this.comboQuestionMaxRounds = 4;
    this.comboQuestionSettleDelayMs = 600;
    this.comboQuestionQuietPeriodMs = 200;
    this.comboQuestionSettleMaxWaitMs = 1600;
    this.isResumeUploadConfirmed = true;
    this.hasPendingDynamicSelectHydration = false;
  }
}

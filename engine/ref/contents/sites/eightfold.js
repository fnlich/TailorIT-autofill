var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "fillEightfoldPhoneCountryCodeWithProgress",
    () => fillEightfoldPhoneCountryCodeWithProgress
  ),
  parcelHelpers.export(
    exports,
    "isEightfoldApplicationFormPage",
    () => isEightfoldApplicationFormPage
  ),
  parcelHelpers.export(exports, "Eightfold", () => Eightfold);
var _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _baseFiller = require("~contents/sites/base-filler"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _autofillInfo = require("~store/autofillInfo"),
  _answer2 = require("./answer"),
  _conditional = require("./conditional"),
  _dependentContext = require("./dependent-context"),
  _operations = require("./operations"),
  _rules = require("./rules");
let PHONE_COUNTRY_CODE_LABELS = new Set(["country code", "country phone code", "phone country code", "phone code", "phone country phone code"]),
  PHONE_NUMBER_LABELS = new Set([
    "number", "phone", "phone number", "phone phone number", "phone device type",
    "phone phone device type", "phone extension", "phone phone extension"
  ]),
  MAX_DYNAMIC_FIELD_ROUNDS = 24,
  DYNAMIC_FIELD_IDLE_TIMEOUT_MS = 2500,
  MAX_SELECT_HYDRATION_ROUNDS = 4,
  MAX_PENDING_HYDRATION_RETRIES = 1;
async function fillEightfoldPhoneCountryCodeWithProgress({
  label: label,
  source: source,
  fillCountryCode: fillCountryCode,
  updateFilled: updateFilled,
  updateMissed: updateMissed
}) {
  let trimmedSource = source.trim();
  if (!trimmedSource) return updateMissed(label), false;
  try {
    return await fillCountryCode(trimmedSource),
      updateFilled(label),
      true
  } catch {
    return updateMissed(label), false
  }
}
function getCurrentUrl() {
  try {
    return window.location.href
  } catch {
    return ""
  }
}
function isEightfoldApplicationUrl(url) {
  try {
    let parsedUrl = new URL(url),
      pathname = parsedUrl.pathname.replace(/\/+$/, "");
    return "/careers/apply" === pathname
      || /^\/careers\/apply\/[^/]+$/.test(pathname)
      || /^\/careers\/job\/[^/]+\/apply$/.test(pathname)
      || "/careerhub/explore/jobs/apply" === pathname && !!parsedUrl.searchParams.get("pid")
  } catch {
    return false
  }
}
function hasEightfoldApplicationForm(root) {
  if (root.querySelector("#careers-apply-form")) return true;
  let fieldContainers = Array.from(root.querySelectorAll('[class*="field-"]'));
  return fieldContainers.some(fieldContainer => {
    let labelElement = fieldContainer.querySelector('label[id*="_label"], legend[id*="_legend"]');
    if (labelElement) return true;
    let controls = Array.from(fieldContainer.querySelectorAll("input, textarea, select"));
    return controls.some(control => {
      if ("INPUT" !== control.tagName) return true;
      let inputType = (control.getAttribute("type") || control.type || "text").toLowerCase();
      return !["hidden", "file", "button", "submit"].includes(inputType)
    })
  })
}
function isEightfoldApplicationFormPage(options = {}) {
  let url = options.url ?? getCurrentUrl();
  if (isEightfoldApplicationUrl(url)) return true;
  let root = options.root ?? document;
  return hasEightfoldApplicationForm(root)
}
function getRuleInputValue(rule) {
  if (!rule) return "";
  let input = rule.$input;
  if (input instanceof HTMLInputElement) return (input.value || "").trim();
  if (input instanceof HTMLSelectElement) {
    let selectedOption = input.selectedOptions?.[0];
    return (selectedOption?.textContent || input.value || "").trim()
  }
  return ""
}
function normalizeCountryName(country) {
  let normalizedCountry = country.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return ["us", "u s", "usa", "u s a", "united states", "united states of america"].includes(normalizedCountry)
    ? "united states"
    : ["gb", "uk", "u k", "great britain"].includes(normalizedCountry) ? "united kingdom" : normalizedCountry
}
function isSameCountry(currentCountry, expectedCountry) {
  let normalizedExpected = normalizeCountryName(expectedCountry);
  return "" !== normalizedExpected && normalizeCountryName(currentCountry) === normalizedExpected
}
function normalizeOptionText(text) {
  return text.toLowerCase().replace(/\s+/g, " ").trim()
}
function isMeaningfulOptionText(text) {
  let normalizedText = normalizeOptionText(text);
  return !!normalizedText && "select" !== normalizedText && "select one" !== normalizedText
}
function isSelectValueCommitted(rule, currentValue) {
  if (!rule) return false;
  if (!rule.options?.length) return isMeaningfulOptionText(normalizeOptionText(currentValue));
  let normalizedValue = normalizeOptionText(currentValue);
  return !!isMeaningfulOptionText(normalizedValue)
    && rule.options.some(option => {
      if (!isMeaningfulOptionText(option)) return false;
      let normalizedOption = normalizeOptionText(option);
      return normalizedValue === normalizedOption
    })
}
function doesRuleValueMatch(rule, matchesValue) {
  if (!rule) return false;
  let currentValue = getRuleInputValue(rule);
  return matchesValue(currentValue)
}
function getRuleAnswerValues(rule, answerRecord) {
  if (!rule || !answerRecord) return [];
  try {
    let foundValue = (0, _answer.findValueInRecord)(rule.label, answerRecord),
      values = Array.isArray(foundValue) ? foundValue : [foundValue];
    return values.map(value => String(value).trim()).filter(text => "" !== text)
  } catch {
    return []
  }
}
function normalizeYesNoAnswer(answer) {
  let normalizedAnswer = answer.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return normalizedAnswer
    ? "yes" === normalizedAnswer || normalizedAnswer.startsWith("yes ")
      ? "yes"
      : "no" === normalizedAnswer || normalizedAnswer.startsWith("no ") ? "no" : ""
    : ""
}
function getRuleCurrentValue(rule) {
  if (!rule) return "";
  let input = rule.$input;
  if (rule.type === _enums.FIELD_TYPE.RADIOGROUP) {
    let radioParent = rule.$radioParent,
      radioInputs = (0, _rules.getEightfoldFieldRadioInputs)(radioParent),
      checkedRadio = radioInputs.find(radio => radio.checked);
    if (!checkedRadio) return "";
    let radioLabel = checkedRadio.id ? document.querySelector(`label[for="${checkedRadio.id}"]`) : null;
    return radioLabel?.textContent?.trim() || checkedRadio.value || ""
  }
  if (rule.type === _enums.FIELD_TYPE.CHECKBOX) {
    let checkedCheckboxes = (rule.$checkboxs || []).filter(checkbox => checkbox.checked);
    if (1 !== checkedCheckboxes.length) return "";
    let checkboxLabel = checkedCheckboxes[0].id ? document.querySelector(`label[for="${checkedCheckboxes[0].id}"]`) : null;
    return checkboxLabel?.textContent?.trim() || checkedCheckboxes[0].value || ""
  }
  return input instanceof HTMLInputElement || input instanceof HTMLTextAreaElement
    ? input.value || input.textContent || ""
    : input instanceof HTMLSelectElement
      ? input.selectedOptions?.[0]?.textContent || input.value || ""
      : input?.textContent || ""
}
class Eightfold extends _baseFiller.BaseFiller {
  async refreshPhoneCountrySources() {
    let autofillInfo = await (0, _autofillInfo.useAutofillInfoStore).getState().fetchAutofillInfo();
    return {
      autofillCountry: "string" == typeof autofillInfo?.location?.country ? autofillInfo.location.country : "",
      phoneCountrySources: {
        phoneCountryCode: autofillInfo?.phoneCountryCode,
        country: autofillInfo?.location?.country
      }
    }
  }
  formatAnswer(answer) {
    return (0, _answer2.formatAnswer)(answer)
  }
  async filterNewComboQuestionRules(rules) {
    return 0 === rules.length
      ? rules
      : (0, _rules.filterAlreadyCommittedEightfoldRules)(
        rules,
        this.progressTracker.fieldStatus.filledFields,
        await (0, _rules.getFormSnapshot)()
      )
  }
  async requestFormAnswers(rules, fromAgent, options = {}) {
    return await (0, _dependentContext.hydrateEightfoldDependentContexts)(rules),
      super.requestFormAnswers(
        (0, _rules.prepareEightfoldAnswerRequestRules)(rules),
        fromAgent,
        options
      )
  }
  shouldSkipConditionalRule(rule) {
    let conditional = (0, _conditional.getVerifiedEightfoldConditional)(rule);
    if (!conditional) return false;
    let parentAnswer = getRuleCurrentValue(conditional.parentRule)
        || (conditional.parentAnswerKeyUnique ? getRuleAnswerValues(conditional.parentRule, this.answer?.regular)[0] : "")
        || "",
      parentCondition = normalizeYesNoAnswer(parentAnswer);
    return !!parentCondition && parentCondition !== conditional.condition
  }
  async waitForDynamicFieldsToSettle() {
    await (0, _baseFiller.waitForComboQuestionsToSettle)(this.comboQuestionSettleDelayMs)
  }
  async waitForDynamicFieldMutation(timeoutMs) {
    return !(timeoutMs <= 0)
      && "function" == typeof MutationObserver
      && !!document.body
      && await new Promise(resolve => {
        let isSettled = false,
          settle = hasMutated => {
            isSettled || (isSettled = true,
              observer.disconnect(),
              clearTimeout(timeoutId),
              resolve(hasMutated))
          },
          observer = new MutationObserver(() => settle(true)),
          timeoutId = setTimeout(() => settle(false), timeoutMs);
        observer.observe(document.body, { childList: true, subtree: true, attributes: true })
      })
  }
  async fillNewlyRevealedFields(knownRules, fromAgent, phoneCountrySources = {}, isUnfillableRule = () => false) {
    this.hasPendingDynamicSelectHydration = false;
    let currentRules = await this.extractFormRules({ shouldHydrateSelectOptions: () => false }),
      newRules = this.getNewComboQuestionRules(knownRules, currentRules);
    if (0 === newRules.length) return knownRules;
    let hydratedInputs = new Set,
      hydratedLabels = new Set,
      pendingSelectRules = newRules.filter(rule => !isUnfillableRule(rule)),
      revealedRules = newRules;
    for (let round = 0; round < MAX_SELECT_HYDRATION_ROUNDS; round++) {
      let roundInputs = new Set, roundLabels = new Set;
      for (let rule of pendingSelectRules) {
        rule.$input && (roundInputs.add(rule.$input), hydratedInputs.add(rule.$input));
        let normalizedLabel = (0, _operations.normalizeEightfoldFieldLabel)(rule.label);
        roundLabels.add(normalizedLabel),
          hydratedLabels.add(normalizedLabel)
      }
      let hydratedRules = await this.extractFormRules({
        shouldHydrateSelectOptions: (label, input) => !!input && roundInputs.has(input) || roundLabels.has((0, _operations.normalizeEightfoldFieldLabel)(label))
      });
      if (0 === (pendingSelectRules = (revealedRules = this.getNewComboQuestionRules(knownRules, hydratedRules)).filter(rule => !isUnfillableRule(rule)
        && rule.type === _enums.FIELD_TYPE.SELECT
        && (rule.$input
          ? !hydratedInputs.has(rule.$input)
          : !hydratedLabels.has((0, _operations.normalizeEightfoldFieldLabel)(rule.label))))).length)
        break
    }
    this.hasPendingDynamicSelectHydration = pendingSelectRules.length > 0,
      revealedRules = revealedRules.filter(rule => !!isUnfillableRule(rule)
        || rule.type !== _enums.FIELD_TYPE.SELECT
        || (rule.$input
          ? hydratedInputs.has(rule.$input)
          : hydratedLabels.has((0, _operations.normalizeEightfoldFieldLabel)(rule.label))));
    let unfillableRules = revealedRules.filter(isUnfillableRule),
      fillableRules = this.prepareCoverLetterRules(revealedRules.filter(rule => !isUnfillableRule(rule)));
    for (let rule of unfillableRules)
      this.progressTracker.updateFieldRequiredStatus(rule),
        this.progressTracker.updateMissedProgress(rule.label);
    for (let rule of fillableRules) this.progressTracker.updateFieldRequiredStatus(rule);
    if (0 === fillableRules.length) return [...knownRules, ...revealedRules];
    let answers = await this.requestFormAnswers(fillableRules, fromAgent, { updateTimeTrace: false });
    if ("string" == typeof answers) return answers;
    answers && this.mergeComboQuestionAnswer(answers, fillableRules);
    let phoneCountryCodeRules = fillableRules.filter(rule => PHONE_COUNTRY_CODE_LABELS.has((0, _operations.normalizeEightfoldFieldLabel)(rule.label))),
      phoneNumberRules = fillableRules.filter(rule => PHONE_NUMBER_LABELS.has((0, _operations.normalizeEightfoldFieldLabel)(rule.label))),
      regularRules = fillableRules.filter(rule => {
        let normalizedLabel = (0, _operations.normalizeEightfoldFieldLabel)(rule.label);
        return !PHONE_COUNTRY_CODE_LABELS.has(normalizedLabel) && !PHONE_NUMBER_LABELS.has(normalizedLabel)
      });
    return regularRules.length > 0 && await this.fillRegularFields(regularRules),
      await this.fillPhoneCountryCodeRules(phoneCountryCodeRules, phoneCountrySources),
      phoneNumberRules.length > 0 && await this.fillRegularFields(phoneNumberRules),
      [...knownRules, ...revealedRules]
  }
  async fillPhoneCountryCodeRules(rules, phoneCountrySources) {
    0 !== rules.length
      && (this.taskQueue.add(async() => {
        for (let rule of rules) {
          if (rule.type !== _enums.FIELD_TYPE.SELECT) {
            this.progressTracker.updateMissedProgress(rule.label);
            continue
          }
          let selectRule = rule, input = selectRule.$input;
          if (!(input instanceof HTMLInputElement) || "combobox" !== input.getAttribute("role")) {
            this.progressTracker.updateMissedProgress(rule.label);
            continue
          }
          let countryCodeSource = (0, _answer2.getEightfoldPhoneCountryCodeSource)(rule, this.answer, phoneCountrySources);
          await fillEightfoldPhoneCountryCodeWithProgress({
            label: rule.label,
            source: countryCodeSource,
            fillCountryCode: async countryCode => await (0, _operations.fillCountryCodeCombobox)(input, countryCode),
            updateFilled: label => this.progressTracker.updateFilledProgress(label),
            updateMissed: label => this.progressTracker.updateMissedProgress(label)
          })
        }
      }),
        await this.taskQueue.run())
  }
  getFieldHandlers() {
    return {
      [_enums.FIELD_TYPE.TEXT]: (rule, answers) => {
        if (this.shouldSkipConditionalRule(rule)) return false;
        let answer = answers?.[0];
        if (!answer) return;
        let label = String(rule?.label ?? ""),
          input = (0, _rules.getEightfoldLiveTextInputByLabel)(label) || rule.$input;
        return !!(0, _conditional.isEightfoldElementAvailable)(input)
          && (0, _operations.fillInputTextField)(input, String(answer ?? ""), label)
      },
      [_enums.FIELD_TYPE.SELECT]: (rule, answers) => !(!(0, _conditional.isEightfoldRuleAvailable)(rule) || this.shouldSkipConditionalRule(rule))
        && (0, _operations.fillSelectField)(rule, answers),
      [_enums.FIELD_TYPE.CHECKBOX]: (rule, answers) => !(!(0, _conditional.isEightfoldRuleAvailable)(rule) || this.shouldSkipConditionalRule(rule))
        && (0, _operations.fillCheckboxField)(rule, answers),
      [_enums.FIELD_TYPE.RADIOGROUP]: (rule, answers) => !(!(0, _conditional.isEightfoldRuleAvailable)(rule) || this.shouldSkipConditionalRule(rule))
        && (0, _operations.fillRadioGroupFiled)(rule, answers)
    }
  }
  async doFillForm(fromAgent = false) {
    if (!isEightfoldApplicationFormPage())
      return this.progressTracker.clear(),
        this.taskQueue.clear(),
        this.progressTracker.generateFinalProgress();
    if (await this.initializeFillForm(),
      !isEightfoldApplicationFormPage())
      return this.progressTracker.generateFinalProgress();
    let{ autofillCountry: autofillCountry, phoneCountrySources: phoneCountrySources } = await this.refreshPhoneCountrySources();
    if (await this.handleResumeUpload(),
      this.isResumeUploadConfirmed
        || console.warn("[Eightfold][Resume] upload completion was not confirmed; continuing field autofill"),
      !isEightfoldApplicationFormPage())
      return this.progressTracker.generateFinalProgress();
    console.info("[Eightfold][Country] applying after resume upload");
    let isCountryPrefilled = await (0, _operations.preFillCountry)(autofillCountry);
    isCountryPrefilled && await (0, _operations.waitForCountryDependentFieldsToSettle)();
    let rules = await this.extractAndPrepareFormRules(),
      countryRule = rules.find(rule => (0, _operations.isEightfoldCountryLabel)(rule.label)),
      isCountryFilled = doesRuleValueMatch(countryRule, currentValue => isSameCountry(currentValue, autofillCountry));
    if (!isCountryFilled && countryRule && countryRule.type === _enums.FIELD_TYPE.SELECT && autofillCountry.trim()) {
      console.info("[Eightfold][Country] retrying before dependent rule extraction");
      try {
        await (0, _operations.fillSelectField)(countryRule, [], autofillCountry),
          await (0, _operations.waitForCountryDependentFieldsToSettle)(),
          rules = await this.extractAndPrepareFormRules(),
          console.info("[Eightfold][Country] dependent rules refreshed", {
            dependentRules: rules.filter(rule => ["state", "state province", "province", "region"].includes((0, _operations.normalizeEightfoldFieldLabel)(rule.label)))
              .map(rule => ({
                label: rule.label,
                type: rule.type,
                optionCount: rule.type === _enums.FIELD_TYPE.SELECT && Array.isArray(rule.options) ? rule.options.length : 0
              }))
          }),
          countryRule = rules.find(rule => (0, _operations.isEightfoldCountryLabel)(rule.label)),
          isCountryFilled = doesRuleValueMatch(countryRule, currentValue => isSameCountry(currentValue, autofillCountry))
      } catch (error) {
        console.warn(
          "[Eightfold][Country] retry failed",
          { reason: error instanceof Error && error.name ? error.name : "unknown_error" }
        ),
          isCountryFilled = false
      }
    }
    this.progressTracker.setFieldsRequiredStatus(rules);
    let genderRule = rules.find(rule => "gender" === (0, _operations.normalizeEightfoldFieldLabel)(rule.label)),
      countryLabel = countryRule?.label || "Country";
    isCountryFilled
      ? this.progressTracker.updateFilledProgress(countryLabel)
      : this.progressTracker.updateMissedProgress(countryLabel);
    let isUnfillableLabel = (0, _operations.isMicrosoftEightfoldHost)()
      ? label => (0, _operations.isUnfillableMicrosoftLabel)(label)
      : _label => false;
    rules.filter(rule => isUnfillableLabel(rule.label))
      .forEach(rule => this.progressTracker.updateMissedProgress(rule.label));
    let knownRules = rules,
      answerableRules = rules.filter(rule => !(0, _operations.isEightfoldCountryLabel)(rule.label) && !isUnfillableLabel(rule.label)),
      answers = await this.fetchFormAnswers(answerableRules, fromAgent);
    if ("string" == typeof answers) return answers;
    let regularRules = rules.filter(rule => {
      let normalizedLabel = (0, _operations.normalizeEightfoldFieldLabel)(rule.label);
      return !(0, _operations.isEightfoldCountryLabel)(rule.label)
        && !PHONE_NUMBER_LABELS.has(normalizedLabel)
        && !PHONE_COUNTRY_CODE_LABELS.has(normalizedLabel)
        && !isUnfillableLabel(rule.label)
    });
    await this.fillRegularFields(regularRules);
    let phoneCountryCodeRules = rules.filter(rule => PHONE_COUNTRY_CODE_LABELS.has((0, _operations.normalizeEightfoldFieldLabel)(rule.label)));
    await this.fillPhoneCountryCodeRules(phoneCountryCodeRules, phoneCountrySources);
    let phoneNumberRules = rules.filter(rule => PHONE_NUMBER_LABELS.has((0, _operations.normalizeEightfoldFieldLabel)(rule.label)));
    if (phoneNumberRules.length > 0 && await this.fillRegularFields(phoneNumberRules),
      genderRule && genderRule.type === _enums.FIELD_TYPE.SELECT) {
      let isGenderFilled = isSelectValueCommitted(genderRule, getRuleInputValue(genderRule));
      if (!isGenderFilled) {
        let genderAnswers = getRuleAnswerValues(genderRule, this.answer?.regular);
        genderAnswers.length > 0
          ? (this.taskQueue.add(async() => {
            try {
              await (0, _operations.fillSelectField)(genderRule, genderAnswers);
              let isGenderCommitted = isSelectValueCommitted(genderRule, getRuleInputValue(genderRule));
              isGenderCommitted
                ? this.progressTracker.updateFilledProgress("Gender")
                : this.progressTracker.updateMissedProgress("Gender")
            } catch {
              this.progressTracker.updateMissedProgress("Gender")
            }
          }),
            await this.taskQueue.run())
          : this.progressTracker.updateMissedProgress("Gender")
      }
    }
    let idleDeadline = Date.now() + DYNAMIC_FIELD_IDLE_TIMEOUT_MS,
      shouldWaitForMutation = false,
      pendingHydrationRetries = 0;
    for (let round = 0; round < MAX_DYNAMIC_FIELD_ROUNDS; round++) {
      if (shouldWaitForMutation) {
        let remainingMs = idleDeadline - Date.now();
        if (remainingMs <= 0 || !await this.waitForDynamicFieldMutation(remainingMs)) break
      }
      await this.waitForDynamicFieldsToSettle();
      let updatedRules = await this.fillNewlyRevealedFields(
        knownRules,
        fromAgent,
        phoneCountrySources,
        rule => isUnfillableLabel(rule.label)
      );
      if ("string" == typeof updatedRules) return updatedRules;
      if (updatedRules.length === knownRules.length) {
        if (this.hasPendingDynamicSelectHydration) {
          if (pendingHydrationRetries >= MAX_PENDING_HYDRATION_RETRIES) break;
          pendingHydrationRetries += 1, shouldWaitForMutation = false
        } else pendingHydrationRetries = 0, shouldWaitForMutation = true;
        continue
      }
      knownRules = updatedRules,
        idleDeadline = Date.now() + DYNAMIC_FIELD_IDLE_TIMEOUT_MS,
        shouldWaitForMutation = false,
        pendingHydrationRetries = 0
    }
    return await this.fillCoverLetterFields(),
      await this.executeSiteSpecificSteps(knownRules),
      this.finalizeFillForm()
  }
  async runPreFillForm() {
    this.taskQueue.add(_operations.preFillForm),
      await this.taskQueue.run()
  }
  async extractFormRules(options = {}) {
    return isEightfoldApplicationFormPage() ? await (0, _rules.extractRules)(options) : []
  }
  getSiteName() {
    return "eightfold"
  }
  async handleResumeUpload() {
    if (!isEightfoldApplicationFormPage()) return;
    this.isResumeUploadConfirmed = true;
    let hasStartedUpload = false;
    this.disableUploadResume
      ? (await (0, _operations.removeResume)(),
        this.progressTracker.updateMissedProgress("Resume/CV"))
      : this.taskQueue.add(async() => {
        await (0, _operations.removeResume)();
        let resumeInput = document.querySelector('input[type="file"][accept*=".pdf"]');
        if (!resumeInput) return;
        hasStartedUpload = true;
        let resumeDataTransfer = await (0, _answer.fetchPdfAsBlob)(this.resumeInfo);
        (0, _operations.isMicrosoftEightfoldHost)() && resumeInput.files
          ? (resumeInput.files = resumeDataTransfer.files,
            resumeInput.dispatchEvent(new Event("input", { bubbles: true, cancelable: false })),
            resumeInput.dispatchEvent(new Event("change", { bubbles: true, cancelable: false })),
            this.progressTracker.updateFieldRequiredStatus({ label: "Resume/CV", required: true }),
            this.progressTracker.updateFilledProgress("Resume/CV"))
          : await (0, _dom.uploadFiles)(
            resumeInput,
            resumeDataTransfer,
            this.progressTracker.updateFieldRequiredStatus,
            this.progressTracker.updateFilledProgress,
            "Resume/CV"
          ),
          await this.handleDataPrivacyAgreement()
      }),
      await this.taskQueue.run(),
      hasStartedUpload
        && (this.isResumeUploadConfirmed = await (0, _operations.waitForUploadComplete)(),
          this.isResumeUploadConfirmed || this.progressTracker.updateMissedProgress("Resume/CV"))
  }
  getSubmitButtonSelector() {
    return './/button[@type="submit" or contains(@class, "submit") or contains(text(), "Submit")]'
  }
  async getAutofillSnapshot(_filledRules) {
    return await (0, _rules.getFormSnapshot)()
  }
  async getSubmitSnapshot() {
    return await (0, _rules.getFormSnapshot)()
  }
  submitApplication() {
    let submitButtonXPath = './/button[@type="submit" or contains(@class, "submit")]',
      submitButton = (0, _xpath.getFirstOrderedNode)(submitButtonXPath);
    submitButton && submitButton?.click()
  }
  async handleDataPrivacyAgreement() {
    let agreementButton = (0, _rules.getDataPrivacyAgreementButton)();
    if (agreementButton
      && !(null === agreementButton.offsetParent || agreementButton.disabled || agreementButton.hasAttribute("disabled")))
      try {
        await (0, _operations.agreeDataPrivacyAgreement)(agreementButton)
      } catch (error) {}
  }
  constructor(...args) {
    super(...args),
      this.hasComboQuestions = true,
      this.comboQuestionMaxRounds = 4,
      this.comboQuestionSettleDelayMs = 600,
      this.comboQuestionQuietPeriodMs = 200,
      this.comboQuestionSettleMaxWaitMs = 1600,
      this.isResumeUploadConfirmed = true,
      this.hasPendingDynamicSelectHydration = false
  }
}

var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "getCoverLetterInput", () => getCoverLetterInput),
  parcelHelpers.export(exports, "getCoverLetterUploadDom", () => getCoverLetterUploadDom),
  parcelHelpers.export(exports, "hasCoverLetterSlot", () => hasCoverLetterSlot),
  parcelHelpers.export(exports, "isCoverLetterRequired", () => isCoverLetterRequired),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(
    exports,
    "fillRecruiteePhoneCountryField",
    () => fillRecruiteePhoneCountryField
  ),
  parcelHelpers.export(
    exports,
    "fillRecruiteePhoneNumberField",
    () => fillRecruiteePhoneNumberField
  ),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioGroupField", () => fillRadioGroupField),
  parcelHelpers.export(exports, "agreementCheckboxField", () => agreementCheckboxField),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter);
var _choiceMatch = require("../../methods/choice-match"),
  _input = require("~contents/crawler/utils/input"),
  _cancellation = require("~contents/methods/cancellation"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _fiber = require("./fiber"),
  _phoneCountryCode = require("./phone-country-code");
let COVER_LETTER_INPUT_SELECTOR = 'input[type="file"][name="candidate.coverLetterFile"], input[type="file"][data-cy="candidate.coverLetterFile"]';
function getCoverLetterInput() {
  return document.querySelector(COVER_LETTER_INPUT_SELECTOR)
}
function getCoverLetterUploadDom() {
  let coverLetterInput = getCoverLetterInput(),
    switchButton = document.querySelector('button[data-cy="cover-letter-switch-button"]'),
    section = coverLetterInput?.closest("section") || switchButton?.closest("section"),
    uploadedValue = section?.querySelector("div[title]"),
    deleteButton = section?.querySelector('button[aria-label="Remove"]');
  return {
    section: section,
    input: coverLetterInput,
    switchButton: switchButton,
    uploadedValue: uploadedValue,
    deleteButton: deleteButton
  }
}
function hasCoverLetterSlot() {
  let{ section: section, input: input, switchButton: switchButton } = getCoverLetterUploadDom();
  return !!section && !!input && !!switchButton
}
function isCoverLetterRequired() {
  let{ section: section, input: input } = getCoverLetterUploadDom();
  return !!(input?.required
    || input?.getAttribute("aria-required") === "true"
    || section?.querySelector('label span[title="This field is required and can not be left empty."], legend span[title="This field is required and can not be left empty."]'))
}
async function fillInputTextField(input, value) {
  let isEditable = () => input?.isConnected && !input.disabled && !input.readOnly && !input.matches(":disabled");
  return !!(isEditable() && "string" == typeof value && value.trim())
    && (input.scrollIntoView({ behavior: "smooth", block: "center" }),
      await (0, _delay.delay)(100),
      (0, _cancellation.checkpoint)(),
      !!isEditable()
        && (await (0, _input.fillDefaultInputField)(input, value),
          await (0, _delay.delay)(100),
          !!(isEditable() && isValueApplied(input, value) && input.checkValidity())))
}
function isValueApplied(input, expectedValue) {
  let stripPhoneFormatting = text => text.replace(/[\s().-]/g, "");
  return input.value === expectedValue
    || input instanceof HTMLInputElement
      && "tel" === input.type
      && /^\+?[\d\s().-]+$/.test(expectedValue)
      && /^\+?[\d\s().-]+$/.test(input.value)
      && stripPhoneFormatting(input.value) === stripPhoneFormatting(expectedValue)
}
function isPhoneInputSettled(input, expectedValue) {
  return !!(input?.isConnected
    && !input.disabled
    && !input.readOnly
    && !input.matches(":disabled")
    && input.getAttribute?.("aria-disabled") !== "true"
    && !input.closest?.('[aria-disabled="true"], [inert]')
    && input.getAttribute?.("aria-invalid") !== "true"
    && isValueApplied(input, expectedValue)
    && input.checkValidity())
}
async function fillSelectField(rule, answers) {
  if (!Array.isArray(answers) || 1 !== answers.length || "string" != typeof answers[0] || !answers[0].trim()) return false;
  let targetValue = answers[0].trim();
  rule.label;
  let selectElement = rule.$input;
  if (!selectElement) return;
  selectElement.scrollIntoView({ behavior: "smooth", block: "center" }),
    await (0, _delay.delay)(100);
  let options = Array.from(selectElement.options),
    matchedOptions = options.filter(option => option.textContent.trim().toLowerCase() === targetValue.toLowerCase()
      || option.value.toLowerCase() === targetValue.toLowerCase());
  if (1 !== matchedOptions.length) return false;
  let matchedOption = matchedOptions[0];
  matchedOption
    && (selectElement.value = matchedOption.value,
      selectElement.dispatchEvent(new Event("change", { bubbles: true })),
      selectElement.dispatchEvent(new Event("input", { bubbles: true })))
}
function getFallbackDialCode(countryAnswer) {
  let dialCode = (0, _phoneCountryCode.getRecruiteeDialCode)(countryAnswer);
  if (!dialCode) return "";
  let countryName = (0, _phoneCountryCode.normalizeRecruiteePhoneText)(countryAnswer.replace(/\+\s*\d{1,4}(?!\d)/, ""));
  return countryName ? dialCode : ""
}
async function fillRecruiteePhoneCountryField(rule, answer) {
  (0, _cancellation.checkpoint)();
  let phoneState = rule.__recruiteePhoneState;
  if ("country" !== rule.__recruiteePhoneField || !phoneState) return false;
  phoneState.dialCode = undefined,
    phoneState.targetIso2 = undefined,
    phoneState.explicitCountryAttempted = false,
    phoneState.explicitCountryResolved = false;
  let countryCodeAnswer = (0, _phoneCountryCode.resolveRecruiteePhoneCountryCode)(answer);
  if (!countryCodeAnswer) return false;
  phoneState.explicitCountryAttempted = true;
  let countryOptions = rule.__recruiteePhoneCountries || [];
  if (countryOptions.length > 0) {
    let matchedCountry = (0, _phoneCountryCode.findRecruiteePhoneCountryOption)(countryCodeAnswer, countryOptions);
    if (!matchedCountry) return false;
    let countryButton = getLiveElementById(rule.$input);
    if (!countryButton) return false;
    try {
      let selectResult = await (0, _fiber.selectRecruiteePhoneCountryViaFiber)(countryButton, matchedCountry.iso2);
      if ((0, _cancellation.checkpoint)(), !selectResult.success) return false
    } catch (error) {
      if (error instanceof _cancellation.CancelledError || error instanceof _cancellation.SkippedError) throw error;
      return false
    }
    let dialCode = (0, _phoneCountryCode.getRecruiteeDialCode)(matchedCountry.dialCode);
    return !!dialCode
      && (phoneState.dialCode = dialCode,
        phoneState.targetIso2 = matchedCountry.iso2.toUpperCase(),
        phoneState.explicitCountryResolved = true,
        true)
  }
  let fallbackDialCode = getFallbackDialCode(countryCodeAnswer);
  return !!fallbackDialCode && (phoneState.dialCode = fallbackDialCode,
    phoneState.explicitCountryResolved = true,
    true)
}
async function fillRecruiteePhoneNumberField(rule, phoneNumber) {
  (0, _cancellation.checkpoint)();
  let phoneState = rule.__recruiteePhoneState;
  if ("number" !== rule.__recruiteePhoneField || !phoneState || !phoneNumber?.trim()) return false;
  let ruleInput = rule.$input,
    phoneInput = getPhoneInput(ruleInput);
  if (!phoneInput || phoneState.explicitCountryAttempted && !phoneState.explicitCountryResolved) return false;
  let dialCode = phoneState.dialCode || "";
  if (!dialCode
    && (dialCode = await readCurrentDialCode(phoneInput),
      (0, _cancellation.checkpoint)(),
      dialCode && (phoneState.dialCode = dialCode)),
    dialCode && hasConflictingCountryPrefix(phoneNumber, dialCode))
    return !phoneState.explicitCountryResolved && fillInputTextField(phoneInput,`+${phoneNumber.replace(/\D/g, "")}`);
  let formattedPhone = dialCode ? (0, _phoneCountryCode.formatRecruiteePhoneValue)(phoneNumber, dialCode) : phoneNumber;
  if (!await fillInputTextField(phoneInput, formattedPhone)) return false;
  if ((0, _cancellation.checkpoint)(), !phoneState.targetIso2) return true;
  try {
    let livePhoneInput = getPhoneInput(ruleInput);
    if (!livePhoneInput?.id) return false;
    let countryButton = document.querySelector(`#${escapeCssIdentifier(`country-select-${livePhoneInput.id}`)}`);
    if (!countryButton) return false;
    let readResult = await (0, _fiber.getRecruiteePhoneCountriesViaFiber)(countryButton);
    if ((0, _cancellation.checkpoint)(),
      !readResult.success || !readResult.currentIso2) return false;
    if (readResult.currentIso2.toUpperCase() !== phoneState.targetIso2) {
      let currentPhoneInput = getPhoneInput(ruleInput);
      if (!isPhoneInputSettled(currentPhoneInput, formattedPhone)) return false;
      let selectResult = await (0, _fiber.selectRecruiteePhoneCountryViaFiber)(countryButton, phoneState.targetIso2);
      if ((0, _cancellation.checkpoint)(),
        !selectResult.success || selectResult.currentIso2?.toUpperCase() !== phoneState.targetIso2) return false
    }
    let finalPhoneInput = getPhoneInput(ruleInput);
    return isPhoneInputSettled(finalPhoneInput, formattedPhone)
  } catch (error) {
    if (error instanceof _cancellation.CancelledError || error instanceof _cancellation.SkippedError) throw error;
    return false
  }
}
function getLiveElementById(element) {
  if (!element?.id) return null;
  let liveElement = document.querySelector(`#${escapeCssIdentifier(element.id)}`);
  return liveElement?.id === element.id ? liveElement : null
}
function hasConflictingCountryPrefix(phoneNumber, dialCode) {
  let explicitPrefix = phoneNumber.trim().match(/^\+\s*(\d+)/)?.[1];
  return !!(explicitPrefix && !explicitPrefix.startsWith(dialCode))
}
function getPhoneInput(input) {
  if (input.id) {
    let liveInput = document.querySelector(`#${escapeCssIdentifier(input.id)}`);
    if (liveInput?.type === "tel" && "candidate.phone" === liveInput.name) return liveInput
  }
  return document.querySelector('input[type="tel"][name="candidate.phone"]')
}
async function readCurrentDialCode(phoneInput) {
  if (!phoneInput.id) return "";
  let countryButton = document.querySelector(`#${escapeCssIdentifier(`country-select-${phoneInput.id}`)}`);
  if (!countryButton) return "";
  try {
    let readResult = await (0, _fiber.getRecruiteePhoneCountriesViaFiber)(countryButton);
    if (!readResult.success || !readResult.currentIso2 || !readResult.options) return "";
    let currentCountry = readResult.options.find(option => option.iso2.toUpperCase() === readResult.currentIso2.toUpperCase());
    return currentCountry ? (0, _phoneCountryCode.getRecruiteeDialCode)(currentCountry.dialCode) : ""
  } catch {
    return ""
  }
}
function escapeCssIdentifier(value) {
  return "undefined" != typeof CSS && "function" == typeof CSS.escape
    ? CSS.escape(value)
    : value.replace(/([ #;?%&,.+*~':"!^$[\]()=>|/@])/g, "\\$1")
}
async function fillCheckboxField(rule, answers) {
  let checkboxes = Array.from(rule.$checkboxs || []),
    isCheckboxEnabled = checkbox => checkbox.isConnected && !checkbox.disabled && !checkbox.matches(":disabled");
  if (!checkboxes.length || !answers?.length) return false;
  let targetCheckboxes = new Set;
  for (let answer of answers) {
    let matchedCheckboxes = checkboxes.filter(checkbox => {
      let labelElement = checkbox.labels?.[0] || checkbox.closest("label"),
        labelText = labelElement?.querySelector("span:last-child")?.textContent || labelElement?.textContent || "";
      return (0, _choiceMatch.isExactChoiceMatch)(labelText.trim(), answer)
    });
    if (1 !== matchedCheckboxes.length || !isCheckboxEnabled(matchedCheckboxes[0])) return false;
    targetCheckboxes.add(matchedCheckboxes[0])
  }
  if (checkboxes.some(checkbox => checkbox.checked !== targetCheckboxes.has(checkbox) && !isCheckboxEnabled(checkbox))) return false;
  for (let checkbox of checkboxes)
    checkbox.checked !== targetCheckboxes.has(checkbox) && (checkbox.click(), await (0, _delay.delay)(50));
  return await (0, _delay.delay)(100),
    checkboxes.every(checkbox => checkbox.isConnected
      && checkbox.checked === targetCheckboxes.has(checkbox)
      && (!targetCheckboxes.has(checkbox) || isCheckboxEnabled(checkbox)))
}
async function fillRadioGroupField(rule, answers) {
  rule.label;
  let targetAnswer = answers?.[0];
  if (!targetAnswer) return;
  let radioParent = rule.$radioParent;
  if (!radioParent) return;
  radioParent.scrollIntoView({ behavior: "smooth", block: "center" }),
    await (0, _delay.delay)(100);
  let radios = Array.from(radioParent.querySelectorAll('input[type="radio"]')),
    selectedRadio = null;
  for (let radio of radios) {
    if (radio.disabled) continue;
    let labelText = "",
      forLabel = radioParent.querySelector(`label[for="${radio.id}"]`);
    if (forLabel) labelText = forLabel.textContent?.trim() || "";
    else {
      let wrappingLabel = radio.closest("label");
      if (wrappingLabel) {
        let labelClone = wrappingLabel.cloneNode(true),
          clonedRadio = labelClone.querySelector('input[type="radio"]');
        clonedRadio && clonedRadio.remove(),
          labelText = labelClone.textContent?.trim() || ""
      } else {
        let nextSibling = radio.nextElementSibling;
        nextSibling && "LABEL" === nextSibling.tagName && (labelText = nextSibling.textContent?.trim() || "")
      }
    }
    if (labelText.toLowerCase().trim() === targetAnswer.toLowerCase().trim()) {
      selectedRadio = radio;
      break
    }
  }
  if (selectedRadio) {
    let selectedLabel = radioParent.querySelector(`label[for="${selectedRadio.id}"]`),
      clickTarget = selectedLabel || selectedRadio.closest("label");
    !selectedRadio.checked
      && (selectedRadio.checked = true,
        selectedRadio.dispatchEvent(new Event("change", { bubbles: true })),
        selectedRadio.dispatchEvent(new Event("click", { bubbles: true })),
        selectedRadio.dispatchEvent(new Event("input", { bubbles: true })),
        clickTarget && (clickTarget.click(), await (0, _delay.delay)(50)))
  }
}
async function agreementCheckboxField() {
  let checkboxes = (0, _xpath.getOrderedNodesSafe)(
    './/input[@type="checkbox"][@id="candidateTextingConsent"] | .//section[@data-cy="segment-legal-agreements"]//input[@type="checkbox"]',
    document.body
  );
  if (checkboxes.length)
    for (let checkbox of checkboxes)
      checkbox.checked
        || (checkbox.checked = true,
          checkbox.dispatchEvent(new Event("change", { bubbles: true })),
          checkbox.dispatchEvent(new Event("click", { bubbles: true })),
          checkbox.dispatchEvent(new Event("input", { bubbles: true })),
          await (0, _delay.delay)(50))
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let cvLabel = (0, _xpath.getFirstOrderedNodeSafe)(
      './/label[contains(@for, "input-candidate.cv")]',
      document.body
    ),
    section = cvLabel?.closest("section"),
    fileInput = (0, _xpath.getFirstOrderedNodeSafe)('.//input[@type="file"]', section);
  fileInput
    && await (0, _dom.uploadFiles)(
      fileInput,
      await (0, _answer.fetchPdfAsBlob)(resumeInfo),
      updateFieldRequiredStatus,
      updateFilledProgress,
      "Resume/CV"
    )
}
async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  let uploadDom = getCoverLetterUploadDom();
  if (!uploadDom.section || !uploadDom.input) return false;
  let existingFileName = uploadDom.uploadedValue?.getAttribute("title")?.trim() || uploadDom.uploadedValue?.textContent?.trim() || "";
  existingFileName && uploadDom.deleteButton && (uploadDom.deleteButton.click(), await (0, _delay.delay)(300));
  let coverLetterInput = getCoverLetterInput();
  if (!coverLetterInput) return false;
  await (0, _dom.uploadFiles)(
    coverLetterInput,
    await (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetter),
    updateFieldRequiredStatus,
    updateFilledProgress,
    "Cover Letter",
    isCoverLetterRequired()
  ),
    await (0, _delay.delay)(300);
  let uploadedFileName = getCoverLetterUploadDom().uploadedValue?.getAttribute("title")?.trim()
    || getCoverLetterUploadDom().uploadedValue?.textContent?.trim()
    || "";
  return uploadedFileName.length > 0 && uploadedFileName.toLowerCase().includes(coverLetter.coverLetterName.toLowerCase())
}

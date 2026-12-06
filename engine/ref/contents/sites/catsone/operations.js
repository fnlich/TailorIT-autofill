var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "preFillForm", () => _preFill.preFillForm),
  parcelHelpers.export(exports, "findFileInput", () => findFileInput),
  parcelHelpers.export(
    exports,
    "getCatsoneCoverLetterUploadDom",
    () => getCatsoneCoverLetterUploadDom
  ),
  parcelHelpers.export(
    exports,
    "getCatsoneCoverLetterStatus",
    () => getCatsoneCoverLetterStatus
  ),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter),
  parcelHelpers.export(exports, "removeResume", () => removeResume),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillDateField", () => fillDateField),
  parcelHelpers.export(exports, "fillRadioFiled", () => fillRadioFiled),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillMultiSelectField", () => fillMultiSelectField);
var _answer = require("~contents/methods/answer"),
  _choiceMatch = require("~contents/methods/choice-match"),
  _dom = require("~contents/methods/dom"),
  _observer = require("~contents/methods/observer"),
  _delay = require("~utils/delay"),
  _preFill = require("./pre-fill");
let UPLOAD_START_TIMEOUT = 2e3,
  RESUME_PARSE_TIMEOUT = 2e4,
  FIELDS_SETTLE_DURATION = 500,
  FIELDS_SETTLE_TIMEOUT = 5e3,
  findFileInput = () => {
    let fileInputs = Array.from(document.querySelectorAll('input[type="file"]')),
      resumeNamedInputs = fileInputs.filter(input => /(?:^|[\W_])(?:resume|cv)(?:$|[\W_])/i.test([input.name, input.id].join(" ")));
    if (1 === resumeNamedInputs.length) return resumeNamedInputs[0];
    if (resumeNamedInputs.length > 1) return null;
    let resumeLabeledInputs = fileInputs.filter(input => /\bresume\b|\bcv\b/i.test(input.labels?.[0]?.textContent || input.closest(".form-group")?.querySelector("label")?.textContent || ""));
    return 1 === resumeLabeledInputs.length
      ? resumeLabeledInputs[0]
      : 1 !== fileInputs.length
        || /cover[\s_-]*letter/i.test([fileInputs[0].name, fileInputs[0].id, fileInputs[0].labels?.[0]?.textContent].join(" "))
        ? null
        : fileInputs[0]
  },
  normalizeText = text => String(text ?? "").replace(/\s+/g, " ").trim(),
  normalizeLowerText = text => normalizeText(text).toLowerCase();
function isCoverLetterLabel(labelText) {
  return "cover letter" === normalizeText(labelText).toLowerCase()
}
function getChoiceLabel(input) {
  let candidates = [
    input.nextElementSibling?.textContent,
    input.closest("label")?.textContent,
    "undefined" != typeof HTMLInputElement && input instanceof HTMLInputElement && input.id
      ? document.querySelector(`label[for="${input.id}"]`)?.textContent
      : ""
  ];
  for (let candidate of candidates) {
    let text = normalizeText(candidate).replace(/\s*\*\s*/g, "");
    if (text) return text
  }
  return ""
}
function isCountryLabel(label) {
  let normalizedLabel = normalizeLowerText(label).replace(/[^a-z]+/g, " ").trim();
  return ["country", "country region", "country territory", "country of residence", "residence country"].includes(normalizedLabel)
}
function getCountryAliases(country) {
  let normalizedCountry = normalizeLowerText(country),
    usAliases = ["us", "usa", "u.s.", "u.s.a.", "united states", "united states of america"];
  return usAliases.includes(normalizedCountry) ? usAliases : [normalizedCountry]
}
function isCountryOptionMatch(option, answer) {
  let aliases = getCountryAliases(answer),
    optionTexts = [normalizeLowerText(option.textContent), normalizeLowerText(option.value)];
  return aliases.some(alias => optionTexts.includes(alias))
}
function getCatsoneCoverLetterUploadDom() {
  let formGroups = Array.from(document.querySelectorAll(".form-group")),
    coverLetterGroup = formGroups.find(group => {
        let label = group.querySelector("label");
        return isCoverLetterLabel(label?.textContent)
      })
      || null,
    fileInput = coverLetterGroup?.querySelector('input[type="file"]') || null;
  return {
    group: coverLetterGroup,
    input: fileInput,
    required: !!(fileInput?.required
      || fileInput?.getAttribute("aria-required") === "true"
      || coverLetterGroup?.classList?.contains("required")
      || coverLetterGroup?.closest(".required, .mandatory, .must-fill"))
  }
}
function getCatsoneCoverLetterStatus() {
  let{ group: group, input: input, required: required } = getCatsoneCoverLetterUploadDom();
  return group && input ? required ? "required" : "optional" : ""
}
function isParserField(element) {
  let tagName = element.tagName.toLowerCase(),
    name = (element.getAttribute("name") || "").toLowerCase();
  if (name.includes("captcha")) return false;
  if ("textarea" === tagName || "select" === tagName) return true;
  if ("input" !== tagName) return false;
  let type = (element.getAttribute("type") || "text").toLowerCase();
  return ["text", "email", "tel", "search", "url", "number", "date"].includes(type)
}
function getParserFieldsSignature() {
  return Array
    .from(document.querySelectorAll("input, textarea, select"))
    .filter(isParserField)
    .map(field => [field.tagName, field.id, field.getAttribute("name") || "", field.value || ""].join(":"))
    .join("\n")
}
function getFormGroup(element) {
  return element.closest?.(".form-group") || null
}
function getUploadSignature(fileInput) {
  let formGroup = getFormGroup(fileInput),
    fileNameInput = formGroup?.querySelector('input[data-field="name"], input[id$="--name"]'),
    uploadComplete = formGroup?.querySelector(".file-upload-complete");
  return [
    fileInput.getAttribute("aria-busy") || "",
    fileNameInput?.value || "",
    normalizeText(uploadComplete?.textContent)
  ].join("|")
}
function isUploadComplete(fileInput) {
  let formGroup = getFormGroup(fileInput);
  if (!formGroup || "true" === fileInput.getAttribute("aria-busy")) return false;
  let fileNameInput = formGroup.querySelector('input[data-field="name"], input[id$="--name"]');
  return !!(fileNameInput?.value || formGroup.querySelector(".file-upload-complete"))
}
async function waitForParserFieldsToSettle(initialSignature) {
  let lastSignature = initialSignature,
    lastChangeTime = Date.now();
  return await (0, _observer.waitForCondition)(
    () => {
      let currentSignature = getParserFieldsSignature();
      return currentSignature !== lastSignature
        ? (lastSignature = currentSignature,
          lastChangeTime = Date.now(),
          false)
        : Date.now() - lastChangeTime >= FIELDS_SETTLE_DURATION
    },
    { timeout: FIELDS_SETTLE_TIMEOUT, interval: 100, observeTarget: document.body }
  )
}
async function waitForResumeUpload(fileInput, previousUploadSignature, previousFieldsSignature) {
  let observeTarget = getFormGroup(fileInput) || document.body,
    hasSeenBusy = false,
    hasStarted = await (0, _observer.waitForCondition)(
      () => "true" === fileInput.getAttribute("aria-busy")
        ? (hasSeenBusy = true, true)
        : getUploadSignature(fileInput) !== previousUploadSignature && isUploadComplete(fileInput),
      { timeout: UPLOAD_START_TIMEOUT, interval: 50, observeTarget: observeTarget }
    );
  if (hasStarted) {
    if (hasSeenBusy) {
      let hasFinishedParsing = await (0, _observer.waitForCondition)(
        () => "true" !== fileInput.getAttribute("aria-busy"),
        { timeout: RESUME_PARSE_TIMEOUT, interval: 100, observeTarget: observeTarget }
      );
      hasFinishedParsing || console.warn("[uploadResume] Timed out waiting for Catsone resume parsing completion")
    }
  } else
    console.warn("[uploadResume] Timed out waiting for Catsone resume upload to start");
  let hasSettled = await waitForParserFieldsToSettle(previousFieldsSignature);
  hasSettled || console.warn("[uploadResume] Timed out waiting for Catsone parser fields to settle")
}
let uploadResume = async(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) => {
  let fileInput = findFileInput();
  if (fileInput) {
    let uploadSignature = getUploadSignature(fileInput),
      fieldsSignature = getParserFieldsSignature();
    await (0, _dom.uploadFiles)(
        fileInput,
        await (0, _answer.fetchPdfAsBlob)(resumeInfo),
        updateFieldRequiredStatus,
        updateFilledProgress,
        "Resume/CV"
      )
      .then(() => {}),
      await waitForResumeUpload(fileInput, uploadSignature, fieldsSignature)
  } else console.warn(`[uploadResume] ⚠\ufe0f No resume input found`)
};
async function uploadCoverLetter(coverLetter, updateFieldRequiredStatus, updateFilledProgress) {
  let{ input: input, required: required } = getCatsoneCoverLetterUploadDom();
  if (!input) return false;
  let isUploaded = false;
  return await (0, _dom.uploadFiles)(
    input,
    await (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetter),
    updateFieldRequiredStatus,
    label => {
      updateFilledProgress(label), isUploaded = true
    },
    "Cover Letter",
    required
  ),
    isUploaded
}
async function removeResume() {
  let fileInput = findFileInput();
  fileInput && fileInput.value && (fileInput.value = "",
    fileInput.dispatchEvent(new Event("change", { bubbles: true })))
}
let fillInputTextField = async(input, value) => {
    let isEditable = () => input?.isConnected && !input.disabled && !input.readOnly && !input.matches(":disabled");
    return !!(isEditable() && "string" == typeof value && value.trim())
      && (input.focus(),
        !!isEditable()
          && (input.dispatchEvent(new FocusEvent("focusin", { bubbles: true })),
            await (0, _delay.delay)(50),
            !!isEditable()
              && (input.value = "",
                input.dispatchEvent(new Event("input", { bubbles: true })),
                await (0, _delay.delay)(50),
                !!isEditable()
                  && (input.value = value,
                    input.dispatchEvent(new Event("input", { bubbles: true })),
                    input.dispatchEvent(new Event("change", { bubbles: true })),
                    await (0, _delay.delay)(50),
                    input.blur(),
                    input.dispatchEvent(new FocusEvent("focusout", { bubbles: true })),
                    await (0, _delay.delay)(50),
                    !!(isEditable() && input.value === value && input.checkValidity())))))
  },
  fillDateField = async(input, value) => {
    if (!(input instanceof HTMLInputElement)
      || !input.isConnected
      || input.disabled
      || input.readOnly
      || input.matches(":disabled")
      || "string" != typeof value
      || !value.trim())
      return false;
    let dateValue = "date" === input.type ? toIsoDate(value) : value,
      probeInput = input.cloneNode(false);
    return probeInput.value = dateValue,
      !!(probeInput.value === dateValue && probeInput.checkValidity())
        && (await fillInputTextField(input, dateValue),
          input.isConnected
            && !input.disabled
            && !input.readOnly
            && !input.matches(":disabled")
            && input.value === dateValue
            && input.checkValidity())
  };
function toIsoDate(value) {
  let trimmed = value.trim(),
    isoMatch = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (isoMatch) return formatIsoDate(isoMatch[1], isoMatch[2], isoMatch[3]) || trimmed;
  let usMatch = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  return usMatch && formatIsoDate(usMatch[3], usMatch[1], usMatch[2]) || trimmed
}
function formatIsoDate(year, month, day) {
  let yearNumber = Number(year),
    monthNumber = Number(month),
    dayNumber = Number(day);
  if (!yearNumber || !monthNumber || !dayNumber) return "";
  let date = new Date(yearNumber, monthNumber - 1, dayNumber);
  return date.getFullYear() !== yearNumber || date.getMonth() !== monthNumber - 1 || date.getDate() !== dayNumber
    ? ""
    : `${String(yearNumber).padStart(4, "0")}-${String(monthNumber).padStart(2, "0")}-${String(dayNumber).padStart(2, "0")}`
}
function isEnabled(element) {
  return !!(element?.isConnected
    && !element.disabled
    && !element.matches(":disabled")
    && !element.closest('[aria-disabled="true"]'))
}
function findExactChoices(choices, answers, getLabel, getValue) {
  if (!Array.isArray(answers) || !answers.length || answers.some(answer => "string" != typeof answer || !answer.trim())) return null;
  let matches = [];
  for (let answer of answers) {
    let choice = (0, _choiceMatch.findExactChoice)(choices, answer, getLabel, getValue || (() => ""));
    if (!choice) return null;
    matches.includes(choice) || matches.push(choice)
  }
  return matches
}
let fillRadioFiled = async(rule, answers) => {
    let radios = rule.$input;
    if (!Array.isArray(radios) || !radios.length) return false;
    let matches = findExactChoices(radios, answers, getChoiceLabel);
    if (!matches || 1 !== matches.length) return false;
    let radio = matches[0];
    if (!isEnabled(radio)) return false;
    if (!radio.checked) {
      if (radio.focus(), await (0, _delay.delay)(50), !isEnabled(radio)) return false;
      radio.click(),
        await (0, _delay.delay)(50),
        radio.blur(),
        await (0, _delay.delay)(50)
    }
    return isEnabled(radio) && radio.checked && radios.every(otherRadio => otherRadio === radio || !otherRadio.checked)
  },
  fillSelectField = async(rule, answers) => {
    let select = rule.$input,
      isSelectEnabled = () => !!(select?.isConnected && !select.disabled && !select.matches(":disabled"));
    if (!Array.isArray(answers) || !answers.length || !isSelectEnabled()) return false;
    let options = Array.from(select.options).filter(option => !option.disabled && !option.closest("optgroup")?.disabled),
      countryMatches = isCountryLabel(rule.label) ? options.filter(option => isCountryOptionMatch(option, answers[0])) : [],
      targetOption = isCountryLabel(rule.label)
        ? 1 === countryMatches.length ? countryMatches[0] : undefined
        : (0, _choiceMatch.findExactChoice)(
          options,
          answers[0],
          option => option.textContent,
          option => option.value
        );
    return !!targetOption
      && (select.focus(),
        await (0, _delay.delay)(50),
        !(!isSelectEnabled()
            || !targetOption.isConnected
            || targetOption.disabled
            || targetOption.closest("optgroup")?.disabled)
          && (select.value = targetOption.value,
            select.dispatchEvent(new Event("change", { bubbles: true })),
            await (0, _delay.delay)(100),
            select.blur(),
            isSelectEnabled()
              && targetOption.isConnected
              && !targetOption.disabled
              && !targetOption.closest("optgroup")?.disabled
              && targetOption.selected
              && select.value === targetOption.value))
  },
  fillCheckboxField = async(rule, answers) => {
    let targetCheckboxes;
    let checkboxes = rule.$checkboxs;
    if (!Array.isArray(checkboxes) || !checkboxes.length) return false;
    if (1 === checkboxes.length
      && Array.isArray(answers)
      && answers.length
      && answers.every(answer => "string" == typeof answer && /^(yes|no|true|false)$/i.test(answer.trim()))) {
      let booleanAnswers = new Set(answers.map(answer => /^(yes|true)$/i.test(answer.trim())));
      if (1 !== booleanAnswers.size) return false;
      targetCheckboxes = booleanAnswers.has(true) ? checkboxes : []
    } else targetCheckboxes = findExactChoices(checkboxes, answers, getChoiceLabel);
    if (!targetCheckboxes
      || checkboxes.some(checkbox => !checkbox.isConnected || checkbox.checked !== targetCheckboxes.includes(checkbox) && !isEnabled(checkbox))) return false;
    for (let checkbox of checkboxes)
      if (checkbox.checked !== targetCheckboxes.includes(checkbox)) {
        if (checkbox.focus(),
          await (0, _delay.delay)(50),
          !isEnabled(checkbox)) return false;
        checkbox.click(),
          await (0, _delay.delay)(100),
          checkbox.blur(),
          await (0, _delay.delay)(50)
      }
    return checkboxes.every(checkbox => checkbox.isConnected && checkbox.checked === targetCheckboxes.includes(checkbox))
      && targetCheckboxes.every(isEnabled)
  },
  fillMultiSelectField = async(rule, answers) => {
    let select = rule.$input;
    if (!select?.multiple || !isEnabled(select)) return false;
    let options = Array.from(select.options),
      targetOptions = findExactChoices(options, answers, option => option.textContent, option => option.value),
      isOptionEnabled = option => option.isConnected && !option.disabled && !option.closest("optgroup")?.disabled;
    if (!targetOptions
      || targetOptions.some(option => !isOptionEnabled(option))
      || options.some(option => option.selected !== targetOptions.includes(option) && !isOptionEnabled(option))
      || (select.focus(),
        await (0, _delay.delay)(100),
        !isEnabled(select) || targetOptions.some(option => !isOptionEnabled(option))))
      return false;
    for (let option of options) option.selected = targetOptions.includes(option);
    return select.dispatchEvent(new Event("change", { bubbles: true })),
      await (0, _delay.delay)(100),
      select.blur(),
      isEnabled(select)
        && targetOptions.every(isOptionEnabled)
        && Array.from(select.options).every(option => option.selected === targetOptions.includes(option))
  }

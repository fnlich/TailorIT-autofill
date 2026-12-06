var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(
    exports,
    "getFreshteamCoverLetterStatus",
    () => getFreshteamCoverLetterStatus
  ),
  parcelHelpers.export(exports, "checkCoverLetter", () => checkCoverLetter),
  parcelHelpers.export(exports, "fillInputTextField", () => fillInputTextField),
  parcelHelpers.export(exports, "fillSelectField", () => fillSelectField),
  parcelHelpers.export(exports, "fillCheckboxField", () => fillCheckboxField),
  parcelHelpers.export(exports, "fillRadioGroupField", () => fillRadioGroupField),
  parcelHelpers.export(exports, "fillDateField", () => fillDateField),
  parcelHelpers.export(exports, "fillEducationFields", () => fillEducationFields),
  parcelHelpers.export(exports, "fillEmploymentFields", () => fillEmploymentFields),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "uploadCoverLetter", () => uploadCoverLetter);
var _choiceMatch = require("~contents/methods/choice-match"),
  _sectionResults = require("~contents/methods/section-results"),
  _input = require("~contents/crawler/utils/input"),
  _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _observer = require("~contents/methods/observer"),
  _enums = require("~core/enums"),
  _xpath = require("~core/xpath"),
  _delay = require("~utils/delay"),
  _answer2 = require("./answer"),
  _datepicker = require("./datepicker"),
  _rules = require("./rules");
let COVER_LETTER_LABEL = "Cover Letter",
  COVER_LETTER_INPUT_SELECTOR = 'input[type="file"]#uploadCoverLetter, input[type="file"].upload-cover, input[type="file"][name*="cover_letters_attributes"], input[type="file"][name*="cover_letter"]';
function normalizeText(text) {
  return (text || "").toLowerCase().replace(/\s+/g, " ").trim()
}
function getCoverLetterElements() {
  let coverLetterInput = document.querySelector(COVER_LETTER_INPUT_SELECTOR),
    fileField = coverLetterInput?.closest(".file-field");
  return coverLetterInput && fileField && normalizeText(fileField.textContent).includes("cover letter")
    ? {
      container: fileField,
      input: coverLetterInput,
      uploadedName: fileField.querySelector("#sanitizedCoverLetterName"),
      deleteButton: fileField.querySelector("#cover-letter-delete")
    }
    : { container: null, input: null, uploadedName: null, deleteButton: null }
}
function getFreshteamCoverLetterStatus() {
  let{ input: input, uploadedName: uploadedName, deleteButton: deleteButton } = getCoverLetterElements();
  return input && uploadedName && deleteButton ? "required" : ""
}
function checkCoverLetter() {
  (0, _dom.postCoverLetterStatus)(getFreshteamCoverLetterStatus())
}
function getUploadedCoverLetterName() {
  return getCoverLetterElements().uploadedName?.textContent?.trim() || ""
}
async function waitForCoverLetterRemoved(observeTarget) {
  return await (0, _observer.waitForCondition)(
    () => !getUploadedCoverLetterName(),
    { timeout: 3e3, interval: 100, observeTarget: observeTarget || document.body }
  )
}
async function waitForCoverLetterUploaded(observeTarget) {
  return await (0, _observer.waitForCondition)(
    () => !!getUploadedCoverLetterName(),
    { timeout: 4e3, interval: 100, observeTarget: observeTarget || document.body }
  )
}
function isEditableInput(input) {
  return !!input?.isConnected
    && !input.disabled
    && !input.readOnly
    && !input.matches(":disabled")
    && "true" !== input.getAttribute("aria-disabled")
}
async function fillInputTextField(input, value) {
  return !!(isEditableInput(input) && value?.trim())
    && (input.scrollIntoView({ behavior: "smooth", block: "center" }),
      await (0, _delay.delay)(100),
      !!isEditableInput(input)
        && (await (0, _input.fillDefaultInputField)(input, value),
          await (0, _delay.delay)(100),
          isEditableInput(input) && input.value === value && input.checkValidity()))
}
async function fillSelectField(rule, answers) {
  let answerText = answers?.[0]?.trim(), select = rule.$input;
  if (!answerText || !select?.isConnected || select.disabled) return false;
  select.scrollIntoView({ behavior: "smooth", block: "center" }),
    await (0, _delay.delay)(100);
  let matchedOption = Array.from(select.options)
    .find(option => !option.disabled
      && !option.closest?.("optgroup[disabled]")
      && (option.textContent?.trim().toLowerCase() === answerText.toLowerCase()
        || option.value.toLowerCase() === answerText.toLowerCase()));
  return !!matchedOption
    && !!matchedOption.value
    && (select.value = matchedOption.value,
      select.dispatchEvent(new Event("change", { bubbles: true })),
      select.dispatchEvent(new Event("input", { bubbles: true })),
      await (0, _delay.delay)(100),
      select.isConnected && !select.disabled && select.value === matchedOption.value && select.checkValidity())
}
async function fillCheckboxField(rule, answers) {
  let checkboxes = rule.$checkboxs || [],
    answerValues = [...new Set((answers || []).map(answer => String(answer).trim()).filter(Boolean))];
  if (!checkboxes.length || !answerValues.length) return false;
  let checkboxEntries = checkboxes.map(checkbox => {
      let labelElement = checkbox.closest("label"), optionText = "";
      if (labelElement) {
        let labelClone = labelElement.cloneNode(true);
        labelClone.querySelector('input[type="checkbox"]')?.remove(),
          optionText = labelClone.textContent?.trim() || ""
      } else
        checkbox.nextElementSibling?.tagName === "SPAN"
          && (optionText = checkbox.nextElementSibling.textContent?.trim() || "");
      return { input: checkbox, text: optionText }
    }),
    targetCheckboxes = new Set,
    isCurrentlyWorking = 1 === checkboxes.length
      && checkboxes[0].closest(".employer-group")
      && "i currently work here" === rule.label.replace(/\s+/g, " ").trim().toLowerCase()
      && 1 === answerValues.length
      && /^(yes|no|true|false)$/i.test(answerValues[0])
      ? /^(yes|true)$/i.test(answerValues[0])
      : undefined;
  if (undefined !== isCurrentlyWorking) isCurrentlyWorking && targetCheckboxes.add(checkboxes[0]);
  else
    for (let answerValue of answerValues) {
      let matchedEntries = checkboxEntries.filter(entry => (0, _choiceMatch.isExactChoiceMatch)(entry.text, answerValue));
      if (1 !== matchedEntries.length) return false;
      targetCheckboxes.add(matchedEntries[0].input)
    }
  for (let{ input: input }of checkboxEntries)
    if (!input.isConnected
      || (targetCheckboxes.has(input) || input.checked !== targetCheckboxes.has(input))
        && (input.disabled || input.matches(":disabled")))
      return false;
  for (let{ input: input }of (checkboxes[0].scrollIntoView({ behavior: "smooth", block: "center" }),
    await (0, _delay.delay)(100),
    checkboxEntries)) {
    if (!input.isConnected
      || (targetCheckboxes.has(input) || input.checked !== targetCheckboxes.has(input))
        && (input.disabled || input.matches(":disabled")))
      return false;
    input.checked !== targetCheckboxes.has(input) && input.click()
  }
  return await (0, _delay.delay)(100),
    checkboxEntries.every(({ input: input }) => input.isConnected
      && (!targetCheckboxes.has(input) || !input.disabled && !input.matches(":disabled"))
      && input.checked === targetCheckboxes.has(input))
}
async function fillRadioGroupField(rule, answers) {
  rule.label;
  let answerText = answers?.[0];
  if (!answerText) return false;
  let radioParent = rule.$radioParent;
  if (!radioParent) return false;
  radioParent.scrollIntoView({ behavior: "smooth", block: "center" }),
    await (0, _delay.delay)(100);
  let radios = Array.from(radioParent.querySelectorAll('input[type="radio"]')),
    matchedRadio = null;
  for (let radio of radios) {
    if (!radio.isConnected || radio.disabled || radio.matches(":disabled")) continue;
    let labelElement = radio.closest("label"),
      optionText = "",
      radioTextSpan = labelElement?.querySelector("span.radio-text");
    if (radioTextSpan) optionText = radioTextSpan.textContent?.trim() || "";
    else if (labelElement) {
      let labelClone = labelElement.cloneNode(true),
        clonedRadio = labelClone.querySelector('input[type="radio"]');
      clonedRadio && clonedRadio.remove(),
        optionText = labelClone.textContent?.trim() || ""
    }
    if (optionText.toLowerCase().trim() === answerText.toLowerCase().trim()) {
      matchedRadio = radio;
      break
    }
  }
  if (matchedRadio) {
    let matchedLabel = matchedRadio.closest("label");
    return matchedLabel && (matchedLabel.textContent || "").trim(),
      !matchedRadio.checked
        && (matchedRadio.checked = true,
          matchedRadio.dispatchEvent(new Event("change", { bubbles: true })),
          matchedRadio.dispatchEvent(new Event("click", { bubbles: true })),
          matchedRadio.dispatchEvent(new Event("input", { bubbles: true })),
          matchedLabel && matchedLabel.click()),
      await (0, _delay.delay)(100),
      matchedRadio.isConnected && !matchedRadio.disabled && !matchedRadio.matches(":disabled") && matchedRadio.checked
  }
  return false
}
async function fillDateField(input, dateValue) {
  if (input instanceof HTMLInputElement && input.readOnly && "datepicker" === input.getAttribute("data-provide"))
    return await (0, _datepicker.fillFreshteamReadonlyDatepicker)(input, dateValue);
  if (!isEditableInput(input)
    || !dateValue?.trim()
    || (input.scrollIntoView({ behavior: "smooth", block: "center" }),
      await (0, _delay.delay)(100),
      !isEditableInput(input)))
    return false;
  let formattedDate = (0, _answer2.formatDate)(dateValue);
  return !!formattedDate
    && (await (0, _input.fillDefaultInputField)(input, formattedDate),
      await (0, _delay.delay)(100),
      isEditableInput(input) && input.value === formattedDate && input.checkValidity())
}
async function fillEducationFields(rules, educations, operationConfig, taskQueue, updateFilledProgress, progressTracker) {
  let educationRules = rules.filter(rule => rule.type === _enums.FIELD_TYPE.EDUCATION);
  if (0 === educationRules.length) return console.warn("No education rule found"), false;
  let groupSections = (0, _xpath.getOrderedNodesSafe)(
      '//div[contains(@class, "form-group") and .//div[contains(@class, "group-field")]]',
      document.body
    ),
    educationSection = null;
  for (let section of groupSections) {
    let titleElement = (0, _xpath.getFirstOrderedNodeSafe)('.//div[contains(@class, "link-label-title")]', section);
    if (titleElement) {
      let titleText = titleElement.textContent?.trim().toLowerCase() || "";
      if (titleText.includes("education")) {
        educationSection = section;
        break
      }
    }
  }
  if (!educationSection) return console.warn("No education section found"), false;
  let educationRule = educationRules[0],
    childRules = educationRule.children || [],
    hasFilled = false,
    groupRecordIndexes = new Map,
    resultReporter = progressTracker
      ? (0, _sectionResults.createSequentialSectionResultReporter)(
        "education",
        progressTracker,
        "Education"
      )
      : undefined;
  for (let i = 0; i < educations.length; i++) {
    let education = educations[i];
    i > 0 && (await (0, _rules.addEducation)(), await (0, _delay.delay)(200));
    let educationGroups = (0, _xpath.getOrderedNodesSafe)(
      './/div[contains(@class, "education-group")]',
      educationSection
    );
    if (0 === educationGroups.length) continue;
    let educationGroup = educationGroups[i] || educationGroups[educationGroups.length - 1],
      groupRules = [];
    for (let childRule of childRules) {
      let formGroups = (0, _xpath.getOrderedNodesSafe)(
        './/div[contains(@class, "form-group") and not(contains(@class, "group-field"))]',
        educationGroup
      );
      for (let formGroup of formGroups) {
        let fieldRule = (0, _rules.getRule)(formGroup);
        if (fieldRule && fieldRule.label && "" !== fieldRule.label.trim() && fieldRule.label === childRule.label) {
          groupRules.push(fieldRule);
          break
        }
      }
    }
    if (groupRules.length > 0) {
      let sectionRules = [{
          type: _enums.FIELD_TYPE.EDUCATION,
          label: "Education",
          required: true,
          children: groupRules
        }],
        previousRecordIndex = groupRecordIndexes.get(educationGroup);
      undefined !== previousRecordIndex
        && previousRecordIndex !== i
        && resultReporter?.clearRecordFocus(previousRecordIndex),
        groupRecordIndexes.set(educationGroup, i);
      let operations = (0, _answer.getEducationOperations)(
        sectionRules,
        [education],
        operationConfig,
        undefined,
        resultReporter?.forRecord(i, sectionRules)
      );
      for (let operation of operations) taskQueue.add(operation);
      if (await taskQueue.run(), education?.isCurrent === true) {
        let currentCheckbox = (0, _xpath.getFirstOrderedNodeSafe)('.//input[@type="checkbox"]', educationGroup);
        currentCheckbox
          && !currentCheckbox.checked
          && (currentCheckbox.scrollIntoView({ behavior: "smooth", block: "center" }),
            await (0, _delay.delay)(100),
            currentCheckbox.click(),
            await (0, _delay.delay)(100))
      }
      hasFilled = true
    }
  }
  return hasFilled && updateFilledProgress("Education"), hasFilled
}
async function fillEmploymentFields(rules, workExperiences, operationConfig, taskQueue, updateFilledProgress, progressTracker) {
  let employmentRules = rules.filter(rule => rule.type === _enums.FIELD_TYPE.EMPLOYMENT);
  if (0 === employmentRules.length) return console.warn("No employment rule found"), false;
  let groupSections = (0, _xpath.getOrderedNodesSafe)(
      '//div[contains(@class, "form-group") and .//div[contains(@class, "group-field")]]',
      document.body
    ),
    employmentSection = null;
  for (let section of groupSections) {
    let titleElement = (0, _xpath.getFirstOrderedNodeSafe)('.//div[contains(@class, "link-label-title")]', section);
    if (titleElement) {
      let titleText = titleElement.textContent?.trim().toLowerCase() || "";
      if (titleText.includes("employer") || titleText.includes("employment")) {
        employmentSection = section;
        break
      }
    }
  }
  if (!employmentSection) return console.warn("No employment section found"), false;
  let hasFilled = false,
    groupRecordIndexes = new Map,
    resultReporter = progressTracker
      ? (0, _sectionResults.createSequentialSectionResultReporter)(
        "employment",
        progressTracker,
        "Employment"
      )
      : undefined;
  for (let i = 0; i < workExperiences.length; i++) {
    let workExperience = (0, _answer2.withFreshteamEmploymentTitle)(workExperiences[i]);
    i > 0 && (await (0, _rules.addEmployment)(), await (0, _delay.delay)(200));
    let employerGroups = (0, _xpath.getOrderedNodesSafe)(
      './/div[contains(@class, "employer-group")]',
      employmentSection
    );
    if (0 === employerGroups.length) continue;
    let employerGroup = employerGroups[i] || employerGroups[employerGroups.length - 1];
    {
      let currentJobFormGroup = (0, _xpath.getOrderedNodesSafe)(
            './/div[contains(@class, "form-group") and not(contains(@class, "group-field"))]',
            employerGroup
          )
          .find(formGroup => {
            let fieldRule = (0, _rules.getRule)(formGroup);
            return fieldRule?.type === _enums.FIELD_TYPE.CHECKBOX
              && "i currently work here" === fieldRule.label.replace(/\s+/g, " ").trim().toLowerCase()
              && fieldRule.$checkboxs?.length === 1
          }),
        currentJobRule = currentJobFormGroup ? (0, _rules.getRule)(currentJobFormGroup) : null;
      if (currentJobRule?.type === _enums.FIELD_TYPE.CHECKBOX
        && currentJobRule.options?.[0]
        && ("boolean" == typeof workExperience?.isCurrent
          || Object.prototype.hasOwnProperty.call(workExperience, currentJobRule.label))) {
        let currentJobAnswer = Object.prototype.hasOwnProperty.call(workExperience, currentJobRule.label)
          ? workExperience[currentJobRule.label]
          : [workExperience.isCurrent ? currentJobRule.options[0] : "No"];
        workExperience = { ...workExperience, [currentJobRule.label]: currentJobAnswer };
        let wasSkipped = false;
        for (let currentJobOperation of (0, _answer.getEmploymentOperations)(
          [{
            type: _enums.FIELD_TYPE.EMPLOYMENT,
            label: "Employment",
            required: true,
            children: [currentJobRule]
          }],
          [workExperience],
          operationConfig,
          undefined,
          {
            onSkipped: () => {
              wasSkipped = true
            }
          }
        ))
          taskQueue.add(currentJobOperation);
        if (await taskQueue.run(), wasSkipped) return false
      }
    }
    let groupRules = (0, _xpath.getOrderedNodesSafe)(
        './/div[contains(@class, "form-group") and not(contains(@class, "group-field"))]',
        employerGroup
      )
      .map(_rules.getRule)
      .filter(groupRule => !!groupRule?.label?.trim());
    if (groupRules.length > 0) {
      let sectionRules = [{
          type: _enums.FIELD_TYPE.EMPLOYMENT,
          label: "Employment",
          required: true,
          children: groupRules
        }],
        previousRecordIndex = groupRecordIndexes.get(employerGroup);
      undefined !== previousRecordIndex
        && previousRecordIndex !== i
        && resultReporter?.clearRecordFocus(previousRecordIndex),
        groupRecordIndexes.set(employerGroup, i);
      let operations = (0, _answer.getEmploymentOperations)(
        sectionRules,
        [workExperience],
        operationConfig,
        undefined,
        resultReporter?.forRecord(i, sectionRules)
      );
      for (let operation of operations) taskQueue.add(operation);
      await taskQueue.run(), hasFilled = true
    }
  }
  return hasFilled && updateFilledProgress("Employment"), hasFilled
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let fileInput = (0, _xpath.getFirstOrderedNodeSafe)('//input[@type="file"]', document.body);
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
  let{ container: container, input: input, uploadedName: uploadedName, deleteButton: deleteButton } = getCoverLetterElements();
  if (!input || !uploadedName || !deleteButton || !coverLetter?.coverLetterId) return false;
  try {
    if (uploadedName.textContent?.trim()) {
      deleteButton.click();
      let isRemoved = await waitForCoverLetterRemoved(container);
      if (!isRemoved) return console.warn("[Freshteam] Existing cover letter was not removed"),
        false
    }
    let currentInput = getCoverLetterElements().input;
    if (!currentInput) return false;
    currentInput.files = (await (0, _answer.fetchCoverLetterPdfAsBlob)(coverLetter)).files,
      currentInput.dispatchEvent(new Event("change", { bubbles: true, cancelable: false }));
    let isUploaded = await waitForCoverLetterUploaded(container);
    if (!isUploaded) return console.warn("[Freshteam] Cover letter upload was not confirmed"),
      false;
    return updateFieldRequiredStatus({ label: COVER_LETTER_LABEL, required: true, type: "file" }),
      updateFilledProgress(COVER_LETTER_LABEL),
      true
  } catch (error) {
    return console.error("[Freshteam] Error uploading cover letter:", error),
      false
  }
}

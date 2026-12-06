var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "preExpandForm", () => preExpandForm),
  parcelHelpers.export(exports, "expandForm", () => expandForm),
  parcelHelpers.export(exports, "addEducationSection", () => addEducationSection),
  parcelHelpers.export(exports, "addExperienceSection", () => addExperienceSection),
  parcelHelpers.export(exports, "getZohoV2ResumeUploadState", () => getZohoV2ResumeUploadState),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume),
  parcelHelpers.export(exports, "addEducationRow", () => addEducationRow),
  parcelHelpers.export(exports, "addExperienceRow", () => addExperienceRow),
  parcelHelpers.export(exports, "fillSelect", () => fillSelect),
  parcelHelpers.export(exports, "fillEducation", () => fillEducation),
  parcelHelpers.export(exports, "fillExperience", () => fillExperience);
var _answer = require("~contents/methods/answer"),
  _dom = require("~contents/methods/dom"),
  _rules = require("~contents/sites/zohorecruit-v2/rules"),
  _enums = require("~core/enums"),
  _delay = require("~utils/delay"),
  _sectionResults = require("~contents/methods/section-results"),
  _sectionResults2 = require("~contents/sites/zohorecruit/section-results");
async function preExpandForm() {
  await removeEducationSections(),
    0 === getEducationSectionCount() && (await addEducationSection(), await (0, _delay.delay)(100)),
    await removeExperienceSections(),
    0 === getExperienceSectionCount() && (await addExperienceSection(), await (0, _delay.delay)(100))
}
async function removeEducationSections() {
  let deleteButtons = document.querySelectorAll('a[title="Delete Educational Details"]');
  for (let deleteButton of Array.from(deleteButtons))
    deleteButton.click(), await (0, _delay.delay)(100)
}
async function removeExperienceSections() {
  let deleteButtons = document.querySelectorAll('a[title="Delete Experience Details"]');
  for (let deleteButton of Array.from(deleteButtons))
    deleteButton.click(),
      await new Promise(resolve => setTimeout(resolve, 300))
}
async function expandForm(answer) {
  for (let educationIndex = getEducationSectionCount(); educationIndex < answer.education.length; educationIndex++)
    await addEducationSection();
  for (let experienceIndex = getExperienceSectionCount(); experienceIndex < answer.workExperience.length; experienceIndex++)
    await addExperienceSection()
}
async function addEducationSection() {
  let addButton = document.querySelector('a[title="Add Educational Details"]');
  addButton && (addButton.click(), await (0, _delay.delay)(100))
}
async function addExperienceSection() {
  let addButton = document.querySelector('a[title="Add Experience Details"]');
  addButton && (addButton.click(), await (0, _delay.delay)(100))
}
function getEducationSectionCount() {
  let educationContainer = document.querySelector('.TD-twocol[data-l*="Educational"]');
  return educationContainer
    ? Array.from(educationContainer.querySelectorAll(".innerElem")).filter(section => !section.hidden && "none" !== section.style.display).length
    : 0
}
function getExperienceSectionCount() {
  let experienceContainer = document.querySelector('.TD-twocol[data-l*="Experience"]');
  return experienceContainer
    ? Array.from(experienceContainer.querySelectorAll(".innerElem")).filter(section => !section.hidden && "none" !== section.style.display).length
    : 0
}
function getZohoV2ResumeUploadState() {
  let resumeInput = document.querySelector('input[name*="Resume"][type="file"]'),
    resumeContent = document.getElementById("theFile_content(Resume)"),
    isVisible = element => !element.hidden
      && !element.closest('[hidden], [aria-hidden="true"]')
      && "none" !== getComputedStyle(element).display
      && "hidden" !== getComputedStyle(element).visibility
      && element.getClientRects().length > 0,
    hasUploadError = resumeInput?.getAttribute("aria-invalid") === "true"
      || resumeInput?.getAttribute("aria-busy") === "true"
      || !!resumeContent
        && ("true" === resumeContent.getAttribute("aria-busy")
          || "true" === resumeContent.getAttribute("aria-invalid")
          || Array.from(resumeContent.querySelectorAll('[aria-busy="true"], [role="progressbar"], .spinner, .uploading, [role="alert"], .error, .error-message'))
            .some(statusElement => isVisible(statusElement)
              && (statusElement.matches('[aria-busy="true"], [role="progressbar"], .spinner, .uploading')
                || !!statusElement.textContent?.trim()))),
    FILE_NAME_PATTERN = /\S+\.(pdf|docx?|rtf|odt|txt)\b/i,
    hasFileName = !!resumeContent
      && [resumeContent, ...Array.from(resumeContent.querySelectorAll("*"))].filter(isVisible)
        .some(element => [
          element.getAttribute("download"),
          element.getAttribute("data-filename"),
          element.getAttribute("title"),
          Array
            .from(element.childNodes)
            .filter(childNode => childNode.nodeType === Node.TEXT_NODE)
            .map(textNode => textNode.textContent || "")
            .join(" ")
        ].some(candidate => "string" == typeof candidate && FILE_NAME_PATTERN.test(candidate))),
    isFilled = !!resumeContent && resumeContent.children.length > 0 && hasFileName && !hasUploadError;
  if (!resumeInput && !resumeContent) return null;
  let labelText = Array.from(resumeInput?.labels || []).map(label => label.textContent || "").join(" ");
  return {
    input: resumeInput,
    filled: isFilled,
    required: !!resumeInput
      && (resumeInput.required || "true" === resumeInput.getAttribute("aria-required") || labelText.includes("*"))
  }
}
async function uploadResume(resumeInfo, updateFieldRequiredStatus, updateFilledProgress) {
  let uploadState = getZohoV2ResumeUploadState();
  if (uploadState?.filled) {
    updateFilledProgress("Resume/CV"),
      updateFieldRequiredStatus({ label: "Resume/CV", required: uploadState.required });
    return
  }
  uploadState?.input
    && resumeInfo
    && await (0, _dom.uploadFiles)(
      uploadState.input,
      await (0, _answer.fetchPdfAsBlob)(resumeInfo),
      updateFieldRequiredStatus,
      updateFilledProgress,
      "Resume/CV",
      uploadState.required
    );
  let coverLetterInput = document.querySelector('input[name*="Cover Letter"][type="file"]');
  coverLetterInput && updateFieldRequiredStatus({ label: "Cover Letter", required: false, type: "file" })
}
async function addEducationRow() {
  let addButton = document.querySelector('a[title="Add Educational Details"]');
  addButton && (addButton.click(), await (0, _delay.delay)(100))
}
async function addExperienceRow() {
  let addButton = document.querySelector('a[title="Add Experience Details"]');
  addButton && (addButton.click(), await (0, _delay.delay)(100))
}
async function fillSelect(select, value) {
  if (!select || !value || !select.isConnected || select.disabled || select.multiple || select.matches(":disabled")) return false;
  let targetValue = value.toString().trim(),
    options = Array.from(select.options),
    matchedOptions = options.filter(option => !option.disabled
      && !option.closest("optgroup")?.disabled
      && (option.value === targetValue || option.textContent?.trim() === targetValue)),
    matchedOption = 1 === matchedOptions.length ? matchedOptions[0] : null;
  return matchedOption
    ? (select.value = matchedOption.value,
      select.dispatchEvent(new Event("change", { bubbles: true })),
      await (0, _delay.delay)(100),
      select.isConnected
        && !select.matches(":disabled")
        && !matchedOption.disabled
        && select.value === matchedOption.value
        && matchedOption.selected
        && select.checkValidity())
    : (console.info("[ZohoRecruit-V2][section-field] dropdown-option-missing"),
      false)
}
async function fillEducation(educationList, operationConfig, progressTracker = {}) {
  let educationRules = await (0, _rules.getEduRules)(),
    sectionReporter = (0, _sectionResults.createSequentialSectionResultReporter)("education", progressTracker);
  for (let index = 0; index < educationList.length; index++) {
    let education = educationList[index],
      educationRule = educationRules[index];
    if (!educationRule || !educationRule.children) continue;
    let childRules = educationRule.children,
      recordResult = (0, _sectionResults2.createZohoRecordResult)(
        "education",
        index,
        educationRule,
        education,
        sectionReporter
      ),
      textRules = childRules.filter(rule => rule.type === _enums.FIELD_TYPE.TEXT),
      operations = (0, _answer.getRegularOperations)(
        textRules,
        education,
        recordResult.operationConfig(operationConfig)
      );
    for (let operation of operations) await operation(), await (0, _delay.delay)(100);
    let selectRules = childRules.filter(rule => rule.type === _enums.FIELD_TYPE.SELECT);
    for (let selectRule of selectRules) {
      let selectValue = education[selectRule.name] || education[selectRule.label];
      selectValue
        && selectRule.$input instanceof HTMLSelectElement
        && await recordResult.run(selectRule, selectValue, () => fillSelect(selectRule.$input, selectValue))
    }
    if (education.isCurrent) {
      let currentlyPursuingRule = childRules.find(rule => rule.label.toLowerCase().includes("currently pursuing"));
      currentlyPursuingRule
        && currentlyPursuingRule.$input
        && await recordResult.run(currentlyPursuingRule, true, async() => {
          let checkbox = currentlyPursuingRule.$input;
          return !(!(checkbox instanceof HTMLInputElement) || !checkbox.isConnected || checkbox.matches(":disabled"))
            && (checkbox.checked || checkbox.click(),
              await (0, _delay.delay)(200),
              checkbox.isConnected && !checkbox.matches(":disabled") && checkbox.checked)
        })
    }
  }
}
async function fillExperience(experienceList, operationConfig, progressTracker = {}) {
  let experienceRules = await (0, _rules.getExpRules)(),
    sectionReporter = (0, _sectionResults.createSequentialSectionResultReporter)("employment", progressTracker);
  for (let index = 0; index < experienceList.length; index++) {
    let experience = experienceList[index],
      experienceRule = experienceRules[index];
    if (!experienceRule || !experienceRule.children) continue;
    let childRules = experienceRule.children,
      recordResult = (0, _sectionResults2.createZohoRecordResult)(
        "employment",
        index,
        experienceRule,
        experience,
        sectionReporter
      ),
      textRules = childRules.filter(rule => rule.type === _enums.FIELD_TYPE.TEXT),
      operations = (0, _answer.getRegularOperations)(
        textRules,
        experience,
        recordResult.operationConfig(operationConfig)
      );
    for (let operation of operations) await operation(), await (0, _delay.delay)(100);
    let selectRules = childRules.filter(rule => rule.type === _enums.FIELD_TYPE.SELECT);
    for (let selectRule of selectRules) {
      let selectValue = experience[selectRule.name] || experience[selectRule.label];
      selectValue
        && selectRule.$input instanceof HTMLSelectElement
        && await recordResult.run(selectRule, selectValue, () => fillSelect(selectRule.$input, selectValue))
    }
    if (experience.isCurrent || experience["End date"] && experience["End date"].toLowerCase().includes("present")) {
      let currentlyWorkRule = childRules.find(rule => rule.label.toLowerCase().includes("currently work"));
      currentlyWorkRule
        && currentlyWorkRule.$input
        && await recordResult.run(currentlyWorkRule, true, async() => {
          let checkbox = currentlyWorkRule.$input;
          return !(!(checkbox instanceof HTMLInputElement) || !checkbox.isConnected || checkbox.matches(":disabled"))
            && (checkbox.checked || checkbox.click(),
              await (0, _delay.delay)(200),
              checkbox.isConnected && !checkbox.matches(":disabled") && checkbox.checked)
        })
    }
  }
}

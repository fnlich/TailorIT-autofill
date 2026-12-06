var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "fillField", () => fillField),
  parcelHelpers.export(exports, "uploadResume", () => uploadResume);
var _answer = require("~contents/methods/answer"),
  _filler = require("~contents/shared/filler"),
  _enums = require("~core/enums"),
  _delay = require("~utils/delay"),
  _rules = require("./rules");
let normalizeText = value => String(value ?? "").replace(/\s+/g, " ").trim().toLowerCase();
function findUniqueMatch(candidates, answer, getLabel) {
  let matches = candidates.filter(candidate => normalizeText(getLabel(candidate)) === normalizeText(answer));
  if (1 !== matches.length)
    throw new _filler.FillError("Paycor answer does not identify one available option");
  return matches[0]
}
function normalizeDate(rawDate) {
  let trimmedDate = rawDate.trim(),
    isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmedDate),
    usMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmedDate);
  if (!isoMatch && !usMatch) throw new _filler.FillError("Paycor date format is unsupported");
  let[year, month, day] = isoMatch
      ? [Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3])]
      : [Number(usMatch[3]), Number(usMatch[1]), Number(usMatch[2])],
    isLeapYear = year % 4 == 0 && (year % 100 != 0 || year % 400 == 0),
    daysInMonth = [31, isLeapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > daysInMonth[month - 1])
    throw new _filler.FillError("Paycor date is not a valid calendar date");
  return`${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`
}
function formatMobilePhone(rawPhone) {
  let trimmedPhone = rawPhone.trim(),
    nationalPhone = trimmedPhone.replace(/^(?:\+1|\(\s*\+1\s*\))[\s.\-]*/, "");
  if (!/^[\d().\-\s]+$/.test(nationalPhone))
    throw new _filler.FillError("Paycor mobile phone format is unsupported");
  let digits = nationalPhone.replace(/\D/g, "");
  if (10 !== digits.length) throw new _filler.FillError("Paycor mobile phone requires 10 national digits");
  return`(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`
}
async function fillField(rule, answers) {
  if (rule.manual)
    throw new _filler.FillError("Paycor requires the applicant to complete this field manually");
  if (!(0, _rules.isAvailableControl)(rule.$input))
    throw new _filler.FillError("Paycor field is no longer available");
  if (!answers?.length || answers.some(answer => null == answer || "" === String(answer).trim()))
    throw new _filler.FillError("Paycor answer is empty");
  let input = rule.$input;
  if (rule.$checkboxs) {
    let choices = rule.$checkboxs.filter(_rules.isAvailableControl),
      selectedChoices = answers.map(answer => findUniqueMatch(choices, answer, _rules.choiceLabel));
    if (rule.type === _enums.FIELD_TYPE.RADIOGROUP && 1 !== selectedChoices.length)
      throw new _filler.FillError("Paycor radio requires one answer");
    for (let choice of choices) {
      let shouldCheck = selectedChoices.includes(choice);
      choice.checked !== shouldCheck && (shouldCheck || "checkbox" === choice.type) && choice.click()
    }
    if (choices.some(choice => choice.checked !== selectedChoices.includes(choice)))
      throw new _filler.FillError("Paycor choice did not persist");
    return
  }
  if ("SELECT" === input.tagName) {
    let select = input;
    if (!select.multiple && 1 !== answers.length) throw new _filler.FillError("Paycor select requires one answer");
    let selectedOptions = answers.map(answer => findUniqueMatch(
      (0, _rules.selectableOptions)(select),
      answer,
      option => option.textContent || ""
    ));
    for (let option of Array.from(select.options))
      option.selected = selectedOptions.includes(option);
    if (input.dispatchEvent(new Event("input", { bubbles: true })),
      input.dispatchEvent(new Event("change", { bubbles: true })),
      Array.from(select.options).some(option => option.selected !== selectedOptions.includes(option)))
      throw new _filler.FillError("Paycor selection did not persist");
    return
  }
  if (1 !== answers.length) throw new _filler.FillError("Paycor text requires one answer");
  let textValue = rule.mobilePhone
      ? formatMobilePhone(String(answers[0]))
      : "date" === input.type ? normalizeDate(String(answers[0])) : String(answers[0]),
    probeInput = input.cloneNode(false);
  probeInput.value = textValue;
  let violatesLength = control => control.maxLength >= 0 && textValue.length > control.maxLength
    || control.minLength >= 0 && textValue.length > 0 && textValue.length < control.minLength;
  if (probeInput.value !== textValue || violatesLength(probeInput) || !probeInput.checkValidity())
    throw new _filler.FillError("Paycor text does not meet field constraints");
  input.focus(),
    input.value = textValue,
    input.dispatchEvent(new Event("input", { bubbles: true })),
    input.dispatchEvent(new Event("change", { bubbles: true })),
    input.blur();
  let isPersisted = "tel" === input.type
    ? input.value.replace(/\D/g, "") === textValue.replace(/\D/g, "") && /\d/.test(input.value)
    : input.value === textValue;
  if (!isPersisted || !(0, _rules.isAvailableControl)(input) || !input.checkValidity() || violatesLength(input))
    throw new _filler.FillError("Paycor text did not persist")
}
async function uploadResume(resumeUrl) {
  let fileInput = document.querySelector('form#uploadResume #uploadResumeInput[type="file"]');
  if (!fileInput || fileInput.disabled) throw new _filler.FillError("Paycor resume input unavailable");
  let resumeBlob = await (0, _answer.fetchPdfAsBlob)(resumeUrl),
    resumeFile = resumeBlob.files[0];
  if (!resumeFile) throw new _filler.FillError("Paycor resume download returned no file");
  let previousReceipt = (0, _rules.resumeReceipt)();
  fileInput.files = resumeBlob.files,
    fileInput.dispatchEvent(new Event("change", { bubbles: true }));
  for (let attempt = 0; attempt < 150; attempt++) {
    await (0, _delay.delay)(100);
    let receipt = (0, _rules.resumeReceipt)();
    if (receipt.name === resumeFile.name
      && receipt.hash
      && (receipt.hash !== previousReceipt.hash || receipt.name !== previousReceipt.name)) return
  }
  throw new _filler.FillError("Paycor resume upload has no fresh server receipt")
}

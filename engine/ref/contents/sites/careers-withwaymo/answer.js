var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "PHONE_AREA_CODE_KEY", () => PHONE_AREA_CODE_KEY),
  parcelHelpers.export(exports, "getVisibleLabelText", () => getVisibleLabelText),
  parcelHelpers.export(exports, "getChoiceText", () => getChoiceText),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _phoneCountryCode = require("~core/phone-country-code");
let PHONE_AREA_CODE_KEY = "__phoneAreaCode",
  MONTH_ABBREVIATIONS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
function cleanLabelText(text) {
  return text.replace(/\(\s*required\s*\)/gi, "").replace(/\s+/g, " ").replace(/\*/g, "").trim()
}
function getVisibleLabelText(labelElement) {
  if (!(labelElement instanceof Element)) return "";
  let adaLabelText = labelElement.querySelector(".ada-label-text");
  if (adaLabelText) return cleanLabelText(adaLabelText.textContent || "");
  let labelClone = labelElement.cloneNode(true);
  for (let hiddenNode of Array.from(labelClone.querySelectorAll(".ada-unique-content, .question-label-required")))
    hiddenNode.remove();
  return cleanLabelText(labelClone.textContent || "")
}
function getChoiceText(input, root = document) {
  if (input.id) {
    let labelFor = root.querySelector(`label[for="${CSS.escape(input.id)}"]`),
      labelText = getVisibleLabelText(labelFor);
    if (labelText) return labelText
  }
  let wrappingLabelText = getVisibleLabelText(input.closest("label"));
  if (wrappingLabelText) return wrappingLabelText;
  let parentText = input.parentElement?.textContent?.trim();
  return parentText || input.value?.trim() || ""
}
function isPhoneNumberLabel(label) {
  let normalizedLabel = label.trim().toLowerCase();
  return !!/\b(phone|mobile|tel)\b/.test(normalizedLabel) && !/\b(prefix|country|extension|ext)\b/.test(normalizedLabel)
}
function splitEducationEndDate(education) {
  let endDate = education.End
    ?? education["End date"]
    ?? education["End Date"]
    ?? education["Graduation date"]
    ?? education["Graduation Date"];
  if ("string" != typeof endDate || !endDate.trim()) return;
  let normalizedDate = endDate.trim().replace(/[/.]/g, "-"),
    month = "",
    year = "",
    monthNameMatch = normalizedDate.match(/^([A-Za-z]{3,9})\s+(\d{4})$/),
    yearMonthMatch = normalizedDate.match(/^(\d{4})-(\d{1,2})$/),
    monthYearMatch = normalizedDate.match(/^(\d{1,2})-(\d{4})$/);
  if (monthNameMatch) {
    let monthName = monthNameMatch[1].toLowerCase(),
      fullMonthNames = [
        "january", "february", "march", "april", "may", "june", "july", "august", "september", "october",
        "november", "december"
      ],
      abbreviationIndex = MONTH_ABBREVIATIONS.indexOf("sept" === monthName ? "sep" : monthName),
      fullNameIndex = fullMonthNames.indexOf(monthName);
    if (abbreviationIndex < 0 && fullNameIndex < 0) return;
    month = String((abbreviationIndex >= 0 ? abbreviationIndex : fullNameIndex) + 1),
      year = monthNameMatch[2]
  } else
    yearMonthMatch
      ? (month = String(Number(yearMonthMatch[2])),
        year = yearMonthMatch[1])
      : monthYearMatch
        ? (month = String(Number(monthYearMatch[1])),
          year = monthYearMatch[2])
        : /^\d{4}$/.test(normalizedDate) && (year = normalizedDate);
  !(month && (1 > Number(month) || Number(month) > 12))
    && (month && (education["End date month"] = month),
      year && (education["End date year"] = year))
}
function formatAnswer(answer) {
  if (answer?.regular) {
    let phoneCountryCode = (0, _phoneCountryCode.resolvePhoneCountryCodeAnswer)(answer);
    for (let fieldLabel of Object.keys(answer.regular)) {
      if (!isPhoneNumberLabel(fieldLabel)) continue;
      let fieldValue = answer.regular[fieldLabel],
        phoneValue = Array.isArray(fieldValue) ? fieldValue[0] : fieldValue;
      if ("string" != typeof phoneValue || !phoneValue.trim()) continue;
      let{ dialCode: dialCode, national: nationalNumber } = (0, _phoneCountryCode.decomposePhone)(phoneValue, phoneCountryCode);
      answer.regular[fieldLabel] = nationalNumber || phoneValue,
        dialCode && (answer.regular[PHONE_AREA_CODE_KEY] = `+${dialCode}`)
    }
  }
  if (Array.isArray(answer.education))
    for (let educationEntry of answer.education)
      educationEntry
        && "object" == typeof educationEntry
        && !Array.isArray(educationEntry)
        && splitEducationEndDate(educationEntry);
  return answer
}

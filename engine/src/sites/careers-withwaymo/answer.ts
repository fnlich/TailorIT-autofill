import { resolvePhoneCountryCodeAnswer, decomposePhone } from "../../core/phone-country-code/index";
import { PHONE_AREA_CODE_KEY } from "../../constants/sites/careers-withwaymo";
import { LOWERCASE_MONTH_NAMES, LOWERCASE_MONTH_ABBREVIATIONS } from "../../constants/sites/shared";
export { PHONE_AREA_CODE_KEY };
function cleanLabelText(text) {
  return text.replace(/\(\s*required\s*\)/gi, "").replace(/\s+/g, " ").replace(/\*/g, "").trim();
}
export function getVisibleLabelText(labelElement) {
  if (!(labelElement instanceof Element)) return "";
  const adaLabelText = labelElement.querySelector(".ada-label-text");
  if (adaLabelText) return cleanLabelText(adaLabelText.textContent || "");
  const labelClone = labelElement.cloneNode(true) as HTMLElement;
  for (const hiddenNode of Array.from(labelClone.querySelectorAll(".ada-unique-content, .question-label-required"))) hiddenNode.remove();
  return cleanLabelText(labelClone.textContent || "");
}
export function getChoiceText(input, root: ParentNode = document) {
  if (input.id) {
    const labelFor = root.querySelector(`label[for="${CSS.escape(input.id)}"]`);
    const labelText = getVisibleLabelText(labelFor);
    if (labelText) return labelText;
  }
  const wrappingLabelText = getVisibleLabelText(input.closest("label"));
  if (wrappingLabelText) return wrappingLabelText;
  const parentText = input.parentElement?.textContent?.trim();
  return parentText || input.value?.trim() || "";
}
function isPhoneNumberLabel(label) {
  const normalizedLabel = label.trim().toLowerCase();
  return !!/\b(phone|mobile|tel)\b/.test(normalizedLabel) && !/\b(prefix|country|extension|ext)\b/.test(normalizedLabel);
}
function splitEducationEndDate(education) {
  const endDate = education.End ?? education["End date"] ?? education["End Date"] ?? education["Graduation date"] ?? education["Graduation Date"];
  if (typeof endDate !== "string" || !endDate.trim()) return;
  const normalizedDate = endDate.trim().replace(/[/.]/g, "-");
  let month = "";
  let year = "";
  const monthNameMatch = normalizedDate.match(/^([A-Za-z]{3,9})\s+(\d{4})$/);
  const yearMonthMatch = normalizedDate.match(/^(\d{4})-(\d{1,2})$/);
  const monthYearMatch = normalizedDate.match(/^(\d{1,2})-(\d{4})$/);
  if (monthNameMatch) {
    const monthName = monthNameMatch[1].toLowerCase();
    const abbreviationIndex = LOWERCASE_MONTH_ABBREVIATIONS.indexOf(monthName === "sept" ? "sep" : monthName);
    const fullNameIndex = LOWERCASE_MONTH_NAMES.indexOf(monthName);
    if (abbreviationIndex < 0 && fullNameIndex < 0) return;
    month = String((abbreviationIndex >= 0 ? abbreviationIndex : fullNameIndex) + 1);
    year = monthNameMatch[2];
  } else if (yearMonthMatch) {
    month = String(Number(yearMonthMatch[2]));
    year = yearMonthMatch[1];
  } else if (monthYearMatch) {
    month = String(Number(monthYearMatch[1]));
    year = monthYearMatch[2];
  } else if (/^\d{4}$/.test(normalizedDate)) year = normalizedDate;
  if (!(month && (Number(month) < 1 || Number(month) > 12))) {
    if (month) education["End date month"] = month;
    if (year) education["End date year"] = year;
  }
}
export function formatAnswer(answer) {
  if (answer?.regular) {
    const phoneCountryCode = resolvePhoneCountryCodeAnswer(answer);
    for (const fieldLabel of Object.keys(answer.regular)) {
      if (!isPhoneNumberLabel(fieldLabel)) continue;
      const fieldValue = answer.regular[fieldLabel];
      const phoneValue = Array.isArray(fieldValue) ? fieldValue[0] : fieldValue;
      if (typeof phoneValue !== "string" || !phoneValue.trim()) continue;
      const {
        dialCode,
        national: nationalNumber
      } = decomposePhone(phoneValue, phoneCountryCode);
      answer.regular[fieldLabel] = nationalNumber || phoneValue;
      if (dialCode) answer.regular[PHONE_AREA_CODE_KEY] = `+${dialCode}`;
    }
  }
  if (Array.isArray(answer.education)) for (const educationEntry of answer.education) if (educationEntry && typeof educationEntry === "object" && !Array.isArray(educationEntry)) splitEducationEndDate(educationEntry);
  return answer;
}

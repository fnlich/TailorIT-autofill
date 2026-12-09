import { getProfileLocationOriginalAnswer } from "../profile-location-original-answer";
import { FIELD_TYPE } from "../../constants/core-enums";
function normalizeLabel(label) {
  return typeof label === "string" ? label.replace(/\s*\*+\s*$/, "").replace(/\s+/g, " ").trim().toLowerCase() : "";
}
export function isMetaCurrentLocationRule(rule) {
  if (rule.type !== FIELD_TYPE.TEXT || normalizeLabel(rule.label) !== "current location") return false;
  const comboboxButton = rule.$input;
  return comboboxButton.tagName.toUpperCase() === "BUTTON" && comboboxButton.getAttribute("role") === "combobox" && normalizeLabel(comboboxButton.getAttribute("aria-label")) === "current location";
}
export function getMetaCurrentLocationOriginalAnswer(answer, regularValue) {
  const profileLocation = getProfileLocationOriginalAnswer(answer).value;
  if (profileLocation) return profileLocation;
  const rawValue = Array.isArray(regularValue) ? regularValue[0] : regularValue;
  return typeof rawValue === "string" ? rawValue.trim() : "";
}
export function getMetaResolvedLocationValue(resolveResponse) {
  if (resolveResponse?.action !== "SELECT_OPTIONS") return "";
  const selectedValue = resolveResponse.selected_values[0];
  return typeof selectedValue === "string" ? selectedValue.trim() : "";
}

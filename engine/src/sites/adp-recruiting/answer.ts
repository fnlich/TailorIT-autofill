import { STATE_MAP } from "../../constants/general";
import { addAdpHistoryAnswerAliases } from "../adp-shared/answer-aliases";
function isBlankAnswer(value) {
  return Array.isArray(value) ? value.every(isBlankAnswer) : String(value ?? "").trim() === "";
}
function normalizeStateAnswer(state, country) {
  const stateValue = Array.isArray(state) ? state.find(stateItem => !isBlankAnswer(stateItem)) : state;
  const stateText = String(stateValue ?? "").trim();
  if (!stateText) return "";
  const countryValue = Array.isArray(country) ? country.find(countryItem => !isBlankAnswer(countryItem)) : country;
  const countryText = String(countryValue ?? "").trim().toLowerCase().replace(/\./g, "");
  if (countryText && !["us", "usa", "united states", "united states of america"].includes(countryText)) return stateText;
  const stateCode = stateText.replace(/\./g, "").toUpperCase();
  if (STATE_MAP[stateCode]) return STATE_MAP[stateCode];
  const lowerState = stateText.toLowerCase();
  return Object.values(STATE_MAP).find(stateName => stateName.toLowerCase() === lowerState) || "";
}
function isStateLabel(label) {
  const normalizedLabel = label.replace(/[^a-z]/gi, "").toLowerCase();
  return ["state", "stateprovince", "stateprov", "stateregion", "stateterritory"].includes(normalizedLabel);
}
export function formatAnswer(answer) {
  if (answer.regular) {
    const country = isBlankAnswer(answer.regular.Country) ? answer.country : answer.regular.Country;
    const normalizedState = normalizeStateAnswer(answer.state, country);
    const stateKeys = Object.keys(answer.regular).filter(isStateLabel);
    for (const key of stateKeys) {
      const normalizedValue = normalizeStateAnswer(answer.regular[key], country);
      if (normalizedValue) answer.regular[key] = normalizedValue;else if (isBlankAnswer(answer.regular[key]) && normalizedState) answer.regular[key] = normalizedState;
    }
    if (normalizedState && stateKeys.length === 0) answer.regular.State = normalizedState;
  }
  addAdpHistoryAnswerAliases(answer);
  return answer;
}

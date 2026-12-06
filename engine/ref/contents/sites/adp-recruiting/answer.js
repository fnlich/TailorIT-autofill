var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _constants = require("~constants"),
  _answerAliases = require("../adp-shared/answer-aliases");
function isBlankAnswer(value) {
  return Array.isArray(value) ? value.every(isBlankAnswer) : "" === String(value ?? "").trim()
}
function normalizeStateAnswer(state, country) {
  let stateValue = Array.isArray(state) ? state.find(stateItem => !isBlankAnswer(stateItem)) : state,
    stateText = String(stateValue ?? "").trim();
  if (!stateText) return "";
  let countryValue = Array.isArray(country) ? country.find(countryItem => !isBlankAnswer(countryItem)) : country,
    countryText = String(countryValue ?? "").trim().toLowerCase().replace(/\./g, "");
  if (countryText && !["us", "usa", "united states", "united states of america"].includes(countryText)) return stateText;
  let stateCode = stateText.replace(/\./g, "").toUpperCase();
  if (_constants.STATE_MAP[stateCode]) return _constants.STATE_MAP[stateCode];
  let lowerState = stateText.toLowerCase();
  return Object.values(_constants.STATE_MAP).find(stateName => stateName.toLowerCase() === lowerState) || ""
}
function isStateLabel(label) {
  let normalizedLabel = label.replace(/[^a-z]/gi, "").toLowerCase();
  return ["state", "stateprovince", "stateprov", "stateregion", "stateterritory"].includes(normalizedLabel)
}
function formatAnswer(answer) {
  if (answer.regular) {
    let country = isBlankAnswer(answer.regular.Country) ? answer.country : answer.regular.Country,
      normalizedState = normalizeStateAnswer(answer.state, country),
      stateKeys = Object.keys(answer.regular).filter(isStateLabel);
    for (let key of stateKeys) {
      let normalizedValue = normalizeStateAnswer(answer.regular[key], country);
      normalizedValue
        ? answer.regular[key] = normalizedValue
        : isBlankAnswer(answer.regular[key]) && normalizedState && (answer.regular[key] = normalizedState)
    }
    normalizedState && 0 === stateKeys.length && (answer.regular.State = normalizedState)
  }
  return (0, _answerAliases.addAdpHistoryAnswerAliases)(answer), answer
}

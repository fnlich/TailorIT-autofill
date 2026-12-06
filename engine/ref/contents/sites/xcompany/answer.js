var parcelHelpers = require("@parcel/transformer-js/src/esmodule-helpers.js");
parcelHelpers.defineInteropFlag(exports),
  parcelHelpers.export(exports, "formatAnswer", () => formatAnswer);
var _constants = require("~constants"),
  _phoneCountryCode = require("~core/phone-country-code"),
  _string = require("~utils/string");
function expandStateAbbreviation(location) {
  let parts = location.split(",").map(part => part.trim());
  if (parts.length < 2) return null;
  let stateAbbreviation = parts[1].replace(/\./g, "").toUpperCase(),
    stateName = _constants.STATE_MAP[stateAbbreviation];
  return stateName ? (parts[1] = stateName, parts.join(", ")) : null
}
function isLinkedInUrl(url) {
  try {
    let hostname = new URL(url.includes("://") ? url : `https://${url}`).hostname.toLowerCase();
    return "linkedin.com" === hostname || hostname.endsWith(".linkedin.com")
  } catch {
    return false
  }
}
function formatAnswer(answer) {
  if (answer.regular) {
    let nameFields = ["First Name", "First name", "Last Name", "Last name"];
    for (let fieldName of nameFields)
      answer.regular[fieldName]
        && "string" == typeof answer.regular[fieldName]
        && (answer.regular[fieldName] = (0, _string.toNameTitleCase)(answer.regular[fieldName]));
    let phoneAnswer = answer.regular.Phone,
      phone = Array.isArray(phoneAnswer)
        ? phoneAnswer.find(phoneCandidate => "string" == typeof phoneCandidate && phoneCandidate.trim())
        : phoneAnswer;
    answer.regular.Phone = (0, _phoneCountryCode.resolvePhoneFieldValue)(
      "string" == typeof phone ? phone.replace(/[^\d+]/g, "") : "",
      (0, _phoneCountryCode.resolvePhoneCountryCodeAnswer)(answer)
    );
    let locationKey = "Location (City)" in answer.regular ? "Location (City)" : "Location / City",
      locationValue = answer.regular[locationKey];
    if (null != locationValue) {
      let locations = "string" == typeof locationValue ? [locationValue] : Array.isArray(locationValue) ? [...locationValue] : [],
        formattedLocations = [];
      for (let location of locations) {
        if ("string" != typeof location) continue;
        location = location.replace(/,\s*(USA|United States?)$/i, "").trim();
        let expandedLocation = expandStateAbbreviation(location);
        expandedLocation && expandedLocation !== location && formattedLocations.push(expandedLocation),
          formattedLocations.push(location)
      }
      formattedLocations.length > 0 && (answer.regular[locationKey] = formattedLocations)
    }
    let websiteKey = Object.keys(answer.regular).find(key => "website" === key.toLowerCase()),
      hasLinkedInField = Object.keys(answer.regular).some(fieldKey => /linkedin/i.test(fieldKey));
    if (websiteKey && hasLinkedInField) {
      let website = Array.isArray(answer.regular[websiteKey]) ? answer.regular[websiteKey][0] : answer.regular[websiteKey];
      "string" == typeof website && isLinkedInUrl(website) && delete answer.regular[websiteKey]
    }
  }
  return answer
}

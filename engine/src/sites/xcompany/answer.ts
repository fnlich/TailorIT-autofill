import { STATE_MAP } from "../../constants/general";
import { resolvePhoneFieldValue, resolvePhoneCountryCodeAnswer } from "../../core/phone-country-code/index";
import { toNameTitleCase } from "../../utils/string";
import { NAME_FIELDS } from "../../constants/sites/xcompany";
function expandStateAbbreviation(location) {
  const parts = location.split(",").map(part => part.trim());
  if (parts.length < 2) return null;
  const stateAbbreviation = parts[1].replace(/\./g, "").toUpperCase();
  const stateName = STATE_MAP[stateAbbreviation];
  return stateName ? (parts[1] = stateName, parts.join(", ")) : null;
}
function isLinkedInUrl(url) {
  try {
    const hostname = new URL(url.includes("://") ? url : `https://${url}`).hostname.toLowerCase();
    return hostname === "linkedin.com" || hostname.endsWith(".linkedin.com");
  } catch {
    return false;
  }
}
export function formatAnswer(answer) {
  if (answer.regular) {
    for (const fieldName of NAME_FIELDS) if (answer.regular[fieldName] && typeof answer.regular[fieldName] === "string") answer.regular[fieldName] = toNameTitleCase(answer.regular[fieldName]);
    const phoneAnswer = answer.regular.Phone;
    const phone = Array.isArray(phoneAnswer) ? phoneAnswer.find(phoneCandidate => typeof phoneCandidate === "string" && phoneCandidate.trim()) : phoneAnswer;
    answer.regular.Phone = resolvePhoneFieldValue(typeof phone === "string" ? phone.replace(/[^\d+]/g, "") : "", resolvePhoneCountryCodeAnswer(answer));
    const locationKey = "Location (City)" in answer.regular ? "Location (City)" : "Location / City";
    const locationValue = answer.regular[locationKey];
    if (locationValue != null) {
      const locations = typeof locationValue === "string" ? [locationValue] : Array.isArray(locationValue) ? [...locationValue] : [];
      const formattedLocations = [];
      for (let location of locations) {
        if (typeof location !== "string") continue;
        location = location.replace(/,\s*(USA|United States?)$/i, "").trim();
        const expandedLocation = expandStateAbbreviation(location);
        if (expandedLocation && expandedLocation !== location) formattedLocations.push(expandedLocation);
        formattedLocations.push(location);
      }
      if (formattedLocations.length > 0) answer.regular[locationKey] = formattedLocations;
    }
    const websiteKey = Object.keys(answer.regular).find(key => key.toLowerCase() === "website");
    const hasLinkedInField = Object.keys(answer.regular).some(fieldKey => /linkedin/i.test(fieldKey));
    if (websiteKey && hasLinkedInField) {
      const website = Array.isArray(answer.regular[websiteKey]) ? answer.regular[websiteKey][0] : answer.regular[websiteKey];
      if (typeof website === "string" && isLinkedInUrl(website)) delete answer.regular[websiteKey];
    }
  }
  return answer;
}

import { STATE_MAP } from "../../constants/general";
import { US_STATE_CODES } from "../../constants/sites/kula";
const US_STATE_NAMES = new Set(US_STATE_CODES.map(stateCode => STATE_MAP[stateCode].toLowerCase()));
const normalizeLocationPart = text => text.normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase();
function parseUsLocation(location, allowCityState) {
  const parts = location.split(",").map(normalizeLocationPart);
  return parts.length !== 3 && (allowCityState || parts.length !== 2) || !parts[0] || !US_STATE_NAMES.has(parts[1]) || /\bcounty\b/.test(parts[0]) || parts.length === 3 && !["usa", "united states"].includes(parts[2]) ? null : parts.slice(0, 2);
}
export function isEquivalentKulaExperienceLocation(experienceLocation, candidateLocation) {
  const parsedExperience = parseUsLocation(experienceLocation, false);
  const parsedCandidate = parseUsLocation(candidateLocation, true);
  return !!parsedExperience && !!parsedCandidate && parsedExperience[0] === parsedCandidate[0] && parsedExperience[1] === parsedCandidate[1];
}

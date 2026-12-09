import { STATE_MAP } from "../../constants/general";
import { resolveIso2FromCountryName } from "../../core/phone-country-code/index";
export function splitIcimsEmploymentLocation(location) {
  const parts = location.split(/[,;]/).map(part => part.trim()).filter(Boolean);
  if (!parts.length) return {};
  const lastPart = parts[parts.length - 1];
  if (parts.length === 1 && lastPart.length <= 3) return {};
  const iso2 = resolveIso2FromCountryName(lastPart);
  if (!iso2) return {};
  const country = iso2 === "us" ? "United States" : lastPart;
  if (iso2 !== "us") return {
    country
  };
  const stateNames = new Set(Object.values(STATE_MAP).map(stateName => stateName.toLowerCase()));
  const matchedStates = parts.slice(0, -1).flatMap(part => {
    const mappedState = STATE_MAP[part.toUpperCase()];
    return mappedState ? [mappedState] : stateNames.has(part.toLowerCase()) ? [Object.values(STATE_MAP).find(stateName => stateName.toLowerCase() === part.toLowerCase())] : [];
  });
  const uniqueStates = [...new Set(matchedStates)];
  return {
    country,
    ...(uniqueStates.length === 1 ? {
      state: uniqueStates[0]
    } : {})
  };
}

// Texts followed by /*zh*/, /*ja*/ or /*ko*/ are English translations of Chinese, Japanese or Korean
// originals; the build puts the original text back (graph/translations.json).
import { STATE_MAP } from "../../constants/general";
import { getCountryByIso2 } from "../../core/phone-country-code/data";
import { resolveIso2FromCountryName } from "../../core/phone-country-code/match";
import { AU_STATE_NAMES, AMBIGUOUS_REGION_CODES } from "../../constants/sites/ashby";
import { UK_NATION_CODES, CANADIAN_PROVINCE_CODES, US_STATE_CODES } from "../../constants/sites/shared";
function readLocationField(profileData, fieldName) {
  const fieldValue = profileData?.location?.[fieldName] ?? profileData?.Location?.[fieldName] ?? profileData?.[fieldName];
  return typeof fieldValue === "string" ? fieldValue.trim() : "";
}
function normalizeText(text) {
  return text.replace(/\./g, "").replace(/\s+/g, " ").trim().toLowerCase();
}
function parseCodePrefixedUsState(regionText) {
  if (regionText === "California" /*zh*/) return STATE_MAP.CA;
  const prefixMatch = /^([a-z]{2})\s*[-\u2013\u2014]\s*(.*)$/i.exec(regionText);
  if (!prefixMatch) return;
  const stateCode = prefixMatch[1].toUpperCase();
  const stateName = STATE_MAP[stateCode];
  const suffixName = prefixMatch[2].trim().replace(/\s+/g, " ").toLowerCase();
  return US_STATE_CODES.has(stateCode) ? stateName?.toLowerCase() === suffixName ? stateName : "" : Array.from(US_STATE_CODES).some(usStateCode => STATE_MAP[usStateCode]?.toLowerCase() === suffixName) ? "" : undefined;
}
function isUsRegionConflict(region, countryIso2) {
  const prefixedState = parseCodePrefixedUsState(region);
  return region === "United States" /*zh*/ || prefixedState !== undefined && (!prefixedState || countryIso2 !== "us");
}
function isUsRegionMarker(regionText) {
  return regionText === "United States" /*zh*/ || parseCodePrefixedUsState(regionText) !== undefined;
}
function expandRegionName(region, countryIso2 = "") {
  if (countryIso2 === "us") {
    const prefixedState = parseCodePrefixedUsState(region);
    if (prefixedState) return prefixedState;
  }
  const regionCode = region.replace(/\./g, "").trim().toUpperCase();
  if (countryIso2 === "au") return AU_STATE_NAMES[regionCode] ?? region;
  if (countryIso2) {
    const regionCodes = countryIso2 === "us" ? US_STATE_CODES : countryIso2 === "ca" ? CANADIAN_PROVINCE_CODES : countryIso2 === "gb" ? UK_NATION_CODES : new Set();
    return regionCodes.has(regionCode) ? STATE_MAP[regionCode] ?? region : region;
  }
  return STATE_MAP[regionCode] ?? region;
}
function isSameRegion(regionA, regionB, countryIso2 = "") {
  return normalizeText(expandRegionName(regionA, countryIso2)) === normalizeText(expandRegionName(regionB, countryIso2));
}
function inferCountryFromRegion(region, countryIso2 = "") {
  const regionName = expandRegionName(region, countryIso2);
  if (Object.values(AU_STATE_NAMES).some(auStateName => normalizeText(auStateName) === normalizeText(regionName))) return "au";
  const matchedCode = Object.entries(STATE_MAP).find(([code, name]) => !countryIso2 && normalizeText(regionName) === normalizeText(code) || normalizeText(regionName) === normalizeText(name))?.[0];
  return matchedCode ? US_STATE_CODES.has(matchedCode) ? "us" : CANADIAN_PROVINCE_CODES.has(matchedCode) ? "ca" : UK_NATION_CODES.has(matchedCode) ? "gb" : "" : "";
}
function resolveCountryIso2(countryText) {
  const trimmedCountry = countryText.trim();
  if (trimmedCountry === "United States" /*zh*/) return "us";
  const countryWithoutDots = trimmedCountry.replace(/\./g, "");
  return countryWithoutDots.toLowerCase() === "uk" ? "gb" : /^[a-z]{2}$/i.test(countryWithoutDots) ? getCountryByIso2(countryWithoutDots)?.iso2 ?? "" : resolveIso2FromCountryName(trimmedCountry);
}
function getCountryName(iso2) {
  return getCountryByIso2(iso2)?.name ?? "";
}
function isCountryLikeRegion(region) {
  return !!resolveCountryIso2(region) || ["england", "scotland", "wales", "northern ireland"].includes(normalizeText(expandRegionName(region)));
}
export function getAshbyProfileLocation(profile, locationTypes) {
  const candidates = [{
    data: profile?.profileData,
    source: "profileData.location"
  }, {
    data: profile?.profile_data,
    source: "profile_data.location"
  }];
  const locationTypeSet = new Set(locationTypes);
  const targetLevel = locationTypeSet.has("City") ? "City" : locationTypeSet.has("Region") ? "Region" : "Country";
  const conflictResult = source => ({
    status: "conflict",
    value: "",
    source
  });
  const insufficientResult = (source, value) => ({
    status: "insufficient",
    value,
    source
  });
  const readyOrInsufficientResult = (source, value) => {
    const valueParts = value.split(",").map(part => part.trim()).filter(Boolean);
    return valueParts.length === 1 && (resolveCountryIso2(value) || normalizeText(value) === "remote") ? insufficientResult(source, "") : valueParts.length < 2 || valueParts.length === 2 && resolveCountryIso2(valueParts[1]) && inferCountryFromRegion(valueParts[1]) ? insufficientResult(source, value) : {
      status: "ready",
      value,
      source
    };
  };
  for (const {
    data,
    source
  } of candidates) {
    let country = readLocationField(data, "country");
    let isChineseUsCountry = country === "United States" /*zh*/;
    let countryIso2 = country ? resolveCountryIso2(country) : "";
    if (country && !countryIso2) return conflictResult(source);
    let countryName = countryIso2 ? getCountryName(countryIso2) : "";
    if (targetLevel === "Country") {
      if (country) return {
        status: "ready",
        value: countryName,
        source
      };
      continue;
    }
    let state = readLocationField(data, "state");
    if (state.includes(",")) {
      const stateParts = state.split(",").map(part => part.trim()).filter(Boolean);
      const stateSuffixIso2 = stateParts.length === 2 ? resolveCountryIso2(stateParts[1]) : "";
      if (!stateSuffixIso2 || countryIso2 && countryIso2 !== stateSuffixIso2) return conflictResult(source);
      state = stateParts[0];
      isChineseUsCountry ||= stateParts[1] === "United States" /*zh*/;
      country = countryName = getCountryName(countryIso2 = stateSuffixIso2);
    }
    const city = targetLevel === "City" ? readLocationField(data, "city") : "";
    const cityParts = city.split(",").map(part => part.trim()).filter(Boolean);
    const cityTail = cityParts.length >= 3 || cityParts.length === 2 && parseCodePrefixedUsState(state) !== undefined ? cityParts[cityParts.length - 1] : "";
    const cityTailIso2 = cityTail && !inferCountryFromRegion(cityTail) ? resolveCountryIso2(cityTail) : "";
    const effectiveIso2 = countryIso2 || cityTailIso2;
    if (isUsRegionConflict(state, effectiveIso2)) return conflictResult(source);
    if (!effectiveIso2 && AMBIGUOUS_REGION_CODES.has(state.replace(/\./g, "").trim().toUpperCase())) {
      const partialValue = targetLevel === "Region" ? state : city ? normalizeText(cityParts[cityParts.length - 1]) === normalizeText(state) ? city : `${city}, ${state}` : "";
      return insufficientResult(source, partialValue);
    }
    const stateCountryIso2 = state ? inferCountryFromRegion(state, effectiveIso2) : "";
    if ((isChineseUsCountry ||= cityTail === "United States" /*zh*/) && resolveCountryIso2(state) && stateCountryIso2 !== "us" || stateCountryIso2 && effectiveIso2 && stateCountryIso2 !== effectiveIso2) return conflictResult(source);
    if (targetLevel === "Region") {
      if (state) {
        const regionName = expandRegionName(state, countryIso2);
        if (!country && isCountryLikeRegion(regionName)) return insufficientResult(source, state);
        if (country && resolveCountryIso2(regionName) && !stateCountryIso2) return conflictResult(source);
        return {
          status: "ready",
          value: [regionName, countryName].filter(Boolean).join(", "),
          source
        };
      }
      if (country && locationTypeSet.has("Country")) return {
        status: "ready",
        value: countryName,
        source
      };
      continue;
    }
    if (!city) continue;
    const remainingParts = [...cityParts];
    if (isUsRegionMarker(remainingParts[0] ?? "") || isChineseUsCountry && remainingParts.length === 1 && resolveCountryIso2(remainingParts[0])) return conflictResult(source);
    if (remainingParts.length === 1 && !state && !country) return readyOrInsufficientResult(source, city);
    if (remainingParts.length > 1) {
      const lastPart = remainingParts[remainingParts.length - 1];
      if (!state && !country && AMBIGUOUS_REGION_CODES.has(lastPart.replace(/\./g, "").trim().toUpperCase())) return insufficientResult(source, city);
      const lastPartIso2 = resolveCountryIso2(lastPart);
      const expandedLastPart = expandRegionName(lastPart, countryIso2);
      const isLastPartRegion = normalizeText(expandedLastPart) !== normalizeText(lastPart) || Object.values(STATE_MAP).some(stateName => normalizeText(stateName) === normalizeText(lastPart));
      const lastPartMatchesState = !!(state && isSameRegion(lastPart, state, countryIso2));
      const lastPartMatchesCountry = !!(countryIso2 && lastPartIso2 === countryIso2);
      if (lastPartIso2 && isLastPartRegion && !lastPartMatchesState && !lastPartMatchesCountry) {
        const lastPartRegionCountry = inferCountryFromRegion(lastPart, countryIso2);
        if (countryIso2 && lastPartRegionCountry && countryIso2 !== lastPartRegionCountry) return conflictResult(source);
        if (!countryIso2 && !state) return insufficientResult(source, city);
      }
      if (lastPartIso2 && (!isLastPartRegion || lastPartMatchesCountry && !lastPartMatchesState)) {
        if (countryIso2 && countryIso2 !== lastPartIso2 || (remainingParts.pop(), !remainingParts.length || remainingParts.length > 1 && state && !isSameRegion(remainingParts[remainingParts.length - 1], state, lastPartIso2))) return conflictResult(source);
        const regionPart = remainingParts.length > 1 ? remainingParts.pop() : "";
        if (isUsRegionConflict(regionPart, lastPartIso2) || remainingParts.some(isUsRegionMarker)) return conflictResult(source);
        const regionPartCountry = regionPart ? inferCountryFromRegion(regionPart, lastPartIso2) : "";
        if (isChineseUsCountry && resolveCountryIso2(regionPart) && regionPartCountry !== "us" || regionPartCountry && regionPartCountry !== lastPartIso2) return conflictResult(source);
        return readyOrInsufficientResult(source, [remainingParts.join(", "), state ? expandRegionName(state, lastPartIso2) : expandRegionName(regionPart, lastPartIso2), countryName || getCountryName(lastPartIso2)].filter(Boolean).join(", "));
      }
      if (isUsRegionConflict(lastPart, countryIso2) || state && !isSameRegion(lastPart, state, countryIso2)) return conflictResult(source);
      const lastRegionCountry = inferCountryFromRegion(lastPart, countryIso2);
      if (lastRegionCountry && countryIso2 && lastRegionCountry !== countryIso2 || (remainingParts.pop(), remainingParts.some(isUsRegionMarker))) return conflictResult(source);
      return readyOrInsufficientResult(source, [remainingParts.join(", "), state ? expandRegionName(state, countryIso2) : expandRegionName(lastPart, countryIso2), countryName].filter(Boolean).join(", "));
    }
    return readyOrInsufficientResult(source, [city, state ? expandRegionName(state, countryIso2) : "", countryName].filter(Boolean).join(", "));
  }
  return {
    status: "missing",
    value: "",
    source: ""
  };
}
function extractCountryFromLocation(location) {
  const parts = location.split(",").map(part => part.trim());
  if (parts.some(part => !part || normalizeText(part) === "remote")) return "";
  if (resolveCountryIso2(location)) return location;
  const lastPart = parts.pop();
  const countryIso2 = resolveCountryIso2(lastPart);
  if (!countryIso2 || inferCountryFromRegion(lastPart) || inferCountryFromRegion(lastPart, "au") || parseCodePrefixedUsState(lastPart) !== undefined) return "";
  const hasConflict = parts.some(part => {
    if (isUsRegionConflict(part, countryIso2)) return true;
    const regionCountry = inferCountryFromRegion(part, countryIso2) || inferCountryFromRegion(part) || inferCountryFromRegion(part, "au");
    const partCountry = regionCountry || resolveCountryIso2(part);
    return partCountry && partCountry !== countryIso2;
  });
  return hasConflict ? "" : getCountryName(countryIso2);
}
export function getAshbyRegularLocation(location, locationTypes) {
  const locationTypeSet = new Set(locationTypes);
  if (locationTypeSet.has("City")) return getAshbyProfileLocation({
    profileData: {
      location: {
        city: location
      }
    }
  }, locationTypes);
  if (locationTypeSet.has("Region")) {
    const parts = location.split(",").map(part => part.trim()).filter(Boolean);
    if (parts.length === 1 && locationTypeSet.has("Country") && resolveCountryIso2(parts[0]) && !inferCountryFromRegion(parts[0])) return {
      status: "ready",
      value: getCountryName(resolveCountryIso2(parts[0])),
      source: "regular"
    };
    if (parts.length > 2 || !parts.length || parts.length === 1 && (!inferCountryFromRegion(parts[0]) || isCountryLikeRegion(parts[0]))) {
      const isCountryOnly = parts.length === 1 && resolveCountryIso2(location) && !inferCountryFromRegion(location);
      return {
        status: "insufficient",
        value: isCountryOnly || normalizeText(location) === "remote" ? "" : location.trim(),
        source: "regular"
      };
    }
    return getAshbyProfileLocation({
      profileData: {
        location: {
          state: parts[0],
          country: parts[1]
        }
      }
    }, locationTypes);
  }
  const country = location.includes(",") ? extractCountryFromLocation(location) : location;
  return location.includes(",") && !country ? {
    status: "conflict",
    value: "",
    source: "profileData.location"
  } : getAshbyProfileLocation({
    profileData: {
      location: {
        country
      }
    }
  }, locationTypes);
}
function parseRegularLocation(location, level) {
  const parts = location.split(",").map(part => part.trim()).filter(Boolean);
  if (level === "Country") return {
    country: resolveCountryIso2(location),
    regions: [],
    city: "",
    structured: !!resolveCountryIso2(location)
  };
  const city = level === "City" ? parts.shift() ?? "" : "";
  const lastPart = parts[parts.length - 1] ?? "";
  const lastPartIso2 = resolveCountryIso2(lastPart);
  const isLastPartRegion = !!inferCountryFromRegion(lastPart);
  if (level === "City" && parts.length === 1 && lastPartIso2 && isLastPartRegion || level === "Region" && parts.length === 1 && isCountryLikeRegion(lastPart)) return {
    city,
    regions: [],
    country: "",
    structured: false
  };
  const hasCountry = !!lastPartIso2 && (!isLastPartRegion || parts.length > 1);
  const country = hasCountry ? lastPartIso2 : "";
  if (hasCountry) parts.pop();
  return {
    city,
    regions: parts,
    country,
    structured: level === "City" ? !!city && !resolveCountryIso2(city) && normalizeText(city) !== "remote" : parts.length > 0
  };
}
export function isAshbyRegularLocationCompatible(expectedValue, actualValue, locationTypes) {
  const locationTypeSet = new Set(locationTypes);
  const level = locationTypeSet.has("City") ? "City" : locationTypeSet.has("Region") ? "Region" : "Country";
  const expectedLocation = parseRegularLocation(expectedValue, level);
  const actualLocation = parseRegularLocation(actualValue, level);
  if (!expectedLocation.structured || !actualLocation.structured || isUsRegionMarker(expectedLocation.city) || isUsRegionMarker(actualLocation.city) || expectedLocation.regions.some(region => isUsRegionConflict(region, expectedLocation.country)) || actualLocation.regions.some(region => isUsRegionConflict(region, actualLocation.country))) return false;
  const compactText = text => normalizeText(text).replace(/[^\p{L}\p{N}]+/gu, "");
  return !(level === "City" && compactText(expectedLocation.city) !== compactText(actualLocation.city) || actualLocation.country && actualLocation.regions.some(region => inferCountryFromRegion(region, actualLocation.country) && inferCountryFromRegion(region, actualLocation.country) !== actualLocation.country) || expectedLocation.country && !actualLocation.country || expectedLocation.country && actualLocation.country && expectedLocation.country !== actualLocation.country || expectedLocation.regions.some(expectedRegion => !actualLocation.regions.some(actualRegion => isSameRegion(expectedRegion, actualRegion, expectedLocation.country || actualLocation.country))));
}
